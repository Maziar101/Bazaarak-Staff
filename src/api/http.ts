import { buildApiUrl } from "../config/env.ts";

export type Failure =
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

type Request = { body: Record<string, string> } | { bearer: string };

// Do not propagate response bodies or credentials into UI errors or logs.
export async function request(
  path: string,
  options: Request,
): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const headers: Record<string, string> = { Accept: "application/json" };
    if ("bearer" in options) headers.Authorization = "Bearer " + options.bearer;
    else headers["Content-Type"] = "application/json";
    const response = await fetch(buildApiUrl(path), {
      headers,
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      signal: controller.signal,
      ...("body" in options
        ? { method: "POST", body: JSON.stringify(options.body) }
        : { method: "GET" }),
    });
    if (response.status === 401) throw new StaffError("expired");
    if (response.status === 403) throw new StaffError("denied");
    if (response.status === 429) throw new StaffError("limited");
    if (response.status >= 500) throw new StaffError("network");
    if (!response.ok) throw new StaffError("rejected");
    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch {
      throw new StaffError("invalid");
    }
  } catch (error) {
    if (error instanceof StaffError) throw error;
    throw new StaffError("network");
  } finally {
    clearTimeout(timeout);
  }
}
