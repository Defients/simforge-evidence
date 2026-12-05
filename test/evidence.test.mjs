import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { validateStudy, analyzeStudy } from "../src/index.mjs";

function block(id, overrides = {}, abOutcome="seat1", baOutcome="seat2") {
  const base={schemaVersion:1,studyId:"s",blockId:id,engineBuild:"e",rulesBuild:"r",design:"matched-input",inputId:"input-"+id,...overrides};
  return [
    {...base,executionId:id+"-ab",seat1:"a",seat2:"b",outcome:abOutcome},
    {...base,executionId:id+"-ba",seat1:"b",seat2:"a",outcome:baOutcome}
  ];
}
const counts=rows=>validateStudy(rows).counts.blocks;
test("known-answer equal-seat score, draws and sweep breakdown",()=>{
  const rows=[...block("a"),...block("b",{},"seat2","seat1"),...block("c",{},"seat1","seat1"),...block("d",{},"draw","seat2"),...block("e",{},"draw","draw")];
  const r=analyzeStudy(rows);
  assert.equal(r.status,"verified");
  assert.equal(r.analysis.unitCount,5);
  assert.equal(r.analysis.mean,0.55);
  assert.deepEqual(r.analysis.blockOutcomes,{aSweeps:1,bSweeps:1,seat1Sweeps:1,seat2Sweeps:0,drawContaining:2});
  assert.equal(r.analysis.conditionalDirection,"inconclusive");
});
test("known-answer Hoeffding interval, 100 A sweeps",()=>{
  const r=analyzeStudy(Array.from({length:100},(_,i)=>block("b"+i)).flat());
  assert.equal(r.analysis.mean,1);
  assert.equal(r.analysis.conditional95Interval[0],1-Math.sqrt(Math.log(40)/200));
  assert.equal(r.analysis.conditional95Interval[1],1);
  assert.equal(r.analysis.conditionalDirection,"subject-a");
});
test("duplicate receipt and repeated blocks never multiply units",()=>{
  const b=block("one");
  const repeat=block("two",{inputId:"input-one"});
  const r=analyzeStudy([...b,...b,...repeat]);
  assert.equal(r.counts.duplicateExecutions,2);
  assert.equal(r.counts.blocks.repeated,1);
  assert.equal(r.analysis.unitCount,1);
  assert.deepEqual(r.analysis.conditional95Interval,analyzeStudy(b).analysis.conditional95Interval);
});
test("repeat executions within the same orientation are not extra samples",()=>{
  let [a,b]=block("one");
  const r=analyzeStudy([a,b,{...a,executionId:"rerun"}]);
  assert.equal(r.counts.repeatedLegExecutions,1);
  assert.equal(r.analysis.unitCount,1);
});
test("same execution ID with different outcome fails closed",()=>{
  const b=block("one");
  const r=analyzeStudy([...b,{...b[0],outcome:"seat2"}]);
  assert.equal(r.status,"invalid");
  assert.equal(r.analysis.mean,null);
  assert.deepEqual(r.issues,[{code:"EXECUTION_ID_CONFLICT",count:1}]);
});
test("conflicting results across blocks invalidate analysis",()=>{
  const r=analyzeStudy([...block("one"),...block("two",{inputId:"input-one"},"seat2","seat1")]);
  assert.equal(r.counts.blocks.conflicting,2);
  assert.equal(r.analysis.unitCount,0);
  assert.equal(r.status,"invalid");
});
test("null provenance, missing reversal and abort are explicit exclusions",()=>{
  const r=analyzeStudy([...block("valid"),...block("missing",{inputId:null}),block("incomplete")[0],...block("abort",{},"abort","seat2")]);
  assert.equal(r.counts.blocks.unverified,1);
  assert.equal(r.counts.blocks.incomplete,1);
  assert.equal(r.counts.blocks.unresolved,1);
  assert.equal(r.analysis.unitCount,1);
  assert.equal(r.analysis.excludedBlocksPresent,true);
  assert.equal(r.status,"partial");
});
test("matched input requires identical declared input; independent input requires distinct",()=>{
  let p=block("one");
  p[1].inputId="other";
  assert.equal(counts(p).invalid,1);
  p=block("one",{design:"independent-inputs"});
  assert.equal(counts(p).invalid,1);
  p[1].inputId="other";
  assert.equal(counts(p).eligible,1);
});
test("all overlapping independent blocks excluded (including reversed reuse)",()=>{
  let first=block("one",{design:"independent-inputs"});
  first[1].inputId="shared";
  let second=block("two",{design:"independent-inputs",inputId:"shared"},"seat2","seat1");
  second[1].inputId="distinct";
  const r=analyzeStudy([...first,...second]);
  assert.equal(r.counts.blocks.overlapping,2);
  assert.equal(r.analysis.unitCount,0);
  assert.equal(r.status,"inconclusive");
});
test("multiple input assignments for a single orientation invalid",()=>{
  let [a,b]=block("one");
  assert.equal(counts([a,b,{...a,inputId:"other",executionId:"third"}]).invalid,1);
});
test("invalid schema, unknown fields and self-play rejected",()=>{
  for(const invalid of [{...block("x")[0],schemaVersion:2},{...block("x")[0],secret:"x"},{...block("x")[0],seat2:"a"},null]){
    const r=analyzeStudy([...block("valid"),invalid]);
    assert.equal(r.status,"invalid");
    assert.equal(r.analysis.unitCount,0);
  }
});
test("mixed studies, builds, designs or subjects reject pooled inference",()=>{
  for(const override of [{studyId:"other"},{engineBuild:"other"},{rulesBuild:"other"},{design:"independent-inputs"}]){
    const r=analyzeStudy([...block("one"),...block("two",override)]);
    assert.equal(r.status,"invalid");
    assert.equal(r.analysis.unitCount,0);
  }
});
test("order-independent output including repeated blocks",()=>{
  const rows=[...block("b"),...block("a",{inputId:"input-b"}),...block("c")];
  assert.deepEqual(analyzeStudy(rows),analyzeStudy([...rows].reverse()));
});
test("empty study invalid and non-array API rejected",()=>{
  assert.equal(validateStudy([]).status,"invalid");
  assert.throws(()=>validateStudy({}),TypeError);
});
test("CLI status codes, JSON/NDJSON equivalence and malformed input",()=>{
  const run=(cmd,input)=>spawnSync(process.execPath,["bin/simforge-evidence.mjs",cmd,"-"],{input,encoding:"utf8"});
  const rows=block("one");
  const a=run("verify",JSON.stringify(rows)), b=run("verify",rows.map(JSON.stringify).join("\n"));
  assert.equal(a.status,0);
  assert.equal(b.status,0);
  assert.deepEqual(JSON.parse(a.stdout),JSON.parse(b.stdout));
  assert.equal(run("compare",JSON.stringify(rows)).status,3);
  assert.equal(run("verify",JSON.stringify([...rows,block("incomplete")[0]])).status,3);
  assert.equal(run("verify","{bad").status,2);
  assert.equal(run("verify",JSON.stringify([])).status,2);
});
test("toy generator has a real standalone end-to-end output",()=>{
  const generated=spawnSync(process.execPath,["examples/generate.mjs"],{encoding:"utf8"});
  assert.equal(generated.status,0);
  const result=spawnSync(process.execPath,["bin/simforge-evidence.mjs","compare","-"],{input:generated.stdout,encoding:"utf8"});
  assert.equal(result.status,0);
  const r=JSON.parse(result.stdout);
  assert.equal(r.analysis.unitCount,150);
  assert.equal(r.analysis.conditionalDirection,"subject-b");
});



test("known input contradictions take precedence over missing evidence", () => {
  const [ab, ba] = block("invalid");
  const different = {...ab, executionId:"extra", inputId:"different"};
  const unknown = {...ba, executionId:"unknown", inputId:null};
  for (const rows of [[ab, different], [ab, different, unknown],
    [ab, {...ba,inputId:"other"}, unknown]]) {
    const result = analyzeStudy([...block("good"), ...rows]);
    assert.equal(result.status, "invalid");
    assert.equal(result.counts.blocks.invalid, 1);
    assert.equal(result.analysis.mean, null);
  }
});

test("receipt fields must survive JSON serialization", () => {
  const rows = block("prototype").map(row => Object.create(row));
  assert.equal(validateStudy(rows).status, "invalid");
});
