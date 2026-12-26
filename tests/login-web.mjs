// Exercise the exported login on mobile web without making API requests.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { chromium } from "playwright-core";
import { createLocale, languages } from "../src/i18n/locale.ts";

const root = resolve(process.env.WEB_ROOT || "dist/web");
const output = resolve(process.env.SCREENSHOT_DIR || "dist/login-approval");
const origin = "http://localhost:5174";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--disable-dev-shm-usage", "--disable-background-networking"],
});
try {
  const page = await browser.newPage({
    locale: "en-US",
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    serviceWorkers: "block",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    const file = resolve(
      root,
      "." + (url.pathname === "/" ? "/index.html" : url.pathname),
    );
    if (url.origin === origin && file.startsWith(root + sep)) {
      return route.fulfill({ path: file });
    }
    errors.push("Unexpected request");
    return route.abort();
  });
  await page.goto(origin);
  const selector = page.getByTestId("language-selector");
  const header = page.getByTestId("login-header");
  const field = page.getByTestId("identifier");
  const artwork = page.getByTestId("login-artwork");
  for (const { code, label, englishLabel } of languages) {
    await selector.click();
    const sheet = page.getByRole("dialog");
    await sheet.waitFor();
    const options = sheet.getByRole("radio");
    assert.equal(await options.count(), languages.length);
    assert(
      await options
        .first()
        .evaluate(
          (el) =>
            getComputedStyle(el).direction === document.documentElement.dir,
        ),
    );
    await sheet
      .getByRole("radio", { name: label + " (" + englishLabel + ")" })
      .click();
    await sheet.waitFor({ state: "hidden" });
    const { copy, direction, align } = createLocale(code);
    await page.getByText(copy.staffLogin, { exact: true }).waitFor();
    await page.waitForFunction(
      (lang) => document.documentElement.lang === lang,
      code,
    );
    for (const scheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map((img) => img.decode()));
        await new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        );
      });
      const name = code + "-" + scheme;
      await page.screenshot({ path: resolve(output, name + ".png") });
      const box = await header.boundingBox();
      const brand = await header
        .getByText("Bazaarak", { exact: true })
        .boundingBox();
      const lang = await selector.boundingBox();
      assert.equal(
        await header.evaluate((el) => getComputedStyle(el).direction),
        "ltr",
        name,
      );
      const mark = await header.locator("img").first().boundingBox();
      assert(Math.abs(mark.x - box.x) < 1, name);
      assert(brand.x + brand.width < lang.x, name);
      assert.equal(
        await field.evaluate((el) => getComputedStyle(el).color),
        scheme === "dark" ? "rgb(250, 250, 250)" : "rgb(27, 27, 31)",
        name,
      );
      assert(
        Math.abs(brand.y + brand.height / 2 - lang.y - lang.height / 2) < 2,
        name,
      );
      assert(Math.abs(lang.x + lang.width - box.x - box.width) < 1, name);
      assert.equal(
        await field.evaluate((el) => getComputedStyle(el).textAlign),
        align,
        name,
      );
      assert.equal(
        await page.evaluate(() => document.documentElement.dir),
        direction,
        name,
      );
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      assert(
        await artwork.evaluate((el) => {
          for (let node = el; node; node = node.parentElement) {
            const s = getComputedStyle(node);
            if (
              s.mixBlendMode !== "normal" ||
              s.opacity !== "1" ||
              s.filter !== "none"
            )
              return false;
          }
          return el.getBoundingClientRect().height > 100;
        }),
        name,
      );
      // Focus first, then shrink the usable area like Android adjustResize.
      // No Playwright action may scroll the target into view after the resize.
      const visible = (id) =>
        page.waitForFunction(
          (id) => {
            const el = document.activeElement;
            const scroll = document.querySelector(
              '[data-testid="login-scroll"]',
            );
            if (el?.dataset.testid !== id || !scroll?.scrollTop) return false;
            const box = el.getBoundingClientRect();
            const viewport = scroll.getBoundingClientRect();
            return (
              box.top >= viewport.top &&
              box.bottom <= innerHeight - 12 &&
              box.bottom <= viewport.bottom - 12
            );
          },
          id,
          { timeout: 3000 },
        );
      const resize = (height) => page.setViewportSize({ width: 390, height });
      await field.focus();
      await resize(354);
      await visible("identifier");
      await page.keyboard.press("Enter");
      await visible("password");
      await resize(275);
      await visible("password");
      if (code === "en")
        await page.screenshot({ path: resolve(output, name + "-resized.png") });
      await field.evaluate((el) => el.focus({ preventScroll: true }));
      await visible("identifier");
      await resize(844);
      await page.getByText(copy.forgotPassword, { exact: true }).click();
      await field.focus();
      await resize(320);
      await visible("identifier");
      await resize(844);
      await page.getByText(copy.backToLogin, { exact: true }).click();
      console.log(name, "passed");
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
