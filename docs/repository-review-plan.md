# PackIQ Repository Review & Execution Plan

_Date: 2026-03-21_

## Scope reviewed

This review covered the full tracked repository file list (`rg --files`), including:

- app routes and dashboard pages under `src/app`
- API handlers under `src/app/api/*/route.ts`
- shared UI/layout components under `src/components`
- auth/prisma/constants/types utilities under `src/lib` and `src/types`
- Prisma schema/migrations/config under `prisma/` and `prisma.config.ts`
- project configuration and docs (`package.json`, `tsconfig.json`, `README.md`, `AUDIT_REPORT.md`, `docs/*`)

## Current state snapshot (what appears done vs not done)

### 1) Core domain modeling and scaffolding

**Done / in place**

- Comprehensive Prisma schema exists across organizations, assets, templates, inspections, issues, CARs, actions, comments, analytics scorecards.
- Next.js App Router structure is organized by business modules.
- Shared UI system (`Button`, `Card`, `Badge`, `StatusBadge`) and dashboard layout/sidebar/header are implemented.

**Not done / incomplete**

- Database migrations are still at initial baseline only.
- No end-to-end validation that schema + generated client + runtime API all work together in deployed mode.

### 2) Authentication / authorization / tenancy

**Done / in place**

- API routes now require internal auth and permission checks (`requireInternalAuth` + `authorize`).
- Vendor CAR token auth path exists for no-login vendor portal flows.
- Most API queries include organization-bound filtering.

**Not done / incomplete**

- No integration tests proving tenant isolation and role gates for every endpoint and method.
- JWT verification is custom and minimal; there is no issuer/audience enforcement, key rotation support, or centralized auth middleware.

### 3) API quality and safety

**Done / in place**

- Route-level read/write permission checks are applied consistently.
- Creator identity is server-derived in key write paths (`creatorId` / `reporterId` from auth context).

**Not done / incomplete**

- Request payloads are not schema-validated (direct `request.json()` trust).
- Error handling is not standardized; most handlers rely on default runtime exceptions.
- Several routes still use weak `Record<string, unknown>` where clauses instead of model-specific Prisma `WhereInput` types.

### 4) Frontend product readiness

**Done / in place**

- Dashboard pages for inspections/templates/issues/CARs/actions/analytics exist with coherent UI composition.
- Vendor portal flow UI exists.

**Not done / incomplete**

- Most dashboard pages are demo/static data and not wired to real API data.
- New-form pages are UI stubs (save-draft demo behavior, not persisted through API).
- No loading/error/empty states for real data fetch paths.

### 5) Observability, tests, and release confidence

**Done / in place**

- Basic lint/build scripts exist.

**Not done / incomplete**

- No automated test suite (unit/integration/e2e) is present.
- No explicit API contract tests, authz regression tests, or tenant boundary tests.
- No centralized logging/telemetry wrappers in API layer.

## Prioritized work plan

## Phase 0 — Stabilize and de-risk API runtime (Immediate)

1. **Add request validation schemas for every API endpoint**
   - Introduce strict parse/validate for query/body payloads.
   - Return consistent 400 validation errors.
2. **Standardize API error handling**
   - Add a route helper wrapper for typed success/error envelopes.
   - Convert unexpected exceptions to safe 500 responses with correlation IDs.
3. **Replace untyped Prisma filters**
   - Remove `Record<string, unknown>` in favor of generated `Prisma.*WhereInput` types.

**Exit criteria**
- Invalid input never crashes route handlers.
- API error shape is consistent across modules.
- TypeScript catches invalid filter field usage at compile time.

## Phase 1 — Verify security boundaries (High)

1. **Add API integration tests for auth + RBAC + tenancy**
   - Per endpoint: unauthenticated, unauthorized, cross-tenant, valid tenant requests.
2. **Harden auth token validation path**
   - Enforce standard JWT claims (issuer, audience, expiration, not-before).
   - Add explicit behavior when auth secrets are missing/misconfigured.
3. **Vendor token hardening**
   - Confirm one-time/expiry behavior and add tests for expired/invalid/revoked tokens.

**Exit criteria**
- Security regressions are caught by CI tests.
- Cross-tenant reads/writes are blocked and tested.

## Phase 2 — Connect UI to real backend data (High product value)

1. **Replace static dashboard fixtures with API-driven state**
   - Start with inspections/issues/templates list pages.
2. **Wire “new” pages to API creates**
   - Implement form validation + submit + success/error UX.
3. **Add loading/error/empty states**
   - Ensure operational UX quality under real network/data conditions.

**Exit criteria**
- Core user workflows (list + create) work against real data.
- Demo-only fixture arrays are removed from core pages.

## Phase 3 — Reliability and maintainability (Medium)

1. **Add reusable API client layer for frontend**
   - Typed request/response contracts.
2. **Add basic observability hooks**
   - Structured logs for failures and key state transitions (issue/CAR/action).
3. **Refine domain constraints**
   - Add schema-level/data-level guardrails for lifecycle transitions.

**Exit criteria**
- Reduced duplication across pages/routes.
- Faster incident debugging and safer future changes.

## Recommended first sprint backlog (smallest high-impact slice)

1. Validation + error wrapper for `issues`, `inspections`, `templates` APIs.
2. Replace `Record<string, unknown>` filters in those same routes.
3. Add integration tests covering:
   - unauthenticated access
   - role forbidden access
   - tenant mismatch access
   - valid request success path
4. Wire one dashboard page (`/inspections`) to fetch real API data with loading/error/empty states.

## Risks and assumptions

- Assumes existing authentication model (header/cookie/JWT) remains for now; no identity provider migration in this plan.
- Assumes keeping current architecture (Next.js App Router + route handlers + Prisma) without major refactor.
- If production requires compliance controls (audit logging, retention, PII policies), scope should be expanded before Phase 2.
