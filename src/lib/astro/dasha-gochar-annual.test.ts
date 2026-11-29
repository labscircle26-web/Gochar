import assert from "node:assert/strict";
import test from "node:test";
import { identifyEnergizedPeriods, type ActivationPoint } from "./dasha-gochar-annual.ts";

function point(day: number, score: number): ActivationPoint {
  const date = new Date(Date.UTC(2027, 0, day));
  return {
    date: date.toISOString().slice(0, 10),
    score,
    natalPromise: 60,
    dashaSupport: score,
    transitSupport: score,
    ashtakavargaSupport: 60,
    mahadasha: "Venus",
    antardasha: "Mercury",
    pratyantar: "Jupiter",
  };
}

test("annual activation finder groups consecutive high-scoring samples", () => {
  const points = [
    point(1, 48), point(4, 52), point(7, 72), point(10, 79),
    point(13, 74), point(16, 50), point(19, 48), point(22, 71),
    point(25, 76), point(28, 49),
  ];
  const result = identifyEnergizedPeriods(points, 3);
  assert.equal(result.highEnergyPeriodsFound, true);
  assert.ok(result.periods.length >= 2);
  assert.equal(result.periods[0]?.startDate, "2027-01-07");
  assert.equal(result.periods[0]?.endDate, "2027-01-16");
  assert.equal(result.periods[0]?.peakScore, 79);
  assert.equal(result.periods[0]?.level, "high");
});

test("low scores are shown as relative peaks, never mislabeled high energy", () => {
  const result = identifyEnergizedPeriods([
    point(1, 45), point(4, 47), point(7, 53), point(10, 48),
    point(13, 50), point(16, 46), point(19, 52), point(22, 47),
  ], 3);
  assert.equal(result.highEnergyPeriodsFound, false);
  assert.ok(result.periods.every((period) => period.level === "relative"));
  assert.match(result.summary, /not classified as highly energized/);
});

test("flat year returns no artificial peak windows", () => {
  const result = identifyEnergizedPeriods(Array.from({ length: 8 }, (_, index) => point(index * 3 + 1, 50)), 3);
  assert.equal(result.periods.length, 0);
  assert.match(result.summary, /relatively even/);
});
