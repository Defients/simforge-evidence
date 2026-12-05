// Independent prototype. Input identities are assertions, not proof of engine execution.
const ID = /^[a-zA-Z0-9][a-zA-Z0-9_.:@/-]{0,127}$/;
const fields = ["schemaVersion","studyId","executionId","blockId","engineBuild","rulesBuild","design","seat1","seat2","inputId","outcome"];
const designs = ["matched-input","independent-inputs"];
const outcomes = ["seat1","seat2","draw","abort"];
const ids = ["studyId","executionId","blockId","engineBuild","rulesBuild","seat1","seat2"];
const key = (...xs) => JSON.stringify(xs);
const same = (a,b) => key(...fields.map(f=>a[f])) === key(...fields.map(f=>b[f]));
const cmp = (a,b) => a < b ? -1 : a > b ? 1 : 0;

function issues(r) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return ["NOT_OBJECT"];
  const errors = [];
  if (fields.some(field => !Object.prototype.propertyIsEnumerable.call(r, field))) errors.push("MISSING_RECEIPT_FIELD");
  if (Object.keys(r).some(k=>!fields.includes(k))) errors.push("UNKNOWN_FIELD");
  if (r.schemaVersion !== 1) errors.push("SCHEMA_VERSION");
  for (const f of ids) if (typeof r[f] !== "string" || !ID.test(r[f])) errors.push("INVALID_"+f);
  if (r.inputId !== null && (typeof r.inputId !== "string" || !ID.test(r.inputId))) errors.push("INVALID_inputId");
  if (!designs.includes(r.design)) errors.push("INVALID_DESIGN");
  if (!outcomes.includes(r.outcome)) errors.push("INVALID_OUTCOME");
  if (r.seat1 === r.seat2) errors.push("SELF_PLAY");
  return errors;
}
const add = (map,k,v) => { if (!map.has(k)) map.set(k,[]); map.get(k).push(v); };
const subjectKey = r => key(...[r.seat1,r.seat2].sort(cmp));
const context = r => key(r.studyId,r.engineBuild,r.rulesBuild,r.design,subjectKey(r));
const signature = r => key(r.inputId,r.seat1,r.seat2);
function classification(blockId, status, reason, rows) {
  return {blockId,status,reason,executions:rows.length};
}

/** Validate one homogeneous study; no row is silently admitted. */
export function validateStudy(receipts) {
  if (!Array.isArray(receipts)) throw new TypeError("Expected receipt array");
  const errors = new Map(), executionGroups = new Map(), unique = [];
  const note = code => errors.set(code,(errors.get(code)??0)+1);
  for (const r of receipts) {
    const problems = issues(r);
    if (problems.length) { problems.forEach(note); continue; }
    add(executionGroups,r.executionId,r);
  }
  let duplicateExecutions = 0, repeatedLegExecutions = 0;
  for (const values of executionGroups.values()) {
    if (!values.every(r=>same(r,values[0]))) { note("EXECUTION_ID_CONFLICT"); continue; }
    duplicateExecutions += values.length-1;
    unique.push(values[0]);
  }
  unique.sort((a,b)=>cmp(a.executionId,b.executionId));
  const contexts = new Set(unique.map(context));
  if (contexts.size>1) note("MIXED_STUDY_CONTEXT");
  if (!unique.length) note("NO_VALID_EXECUTIONS");
  const groups = new Map(), observations = new Map(), blocks = [], candidates = [];
  for (const r of unique) {
    add(groups,r.blockId,r);
    if (r.inputId!==null) add(observations,key(context(r),signature(r)),r);
  }
  const conflicts = new Set();
  for (const [k,rows] of observations)
    if (new Set(rows.map(r=>r.outcome)).size>1) conflicts.add(k);

  for (const [blockId,rows] of [...groups].sort(([a],[b])=>cmp(a,b))) {
    const base = rows[0];
    const report = (status,reason) => blocks.push(classification(blockId,status,reason,rows));
    if (!rows.every(r=>context(r)===context(base))) { report("invalid","BLOCK_CONTEXT_MISMATCH"); continue; }
    if (rows.some(r=>r.inputId!==null && conflicts.has(key(context(r),signature(r))))) {
      report("conflicting","INPUT_OUTCOME_CONFLICT"); continue;
    }
    const [a,b] = [base.seat1,base.seat2].sort(cmp);
    const orientations = [rows.filter(r=>r.seat1===a),rows.filter(r=>r.seat1===b)];
    // Check knowable contradictions even when another observation is missing.
    const inputsBySeat = orientations.map(legs =>
      new Set(legs.map(leg => leg.inputId).filter(input => input !== null))
    );
    if (inputsBySeat.some(inputs => inputs.size > 1)) {
      report("invalid", "MULTIPLE_INPUTS_PER_ORIENTATION");
      continue;
    }
    if (inputsBySeat.every(inputs => inputs.size === 1)) {
      const [abInput, baInput] = inputsBySeat.map(inputs => inputs.values().next().value);
      const sameInput = abInput === baInput;
      if (sameInput !== (base.design === "matched-input")) {
        report("invalid", "INPUT_DESIGN_MISMATCH");
        continue;
      }
    }
    if (orientations.some(os=>os.length===0)) { report("incomplete","MISSING_SEAT_REVERSAL"); continue; }
    if (rows.some(r=>r.inputId===null)) { report("unverified","MISSING_INPUT_ID"); continue; }
    repeatedLegExecutions += orientations.reduce((n,os)=>n+os.length-1,0);
    const [ab,ba] = orientations.map(os=>os[0]);
    if (rows.some(r=>r.outcome==="abort")) { report("unresolved","ABORTED_LEG"); continue; }
    candidates.push({blockId,rows,ab,ba,unitId:key(context(base),ab.inputId,ba.inputId),report});
  }
  // Collapse equivalent repetitions; exclude ALL distinct units that reuse input
  // instead of letting insertion order decide which one gets to count.
  const byUnit = new Map(), byInput = new Map(), units = [];
  for (const c of candidates) add(byUnit,c.unitId,c);
  for (const [id,cs] of byUnit) {
    const c = cs[0];
    for (const input of new Set([c.ab.inputId,c.ba.inputId])) add(byInput,input,id);
  }
  const overlapping = new Set([...byInput.values()].filter(xs=>xs.length>1).flat());
  for (const [id,cs] of byUnit) {
    const [first,...repeats] = cs;
    if (overlapping.has(id)) first.report("overlapping","SHARED_INPUT_ACROSS_UNITS");
    else {
      first.report("eligible","VERIFIED_DECLARED_DESIGN");
      units.push({blockId:first.blockId,seat1Subject:first.ab.seat1,seat2Subject:first.ab.seat2,abOutcome:first.ab.outcome,baOutcome:first.ba.outcome});
    }
    for (const c of repeats) c.report("repeated","SAME_DECLARED_UNIT");
  }
  blocks.sort((a,b)=>cmp(a.blockId,b.blockId));
  const counts = Object.fromEntries(["eligible","repeated","overlapping","conflicting","invalid","incomplete","unverified","unresolved"].map(s=>[s,blocks.filter(b=>b.status===s).length]));
  const invalid = errors.size>0 || counts.invalid>0 || counts.conflicting>0;
  const partial = ["overlapping","incomplete","unverified","unresolved"].some(s=>counts[s]>0);
  const first=unique[0];
  return {
    reportVersion:1, status:invalid?"invalid":!units.length?"inconclusive":partial?"partial":"verified",
    context:contexts.size===1?{studyId:first.studyId,engineBuild:first.engineBuild,rulesBuild:first.rulesBuild,design:first.design,subjects:[first.seat1,first.seat2].sort(cmp)}:null,
    counts:{receivedExecutions:receipts.length,uniqueValidExecutions:unique.length,duplicateExecutions,repeatedLegExecutions,blocks:counts},
    issues:[...errors].sort(([a],[b])=>cmp(a,b)).map(([code,count])=>({code,count})),
    blocks, units:invalid?[]:units,
    limitation:"Validates declared evidence structure only; cannot establish authenticity, randomization, independence, or engine legality."
  };
}

const score = (outcome,seat) => outcome==="draw"?0.5:outcome===seat?1:0;
const clamp = x=>Math.min(1,Math.max(0,x));

/** Conditional 95% Hoeffding bound for the mean of independent bounded units. */
export function analyzeStudy(receipts) {
  const validation = validateStudy(receipts);
  const units = validation.units;
  const n = units.length;
  const results = {aSweeps:0,bSweeps:0,seat1Sweeps:0,seat2Sweeps:0,drawContaining:0};
  let sum = 0;
  for (const u of units) {
    sum += (score(u.abOutcome,"seat1")+score(u.baOutcome,"seat2"))/2;
    if (u.abOutcome==="draw" || u.baOutcome==="draw") results.drawContaining++;
    else if (u.abOutcome==="seat1" && u.baOutcome==="seat2") results.aSweeps++;
    else if (u.abOutcome==="seat2" && u.baOutcome==="seat1") results.bSweeps++;
    else if (u.abOutcome==="seat1") results.seat1Sweeps++;
    else results.seat2Sweeps++;
  }
  const mean = n?sum/n:null;
  const half = n?Math.sqrt(Math.log(40)/(2*n)):null;
  const interval = n?[clamp(mean-half),clamp(mean+half)]:null;
  const direction = !interval?"inconclusive":interval[0]>0.5?"subject-a":interval[1]<0.5?"subject-b":"inconclusive";
  const exclusions = Object.entries(validation.counts.blocks).some(([s,c])=>!["eligible","repeated"].includes(s)&&c>0);
  return {
    ...validation,
    analysis:{unitCount:n,subjectA:validation.context?.subjects[0]??null,subjectB:validation.context?.subjects[1]??null,
      estimand:"Mean subject-A score across equal-seat blocks (win=1, draw=0.5, loss=0); aborted blocks excluded.",
      mean,conditional95Interval:interval,method:"Hoeffding bound; assumes independent identically distributed blocks",
      conditionalDirection:direction,excludedBlocksPresent:exclusions,blockOutcomes:results,
      interpretation:n?"Conditional on declared input provenance and independence; exclusions can bias the retained sample. Not causal proof or demonstrated equivalence.":"No admissible independent units; no inferential estimate."}
  };
}


