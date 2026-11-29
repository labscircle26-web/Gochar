import assert from "node:assert/strict";
import test from "node:test";
import { buildMonthlyConclusion, getMonthlySampleDates } from "./dasha-gochar-monthly.ts";

const domains = [
  { id: "career" as const, label: "Career & work", score: 74 },
  { id: "relationships" as const, label: "Relationships", score: 48 },
  { id: "wealth" as const, label: "Money & wealth", score: 62 },
];

test("creates twelve monthly samples beginning on the selected analysis date", () => {
  const months = getMonthlySampleDates("2026-11-29");
  assert.equal(months.length, 12);
  assert.deepEqual(months[0], { date: "2026-11-29", month: "November 2026" });
  assert.deepEqual(months[1], { date: "2026-12-15", month: "December 2026" });
  assert.deepEqual(months[11], { date: "2027-10-15", month: "October 2027" });
});

test("rejects invalid dates and month counts", () => {
  assert.throws(() => getMonthlySampleDates("2026-02-30"));
  assert.throws(() => getMonthlySampleDates("2026-11-29", 0));
  assert.throws(() => getMonthlySampleDates("2026-11-29", 25));
});

test("overall conclusion is one paragraph and identifies stronger and weaker areas", () => {
  const report = buildMonthlyConclusion({
    month: "November 2026", date: "2026-11-29", score: 66, focus: "overall", domains,
    dasha: "Venus–Mercury–Saturn",
  });
  assert.match(report.conclusion, /somewhat supportive overall/);
  assert.match(report.conclusion, /Career & work/);
  assert.match(report.conclusion, /Relationships/);
  assert.match(report.conclusion, /Venus–Mercury–Saturn/);
  assert.equal(report.conclusion.includes("\n"), false);
});

test("focused conclusion limits the paragraph to the selected area", () => {
  const report = buildMonthlyConclusion({
    month: "December 2026", date: "2026-12-15", score: 72, focus: "career", domains,
    dasha: "Venus–Mercury–Saturn",
  });
  assert.match(report.conclusion, /supportive for Career & work/);
  assert.equal(report.conclusion.includes("Relationships"), false);
  assert.equal(report.conclusion.includes("\n"), false);
});
