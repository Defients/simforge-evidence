import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { pathToFileURL, fileURLToPath } from "node:url";
import { resolve } from "node:path";

export const ENGINE_SHA256 = "7df75c2c9cf234f7e0afdae7c30f472573dd0abab6a6c8c86f107ff166f9cade";
export const ENGINE_BLOB = "97e2183c3ea78dd900a374a57769c53a760ec328";
export const ENGINE_ID = "chess.js-0.13.4:" + ENGINE_SHA256;
const FENS = [
  "7k/8/5KQ1/8/8/8/8/8 w - - 0 1",
  "k7/8/1QK5/8/8/8/8/8 w - - 0 1"
];
const SUBJECTS = ["mate-aware-v1", "random-v1"];
const ADAPTER_SHA = createHash("sha256").update(readFileSync(fileURLToPath(import.meta.url),"utf8").replace(/\r\n/g,"\n")).digest("hex");
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
function rng(seed) {
  let state = seed >>> 0;
  return () => {state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
}

/** Load precisely the audited third-party release source; never bundle it. */
export async function loadEngine(filename) {
  const file=resolve(filename);
  const actual=createHash("sha256").update(await readFile(file)).digest("hex");
  if(actual!==ENGINE_SHA256) throw new Error("External chess.js source digest mismatch");
  const {Chess}=await import(pathToFileURL(file).href);
  if(typeof Chess!=="function") throw new Error("Chess export unavailable");
  return Chess;
}

export function playLeg(Chess, {fen,subjects,policySeeds,maxPlies}) {
  if (!Number.isSafeInteger(maxPlies)||maxPlies<0||maxPlies>500) throw new Error("Invalid ply cap");
  if (!Array.isArray(subjects)||subjects.length!==2||new Set(subjects).size!==2||subjects.some(s=>!SUBJECTS.includes(s))) throw new Error("Invalid subjects");
  const game=new Chess();
  if(!game.load(fen)) throw new Error("Invalid start FEN");
  if(!subjects.every(s=>Number.isInteger(policySeeds[s])&&policySeeds[s]>=0&&policySeeds[s]<=0xffffffff)) throw new Error("Invalid policy seed"); 
  const randoms=Object.fromEntries(subjects.map(s=>[s,rng(policySeeds[s])]));
  let plies=0;
  while(!game.game_over() && plies<maxPlies) {
    const subject=subjects[game.turn()==="w"?0:1];
    const legal=game.moves().sort();
    if(!legal.length) throw new Error("Nonterminal engine returned no legal moves");
    const mates=subject==="mate-aware-v1"?legal.filter(m=>m.endsWith("#")):[];
    const choices=mates.length?mates:legal;
    const selected=choices[Math.floor(randoms[subject]()*choices.length)];
    if(!game.move(selected)) throw new Error("Engine rejected its own legal action");
    plies++;
  }
  // Never equate a computational cap with a rules-defined draw.
  const outcome=game.in_checkmate()?(game.turn()==="w"?"seat2":"seat1"):game.in_draw()?"draw":"abort";
  return {outcome,plies,finalFen:game.fen(),trace:game.history()};
}

export function generateStudy(Chess,{blocks=24,maxPlies=80,seed=42}={}) {
  if (!Number.isSafeInteger(blocks)||blocks<1||blocks>1000||!Number.isSafeInteger(seed)||seed<0||!Number.isSafeInteger(maxPlies)||maxPlies<1||maxPlies>500) throw new Error("Invalid generation options");
  const rulesBuild="chess-adapter:"+ADAPTER_SHA+":cap-"+maxPlies;
  const studyId="chess-"+hash({blocks,maxPlies,seed,FENS,SUBJECTS,rulesBuild,engine:ENGINE_ID}).slice(0,32);
  const receipts=[],executionEvidence=[];
  for(let i=0;i<blocks;i++){
    const fen=FENS[i%FENS.length];
    const policySeeds=Object.fromEntries(SUBJECTS.map(s=>[s,Number.parseInt(hash([seed,i,s]).slice(0,8),16)]));
    // Complete exogenous input identity; orientation is separately recorded.
    const inputId="sha256:"+hash({fen,policySeeds,maxPlies,rulesBuild,engine:ENGINE_ID});
    const blockId="block-"+i;
    for(let leg=0;leg<2;leg++){
      const subjects=leg?[...SUBJECTS].reverse():[...SUBJECTS];
      const result=playLeg(Chess,{fen,subjects,policySeeds,maxPlies});
      const executionId="game-"+i+"-"+leg;
      receipts.push({schemaVersion:1,studyId,executionId,blockId,engineBuild:ENGINE_ID,rulesBuild,design:"matched-input",seat1:subjects[0],seat2:subjects[1],inputId,outcome:result.outcome});
      executionEvidence.push({executionId,plies:result.plies,outcome:result.outcome,traceHash:"sha256:"+hash(result.trace),finalFen:result.finalFen});
    }
  }
  return {receipts,executionEvidence,manifest:{studyId,engine:ENGINE_ID,sourceBlob:ENGINE_BLOB,rulesBuild,seed,blocks,maxPlies,positions:FENS,subjects:SUBJECTS,receiptHash:"sha256:"+hash(receipts),executionHash:"sha256:"+hash(executionEvidence)}};
}

if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try {
    const argv=process.argv.slice(2);
    if(argv.length%2!==0) throw new Error("Arguments must be key/value pairs");
    const opts={};
    for(let i=0;i<argv.length;i+=2){
      if(!["--engine","--blocks","--max-plies","--seed"].includes(argv[i])||argv[i] in opts) throw new Error("Unknown or duplicate option");
      opts[argv[i]]=argv[i+1];
    }
    if(!opts["--engine"]) throw new Error("Usage: node examples/chess-study.mjs --engine PATH [--blocks 24] [--max-plies 80] [--seed 42]");
    const Chess=await loadEngine(opts["--engine"]);
    const result=generateStudy(Chess,{blocks:Number(opts["--blocks"]??24),maxPlies:Number(opts["--max-plies"]??80),seed:Number(opts["--seed"]??42)});
    for(const row of result.receipts) console.log(JSON.stringify(row));
    console.error(JSON.stringify(result.manifest));
  }catch(err){console.error(err.message);process.exitCode=2;}
}


