# AGENTS.md (Frontend)

## Purpose

Defines architecture, UI patterns, and expectations for the Angular frontend.

---

## 🏗️ Architecture

- Framework: Angular (standalone components, zoneless change detection)
- UI: PrimeNG
- Styling: Tailwind CSS 4 (see Styling below)
- Routes in `app.routes.ts` use `loadComponent`; app-wide providers live in `app.config.ts`
- Models live in `src/app/shared/*.model.ts`; each feature folder has its own data service

---

## 🧩 Components

- Use standalone components (no NgModules)
- Every component uses `changeDetection: ChangeDetectionStrategy.OnPush` (lint-enforced)
  - The app is zoneless, so state set in async callbacks doesn't repaint on its own: read signals, or call `markForCheck()` in the callback
- Keep components small and focused
- Separate presentation and logic where possible

---

## 🔌 Services

- Handle all API communication
- No HTTP calls inside components
- Strongly type all API responses
- Expose each API resource as a `RequestState` (`src/app/shared/request-state.ts`): a private `new RequestState<T>()` with a public `asReadonly()`, giving components `value()`, `loading()`, `error()` and `retry()`
  - Load with `state.load(() => this.http.get(...))`; it cancels a superseded request, so a slow response for the previous season can't overwrite the new one. Pass `{ keepValue: true }` for a refresh of the same data
  - Components read the signals directly: no `Subscription`, `markForCheck()` or `ngOnDestroy` for service data. Copy a list before sorting it (`[...list].sort()`; `p-table` sorts in place), since every page shares the service's array
  - A page that reacts to data arriving (fills a form, picks a default) does it in an `effect()` that checks the value is the one it asked for (e.g. `data.id === this.selectedId`), and works on a copy if it changes the data
  - A screen that must not show another page's data (e.g. a list loaded for another season) keeps a `requested` signal and ignores the value until it has asked
  - In specs, mock the state with `fakeRequestState()` from `testing/component-testing.ts`; test services with `expectLoadHolds()` from `testing/service-testing.ts`
  - Seasons: call `seasonsService.getSeasons()` on init (it loads once), read `seasons` for the list and `activeSeason()` for the active one; mock it with `fakeSeasonsService()`
  - The logged-in user is `authService.user()`, a signal; derive flags like `isAdmin` with `computed()`

---

## 🧠 State Management

- Keep state simple and local unless necessary
- Avoid unnecessary global state

---

## 🧾 Forms

- Use typed reactive forms
- Include validation for:
  - required fields
  - valid ranges
  - business rules: scoring and handicap rules come from the API (see Validation Rules); others mirror the backend
- Keep shared rules in one place and reuse them, e.g. team sign-up rules in `src/app/teams/team-validation.ts`

---

## 🎨 UI/UX

- Use PrimeNG components where possible
- Use Tailwind for layout and spacing
- Ensure responsive design
- Mobile-first for score entry
- Keep the UI clean and consistent with existing pages
- Homepages use the dashboard layout in `src/app/shared/dashboard/`: `app-dashboard` with an `app-page-header`, `app-dashboard-column`s and `app-panel`s. It fills a laptop window without page scrolling (`fill` panels scroll inside) and shows one tab per `section` on phones. The tab is the `tab` query parameter, so load data only when the page's own parameters change
- Dense tables (dashboard panels, statistics) use `src/app/shared/compact-table/`: `[dt]="compactTable"` on the `p-table`, columns as `CompactColumn`s with a short `label`, the full `title` (tooltip on hover and focus, read by screen readers), `numeric` for right-aligned figures and `hideBelow` to drop a column as its `@container` narrows. The header row is `sticky top-0`; rows that open something add `pointer-coarse:h-11` and `(click)="clickRowLink($event)"`, with `data-row-link` on the row's real link
- PrimeNG 22 `p-message` has no `text` input; project the content (`<p-message severity="error">msg</p-message>`)
- Every form control has an accessible name. A PrimeNG control's `id` lands on its host element, so a `<label for>` pointing at it names nothing: use `inputId` (inputs, date pickers, input numbers, passwords, autocompletes), or `ariaLabel` where there's no visible label. Give every `p-select` an `ariaLabel`: without `optionLabel` it's read as "[object Object]". `p-selectbutton` has no `ariaLabel` input (it's ignored): name the group with a hidden label, `<span class="sr-only" [id]="labelId">Scoring mode</span>`, and `[ariaLabelledBy]="labelId"`, with a per-instance id in a component used more than once. In table rows, include the row in the name (`[ariaLabel]="'Amount paid for ' + payment.golfer_name"`). The visual tests fail on a control with no name

---

## 🖌️ Styling (Tailwind 4 + PrimeNG)

- Config is CSS-first: `src/styles.css` imports `tailwindcss` and `tailwindcss-primeui` and defines the `dark` variant (the `.dark` class on `<html>`); there is no `tailwind.config.js`
- PostCSS config must be `.postcssrc.json`: Angular's builder ignores `postcss.config.js`
- Cascade layers: the `@layer` order at the top of `styles.css` and `cssLayer.order` in `app.config.ts` must match. PrimeNG beats Tailwind's reset (`base`); Tailwind utilities beat PrimeNG
- PrimeNG theme: `src/app/theme/preset.ts` (Aura with a blue primary). Change theme colors and component tokens there, not with CSS on `.p-*` classes
- `src/primeng-overrides.css` holds the app's PrimeNG look that tokens can't express (gray buttons/selects/inputs with a ring). It sets colors for light and dark, so don't put color classes (`bg-*`, `ring-gray-*`, `text-*`) on PrimeNG buttons, selects or inputs: they win over it and break dark mode
- Neutral colors come from the theme, not Tailwind's `gray`/`zinc`/`slate`, so light and dark match PrimeNG:
  - Prefer the theme-aware utilities, which switch with `.dark` on their own: `text-color`, `text-muted-color`, `border-surface`, `bg-emphasis`, `bg-highlight`
  - Otherwise use the `surface-*` palette with a `dark:` pair (`bg-surface-50 dark:bg-surface-700`): `surface-*` alone does not flip shade in dark mode
  - Accents use `primary-*`; raw palette colors only for status (red, green, orange)
- `src/tailwind-v3-preflight.css` keeps the Tailwind 3 look (no PrimeNG borders, inherited form-control fonts). Don't add rules to it; remove them only on purpose, with a visual check
- Class order is set by `prettier-plugin-tailwindcss` (`npm run format:fix`, including `@apply`, `styleClass` and `inputStyleClass`); don't sort classes by hand
- Put utilities in templates. A component stylesheet that uses `@apply` must start with `@reference '<relative path>/styles.css';`, or the build fails
- An uncolored `border` is gray-200 (kept from v3), but `ring-*` defaults to `currentColor`: always give a ring a color

---

## ⏳ Loading States

- Render the page layout immediately; never gate a whole page on a single `isLoading`
- Each section tracks its own state (loading / loaded / empty / error) and fills in when its own data arrives
- Use `undefined` for "not loaded yet" and `[]` for "loaded, empty"; never start a list at `[]` before it loads
- First load: show a skeleton the same size as the content, inside the real card (title visible, body is the skeleton)
  - Shared presets in `src/app/shared/skeleton/`: `app-table-skeleton`, `app-card-list-skeleton`, `app-stat-block-skeleton`; use `p-skeleton` directly for one-off shapes
  - Tables: skeleton rows in the `p-table`'s `#emptymessage` template, and `[loading]` only once rows exist (`[loading]="loading && rows.length > 0"`), so the caption and column headers stay real (see `table-skeleton.component.ts`)
- Refresh (content already showing): keep the content and use a subtle indicator (`p-table [loading]` overlay, `p-select [loading]`)
- Actions (save, submit, post): keep the button's `[loading]` spinner
- Forms: never blank the form while a dependency loads; skeleton or disable only the dependent part, and disable submit until its data has loaded
- Errors: show a short message inside the failed section, not a blank page or a skeleton that never resolves: `<app-section-error message="Couldn't load teams" (retry)="teams.retry()" />` (the error interceptor has already shown a toast with the reason)
  - A section that needs several requests fails if any of them does, and retries only those: `retryFailed(info, matches)`
- Accessibility: loading sections set `aria-busy="true"` and a label naming what's loading (the presets do this)

---

## ⚠️ Validation Rules

- **Scoring and handicapping** (playing handicaps, strokes, score limits, match points, tournament team scores, qualifying differentials): the backend is the only implementation (backend #431, `docs/scoring-and-handicapping.md`). Don't compute them here: show what the API returns, e.g. the scorecard and preview endpoints, and validate only for UX, using the limits the API gives (a hole's `max_gross_score`). The server checks again on posting
- Other rules (e.g. team sign-up): mirror the backend's; when a backend rule changes, update the frontend copy to match
- Provide clear, user-friendly error messages
- Prevent invalid submissions

---

## 🔄 Error Handling

- Handle API errors gracefully
- Display meaningful messages to users
- `errorInterceptor` shows every failed request once, with the API's reason (FastAPI validation errors as `field: message`). A component's `error` handler resets its state and logs, but doesn't show another notification for the same error, unless it adds something the API can't know (e.g. that an earlier request in the same action succeeded). Client-side checks still show their own message
- Never retry writes (scores, payments) automatically; a retry could post them twice
- Log with `LoggerService` (`private log = inject(LoggerService).scoped('MyComponent')`), not `console` (lint-enforced): `debug`/`info` are dropped in production builds, `warn`/`error` always log

---

## 🧪 Testing

- Vitest in jsdom: `npm test -- --no-watch` (add `--coverage` for a report in `coverage/apl-golf-league/`)
- Add tests for new services, validation rules, guards and components with logic
- Use the shared helpers in `src/app/testing/`:
  - `service-testing.ts`: `setupServiceTest`, `expectLoadEmits`
  - `component-testing.ts`: `mockNotificationService`, `apiError`, `stubResizeObserver` (needed for PrimeNG Tabs in jsdom)
  - `paypal-testing.ts`: fake global `paypal` that captures button callbacks, and `sdkProvider` standing in for `PayPalSdkService` (the dialogs render their buttons once it resolves: await `rendered()`)
- `fakeAsync` isn't supported; use `vi.useFakeTimers()`
- Set signal inputs with `fixture.componentRef.setInput`

### Visual regression tests (`e2e/`)

- Playwright screenshots of the main pages, desktop and mobile, light and dark, compared with the baselines in `e2e/__screenshots__/`, plus the printed scorecard (`@media print`). CI runs them on every PR into `main`
- Run `npm run e2e`: it builds the `e2e` configuration and runs Playwright in the Playwright Docker image (Docker Desktop must be running). Don't run a bare `npx playwright test` on Windows or macOS: fonts render differently, so every screenshot would fail
- After an intended visual change, update the baselines with `npm run e2e -- --update-snapshots`, look at the changed PNGs, and commit them with the change. On failure, `e2e/report/index.html` shows expected, actual and diff
- The API is fake: `environment.e2e.ts` points at `https://api.e2e.test/`, and `e2e/fixtures/api.ts` answers each route from the synthetic league in `e2e/fixtures/league.ts` (typed against the app's models; check with `npm run e2e:typecheck`). A test fails if a page calls a route with no fixture, or throws an uncaught error
- A new page or API call needs a fixture route; a new page worth guarding gets a test in `e2e/visual.spec.ts`
- Keep the Playwright image tag in `code-quality.yml` equal to `@playwright/test`'s version (the job checks)

---

## 🧹 Linting & Build

- `npm run lint:check` and `npm run format:check` must pass
- `npm run build -- --configuration=production` must pass: it type-checks every template, which unit tests don't
- Keep the keys of `environment.ts`, `environment.staging.ts` and `environment.prod.ts` in sync
- Never commit a local `apiUrl` override in `environment.ts`

---

## 🔄 Git & Pull Requests

- Small, focused commits
- Conventional commit messages:
  - feat:
  - fix:
  - refactor:
  - test:
  - docs:, chore:, ci:, build: (docs, tooling, config)
- One concern per PR, linked to its issue; open as a draft for review
- Stack PRs when one depends on another (each PR's base is the previous branch); otherwise branch from `main`
- PR descriptions include a click-through testing checklist for manual verification

---

## 🧭 Workflow

1. **Analyze** the relevant components and services, and the data flow from API to UI. Identify validation requirements.
2. **Plan**: component and service changes, UI updates, and the validation approach. Wait for confirmation on complex tasks.
3. **Implement** one step at a time.
4. **Validate** UX and behavior: tests, lint, a production build, and the page itself on desktop and mobile widths.
5. **Review** for UX clarity, validation completeness, consistency with existing UI and unnecessary complexity.
6. **Commit** with a clear message, and summarize the UI changes, validation logic and any follow-ups.

---

## ⚠️ Constraints

- Do NOT duplicate business logic unnecessarily
- Do NOT bypass services for API calls
- Do NOT skip validation
- Do NOT refactor unrelated code or add unnecessary complexity
- Keep UI consistent

---

## 🎯 Definition of Done

- Feature implemented
- UI is responsive and usable
- Validation added
- API integration works
- Tests added; tests, lint, format check and production build pass
