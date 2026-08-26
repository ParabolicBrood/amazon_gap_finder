# Amazon FBA Blue Ocean Niche & Gap Finder

An advanced, full-stack intelligence and research suite for Amazon FBA sellers, combining AI-powered gap analysis, unit economics simulation, competitor X-ray reverse auditing, and automated listing optimization.

---

## Prerequisites

- **Node.js**: v18.0.0 or higher (v20+ recommended)
- **npm**: v9.0.0 or higher

---

## Installation

Install all required production and development dependencies:

```bash
npm install
```

---

## Local Development

Start the development server (Express backend + Vite middleware on port 3000):

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## Testing & Quality Assurance

Run the comprehensive unit and integration test suite (powered by Vitest & Supertest):

```bash
# Run unit & integration tests once
npm test

# Run tests with code coverage report
npm run test:coverage
```

### Typechecking & Linting

```bash
# Verify TypeScript types
npm run typecheck
npm run lint
```

---

## Production Build & Start

To build the client-side SPA and bundle the Express server into `dist/server.cjs`:

```bash
npm run build
```

To start the production server:

```bash
npm start
```

---

## Estimation & Evidence Provenance Data Model

The application implements a rigorous domain model that explicitly tracks data provenance, uncertainty, and source classification across all metrics (search volume, revenue, price, reviews, and margins):

1. **Source Classifications**:
   - `user-imported`
   - `first-party seller/account report`
   - `licensed/provider data`
   - `live autocomplete signal`
   - `modeled heuristic`
   - `manual user assumption`

2. **Per-Metric Provenance**:
   - Source name and classification
   - Observed date range & retrieved timestamp
   - Marketplace & category/department
   - Model version & freshness/expiry date
   - Clear distinction between observed values (`isObserved: true`) and inferred/modeled values (`isObserved: false`).

3. **Estimate Uncertainty**:
   - Low, likely, and high estimates
   - Confidence score (0–100) and confidence tier (`High`, `Medium`, `Low`)
   - Human-readable derivation explanation

4. **Backward Compatibility**:
   - Seamless migration and defaulting for legacy saved local data and seed records without data loss.

---

## Truth-in-Data & Provenance Methodology

The application enforces strict truth-in-data labeling across all UI strings, API responses, fixtures, and services:
1. **Demo Fixtures**: Visibly and persistently labeled **“Demo fixture — not marketplace data”**.
2. **Modeled Outputs**: Labeled **“Modeled estimate”**.
3. **Imported Data**: Identifies the exact source and import timestamp.
4. **Provider Names**: No provider name is displayed unless an actual approved provider request returned the data.
5. **Monitoring Events**: No monitoring event is called real-time or verified if it comes from a simulator.
6. **Prime Gap Criteria**: No opportunity can be labeled Prime Gap based only on demo or low-confidence data (requires observed verification and confidence >= 80%).

---

Copy `.env.example` to `.env` and configure your keys:

- `GEMINI_API_KEY`: Required for server-side Gemini AI features (gap generation, listing optimization).
- `APP_URL`: Base application URL for self-referential links and OAuth callbacks.
- `RESIDENTIAL_PROXY_URL`, `RESIDENTIAL_PROXY_USER`, `RESIDENTIAL_PROXY_PASS`, `PROXY_PROVIDER`: Optional proxy configuration for automated scraping / data enrichment.
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`: Supabase project URL and anonymous key for authenticated durable persistence and database synchronization.

---

## Authenticated Durable Persistence & Supabase Migration

The application features a secure migration architecture from browser-only `localStorage` to authenticated durable cloud persistence via Supabase:

1. **Database Schema & RLS (`/supabase/schema.sql`)**:
   - Tables: `profiles`, `scan_credits`, `saved_opportunities`, `niche_notes`, `estimate_evidence`, and `user_settings`.
   - Foreign keys with cascade deletion, `created_at` & `updated_at` timestamps, and indexed access patterns.
   - Row-Level Security (RLS) policies ensuring complete data isolation and preventing cross-user access (`auth.uid() = user_id`).

2. **Repository & Service Layer (`src/services/durableStorageRepository.ts`)**:
   - Typed service layer managing saved opportunities, notes, provenance evidence, and settings.
   - Graceful offline fallback / local cache layer when unauthenticated or unconfigured.
   - Safe one-time `localStorage` migration path that migrates browser data upon authentication without duplication.

