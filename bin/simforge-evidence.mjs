#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { analyzeStudy, validateStudy } from "../src/index.mjs";
const [command, path, ...extras] = process.argv.slice(2);
const help = "Usage: simforge-evidence <verify|compare> <file.json|file.ndjson|->\nExit: 0 report usable, 2 invalid input/evidence, 3 partial/inconclusive. JSON output.";
try {
  if (command==="--help" || command==="-h") { console.log(help); }
  else {
    if (!["verify","compare"].includes(command)||!path||extras.length) throw new Error(help);
    const text = readFileSync(path==="-"?0:path,"utf8").replace(/^\uFEFF/,"").trim();
    const receipts = text.startsWith("[")?JSON.parse(text):text?text.split(/\r?\n/).filter(line=>line.trim()).map(line=>JSON.parse(line)):[];
    const result = command==="compare"?analyzeStudy(receipts):validateStudy(receipts);
    console.log(JSON.stringify(result,null,2));
    process.exitCode=result.status==="invalid"?2:result.status==="inconclusive" || result.status==="partial" || result.analysis?.conditionalDirection==="inconclusive"?3:0;
  }
} catch(err) { console.error(err.message); process.exitCode=2; }


