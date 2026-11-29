import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { DesktopSidebar } from "@/components/desktop-sidebar";
import { ANALYSIS_DOMAINS, type AnalysisFocus } from "@/lib/astro/dasha-gochar";
import { generateDashaGocharReport } from "@/lib/astro/dasha-gochar-research";
import type { DashaGocharReport } from "@/lib/astro/dasha-gochar-types";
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

function CitedBody({ text, sources, className }: { text: string; sources: DashaGocharReport["sources"]; className: string }) {
  const parts = text.split(/(\[\[\d+\]\]\(https?:\/\/[^)\s]+\))/g);
  return (
    <p className={className}>
      {parts.map((part, index) => {
        const match = part.match(/^\[\[(\d+)\]\]\((https?:\/\/[^)\s]+)\)$/);
        if (!match) return part;
        const source = sources.find((item) => item.url === match[2]);
        return source ? (
          <a key={index} href={source.url} target="_blank" rel="noopener noreferrer" className="ml-1 text-seal underline decoration-seal/40 underline-offset-2">
            [{match[1]}]
          </a>
        ) : part;
      })}
    </p>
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

export function DashaGocharAnalysis() {
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState<BirthProfile[]>([]);
  const [profileId, setProfileId] = useState("");
  const [analysisDate, setAnalysisDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [focus, setFocus] = useState<AnalysisFocus>("overall");
  const [report, setReport] = useState<DashaGocharReport | null>(null);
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
    if (!active || busy) return;
    setBusy(true);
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
            <p className="text-[10px] font-semibold uppercase tracking-[0.23em] text-seal">Research workspace · Parashari framework</p>
            <h1 className="mt-1 font-display text-4xl leading-none sm:text-5xl">Dasha × Gochar Analysis</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted">
              Combine the saved Janma chart, live Vimshottari periods and selected-date transits with sourced Vedic astrology research.
            </p>
          </div>
          <Link to="/charts" className={button}>Birth charts</Link>
        </header>

        <section className="mt-5 grid gap-3 rounded-xl border border-seal/20 bg-[#0d1422]/95 p-4 sm:grid-cols-[1.1fr_0.85fr_1fr_auto] sm:items-end">
          <label className="grid min-w-0 gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
            Birth profile
            <select className={field} value={profileId} onChange={(event) => { setProfileId(event.target.value); setReport(null); const selected = profiles.find((profile) => profile.id === event.target.value); if (selected) setAnalysisDate(localToday(selected.tz)); }}>
              {profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name || "Unnamed"}</option>)}
              {!profiles.length ? <option value="">No saved profiles</option> : null}
            </select>
          </label>
          <label className="grid min-w-0 gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
            Analysis date
            <input className={field} type="date" value={analysisDate} onChange={(event) => { setAnalysisDate(event.target.value); setReport(null); }} />
          </label>
          <label className="grid min-w-0 gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
            Focus area
            <select className={field} value={focus} onChange={(event) => { setFocus(event.target.value as AnalysisFocus); setReport(null); }}>
              <option value="overall">Overall life themes</option>
              {ANALYSIS_DOMAINS.map((domain) => <option key={domain.id} value={domain.id}>{domain.label}</option>)}
            </select>
          </label>
          <button type="button" className={goldButton} onClick={() => void generate()} disabled={!active || !analysisDate || busy}>
            {busy ? "Researching…" : "Generate report"}
          </button>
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
        {busy ? (
          <section className="mt-5 rounded-xl border border-seal/20 bg-card p-5" aria-live="polite">
            <div className="flex items-center gap-3">
              <span className="h-3 w-3 animate-pulse rounded-full bg-seal" />
              <div>
                <h2 className="font-display text-2xl">Researching the chart</h2>
                <p className="text-sm text-muted">Calculating Dasha and Gochar, then comparing classical references and modern interpretations on the live web.</p>
              </div>
            </div>
          </section>
        ) : null}

        {report ? (
          <article className="dasha-report mt-5 grid gap-4">
            <section className="rounded-xl border border-seal/25 bg-[#101827] p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-seal">Live web research · {report.analysisDate}</p>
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
              <CitedBody text={report.executiveSummary} sources={report.sources} className="mt-3 text-sm leading-relaxed text-ink" />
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
                <h3 className="font-display text-3xl">Research findings</h3>
                <div className="mt-3 grid gap-4">
                  {report.sections.map((section) => (
                    <div key={section.title} className="border-t border-line pt-3 first:border-0 first:pt-0">
                      <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-seal">{section.title}</h4>
                      <CitedBody text={section.body} sources={report.sources} className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink" />
                    </div>
                  ))}
                </div>
              </div>
              <aside className="grid content-start gap-3">
                {report.timingWindows.length ? (
                  <section className="rounded-xl border border-line bg-card p-4">
                    <h3 className="font-display text-2xl">Timing windows</h3>
                    <div className="mt-2 grid gap-3">
                      {report.timingWindows.map((window, index) => (
                        <div key={window.period + index} className="border-t border-line pt-2 first:border-0 first:pt-0">
                          <p className="text-xs font-semibold text-seal">{window.period}</p>
                          <p className="mt-1 text-sm font-semibold">{window.theme}</p>
                          <CitedBody text={window.rationale} sources={report.sources} className="mt-1 text-xs leading-relaxed text-muted" />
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
                    <h3 className="font-display text-2xl">Research notes</h3>
                    <ul className="mt-2 grid gap-2 pl-4 text-sm text-muted">
                      {report.researchNotes.map((item, index) => <li key={index} className="list-disc">{item}</li>)}
                    </ul>
                  </section>
                ) : null}
                <section className="rounded-xl border border-seal/20 bg-[#101827] p-4">
                  <h3 className="font-display text-2xl">Sources checked</h3>
                  {report.sources.length ? (
                    <ol className="mt-2 grid gap-2">
                      {report.sources.map((source) => (
                        <li key={source.url}>
                          <a className="break-all text-xs text-seal underline decoration-seal/30 underline-offset-4 hover:decoration-seal" href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>
                        </li>
                      ))}
                    </ol>
                  ) : <p className="mt-2 text-xs text-muted">The research response did not return a source list. Treat source-specific claims as unverified.</p>}
                </section>
              </aside>
            </section>
          </article>
        ) : null}

        <p className="mt-5 text-[11px] leading-relaxed text-muted">
          Gochar uses the sidereal settings from the saved profile. The calculation engine supplies chart facts; live research supplies interpretations and references. Astrology is a traditional belief system, not a scientifically validated way to predict events.
        </p>
      </main>
    </>
  );
}
