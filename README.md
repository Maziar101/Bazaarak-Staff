# Bazaarak Staff

Standalone Expo SDK 58 client for Bazaarak couriers and support agents. The project is independent of the customer app. The UI is Persian and uses explicit right-to-left layouts.

[Phase 5 readiness report](docs/phase-5/REPORT.md)

[Phase 4 support report](docs/phase-4/REPORT.md) · [Support screenshots](docs/phase-4/overview.jpg)

[Phase 3 courier account report](docs/phase-3/REPORT.md) · [Account screenshots](docs/phase-3/overview.jpg)

[Phase 2 courier report](docs/phase-2/REPORT.md) · [Courier screenshots](docs/phase-2/overview.jpg)

[Phase 1 technical report](docs/phase-1/REPORT.md) · [Running application](docs/phase-1/overview.jpg) · [Approved design reference](docs/approved/Overview.jpg)

## Local development

Use Node 24 and npm. The staff app uses Metro port 5174.

```sh
npm ci
npm start
```

Use `npm run web`, `npm run android` or `npm run ios` for platform launchers. Native development uses the Expo development client. The checked-in configuration defaults to the real Bazaarak API. For a test environment, set `EXPO_PUBLIC_API_BASE_URL` in an ignored .env.local before starting Metro. Never put secrets into public configuration.

## Validation

```sh
npm run lint
npm run typecheck
npm test
npx expo install --check
npx expo-doctor
npm run export:web
npm run test:web
npx expo export --platform android --platform ios --max-workers 2 --output-dir dist/native
```

The Chrome test needs Google Chrome installed and a web export built with the default API origin. Playwright intercepts all external requests, including login and email recovery. Screenshots go to dist/screens by default. Use SCREENSHOT_DIR to select a different output directory. The test credentials are synthetic and never sent to an external service.

## Delivery boundary

The tracked native configuration lives in app.json and eas.json. Use an independent staff EAS project and signing credentials for any future builds. No customer app project ID, production keys, update channel or associated domain has been inherited.
