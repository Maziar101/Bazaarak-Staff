import assert from "node:assert/strict";
import test from "node:test";

delete process.env.EXPO_PUBLIC_API_BASE_URL;

const {
  apiConfig,
  buildApiUrl,
  createApiConfig,
  DEFAULT_API_BASE_URL,
} = await import("./env.ts");

test("uses the Bazaarak production origin by default", () => {
  assert.deepEqual(apiConfig, {
    baseUrl: DEFAULT_API_BASE_URL,
    apiBaseUrl: `${DEFAULT_API_BASE_URL}/api`,
  });
  assert.equal(Object.isFrozen(apiConfig), true);
});

test("accepts a custom HTTPS origin", () => {
  assert.deepEqual(createApiConfig("https://staging.bazaarak.de"), {
    baseUrl: "https://staging.bazaarak.de",
    apiBaseUrl: "https://staging.bazaarak.de/api",
  });
});

test("normalizes a trailing slash", () => {
  assert.equal(createApiConfig("https://bazaarak.de/").apiBaseUrl, "https://bazaarak.de/api");
});

test("normalizes an existing API suffix without duplicating it", () => {
  assert.equal(createApiConfig("https://bazaarak.de/api/").apiBaseUrl, "https://bazaarak.de/api");
});

test("rejects a malformed URL", () => {
  assert.throws(() => createApiConfig("bazaarak.de"), /valid absolute URL/);
});

test("rejects HTTP for a production host", () => {
  assert.throws(() => createApiConfig("http://bazaarak.de"), /HTTP is allowed only/);
});

test("allows HTTP for explicit local development hosts", () => {
  assert.equal(createApiConfig("http://localhost:3000").apiBaseUrl, "http://localhost:3000/api");
  assert.equal(createApiConfig("http://127.0.0.1:3000").apiBaseUrl, "http://127.0.0.1:3000/api");
  assert.equal(createApiConfig("http://10.0.2.2:3000").apiBaseUrl, "http://10.0.2.2:3000/api");
});

test("rejects embedded credentials", () => {
  assert.throws(
    () => createApiConfig("https://user:password@bazaarak.de"),
    /usernames or passwords/,
  );
});

test("rejects query strings and fragments in the configured base URL", () => {
  assert.throws(() => createApiConfig("https://bazaarak.de?channel=mobile"), /query strings/);
  assert.throws(() => createApiConfig("https://bazaarak.de#mobile"), /fragments/);
});

test("encodes query values, repeats arrays, and omits nullish values", () => {
  assert.equal(
    buildApiUrl("/product/featured", {
      search: "tea & spice",
      tag: ["fresh fruit", "sale"],
      page: 2,
      available: true,
      ignored: null,
      alsoIgnored: undefined,
    }),
    "https://bazaarak.de/api/product/featured?search=tea+%26+spice&tag=fresh+fruit&tag=sale&page=2&available=true",
  );
});

test("prevents duplicate API prefixes in endpoint paths", () => {
  assert.equal(
    buildApiUrl("/api/product/featured"),
    "https://bazaarak.de/api/product/featured",
  );
  assert.throws(
    () => createApiConfig("https://bazaarak.de/api/api"),
    /nested and duplicated API paths/,
  );
  assert.throws(() => buildApiUrl("/api/api/product/featured"), /duplicated API prefixes/);
});

test("rejects absolute endpoint URLs", () => {
  assert.throws(() => buildApiUrl("https://example.com/product/featured"), /absolute URLs/);
  assert.throws(() => buildApiUrl("//example.com/product/featured"), /absolute URLs/);
});

test("rejects endpoint path traversal", () => {
  assert.throws(() => buildApiUrl("/product/../admin"), /traversal/);
  assert.throws(() => buildApiUrl("/product/%252e%252e/admin"), /traversal/);
  assert.throws(() => buildApiUrl("/product/%ZZ"), /malformed percent encoding/);
  assert.throws(() => buildApiUrl("/product//featured"), /empty path segments/);
});

test("rejects an explicit empty or whitespace-only configuration", () => {
  assert.throws(() => createApiConfig(""), /empty or whitespace-only/);
  assert.throws(() => createApiConfig("   "), /empty or whitespace-only/);
});
