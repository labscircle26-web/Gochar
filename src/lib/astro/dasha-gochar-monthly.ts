import type { AnalysisDomainId, AnalysisFocus, DomainScore } from "./dasha-gochar";

export type MonthlySample = { date: string; month: string };
export type MonthlyConclusion = { month: string; date: string; conclusion: string };

export function getMonthlySampleDates(startDate: string, count = 12): MonthlySample[] {
  const [year, month, day] = startDate.split("-").map(Number);
  const parsed = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 0));
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(startDate)
    || !year || !month || !day
    || parsed.getUTCFullYear() !== year
    || parsed.getUTCMonth() !== month - 1
    || parsed.getUTCDate() !== day
    || !Number.isInteger(count) || count < 1 || count > 24
  ) throw new Error("Choose a valid start date for the monthly report.");

  return Array.from({ length: count }, (_, index) => {
    const sample = index === 0 ? parsed : new Date(Date.UTC(year, month - 1 + index, 15));
    const date = [
      sample.getUTCFullYear(),
      String(sample.getUTCMonth() + 1).padStart(2, "0"),
      String(sample.getUTCDate()).padStart(2, "0"),
    ].join("-");
    return {
      date,
      month: new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(sample),
    };
  });
}

function toneFor(score: number): string {
  if (score >= 68) return "supportive";
  if (score >= 56) return "somewhat supportive";
  if (score >= 45) return "mixed";
  return "more demanding";
}

function focusLabel(focus: AnalysisDomainId): string {
  const labels: Record<AnalysisDomainId, string> = {
    career: "Career & work",
    wealth: "Money & wealth",
    relationships: "Relationships",
    education: "Education & skills",
    home: "Home & property",
    wellbeing: "Health & wellbeing",
    travel: "Travel & spirituality",
  };
  return labels[focus];
}

export function buildMonthlyConclusion(input: {
  month: string;
  date: string;
  score: number;
  focus: AnalysisFocus;
  domains: Pick<DomainScore, "id" | "label" | "score">[];
  dasha: string;
}): MonthlyConclusion {
  const { month, date, score, focus, domains, dasha } = input;
  const relevant = focus === "overall" ? domains : domains.filter((domain) => domain.id === focus);
  const ranked = [...relevant].sort((a, b) => b.score - a.score);
  const strongest = ranked[0];
  const weakest = ranked[ranked.length - 1];
  const selectedLabel = focus === "overall" ? "overall" : strongest?.label ?? focusLabel(focus);
  const tone = toneFor(score);

  let conclusion: string;
  if (focus === "overall") {
    const comparison = strongest && weakest && strongest.id !== weakest.id
      ? strongest.label + " has the clearest support, while " + weakest.label + " may need more patience."
      : strongest
        ? strongest.label + " has the clearest support."
        : "The chart signals are fairly balanced.";
    const guidance = score >= 68
      ? "Use the month to move sensible plans forward without becoming overconfident."
      : score >= 56
        ? "Steady progress is possible, but keep expectations practical."
        : score >= 45
          ? "Keep plans flexible and give important decisions enough time."
          : "Prioritise essential responsibilities, avoid unnecessary risks and do not force outcomes.";
    conclusion = month + " looks " + tone + " " + selectedLabel + ". " + comparison
      + " The active " + dasha + " period, read with the birth chart and monthly Gochar, is the timing backdrop. " + guidance;
  } else {
    const guidance = score >= 68
      ? "This is a reasonable month to make progress through consistent effort."
      : score >= 56
        ? "Progress is possible, although patience and follow-through will matter."
        : score >= 45
          ? "Results may be uneven, so keep plans flexible and avoid rushing decisions."
          : "Keep expectations measured, focus on essentials and avoid unnecessary risks.";
    conclusion = month + " looks " + tone + " for " + selectedLabel + ". The active "
      + dasha + " period, read with the birth chart and monthly Gochar, sets the timing. " + guidance;
  }
  return { month, date, conclusion };
}
