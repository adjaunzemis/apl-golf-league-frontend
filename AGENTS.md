# AGENTS.md (Frontend)

## Purpose

Defines architecture, UI patterns, and expectations for the Angular frontend.

---

## 🏗️ Architecture

- Framework: Angular (standalone components, zoneless change detection)
- UI: PrimeNG
- Styling: TailwindCSS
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
- Expose state as signals: a private writable signal with a public `asReadonly()`, plus a `loading` signal; use `finalize` and a handled error so a failure ends loading
  - Older services still use a Subject and `getXUpdateListener()`; move them to signals when you touch them (#261)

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
  - business rules (mirroring backend)
- Keep shared rules in one place and reuse them, e.g. team sign-up rules in `src/app/teams/team-validation.ts` and handicap math in `src/app/shared/handicap.ts`

---

## 🎨 UI/UX

- Use PrimeNG components where possible
- Use Tailwind for layout and spacing
- Ensure responsive design
- Mobile-first for score entry
- Keep the UI clean and consistent with existing pages
- PrimeNG 22 `p-message` has no `text` input; project the content (`<p-message severity="error">msg</p-message>`)

---

## ⚠️ Validation Rules

- Mirror backend validation rules; when a backend rule changes, update the frontend copy to match
- Provide clear, user-friendly error messages
- Prevent invalid submissions

---

## 🔄 Error Handling

- Handle API errors gracefully
- Display meaningful messages to users
- Never retry writes (scores, payments) automatically; a retry could post them twice

---

## 🧪 Testing

- Vitest in jsdom: `npm test -- --no-watch` (add `--coverage` for a report in `coverage/apl-golf-league/`)
- Add tests for new services, validation rules, guards and components with logic
- Use the shared helpers in `src/app/testing/`:
  - `service-testing.ts`: `setupServiceTest`, `expectLoadEmits`
  - `component-testing.ts`: `mockNotificationService`, `apiError`, `stubResizeObserver` (needed for PrimeNG Tabs in jsdom)
  - `paypal-testing.ts`: fake global `paypal` that captures button callbacks
- `fakeAsync` isn't supported; use `vi.useFakeTimers()`
- Set signal inputs with `fixture.componentRef.setInput`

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
