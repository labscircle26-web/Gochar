import assert from "node:assert/strict";
import test from "node:test";
import { DASHAGOCHAR_RULE_BOOK, RULE_BOOK_VERSION } from "./dasha-gochar-rulebook.ts";

test("Dasha-Gochar rule book has a version and unique, usable rule definitions", () => {
  assert.match(RULE_BOOK_VERSION, /^\d+\.\d+\.\d+$/);
  assert.ok(DASHAGOCHAR_RULE_BOOK.length >= 10);
  const ids = DASHAGOCHAR_RULE_BOOK.map((rule) => rule.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const rule of DASHAGOCHAR_RULE_BOOK) {
    assert.ok(rule.title.trim().length > 0);
    assert.ok(rule.checks.trim().length > 0);
    assert.ok(rule.interpretation.trim().length > 0);
  }
});

test("rule book covers the three Vimshottari layers and both Gochar reference points", () => {
  const ids = new Set(DASHAGOCHAR_RULE_BOOK.map((rule) => rule.id));
  for (const id of [
    "VIMSHOTTARI_MD_LINK",
    "VIMSHOTTARI_AD_LINK",
    "VIMSHOTTARI_PD_LINK",
    "GOCHAR_FROM_LAGNA",
    "GOCHAR_FROM_MOON",
    "PARASHARI_GRAHA_DRISHTI",
    "SARVASHTAKAVARGA_BINDU",
  ]) {
    assert.ok(ids.has(id), "Missing rule " + id);
  }
});
