# Amazon Gap Finder — Production Readiness Execution Plan

## Objective
Transform the Amazon Gap Finder prototype into a trustworthy, production-ready enterprise customer application that helps Amazon sellers make defensible go/no-go product decisions using transparent evidence provenance, realistic unit economics, durable validation workflows, and backend-enforced security.

---

## 13-Phase Execution Roadmap

### Phase 0: Repository Discovery & Plan Creation
- Audit codebase, database schemas, auth patterns, and API endpoints.
- Document baseline architecture, weaknesses, and plan steps in `docs/production-readiness-plan.md`.

### Phase 1: Data Truthfulness, Provenance & Evidence System
- Establish standardized source classifications (`demo-fixture`, `modeled-heuristic`, `user-imported`, `first-party-account-data`, `licensed-provider-data`, `manual-assumption`).
- Extend `src/types/provenance.types.ts` and `src/services/provenanceEngine.ts`.
- Build UI components: `DataModeBanner`, `EvidenceBadge`, `ConfidenceBadge`, `FreshnessBadge`.
- Sanitize and remove misleading claims ("verified", "live Amazon data") across all components.
- Add regression tests in `tests/unit/provenance.test.ts`.

### Phase 2: Information Architecture & Customer Journey
- Redesign top navigation in `Navbar.tsx` into primary workflow dropdown groups:
  1. Discover
  2. Analyze
  3. Economics
  4. Validate
  5. Monitor
  6. Workspace
  7. Settings
- Create `OpportunityWorkflowProgress.tsx` to display opportunity lifecycle stage (Discover → Evidence → Economics → Validate → Decide → Monitor).
- Create `OnboardingGuidanceBanner.tsx` for first-time user guidance and "What should I do next?" recommendations.

### Phase 3: Responsive Design & Usability
- Ensure zero clipping or overflow at desktop (1440px/1280px), tablet (768px), and mobile (375px/320px) viewports.
- Optimize tables, modals, and navigation components for accessible touch and keyboard navigation.

### Phase 4: Blue Ocean Finder & Discovery Workspace
- Embed persistent `DataModeBanner` in `BlueOceanRelevancyGapView.tsx`.
- Renamed unverified candidates from authoritative terms ("Prime Gap") to truthful candidates ("High title-gap candidate").
- Expose search volume ranges with confidence scores and source metadata.

### Phase 5: Opportunity Detail as Decision Workspace
- Upgrade `NicheDetailModal.tsx` into an Executive Decision Workspace.
- Display decision summary, active blockers, evidence ledgers, margin warnings, and decision actions (Research, Validate, Hold, Reject, Launch).
- Enforce gatekeeper blocking: "Mark Launch Ready" is disabled if validation gates fail or unit economics margin is <20%.

### Phase 6: Real Evidence SERP & Competitor Analysis
- Implement adapter architecture in `src/services/serpSnapshotEngine.ts` (`DemoFixtureSERPProvider`, `UserAuthorizedImportSERPProvider`, `LicensedApiSERPProvider`).
- Expose title coverage, brand concentration, sponsored density, and price dispersion with clear source badges.

### Phase 7: Trusted Import Workflow
- Enhance `csvImporterEngine.ts` and `CsvDataImporterModal.tsx` with downloadable sample templates, header mapping, duplicate detection, and provenance tagging (`High (Imported)`).

### Phase 8: Practical Unit Economics & Scenario Modeling
- Verify multi-scenario modeling (Conservative, Base, Optimistic) in `unitEconomicsEngine.ts`.
- Compute break-even CPC, break-even selling price, initial inventory cash requirements, and sensitivity drivers.

### Phase 9: Durable Validation Workflow & Decision Gates
- Verify 9-stage validation workflow in `validationWorkflowEngine.ts`.
- Enforce gatekeeper blockers and generate exportable markdown decision reports.

### Phase 10: Supabase Auth, RLS Hardening & Workspace Security
- Update `supabase/schema.sql` with `workspace_invitations` table and RLS policies.
- Enforce verified Supabase JWT authentication in `server.ts` for protected endpoints.

### Phase 11 & 12: Backend Monitoring & Stripe Billing
- Update `server.ts` with server-side scheduled monitoring alerts and Stripe webhook handlers.
- Enforce credits and plan entitlements server-side.

### Phase 13: Release Readiness, Testing, CI/CD & Final Verification
- Add `.github/workflows/ci.yml`.
- Add `docs/release-readiness-report.md`.
- Run Playwright responsive screenshots across viewports.
- Verify test suite (17 files, 97 tests passing), TypeScript typechecks, and production Vite/Express build.
