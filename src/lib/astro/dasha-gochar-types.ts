import type { AyanamsaId, NodeMode } from "./constants";
import type { AnalysisFocus, DashaGocharScores } from "./dasha-gochar";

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

export type ResearchSource = { title: string; url: string; domain: string };
export type ReportSection = { title: string; body: string };
export type TimingWindow = { period: string; theme: string; rationale: string };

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
  sources: ResearchSource[];
  researchMode: "live";
  methodology: string;
};
