import { buildApiUrl, type ApiQuery } from "../config/env.ts";

export type Failure =
  | "googleUnavailable"
  | "googleExisting"
  | "googleConflict"
  | "googleUnverified"
  | "googleInactive"
  | "google"
  | "playServices"
  | "network"
  | "rejected"
  | "invalid"
  | "denied"
  | "expired"
  | "storage"
  | "limited";

export class StaffError extends Error {
  readonly code: Failure;
  constructor(code: Failure) {
    super(code);
    this.code = code;
  }
}

export type Operation = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: Record<string, string | number | boolean | null>;
  query?: ApiQuery;
  signal?: AbortSignal;
};
type Request = Operation & {
  bearer?: string;
  sessionSignal?: AbortSignal;
  errorCode?: (code: string) => Failure | undefined;
};

// Do not propagate response bodies or credentials into UI errors or logs.
export async function request(
  path: string,
  options: Request,
): Promise<unknown> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const signals = [options.signal, options.sessionSignal];
  if (signals.some((signal) => signal?.aborted))
    throw new StaffError("network");
  for (const signal of signals) signal?.addEventListener("abort", cancel);
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (options.bearer) headers.Authorization = "Bearer " + options.bearer;
    if (options.body) headers["Content-Type"] = "application/json";
    const response = await fetch(buildApiUrl(path, options.query), {
      headers,
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      signal: controller.signal,
      method: options.method ?? (options.body ? "POST" : "GET"),
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    if (controller.signal.aborted) throw new StaffError("network");
    if (
      options.errorCode &&
      [400, 401, 403, 409, 422].includes(response.status)
    ) {
      const data: unknown = await response.json().catch(() => null);
      if (controller.signal.aborted) throw new StaffError("network");
      if (
        data &&
        typeof data === "object" &&
        "code" in data &&
        typeof data.code === "string"
      ) {
        const failure = options.errorCode(data.code);
        if (failure) throw new StaffError(failure);
      }
    }
    if (response.status === 401) throw new StaffError("expired");
    if (response.status === 403) throw new StaffError("denied");
    if (response.status === 429) throw new StaffError("limited");
    if (response.status >= 500) throw new StaffError("network");
    if (!response.ok) throw new StaffError("rejected");
    const text = await response.text();
    if (controller.signal.aborted) throw new StaffError("network");
    if (!text && options.method && options.method !== "GET") return null;
    try {
      return JSON.parse(text);
    } catch {
      throw new StaffError("invalid");
    }
  } catch (error) {
    if (error instanceof StaffError) throw error;
    throw new StaffError("network");
  } finally {
    for (const signal of signals) signal?.removeEventListener("abort", cancel);
    clearTimeout(timeout);
  }
}
