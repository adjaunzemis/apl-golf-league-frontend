# APL Golf League Frontend

[![Code Quality](https://github.com/adjaunzemis/apl-golf-league-frontend/actions/workflows/code-quality.yml/badge.svg?branch=main)](https://github.com/adjaunzemis/apl-golf-league-frontend/actions/workflows/code-quality.yml?query=branch%3Amain)
[![Coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fadjaunzemis%2Fapl-golf-league-frontend%2Fbadges%2Fcoverage.json)](https://github.com/adjaunzemis/apl-golf-league-frontend/actions/workflows/code-quality.yml?query=branch%3Amain)

The website for the APL Golf League: schedules, scores, standings, handicaps, sign-ups and payments. It talks to the [APL Golf League Backend](https://github.com/adjaunzemis/apl-golf-league-backend) API.

Built with Angular (standalone components, zoneless), PrimeNG and TailwindCSS.

## Development

Requires Node.js 22 (the version CI uses).

```sh
npm install
npm start # ng serve at http://localhost:4200
```

The development build calls the API set by `apiUrl` in `src/environments/environment.ts` (the staging API by default). To use a local backend, point `apiUrl` at it and don't commit that change.

### Environments

| File                                      | Build configuration        | API        |
| ----------------------------------------- | -------------------------- | ---------- |
| `src/environments/environment.ts`         | `development` (`ng serve`) | staging    |
| `src/environments/environment.staging.ts` | `staging`                  | staging    |
| `src/environments/environment.prod.ts`    | `production`               | production |

Keep the keys of all three files in sync: CI only builds the production configuration, so a key missing from the staging file shows up only at deploy time. The `version` field is set from the git tag at deploy time.

## Project layout

- `src/app/<feature>/`: one folder per feature (e.g. `flights/`, `matches/`, `tournaments/`, `payments/`), holding its components and data service
- `src/app/shared/`: models (`*.model.ts`), shared logic (`handicap.ts`), the error interceptor and reusable UI (e.g. the scorecard)
- `src/app/auth/`: login, auth service, guard and interceptor
- `src/app/testing/`: helpers for unit tests
- `src/app/app.routes.ts` and `src/app/app.config.ts`: lazy-loaded routes and app-wide providers

See [`AGENTS.md`](AGENTS.md) for architecture rules, conventions and the development workflow.

## Tests

Run `npm test` for watch mode, or `npm test -- --no-watch --coverage` for a coverage report in `coverage/apl-golf-league/`. Coverage counts every file under `src/app`, including ones no test imports.

- Tests run with Vitest in jsdom; no browser or backend is needed.
- Shared helpers in `src/app/testing/` set up service tests (HTTP mocking) and component tests (notification mocks, API errors, PayPal stubs).

## Linting and formatting

ESLint (with angular-eslint) and Prettier both run in CI and must pass:

```sh
npm run lint:check   # or lint:fix
npm run format:check # or format:fix
```

CI also runs a production build, which type-checks every template (unit tests don't).

## Deployment

GitHub Actions builds the app and deploys it over FTP to HostGator. Each deploy runs the unit tests and stamps the tag into the environment's `version` field first.

### Staging Environment

The staging site (under `/staging/`) uses the staging API. To deploy it, push a development tag in the format `v*.*.*.dev*`:

```sh
git tag vX.Y.Z.devN
git push --tags
```

### Production Environment

To deploy to production, push a tag in the format `v*.*.*` (no `devN` suffix):

```sh
git tag vX.Y.Z
git push --tags
```

Deploy the matching backend version first when a change depends on new API behavior.
