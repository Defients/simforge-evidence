import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadEngine, playLeg, generateStudy, ENGINE_ID } from "./chess-study.mjs";
import { validateStudy, analyzeStudy } from "../src/index.mjs";
const enginePath=process.env.SIMFORGE_CHESS_ENGINE;
if(!enginePath) throw new Error("Set SIMFORGE_CHESS_ENGINE to the audited chess.js source path");
const Chess=await loadEngine(enginePath);
const subjects=["mate-aware-v1","random-v1"];
const policySeeds={"mate-aware-v1":123,"random-v1":456};
const options={subjects,policySeeds,maxPlies:80};
test("wrong external source digest refuses execution",async()=>{
  await assert.rejects(loadEngine(fileURLToPath(import.meta.url)),/digest mismatch/);
});
test("mate-aware policy uses actual engine legal mate",()=>{
  const r=playLeg(Chess,{...options,fen:"7k/8/5KQ1/8/8/8/8/8 w - - 0 1"});
  assert.equal(r.outcome,"seat1");
  assert.equal(r.plies,1);
  assert.match(r.trace[0],/#$/);
});
test("already checkmated black means seat1 wins without playing",()=>{
  const r=playLeg(Chess,{...options,fen:"7k/5KQ1/8/8/8/8/8/8 b - - 0 1"});
  assert.equal(r.outcome,"seat1");
  assert.equal(r.plies,0);
});
test("stalemate resolves as rules-defined draw",()=>{
  const r=playLeg(Chess,{...options,fen:"7k/5K2/6Q1/8/8/8/8/8 b - - 0 1"});
  assert.equal(r.outcome,"draw");
  assert.equal(r.plies,0);
});
test("cap is abort rather than fabricated draw",()=>{
  const r=playLeg(Chess,{...options,fen:"7k/8/5KQ1/8/8/8/8/8 w - - 0 1",maxPlies:0});
  assert.equal(r.outcome,"abort");
});
test("seeded external game study repeats byte-for-byte",()=>{
  const a=generateStudy(Chess,{blocks:12,seed:42,maxPlies:80});
  const b=generateStudy(Chess,{blocks:12,seed:42,maxPlies:80});
  assert.deepEqual(a,b);
  assert.equal(a.receipts.length,24);
  assert.equal(a.executionEvidence.length,24);
  assert.equal(a.receipts[0].engineBuild,ENGINE_ID);
  for(let i=0;i<24;i+=2){
    const [ab,ba]=a.receipts.slice(i,i+2);
    assert.equal(ab.inputId,ba.inputId);
    assert.equal(ab.seat1,ba.seat2);
    assert.equal(ab.seat2,ba.seat1);
  }
  const report=analyzeStudy(a.receipts);
  assert.notEqual(report.status,"invalid");
  assert.ok(report.analysis.unitCount>0);
  assert.equal(report.analysis.unitCount+report.counts.blocks.unresolved,12);
});
test("exact engine reruns cannot increase sample size",()=>{
  const {receipts}=generateStudy(Chess,{blocks:8,seed:43,maxPlies:80});
  const initial=analyzeStudy(receipts);
  const repeated=analyzeStudy([...receipts,...receipts]);
  assert.equal(repeated.analysis.unitCount,initial.analysis.unitCount);
  assert.equal(repeated.counts.duplicateExecutions,receipts.length);
  assert.deepEqual(repeated.analysis.conditional95Interval,initial.analysis.conditional95Interval);
  assert.deepEqual(validateStudy(receipts),validateStudy([...receipts].reverse()));
});


test("published example fixtures reproduce from engine to report", async () => {
  const { readFile } = await import("node:fs/promises");
  const read = name => readFile(new URL("./evidence/" + name, import.meta.url), "utf8");
  const {receipts, manifest} = generateStudy(Chess, {blocks:24, maxPlies:80, seed:42});
  assert.deepEqual(receipts, (await read("chess-receipts.ndjson")).trim().split(/\r?\n/).map(JSON.parse));
  assert.deepEqual(manifest, JSON.parse(await read("chess-manifest.json")));
  assert.deepEqual(analyzeStudy(receipts), JSON.parse(await read("chess-report.json")));
});
