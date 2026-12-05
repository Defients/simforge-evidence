// Invoke the generator and CLI explicitly without platform-specific shell pipes.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

function run(file, args = [], input) {
  const result = spawnSync(process.execPath, [
    fileURLToPath(new URL(file, import.meta.url)), ...args
  ], { input, encoding: "utf8" });
  if (result.error || result.status !== 0) {
    throw new Error(result.error?.message ?? result.stderr ?? "Demo subprocess failed");
  }
  return result.stdout;
}

const receipts = run("./generate.mjs");
const report = JSON.parse(run("../bin/simforge-evidence.mjs", ["compare", "-"], receipts));
if (report.status !== "verified" || report.analysis?.unitCount !== 150 ||
    report.analysis?.conditionalDirection !== "subject-b") {
  throw new Error("Unexpected toy study result");
}
console.log(JSON.stringify({ status: report.status, counts: report.counts, analysis: report.analysis }, null, 2));
