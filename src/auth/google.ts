import { StaffError } from "../api/http.ts";
import { parseTokens } from "./auth-api.ts";

export const webClientId =
  "51468634411-s8o55kdfpk7d25vkvkfc06caufnp1fo5.apps.googleusercontent.com";

type GoogleSdk = Pick<
  typeof import("react-native-nitro-google-signin").GoogleOneTapSignIn,
  "configure" | "checkPlayServices" | "presentExplicitSignIn" | "signOut"
>;
type StaffExchange = (idToken: string, signal: AbortSignal) => Promise<unknown>;

// POST auth/google may create a customer before the client sees the role.
// Only bind a server-enforced existing-staff exchange here. Never fall back
// to the shopper endpoint or take an exchange URL from public configuration.
export const staffExchange: StaffExchange | null = null;

export function createGoogleLogin(
  load: () => Promise<GoogleSdk>,
  exchange: StaffExchange | null,
) {
  if (!exchange) return null;
  return async (signal: AbortSignal) => {
    let token: string;
    try {
      if (signal.aborted) return null;
      const sdk = await load();
      sdk.configure({ webClientId });
      await sdk.checkPlayServices();
      if (signal.aborted) return null;
      const result = await sdk.presentExplicitSignIn();
      if (result.type === "cancelled") return null;
      if (result.type !== "success") throw new StaffError("google");
      token = result.data?.idToken?.trim() ?? "";
      // Only the Bazaarak session should survive the account picker.
      await sdk.signOut().catch(() => undefined);
      if (!token) throw new StaffError("google");
    } catch (error) {
      const code = (error as { code?: unknown } | null)?.code;
      if (code === "SIGN_IN_CANCELLED" || code === "12501") return null;
      throw new StaffError(
        code === "PLAY_SERVICES_NOT_AVAILABLE" ? "playServices" : "google",
      );
    }
    if (signal.aborted) return null;
    try {
      return parseTokens(await exchange(token, signal));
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

export type GoogleLogin = ReturnType<typeof createGoogleLogin>;
