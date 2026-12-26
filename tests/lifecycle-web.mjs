import assert from "node:assert/strict";

// Isolated app lifecycle regression. The location stub opens watches but
// never supplies a position, so any attempt to send a fix fails the test.
export async function checkLifecycle(page, origin, submit, button, errors) {
  const requests = [];
  const count = (path) => requests.filter((p) => p === path).length;
  const base = "https://bazaarak.de/api/";
  const headers = { "Access-Control-Allow-Origin": origin };
  const expiry = await page.evaluate(() =>
    new Date(Date.now() + 1_800_000).toISOString(),
  );
  const user = { role: "courier", id: "lifecycle", name: "آزمون" };
  let identityOnly = false;
  const profile = {
    id: "00000000-0000-4000-8000-000000000001",
    courierCode: "TEST",
    fullName: user.name,
    isOnline: true,
    isOnDuty: true,
  };
  const leg = {
    id: "00000000-0000-4000-8000-000000000002",
    storeId: "00000000-0000-4000-8000-000000000003",
    storeName: "Test assignment",
    status: "pending_pickup",
  };
  let mission = leg;
  let offers = [];
  let duty = true;
  let online = true;
  await page.route(base + "**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.slice(5);
    requests.push(path);
    const answer = (json) => route.fulfill({ headers, json });
    if (path === "auth/login" && req.method() === "POST")
      return answer({
        role: user.role,
        userId: user.id,
        token: "lifecycle-only",
        refreshToken: "refresh-only",
        accessTokenExpiresAt: expiry,
        refreshTokenExpiresAt: expiry,
      });
    if (
      req.method() !== "GET" ||
      req.headers().authorization !== "Bearer lifecycle-only"
    ) {
      errors.push("Unexpected lifecycle write or credentials");
      return route.abort();
    }
    if (path === "auth/me") return answer(user);
    if (identityOnly) {
      if (path === "courier/profile") return answer({ profile });
      if (path === "courier/dashboard")
        return answer({
          profile,
          presence: { online: true, onDuty: true },
          currentMission: mission,
        });
      if (path === "courier/my-legs") return answer({ legs: [leg] });
      if (path === "courier/nearby") return answer({ online: true, offers });
    }
    if (path === "courier/profile")
      return answer({ courierKind: "platform", fullName: user.name });
    if (path === "courier/dashboard")
      return answer({
        presence: { online, onDuty: duty },
        currentMission: null,
      });
    if (path === "courier/nearby") return answer({ offers: [] });
    if (path === "user/notifications") return answer({ notifications: [] });
    if (path === "courier/income") return answer({ transactions: [] });
    if (path === "courier/orders")
      return answer({
        orders: Array.from({ length: 45 }, (_, i) => ({
          id: "00000000-0000-4000-8000-" + String(i + 1).padStart(12, "0"),
          storeName: "Store " + (i + 1),
          status: "delivered",
        })),
      });
    errors.push("Unexpected lifecycle request " + path);
    return route.abort();
  });
  await page.evaluate(() => {
    const watches = new Set();
    let index = 0;
    Object.defineProperty(navigator.permissions, "query", {
      configurable: true,
      value: async () => ({ state: "granted" }),
    });
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        watchPosition: () => {
          watches.add(++index);
          return index;
        },
        getCurrentPosition: () => {
          throw new Error("Uncontrolled GPS read");
        },
        clearWatch: (id) => watches.delete(id),
      },
    });
    window.activeWatches = () => watches.size;
  });
  const waitWatches = (n) =>
    page.waitForFunction((expected) => window.activeWatches() === expected, n);
  const visibility = async (state) => {
    await page.evaluate((state) => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: state,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);
  };
  const tab = (name) => page.getByRole("tab", { name, exact: true });
  await submit();
  await page.waitForURL(origin + "/courier");
  await page.getByText("فعلاً پیشنهادی نیست").waitFor();
  await waitWatches(1);
  await tab("پیشنهادها").click();
  await tab("خانه").click();
  assert.equal(count("courier/nearby"), 1);
  assert.equal(count("user/notifications"), 1);
  await tab("سفارش‌ها").click();
  await page.getByText("Store 1", { exact: true }).waitFor();
  assert.equal(await page.getByText(/^Store /).count(), 20);
  await button("بعدی").click();
  await page.getByText("Store 21", { exact: true }).waitFor();
  await button("بعدی").click();
  assert.equal(await page.getByText(/^Store /).count(), 5);
  await tab("درآمد").click();
  await page.getByText("تراکنشی در این بازه ثبت نشده است").waitFor();
  await page.clock.fastForward(18_000);
  assert.equal(count("courier/nearby"), 1);
  assert.equal(count("courier/orders"), 1);
  await visibility("hidden");
  await waitWatches(0);
  const background = requests.length;
  await page.clock.fastForward(310_000);
  assert.equal(requests.length, background);
  await visibility("visible");
  await waitWatches(1);
  assert.equal(count("auth/me"), 2);
  await page.context().setOffline(true);
  await waitWatches(0);
  const offline = requests.length;
  await page.clock.fastForward(70_000);
  assert.equal(requests.length, offline);
  await page.context().setOffline(false);
  await waitWatches(1);
  duty = false;
  const update = page.waitForResponse(
    (r) => r.url() === base + "courier/dashboard",
  );
  await page.clock.fastForward(16_000);
  await update;
  await waitWatches(0);
  duty = true;
  await tab("خانه").click();
  await page.clock.fastForward(16_000);
  await waitWatches(1);
  await tab("حساب").click();
  await button("خروج از حساب").click();
  await page.getByTestId("identifier").waitFor();
  await waitWatches(0);
  const signedOut = requests.length;
  await page.clock.fastForward(310_000);
  assert.equal(requests.length, signedOut);
  assert.equal(count("courier/location"), 0);

  // The permission prompt belongs to the old session, even when the same
  // courier signs back in before the browser delivers its answer.
  online = false;
  await page.evaluate(() => {
    Object.defineProperty(navigator.permissions, "query", {
      configurable: true,
      value: () =>
        new Promise((resolve) => {
          window.allowLocation = () => resolve({ state: "granted" });
        }),
    });
  });
  const switchStatus = page.getByLabel("وضعیت فعالیت");
  await submit();
  await switchStatus.click();
  await page.waitForFunction(() => typeof window.allowLocation === "function");
  await tab("حساب").click();
  await button("خروج از حساب").click();
  await page.getByTestId("identifier").waitFor();
  await submit();
  await switchStatus.waitFor();
  const dashboardReads = count("courier/dashboard");
  await page.evaluate(() => window.allowLocation());
  await page.clock.fastForward(1_000);
  await tab("حساب").click();
  await button("خروج از حساب").click();
  await page.getByTestId("identifier").waitFor();
  assert.equal(count("courier/presence"), 0);
  assert.equal(count("courier/dashboard"), dashboardReads);
  await waitWatches(0);

  // The authenticated nested profile identifies the same courier but supplies
  // no delivery scope. Only a confirmed assignment or real emptiness can show.
  identityOnly = true;
  const before = count("courier/nearby");
  await submit();
  await page.getByText(leg.storeName, { exact: true }).waitFor();
  await page.getByText(/مجوزهای ارسال تأیید نشده‌اند/).waitFor();
  assert.equal(count("courier/my-legs"), 1);
  await tab("پیشنهادها").click();
  await page.getByText(leg.storeName, { exact: true }).waitFor();
  assert.equal(count("courier/nearby"), before);
  mission = null;
  await page.clock.fastForward(16_000);
  await page.getByText("فعلاً پیشنهادی نیست").waitFor();
  offers = [{ ...leg, storeName: "Hidden offer" }];
  await page.clock.fastForward(16_000);
  await page.getByText(/پیشنهادها تا تأیید مجوزهای ارسال/).waitFor();
  assert.equal(await page.getByText("Hidden offer").count(), 0);
  assert.equal(await page.getByText("فعلاً پیشنهادی نیست").count(), 0);
  assert.equal(await page.evaluate(() => window.activeWatches()), 0);
  assert.equal(count("courier/location"), 0);
  await tab("حساب").click();
  await button("خروج از حساب").click();
  await page.getByTestId("identifier").waitFor();
}
