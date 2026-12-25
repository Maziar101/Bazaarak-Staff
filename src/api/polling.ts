import { StaffError } from "./http.ts";

export function interval(error: unknown, normal: number, backoff = 60_000) {
  if (error instanceof StaffError) {
    if (["denied", "invalid", "expired", "rejected"].includes(error.code))
      return false;
    if (error.code === "limited") return 120_000;
  }
  return error ? Math.max(normal, backoff) : normal;
}
