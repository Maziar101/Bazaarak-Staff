import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createLocale, languageFor, languages } from "../src/i18n/locale.ts";
import ts from "typescript";
import { messages } from "../src/auth/messages.ts";
import { en } from "../src/i18n/messages.ts";

test("device tags, native declarations and selector match the Bazaarak language list", () => {
  const codes = languages.map(({ code }) => code);
  assert.deepEqual(codes, ["de", "en", "tr", "fa", "ar"]);
  const { expo } = JSON.parse(readFileSync("app.json", "utf8"));
  const plugin = expo.plugins.find((entry) => entry[0] === "expo-localization");
  assert.deepEqual(plugin[1].supportedLocales, codes);
  for (const { code, label } of languages) {
    assert.equal(languageFor(code.toUpperCase() + "_XX"), code);
    assert.equal(languageFor(code + "-Arab-IR"), code);
    assert.equal(createLocale(code).copy.language, label);
    assert.equal(
      createLocale(code).direction,
      ["fa", "ar"].includes(code) ? "rtl" : "ltr",
    );
    assert.ok(expo.locales[code].ios.NSLocationWhenInUseUsageDescription);
  }
  for (const tag of ["he", "ur-PK", "fr", "", null, undefined])
    assert.equal(languageFor(tag), "en");
});
test("all catalogs cover every UI and authentication message", () => {
  for (const { code } of languages) {
    const { copy } = createLocale(code);
    assert.deepEqual(Object.keys(copy).sort(), Object.keys(en).sort());
    for (const key of Object.values(messages))
      assert.ok(copy[key]?.trim(), code + " " + key);
    for (const [key, value] of Object.entries(copy)) {
      assert.ok(value.trim(), code + " " + key);
      if (
        code === "en" ||
        /^(km|sampleId[1-6]|sara|elham|mohammad|nima|reza|ali)$/.test(key) ||
        (code === "de" && key === "admin")
      )
        continue;
      assert.notEqual(value, en[key], code + " " + key);
    }
  }
});
test("screens externalize UI text and accessibility labels", () => {
  for (const file of readdirSync("src", { recursive: true }).filter((x) =>
    x.endsWith(".tsx"),
  )) {
    const source = readFileSync("src/" + file, "utf8");
    assert.doesNotMatch(source, /[\u0600-\u06ff]/, file);
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest);
    function check(node) {
      if (ts.isJsxText(node) && node.text.trim())
        assert.equal(node.text.trim(), "Bazaarak", file);
      if (
        ts.isJsxAttribute(node) &&
        /^(title|accessibilityLabel|placeholder|label|hint)$/.test(
          node.name.text,
        ) &&
        node.initializer
      )
        assert.ok(
          !ts.isStringLiteral(node.initializer),
          file + " " + node.name.text,
        );
      ts.forEachChild(node, check);
    }
    check(tree);
  }
});
test("calendar dates stay on their original day while timestamps use the current time zone", () => {
  const english = createLocale("en"),
    persian = createLocale("fa");
  assert.equal(createLocale("de").date("2026-12-25"), "25. Dez. 2026");
  assert.equal(createLocale("tr").date("2026-12-25"), "25 Ara 2026");
  assert.equal(createLocale("ar").date("2026-12-25"), "٢٥ ديسمبر ٢٠٢٦");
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
  assert.equal(createLocale("ar").digits("00123.40"), "٠٠١٢٣٫٤٠");
  for (const code of ["de", "tr"])
    assert.equal(createLocale(code).digits("00123.40"), "00123,40");
  assert.equal(english.digits("۰۰۲٣"), "0023");
  assert.equal(persian.digits("00123.40"), "۰۰۱۲۳٫۴۰");
  assert.equal(english.amount("00123.40"), "\u206600123.40\u2069");
  assert.equal(persian.amount("00123.40", "EUR"), "\u2066۰۰۱۲۳٫۴۰\u2069 EUR");
  assert.equal(persian.amount(null), "—");
});
