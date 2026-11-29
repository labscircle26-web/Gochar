import assert from "node:assert/strict";
import test from "node:test";
import type { GrahaPosition, Vimshottari } from "./calc.ts";
import { calculateDashaGocharScores } from "./dasha-gochar.ts";

const at = new Date("2026-11-29T00:00:00.000Z");

function span(lord: GrahaPosition["id"]) {
  return { lord, start: new Date(at.getTime() - 86400000), end: new Date(at.getTime() + 86400000) };
}

const dasha: Vimshottari = {
  mahadasha: span("venus"),
  antardasha: span("mercury"),
  pratyantar: span("jupiter"),
  sukshma: span("saturn"),
  prana: span("moon"),
};

function positions(): GrahaPosition[] {
  return [
    ["sun", 10], ["moon", 45], ["mars", 75], ["mercury", 20],
    ["jupiter", 230], ["venus", 185], ["saturn", 300],
    ["rahu", 125], ["ketu", 305],
  ].map(([id, lon]) => ({
    id: id as GrahaPosition["id"],
    lon: lon as number,
    lat: 0,
    speed: 0.1,
    retro: false,
  }));
}

test("Dasha-Gochar score is deterministic and bounded", () => {
  const natal = positions();
  const input = {
    natal,
    transit: natal.map((planet) => ({ ...planet, lon: (planet.lon + 24) % 360 })),
    lagnaSign: 11,
    dasha,
    sarva: [25, 28, 30, 26, 29, 24, 31, 27, 26, 30, 28, 25],
  };
  const first = calculateDashaGocharScores(input);
  const second = calculateDashaGocharScores(input);
  assert.deepEqual(first, second);
  assert.ok(first.overallScore >= 0 && first.overallScore <= 100);
  assert.equal(first.domains.length, 7);
  for (const domain of first.domains) {
    assert.ok(domain.score >= 0 && domain.score <= 100);
    assert.ok(domain.natalPromise >= 0 && domain.natalPromise <= 100);
    assert.ok(domain.dashaSupport >= 0 && domain.dashaSupport <= 100);
    assert.ok(domain.transitSupport >= 0 && domain.transitSupport <= 100);
  }
});

test("focus selects a domain score without changing the complete domain comparison", () => {
  const natal = positions();
  const base = {
    natal,
    transit: natal,
    lagnaSign: 11,
    dasha,
    sarva: Array(12).fill(27),
  };
  const overall = calculateDashaGocharScores(base);
  const focused = calculateDashaGocharScores({ ...base, focus: "career" });
  assert.equal(focused.overallScore, overall.overallScore);
  assert.equal(focused.selectedScore, focused.domains.find((domain) => domain.id === "career")?.score);
  assert.notEqual(focused.components.dashaSupport, 0);
});
