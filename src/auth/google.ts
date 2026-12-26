import { toByteArray } from "base64-js";
import { z } from "zod";
import { request, StaffError, type Failure } from "../api/http.ts";
import { parseTokens } from "./auth-api.ts";

type GoogleSdk = Pick<
  typeof import("react-native-nitro-google-signin").GoogleOneTapSignIn,
  "configure" | "checkPlayServices" | "presentExplicitSignIn" | "signOut"
>;

const configSchema = z.object({
  enabled: z.literal(true),
  staffClientId: z
    .string()
    .regex(/^[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/),
  acceptedClientIds: z.array(z.string()),
  clientId: z.string().nullish(),
  webClientId: z.string().nullish(),
  androidClientId: z.string().nullish(),
  iosClientId: z.string().nullish(),
});

async function getStaffAudience(signal: AbortSignal) {
  const config = configSchema.safeParse(
    await request("auth/google/config", { signal }),
  );
  if (!config.success) throw new StaffError("googleUnavailable");
  const {
    staffClientId,
    acceptedClientIds,
    clientId,
    webClientId,
    androidClientId,
    iosClientId,
  } = config.data;
  if (
    !acceptedClientIds.includes(staffClientId) ||
    [clientId, webClientId, androidClientId, iosClientId].includes(
      staffClientId,
    )
  )
    throw new StaffError("googleUnavailable");
  return staffClientId;
}

// A routing check before using the shared endpoint. Only the server can
// authenticate a Google ID token and determine the user's staff role.
function hasStaffAudience(token: string, audience: string) {
  const pieces = token.split(".");
  if (
    pieces.length !== 3 ||
    pieces.some((part) => !/^[\w-]+$/.test(part)) ||
    pieces[1].length > 16384
  )
    return false;
  try {
    const payload = pieces[1];
    const bytes = toByteArray(
      payload.padEnd(Math.ceil(payload.length / 4) * 4, "="),
    );
    return JSON.parse(new TextDecoder().decode(bytes))?.aud === audience;
  } catch {
    return false;
  }
}

// AuthErrorResponse.code is an open string. Never show the raw server message.
export function googleFailure(code: string): Failure | undefined {
  if (!code.startsWith("STAFF_GOOGLE_")) return undefined;
  const reason = code.slice("STAFF_GOOGLE_".length);
  if (/CLIENT|AUDIENCE|CONFIG|UNAVAILABLE/.test(reason))
    return "googleUnavailable";
  if (/UNVERIFIED|NOT_VERIFIED/.test(reason)) return "googleUnverified";
  if (/INACTIVE|BLOCKED|SUSPENDED|DISABLED/.test(reason))
    return "googleInactive";
  if (/CONFLICT|LINKED|MISMATCH/.test(reason)) return "googleConflict";
  if (
    /NOT_FOUND|NOT_REGISTERED|ROLE_HINT|ROLE_REQUIRED|REGISTRATION/.test(reason)
  )
    return "googleExisting";
  if (/ROLE|FORBIDDEN|NOT_ALLOWED|NOT_STAFF/.test(reason)) return "denied";
  return "google";
}

async function staffExchange(idToken: string, signal: AbortSignal) {
  // Staff is selected by the token audience. roleHint is creation-only.
  const raw = await request("auth/google", {
    signal,
    body: { idToken, platform: "android" },
    errorCode: googleFailure,
  });
  const failure = z
    .object({ error: z.literal(true), code: z.string().nullish() })
    .safeParse(raw);
  if (failure.success)
    throw new StaffError(googleFailure(failure.data.code ?? "") ?? "google");
  return raw;
}

export function createGoogleLogin(load: () => Promise<GoogleSdk>) {
  return async (signal: AbortSignal) => {
    if (signal.aborted) return null;
    const audience = await getStaffAudience(signal);
    let token: string;
    try {
      if (signal.aborted) return null;
      const sdk = await load();
      sdk.configure({ webClientId: audience });
      await sdk.checkPlayServices();
      if (signal.aborted) return null;
      const result = await sdk.presentExplicitSignIn();
      if (result.type === "cancelled") return null;
      if (result.type !== "success") throw new StaffError("google");
      token = result.data?.idToken?.trim() ?? "";
      await sdk.signOut().catch(() => undefined);
      if (!hasStaffAudience(token, audience)) throw new StaffError("google");
    } catch (error) {
      const code = (error as { code?: unknown } | null)?.code;
      if (code === "SIGN_IN_CANCELLED" || code === "12501") return null;
      throw new StaffError(
        code === "PLAY_SERVICES_NOT_AVAILABLE" ? "playServices" : "google",
      );
    }
    if (signal.aborted) return null;
    try {
      return parseTokens(await staffExchange(token, signal));
    } catch (error) {
      if (
        error instanceof StaffError &&
        error.code !== "expired" &&
        error.code !== "rejected"
      )
        throw error;
      throw new StaffError("google");
    }
  };
}

export type GoogleLogin = ReturnType<typeof createGoogleLogin> | null;
