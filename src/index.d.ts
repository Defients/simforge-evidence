export type Receipt = {
  schemaVersion: 1; studyId: string; executionId: string; blockId: string;
  engineBuild: string; rulesBuild: string; design: "matched-input" | "independent-inputs";
  seat1: string; seat2: string; inputId: string | null;
  outcome: "seat1" | "seat2" | "draw" | "abort";
};
export type BlockStatus = "eligible" | "repeated" | "overlapping" | "conflicting" | "invalid" | "incomplete" | "unverified" | "unresolved";
export interface ValidationReport {
  reportVersion: 1;
  status: "invalid" | "verified" | "partial" | "inconclusive";
  context: {studyId: string; engineBuild: string; rulesBuild: string; design: Receipt["design"]; subjects: string[]} | null;
  counts: {receivedExecutions:number; uniqueValidExecutions:number; duplicateExecutions:number; repeatedLegExecutions:number; blocks:Record<BlockStatus,number>};
  issues: {code:string; count:number}[];
  blocks: {blockId:string; status:BlockStatus; reason:string; executions:number}[];
  units: {blockId:string; seat1Subject:string; seat2Subject:string; abOutcome:Receipt["outcome"]; baOutcome:Receipt["outcome"]}[];
  limitation:string;
}
export interface AnalysisReport extends ValidationReport {
  analysis:{unitCount:number; subjectA:string|null; subjectB:string|null; estimand:string; mean:number|null; conditional95Interval:[number,number]|null; method:string; conditionalDirection:"subject-a"|"subject-b"|"inconclusive"; excludedBlocksPresent:boolean; blockOutcomes:Record<string,number>; interpretation:string};
}
export function validateStudy(receipts: readonly unknown[]): ValidationReport;
export function analyzeStudy(receipts: readonly unknown[]): AnalysisReport;


