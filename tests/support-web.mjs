import assert from "node:assert/strict";

// Isolated visual test inputs based on the approved mockups. No network
// requests are forwarded, and the fixtures never enter the exported app.
const orders = [
  ["1048", "سارا مرادی", "مارکت نارنج", "preparing"],
  ["1047", "علی رضایی", "مارکت دریا", "delivered"],
  ["1046", "مریم احمدی", "فروشگاه پارسا", "delivered"],
  ["1045", "الهام رحیمی", "مارکت دریا", "cancelled"],
  ["1044", "رضا قاسمی", "مارکت نارنج", "delivered"],
  ["1043", "نازنین کاظمی", "فروشگاه پارسا", "delivered"],
  ["1042", "نیما رستمی", "مارکت دریا", "delivering"],
].map(([orderNumber, customerName, storeName, status]) => ({
  id: orderNumber,
  orderNumber,
  customerName,
  storeName,
  status,
}));
// Exercise optional list fields without contacting a detail or admin API.
Object.assign(orders[0], {
  paymentStatus: "paid",
  createdAt: "2026-12-25",
  items: [
    { productName: "چای", quantity: 1 },
    { productName: "شیر", quantity: 2 },
  ],
});
const users = [
  ["سارا مرادی", "s.moradi", "customer"],
  ["علی رضایی", "a.rezaei", "courier"],
  ["مریم احمدی", "m.ahmadi", "customer"],
  ["امیر کریمی", "a.karimi", "courier"],
  ["رضا قاسمی", "r.ghasemi", "vendor"],
  ["الهام رحیمی", "e.rahimi", "customer"],
  ["نیما رستمی", "n.rostami", "customer"],
].map(([fullName, name, role]) => ({
  id: name,
  fullName,
  email: name + "@example.com",
  role,
}));
const calls = [];
let mode = "ok";
export async function interceptSupport(route, role, origin, errors) {
  const request = route.request(),
    url = new URL(request.url());
  const key = url.pathname.split("/").at(-1);
  if (
    role !== "support" ||
    request.method() !== "GET" ||
    request.headers().authorization !== "Bearer fixture-access" ||
    !["/api/support/orders", "/api/support/users"].includes(url.pathname)
  ) {
    errors.push("Invalid support request");
    return route.abort();
  }
  calls.push(url.pathname + url.search);
  const params = url.searchParams;
  assert.equal(params.get("pageSize"), "10");
  assert.ok(
    [...params.keys()].every(
      (k) =>
        ["page", "pageSize"].includes(k) || (key === "users" && k === "role"),
    ),
  );
  const headers = { "Access-Control-Allow-Origin": origin };
  if (mode === "fail") return route.abort("internetdisconnected");
  if (mode === "denied") return route.fulfill({ headers, status: 403 });
  const roleFilter = params.get("role");
  const list =
    key === "orders"
      ? orders
      : users.filter((row) => !roleFilter || row.role === roleFilter);
  const first = params.get("page") === "1";
  return route.fulfill({
    headers,
    json: { [key]: first ? list : [], hasNextPage: first && !roleFilter },
  });
}
export async function checkSupport(page, shot) {
  const tab = (name) => page.getByRole("tab", { name, exact: true });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const order = button("سفارش ۱۰۴۸");
  const visible = (text) =>
    page.getByText(text, { exact: true }).first().waitFor();
  await order.waitFor();
  assert.equal(calls[0], "/api/support/orders?page=1&pageSize=10");
  await shot("16-support-dashboard");
  const initial = calls.length;
  await page.clock.fastForward(20_000);
  assert.equal(calls.length, initial);
  const poll = page.waitForResponse((r) =>
    r.url().includes("/api/support/orders"),
  );
  await page.clock.fastForward(11_000);
  await poll;
  assert.equal(calls.length, initial + 1);
  await button("بررسی سفارش‌ها").click();
  await page.getByLabel("جست‌وجوی سفارش").waitFor();
  await order.waitFor();
  await shot("17-support-orders");
  await button("تحویل شد").click();
  assert.equal(await order.count(), 0);
  await button("همه").click();
  const input = page.getByLabel("جست‌وجوی سفارش");
  await input.fill("۱۰۴۸");
  assert.equal(await button("سفارش ۱۰۴۷").count(), 0);
  await order.click();
  await visible("جزئیات سفارش");
  await visible("اقلام سفارش");
  await visible("پرداخت شد");
  await shot("18-order-details");
  assert.ok(!page.url().includes("1048"));
  await button("بازگشت").click();
  await button("پاک کردن جست‌وجو").click();
  await button("بعدی").click();
  await visible("سفارشی در این صفحه نیست");
  await button("قبلی").click();
  await order.waitFor();
  await tab("کاربران").click();
  await visible("s.moradi@example.com");
  await shot("19-support-users");
  await button("بعدی").click();
  await visible("کاربری در این صفحه نیست");
  for (const [role, title, email] of [
    ["courier", "پیک", "a.rezaei"],
    ["vendor", "فروشنده", "r.ghasemi"],
    ["customer", "مشتری", "s.moradi"],
  ]) {
    await button(title).click();
    await visible(email + "@example.com");
    assert.equal(
      calls.at(-1),
      "/api/support/users?page=1&pageSize=10&role=" + role,
    );
    assert.ok(await button("قبلی").isDisabled());
  }
  await page.context().setOffline(true);
  await visible("اتصال اینترنت قطع است");
  const count = calls.length;
  await page.clock.fastForward(65_000);
  assert.equal(calls.length, count);
  mode = "fail";
  await page.context().setOffline(false);
  await visible("دریافت اطلاعات از بازارک ممکن نشد.");
  await shot("20-support-error");
  mode = "ok";
  await button("تلاش دوباره").click();
  await visible("s.moradi@example.com");
  mode = "denied";
  await button("همه").click();
  await visible("اجازه مشاهده این بخش تأیید نشد.");
  const denied = calls.length;
  await page.clock.fastForward(65_000);
  assert.equal(calls.length, denied);
  mode = "ok";
  await tab("تیکت‌ها").click();
  await button("مشاهده گفت‌وگوی نمونه").waitFor();
  await shot("21-ticket-preview");
  await button("باز").click();
  assert.equal(await button("مشاهده گفت‌وگوی نمونه").count(), 0);
  await button("همه").click();
  await button("مشاهده گفت‌وگوی نمونه").click();
  for (const action of ["تغییر وضعیت", "تغییر اولویت", "ارسال پیام"])
    assert.ok(await button(action).isDisabled());
  await shot("22-conversation-preview");
  await button("بازگشت").click();
  await page.setViewportSize({ width: 320, height: 640 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(calls.length, denied);
}
