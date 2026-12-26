import { checkMotion } from "./navigation-web.mjs";
import assert from "node:assert/strict";
import { resolve, sep } from "node:path";

export async function checkLocalization(browser, root, origin, output) {
  const page = await browser.newPage({
    locale: "en-US",
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(9000);
  const errors = [];
  let role = "support",
    signIns = 0;
  page.on("pageerror", (error) => errors.push(error.message));
  const text = (name) =>
    page.getByText(name, { exact: true }).first().waitFor();
  const tab = (name) => page.getByRole("tab", { name, exact: true });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const field = page.getByTestId("identifier");
  async function language(tag, notify = true) {
    await page.evaluate(
      ({ tag, notify }) => {
        Object.defineProperty(navigator, "languages", {
          configurable: true,
          value: [tag, "fa-IR"],
        });
        Object.defineProperty(navigator, "language", {
          configurable: true,
          value: tag,
        });
        if (notify) window.dispatchEvent(new Event("languagechange"));
      },
      { tag, notify },
    );
  }
  async function layout(lang) {
    await page.waitForFunction(
      (lang) =>
        document.documentElement.lang === lang &&
        document.documentElement.dir === (lang === "fa" ? "rtl" : "ltr"),
      lang,
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  async function shot(name) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: resolve(output, name + ".png") });
  }
  async function signIn() {
    await field.fill("test@example.com");
    await page.getByTestId("password").fill("example-only");
    await button("Sign in").click();
    await page.waitForURL(origin + "/" + role);
  }
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin === origin) {
      const path = resolve(
        root,
        "." +
          (req.resourceType() === "document" ? "/index.html" : url.pathname),
      );
      if (path.startsWith(root + sep)) return route.fulfill({ path });
    }
    if (url.origin !== "https://bazaarak.de") {
      errors.push("unexpected origin");
      return route.abort();
    }
    const json = (data) =>
      route.fulfill({
        headers: { "Access-Control-Allow-Origin": origin },
        json: data,
      });
    if (url.pathname === "/api/auth/login" && req.method() === "POST") {
      signIns++;
      const expiry = new Date(Date.now() + 1_800_000).toISOString();
      return json({
        role,
        userId: "locale-only",
        token: "test-access",
        refreshToken: "test-refresh",
        accessTokenExpiresAt: expiry,
        refreshTokenExpiresAt: expiry,
      });
    }
    if (
      req.method() !== "GET" ||
      req.headers().authorization !== "Bearer test-access"
    ) {
      errors.push("unexpected command");
      return route.abort();
    }
    switch (url.pathname) {
      case "/api/auth/me":
        return json({ role, id: "locale-only", name: "Sam" });
      case "/api/support/orders":
        return json({
          orders: [
            {
              id: "1048",
              orderNumber: "1048",
              status: "preparing",
              statusLabel: "در حال آماده‌سازی",
              createdAt: "2026-12-25",
              paymentStatus: "paid",
              storeName: "Store",
            },
          ],
        });
      case "/api/support/users":
        return json({
          users: [{ id: "sample", role: "vendor", fullName: "Sam" }],
        });
      case "/api/courier/dashboard":
        return json({
          presence: { online: false, onDuty: false },
          currentMission: null,
        });
      case "/api/courier/profile":
        return json({ courierKind: "platform", fullName: "Sam" });
      case "/api/courier/orders":
        return json({ orders: [] });
      case "/api/courier/income":
        return json({ transactions: [] });
      case "/api/user/notifications":
        return json({
          notifications: [
            {
              id: "b6d2470d-a4a1-44b5-8862-c4e437080e44",
              title: "Test",
              createdAt: "2026-12-25",
            },
          ],
        });
      default:
        errors.push(url.pathname);
        return route.abort();
    }
  });
  try {
    await page.goto(origin);
    await text("Staff sign-in");
    await layout("en");
    const style = () =>
      field.evaluate((el) => [
        getComputedStyle(el).textAlign,
        getComputedStyle(el).fontFamily,
      ]);
    assert.equal((await style())[0], "left");
    assert.doesNotMatch((await style())[1], /IRANYekan/);
    assert.ok(await button("Sign in with Google").isDisabled());
    await shot("en-login");
    await button("Sign in").click();
    await text("Enter your username and password.");
    await language("fa-IR");
    await text("نام کاربری و رمز عبور را وارد کنید.");
    await layout("fa");
    assert.ok(await button("ورود با گوگل").isDisabled());
    assert.equal((await style())[0], "right");
    assert.match((await style())[1], /IRANYekan/);
    await language("ar-EG");
    await text("Staff sign-in");
    await layout("en");
    await signIn();
    await text("Support desk");
    await checkMotion(page, language);
    const left = async (name) => (await tab(name).boundingBox()).x;
    assert.ok((await left("Home")) < (await left("Account")));
    await shot("en-support");
    await tab("Orders").click();
    await page.getByLabel("Search orders").fill("1048");
    await button("Order 1048").click();
    await text("Dec 25, 2026");
    await text("Paid");
    await text("Preparing");
    await language("fa-AF");
    await text("۴ دی ۱۴۰۵");
    await text("جزئیات سفارش");
    await button("بازگشت").click();
    assert.equal(await page.getByLabel("جست‌وجوی سفارش").inputValue(), "1048");
    assert.ok((await left("خانه")) > (await left("حساب")));
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: "hidden",
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await language("de-DE", false);
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: "visible",
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await text("Search and filter this page");
    await layout("en");
    await tab("Users").click();
    await text("Bazaarak users");
    await text("Sam");
    await tab("Tickets").click();
    await button("View sample conversation").click();
    await text("Ticket 2086");
    assert.ok(await button("Send message").isDisabled());
    await button("Back").click();
    await tab("Account").click();
    await button("Sign out").click();
    role = "courier";
    await signIn();
    await text("New orders paused");
    await shot("en-courier");
    await tab("Offers").click();
    await text("Go online to receive offers");
    await tab("Orders").click();
    await text("No orders in this section");
    await tab("Earnings").click();
    await text("No transactions in this period");
    await button("Notifications").click();
    await text("Dec 25, 2026");
    await button("Delete").click();
    await text("Delete notification?");
    await language("fa");
    await text("اعلان حذف شود؟");
    await language("en-GB");
    await button("Cancel").click();
    await button("Back").click();
    await tab("Account").click();
    await button("Edit profile").click();
    await page.getByTestId("fullName").fill("Test draft");
    await language("fa-IR");
    await text("ذخیره تغییرات");
    assert.equal(await page.getByTestId("fullName").inputValue(), "Test draft");
    assert.equal(signIns, 2);
    assert.deepEqual(errors, []);
    console.log(
      "Language changes, resume, fallback, dates, status labels, directions, font selection and retained state passed",
    );
  } finally {
    await page.close();
  }
}
