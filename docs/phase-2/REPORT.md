# Bazaarak Staff · Phase 2 courier workspace

25 December 2026 · Local `main` · API and session work `be879d9` · Workspace and tests `d89b835`

**Client implemented. Live courier integration remains unverified.** The app uses the configured Bazaarak API origin. The automated runs intercepted network traffic and performed no real delivery, presence or location writes.

## Implementation

| Area | API under `/api` | Behavior |
|---|---|---|
| Dashboard | GET `courier/dashboard`, GET `courier/profile` | Shows reported presence, today's successful and in-progress deliveries, and the count of eligible nearby offers. A dash means unavailable. |
| Availability and GPS | PUT `courier/presence`, PUT `courier/location` | The switch sets `online` and `onDuty` together. Going online requests foreground permission. Tracking requires online confirmation and an active, connected app. Only the latitude and longitude of a fresh fix are sent. |
| Platform and store scope | GET `courier/nearby`, GET `courier/my-legs` | Platform couriers use eligible server offers. Store couriers require a matching store ID. An omitted assignment or missing store ID triggers an assignment lookup. Unknown scope or mismatched assignments block actions. |
| Offers | POST `courier/offers/{legId}/accept` or `/reject` | Bodyless commands. Acceptance requires a recent uploaded fix. An active mission suppresses offers. |
| Active delivery | PUT `courier/legs/{legId}` | Sends only the next status in `pending_pickup → picked_up → delivering → delivered`. Conflicting next-step hints disable advancement. Final delivery requires confirmation. |
| Map | GET `map/config` | Fits HTTPS XYZ tiles to available pickup, offer and courier positions. No invented center, destination, route or ETA. |
| History | GET `courier/orders?filter=…` | Server filters for `all`, `active`, `completed`, and `cancelled`. The current leg links to the delivery view. |

The existing IRANYekan text components, Latin font handling, artwork, direction settings and navigation styling remain in use. The support workspace is unchanged in scope. Earnings, background tracking, turn-by-turn directions and proof of delivery remain unavailable.

## Refresh and session behavior

Dashboard, applicable assignment checks and nearby offers poll every 15 seconds, visible history every 30 seconds and profile every 60 seconds. Failed dashboard and offer reads back off to 45 seconds. Reads pause offline or in the background. GPS uses sequential samples with a 15-second delay after success. The app drops stale positions and stops tracking locally on logout. Closing the app or signing out does not change server availability.

Courier access requires the verified user ID and role. Commands are serialized and trigger an authoritative refresh, including after an uncertain result. Only reads can be replayed after token rotation. Server-side eligibility and assignment checks remain essential.

## Validation and limits

- TypeScript, Expo lint, 48 Node tests, Expo dependency check, all 20 Expo Doctor checks, web export and automated Chrome checks passed.
- Expo configuration inspection verified Android coarse/fine and iOS when-in-use location declarations without background tracking. No physical device, native build, APK, deployment or push was used.
- Swagger leaves response bodies underspecified. The client validates inferred fields including profile kind and store identifiers, UUID leg IDs, presence, current mission and the offers and orders arrays. Backend source, authenticated successful responses, location capture, tile delivery and real status changes were unavailable for verification. A schema mismatch can disable a workflow until reconciled with the service.
- The Chrome run used the existing isolated authentication fixture. It held or aborted courier reads and verified the authorization header, filters, retry, polling delay, offline pause, reconnect and disabled earnings. It supplied no courier data, coordinates or amounts. Populated and successful empty states therefore have no screenshots.

## Screenshots

[Overview](overview.jpg) · 390 × 844 CSS pixels at 3× in Chrome

[Dashboard loading](screens/01-dashboard-loading.png) · [Dashboard unavailable](screens/02-dashboard-unavailable.png) · [Offers offline](screens/03-offers-offline.png) · [History filter](screens/04-orders-filter.png) · [Delivery unavailable](screens/05-active-unavailable.png)
