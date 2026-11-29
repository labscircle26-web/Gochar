import type { GrahaId } from "./constants";
import { SIGN_LORD } from "./constants.ts";
import type { GrahaPosition, Vimshottari } from "./calc.ts";
import { houseFrom, signIndex } from "./calc.ts";
import { drishtiOffsets } from "./drishti.ts";
import { dignityOf, functionalRole, isCombust } from "./reading.ts";

export type AnalysisDomainId =
  | "career"
  | "wealth"
  | "relationships"
  | "education"
  | "home"
  | "wellbeing"
  | "travel";

export type AnalysisFocus = "overall" | AnalysisDomainId;

export const ANALYSIS_DOMAINS: {
  id: AnalysisDomainId;
  label: string;
  description: string;
  houses: number[];
}[] = [
  { id: "career", label: "Career & work", description: "Profession, service, status and gains", houses: [10, 6, 11, 2] },
  { id: "wealth", label: "Money & wealth", description: "Savings, income, assets and fortune", houses: [2, 11, 5, 9] },
  { id: "relationships", label: "Relationships", description: "Marriage, partnerships, family and intimacy", houses: [7, 2, 5, 8] },
  { id: "education", label: "Education & skills", description: "Learning, intelligence, qualifications and study", houses: [4, 5, 9] },
  { id: "home", label: "Home & property", description: "Residence, land, property and domestic stability", houses: [4, 2, 11] },
  { id: "wellbeing", label: "Health & wellbeing", description: "Vitality, routines, stress and recovery", houses: [1, 6, 8, 12] },
  { id: "travel", label: "Travel & spirituality", description: "Long journeys, foreign links, pilgrimage and inner life", houses: [9, 12, 3] },
];

export type DomainScore = {
  id: AnalysisDomainId;
  label: string;
  score: number;
  natalPromise: number;
  dashaSupport: number;
  transitSupport: number;
  ashtakavargaSupport: number;
  houses: number[];
  summary: string;
};

export type DashaGocharScores = {
  overallScore: number;
  selectedScore: number;
  focus: AnalysisFocus;
  components: {
    natalPromise: number;
    dashaSupport: number;
    transitSupport: number;
    ashtakavargaSupport: number;
  };
  domains: DomainScore[];
  methodology: string;
};

type ScoreInput = {
  natal: GrahaPosition[];
  transit: GrahaPosition[];
  lagnaSign: number;
  moonSign?: number;
  dasha: Vimshottari;
  sarva: number[];
  shadbalaRatios?: Partial<Record<GrahaId, number>>;
  focus?: AnalysisFocus;
};

const GOOD_HOUSES = new Set([1, 4, 5, 7, 9, 10, 11]);
const DIFFICULT_HOUSES = new Set([6, 8, 12]);

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

function average(values: number[]): number {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 50;
}

function round(value: number): number {
  return Math.round(value);
}

function rolePoints(role: string): number {
  if (role === "yogakaraka") return 10;
  if (role === "benefic") return 7;
  if (role === "malefic") return -7;
  if (role === "mixed") return -1;
  return 0;
}

function dignityPoints(id: GrahaId, lon: number): number {
  const dignity = dignityOf(id, lon);
  if (dignity === "deep exaltation" || dignity === "exalted" || dignity === "moolatrikona") return 6;
  if (dignity === "own sign") return 4;
  if (dignity === "deep debilitation" || dignity === "debilitated") return -6;
  return 0;
}

function planetSignal(
  id: GrahaId,
  positions: GrahaPosition[],
  lagnaSign: number,
  domainHouses: number[],
  shadbalaRatios?: Partial<Record<GrahaId, number>>,
): number {
  const planet = positions.find((item) => item.id === id);
  if (!planet) return 0;
  const role = functionalRole(lagnaSign, id);
  const house = houseFrom(signIndex(planet.lon), lagnaSign);
  const relatedLordships = role.houses.filter((ownedHouse) => domainHouses.includes(ownedHouse)).length;
  let signal = rolePoints(role.role);
  signal += Math.min(8, relatedLordships * 4);
  if (domainHouses.includes(house)) signal += 6;
  else if (GOOD_HOUSES.has(house)) signal += 2;
  else if (DIFFICULT_HOUSES.has(house)) signal -= 3;
  signal += dignityPoints(id, planet.lon);
  if (planet.retro) signal -= 1;
  const sun = positions.find((item) => item.id === "sun");
  if (sun && isCombust(id, planet.lon, planet.retro, sun.lon)) signal -= 2;
  const ratio = shadbalaRatios?.[id];
  if (typeof ratio === "number" && Number.isFinite(ratio)) {
    if (ratio >= 1.25) signal += 3;
    else if (ratio >= 1) signal += 1;
    else if (ratio < 0.75) signal -= 3;
    else if (ratio < 1) signal -= 1;
  }
  return clamp(signal, -24, 24);
}

function natalHouseSignal(input: ScoreInput, house: number, domainHouses: number[]): number {
  const sign = (input.lagnaSign + house - 1) % 12;
  const lordId = SIGN_LORD[sign]!;
  const lordSignal = planetSignal(lordId, input.natal, input.lagnaSign, domainHouses, input.shadbalaRatios);
  const occupants = input.natal.filter((planet) => signIndex(planet.lon) === sign);
  const occupantSignal = occupants.reduce((sum, planet) => {
    return sum + rolePoints(functionalRole(input.lagnaSign, planet.id).role) * 0.28
      + dignityPoints(planet.id, planet.lon) * 0.18;
  }, 0);
  const aspects = input.natal.reduce((sum, planet) => {
    const offset = (sign - signIndex(planet.lon) + 12) % 12;
    if (!drishtiOffsets(planet.id, "seventh").includes(offset)) return sum;
    const role = functionalRole(input.lagnaSign, planet.id).role;
    return sum + (role === "benefic" || role === "yogakaraka" ? 2.2 : role === "malefic" ? -2.2 : 0);
  }, 0);
  return lordSignal * 0.72 + clamp(occupantSignal, -7, 7) + clamp(aspects, -5, 5);
}

function dashaSignal(input: ScoreInput, domainHouses: number[]): number {
  const spans = [
    { lord: input.dasha.mahadasha.lord, weight: 0.5 },
    { lord: input.dasha.antardasha.lord, weight: 0.3 },
    { lord: input.dasha.pratyantar.lord, weight: 0.2 },
  ];
  return spans.reduce((sum, span) => {
    return sum + planetSignal(span.lord, input.natal, input.lagnaSign, domainHouses, input.shadbalaRatios) * span.weight;
  }, 0);
}

function transitHouseSignal(input: ScoreInput, house: number, domainHouses: number[], referenceSign: number): number {
  const sign = (referenceSign + house - 1) % 12;
  let total = 0;
  for (const planet of input.transit) {
    const role = functionalRole(input.lagnaSign, planet.id).role;
    const influence = role === "yogakaraka" ? 4 : role === "benefic" ? 3 : role === "malefic" ? -3 : role === "mixed" ? -1 : 0;
    if (signIndex(planet.lon) === sign) total += influence;
    const offset = (sign - signIndex(planet.lon) + 12) % 12;
    if (drishtiOffsets(planet.id, "seventh").includes(offset)) total += influence * 0.55;
  }
  const relatedLords = new Set(domainHouses.map((targetHouse) => SIGN_LORD[(referenceSign + targetHouse - 1) % 12]!));
  const activeLords = new Set([input.dasha.mahadasha.lord, input.dasha.antardasha.lord, input.dasha.pratyantar.lord]);
  for (const transitPlanet of input.transit) {
    const role = functionalRole(input.lagnaSign, transitPlanet.id).role;
    const impact = role === "benefic" || role === "yogakaraka" ? 1.7 : role === "malefic" ? -1.7 : 0;
    for (const natalPlanet of input.natal) {
      if (!activeLords.has(natalPlanet.id) && !relatedLords.has(natalPlanet.id)) continue;
      const gap = Math.abs(((transitPlanet.lon - natalPlanet.lon + 540) % 360) - 180);
      const natalSign = signIndex(natalPlanet.lon);
      const transitSign = signIndex(transitPlanet.lon);
      const aspectsNatalPlanet = drishtiOffsets(transitPlanet.id, "seventh")
        .some((offset) => (transitSign + offset) % 12 === natalSign);
      if (gap <= 3) total += impact;
      else if (aspectsNatalPlanet) total += impact * 0.65;
    }
  }
  return clamp(total / Math.max(1, domainHouses.length), -16, 16);
}

function ashtakavargaScore(input: ScoreInput, houses: number[]): number {
  const bindus = houses
    .map((house) => input.sarva[(input.lagnaSign + house - 1) % 12])
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  if (!bindus.length) return 50;
  return clamp(50 + (average(bindus) - 27) * 2.3, 35, 68);
}

function scoreDomain(input: ScoreInput, domain: (typeof ANALYSIS_DOMAINS)[number]): DomainScore {
  const natalRaw = average(domain.houses.map((house) => natalHouseSignal(input, house, domain.houses)));
  const natalPromise = clamp(50 + natalRaw * 0.78);
  const dashaSupport = clamp(50 + dashaSignal(input, domain.houses));
  const moonSign = input.moonSign ?? signIndex(input.natal.find((planet) => planet.id === "moon")?.lon ?? input.lagnaSign * 30);
  const transitRaw = average(domain.houses.map((house) => (
    transitHouseSignal(input, house, domain.houses, input.lagnaSign)
    + transitHouseSignal(input, house, domain.houses, moonSign)
  ) / 2));
  const transitSupport = clamp(50 + transitRaw);
  const avSupport = ashtakavargaScore(input, domain.houses);
  const score = round(natalPromise * 0.3 + dashaSupport * 0.35 + transitSupport * 0.25 + avSupport * 0.1);
  const summary = score >= 68 ? "More supportive factors are active"
    : score >= 56 ? "Supportive factors slightly outweigh pressure"
      : score >= 45 ? "A mixed pattern; timing and choices matter"
        : "More demanding factors are active";
  return {
    id: domain.id,
    label: domain.label,
    score,
    natalPromise: round(natalPromise),
    dashaSupport: round(dashaSupport),
    transitSupport: round(transitSupport),
    ashtakavargaSupport: round(avSupport),
    houses: domain.houses,
    summary,
  };
}

export function calculateDashaGocharScores(input: ScoreInput) {
  const focus = input.focus ?? "overall";
  const domains = ANALYSIS_DOMAINS.map((domain) => scoreDomain(input, domain));
  const selected = focus === "overall" ? domains : domains.filter((domain) => domain.id === focus);
  const target = selected.length ? selected : domains;
  const overallScore = round(average(domains.map((domain) => domain.score)));
  const selectedScore = round(average(target.map((domain) => domain.score)));
  const components = {
    natalPromise: round(average(target.map((domain) => domain.natalPromise))),
    dashaSupport: round(average(target.map((domain) => domain.dashaSupport))),
    transitSupport: round(average(target.map((domain) => domain.transitSupport))),
    ashtakavargaSupport: round(average(target.map((domain) => domain.ashtakavargaSupport))),
  };
  return {
    overallScore,
    selectedScore,
    focus,
    components,
    domains,
    methodology: "A transparent, rule-based Vedic astrology support index: natal promise 30%, Vimshottari Dasha 35%, Gochar activation 25%, and Sarvashtakavarga 10%. It is not a probability or a scientifically validated forecast.",
  };
}
