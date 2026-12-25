# Bazaarak Staff • Phase 1 technical report

**25 December 2026** · Local branch `main` · Application and validation code at `bb65f41`

## Scope and outcome

The standalone project lives at `/home/maziar/Desktop/Bazarak-staff-app`. It has its own Git history, npm lockfile, installed dependencies and build configuration. The supplied SSH address is configured as `origin` for [Maziar101/Bazaarak-Staff](https://github.com/Maziar101/Bazaarak-Staff). The repository was empty when checked. No source was pushed, uploaded for a cloud build or deployed.

The customer checkout was read at `cccca650f62d53abf0767b93f3ea8aa17dcad617`. Its working tree remained clean. No backend code, accounts, delivery records or production settings were changed.

## Platform configuration

| Setting | Staff application |
|---|---|
| Name / slug | Bazaarak Staff / `bazarak-staff-app` |
| OS identifiers | Android and iOS both use `com.realmaziar.bazaarak.staff` |
| URL scheme | `bazaarakstaff` |
| First version | 1.0.0, Android version code 1, iOS build 1 |
| Runtime | Node 24, Expo 58.1.5, React 19.3.0, React Native 0.88.2 |
| Navigation | Expo Router 58.1.2 with protected screens |
| Data and validation | TanStack React Query, Zod, typed HTTP transport |
| Session persistence | Expo SecureStore 58.0.4 on mobile, memory only on web |
| EAS profiles | development, iOS simulator development, internal preview APK and iOS device, production Android App Bundle and iOS store build |
| Development port | 5174 |

The app uses the customer project's SDK family with SDK-compatible updates. Expo configuration introspection confirmed Android SecureStore backup exclusions. Identifiers are configured locally. App-store registration, signing, EAS linking and cloud builds remain unperformed.

## Authentication and access

The application targets [Bazaarak API v1](https://bazaarak.de/swagger/v1/swagger.json). The following operations are wired in [auth-api.ts](../../src/auth/auth-api.ts).

| Operation | Behavior |
|---|---|
| POST /api/auth/login | Sends emailOrUsername and password without a bearer token. Validates both tokens, expiry timestamps, user ID and role. |
| GET /api/auth/me | Sends the access token. Requires a matching user ID and role, including supported id/userId and role/userType aliases. Explicitly inactive profiles are rejected. |
| POST /api/auth/refresh | Sends only the opaque refresh token. Checks subject and role continuity and saves the rotated pair before rechecking the profile. |
| POST /api/auth/forgot-password | Requests a reset email from the approved sign-in link. A generic message is shown, and any returned recovery credentials are discarded. |

Only `courier` and `support` are accepted after trimming and lowercasing. Missing, conflicting or unknown identities cannot enter a workspace. Store and platform couriers share the same authentication role. No role picker is exposed. Protected routes and a second workspace guard prevent rendering another role's content. Actual authorization for future business operations must remain server-enforced.

[Session orchestration](../../src/auth/session.ts) validates restored sessions, rechecks on foreground and checks again within five minutes or at token expiry, whichever is earlier. It coalesces concurrent restoration, permits one refresh on an unexpected 401 during restoration, serializes writes and invalidates outstanding work on sign-out. A transient failure during restoration locks access, retaining the session for retry. An expired or rejected session is cleared. Native storage uses a dedicated keychain service with device-only, unlocked accessibility. Passwords are never persisted. The query cache is cleared outside an active session.

Sign-out clears this device's session. Swagger does not publish a server-side revocation operation. Password recovery ends at the email request. The staff app does not take over the shopper app's reset links.

## Design and screenshots

The [13 approved screenshots](../approved/screens/) were copied unchanged and compared with the supplied design folder. They remain design references. The running app reuses the Bazaarak mark, light theme, spacing, rounded components, approved delivery and support artwork, and Lucide-style icons. It uses system typography, with explicit RTL layout and Persian labels. The language label is informational. Home and Account are available in the floating bar. Later features have disabled tabs and locked rows.

[Overview of the actual web export](overview.jpg)

| Screenshot | Coverage |
|---|---|
| [Sign-in](screens/01-login.png) | Initial guest screen |
| [Courier](screens/02-courier.png) | Accepted courier role and protected home |
| [Support](screens/03-support.png) | Accepted support role and protected home |
| [Account](screens/04-account.png) | Current identity and device sign-out |
| [Access denied](screens/05-access-denied.png) | Rejected role remains outside the workspace |

All five images were captured from the exported application in Chrome at 390 × 844 logical pixels and 3× scale. Network responses for the browser test were intercepted using fictional identities. No test accounts or bypasses are embedded in the application.

## Validation evidence

| Check | Result |
|---|---|
| TypeScript and Expo lint | Passed |
| Node test suite | 38 passed, 0 failed |
| Expo dependency compatibility | Passed |
| Expo Doctor | 20 of 20 passed |
| Android and iOS exports | Both produced Hermes bytecode and asset metadata |
| Production web export | Passed |
| Chrome smoke suite | Passed for direct guest links, recovery request, both roles, Home and Account navigation, logout, rejection of six other roles, web storage isolation and 320 px viewport width |
| Live contract | OpenAPI auth schemas retrieved. Anonymous GET /api/auth/me returned 401, Bearer challenge and empty body. One Node probe timed out before repeat checks succeeded. |

Browser testing initially exposed a redirect to Account after login. The explicit role-based entry redirect now passes both home URL assertions. The [automated session tests](../../tests/session.test.mjs) cover refresh races, storage failures, expiry, user and role mismatches, and invalid responses. The [web test](../../tests/web-smoke.mjs) runs independently of live staff accounts. Reproduction commands are in the [README](../../README.md).

## Outstanding verification and approval boundary

No staff credentials were supplied. Successful production login, refresh rotation, the precise authenticated /me payload and email delivery are unverified. No physical device or emulator was connected. Native Keychain and Android storage persistence, background restoration, actual native layout and signed installation require device testing. The native exports are JavaScript bundles, not installable APK, AAB or IPA files.

Phase 2 has not started. No business data is fetched for orders, offers, availability, GPS, earnings, users or tickets. No dispatch controls, wallet transactions or messaging actions are enabled.

### Implementation references

[Expo protected routes](https://docs.expo.dev/router/advanced/protected/) · [SDK 58 SecureStore](https://docs.expo.dev/versions/v58.0.0/sdk/securestore/) · [Expo build profiles](https://docs.expo.dev/build/eas-json/)
