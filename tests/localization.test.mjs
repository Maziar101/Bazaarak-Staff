import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createLocale, languageFor } from "../src/i18n/locale.ts";
import { en, fa } from "../src/i18n/messages.ts";

test("only Persian language tags select RTL, regardless of region or script", () => {
  for (const tag of ["fa", "fa-IR", "FA_af", "fa-Arab-IR"])
    assert.equal(languageFor(tag), "fa");
  for (const tag of [
    "en",
    "en-IR",
    "de-DE",
    "ar",
    "he",
    "ur-PK",
    "fr",
    "",
    null,
    undefined,
  ])
    assert.equal(languageFor(tag), "en");
  assert.equal(createLocale("fa").direction, "rtl");
  assert.equal(createLocale("en").direction, "ltr");
});
test("the catalogs cover the same UI and all screen text is externalized", () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(fa).sort());
  for (const key of Object.keys(en)) {
    assert.ok(en[key].trim() && fa[key].trim(), key);
    assert.doesNotMatch(en[key], /[\u0600-\u06ff]/, key);
  }
  for (const file of readdirSync("src", { recursive: true }).filter((x) =>
    x.endsWith(".tsx"),
  )) {
    assert.doesNotMatch(
      readFileSync("src/" + file, "utf8"),
      /[\u0600-\u06ff]/,
      file,
    );
  }
});
test("calendar dates stay on their original day while timestamps use the current time zone", () => {
  const english = createLocale("en"),
    persian = createLocale("fa");
  assert.equal(english.date("2026-12-25"), "Dec 25, 2026");
  assert.equal(persian.date("2026-12-25"), "۴ دی ۱۴۰۵");
  assert.equal(persian.date("2026-12-25T00:00:00Z", true), "۴ دی");
  assert.equal(
    english.date("2026-12-25T08:30:00+03:30"),
    english.date("2026-12-25T05:00:00Z"),
  );
  assert.equal(english.date(null), "—");
  assert.equal(english.date("Monday"), "Monday");
});
test("formatting preserves significant digits and supplied currency without guessing units", () => {
  const english = createLocale("en"),
    persian = createLocale("fa");
  assert.equal(english.digits("۰۰۲٣"), "0023");
  assert.equal(persian.digits("00123.40"), "۰۰۱۲۳٫۴۰");
  assert.equal(english.amount("00123.40"), "\u206600123.40\u2069");
  assert.equal(persian.amount("00123.40", "EUR"), "\u2066۰۰۱۲۳٫۴۰\u2069 EUR");
  assert.equal(persian.amount(null), "—");
});
