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

export type AnnualActivationPoint = {
  date: string;
  score: number;
  natalPromise: number;
  dashaSupport: number;
  transitSupport: number;
  ashtakavargaSupport: number;
  mahadasha: string;
  antardasha: string;
  pratyantar: string;
};

export type AnnualEnergizedPeriod = {
  startDate: string;
  endDate: string;
  peakDate: string;
  peakScore: number;
  averageScore: number;
  mahadasha: string;
  antardasha: string;
  pratyantar: string;
  level: "high" | "relative";
};

export type AnnualActivationChart = {
  generatedAt: string;
  startDate: string;
  endDate: string;
  focus: AnalysisFocus;
  focusLabel: string;
  threshold: number;
  points: AnnualActivationPoint[];
  periods: AnnualEnergizedPeriod[];
  highEnergyPeriodsFound: boolean;
  summary: string;
  sampleIntervalDays: number;
  methodology: string;
};

export type MonthlyConclusion = { month: string; date: string; conclusion: string };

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
  monthlyConclusions: MonthlyConclusion[];
};
