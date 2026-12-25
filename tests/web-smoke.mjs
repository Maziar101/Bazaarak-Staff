// Test the production web export in Chrome. All requests are intercepted locally.
import { chromium } from "playwright-core";
import { mkdir, readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import assert from "node:assert/strict";

const root = resolve("dist/web");
const output = resolve(process.env.SCREENSHOT_DIR || "dist/screens");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--disable-dev-shm-usage"],
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  locale: "fa-IR",
  serviceWorkers: "block",
});
const errors = [];
page.on("pageerror", (err) => {
  errors.push(err.message);
  console.error(err.message);
});
page.on("console", (msg) => {
  if (msg.type() === "error") console.error(msg.text().slice(0, 200));
});
page.setDefaultTimeout(9000);
let role = "courier";
let meCount = 0;
const origin = "http://localhost:5174";
const apiBase = "https://bazaarak.de/api/auth/";
const nowPlus = (seconds) =>
  new Date(Date.now() + seconds * 1000).toISOString();
await page.route("**/*", async (route) => {
  const req = route.request(),
    url = new URL(req.url());
  if (url.origin === origin) {
    const file = resolve(
      root,
      "." + (req.resourceType() === "document" ? "/index.html" : url.pathname),
    );
    if (!file.startsWith(root + sep)) return route.abort();
    return route.fulfill({ path: file });
  }
  if (!req.url().startsWith(apiBase)) {
    errors.push("unexpected external request: " + url.origin);
    return route.abort();
  }
  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "Authorization,Content-Type",
    "Access-Control-Allow-Methods": "POST,GET,OPTIONS",
  };
  if (req.method() === "OPTIONS")
    return route.fulfill({ headers, status: 204 });
  if (req.url() === apiBase + "login") {
    assert.equal(req.method(), "POST");
    assert.deepEqual(req.postDataJSON(), {
      emailOrUsername: "staff@example.com",
      password: "example-only",
    });
    return route.fulfill({
      headers,
      json: {
        role,
        userId: "fixture",
        token: "fixture-access",
        refreshToken: "fixture-refresh",
        accessTokenExpiresAt: nowPlus(600),
        refreshTokenExpiresAt: nowPlus(1200),
      },
    });
  }
  if (req.url() === apiBase + "me") {
    meCount++;
    assert.equal(req.headers().authorization, "Bearer fixture-access");
    return route.fulfill({
      headers,
      json: {
        id: "fixture",
        role,
        name: role === "courier" ? "امیر کریمی" : "نازنین کاظمی",
      },
    });
  }
  if (req.url() === apiBase + "forgot-password")
    return route.fulfill({ headers, json: { message: "ok" } });
  errors.push("unexpected auth call");
  return route.abort();
});
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path: resolve(output, name + ".png") });
};
const field = page.getByTestId("identifier");
const button = (name) => page.getByRole("button", { name, exact: true });
async function submit() {
  await field.fill("staff@example.com");
  await page.getByTestId("password").fill("example-only");
  await button("ورود به حساب").click();
}
try {
  await readFile(resolve(root, "index.html"));
  await page.goto(origin + "/support");
  await field.waitFor();
  await shot("01-login");
  const font = (locator) =>
    locator.evaluate((el) => getComputedStyle(el).fontFamily);
  assert.match(await font(field), /IRANYekanX-Regular/);
  assert.match(
    await font(page.getByText("ورود به حساب همکاران", { exact: true })),
    /IRANYekanX-Bold/,
  );
  assert.doesNotMatch(
    await font(page.getByText("Bazaarak", { exact: true })),
    /IRANYekanX/,
  );
  assert.equal(
    await page.evaluate(
      () =>
        [...document.fonts].filter(
          (f) => f.family.includes("IRANYekanX") && f.status === "loaded",
        ).length,
    ),
    2,
  );
  await field.fill("amir@example.com");
  assert.doesNotMatch(await font(field), /IRANYekanX/);
  await field.fill("امیر");
  assert.match(await font(field), /IRANYekanX-Regular/);
  await field.fill("");
  await button("رمز عبور را فراموش کرده‌اید؟").click();
  await field.fill("staff@example.com");
  await button("ارسال پیوند بازیابی").click();
  await page.getByText(/اگر حسابی/).waitFor();
  await button("بازگشت به ورود").click();
  for (role of ["courier", "support"]) {
    await submit();
    await page.waitForURL(origin + "/" + role);
    await page.getByText("ورود موفق").waitFor();
    assert.match(
      await font(page.getByText("خانه", { exact: true })),
      /IRANYekanX-Bold/,
    );
    await shot(role === "courier" ? "02-courier" : "03-support");
    assert.equal(
      await page.evaluate(() =>
        [localStorage, sessionStorage].some((s) =>
          JSON.stringify(s).includes("fixture-"),
        ),
      ),
      false,
    );
    await page.getByRole("tab", { name: "حساب", exact: true }).click();
    await button("خروج از حساب").waitFor();
    if (role === "courier") await shot("04-account");
    await page.getByRole("tab", { name: "خانه", exact: true }).click();
    await page.waitForURL(origin + "/" + role);
    await page.getByRole("tab", { name: "حساب", exact: true }).click();
    await button("خروج از حساب").click();
    await field.waitFor();
    assert.equal(await page.getByText("ورود موفق").count(), 0);
  }
  for (role of [
    "customer",
    "admin",
    "super_admin",
    "vendor",
    "marketer",
    "unknown",
  ]) {
    await submit();
    await page.getByText(/ورود فقط برای/).waitFor();
    await field.waitFor();
    assert.equal(await page.getByText("ورود موفق").count(), 0);
  }
  assert.equal(meCount, 2);
  await shot("05-access-denied");
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(origin + "/courier");
  await field.waitFor();
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Web smoke passed: both protected entry points, recovery, both roles, account, logout, denial, narrow viewport",
  );
} catch (e) {
  console.error(
    page.url(),
    (await page.locator("body").innerText()).slice(0, 300),
  );
  await shot("failure");
  throw e;
} finally {
  await browser.close();
}
