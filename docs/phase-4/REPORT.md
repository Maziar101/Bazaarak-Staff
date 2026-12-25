# Bazaarak Staff · Phase 4 support workspace

25 December 2026 · Local branch `main`

The support session permits only the two support list reads in the [deployed OpenAPI specification](https://bazaarak.de/swagger/v1/swagger.json). Both require the signed-in support identity. The app preserves the courier session checks, IRANYekan text rendering and existing role-specific navigation.

| Area | Implementation | Boundary |
|---|---|---|
| Dashboard | Headset artwork, agent greeting, shortcuts and first three orders from page 1 | Uses server ordering. Swagger gives no separate dashboard or sorting contract. |
| Orders | GET `/api/support/orders?page=…&pageSize=10` | Search by number, ID, customer or store and filter by status within the current page. No server search or status parameter is documented. |
| Details | Read-only view of supplied order fields, including items, payment and delivery when available | No dedicated support GET by ID. The documented PUT and all admin order routes are blocked. |
| Users | GET `/api/support/users?page=…&pageSize=10&role=…` | All omits the role parameter. Customer, courier and vendor filters reset to page one. |
| Tickets | Approved sample queue, local status filters and one sample conversation, labeled as previews | Only admin routes are documented. Reading real tickets, sending replies, changing status and changing priority remain disabled pending support authorization and confirmed backend behavior. |

Orders refresh every 30 seconds and users every 60 seconds while connected and in the foreground. Network errors back off to 60 seconds, rate limits to 120 seconds. Permission denials and invalid responses stop polling. Failed reads display an error, and empty lists have a separate state.

## Validation and limitations

TypeScript, Expo lint, 63 Node tests, the web export and automated Chrome checks passed. The browser suite exercised courier regression paths, support role isolation, Persian-digit search, filters, pagination, details, simulated connectivity loss, retry, HTTP 403 and ticket locks. Requests were intercepted locally. No admin calls, production writes, device testing, APK builds, pushes or deployments were performed.

Swagger omits the response schemas. Authenticated response fields, server-side role enforcement and pagination remain unverified against live data. [Screenshots](overview.jpg) use isolated order and user fixtures based on the approved mockups. Ticket examples are visible only in the labeled preview. No customer data was used.

[Dashboard](screens/01-dashboard.png) · [Orders](screens/02-orders.png) · [Details](screens/03-order-details.png) · [Users](screens/04-users.png) · [Ticket preview](screens/05-ticket-preview.png) · [Conversation preview](screens/06-conversation-preview.png) · [Error and retry](screens/07-error.png)
