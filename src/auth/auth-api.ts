import { z } from "zod";
import { request, StaffError } from "../api/http.ts";
import { apiConfig } from "../config/env.ts";

const text = z.string().trim().min(1);
const id = z.union([text, z.number().int().transform(String)]);
const instant = z.iso.datetime({ offset: true });
export function staffRole(value: unknown) {
  const role = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (role !== "courier" && role !== "support") throw new StaffError("denied");
  return role;
}
export type Role = ReturnType<typeof staffRole>;
export type Staff = { id: string; role: Role; name: string };
const credentials = z.object({
  token: text,
  refreshToken: text,
  accessTokenExpiresAt: instant,
  refreshTokenExpiresAt: instant,
  userId: id,
  role: z.string(),
});
export type Credentials = z.infer<typeof credentials> & { role: Role };
const profile = z.object({
  id: id.optional(),
  userId: id.optional(),
  role: z.string().nullish(),
  userType: z.string().nullish(),
  name: z.string().nullish(),
  fullName: z.string().nullish(),
  username: z.string().nullish(),
  isActive: z.boolean().optional(),
});

export function parseTokens(raw: unknown, stored = false): Credentials {
  const parsed = credentials.safeParse(raw);
  if (!parsed.success) throw new StaffError("invalid");
  const data = parsed.data;
  if (
    Date.parse(data.refreshTokenExpiresAt) <= Date.now() ||
    (!stored && Date.parse(data.accessTokenExpiresAt) <= Date.now())
  ) {
    throw new StaffError("expired");
  }
  return { ...data, role: staffRole(data.role) };
}

export function decodeSession(raw: string) {
  let saved;
  try {
    saved = JSON.parse(raw);
  } catch {
    throw new StaffError("invalid");
  }
  if (saved?.origin !== apiConfig.baseUrl) throw new StaffError("invalid");
  return parseTokens(saved, true);
}

export const authApi = {
  async login(identifier: string, password: string, signal?: AbortSignal) {
    const emailOrUsername = identifier.trim();
    if (!emailOrUsername || !password) throw new StaffError("rejected");
    try {
      return parseTokens(
        await request("auth/login", {
          signal,
          body: { emailOrUsername, password },
        }),
      );
    } catch (error) {
      if (error instanceof StaffError && error.code === "expired")
        throw new StaffError("rejected");
      throw error;
    }
  },
  async refresh(previous: Credentials, signal?: AbortSignal) {
    const next = parseTokens(
      await request("auth/refresh", {
        signal,
        body: { refreshToken: previous.refreshToken },
      }),
    );
    if (next.userId !== previous.userId || next.role !== previous.role)
      throw new StaffError("denied");
    return next;
  },
  async me(tokens: Credentials, signal?: AbortSignal): Promise<Staff> {
    const result = profile.safeParse(
      await request("auth/me", { signal, bearer: tokens.token }),
    );
    if (!result.success) throw new StaffError("invalid");
    const data = result.data;
    const role = staffRole(data.role ?? data.userType);
    if (
      data.isActive === false ||
      role !== tokens.role ||
      (data.userType != null && staffRole(data.userType) !== role) ||
      (data.id ?? data.userId) !== tokens.userId ||
      (data.userId != null && data.userId !== tokens.userId)
    )
      throw new StaffError("denied");
    return {
      id: tokens.userId,
      role,
      name:
        data.fullName?.trim() ||
        data.name?.trim() ||
        data.username?.trim() ||
        "",
    };
  },
  async forgotPassword(email: string) {
    const address = z.email().safeParse(email.trim());
    if (!address.success) throw new StaffError("rejected");
    await request("auth/forgot-password", { body: { email: address.data } });
  },
};
