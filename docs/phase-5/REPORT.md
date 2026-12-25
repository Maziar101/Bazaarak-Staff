# Bazaarak Staff · Phase 5 readiness

25 December 2026 · Local branch `main` · Baseline `8b0958c`

**Ready for controlled staging verification. Production readiness remains unconfirmed.** Automated coverage uses isolated client fixtures. The backend source and successful authenticated responses were unavailable for verification. The existing [courier](../phase-2/REPORT.md), [account](../phase-3/REPORT.md) and [support](../phase-4/REPORT.md) reports describe the API assumptions.

The implementation commits are `1f62be0` for cleanup, `fa3034d` for session isolation and `b0307af` for rendering, polling and GPS lifecycle.

## Client changes

| Area | Behavior and trade-offs |
|---|---|
| Navigation and rendering | Same-workspace tabs update Expo Router parameters. Only the selected tab body mounts. Account screens use a separate context so GPS updates do not propagate through the account context. Existing stack and modal animation settings are preserved. Map tiles keep stable keys when only their screen positions change. |
| Lists | Offers, order history and transactions mount up to 20 list rows per local page. Local paging still downloads and retains the returned data. Large responses and large sets of map pins can still cost memory. Support lists and inbox retain server paging. |
| Network | One foreground and connection state controls both roles. Backgrounding or losing connectivity cancels query reads and pauses periodic checks. Login and explicit commands have separate lifetimes. Nearby offers refresh only on home and offers when eligible. Dashboard and profile checks continue on other tabs when the courier is online to monitor duty and assignment. |
| Cache | Query keys include role and user. Equivalent in-flight reads share a request. Support and history reads stay fresh for 10 seconds, earnings and notifications for 15 seconds. Inactive query data normally expires after 30 seconds. Operational queries use zero retention after their last observer leaves. Public map configuration can be reused for an hour. Lock and sign-out clear the cache. |
| Polling | Eligible offers and active dashboard checks normally run every 15 seconds. An offline courier without an assignment gets a 60-second dashboard interval on delivery screens. Support orders refresh every 30 seconds and users every 60 seconds. Shared backoff stops on invalid or denied responses and waits 120 seconds after rate limiting. Earnings and inbox intervals stop on errors. |
| GPS | A verified, online courier needs foreground connectivity and permission. Explicit off-duty status stops tracking unless an unfinished delivery still needs it. A watch ends at the first result, cancellation or 30-second timeout, including late subscription handles. Stale, invalid or flagged mock readings are rejected. Successful uploads are followed by a 15-second delay. No background tracking was added. |
| Sessions | Exact role, identity, method and path checks restrict bearer requests. Support has two read routes. Refresh is single-flight. Only reads may replay after rotation. Sign-out aborts outstanding work and rejects late results, including same-user re-entry. Cancellation cannot undo an operation already accepted by a server. Offline expiry locks the UI. A failed vault clear blocks restoration in the running process. |
| Storage | Native storage uses Expo SecureStore with a staff-specific service and the iOS unlocked, device-only accessibility setting. The browser keeps tokens in memory. Logout is local. Native storage behavior across restart, device lock and uninstall is untested. |
| UI and cleanup | IRANYekanX Regular and Bold retain TTF on native and WOFF2 on web. English type and RTL layouts are unchanged. Removed unused WOFF copies, unused theme definitions and direct declarations for Gesture Handler, Reanimated and Worklets. They still resolve as peer dependencies. No bundle-size reduction is claimed. |

## Automated evidence

- Expo lint, TypeScript including unused locals and parameters, 74 Node tests, Expo dependency compatibility and 20 of 20 Expo Doctor checks passed.
- The web export and intercepted Chrome suite exercised both roles, denied roles, token isolation, retry, filters, failed saves, locked features, navigation, Persian and English typography and narrow viewports. A simulated HTTP 403 exercises support denial.
- The lifecycle test observed one nearby read across home → offers → home. A 45-order fixture displayed pages of 20, 20 and 5. No further requests occurred during simulated intervals of 310 seconds hidden, 70 seconds offline or 310 seconds signed out. The location stub opened watches without supplying coordinates. Unit tests cover late handles, timeout, cancellation and pending refresh on offline expiry.
- A delayed permission response after sign-out and sign-in as the same user caused no presence write or extra dashboard read.
- Of 22 web screenshots compared with the Phase 4 local run, 19 matched pixel for pixel. Differences were confined to the loading spinner and the unread dot on two account views. The bell retained the successful notification result within its freshness window.
- No native or physical-device tests, APK builds, production mutations, pushes or deployments. Frame rate, memory consumption, device battery drain and production traffic savings remain unmeasured.

## Remaining backend and release blockers

| Area | Required verification or missing capability |
|---|---|
| Authentication | Verify login, refresh rotation, expiry, user identity and server-side role enforcement with staging accounts. Confirm a server revocation contract before offering remote logout. |
| Delivery | Confirm successful response shapes, platform versus store scope, eligibility, assignment races, presence semantics, location acceptance, map tile availability and server enforcement of pending_pickup → picked_up → delivering → delivered. |
| Account | Verify changed-field PUT behavior, omitted and null fields, verification fields, inbox authorization and persistence. Document submission and push notifications remain disabled. |
| Money | Confirm currency, scale, period boundaries and transaction completeness. History is limited to entries supplied by income. No independent ledger or withdrawal workflow is enabled. |
| Support | Verify list envelopes, pagination and role filters. Order details depend on returned list fields. Order search and status filtering cover the current page. Sensitive order changes and admin endpoints remain blocked. Tickets and conversations are labeled previews pending support-authorized APIs for reading, replying, status and priority. |
| Native release | A later authorized native validation should cover permission dialogs, GPS teardown, token persistence, resume, real map rendering, font rendering and resource use under sustained workloads. |
