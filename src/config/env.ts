export interface ApiConfig {
  readonly baseUrl: string;
  readonly apiBaseUrl: string;
}

export type ApiQueryValue = string | number | boolean | null | undefined;

export type ApiQuery = Readonly<
  Record<string, ApiQueryValue | readonly ApiQueryValue[]>
>;

export const DEFAULT_API_BASE_URL = "https://bazaarak.de";

const API_PATH = "/api";
const LOCAL_HTTP_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "10.0.2.2",
  "[::1]",
]);

function configurationError(reason: string): Error {
  return new Error(
    `Invalid EXPO_PUBLIC_API_BASE_URL: ${reason} ` +
      `Use an HTTPS origin such as "${DEFAULT_API_BASE_URL}", optionally ending in "/api".`,
  );
}

/**
 * Pure parser used by both the runtime configuration and focused tests.
 *
 * Expo can inline an unset or empty public variable as `undefined` depending on
 * how the bundle is produced. When that happens, JavaScript cannot distinguish
 * an explicitly empty value from a missing one. Any empty string that reaches
 * this function is rejected; only `undefined` selects the production default.
 */
export function createApiConfig(rawValue: string | undefined): Readonly<ApiConfig> {
  const value = rawValue === undefined ? DEFAULT_API_BASE_URL : rawValue;

  if (value.trim() === "") {
    throw configurationError("the value cannot be empty or whitespace-only.");
  }

  if (value !== value.trim()) {
    throw configurationError("remove leading or trailing whitespace.");
  }

  let parsedUrl: URL;

  try {
    parsedUrl = new URL(value);
  } catch {
    throw configurationError("the value is not a valid absolute URL.");
  }

  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw configurationError('only the "https:" and "http:" protocols are supported.');
  }

  if (parsedUrl.username !== "" || parsedUrl.password !== "") {
    throw configurationError("embedded usernames or passwords are not allowed.");
  }

  if (value.includes("?") || value.includes("#")) {
    throw configurationError("query strings and fragments are not allowed.");
  }

  if (parsedUrl.protocol === "http:" && !LOCAL_HTTP_HOSTS.has(parsedUrl.hostname)) {
    throw configurationError(
      "HTTP is allowed only for localhost, 127.0.0.1, 10.0.2.2, or ::1 during local development.",
    );
  }

  if (!["/", API_PATH, `${API_PATH}/`].includes(parsedUrl.pathname)) {
    throw configurationError(
      'the URL path must be empty or exactly "/api"; nested and duplicated API paths are rejected.',
    );
  }

  const baseUrl = parsedUrl.origin;

  return Object.freeze({
    baseUrl,
    apiBaseUrl: `${baseUrl}${API_PATH}`,
  });
}

function normalizeEndpointPath(path: string): string {
  if (typeof path !== "string" || path.trim() === "") {
    throw new Error("API endpoint path must be a non-empty string.");
  }

  if (path !== path.trim()) {
    throw new Error("API endpoint path cannot have leading or trailing whitespace.");
  }

  if (/^\/*[a-z][a-z\d+.-]*:/i.test(path) || path.startsWith("//")) {
    throw new Error("API endpoint path must be relative; absolute URLs are not allowed.");
  }

  if (/[?#\\\u0000-\u001f\u007f]/.test(path)) {
    throw new Error("API endpoint path contains unsupported URL or control characters.");
  }

  const normalizedPath = path.replace(/^\/+|\/+$/g, "");
  const segments = normalizedPath.split("/");

  if (segments.some((segment) => segment === "")) {
    throw new Error("API endpoint path cannot contain empty path segments.");
  }

  if (segments[0] === "api") {
    segments.shift();
  }

  if (segments.length === 0) {
    throw new Error("API endpoint path must identify a resource after the API prefix.");
  }

  for (const segment of segments) {
    let decodedSegment = segment;
    let decodingSettled = false;

    for (let pass = 0; pass < 8; pass += 1) {
      let nextValue: string;

      try {
        nextValue = decodeURIComponent(decodedSegment);
      } catch {
        throw new Error("API endpoint path contains malformed percent encoding.");
      }

      if (nextValue === decodedSegment) {
        decodingSettled = true;
        break;
      }

      decodedSegment = nextValue;
    }

    if (!decodingSettled) {
      throw new Error("API endpoint path contains excessive nested percent encoding.");
    }

    if (decodedSegment === "." || decodedSegment === "..") {
      throw new Error("API endpoint path traversal is not allowed.");
    }

    if (decodedSegment.includes("/") || decodedSegment.includes("\\")) {
      throw new Error("Encoded path separators are not allowed in API endpoint segments.");
    }

    if (decodedSegment.toLowerCase() === "api") {
      throw new Error("Nested or duplicated API prefixes are not allowed.");
    }

    if (/[\u0000-\u001f\u007f]/.test(decodedSegment)) {
      throw new Error("API endpoint path contains unsupported control characters.");
    }
  }

  return segments.join("/");
}

function appendQueryValue(url: URL, key: string, value: ApiQueryValue): void {
  if (value === null || value === undefined) {
    return;
  }

  if (
    typeof value !== "string" &&
    typeof value !== "number" &&
    typeof value !== "boolean"
  ) {
    throw new Error(`Unsupported query value for "${key}".`);
  }

  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new Error(`Query value for "${key}" must be a finite number.`);
  }

  url.searchParams.append(key, String(value));
}

export function buildApiUrl(path: string, query?: ApiQuery): string {
  const url = new URL(`${apiConfig.apiBaseUrl}/${normalizeEndpointPath(path)}`);

  if (query === undefined) {
    return url.toString();
  }

  for (const [key, value] of Object.entries(query)) {
    if (key === "") {
      throw new Error("API query keys cannot be empty.");
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        appendQueryValue(url, key, item);
      }
    } else {
      appendQueryValue(url, key, value as ApiQueryValue);
    }
  }

  return url.toString();
}

export const apiConfig = createApiConfig(process.env.EXPO_PUBLIC_API_BASE_URL);
