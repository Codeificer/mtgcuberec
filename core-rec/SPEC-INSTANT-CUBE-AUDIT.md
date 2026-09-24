# Instant Cube Audit — Specification-Driven Development Document

**Document status:** Draft for product-owner review  
**Feature:** Instant Cube Audit  
**Proposed version:** 1.0  
**Last updated:** September 4, 2026  
**Primary owner:** TBD  
**Target milestone:** TBD

---

## 1. Purpose

Build a low-friction workflow that lets a visitor paste or import an MTG cube and receive an immediate, explainable audit before creating an account or creating a persistent CubeRec cube.

The audit is the product's interactive demonstration. It should turn the homepage claim of "AI-powered recommendations" into a concrete result within one session: a normalized card list, data-quality warnings, composition metrics, archetype findings, prioritized issues, and a small number of actionable recommendations.

This document is the implementation contract. Product decisions marked **TBD** must be resolved before the affected implementation slice begins.

---

## 2. Problem Statement

The current first-run path asks visitors to sign in before they can inspect the core cube-management experience. New visitors cannot verify that CubeRec understands their cube before committing to an account.

Existing code already provides several useful primitives:

- `CardCache` and `lib/api/scryfall.ts` for card resolution.
- Versioned cube-analysis strategies under `lib/strategies/cube-analysis/`.
- Versioned metric strategies under `lib/strategies/cube-metrics/`.
- Existing UI concepts in `components/cube-health-dashboard.tsx` and `components/cube-analytics.tsx`.
- Cube creation and bulk-add mutations in `server/routers/cubes.ts`.

Those primitives are currently coupled to saved cubes or client-side views. There is no guest-safe import, normalization, report persistence, or conversion funnel.

---

## 3. Goals and Success Criteria

### 3.1 Goals

1. Let an anonymous visitor start an audit from the homepage without signing in.
2. Accept a pasted card list, a supported file, or a supported public cube URL.
3. Resolve card names deterministically and surface ambiguity instead of silently choosing incorrect cards.
4. Return a useful first report quickly, with progressive enhancement if deeper analysis takes longer.
5. Explain every score and recommendation in plain language.
6. Let a signed-in user convert the audited list into a real cube without re-entering data.
7. Make completed reports shareable only when the user explicitly enables sharing.
8. Reuse the project's strategy registries so audit behavior is versioned and testable.

### 3.2 Product success metrics

- At least 70% of valid imports reach a completed report.
- Median time from submission to summary is at most 5 seconds for a 360-card pasted list when `CardCache` is warm.
- At least 95% of card lines from supported exports resolve automatically.
- At least 20% of anonymous completed audits proceed to account creation or sign-in.
- At least 60% of signed-in completed audits proceed to "Save as cube" or "Open in builder."
- Fewer than 1% of resolved lines are later corrected by the user because the wrong card was selected.

Metrics are launch hypotheses, not guaranteed business outcomes.

---

## 4. Non-Goals

The first release will not:

- Modify an existing cube automatically.
- Claim that a universal score can determine whether a cube is fun.
- Simulate complete drafts or games as part of the synchronous audit.
- Use an LLM as the source of card facts, card legality, or numerical scores.
- Scrape arbitrary URLs.
- Import private lists that require third-party credentials.
- Replace the existing detailed analytics pages for saved cubes.
- Guarantee compatibility with undocumented third-party APIs indefinitely.

---

## 5. Product Decisions

These decisions are normative unless edited before implementation.

| Decision | Specification |
|---|---|
| Authentication | Audit creation is public. Saving a cube, retaining a report beyond the guest TTL, or changing sharing settings requires authentication. |
| Guest retention | Guest reports expire 24 hours after creation. Signed-in reports expire after 90 days unless attached to a saved cube. |
| Privacy default | Reports are private and unguessable by default. Public sharing is opt-in. |
| Raw input | Raw pasted text and uploaded file bytes are not retained after normalization. Store only normalized card references, unresolved-line metadata, and an input hash. |
| Scoring | Numerical results are deterministic, versioned, and explainable. Generative text may summarize results but may not change scores or card rankings. |
| URL imports | Only allowlisted providers are supported. Provider adapters are isolated and feature-flagged. |
| Cube creation | An audit never creates or mutates a cube until the user explicitly selects "Save as cube" and confirms cube settings. |
| Partial results | Reports may complete with unresolved cards. Health results are labeled provisional when data quality is below the threshold in section 10. |

---

## 6. Personas and User Stories

### 6.1 Primary personas

- **Curious visitor:** Already has a cube elsewhere and wants to test CubeRec's value.
- **New curator:** Has a text list but does not yet use a cube platform.
- **Existing CubeRec user:** Wants a quick second opinion without altering a saved cube.

### 6.2 User stories

**AUD-US-001** — As a visitor, I can paste a card list and receive an audit without creating an account.

**AUD-US-002** — As a visitor, I can upload a supported export file and preview what will be analyzed.

**AUD-US-003** — As a visitor, I can provide a supported public cube URL and see the detected provider before import.

**AUD-US-004** — As a curator, I can correct unresolved or ambiguous lines before rerunning the report.

**AUD-US-005** — As a curator, I can understand why each metric is healthy or flagged.

**AUD-US-006** — As a curator, I can see prioritized changes without having my cube modified.

**AUD-US-007** — As a signed-in user, I can save the normalized list as a new CubeRec cube.

**AUD-US-008** — As a report owner, I can explicitly create or revoke a public share link.

**AUD-US-009** — As an anonymous visitor who signs in, I retain access to the audit I just created.

---

## 7. User Experience Specification

### 7.1 Entry points

- Add a primary or secondary homepage CTA labeled **Audit your cube**.
- Add **Audit a cube** to the desktop and mobile navigation.
- Add an optional **Audit this list** action to the signed-in cube tools menu; it copies the current card snapshot into a new audit without changing the cube.

### 7.2 Routes

| Route | Access | Purpose |
|---|---|---|
| `/audit` | Public | Source selection, import, options, and preview. |
| `/audit/[publicId]` | Possession token, owner, or public share | Processing state and completed report. |
| `/audit/[publicId]/resolve` | Possession token or owner | Resolve ambiguous/unmatched lines. |
| `/audit/[publicId]/save` | Authenticated owner | Configure and create a cube from the normalized list. |

`publicId` must be a cryptographically random, URL-safe identifier and must not expose the database ID.

### 7.3 Import screen

Present three source tabs:

1. **Paste list** — multiline input accepting common `quantity card name (SET) collector-number` variants.
2. **Upload file** — `.txt` and `.csv` in MVP; maximum 250 KB.
3. **Import URL** — Cube Cobra, Moxfield, and Archidekt adapters behind independent feature flags.

Required options:

- Target cube size: inferred from quantity total, with editable presets and custom value.
- Cube format: optional, default `CUSTOM` when not supplied by a provider.
- Power intent: optional, default `UNPOWERED` with an "I don't know" presentation that maps to a neutral benchmark profile.
- Include basics: default off when a provider identifies a maybeboard/basic-land section.

Before submission, show:

- Parsed line count.
- Total quantity.
- Detected sections.
- Duplicate-name warning count.
- Provider and source title when importing a URL.

### 7.4 Processing screen

Show durable stages rather than a generic spinner:

1. Reading list.
2. Matching cards.
3. Measuring composition.
4. Finding archetypes and risks.
5. Preparing recommendations.

The page must survive refresh and resume polling the report status.

### 7.5 Report screen

Above the fold:

- Cube/list name or "Untitled cube audit."
- `Health score`, `Import confidence`, resolved count, target size, and a **Provisional** badge when applicable.
- Three most important findings, ordered by severity and confidence.
- CTA: **Save as cube** for signed-in users or **Sign in to save** for guests.

Report sections:

1. **Import quality** — resolved, ambiguous, unmatched, duplicates, and section handling.
2. **Composition** — types, colors, mana curve, creature density, lands/fixing, removal, and interaction.
3. **Archetype support** — detected archetypes, support density, contested cards, and weak links.
4. **Priority findings** — severity, evidence, impact, and suggested next step.
5. **Recommended changes** — up to five additions/cuts or investigation prompts in MVP.
6. **Methodology** — strategy versions, benchmark profile, score weights, and limitations.

Every numerical card count must describe what it counts. For example, use "312 cards resolved" rather than displaying a configured 360-card target as if it were the current count.

### 7.6 Sharing

- Reports are not public merely because someone knows the route.
- Anonymous access uses a possession token stored in an HttpOnly, SameSite=Lax cookie scoped to the report.
- An authenticated owner can enable public sharing, producing a revocable share URL.
- Shared reports omit the original source URL when it could reveal private context.

---

## 8. Functional Requirements

### 8.1 Import and normalization

**AUD-FR-001** The system shall accept at most 1,000 input lines, 720 non-basic cards, and 5,000 total quantity.

**AUD-FR-002** The parser shall support blank lines, comments, section headings, quantities, set codes, collector numbers, and sideboard/maybeboard headings without treating headings as cards.

**AUD-FR-003** Card resolution shall prefer, in order: exact Scryfall ID, exact normalized name plus set/collector number, exact normalized oracle name, then an explicit ambiguity result.

**AUD-FR-004** Fuzzy matches shall never be silently accepted below a configurable confidence threshold. The user must confirm them.

**AUD-FR-005** Double-faced card names shall normalize both full names and front-face-only exports to one oracle card while retaining the chosen printing when supplied.

**AUD-FR-006** Singleton violations, repeated printings of the same oracle card, and repeated quantities must be reported separately.

**AUD-FR-007** URL importers shall only request HTTPS URLs on an exact hostname allowlist, reject redirects to non-allowlisted hosts, enforce a 5-second timeout, and cap response bodies at 2 MB.

**AUD-FR-008** Each provider adapter shall return a provider-neutral `ImportedCube` contract. Provider-specific response shapes must not cross into analysis code.

### 8.2 Analysis

**AUD-FR-020** Analysis shall run only against normalized `CardCache`-compatible card records.

**AUD-FR-021** The report shall include all six existing cube metric strategies: color balance, mana curve, card type distribution, interaction density, removal density, and creature density.

**AUD-FR-022** The report shall add versioned metrics for fixing density, data quality/completeness, and archetype viability.

**AUD-FR-023** Findings shall include machine-readable `code`, `severity`, `confidence`, `evidence`, and `recommendedAction` fields. UI copy must be derived from these fields, not inferred from arbitrary strings.

**AUD-FR-024** Re-running the same normalized list with the same options and strategy versions shall produce the same numerical report.

**AUD-FR-025** The report shall record every strategy key and scoring-profile version used.

**AUD-FR-026** A report with fewer than 180 resolved non-basic cards, under 95% line resolution, or an unresolved target size shall be labeled `PROVISIONAL`.

**AUD-FR-027** Recommendations shall respect the selected format, power intent, singleton setting, color identity, and optional per-card/total budget constraints.

### 8.3 Conversion and ownership

**AUD-FR-040** A user who signs in during the flow shall be able to claim the guest report using the report possession token.

**AUD-FR-041** "Save as cube" shall display a final preview of name, visibility, target size, format, and the exact number of cards to create.

**AUD-FR-042** Cube creation and card insertion shall occur in one transaction or shall cleanly roll back on failure.

**AUD-FR-043** Saving an audit twice shall be idempotent and return the first created cube.

**AUD-FR-044** The saved cube shall retain a reference to its source audit for attribution and funnel analytics; the audit must not be required for normal cube operation.

---

## 9. Domain Contracts

```ts
type AuditSourceType = 'PASTE' | 'FILE' | 'URL' | 'SAVED_CUBE';
type AuditStatus = 'PENDING' | 'RESOLVING' | 'NEEDS_INPUT' | 'ANALYZING' | 'COMPLETED' | 'FAILED';
type AuditVisibility = 'PRIVATE' | 'PUBLIC';

type ImportedLine = {
  lineNumber: number;
  original: string;
  quantity: number;
  name: string;
  setCode?: string;
  collectorNumber?: string;
  section: 'MAIN' | 'MAYBEBOARD' | 'BASICS' | 'TOKENS' | 'UNKNOWN';
};

type ResolvedAuditCard = {
  scryfallId: string;
  oracleId?: string;
  quantity: number;
  section: ImportedLine['section'];
  sourceLineNumbers: number[];
};

type AuditFinding = {
  code: string;
  category: 'DATA_QUALITY' | 'COMPOSITION' | 'CURVE' | 'COLOR' | 'FIXING' | 'INTERACTION' | 'ARCHETYPE' | 'BUDGET';
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  confidence: number;
  title: string;
  explanation: string;
  evidence: Array<{ label: string; value: string | number }>;
  recommendedAction?: string;
};
```

Contracts must live outside React components and must be covered by schema validation at process boundaries.

---

## 10. Scoring Specification

### 10.1 Separate scores

The UI shall not collapse data quality and design evaluation into one unexplained number.

- **Import confidence (0–100):** resolved quantity, exact-match ratio, ambiguity, missing metadata, and duplicate/oracle conflicts.
- **Health score (0–100):** weighted result from versioned cube metrics.

### 10.2 Initial health weights

| Metric | Weight |
|---|---:|
| Color balance | 15 |
| Mana curve | 15 |
| Card type distribution | 10 |
| Creature density | 10 |
| Interaction density | 15 |
| Removal density | 10 |
| Fixing and land support | 10 |
| Archetype viability | 15 |

Weights and thresholds belong in `lib/audit/scoring-profiles/audit-v1.ts`, not in a component. The report stores the profile key `audit-v1`.

The health score must be described as guidance relative to the selected benchmark profile, not an objective rating of fun or quality.

### 10.3 Confidence rules

- Display no health score when fewer than 60% of submitted card quantity resolves.
- Display a provisional score when resolution is 60–94.99% or when fewer than 180 non-basic cards resolve.
- Display a standard score at 95% or greater resolution and at least 180 resolved non-basic cards.
- Findings based on fewer than eight supporting cards must have confidence below `0.7` unless a strategy documents a stronger rule.

---

## 11. Persistence Model

Add a compact MVP persistence model. JSON is intentional for versioned report snapshots; normalized relational tables can be introduced later if querying individual findings becomes a product requirement.

```prisma
model CubeAudit {
  id                 String   @id @default(cuid())
  publicId           String   @unique
  userId             String?
  sourceType         String
  sourceProvider     String?
  sourceLabel        String?
  inputHash          String
  accessTokenHash    String
  status             String   @default("PENDING")
  visibility         String   @default("PRIVATE")
  options            Json
  normalizedCards    Json?
  resolutionIssues   Json?
  report             Json?
  strategyVersions   Json?
  failureCode        String?
  createdCubeId      String?  @unique
  expiresAt          DateTime?
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt
  user               User?    @relation(fields: [userId], references: [id], onDelete: SetNull)

  @@index([userId, createdAt])
  @@index([status, createdAt])
  @@index([expiresAt])
  @@index([inputHash])
}
```

Add `audits CubeAudit[]` to `User`. Whether to add a formal relation from `Cube` to `CubeAudit` is **TBD**; `createdCubeId` may remain an audit-only trace field for MVP.

Do not store the possession token in plaintext. Store only `accessTokenHash`, derived with SHA-256, and compare digests in constant time. Public sharing is controlled by `visibility`; revoking sharing changes the report back to `PRIVATE` without changing the owner's possession token.

---

## 12. Service and API Specification

Create `server/routers/audits.ts` and register it as `audits` in `server/root.ts`.

| Procedure | Access | Behavior |
|---|---|---|
| `audits.previewImport` | Public, rate limited | Parse source and return counts/provider metadata without persistence. |
| `audits.create` | Public, rate limited | Normalize input metadata, create report record, return `publicId` and one-time possession token. |
| `audits.getStatus` | Possession/owner/public | Return state, progress, safe errors, and report when complete. |
| `audits.resolveIssues` | Possession or owner | Submit explicit card choices and resume analysis. |
| `audits.claim` | Authenticated + possession | Associate a guest report with the current user. |
| `audits.setVisibility` | Authenticated owner | Enable or revoke public sharing. |
| `audits.saveAsCube` | Authenticated owner | Transactionally create cube and cards; idempotent. |
| `audits.delete` | Authenticated owner | Delete report and revoke links. |

### 12.1 Create input

```ts
z.object({
  source: z.discriminatedUnion('type', [
    z.object({ type: z.literal('PASTE'), text: z.string().min(1).max(250_000) }),
    z.object({ type: z.literal('FILE'), uploadId: z.string() }),
    z.object({ type: z.literal('URL'), url: z.string().url().max(2_048) }),
    z.object({ type: z.literal('SAVED_CUBE'), cubeId: z.string().cuid() }),
  ]),
  options: auditOptionsSchema,
})
```

Uploads should use a dedicated same-origin route that returns a short-lived `uploadId`; do not move binary file payloads through tRPC JSON.

### 12.2 Pipeline modules

```text
lib/audit/
  contracts.ts
  parse-list.ts
  resolve-cards.ts
  run-audit.ts
  scoring.ts
  recommendations.ts
  access.ts
  importers/
    index.ts
    cube-cobra.ts
    moxfield.ts
    archidekt.ts
  scoring-profiles/
    audit-v1.ts
```

`run-audit.ts` orchestrates pure or side-effect-contained modules. React components and route handlers must not implement scoring logic.

---

## 13. External Import Adapter Requirements

Each adapter must:

- Recognize only its exact supported hostnames.
- Convert the provider payload into `ImportedCube`.
- Preserve sections when the provider exposes them.
- Return stable error codes such as `PRIVATE_SOURCE`, `SOURCE_NOT_FOUND`, `PROVIDER_RATE_LIMITED`, `UNSUPPORTED_EXPORT`, and `PROVIDER_UNAVAILABLE`.
- Have fixture-based contract tests that run without network access.
- Be disableable through configuration without disabling paste/file audits.

Before implementing an adapter, verify the provider's current terms and supported export/API mechanism. Do not build against an assumed private or undocumented endpoint without a product-owner decision.

---

## 14. Security, Privacy, and Abuse Controls

- Public mutations require IP/session rate limiting. Initial target: 5 full audits per hour and 20 previews per hour, configurable.
- Use a bot challenge only after suspicious behavior or when rate limits are exceeded; do not add friction to every visitor by default.
- Never fetch user-supplied arbitrary URLs. Apply DNS/IP checks after resolution to block loopback, private, link-local, and metadata-service addresses in addition to hostname allowlisting.
- Sanitize imported cube names/descriptions before display.
- Escape all original line text; never render it as HTML.
- Do not include raw third-party error bodies in client responses or logs.
- Redact URL query strings and fragments in telemetry.
- Delete expired guest reports through a scheduled cleanup job.
- A public share link exposes the normalized card list and report; the enable-sharing UI must state this plainly.

---

## 15. Performance and Reliability

- P95 preview response: under 1 second for 720 lines.
- P95 report completion: under 12 seconds for 720 lines with warm cache.
- Card resolution must batch database queries; it must not query one line at a time.
- Use the local `CardCache` first. Live Scryfall fallback is bounded and may not exceed the configured request budget.
- Cache identical normalized audit computations by `inputHash + optionsHash + strategyVersions` for 24 hours, while keeping access records distinct.
- If enrichment fails, return a partial report with clear warnings rather than discarding successful deterministic metrics.
- Persist stage and safe failure code so a refresh never leaves an indefinite spinner.

---

## 16. Accessibility and Responsive Requirements

- Conform to WCAG 2.1 AA.
- All chart information must have a text/table equivalent.
- Do not convey score state by color alone.
- Progress stages must expose current state through `aria-live="polite"` without announcing every percentage tick.
- Ambiguity resolution must be fully keyboard operable.
- On a 390-pixel viewport, the summary, top findings, and primary CTA must appear before detailed charts.
- Respect reduced-motion preferences.

---

## 17. Observability and Product Analytics

Emit privacy-safe events:

- `audit_started` — source type/provider and signed-in state.
- `audit_previewed` — parsed count and warning categories.
- `audit_needs_resolution` — issue counts, never raw card-line text.
- `audit_completed` — duration, resolved ratio, status, and strategy versions.
- `audit_failed` — safe failure code and stage.
- `audit_signin_clicked`.
- `audit_claimed`.
- `audit_saved_as_cube`.
- `audit_share_enabled` / `audit_share_revoked`.

Add structured logs with `auditId`, stage, duration, cache hit, provider, and failure code. Never log possession tokens or full submitted lists.

---

## 18. Testing Strategy

### 18.1 Unit tests

- Parser fixtures for common plain-text and CSV formats.
- Quantity, set-code, collector-number, double-faced-card, comment, and section parsing.
- Exact, ambiguous, fuzzy, and unresolved card matching.
- Oracle-card duplicate detection.
- Every scoring profile and threshold boundary.
- Determinism snapshot: same input and strategy versions produce the same report.
- Access-token hashing and expiry.

### 18.2 Integration tests

- Public create → status → completed report.
- Needs-input → resolve → completed report.
- Guest create → sign in → claim → save as cube.
- Save idempotency and transaction rollback.
- Private/public share access and revocation.
- URL importer redirect and SSRF protections.
- Expired guest report cleanup.

### 18.3 End-to-end tests

1. Paste a valid 360-card list and view a complete report.
2. Paste a list with misspellings and resolve ambiguous cards.
3. Upload a supported CSV on mobile.
4. Attempt an unsupported/private URL and recover by pasting a list.
5. Sign in from a guest report and save it as a cube without losing state.
6. Enable sharing, open the public link in a clean context, then revoke it.

### 18.4 Required fixtures

- Balanced 360-card cube.
- Incomplete 141-card cube with target size 360.
- Peasant cube with rarity constraints.
- Multicolor cube with insufficient fixing.
- List containing multiple printings and double-faced cards.
- Empty, oversized, and malicious inputs.

---

## 19. Rollout Plan

### Slice 1 — Paste-to-report internal alpha

- Paste parser and exact resolution.
- Existing six metrics plus data-quality status.
- Authenticated-only route behind `INSTANT_AUDIT_ENABLED`.
- No persistence beyond the current user.

### Slice 2 — Public guest MVP

- Guest access/expiry model.
- Full report UI and provisional behavior.
- Sign-in claim and save-as-cube conversion.
- Homepage CTA and rate limiting.

### Slice 3 — Import expansion

- File upload.
- Allowlisted provider adapters, released independently.
- Ambiguity resolution UI.

### Slice 4 — Sharing and recommendation refinement

- Opt-in public links and revocation.
- Versioned actionable recommendations.
- Funnel experiments and benchmark calibration.

---

## 20. Definition of Done

The feature is complete when:

1. An anonymous visitor can submit a valid 360-card pasted list and see a report without authenticating.
2. Invalid, ambiguous, and partial inputs produce recoverable states rather than silent substitutions or generic failures.
3. Numerical scores are deterministic, versioned, explained, and correctly labeled provisional when required.
4. The report distinguishes configured target size from resolved card count.
5. A user can sign in, retain the report, and transactionally create a cube from it exactly once.
6. Guest reports expire and private reports cannot be accessed without ownership or possession proof.
7. All required unit, integration, and E2E tests pass.
8. P95 performance targets are met in a staging-like environment.
9. Product analytics contain no raw card lists, private URLs, or access tokens.
10. The feature can be disabled without affecting existing cube creation or analytics.

---

## 21. Product-Owner Edit Checklist

Resolve these before implementation planning is finalized:

- [ ] Confirm whether URL importers are MVP or post-MVP.
- [ ] Confirm supported file formats beyond `.txt` and `.csv`.
- [ ] Confirm guest and authenticated retention periods.
- [ ] Confirm whether public sharing belongs in the first release.
- [ ] Confirm the initial benchmark profiles and health-score weights.
- [ ] Decide whether anonymous reports may use live Scryfall fallback.
- [ ] Decide whether `Save as cube` imports maybeboard and token sections.
- [ ] Define the final homepage CTA placement and copy.
- [ ] Set launch rate limits and bot-challenge provider.
- [ ] Assign feature owner and milestone.
