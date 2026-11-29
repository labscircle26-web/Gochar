import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { DesktopSidebar } from "@/components/desktop-sidebar";
import { ANALYSIS_DOMAINS, type AnalysisFocus } from "@/lib/astro/dasha-gochar";
import { generateAnnualDashaGocharChart, generateDashaGocharReport } from "@/lib/astro/dasha-gochar-research";
import type { AnnualActivationChart, DashaGocharReport } from "@/lib/astro/dasha-gochar-types";
import { loadActiveId, loadProfiles, type BirthProfile } from "@/lib/astro/library";

const field = "h-12 w-full rounded-md border border-line bg-card px-3 text-sm text-ink";
const button = "inline-flex h-11 items-center justify-center rounded-md border border-line bg-card px-4 text-sm font-semibold text-ink transition hover:border-seal/60 disabled:cursor-not-allowed disabled:opacity-50";
const goldButton = "inline-flex h-11 items-center justify-center rounded-md border border-seal bg-seal px-5 text-sm font-semibold text-seal-ink shadow-[0_0_18px_rgb(240_193_78_/_0.16)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50";

function localToday(timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return part("year") + "-" + part("month") + "-" + part("day");
}

function ScoreRing({ score, label }: { score: number; label: string }) {
  const tone = score >= 68 ? "text-emerald-300" : score < 45 ? "text-rose-300" : "text-seal";
  return (
    <div className="flex min-w-0 flex-col items-center justify-center rounded-xl border border-seal/20 bg-[#111827] px-3 py-4 text-center">
      <span className={"font-display text-4xl leading-none tabular-nums " + tone}>{score}</span>
      <span className="mt-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-muted">{label}</span>
    </div>
  );
}

function ScoreBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="grid gap-1">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-muted">{label}</span>
        <strong className="tabular-nums text-ink">{value}/100</strong>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-[#293145]">
        <div className="h-full rounded-full bg-gradient-to-r from-[#9b7434] to-[#f0c14e]" style={{ width: value + "%" }} />
      </div>
    </div>
  );
}

function chartDateValue(value: string): number {
  const [year, month, day] = value.split("-").map(Number);
  return Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1);
}

function displayChartDate(value: string): string {
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(chartDateValue(value)));
}

function ActivationTrendChart({ chart }: { chart: AnnualActivationChart }) {
  const width = 1000, height = 330, left = 54, right = 22, top = 18, bottom = 42;
  const plotWidth = width - left - right, plotHeight = height - top - bottom;
  const start = chartDateValue(chart.startDate), end = chartDateValue(chart.endDate);
  const xForDate = (date: string) => left + ((chartDateValue(date) - start) / Math.max(1, end - start)) * plotWidth;
  const yForScore = (score: number) => top + ((100 - score) / 100) * plotHeight;
  const points = chart.points.map((point) => ({ ...point, x: xForDate(point.date), y: yForScore(point.score) }));
  const linePath = points.map((point, index) => (index === 0 ? "M" : "L") + point.x.toFixed(1) + " " + point.y.toFixed(1)).join(" ");
  const areaPath = linePath + " L " + points[points.length - 1]!.x.toFixed(1) + " " + (top + plotHeight)
    + " L " + points[0]!.x.toFixed(1) + " " + (top + plotHeight) + " Z";
  const ticks = chart.points.filter((point, index) => index === 0 || point.date.slice(0, 7) !== chart.points[index - 1]!.date.slice(0, 7));

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted">
        <span className="inline-flex items-center gap-2"><span className="h-0.5 w-5 bg-[#f0c14e]" />Combined activation</span>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-5 rounded-sm bg-[#f0c14e]/25" />High-energy windows</span>
        <span className="inline-flex items-center gap-2"><span className="h-0.5 w-5 border-t border-dashed border-[#d6a84d]" />Threshold ({chart.threshold})</span>
      </div>
      <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-[#0d1422] p-2">
        <svg viewBox={"0 0 " + width + " " + height} role="img" aria-label={"One-year birth chart, Gochar and Dasha activation, " + chart.points.length + " samples"} className="block min-w-[680px] w-full">
          {chart.periods.filter((period) => period.level === "high").map((period, index) => {
            const x = xForDate(period.startDate), x2 = xForDate(period.endDate);
            return <rect key={index} x={x} y={top} width={Math.max(3, x2 - x)} height={plotHeight} fill="#f0c14e" opacity="0.13" rx="3" />;
          })}
          {[40, 50, 60, 70, 80, 90].map((value) => (
            <g key={value}>
              <line x1={left} x2={width - right} y1={yForScore(value)} y2={yForScore(value)} stroke="#536076" strokeOpacity="0.35" strokeDasharray="3 6" />
              <text x={left - 12} y={yForScore(value) + 4} textAnchor="end" fontSize="12" fill="#a7b0c1">{value}</text>
            </g>
          ))}
          <line x1={left} x2={width - right} y1={yForScore(chart.threshold)} y2={yForScore(chart.threshold)} stroke="#d6a84d" strokeOpacity="0.9" strokeDasharray="7 5" />
          <path d={areaPath} fill="#d6a84d" fillOpacity="0.12" />
          <path d={linePath} fill="none" stroke="#f0c14e" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
          {points.filter((_, index) => index % 4 === 0 || index === points.length - 1).map((point) => (
            <circle key={point.date} cx={point.x} cy={point.y} r="3.5" fill="#f8e7b5" stroke="#a67c2d" strokeWidth="1.5">
              <title>{displayChartDate(point.date)} · {point.score}/100 · {point.mahadasha}/{point.antardasha}</title>
            </circle>
          ))}
          {ticks.map((point) => (
            <g key={point.date}>
              <line x1={xForDate(point.date)} x2={xForDate(point.date)} y1={top + plotHeight} y2={top + plotHeight + 5} stroke="#8893a8" />
              <text x={xForDate(point.date)} y={height - 12} textAnchor="middle" fontSize="12" fill="#a7b0c1">
                {new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" }).format(new Date(chartDateValue(point.date)))}
              </text>
            </g>
          ))}
          <text x={left} y="12" fontSize="10" fill="#a7b0c1">100</text>
          <text x={left} y={height - 2} fontSize="10" fill="#a7b0c1">0</text>
        </svg>
      </div>
    </div>
  );
}

export function DashaGocharAnalysis() {
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState<BirthProfile[]>([]);
  const [profileId, setProfileId] = useState("");
  const [analysisDate, setAnalysisDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [focus, setFocus] = useState<AnalysisFocus>("overall");
  const [report, setReport] = useState<DashaGocharReport | null>(null);
  const [annualChart, setAnnualChart] = useState<AnnualActivationChart | null>(null);
  const [viewMode, setViewMode] = useState<"report" | "chart">("report");
  const [chartBusy, setChartBusy] = useState(false);
  const [chartError, setChartError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const next = loadProfiles();
    setProfiles(next);
    const active = loadActiveId();
    const selected = active && next.some((profile) => profile.id === active) ? active : next[0]?.id ?? "";
    setProfileId(selected);
    const profile = next.find((item) => item.id === selected);
    if (profile) setAnalysisDate(localToday(profile.tz));
    setLoaded(true);
  }, []);

  const active = profiles.find((profile) => profile.id === profileId) ?? null;
  const focusLabel = useMemo(
    () => focus === "overall" ? "Overall" : ANALYSIS_DOMAINS.find((domain) => domain.id === focus)?.label ?? "Overall",
    [focus],
  );

  async function generate() {
    if (!active || busy || chartBusy) return;
    setBusy(true);
    setViewMode("report");
    setError(null);
    setReport(null);
    try {
      const result = await generateDashaGocharReport({
        data: { profile: active, analysisDate, focus },
      });
      setReport(result);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The report could not be generated.");
    } finally {
      setBusy(false);
    }
  }

  async function generateYearChart() {
    if (!active || busy || chartBusy) return;
    setChartBusy(true);
    setViewMode("chart");
    setChartError(null);
    setAnnualChart(null);
    try {
      const result = await generateAnnualDashaGocharChart({
        data: { profile: active, analysisDate, focus },
      });
      setAnnualChart(result);
    } catch (reason) {
      setChartError(reason instanceof Error ? reason.message : "The one-year chart could not be generated.");
    } finally {
      setChartBusy(false);
    }
  }

  const selectedDomain = report ? report.scores.domains.find((domain) => domain.id === report.focus) : undefined;
  const selectedScore = report
    ? report.focus === "overall"
      ? report.scores.overallScore
      : selectedDomain?.score ?? report.scores.selectedScore
    : 0;

  return (
    <>
      <DesktopSidebar active="analysis" />
      <main className="dasha-analysis-page min-h-screen w-full px-4 py-6 sm:px-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.23em] text-seal">Rule engine · Parashari framework</p>
            <h1 className="mt-1 font-display text-4xl leading-none sm:text-5xl">Dasha × Gochar Analysis</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted">
              Combine the saved Janma chart, live Vimshottari periods and selected-date transits using Gochar's built-in Jyotish rule engine. No external AI call is used.
            </p>
          </div>
          <Link to="/charts" className={button}>Birth charts</Link>
        </header>

        <section className="mt-5 grid gap-3 rounded-xl border border-seal/20 bg-[#0d1422]/95 p-4 sm:grid-cols-[1.1fr_0.85fr_1fr_auto] sm:items-end">
          <label className="grid min-w-0 gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
            Birth profile
            <select className={field} value={profileId} onChange={(event) => { setProfileId(event.target.value); setReport(null); setAnnualChart(null); const selected = profiles.find((profile) => profile.id === event.target.value); if (selected) setAnalysisDate(localToday(selected.tz)); }}>
              {profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name || "Unnamed"}</option>)}
              {!profiles.length ? <option value="">No saved profiles</option> : null}
            </select>
          </label>
          <label className="grid min-w-0 gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
            Analysis date
            <input className={field} type="date" value={analysisDate} onChange={(event) => { setAnalysisDate(event.target.value); setReport(null); setAnnualChart(null); }} />
          </label>
          <label className="grid min-w-0 gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
            Focus area
            <select className={field} value={focus} onChange={(event) => { setFocus(event.target.value as AnalysisFocus); setReport(null); setAnnualChart(null); }}>
              <option value="overall">Overall life themes</option>
              {ANALYSIS_DOMAINS.map((domain) => <option key={domain.id} value={domain.id}>{domain.label}</option>)}
            </select>
          </label>
          <div className="grid gap-2">
            <button type="button" className={goldButton} onClick={() => void generate()} disabled={!active || !analysisDate || busy || chartBusy}>
              {busy ? "Running rules…" : "Generate report"}
            </button>
            <button type="button" className={button + " border-seal/50 text-seal"} onClick={() => void generateYearChart()} disabled={!active || !analysisDate || busy || chartBusy}>
              {chartBusy ? "Scanning 12 months…" : "1-year energized chart"}
            </button>
          </div>
        </section>

        {!loaded ? <p className="mt-5 text-sm text-muted">Loading saved birth charts…</p> : null}
        {loaded && profiles.length === 0 ? (
          <section className="mt-5 rounded-xl border border-seal/20 bg-card p-5">
            <h2 className="font-display text-3xl">Start with a birth chart</h2>
            <p className="mt-2 max-w-xl text-sm text-muted">Dasha × Gochar needs a saved date, time and place so Gochar can calculate the natal chart and Vimshottari periods accurately.</p>
            <Link to="/charts" className={"mt-4 " + goldButton}>Create birth chart</Link>
          </section>
        ) : null}
        {error ? (
          <div role="alert" className="mt-4 rounded-lg border border-rose-400/30 bg-rose-950/20 px-4 py-3 text-sm text-rose-100">
            {error === "Unauthorized" ? (
              <span>Sign in to run a private chart report. <Link to="/login" className="ml-1 underline underline-offset-2">Sign in</Link></span>
            ) : error}
          </div>
        ) : null}
        {chartError ? (
          <div role="alert" className="mt-4 rounded-lg border border-rose-400/30 bg-rose-950/20 px-4 py-3 text-sm text-rose-100">
            {chartError === "Unauthorized" ? (
              <span>Sign in to generate a private annual chart. <Link to="/login" className="ml-1 underline underline-offset-2">Sign in</Link></span>
            ) : chartError}
          </div>
        ) : null}
        {chartBusy ? (
          <section className="mt-5 rounded-xl border border-seal/20 bg-card p-5" aria-live="polite">
            <div className="flex items-center gap-3">
              <span className="h-3 w-3 animate-pulse rounded-full bg-seal" />
              <div>
                <h2 className="font-display text-2xl">Scanning the next 12 months</h2>
                <p className="text-sm text-muted">Recalculating Gochar and Vimshottari Dasha every three days against your saved birth chart.</p>
              </div>
            </div>
          </section>
        ) : null}
        {annualChart && viewMode === "chart" ? (
          <article className="mt-5 grid gap-4">
            <section className="rounded-xl border border-seal/25 bg-[#101827] p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-seal">Birth chart × Gochar × Vimshottari</p>
                  <h2 className="mt-1 font-display text-3xl leading-tight sm:text-4xl">1-Year Energized Periods</h2>
                  <p className="mt-1 text-xs text-muted">{active?.name || "Saved birth chart"} · {annualChart.focusLabel} · {displayChartDate(annualChart.startDate)} – {displayChartDate(annualChart.endDate)}</p>
                </div>
                <div className="flex gap-2 print:hidden">
                  {report ? <button type="button" className={button} onClick={() => setViewMode("report")}>Back to report</button> : null}
                  <button type="button" className={button} onClick={() => window.print()}>Print / Save PDF</button>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <ScoreRing score={Math.round(annualChart.points.reduce((sum, point) => sum + point.score, 0) / annualChart.points.length)} label="Year average" />
                <ScoreRing score={Math.max(...annualChart.points.map((point) => point.score))} label="Peak activation" />
                <ScoreRing score={annualChart.threshold} label="High-energy threshold" />
                <ScoreRing score={annualChart.periods.length} label="Peak windows" />
              </div>
              <p className="mt-3 text-sm leading-relaxed text-ink">{annualChart.summary}</p>
              <p className="mt-2 text-xs leading-relaxed text-muted">{annualChart.methodology}</p>
            </section>
            <section className="rounded-xl border border-line bg-card p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-3xl">Activation timeline</h3>
                  <p className="mt-1 text-xs text-muted">Combined support index · samples every {annualChart.sampleIntervalDays} days</p>
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-seal">High activation = {annualChart.threshold}+</span>
              </div>
              <div className="mt-4"><ActivationTrendChart chart={annualChart} /></div>
            </section>
            <section className="rounded-xl border border-line bg-card p-4 sm:p-5">
              <h3 className="font-display text-3xl">Strongest periods</h3>
              {annualChart.periods.length ? (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {annualChart.periods.map((period, index) => (
                    <div key={period.startDate + index} className="rounded-lg border border-line bg-[#101827]/65 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-sm text-ink">{period.level === "high" ? "High-energy window" : "Relative peak"}</strong>
                        <span className="font-display text-3xl tabular-nums text-seal">{period.peakScore}</span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-seal">{displayChartDate(period.startDate)} – {displayChartDate(period.endDate)}</p>
                      <p className="mt-2 text-sm text-ink">Peak: {displayChartDate(period.peakDate)} · Average: {period.averageScore}</p>
                      <p className="mt-1 text-xs text-muted">Mahadasha {period.mahadasha} · Antardasha {period.antardasha} · Pratyantardasha {period.pratyantar}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted">No pronounced activation peaks were found in this year.</p>
              )}
            </section>
            <p className="text-[11px] leading-relaxed text-muted">High-energy windows use a fixed screening threshold and relative ranking. Their dates are approximate to the scan interval; the score is a traditional astrology support index, not an event probability.</p>
          </article>
        ) : null}
        {busy ? (
          <section className="mt-5 rounded-xl border border-seal/20 bg-card p-5" aria-live="polite">
            <div className="flex items-center gap-3">
              <span className="h-3 w-3 animate-pulse rounded-full bg-seal" />
              <div>
                <h2 className="font-display text-2xl">Running the rule engine</h2>
                <p className="text-sm text-muted">Calculating Dasha and Gochar, then evaluating natal promise, planetary lordships, aspects and the rule catalogue.</p>
              </div>
            </div>
          </section>
        ) : null}

        {report && viewMode === "report" ? (
          <article className="dasha-report mt-5 grid gap-4">
            <section className="rounded-xl border border-seal/25 bg-[#101827] p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-seal">Rule-based Jyotish engine · {report.analysisDate}</p>
                  <h2 className="mt-1 font-display text-3xl leading-tight sm:text-4xl">{report.headline}</h2>
                  <p className="mt-1 text-xs text-muted">{report.profileName} · {report.focus === "overall" ? "Overall" : ANALYSIS_DOMAINS.find((domain) => domain.id === report.focus)?.label} · Generated {new Date(report.generatedAt).toLocaleString()}</p>
                </div>
                <div className="flex gap-2 print:hidden">
                  <button type="button" className={button} onClick={() => window.print()}>Print / Save PDF</button>
                  <button type="button" className={button} onClick={() => void navigate({ to: "/charts" })}>Birth chart</button>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                <ScoreRing score={selectedScore} label={report.focus === "overall" ? "Overall index" : focusLabel + " index"} />
                <ScoreRing score={report.scores.components.natalPromise} label="Natal promise" />
                <ScoreRing score={report.scores.components.dashaSupport} label="Dasha support" />
                <ScoreRing score={report.scores.components.transitSupport} label="Gochar support" />
                <ScoreRing score={report.scores.components.ashtakavargaSupport} label="Ashtakavarga" />
              </div>
              <p className="mt-3 text-sm leading-relaxed text-ink">{report.executiveSummary}</p>
              <p className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-muted">
                {report.methodology} The number is a symbolic astrology support index, not a probability of an event.
              </p>
            </section>

            <section className="grid gap-3 sm:grid-cols-2">
              {report.scores.domains.map((domain) => (
                <div key={domain.id} className="rounded-lg border border-line bg-card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-ink">{domain.label}</h3>
                      <p className="mt-1 text-xs text-muted">{domain.summary}</p>
                    </div>
                    <strong className="font-display text-3xl tabular-nums text-seal">{domain.score}</strong>
                  </div>
                  <div className="mt-3 grid gap-2">
                    <ScoreBar label="Natal promise" value={domain.natalPromise} />
                    <ScoreBar label="Dasha support" value={domain.dashaSupport} />
                    <ScoreBar label="Transit activation" value={domain.transitSupport} />
                    <ScoreBar label="Ashtakavarga support" value={domain.ashtakavargaSupport} />
                  </div>
                  <p className="mt-3 text-[11px] text-muted">Houses considered: {domain.houses.join(", ")}</p>
                </div>
              ))}
            </section>

            <section className="grid gap-3 lg:grid-cols-[1.25fr_0.75fr]">
              <div className="rounded-xl border border-line bg-card p-4 sm:p-5">
                <h3 className="font-display text-3xl">Bot analysis</h3>
                <p className="mt-1 text-xs text-muted">Each conclusion is generated from Gochar's explicit rule checks and the chart evidence shown below.</p>
                <div className="mt-3 grid gap-4">
                  {report.sections.map((section) => (
                    <div key={section.title} className="border-t border-line pt-3 first:border-0 first:pt-0">
                      <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-seal">{section.title}</h4>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">{section.body}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-5 border-t border-line pt-4">
                  <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-seal">Triggered chart rules</h4>
                  <div className="mt-3 grid gap-3">
                    {report.findings
                      .filter((finding) => report.focus === "overall" || finding.domainId === report.focus)
                      .slice(0, 12)
                      .map((finding, index) => (
                        <div key={finding.id + finding.domainId + index} className="rounded-lg border border-line bg-[#101827]/60 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <strong className="text-sm text-ink">{finding.title}</strong>
                            <span className="text-[10px] uppercase tracking-wide text-muted">{finding.tone}</span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-muted">{finding.domainLabel} · {finding.statement}</p>
                          {finding.evidence.length ? (
                            <ul className="mt-2 grid gap-1 pl-4 text-xs text-ink/80">
                              {finding.evidence.slice(0, 5).map((item, evidenceIndex) => (
                                <li key={evidenceIndex} className="list-disc">{item}</li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      ))}
                  </div>
                </div>
              </div>
              <aside className="grid content-start gap-3">
                {report.timingWindows.length ? (
                  <section className="rounded-xl border border-line bg-card p-4">
                    <h3 className="font-display text-2xl">Current Dasha periods</h3>
                    <div className="mt-2 grid gap-3">
                      {report.timingWindows.map((window, index) => (
                        <div key={window.period + index} className="border-t border-line pt-2 first:border-0 first:pt-0">
                          <p className="text-xs font-semibold text-seal">{window.period}</p>
                          <p className="mt-1 text-sm font-semibold">{window.theme}</p>
                          <p className="mt-1 text-xs leading-relaxed text-muted">{window.rationale}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                ) : null}
                {report.watchouts.length ? (
                  <section className="rounded-xl border border-line bg-card p-4">
                    <h3 className="font-display text-2xl">Points to watch</h3>
                    <ul className="mt-2 grid gap-2 pl-4 text-sm text-muted">
                      {report.watchouts.map((item, index) => <li key={index} className="list-disc">{item}</li>)}
                    </ul>
                  </section>
                ) : null}
                {report.researchNotes.length ? (
                  <section className="rounded-xl border border-line bg-card p-4">
                    <h3 className="font-display text-2xl">Engine notes</h3>
                    <ul className="mt-2 grid gap-2 pl-4 text-sm text-muted">
                      {report.researchNotes.map((item, index) => <li key={index} className="list-disc">{item}</li>)}
                    </ul>
                  </section>
                ) : null}
                <section className="rounded-xl border border-seal/20 bg-[#101827] p-4">
                  <h3 className="font-display text-2xl">Bot rule engine</h3>
                  <p className="mt-1 text-xs text-muted">Rules pack v{report.ruleBookVersion} · {report.rulesApplied.length} rule families evaluated · No external AI call</p>
                  <div className="mt-3 grid gap-3">
                    {report.rulesApplied.map((rule) => (
                      <div key={rule.id} className="border-t border-line pt-2 first:border-0 first:pt-0">
                        <strong className="text-xs text-ink">{rule.title}</strong>
                        <p className="mt-1 text-[11px] leading-relaxed text-muted">Checks: {rule.checks}</p>
                        <p className="mt-1 text-[11px] leading-relaxed text-ink/80">How it is interpreted: {rule.interpretation}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </aside>
            </section>
          </article>
        ) : null}

        <p className="mt-5 text-[11px] leading-relaxed text-muted">
          Gochar uses the sidereal settings from the saved profile. The deterministic rule engine evaluates chart facts, applies explicit Jyotish rules and produces the interpretations and score without an external AI request. Astrology is a traditional belief system, not a scientifically validated way to predict events.
        </p>
      </main>
    </>
  );
}
