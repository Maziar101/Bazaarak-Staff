import { checkLocalization } from "./localization-web.mjs";
// Test the production web export in Chrome. All requests are intercepted locally.
import { checkLifecycle } from "./lifecycle-web.mjs";
import { interceptSupport, checkSupport } from "./support-web.mjs";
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
  if (
    msg.type() === "error" &&
    !msg.text().includes("ERR_INTERNET_DISCONNECTED")
  )
    console.error(msg.text().slice(0, 200));
});
page.setDefaultTimeout(9000);
let role = "courier";
let meCount = 0;
const origin = "http://localhost:5174";
const apiBase = "https://bazaarak.de/api/auth/";
const reads = [];
let testEditor = false;
const interceptedEdits = [];
let testInbox = false;
const inboxWrites = [];
const notificationId = "b6d2470d-a4a1-44b5-8862-c4e437080e44";
let release;
const waiting = new Promise((resolve) => {
  release = resolve;
});
const nowPlus = (seconds) =>
  new Date(Date.now() + seconds * 1000).toISOString();
await page.route("**/*", async (route) => {
  const req = route.request(),
    url = new URL(req.url());
  if (req.url().startsWith("https://bazaarak.de/api/support/"))
    return interceptSupport(route, role, origin, errors);
  if (url.origin === origin) {
    const file = resolve(
      root,
      "." + (req.resourceType() === "document" ? "/index.html" : url.pathname),
    );
    if (!file.startsWith(root + sep)) return route.abort();
    return route.fulfill({ path: file });
  }
  if (
    req.url().startsWith("https://bazaarak.de/api/courier/") ||
    req.url().startsWith("https://bazaarak.de/api/user/notifications")
  ) {
    if (
      testInbox &&
      role === "courier" &&
      url.pathname.startsWith("/api/user/notifications")
    ) {
      assert.equal(req.headers().authorization, "Bearer fixture-access");
      if (req.method() === "GET") {
        return route.fulfill({
          headers: { "Access-Control-Allow-Origin": origin },
          json: {
            notifications: [
              {
                id: notificationId,
                title: "پیام آزمایشی",
                message: "آزمون محلی صندوق اعلان‌ها",
                isRead: false,
              },
            ],
          },
        });
      }
      inboxWrites.push([req.method(), url.pathname, req.postData()]);
      return route.abort("internetdisconnected");
    }
    if (
      testEditor &&
      role === "courier" &&
      ["/api/courier/profile", "/api/courier/vehicle"].includes(url.pathname)
    ) {
      assert.equal(req.headers().authorization, "Bearer fixture-access");
      if (req.method() === "PUT") {
        interceptedEdits.push([url.pathname, req.postDataJSON()]);
        return route.abort("internetdisconnected");
      }
      if (req.method() === "GET" && url.pathname === "/api/courier/profile") {
        // Isolated form test with the existing synthetic sign-in name only.
        return route.fulfill({
          headers: { "Access-Control-Allow-Origin": origin },
          json: { profile: { fullName: "امیر کریمی" } },
        });
      }
    }
    if (
      role !== "courier" ||
      req.method() !== "GET" ||
      req.headers().authorization !== "Bearer fixture-access"
    )
      errors.push("unauthorized courier request");
    reads.push(url.pathname + url.search);
    await waiting;
    return route.abort("internetdisconnected");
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
  await page.clock.install();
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
  assert.equal(await button("ورود با گوگل").count(), 0);
  await field.fill("staff@example.com");
  await button("ارسال پیوند بازیابی").click();
  await page.getByText(/اگر حسابی/).waitFor();
  await button("بازگشت به ورود").click();
  for (role of ["courier", "support"]) {
    await submit();
    await page.waitForURL(origin + "/" + role);
    await page
      .getByText(role === "courier" ? "سلام، امیر" : "سلام، نازنین")
      .waitFor();
    assert.match(
      await font(page.getByText("خانه", { exact: true })),
      /IRANYekanX-Bold/,
    );
    await shot(role === "courier" ? "02-courier" : "03-support");
    if (role === "courier") {
      const art = page.getByTestId("courier-artwork");
      assert(
        await art.evaluate((el) => {
          const image = el.querySelector("img");
          if (
            !image?.complete ||
            !image.naturalWidth ||
            !image.src.includes("staff-login")
          )
            return false;
          for (let node = image; node; node = node.parentElement) {
            const style = getComputedStyle(node);
            if (
              style.mixBlendMode !== "normal" ||
              style.filter !== "none" ||
              style.opacity !== "1"
            )
              return false;
            if (node === el) return true;
          }
          return false;
        }),
      );
      const tab = (name) => page.getByRole("tab", { name, exact: true });
      await page.getByText("در حال بررسی وضعیت پیک…").waitFor();
      assert.ok(
        reads.includes("/api/courier/dashboard") &&
          reads.includes("/api/courier/profile"),
      );
      assert.ok(await tab("درآمد").isEnabled());
      release();
      await button("تلاش دوباره").waitFor();
      await shot("06-dashboard-unavailable");
      const baseline = reads.length;
      await page.clock.fastForward(30_000);
      assert.equal(reads.length, baseline);
      const automatic = page.waitForEvent("requestfailed", (req) =>
        req.url().endsWith("/api/courier/dashboard"),
      );
      await page.clock.fastForward(16_000);
      await automatic;
      assert.equal(reads.length, baseline + 1);
      const before = reads.length;
      await button("تلاش دوباره").click();
      await tab("پیشنهادها").click();
      await page.waitForURL(/tab=offers/);
      assert.ok(reads.length > before);
      await page.context().setOffline(true);
      await page.getByText("اتصال اینترنت قطع است").waitFor();
      await shot("07-offers-offline");
      const paused = reads.length;
      await page.clock.fastForward(65_000);
      assert.equal(reads.length, paused);
      const reconnect = page.waitForRequest("**/api/courier/dashboard");
      await page.context().setOffline(false);
      await reconnect;
      await tab("سفارش‌ها").click();
      await button("تکمیل‌شده").click();
      await page.getByText("سفارش‌ها دریافت نشد").waitFor();
      await shot("08-orders-filter");
      await button("لغوشده").click();
      await page.getByText("سفارش‌ها دریافت نشد").waitFor();
      await button("فعال").click();
      await page.getByText("سفارش‌ها دریافت نشد").waitFor();
      for (const filter of ["all", "active", "completed", "cancelled"])
        assert.ok(reads.includes("/api/courier/orders?filter=" + filter));
      await page.evaluate(() => {
        history.pushState(history.state, "", "/courier?tab=active");
        window.dispatchEvent(
          new PopStateEvent("popstate", { state: history.state }),
        );
      });
      await page.getByText("مراحل ارسال").waitFor();
      await shot("09-active-unavailable");
      await tab("درآمد").click();
      await page.getByText("اطلاعات درآمد دریافت نشد").waitFor();
      await shot("10-income");
      await button("۳۰ روز اخیر").click();
      await page.getByText("اطلاعات درآمد دریافت نشد").waitFor();
      assert.ok(reads.includes("/api/courier/income?period=7d"));
      assert.ok(reads.includes("/api/courier/income?period=30d"));
      assert.equal(await page.getByText(/یورو|ریال|تومان|EUR|USD/).count(), 0);
      assert.equal(
        await page.getByRole("button", { name: "برداشت" }).count(),
        0,
      );
      await button("اعلان‌ها").click();
      await page.getByText("اعلان‌ها دریافت نشد").waitFor();
      assert.ok(reads.includes("/api/user/notifications?page=1&pageSize=20"));
      assert.ok(await button("خواندن همه").isDisabled());
      await shot("11-inbox");
      testInbox = true;
      await button("تلاش دوباره").click();
      await page.getByText("پیام آزمایشی").waitFor();
      await shot("15-inbox-controls");
      const action = async (name) => {
        const attempted = page.waitForEvent(
          "requestfailed",
          (req) =>
            req.url().includes("/api/user/notifications") &&
            req.method() !== "GET",
        );
        await button(name).click();
        await attempted;
        await page.getByText(/تغییر اعلان تأیید نشد/).waitFor();
      };
      await action("علامت‌گذاری به‌عنوان خوانده‌شده");
      await action("خواندن همه");
      await button("حذف").click();
      await button("انصراف").click();
      assert.equal(inboxWrites.length, 2);
      await button("حذف").click();
      await action("تأیید حذف");
      assert.deepEqual(inboxWrites, [
        ["PUT", "/api/user/notifications/" + notificationId + "/read", null],
        ["PUT", "/api/user/notifications/read-all", null],
        ["DELETE", "/api/user/notifications/" + notificationId, null],
      ]);
      testInbox = false;
      await button("بازگشت").click();
      await page.getByText("درآمد من").waitFor();
      await page.setViewportSize({ width: 320, height: 640 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.setViewportSize({ width: 390, height: 844 });
    } else {
      await checkSupport(page, shot);
    }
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
    if (role === "courier") {
      await shot("04-account");
      await button("ویرایش پروفایل").click();
      assert.ok(await button("ذخیره تغییرات").isDisabled());
      await button("بازگشت").click();
      testEditor = true;
      await button("دریافت دوباره پروفایل").click();
      await button("دریافت دوباره پروفایل").waitFor({ state: "hidden" });
      await shot("12-profile");
      assert.equal(await page.getByText("نامشخص", { exact: true }).count(), 2);
      await button("ویرایش پروفایل").click();
      await page.getByTestId("fullName").waitFor();
      assert.match(
        await font(page.getByTestId("fullName")),
        /IRANYekanX-Regular/,
      );
      await shot("13-edit-profile");
      await page.getByTestId("avatarUrl").fill("javascript:alert()");
      assert.ok(await button("ذخیره تغییرات").isDisabled());
      await page.getByTestId("avatarUrl").fill("");
      await page.getByTestId("city").fill("Test");
      assert.doesNotMatch(await font(page.getByTestId("city")), /IRANYekanX/);
      await button("ذخیره تغییرات").click();
      await page.getByText(/ذخیره تغییرات تأیید نشد/).waitFor();
      await button("بازگشت").click();
      await button("ویرایش وسیله نقلیه").click();
      await page.getByTestId("vehicleType").waitFor();
      await shot("14-vehicle");
      await page.getByTestId("vehicleColor").fill("آزمون");
      await button("ذخیره تغییرات").click();
      await page.getByText(/ذخیره تغییرات تأیید نشد/).waitFor();
      assert.deepEqual(interceptedEdits, [
        ["/api/courier/profile", { city: "Test" }],
        ["/api/courier/vehicle", { vehicleColor: "آزمون" }],
      ]);
      testEditor = false;
      await button("بازگشت").click();
    } else {
      assert.equal(await button("اعلان‌ها").count(), 0);
      assert.equal(await button("ویرایش پروفایل").count(), 0);
    }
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
  await checkLifecycle(page, origin, submit, button, errors);
  await checkLocalization(browser, root, origin, output);
  assert.deepEqual(errors, []);
  console.log(
    "Web checks passed for authentication, courier requests, retry, polling, offline pause, reconnect, history filters, delivery, earnings periods, inbox controls, edit payloads, support orders, role filters, ticket locks, navigation, narrow viewport, GPS teardown, bounded lists, background pause and logout",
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
