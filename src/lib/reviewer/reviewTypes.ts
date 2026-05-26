export type RiskLevel = "low" | "medium" | "high";

export type RiskyFile = {
  path: string;
  risk: RiskLevel;
  reason: string;
};

export type ReviewFinding = {
  title: string;
  detail: string;
  severity: RiskLevel;
  filePath?: string;
};

export type SuggestedTest = {
  title: string;
  detail: string;
  filePath?: string;
};

export type ReviewResult = {
  summary: string;
  riskyFiles: RiskyFile[];
  possibleBugs: ReviewFinding[];
  suggestions: ReviewFinding[];
  suggestedTests: SuggestedTest[];
};
