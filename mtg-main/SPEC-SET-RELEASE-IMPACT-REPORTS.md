# Set-Release Impact Reports — Specification-Driven Development Document

**Document status:** Draft for product-owner review  
**Feature:** Set-Release Impact Reports  
**Proposed version:** 1.0  
**Last updated:** September 4, 2026  
**Primary owner:** TBD  
**Target milestone:** TBD

---

## 1. Purpose

Automatically evaluate newly available Magic cards against each eligible CubeRec cube, produce a concise report of relevant additions and possible cuts, notify the cube owner, and let the owner turn selected recommendations into a draft cube update.

This feature should answer: **"What from this set matters to my cube, why, and what would I change?"** It should reduce set-review work without silently altering a cube or presenting weak keyword matches as authoritative advice.

---

## 2. Current-State Assessment

The codebase already contains a versioned set-update strategy:

- `lib/strategies/set-update/index.ts`
- `lib/strategies/set-update/lib.ts`
- `lib/strategies/set-update/update-v1.ts`

`update-v1` accepts current cube cards plus new-set cards, ranks new cards by keyword resonance, and suggests a cut. It is not currently connected to a router, persistence model, scheduled job, notification, or product UI.

Related reusable infrastructure:

- `CardCache` includes set code/name, rules text, colors, prices, and card images.
- `CubeUpdate` and `CubeChange` can represent draft or published change batches.
- `Notification` and `createNotification` provide in-app delivery.
- Strategy registries and admin A/B-test infrastructure provide a pattern for versioning algorithms.
- Cube constraints include format, power level, budget, size, status, and visibility.

Known data gap: set codes in `CardCache` are currently ordered as a proxy for release recency. Reliable automation requires explicit set metadata and release dates.

---

## 3. Goals and Success Criteria

### 3.1 Goals

1. Detect when a new, report-eligible set has been fully ingested into `CardCache`.
2. Generate one idempotent report per eligible cube, set, strategy version, and cube snapshot.
3. Rank only recommendations that respect cube constraints and clearly explain their evidence.
4. Notify owners when a report is ready without flooding them for every set or regeneration.
5. Let owners shortlist, dismiss, or convert recommendations into a draft `CubeUpdate`.
6. Never modify cube cards without a separate, explicit apply action.
7. Support strategy calibration and version changes without losing historical reports.

### 3.2 Product success metrics

- At least 40% of delivered reports are opened within 14 days.
- At least 25% of opened reports have one or more recommendations shortlisted.
- At least 10% of opened reports produce a draft cube update.
- Fewer than 5% of users disable reports because of irrelevant recommendations or excessive volume.
- At least 80% of shown recommendations receive a relevance rating of neutral or better during beta.
- No duplicate notification is sent for the same completed report revision.

---

## 4. Non-Goals

The first release will not:

- Automatically apply additions or cuts.
- Review unreleased leaks, rumors, or unofficial card data.
- Guarantee pricing or purchase availability.
- Predict exact future win-rate changes without sufficient draft data.
- Evaluate cosmetic reprints as new gameplay recommendations by default.
- Replace human set reviews or claim objective card power.
- Generate a report for retired cubes or cubes below the minimum completeness threshold.
- Send SMS notifications.

---

## 5. Product Decisions

| Decision | Specification |
|---|---|
| Default enrollment | Reports default on for cube owners, with in-app delivery only. Email is opt-in. **TBD: confirm default-on policy before launch.** |
| Eligible cubes | `WORK_IN_PROGRESS`, `TESTING`, and `STABLE` cubes with at least 180 cards; exclude archived and `RETIRED` cubes. |
| Set timing | Generate after a set is marked fully ingested and its release date is within the configured review window. Do not trigger from first-card appearance. |
| Reprints | Compare by `oracleId`; a new printing of an existing oracle card is not a gameplay addition. Surface noteworthy reprints separately only if enabled later. |
| Mutations | Reviewing and shortlisting do not mutate the cube. Selected recommendations create a `CubeUpdate` with status `draft`. |
| Ranking | Deterministic strategy output controls rank. Optional generative copy may rewrite explanations but may not alter rank, score, or constraints. |
| Regeneration | A changed cube or updated set may create a new report revision. Historical decisions remain attached to their original revision. |
| Failure handling | A failed cube report does not block other cubes. Jobs are retryable and idempotent. |

---

## 6. Personas and User Stories

### 6.1 Primary personas

- **Active curator:** Wants a quick, defensible shortlist for every major set.
- **Budget curator:** Needs relevant cards within a price constraint.
- **Theme specialist:** Values synergy and archetype evidence more than generic card power.
- **Occasional curator:** Wants only high-confidence alerts and minimal notification noise.

### 6.2 User stories

**SIR-US-001** — As a cube owner, I receive a notification when a new-set report is ready for my cube.

**SIR-US-002** — As a cube owner, I can see why a new card fits and what current role/card it might replace.

**SIR-US-003** — As a budget curator, I can exclude candidates above my configured price limit.

**SIR-US-004** — As a curator, I can shortlist, dismiss, or rate each recommendation without changing my cube.

**SIR-US-005** — As a curator, I can turn selected recommendations into a draft change set for later review.

**SIR-US-006** — As a curator, I can disable reports globally or per cube and control notification channels.

**SIR-US-007** — As a curator, I can regenerate a report after materially changing my cube.

**SIR-US-008** — As an administrator, I can inspect generation failures and strategy-version performance without seeing private cube contents outside authorized operational access.

---

## 7. User Experience Specification

### 7.1 Entry points

- Notification bell: **New set report ready: [SET] for [Cube]**.
- Cube detail tools: **Set impact** with an unread report badge.
- Cube analytics/recommendations area: latest report summary card.
- Settings: global and per-cube set-report preferences.

### 7.2 Routes

| Route | Access | Purpose |
|---|---|---|
| `/cubes/[id]/set-impact` | Owner or collaborator with view access | Report index grouped by set. |
| `/cubes/[id]/set-impact/[reportId]` | Owner or collaborator with view access | Review one report revision. |
| `/settings/notifications` | Authenticated | Global channel and frequency preferences. |

Cube visibility does not make impact reports public. Reports are private operational recommendations.

### 7.3 Report index

Show:

- Set name, code, release date, and cover/set symbol if available.
- Report state: queued, processing, ready, no relevant cards, failed, stale.
- Number of recommendations above the configured threshold.
- Generated date and cube snapshot date.
- Unread and decision counts.

Default sort is newest set release first. "No relevant cards" is a successful, explicit result.

### 7.4 Report detail

Header:

- Set identity and release date.
- Cube name and snapshot timestamp.
- Strategy version and report revision.
- Summary: evaluated count, eligible count, excluded count, and recommendation count.
- Stale warning when the current cube fingerprint differs from the report fingerprint.

Each recommendation card includes:

- New card image, name, mana value, color identity, type, rarity, and current cached price.
- Fit score and confidence displayed as separate values.
- Suggested cut, or "No responsible cut identified."
- Evidence chips: shared archetypes, role match, curve slot, color fit, interaction class, budget fit, and novelty.
- Plain-language reason and caveats.
- Actions: **Shortlist**, **Dismiss**, **Not relevant**, and **Compare**.

Bulk actions:

- Select shortlisted recommendations.
- Resolve conflicts where multiple additions suggest the same cut.
- Create a draft update.

### 7.5 Draft update handoff

Before creating a `CubeUpdate`, show an exact change preview:

- Adds, cuts, and unresolved cuts.
- Cube size before and projected size after.
- Estimated price impact where cached data exists.
- Conflicting selections.
- Title default: `[SET] update`.
- Description contains report attribution and strategy version.

Confirmation creates a `CubeUpdate(status = "draft")` and `CubeChange` rows. It does not add or remove `CubeCard` rows. Existing change-management UI owns the later publish/apply workflow.

### 7.6 Preferences

Global preferences:

- Enable set-release impact reports.
- In-app notification on/off.
- Email digest on/off and frequency: immediate, weekly, off.
- Minimum fit score/confidence.
- Include supplemental/Commander sets.
- Include digital-only sets.

Per-cube overrides:

- Inherit global settings or custom.
- Enable/disable.
- Maximum results, default 10.
- Per-card budget maximum.
- Set types to include.
- Optional "only high-confidence reports" mode.

---

## 8. Functional Requirements

### 8.1 Set ingestion and eligibility

**SIR-FR-001** The system shall maintain explicit set metadata including code, name, release date, set type, digital flag, card count, ingestion status, and ingestion completion time.

**SIR-FR-002** A set becomes report-eligible only after ingestion status is `COMPLETE` and the ingested non-token card count meets the expected-card validation threshold.

**SIR-FR-003** Administrators shall be able to mark a set ineligible, suppress generation, or request regeneration.

**SIR-FR-004** Default eligible set types are expansion, core, masters/draft-innovation, and other booster-draftable products. Supplemental, Commander, promo, token, memorabilia, and digital-only inclusion is preference/configuration driven.

**SIR-FR-005** Set eligibility rules shall be configuration, not scattered conditionals in job code.

### 8.2 Cube eligibility and snapshotting

**SIR-FR-020** Reports shall not be generated for archived or retired cubes.

**SIR-FR-021** Cubes with fewer than 180 cards shall be skipped with reason `CUBE_INCOMPLETE` unless the owner manually requests a preview report.

**SIR-FR-022** Generation shall snapshot the cube's relevant constraints and a deterministic card fingerprint before analysis.

**SIR-FR-023** The fingerprint shall be based on sorted oracle IDs plus relevant configuration such as format, power level, singleton, budget, and strategy options; printing-only changes must not invalidate gameplay reports.

**SIR-FR-024** A report shall be marked stale when the current fingerprint differs from the stored fingerprint.

### 8.3 Candidate filtering and ranking

**SIR-FR-040** Candidate cards shall come from the local `CardCache` for the exact set code and must not be fetched individually during report generation.

**SIR-FR-041** Tokens, art cards, basic lands, non-playable objects, and cards already present by `oracleId` shall be excluded from gameplay recommendations.

**SIR-FR-042** Format legality, rarity restrictions for Pauper/Peasant, color fit, singleton rules, digital preference, and budget preferences shall be applied before ranking.

**SIR-FR-043** Every excluded candidate shall increment a machine-readable exclusion counter so the report can explain its evaluated/eligible totals.

**SIR-FR-044** A recommendation shall contain fit score, confidence, reason codes, evidence, caveats, and an optional suggested cut.

**SIR-FR-045** A suggested cut shall match at least one meaningful role dimension and shall not be selected only because it has similar mana value.

**SIR-FR-046** The system shall avoid suggesting the same cut for multiple selected additions without flagging a conflict.

**SIR-FR-047** Recommendations below the user's minimum threshold shall not appear in notifications or result counts.

**SIR-FR-048** A report with zero qualifying recommendations shall complete as `NO_RELEVANT_CARDS`, not fail.

### 8.4 Decisions and change handoff

**SIR-FR-060** Owners shall be able to set each recommendation decision to `NEW`, `SHORTLISTED`, `DISMISSED`, or `NOT_RELEVANT`.

**SIR-FR-061** Decision mutations shall be idempotent and scoped to authorized cube users.

**SIR-FR-062** The system shall capture an optional relevance rating/reason for strategy evaluation without requiring it for normal use.

**SIR-FR-063** Creating a draft update shall require explicit selection and confirmation.

**SIR-FR-064** A recommendation already converted into a draft update shall link to that update and prevent accidental duplicate conversion.

### 8.5 Notifications and preferences

**SIR-FR-080** Add `set_impact_ready` to `NotificationType` and link it to the report detail route.

**SIR-FR-081** Send at most one in-app notification per completed report revision.

**SIR-FR-082** Do not notify for failed, skipped, stale-before-delivery, or zero-result reports unless the user explicitly enables no-result summaries.

**SIR-FR-083** Preference changes shall take effect before the next queued report begins; an administrator may cancel queued work.

**SIR-FR-084** Email delivery failures shall not mark an otherwise completed report as failed.

---

## 9. Recommendation Contract

Extend the set-update domain contract rather than returning free-form strings only.

```ts
type SetImpactReasonCode =
  | 'ARCHETYPE_MATCH'
  | 'ROLE_MATCH'
  | 'CURVE_FIT'
  | 'COLOR_FIT'
  | 'INTERACTION_UPGRADE'
  | 'REMOVAL_UPGRADE'
  | 'FIXING_UPGRADE'
  | 'BUDGET_FIT'
  | 'DRAFT_DATA_SUPPORT'
  | 'LOW_EVIDENCE';

type SetImpactRecommendation = {
  addScryfallId: string;
  addOracleId: string;
  suggestedCutScryfallId?: string;
  suggestedCutOracleId?: string;
  fitScore: number;       // 0-100 ranking value
  confidence: number;     // 0-1 evidence confidence
  reasonCodes: SetImpactReasonCode[];
  evidence: Array<{
    code: string;
    label: string;
    value: string | number;
    contribution?: number;
  }>;
  caveats: string[];
  explanation: string;
};
```

The server must validate strategy output before persistence. Invalid output fails only the affected report with failure code `INVALID_STRATEGY_OUTPUT`.

---

## 10. Strategy Specification

### 10.1 `update-v1` disposition

Keep `update-v1` for regression comparison and admin tests. Do not use it as the default production notifier until it meets oracle-ID, legality, and evidence requirements.

### 10.2 New default strategy

Implement `update-v2` using versioned, inspectable scoring components:

| Component | Suggested weight | Description |
|---|---:|---|
| Archetype synergy | 25 | Support for detected or explicitly tagged cube archetypes. |
| Role/interaction fit | 20 | Fills a measured role gap or improves a weak role slot. |
| Color and fixing fit | 15 | Matches supported color pairs and available fixing. |
| Curve fit | 10 | Fits or improves the relevant mana-value distribution. |
| Power intent | 10 | Aligns with powered, unpowered, budget, or casual intent. |
| Draft/performance evidence | 10 | Uses CubeRec draft/community evidence when sample thresholds are met. |
| Budget fit | 10 | Meets configured price limits; unknown prices reduce confidence. |

Weights are initial defaults and must be stored in strategy metadata/configuration.

### 10.3 Cut selection

Suggested cuts must:

1. Be eligible for removal and not owner-locked when a future lock feature exists.
2. Match role, color, card type, or archetype slot with documented evidence.
3. Avoid key cards (`isKeyCard`) unless no alternative exists; if shown, add a prominent caveat.
4. Prefer cards with negative or weak draft-performance evidence only when sample-size thresholds are met.
5. Return `null` when no responsible cut can be identified.

### 10.4 Confidence

Confidence reflects evidence quality, not card power. Reduce confidence for:

- Missing oracle text or price.
- Weakly detected archetypes.
- Insufficient cube size.
- Sparse draft-performance data.
- Custom formats without known legality rules.
- Suggested cuts based on only curve/type similarity.

---

## 11. Persistence Model

### 11.1 Set metadata

```prisma
model CardSet {
  code                 String   @id
  name                 String
  setType              String
  releasedAt           DateTime
  digital              Boolean  @default(false)
  expectedCardCount    Int?
  ingestedCardCount    Int      @default(0)
  ingestionStatus      String   @default("PENDING")
  ingestionCompletedAt DateTime?
  reportEligible       Boolean  @default(true)
  suppressedAt         DateTime?
  createdAt            DateTime @default(now())
  updatedAt            DateTime @updatedAt

  reports              CubeSetImpactReport[]

  @@index([releasedAt])
  @@index([ingestionStatus, reportEligible])
}
```

Set metadata ingestion is a prerequisite. The implementation may populate it from the same trusted bulk-data pipeline used for `CardCache`; it must not infer release order from lexicographic set code.

### 11.2 Preferences

```prisma
model SetImpactPreference {
  id                  String   @id @default(cuid())
  userId              String
  cubeId              String?  // null = global preference
  enabled             Boolean  @default(true)
  inAppEnabled        Boolean  @default(true)
  emailFrequency      String   @default("OFF")
  minFitScore         Float    @default(65)
  minConfidence       Float    @default(0.60)
  maxResults          Int      @default(10)
  maxCardPrice        Decimal? @db.Decimal(10, 2)
  includeSupplemental Boolean  @default(false)
  includeDigital      Boolean  @default(false)
  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt
  user                User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  cube                Cube?    @relation(fields: [cubeId], references: [id], onDelete: Cascade)

  @@unique([userId, cubeId])
  @@index([cubeId])
}
```

Prisma nullable compound-unique semantics must be verified for the global row. If `@@unique([userId, cubeId])` permits multiple `NULL` rows in PostgreSQL, use a separate `UserSetImpactPreference` model or an explicit sentinel/partial unique migration.

### 11.3 Reports and recommendations

```prisma
model CubeSetImpactReport {
  id                    String   @id @default(cuid())
  cubeId                String
  setCode               String
  revision              Int      @default(1)
  status                String   @default("QUEUED")
  strategyKey           String
  cubeFingerprint       String
  setFingerprint        String
  optionsSnapshot       Json
  summary               Json?
  exclusionCounts       Json?
  evaluatedCount        Int      @default(0)
  eligibleCount         Int      @default(0)
  qualifyingCount       Int      @default(0)
  failureCode           String?
  failureDetail         String?
  generatedAt           DateTime?
  notificationSentAt    DateTime?
  openedAt              DateTime?
  staleAt               DateTime?
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt
  cube                   Cube     @relation(fields: [cubeId], references: [id], onDelete: Cascade)
  cardSet                CardSet  @relation(fields: [setCode], references: [code], onDelete: Restrict)
  recommendations       CubeSetImpactRecommendation[]

  @@unique([cubeId, setCode, strategyKey, revision])
  @@index([status, createdAt])
  @@index([cubeId, generatedAt])
  @@index([setCode, status])
}

model CubeSetImpactRecommendation {
  id                     String   @id @default(cuid())
  reportId               String
  rank                   Int
  addScryfallId           String
  addOracleId             String
  suggestedCutScryfallId  String?
  suggestedCutOracleId    String?
  fitScore                Float
  confidence              Float
  reasonCodes             String[]
  evidence                Json
  caveats                 Json
  explanation             String
  decision                String   @default("NEW")
  relevanceRating         Int?
  relevanceReason         String?
  cubeUpdateId            String?
  createdAt               DateTime @default(now())
  updatedAt               DateTime @updatedAt
  report                  CubeSetImpactReport @relation(fields: [reportId], references: [id], onDelete: Cascade)

  @@unique([reportId, addOracleId])
  @@index([reportId, rank])
  @@index([decision])
}
```

Add report relations to `Cube`. A formal relation from recommendation to `CubeUpdate` is preferred if it does not create ambiguous Prisma relations; otherwise retain `cubeUpdateId` as an indexed trace field in MVP.

---

## 12. Job Architecture

### 12.1 Required jobs

1. **Set finalizer** — updates `CardSet` ingestion counts/status after the card import completes.
2. **Report scheduler** — creates idempotent queued report rows for eligible cube/set pairs.
3. **Report worker** — claims queued rows, snapshots inputs, runs the strategy, and persists results transactionally.
4. **Notification dispatcher** — sends one in-app notification for each eligible completed report.
5. **Staleness evaluator** — marks reports stale when a cube materially changes.

### 12.2 Initial deployment approach

Use signed scheduled HTTP routes if no queue service is available:

```text
app/api/cron/set-impact/schedule/route.ts
app/api/cron/set-impact/process/route.ts
app/api/cron/set-impact/notify/route.ts
```

- Authenticate with `CRON_SECRET` using constant-time comparison.
- Process bounded batches and return before the hosting timeout.
- Claim work with an atomic status transition and lease timestamp.
- Retry transient failures with capped exponential backoff.
- Move permanent failures to `FAILED` after the configured attempt limit.
- Do not hold a database transaction while running strategy computation.

If a durable queue is later adopted, the service contracts and report state machine remain unchanged.

### 12.3 Report state machine

```text
QUEUED -> RUNNING -> READY
                  -> NO_RELEVANT_CARDS
                  -> FAILED

READY | NO_RELEVANT_CARDS -> STALE
FAILED -> QUEUED (manual or retry policy)
```

Persist `attemptCount`, `leaseExpiresAt`, and `nextAttemptAt` even if they are omitted from the abbreviated Prisma example above.

---

## 13. API Specification

Create `server/routers/setImpact.ts` and register it as `setImpact` in `server/root.ts`.

| Procedure | Access | Behavior |
|---|---|---|
| `setImpact.listForCube` | Authorized cube viewer | Paginated report index. |
| `setImpact.getReport` | Authorized cube viewer | Report, recommendations, decisions, and stale status. |
| `setImpact.updateDecision` | Owner/editor | Set decision and optional relevance feedback. |
| `setImpact.bulkUpdateDecisions` | Owner/editor | Shortlist/dismiss a validated set of recommendations. |
| `setImpact.createDraftUpdate` | Owner/editor | Create idempotent draft `CubeUpdate` from selections. |
| `setImpact.regenerate` | Owner/editor, rate limited | Queue a revision using the current cube fingerprint. |
| `setImpact.getPreferences` | Authenticated | Resolve global plus per-cube preferences. |
| `setImpact.updatePreferences` | Owner | Update global or per-cube preferences. |
| `setImpact.markOpened` | Authorized viewer | Record first open and mark matching notification read. |
| `setImpact.adminListFailures` | Admin | Operational failure list with safe diagnostics. |
| `setImpact.adminRetry` | Admin | Requeue selected failed reports. |

All cube-scoped procedures must resolve slug/CUID consistently and reuse a shared authorization helper. Do not rely on middleware alone for data authorization.

---

## 14. Notification Specification

Extend `lib/notifications.ts`:

```ts
type NotificationType =
  | /* existing values */
  | 'set_impact_ready';
```

Notification example:

- **Title:** `FIN set report ready`
- **Body:** `7 cards may fit “My Legacy Cube”. Review the suggested additions and cuts.`
- **Link:** `/cubes/{cubeSlugOrId}/set-impact/{reportId}`

Rules:

- Never include private cube card names in email subject lines.
- Aggregate multiple cube reports into a digest when email frequency is weekly.
- Notification creation is retried independently from report generation.
- `notificationSentAt` is the idempotency source of truth; write notification and timestamp in one transaction where practical.

---

## 15. Security and Privacy

- Reports inherit the cube's owner/collaborator authorization but are never anonymously readable.
- Scheduled routes require a secret and must reject query-string secrets.
- Strategy inputs contain only the cube/card fields required for analysis.
- Private cube names may appear in in-app notifications for the authenticated owner, but external email privacy copy must be reviewed.
- Validate every strategy output and cap persisted explanation/evidence sizes.
- Do not render oracle text or explanations as untrusted HTML.
- Admin diagnostics should default to IDs, status, safe failure code, and stack-trace fingerprint; accessing private cube contents requires a separate authorized support path.
- Apply generation quotas per owner to prevent a user with many cloned cubes from exhausting workers.

---

## 16. Performance and Reliability

- Target P95 strategy runtime under 2 seconds for a 720-card cube and 400-card set on an application worker.
- Batch-load cube cards, set cards, and relevant performance aggregates.
- A scheduler pass must create jobs with `createMany`/upsert semantics, not one transaction per cube when avoidable.
- Cache provider-independent set pools by `setFingerprint`.
- Cap automatic reports per owner per set at **TBD**; recommended initial cap is 25.
- Worker failure for one report must not abort the batch.
- Regeneration is rate limited to one request per cube/set every 15 minutes.
- All job handlers are idempotent under duplicate delivery.

---

## 17. Accessibility and Responsive Requirements

- Conform to WCAG 2.1 AA.
- Recommendation score and decision state must not rely on color alone.
- Addition/cut pairs require descriptive accessible labels such as `Compare Card A with suggested cut Card B`.
- Decision controls must be keyboard operable and expose pressed/selected state.
- Conflict resolution must use a dialog with focus management and a textual conflict explanation.
- On mobile, show card name, score, reason summary, and primary action before images/evidence details.
- Tables require responsive alternatives rather than horizontal overflow as the only mobile experience.

---

## 18. Observability and Product Analytics

### 18.1 Operational metrics

- Sets finalized and validation failures.
- Reports queued, running, ready, no-result, stale, failed, and retried.
- Queue latency and strategy runtime by strategy key.
- Recommendation count and exclusion reason distribution.
- Notification success/failure and time-to-delivery.
- Stale-before-open rate.

### 18.2 Product events

- `set_impact_report_opened`.
- `set_impact_recommendation_shortlisted`.
- `set_impact_recommendation_dismissed`.
- `set_impact_relevance_rated`.
- `set_impact_draft_update_created`.
- `set_impact_preferences_changed`.
- `set_impact_regeneration_requested`.

Include set code, cube format/power level, strategy key, rank, score band, confidence band, and report age. Do not send private card lists or cube descriptions to analytics.

---

## 19. Testing Strategy

### 19.1 Unit tests

- Set eligibility by status, type, release date, and ingestion completeness.
- Cube eligibility by lifecycle, archive state, size, and preferences.
- Oracle-ID reprint exclusion.
- Format, rarity, digital, singleton, color, and budget filters.
- `update-v2` scoring contributions and stable rank ordering.
- Cut selection, key-card protection, and no-cut behavior.
- Cube/set fingerprint stability.
- Report state-machine transitions and retry calculations.
- Preference inheritance.
- Notification idempotency.

### 19.2 Integration tests

- Complete set ingestion queues each eligible cube exactly once.
- Worker persists a valid report and recommendations transactionally.
- One failed report does not stop the batch.
- Re-importing identical set data does not create a revision.
- Material set/cube changes create or stale the appropriate revision.
- Authorization for private, public, owner, collaborator, and unrelated users.
- Shortlist selections create one draft `CubeUpdate` with correct `CubeChange` rows.
- Duplicate create-draft requests return the existing update.
- Preference changes suppress future queue creation and notifications.

### 19.3 End-to-end tests

1. Ingest a fixture set, run jobs, open notification, and review recommendations.
2. Shortlist two non-conflicting swaps and create a draft update.
3. Resolve two recommendations that suggest the same cut.
4. Disable reports for one cube and confirm no report or notification is created.
5. Change the cube after generation and observe the stale warning/regeneration flow.
6. Complete a report with no relevant cards and confirm no false failure state.
7. Review a report on a 390-pixel viewport using keyboard-only controls.

### 19.4 Required fixtures

- A known 360-card Legacy cube with archetype tags.
- A Peasant cube to exercise rarity constraints.
- A budget cube with known and unknown prices.
- A set containing reprints, double-faced cards, tokens, digital cards, basic lands, and genuinely new oracle IDs.
- Multiple cube snapshots that differ only by printing and materially by gameplay cards.

---

## 20. Rollout Plan

### Slice 1 — Manual internal report

- Add `CardSet` metadata.
- Connect a manual admin action to `update-v1` for fixture validation.
- Persist report snapshots; no user notifications.

### Slice 2 — `update-v2` and owner beta

- Implement constraints, oracle-ID comparison, structured evidence, and confidence.
- Add private report index/detail UI.
- Enable manual generation for selected beta users.

### Slice 3 — Automated generation

- Scheduler, worker leases, retries, staleness, and quotas.
- In-app notifications and per-cube preferences.
- Enable for a controlled set/cube cohort.

### Slice 4 — Draft-update handoff and feedback

- Shortlist/dismiss/relevance decisions.
- Conflict resolution.
- Draft `CubeUpdate` creation.
- Strategy-quality dashboard and calibration.

### Slice 5 — Optional email digest

- Global notification settings.
- Weekly digest aggregation.
- Deliverability monitoring and unsubscribe semantics.

---

## 21. Definition of Done

The feature is complete when:

1. A fully ingested eligible set queues exactly one report per eligible cube snapshot and strategy version.
2. Reports exclude existing oracle cards/reprints and apply format, rarity, digital, and budget constraints.
3. Every displayed recommendation has a validated score, confidence, structured evidence, caveats, and a responsible cut or explicit no-cut result.
4. Report generation is idempotent, retryable, bounded, and observable.
5. Owners receive at most one notification per ready report revision and can disable future reports.
6. Owners can shortlist recommendations and create a draft `CubeUpdate` without modifying cube cards.
7. Stale reports are detected and visibly labeled.
8. No-result reports complete successfully.
9. Authorization is enforced in every cube-scoped API procedure.
10. Unit, integration, and E2E suites pass, including mobile and accessibility checks.

---

## 22. Product-Owner Edit Checklist

- [ ] Confirm whether automatic enrollment is opt-in or opt-out.
- [ ] Define eligible set types and the release/generation window.
- [ ] Confirm whether supplemental and Commander sets are included by default.
- [ ] Approve the initial `update-v2` component weights and thresholds.
- [ ] Decide whether manual preview reports may run for cubes under 180 cards.
- [ ] Confirm the default maximum recommendations and per-owner cube quota.
- [ ] Decide whether email digest is launch scope or post-launch.
- [ ] Define collaborator permissions for decisions and draft-update creation.
- [ ] Decide whether reprint/value alerts belong in this feature or a separate report.
- [ ] Assign feature owner and milestone.
