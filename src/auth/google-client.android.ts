import { createGoogleLogin, staffExchange } from "./google";

// Import the Android Credential Manager bridge only for an explicit sign-in.
export const googleLogin = createGoogleLogin(
  async () =>
    (await import("react-native-nitro-google-signin")).GoogleOneTapSignIn,
  staffExchange,
);
