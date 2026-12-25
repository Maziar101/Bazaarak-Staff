# Bazaarak Staff · Phase 3 courier account

25 December 2026 · Local `main` · Contracts `c3fa16f` · UI and browser checks `bdb1ccb`

The staff app now exposes earnings, account editing, vehicle registration and editing, read-only verification and the courier inbox. It keeps existing delivery permissions separate from account details. Withdrawals, document submission and push notifications remain disabled.

## API coverage

Reviewed the [deployed OpenAPI specification](https://bazaarak.de/swagger/v1/swagger.json) and [public web client](https://bazaarak.de/assets/index-01KQxwVh.js). All paths below use the configured API origin.

| Feature | Request | Client behavior |
|---|---|---|
| Income | GET `/api/courier/income?period=7d` or `30d` | Displays supplied totals, wallet balance, daily values and recent transactions. No currency default, conversion, generated values or reconstructed ledger. |
| Account | GET and PUT `/api/courier/profile` | Shows returned identification, verification, rating and performance fields. Edits name, phone, city, HTTPS avatar URL and Gregorian birth date. |
| Vehicle | PUT `/api/courier/vehicle` | Reads the vehicle from the profile. Edits type, model, color, year, plate and HTTPS image URL. |
| Inbox | GET `/api/user/notifications?page=1&pageSize=20` | Paged list with a bell and unread indicator. Refreshes every minute while active and connected after successful reads. |
| Inbox actions | PUT `/api/user/notifications/{id}/read`, PUT `/api/user/notifications/read-all`, DELETE `/api/user/notifications/{id}` | Requires an authenticated courier. Deletion requires explicit confirmation. Changes trigger a refetch. |

**Integration limits.** Swagger documents the request schemas but omits the successful response schemas. Authenticated responses, courier access to the shared inbox, and server persistence remain unverified. The client sends changed fields only, using null for explicit clears. Server handling of omitted fields still needs confirmation. Unknown verification stays unknown. Missing values use dashes. There is no separate documented courier transaction endpoint, so history is limited to entries supplied by the income response.

## Automated validation

TypeScript, Expo lint, 55 Node tests, the web export and Playwright Chrome checks passed. Browser checks included the Phase 1 and 2 flows, both income periods, IRANYekan and Latin input styles, edit payloads, failed saves, inbox read actions and delete cancellation and confirmation. All application requests were intercepted locally. No production mutation, physical-device test, APK build, push or deployment was performed.

## Screenshots

[Overview](overview.jpg) · 390 × 844 viewport at 3×. The profile uses the existing synthetic sign-in name. The inbox control test uses a labeled local message. No financial or performance values were supplied.

[Income unavailable](screens/01-income-unavailable.png) · [Profile](screens/02-profile.png) · [Profile editor](screens/03-edit-profile.png) · [Vehicle editor](screens/04-vehicle.png) · [Inbox controls](screens/05-inbox-test.png) · [Inbox unavailable](screens/06-inbox-unavailable.png)
