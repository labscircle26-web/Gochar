import type { AnalysisFocus } from "./dasha-gochar";

export type ActivationPoint = {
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

export type EnergizedPeriod = {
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
  points: ActivationPoint[];
  periods: EnergizedPeriod[];
  highEnergyPeriodsFound: boolean;
  summary: string;
  sampleIntervalDays: number;
  methodology: string;
};

function dateNumber(value: string): number {
  const [year, month, day] = value.split("-").map(Number);
  return Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1);
}

function shiftDate(value: string, days: number): string {
  const date = new Date(dateNumber(value) + days * 86_400_000);
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function average(values: number[]): number {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function toPeriod(
  points: ActivationPoint[],
  sampleIntervalDays: number,
  level: EnergizedPeriod["level"],
): EnergizedPeriod {
  const peak = points.reduce((best, point) => point.score > best.score ? point : best, points[0]!);
  return {
    startDate: points[0]!.date,
    endDate: shiftDate(points[points.length - 1]!.date, sampleIntervalDays),
    peakDate: peak.date,
    peakScore: peak.score,
    averageScore: Math.round(average(points.map((point) => point.score)) * 10) / 10,
    mahadasha: peak.mahadasha,
    antardasha: peak.antardasha,
    pratyantar: peak.pratyantar,
    level,
  };
}

/**
 * Finds runs above the stronger activation threshold. If none qualify, returns
 * up to three relative local peaks rather than labelling weak dates as "high".
 */
export function identifyEnergizedPeriods(
  points: ActivationPoint[],
  sampleIntervalDays = 3,
): { threshold: number; periods: EnergizedPeriod[]; highEnergyPeriodsFound: boolean; summary: string } {
  if (!points.length) {
    return { threshold: 62, periods: [], highEnergyPeriodsFound: false, summary: "No annual samples were produced." };
  }
  const sorted = points.map((point) => point.score).sort((a, b) => a - b);
  const percentileIndex = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * 0.75));
  const threshold = Math.max(62, Math.round(sorted[percentileIndex]!));
  const scoreSpread = sorted[sorted.length - 1]! - sorted[0]!;
  if (scoreSpread < 3) {
    return {
      threshold,
      periods: [],
      highEnergyPeriodsFound: false,
      summary: "No pronounced peaks were found in this year. The combined activation score stays relatively even.",
    };
  }
  const runs: ActivationPoint[][] = [];
  let run: ActivationPoint[] = [];
  for (const point of points) {
    if (point.score >= threshold) {
      run.push(point);
    } else if (run.length) {
      runs.push(run);
      run = [];
    }
  }
  if (run.length) runs.push(run);

  let periods = runs
    .map((items) => toPeriod(items, sampleIntervalDays, "high"))
    .sort((a, b) => b.peakScore - a.peakScore || b.averageScore - a.averageScore)
    .slice(0, 6);

  if (!periods.length && points.length > 2) {
    const peaks = points.filter((point, index) => {
      const previous = points[index - 1]?.score ?? Number.NEGATIVE_INFINITY;
      const next = points[index + 1]?.score ?? Number.NEGATIVE_INFINITY;
      return point.score >= previous && point.score >= next;
    }).sort((a, b) => b.score - a.score);
    const chosen: ActivationPoint[] = [];
    for (const peak of peaks) {
      if (chosen.every((item) => Math.abs(dateNumber(item.date) - dateNumber(peak.date)) > 21 * 86_400_000)) {
        chosen.push(peak);
      }
      if (chosen.length === 3) break;
    }
    periods = chosen.map((point) => toPeriod([point], sampleIntervalDays, "relative"));
  }

  const highEnergyPeriodsFound = periods.some((period) => period.level === "high");
  const summary = highEnergyPeriodsFound
    ? periods.length + " high-activation windows crossed the " + threshold + "/100 screening threshold. Windows are approximate to the " + sampleIntervalDays + "-day scan interval."
    : periods.length
      ? "No period crossed the " + threshold + "/100 high-activation threshold. The chart shows the strongest relative peaks instead; these are not classified as highly energized."
      : "No pronounced peaks were found in this year. The combined activation score stays relatively even.";
  return { threshold, periods, highEnergyPeriodsFound, summary };
}
