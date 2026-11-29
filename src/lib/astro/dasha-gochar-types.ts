import type { AyanamsaId, NodeMode } from "./constants";
import type { AnalysisFocus, AnalysisDomainId, DashaGocharScores } from "./dasha-gochar";
import type { RuleDefinition } from "./dasha-gochar-rulebook";

export type ResearchProfileInput = {
  id: string;
  name: string;
  label: string;
  lat: number;
  lon: number;
  tz: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  ayanamsa: AyanamsaId;
  node: NodeMode;
};

export type DashaGocharRequest = {
  profile: ResearchProfileInput;
  analysisDate: string;
  focus: AnalysisFocus;
};

export type ReportSection = { title: string; body: string };
export type TimingWindow = { period: string; theme: string; rationale: string };

export type RuleFinding = {
  id: string;
  domainId: AnalysisDomainId | "general";
  domainLabel: string;
  title: string;
  tone: "supportive" | "challenging" | "mixed" | "informational";
  statement: string;
  evidence: string[];
};

export type DashaGocharReport = {
  generatedAt: string;
  analysisDate: string;
  profileName: string;
  focus: AnalysisFocus;
  scores: DashaGocharScores;
  headline: string;
  executiveSummary: string;
  sections: ReportSection[];
  timingWindows: TimingWindow[];
  watchouts: string[];
  researchNotes: string[];
  findings: RuleFinding[];
  rulesApplied: RuleDefinition[];
  ruleBookVersion: string;
  researchMode: "rules";
  methodology: string;
};
