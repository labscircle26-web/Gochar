import {
  computeSky,
  computeTransitPositions,
  houseFrom,
  separation,
  signIndex,
  vimshottari,
} from "./calc";
import { GRAHA_NAME, RASHIS, SIGN_LORD, type GrahaId } from "./constants";
import { ashtakavarga } from "./ashtakavarga";
import { calculateDashaGocharScores, ANALYSIS_DOMAINS } from "./dasha-gochar";
import { dignityOf, functionalRole } from "./reading";
import { shadbala, type ShadbalaRow } from "./shadbala";
import { drishtiOffsets } from "./drishti";
import { DASHAGOCHAR_RULE_BOOK, RULE_BOOK_VERSION } from "./dasha-gochar-rulebook";
import { identifyEnergizedPeriods } from "./dasha-gochar-annual";
import { isValidTimeZone, utcToZonedParts, zonedToUtc } from "./time";
import { buildMonthlyConclusion, getMonthlySampleDates } from "./dasha-gochar-monthly";
import type {
  DashaGocharRequest,
  MonthlyConclusion,
  DashaGocharReport,
  ReportSection,
  RuleFinding,
  TimingWindow,
  AnnualActivationChart,
  AnnualActivationPoint,
} from "./dasha-gochar-types";
import type { GrahaPosition, Vimshottari } from "./calc";

const ALLOWED_FOCUS = new Set(["overall", ...ANALYSIS_DOMAINS.map((domain) => domain.id)]);


type Domain = (typeof ANALYSIS_DOMAINS)[number];
type PlanetProfile = {
  id: GrahaId;
  sign: number;
  houseFromLagna: number;
  houseFromMoon: number;
  dignity: string;
  role: string;
  ownedHouses: number[];
  shadbala?: ShadbalaRow;
};

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function localDateAtNoon(date: string, timeZone: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || !day || !isValidTimeZone(timeZone)) {
    throw new Error("Choose a valid analysis date and birth time zone.");
  }
  const value = zonedToUtc(year, month, day, 12, 0, 0, timeZone);
  if (Number.isNaN(value.getTime())) throw new Error("The selected analysis date is invalid.");
  const local = utcToZonedParts(value, timeZone);
  if (local.year !== year || local.month !== month || local.day !== day || local.hour !== 12) {
    throw new Error("The selected analysis date is not valid in the saved time zone.");
  }
  return value;
}

function formatDate(value: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(value);
}

function formatDegree(longitude: number): string {
  const degree = ((longitude % 30) + 30) % 30;
  const whole = Math.floor(degree);
  const minutes = Math.floor((degree - whole) * 60);
  return whole + "°" + String(minutes).padStart(2, "0") + "′";
}

function getPlanet(positions: GrahaPosition[], id: GrahaId): GrahaPosition | undefined {
  return positions.find((planet) => planet.id === id);
}

function getPlanetProfile(
  planet: GrahaPosition,
  lagnaSign: number,
  moonSign: number,
  strength: ShadbalaRow[],
): PlanetProfile {
  const role = functionalRole(lagnaSign, planet.id);
  return {
    id: planet.id,
    sign: signIndex(planet.lon),
    houseFromLagna: houseFrom(signIndex(planet.lon), lagnaSign),
    houseFromMoon: houseFrom(signIndex(planet.lon), moonSign),
    dignity: dignityOf(planet.id, planet.lon) ?? "ordinary dignity",
    role: role.role,
    ownedHouses: role.houses,
    shadbala: strength.find((row) => row.id === planet.id),
  };
}

function domainTone(supportive: number, challenging: number): RuleFinding["tone"] {
  if (supportive > challenging + 1) return "supportive";
  if (challenging > supportive + 1) return "challenging";
  return "mixed";
}

function houseLordProfile(
  house: number,
  natal: GrahaPosition[],
  lagnaSign: number,
  moonSign: number,
  strength: ShadbalaRow[],
): { house: number; lord: GrahaId; planet?: GrahaPosition; profile?: PlanetProfile } {
  const sign = (lagnaSign + house - 1) % 12;
  const lord = SIGN_LORD[sign]!;
  const planet = getPlanet(natal, lord);
  return {
    house,
    lord,
    planet,
    profile: planet ? getPlanetProfile(planet, lagnaSign, moonSign, strength) : undefined,
  };
}

function roleIsSupportive(role: string): boolean {
  return role === "yogakaraka" || role === "benefic";
}

function shadbalaTone(grade?: string): RuleFinding["tone"] {
  if (grade === "Excellent" || grade === "Strong" || grade === "Good") return "supportive";
  if (grade === "Weak" || grade === "Bad") return "challenging";
  return "informational";
}

function buildDomainFindings(args: {
  domain: Domain;
  natal: GrahaPosition[];
  transit: GrahaPosition[];
  lagnaSign: number;
  moonSign: number;
  dasha: Vimshottari;
  sarva: number[];
  strength: ShadbalaRow[];
}): RuleFinding[] {
  const { domain, natal, transit, lagnaSign, moonSign, dasha, sarva, strength } = args;
  const findings: RuleFinding[] = [];
  const label = domain.label;

  const houseLords = domain.houses.map((house) => houseLordProfile(house, natal, lagnaSign, moonSign, strength));
  let natalSupport = 0;
  let natalPressure = 0;
  const natalEvidence: string[] = [];

  for (const item of houseLords) {
    if (!item.planet || !item.profile) continue;
    const profile = item.profile;
    const dignityText = profile.dignity === "ordinary dignity" ? "no major dignity condition recorded" : profile.dignity;
    const strengthText = profile.shadbala ? profile.shadbala.grade + " Shadbala" : "Shadbala unavailable";
    const placementText = GRAHA_NAME[item.lord] + " occupies house " + profile.houseFromLagna;
    const lordshipText = GRAHA_NAME[item.lord] + " rules house " + item.house;
    natalEvidence.push(lordshipText + ", " + placementText + ", " + dignityText + ", " + strengthText);
    if (roleIsSupportive(profile.role)) natalSupport += 1;
    else if (profile.role === "malefic") natalPressure += 1;
    if (profile.dignity === "exalted" || profile.dignity === "deep exaltation" || profile.dignity === "moolatrikona" || profile.dignity === "own sign") natalSupport += 1;
    if (profile.dignity === "debilitated" || profile.dignity === "deep debilitation") natalPressure += 1;
    if (profile.shadbala && (profile.shadbala.grade === "Strong" || profile.shadbala.grade === "Excellent" || profile.shadbala.grade === "Good")) natalSupport += 1;
    if (profile.shadbala && (profile.shadbala.grade === "Weak" || profile.shadbala.grade === "Bad")) natalPressure += 1;
    if (domain.houses.includes(profile.houseFromLagna)) natalSupport += 1;
  }

  const occupants = natal.filter((planet) => domain.houses.includes(houseFrom(signIndex(planet.lon), lagnaSign)));
  if (occupants.length) {
    natalEvidence.push("Natal occupants in the domain houses: " + occupants.map((planet) => {
      const house = houseFrom(signIndex(planet.lon), lagnaSign);
      return GRAHA_NAME[planet.id] + " in house " + house;
    }).join("; "));
  } else {
    natalEvidence.push("No natal planets occupy the selected domain houses; house-lord condition carries more interpretive weight.");
  }

  if (natalEvidence.length) {
    findings.push({
      id: "NATAL_HOUSE_LORD",
      domainId: domain.id,
      domainLabel: label,
      title: "Natal promise and house lords",
      tone: domainTone(natalSupport, natalPressure),
      statement: "The bot traced the relevant house lords, their natal placements, functional nature, dignity and available Shadbala. This describes the chart's underlying promise, not an event guarantee.",
      evidence: natalEvidence.slice(0, 7),
    });
  }

  const periods = [
    { name: "Mahadasha", span: dasha.mahadasha, weight: 0.5 },
    { name: "Antardasha", span: dasha.antardasha, weight: 0.3 },
    { name: "Pratyantardasha", span: dasha.pratyantar, weight: 0.2 },
  ];
  const dashaEvidence: string[] = [];
  let dashaSupport = 0;
  let dashaPressure = 0;
  for (const period of periods) {
    const natalPlanet = getPlanet(natal, period.span.lord);
    if (!natalPlanet) continue;
    const profile = getPlanetProfile(natalPlanet, lagnaSign, moonSign, strength);
    const ownsDomainHouse = profile.ownedHouses.some((house) => domain.houses.includes(house));
    const occupiesDomainHouse = domain.houses.includes(profile.houseFromLagna);
    if (!ownsDomainHouse && !occupiesDomainHouse) continue;
    const links: string[] = [];
    if (ownsDomainHouse) links.push("rules relevant house" + (profile.ownedHouses.filter((house) => domain.houses.includes(house)).length > 1 ? "s" : ""));
    if (occupiesDomainHouse) links.push("occupies relevant house " + profile.houseFromLagna);
    if (roleIsSupportive(profile.role)) dashaSupport += period.weight * 2;
    else if (profile.role === "malefic") dashaPressure += period.weight * 2;
    if (profile.dignity === "exalted" || profile.dignity === "deep exaltation" || profile.dignity === "moolatrikona" || profile.dignity === "own sign") dashaSupport += period.weight;
    if (profile.dignity === "debilitated" || profile.dignity === "deep debilitation") dashaPressure += period.weight;
    if (profile.shadbala) {
      if (["Excellent", "Strong", "Good"].includes(profile.shadbala.grade)) dashaSupport += period.weight;
      if (["Weak", "Bad"].includes(profile.shadbala.grade)) dashaPressure += period.weight;
    }
    dashaEvidence.push(
      period.name + " lord " + GRAHA_NAME[period.span.lord] + " " + links.join(" and ")
      + "; functional role " + profile.role + "; " + profile.dignity
      + (profile.shadbala ? "; Shadbala " + profile.shadbala.grade : ""),
    );
  }
  if (dashaEvidence.length) {
    findings.push({
      id: "VIMSHOTTARI_DASHA_LINK",
      domainId: domain.id,
      domainLabel: label,
      title: "Running Dasha links",
      tone: domainTone(dashaSupport, dashaPressure),
      statement: "The bot checked the active Mahadasha, Antardasha and Pratyantardasha lords against this topic's natal house ownership and placement. A period is highlighted only when its lord connects to the topic.",
      evidence: dashaEvidence,
    });
  }

  const transitEvidence: string[] = [];
  let transitSupport = 0;
  let transitPressure = 0;
  const targetSigns = domain.houses.map((house) => ({
    house,
    lagnaSign: (lagnaSign + house - 1) % 12,
    moonSign: (moonSign + house - 1) % 12,
  }));
  for (const planet of transit) {
    const touched: string[] = [];
    for (const target of targetSigns) {
      const transitSign = signIndex(planet.lon);
      const houseFromLagna = houseFrom(transitSign, lagnaSign);
      const houseFromMoon = houseFrom(transitSign, moonSign);
      if (houseFromLagna === target.house) touched.push("house " + target.house + " from Lagna");
      if (houseFromMoon === target.house) touched.push("house " + target.house + " from Moon");
      const lagnaOffset = (target.lagnaSign - transitSign + 12) % 12;
      const moonOffset = (target.moonSign - transitSign + 12) % 12;
      if (drishtiOffsets(planet.id, "seventh").includes(lagnaOffset)) touched.push("aspects house " + target.house + " from Lagna");
      if (drishtiOffsets(planet.id, "seventh").includes(moonOffset)) touched.push("aspects house " + target.house + " from Moon");
    }
    const uniqueTouched = [...new Set(touched)];
    if (!uniqueTouched.length) continue;
    const role = functionalRole(lagnaSign, planet.id).role;
    const tone: RuleFinding["tone"] = roleIsSupportive(role) ? "supportive" : role === "malefic" ? "challenging" : "mixed";
    if (tone === "supportive") transitSupport += 1;
    else if (tone === "challenging") transitPressure += 1;
    transitEvidence.push(
      GRAHA_NAME[planet.id] + " in " + RASHIS[signIndex(planet.lon)]?.name
      + " (" + formatDegree(planet.lon) + ") " + uniqueTouched.join(", ")
      + "; natal functional role " + role,
    );
  }
  if (transitEvidence.length) {
    findings.push({
      id: "GOCHAR_LAGNA_MOON_ASPECT",
      domainId: domain.id,
      domainLabel: label,
      title: "Gochar from Lagna and Moon",
      tone: domainTone(transitSupport, transitPressure),
      statement: "The bot scanned transit occupancy and Parashari graha drishti to the topic houses from both the natal Ascendant and natal Moon. Transit roles are judged in the natal Lagna context.",
      evidence: transitEvidence.slice(0, 9),
    });
  }

  const activeLords = new Set(periods.map((period) => period.span.lord));
  const relatedLords = new Set(houseLords.map((item) => item.lord));
  const contactEvidence: string[] = [];
  for (const transitPlanet of transit) {
    for (const natalPlanet of natal) {
      if (!activeLords.has(natalPlanet.id) && !relatedLords.has(natalPlanet.id)) continue;
      const gap = separation(transitPlanet.lon, natalPlanet.lon);
      if (gap > 3) continue;
      contactEvidence.push(
        GRAHA_NAME[transitPlanet.id] + " transit is " + gap.toFixed(2) + "° from natal " + GRAHA_NAME[natalPlanet.id],
      );
    }
  }
  if (contactEvidence.length) {
    findings.push({
      id: "GOCHAR_ACTIVE_DASHA_CONTACT",
      domainId: domain.id,
      domainLabel: label,
      title: "Transit contact to active period or topic lord",
      tone: "mixed",
      statement: "Close transit conjunctions (within 3°) to natal active Dasha lords and topic house lords are treated as timing activators. Their result still depends on the natal planet's condition and running period.",
      evidence: contactEvidence.slice(0, 8),
    });
  }

  const bindus = domain.houses.map((house) => sarva[(lagnaSign + house - 1) % 12] ?? 0);
  const averageBindus = bindus.length ? bindus.reduce((sum, value) => sum + value, 0) / bindus.length : 0;
  const avTone: RuleFinding["tone"] = averageBindus >= 30 ? "supportive" : averageBindus < 25 ? "challenging" : "mixed";
  findings.push({
    id: "SARVASHTAKAVARGA_BINDU",
    domainId: domain.id,
    domainLabel: label,
    title: "Sarvashtakavarga support",
    tone: avTone,
    statement: "Sarvashtakavarga bindus are checked in the signs corresponding to the relevant whole-sign houses from the natal Lagna. The traditional reference point is interpreted comparatively, not as a standalone prediction.",
    evidence: domain.houses.map((house, index) => {
      const sign = (lagnaSign + house - 1) % 12;
      return "House " + house + " (" + RASHIS[sign]?.name + "): " + bindus[index] + " bindus";
    }).concat("Average across selected houses: " + round(averageBindus) + " bindus"),
  });

  return findings;
}

function buildDashaFinding(
  dasha: Vimshottari,
  natal: GrahaPosition[],
  lagnaSign: number,
  moonSign: number,
  strength: ShadbalaRow[],
): string[] {
  return [
    { name: "Mahadasha", span: dasha.mahadasha },
    { name: "Antardasha", span: dasha.antardasha },
    { name: "Pratyantardasha", span: dasha.pratyantar },
  ].map(({ name, span }) => {
    const planet = getPlanet(natal, span.lord);
    if (!planet) return name + ": " + GRAHA_NAME[span.lord];
    const profile = getPlanetProfile(planet, lagnaSign, moonSign, strength);
    return name + ": " + GRAHA_NAME[span.lord]
      + ", natal house " + profile.houseFromLagna + " from Lagna / " + profile.houseFromMoon + " from Moon"
      + ", owns houses " + (profile.ownedHouses.length ? profile.ownedHouses.join(", ") : "not assigned")
      + ", " + profile.role + ", " + profile.dignity
      + (profile.shadbala ? ", Shadbala " + profile.shadbala.grade : "");
  });
}

function buildNatalSection(
  domain: Domain | undefined,
  domains: Domain[],
  natal: GrahaPosition[],
  lagnaSign: number,
  moonSign: number,
  strength: ShadbalaRow[],
): string {
  const selected = domain ? [domain] : domains;
  const lines = selected.map((item) => {
    const details = item.houses.map((house) => {
      const lord = houseLordProfile(house, natal, lagnaSign, moonSign, strength);
      if (!lord.planet || !lord.profile) return "House " + house + " lord " + GRAHA_NAME[lord.lord] + " could not be read.";
      const p = lord.profile;
      return "House " + house + " lord " + GRAHA_NAME[lord.lord]
        + " is in house " + p.houseFromLagna
        + " (" + RASHIS[p.sign]?.name + "), " + p.role + ", " + p.dignity
        + (p.shadbala ? ", Shadbala " + p.shadbala.grade : "");
    });
    return item.label + ": " + details.join("; ") + ".";
  });
  const occupants = natal.map((planet) => {
    const house = houseFrom(signIndex(planet.lon), lagnaSign);
    return { planet, house };
  }).filter((item) => selected.some((item2) => item2.houses.includes(item.house)));
  const occupantText = occupants.length
    ? " Natal occupants in the relevant houses: " + occupants.map(({ planet, house }) => GRAHA_NAME[planet.id] + " in house " + house).join(", ") + "."
    : " No planets occupy the selected topic houses in D1; the engine therefore emphasizes their lords and aspects.";
  return lines.join("\n\n") + occupantText;
}

function buildTransitSection(
  domain: Domain | undefined,
  domains: Domain[],
  transit: GrahaPosition[],
  lagnaSign: number,
  moonSign: number,
): string {
  const selected = domain ? [domain] : domains;
  const relevantHouses = new Set(selected.flatMap((item) => item.houses));
  const relevant = transit.flatMap((planet) => {
    const sign = signIndex(planet.lon);
    const fromLagna = houseFrom(sign, lagnaSign);
    const fromMoon = houseFrom(sign, moonSign);
    const details: string[] = [];
    if (relevantHouses.has(fromLagna)) details.push("house " + fromLagna + " from Lagna");
    if (relevantHouses.has(fromMoon)) details.push("house " + fromMoon + " from Moon");
    for (const house of relevantHouses) {
      const targetLagnaSign = (lagnaSign + house - 1) % 12;
      const targetMoonSign = (moonSign + house - 1) % 12;
      if (drishtiOffsets(planet.id, "seventh").includes((targetLagnaSign - sign + 12) % 12)) details.push("aspects house " + house + " from Lagna");
      if (drishtiOffsets(planet.id, "seventh").includes((targetMoonSign - sign + 12) % 12)) details.push("aspects house " + house + " from Moon");
    }
    return details.length
      ? [GRAHA_NAME[planet.id] + " in " + RASHIS[sign]?.name + ": " + [...new Set(details)].join(", ") + "."]
      : [];
  });
  return relevant.length
    ? relevant.join("\n")
    : "No current transit directly occupies or aspects the selected topic houses under the enabled whole-sign Parashari drishti rules.";
}

function buildDashaSection(dasha: Vimshottari, natal: GrahaPosition[], lagnaSign: number, moonSign: number, strength: ShadbalaRow[]): string {
  return buildDashaFinding(dasha, natal, lagnaSign, moonSign, strength).join("\n");
}

function buildCombinedSection(
  focus: string,
  scores: DashaGocharReport["scores"],
): string {
  const selected = focus === "overall"
    ? scores.domains
    : scores.domains.filter((domain) => domain.id === focus);
  const list = selected.map((domain) =>
    domain.label + ": " + domain.score + "/100 (natal " + domain.natalPromise
    + ", Dasha " + domain.dashaSupport + ", Gochar " + domain.transitSupport
    + ", Sarvashtakavarga " + domain.ashtakavargaSupport + ")",
  );
  return list.join("\n") + "\n\n" + scores.methodology;
}

function buildTimingWindows(dasha: Vimshottari): TimingWindow[] {
  const rows = [
    { label: "Mahadasha", span: dasha.mahadasha },
    { label: "Antardasha", span: dasha.antardasha },
    { label: "Pratyantardasha", span: dasha.pratyantar },
  ];
  return rows.map(({ label, span }) => ({
    period: label + ": " + GRAHA_NAME[span.lord],
    theme: "Current Vimshottari period",
    rationale: "Calculated period runs from " + formatDate(span.start) + " through " + formatDate(span.end)
      + ". This is the period boundary, not a predicted event date.",
  }));
}

function createRuleReport(args: {
  request: DashaGocharRequest;
  natal: GrahaPosition[];
  transit: GrahaPosition[];
  lagnaSign: number;
  moonSign: number;
  dasha: Vimshottari;
  sarva: number[];
  strength: ShadbalaRow[];
  scores: DashaGocharReport["scores"];
}): DashaGocharReport {
  const { request, natal, transit, lagnaSign, moonSign, dasha, sarva, strength, scores } = args;
  const selectedDomain = request.focus === "overall"
    ? undefined
    : ANALYSIS_DOMAINS.find((domain) => domain.id === request.focus);
  const domains = selectedDomain ? [selectedDomain] : ANALYSIS_DOMAINS;
  const findings = ANALYSIS_DOMAINS.flatMap((domain) => buildDomainFindings({
    domain, natal, transit, lagnaSign, moonSign, dasha, sarva, strength,
  }));
  const relevantScores = selectedDomain
    ? scores.domains.filter((domain) => domain.id === selectedDomain.id)
    : scores.domains;
  const strongest = [...relevantScores].sort((a, b) => b.score - a.score)[0];
  const weakest = [...relevantScores].sort((a, b) => a.score - b.score)[0];
  const selectedScore = request.focus === "overall" ? scores.overallScore : scores.selectedScore;
  const category = selectedScore >= 68 ? "relatively supportive"
    : selectedScore >= 56 ? "somewhat supportive"
      : selectedScore >= 45 ? "mixed"
        : "more demanding";
  const scopeLabel = selectedDomain?.label ?? "Overall life themes";
  const headline = (selectedDomain ? selectedDomain.label + " · " : "") + "Dasha × Gochar analysis";
  const executiveSummary = scopeLabel + " has a rule-based support index of " + selectedScore + "/100 for "
    + request.analysisDate + ". The engine classifies the combined pattern as " + category
    + ". " + (strongest ? "The strongest area in this scope is " + strongest.label + " (" + strongest.score + "/100)." : "")
    + (weakest && weakest.id !== strongest?.id ? " The most pressured area is " + weakest.label + " (" + weakest.score + "/100)." : "")
    + " Read the score through its four components and the rule evidence below; it is not an event probability.";

  const natalSection = buildNatalSection(selectedDomain, domains, natal, lagnaSign, moonSign, strength);
  const dashaSection = buildDashaSection(dasha, natal, lagnaSign, moonSign, strength);
  const transitSection = buildTransitSection(selectedDomain, domains, transit, lagnaSign, moonSign);
  const combinedSection = buildCombinedSection(request.focus, scores);

  const targetFindings = findings.filter((finding) => finding.domainId === "general"
    || request.focus === "overall" || finding.domainId === request.focus);
  const challenges = targetFindings.filter((finding) => finding.tone === "challenging");
  const mixed = targetFindings.filter((finding) => finding.tone === "mixed");
  const watchouts = [
    ...challenges.slice(0, 4).map((finding) => finding.domainLabel + ": " + finding.title + " requires balanced interpretation."),
    ...mixed.slice(0, 2).map((finding) => finding.domainLabel + ": multiple factors give a mixed signal; do not judge from one placement alone."),
  ].slice(0, 6);
  if (!watchouts.length) watchouts.push("No single rule should be treated as a guaranteed result; check the supporting and challenging factors together.");

  const componentValues = Object.values(scores.components);
  const spread = Math.max(...componentValues) - Math.min(...componentValues);
  const conflictText = spread >= 18
    ? "The component scores diverge materially. The natal promise, running periods, current transits and Sarvashtakavarga are not all pointing in the same direction; the engine therefore avoids a single one-line prediction."
    : "The four score components are relatively close. Even so, each rule is a separate factor and can describe a different layer of the chart.";
  const sections: ReportSection[] = [
    { title: "Natal promise · D1", body: natalSection },
    { title: "Vimshottari activation", body: dashaSection },
    { title: "Current Gochar activation", body: transitSection },
    { title: "Combined judgement", body: combinedSection },
    { title: "Conflicts and interpretation limits", body: conflictText + "\n\n" + "The engine applies explicit whole-sign house, functional-lordship, dignity, Shadbala, Parashari drishti and Sarvashtakavarga rules. It does not claim to have verified a classical verse or to predict a guaranteed event." },
  ];

  return {
    generatedAt: new Date().toISOString(),
    analysisDate: request.analysisDate,
    profileName: request.profile.name || "Saved birth chart",
    focus: request.focus,
    scores,
    headline,
    executiveSummary,
    sections,
    timingWindows: buildTimingWindows(dasha),
    watchouts,
    researchNotes: [
      "Report generated entirely by Gochar's local rule engine. No external AI model, live web research or API credit was used.",
      "The bot evaluated " + DASHAGOCHAR_RULE_BOOK.length + " rule families and generated " + findings.length + " chart-specific findings.",
      "Rule-book version: " + RULE_BOOK_VERSION + ". Rules are deterministic; the same chart and analysis date produce the same findings and scores.",
      "The report uses the saved sidereal ayanamsa and node settings, whole-sign houses, Vimshottari Dasha, Parashari graha drishti, Shadbala and Sarvashtakavarga.",
    ],
    findings,
    rulesApplied: DASHAGOCHAR_RULE_BOOK,
    ruleBookVersion: RULE_BOOK_VERSION,
    researchMode: "rules",
    methodology: scores.methodology,
    monthlyConclusions: [],
  };
}

export async function generateDashaGocharReportServer(request: DashaGocharRequest): Promise<DashaGocharReport> {
  if (!ALLOWED_FOCUS.has(request.focus)) throw new Error("Choose a valid report focus.");
  const startMoment = localDateAtNoon(request.analysisDate, request.profile.tz);
  const profile = request.profile;
  if (!isValidTimeZone(profile.tz)) throw new Error("The saved birth time zone is invalid.");

  const birth = zonedToUtc(profile.year, profile.month, profile.day, profile.hour, profile.minute, profile.second, profile.tz);
  if (Number.isNaN(birth.getTime()) || birth.getTime() >= startMoment.getTime()) {
    throw new Error("The birth date and time must be valid and earlier than the analysis date.");
  }
  const birthParts = utcToZonedParts(birth, profile.tz);
  if (
    birthParts.year !== profile.year || birthParts.month !== profile.month || birthParts.day !== profile.day
    || birthParts.hour !== profile.hour || birthParts.minute !== profile.minute || birthParts.second !== profile.second
  ) throw new Error("The saved birth date or time is not valid in its time zone.");

  const natalSky = computeSky(birth, profile.lat, profile.lon, profile.tz, profile.ayanamsa, profile.node);
  const natalMoon = getPlanet(natalSky.grahas, "moon");
  if (!natalMoon) throw new Error("The natal Moon could not be calculated.");
  const lagnaSign = signIndex(natalSky.lagna);
  const moonSign = signIndex(natalMoon.lon);
  const av = ashtakavarga(natalSky.grahas, natalSky.lagna);
  const strength = shadbala(natalSky, birth, profile.tz);
  const ratios = Object.fromEntries(
    strength.map((row) => [row.id, row.required > 0 ? row.total / row.required : 1]),
  ) as Partial<Record<GrahaId, number>>;

  const monthlyConclusions: MonthlyConclusion[] = [];
  let firstScores: DashaGocharReport["scores"] | null = null;
  for (const sample of getMonthlySampleDates(request.analysisDate, 12)) {
    const moment = localDateAtNoon(sample.date, profile.tz);
    const transit = computeTransitPositions(moment, profile.ayanamsa, profile.node);
    const dasha = vimshottari(birth, natalMoon.lon, moment);
    if (!dasha) throw new Error("Vimshottari Dasha is not available for " + sample.month + ".");

    const scores = calculateDashaGocharScores({
      natal: natalSky.grahas,
      transit,
      lagnaSign,
      moonSign,
      dasha,
      sarva: av.sarva,
      shadbalaRatios: ratios,
      focus: request.focus,
    });
    if (!firstScores) firstScores = scores;

    const activeDasha = [
      GRAHA_NAME[dasha.mahadasha.lord],
      GRAHA_NAME[dasha.antardasha.lord],
      GRAHA_NAME[dasha.pratyantar.lord],
    ].join("–");
    monthlyConclusions.push(buildMonthlyConclusion({
      month: sample.month,
      date: sample.date,
      score: scores.selectedScore,
      focus: request.focus,
      domains: scores.domains,
      dasha: activeDasha,
    }));
  }

  if (!firstScores || monthlyConclusions.length !== 12) {
    throw new Error("Gochar could not produce all twelve monthly conclusions.");
  }

  return {
    generatedAt: new Date().toISOString(),
    analysisDate: request.analysisDate,
    profileName: profile.name || "Saved birth chart",
    focus: request.focus,
    scores: firstScores,
    headline: "12-Month Conclusion Report",
    executiveSummary: "One concise conclusion for each month, calculated from the saved birth chart, active Vimshottari periods and sidereal Gochar.",
    sections: [],
    timingWindows: [],
    watchouts: [],
    researchNotes: [],
    findings: [],
    rulesApplied: [],
    ruleBookVersion: RULE_BOOK_VERSION,
    researchMode: "rules",
    methodology: firstScores.methodology + " Each monthly paragraph uses a local-noon sample date: the selected date for the first month, then the 15th of each following month.",
    monthlyConclusions,
  };
}

function civilDateOffset(startDate: string, days: number): string {
  const [year, month, day] = startDate.split("-").map(Number);
  const value = new Date(Date.UTC(year!, month! - 1, day! + days));
  return [
    value.getUTCFullYear(),
    String(value.getUTCMonth() + 1).padStart(2, "0"),
    String(value.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function civilDateOneYearLater(startDate: string): string {
  const [year, month, day] = startDate.split("-").map(Number);
  const value = new Date(Date.UTC(year! + 1, month! - 1, day!));
  if (value.getUTCMonth() !== month! - 1) value.setUTCDate(0);
  return [
    value.getUTCFullYear(),
    String(value.getUTCMonth() + 1).padStart(2, "0"),
    String(value.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

export async function generateAnnualDashaGocharChartServer(
  request: DashaGocharRequest,
): Promise<AnnualActivationChart> {
  if (!ALLOWED_FOCUS.has(request.focus)) throw new Error("Choose a valid chart focus.");
  const profile = request.profile;
  const startMoment = localDateAtNoon(request.analysisDate, profile.tz);
  if (!isValidTimeZone(profile.tz)) throw new Error("The saved birth time zone is invalid.");
  const birth = zonedToUtc(profile.year, profile.month, profile.day, profile.hour, profile.minute, profile.second, profile.tz);
  if (Number.isNaN(birth.getTime()) || birth.getTime() >= startMoment.getTime()) {
    throw new Error("The birth date and time must be valid and earlier than the chart start date.");
  }
  const birthParts = utcToZonedParts(birth, profile.tz);
  if (
    birthParts.year !== profile.year || birthParts.month !== profile.month || birthParts.day !== profile.day
    || birthParts.hour !== profile.hour || birthParts.minute !== profile.minute || birthParts.second !== profile.second
  ) throw new Error("The saved birth date or time is not valid in its time zone.");

  const natalSky = computeSky(birth, profile.lat, profile.lon, profile.tz, profile.ayanamsa, profile.node);
  const natalMoon = getPlanet(natalSky.grahas, "moon");
  if (!natalMoon) throw new Error("The natal Moon could not be calculated.");
  const lagnaSign = signIndex(natalSky.lagna);
  const moonSign = signIndex(natalMoon.lon);
  const av = ashtakavarga(natalSky.grahas, natalSky.lagna);
  const strength = shadbala(natalSky, birth, profile.tz);
  const ratios = Object.fromEntries(
    strength.map((row) => [row.id, row.required > 0 ? row.total / row.required : 1]),
  ) as Partial<Record<GrahaId, number>>;

  const endDate = civilDateOneYearLater(request.analysisDate);
  const [year, month, day] = request.analysisDate.split("-").map(Number);
  const [endYear, endMonth, endDay] = endDate.split("-").map(Number);
  const totalDays = Math.round((Date.UTC(endYear!, endMonth! - 1, endDay!) - Date.UTC(year!, month! - 1, day!)) / 86_400_000);
  const sampleIntervalDays = 3;
  const offsets: number[] = [];
  for (let offset = 0; offset <= totalDays; offset += sampleIntervalDays) offsets.push(offset);
  if (offsets[offsets.length - 1] !== totalDays) offsets.push(totalDays);

  const points: AnnualActivationPoint[] = [];
  for (const offset of offsets) {
    const date = civilDateOffset(request.analysisDate, offset);
    const moment = localDateAtNoon(date, profile.tz);
    const transit = computeTransitPositions(moment, profile.ayanamsa, profile.node);
    const dasha = vimshottari(birth, natalMoon.lon, moment);
    if (!dasha) continue;
    const scores = calculateDashaGocharScores({
      natal: natalSky.grahas,
      transit,
      lagnaSign,
      moonSign,
      dasha,
      sarva: av.sarva,
      shadbalaRatios: ratios,
      focus: request.focus,
    });
    points.push({
      date,
      score: scores.selectedScore,
      natalPromise: scores.components.natalPromise,
      dashaSupport: scores.components.dashaSupport,
      transitSupport: scores.components.transitSupport,
      ashtakavargaSupport: scores.components.ashtakavargaSupport,
      mahadasha: GRAHA_NAME[dasha.mahadasha.lord],
      antardasha: GRAHA_NAME[dasha.antardasha.lord],
      pratyantar: GRAHA_NAME[dasha.pratyantar.lord],
    });
  }

  if (points.length < 2) throw new Error("Gochar could not produce enough samples for a one-year chart.");
  const activation = identifyEnergizedPeriods(points, sampleIntervalDays);
  const focusLabel = request.focus === "overall"
    ? "Overall"
    : ANALYSIS_DOMAINS.find((domain) => domain.id === request.focus)?.label ?? "Overall";

  return {
    generatedAt: new Date().toISOString(),
    startDate: request.analysisDate,
    endDate,
    focus: request.focus,
    focusLabel,
    threshold: activation.threshold,
    points,
    periods: activation.periods,
    highEnergyPeriodsFound: activation.highEnergyPeriodsFound,
    summary: activation.summary,
    sampleIntervalDays,
    methodology: "Each point is recalculated at local noon from the saved D1 birth chart, active Vimshottari Mahadasha/Antardasha/Pratyantardasha, sidereal Gochar and Sarvashtakavarga. The combined index retains the existing weights: natal promise 30%, Dasha 35%, Gochar 25%, Sarvashtakavarga 10%. The year is sampled every 3 calendar days; window boundaries are approximate to that interval. This is a traditional-astrology support index, not a probability or scientifically validated forecast.",
  };
}
