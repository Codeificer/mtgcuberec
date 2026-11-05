# Deep Competitive Page Audit — Card Kingdom vs TCGplayer

**Objective:** A repository-comparison and build-ready checklist, not just a sitemap. **Evidence warning:** Competitor-tagged features below are based on public navigation and official help; proposed URLs, database models and endpoints are **illustrative implementation specifications**, not claims about competitor internal routes or infrastructure. Authentication-only screens and exact current site flows require browser verification. Do not claim full competitor parity from this document alone.

**Document status:** Complete as a competitive inventory and implementation
specification as of October 23, 2026. Product implementation remains incremental:
only rows supported by repository evidence in the snapshot below have an audited
TCGRec status. Every other row remains `Unverified` until it receives the same
route, data, permission, failure-path, and test review; document completeness does
not imply competitor parity.

## How to apply

1. Crawl your development site's public routes and inspect router definitions for authenticated/admin routes.
2. Match by **user job + template + data + actions**, not just page title.
3. For every item below capture `route`, `component`, `API`, `DB`, `auth`, `test`, `screenshot`, `status`, `blockers`.
4. Mark **complete** only after a real happy-path and at least one failure-path test pass. If no evidence exists, mark **unverified**, not complete.
5. Separate **observed competitor capability** from **recommended implementation** and **optional business model**.

### Status rubric

| Status | Required evidence |
|---|---|
| Missing | No matching user journey or page found. |
| Shell only | Route renders but static placeholder/mock data or dead actions. |
| Partial | Real data but missing important controls, validations, or workflow transitions. |
| Functional | API, persistence, permissions, errors and tests work; design may differ. |
| Parity | Functional and covers relevant competitor-level use cases, accessibility, SEO, performance and edge cases. |
| N/A | Deliberately excluded; record reason and product decision. |
| Unverified | Could not inspect or test; do not count as done. |

## Master public-page index

### TCGRec implementation evidence — 2026-10-23

This inventory remains a competitive checklist, not a blanket product mandate.
TCGRec deliberately excludes retailer-buylist workflows (E01–E15), real-money
payout claims, physical store locations, and enterprise fulfillment/robotics until
those business models and providers are explicitly adopted. The following audited
gaps were implemented against the current repository:

| IDs | Status | TCGRec evidence |
|---|---|---|
| A04 | Functional | `/search` and `/{game}/search` aggregate the live MTG catalog, connected Medusa gear, local articles, supported games, and deck tools with query-preserving result tabs, empty states, and unavailable-source disclosure. |
| A05 | Functional | The desktop and mobile header use a debounced same-origin suggestion API with combobox semantics, arrow-key selection, Escape, Enter, and game-context URLs. |
| A06 | Partial | Cards, gear, articles, games, and deck-tool tabs are available. Public saved-deck search is not claimed because TCGRec does not yet expose a public deck index. |
| A07 | Functional | `/cards/advanced` and `/{game}/cards/advanced` combine name, colors, type, rarity, rules text, mana-value range, set, collector number, and finish in shareable query state. |
| A10 | Functional | `/magic-the-gathering/sets` provides a catalog-backed, searchable A–Z Magic set directory with set codes, release dates, set types, printing counts, release sorting, pagination, and explicit empty states. |
| A11 | Partial | `/magic-the-gathering/sets/{code}` resolves exact catalog set identity and paginates printing-specific card links with reference-price disclosure. Set artwork and a sealed-product tab are not available from the current catalog contract. |
| A16 | Partial | `/magic-the-gathering/releases/upcoming` lists only catalog releases with verified future dates. Preorder inventory, cutoff dates, and preorder policy are not implemented. |
| A17 | Functional | `/magic-the-gathering/releases/new` lists released Magic sets newest-first and links into exact-printing set pages. Other supported games do not yet expose a connected release catalog. |
| A24 | Partial | Branded 404, route-error retry, and root-error recovery views provide search and recovery links with correct framework error handling. A dedicated planned-maintenance/410 workflow is not yet present. |
| B01–B04, B15 | Functional/Partial | Magic card detail uses catalog data, rules metadata, exact set/collector identity, reference-price disclosure, and internal seller offers with condition, finish, language, stock, shipping, and seller context. |
| B02 | Partial | Card pages list catalog printings and route each selection through `/{game}/cards/{card-slug}/{scryfall-printing-id}`. Language variants are limited by the current catalog contract. |
| H01–H02 | Functional | `/help` provides full-text help search, popular articles, category navigation, breadcrumbs, responsive layouts, and contact escalation. |
| H03 | Partial | Individual help articles provide reviewed content, updated dates, related articles, and contact escalation. Article helpfulness voting is not yet stored. |
| H04–H06 | Functional | Reviewed articles cover the current US-only shipping model, cancellation/refund review, sandbox limitations, and the five marketplace condition grades. |
| H07–H08 | Partial | Buyer safeguards and seller conduct are documented without claiming real-money protection or payout capabilities that are not live. Further policy versioning remains an operations dependency. |
| H09–H11, H15 | Functional | Existing privacy, terms, browser preference controls, and persisted contact submission remain the authoritative implementations. |

Focused coverage lives in `tcg-main/tests/global-search.test.mjs`,
`tcg-main/tests/help-center.test.mjs`, `tcg-main/tests/site-routes.test.mjs`,
`packages/mtg-catalog-client/tests/catalog.test.ts`, and
`mtg-main/tests/unit/card-sets-route.test.ts`. Rows not named above are not audited
by this evidence snapshot and must be treated as `Unverified`, even when a similarly
named route exists.

| ID | Page/view | Benchmark | Priority |
|---|---|---|---|
| A01 | Main storefront homepage | BOTH | P0 |
| A02 | Game-specific landing page (MTG, Pokémon, Yu-Gi-Oh!, etc.) | TCG; CK MTG-focused | P0 |
| A03 | Global header, mega menu, mobile drawer | BOTH | P0 |
| A04 | Global search results | BOTH | P0 |
| A05 | Search autocomplete / suggestions | TCG | P1 |
| A06 | Search tabs: products, articles, decks | TCG | P2 |
| A07 | Advanced search | CK; TCG advanced deck search | P1 |
| A08 | Shop-all catalog landing | CK | P0 |
| A09 | Category / subcategory listing | BOTH | P0 |
| A10 | Set / edition index A–Z | CK | P1 |
| A11 | Set / expansion landing | BOTH | P0 |
| A12 | Format landing (Commander, Standard, Pioneer, Modern) | CK | P1 |
| A13 | Manufacturer / brand landing | CK supplies | P1 |
| A14 | Featured collection / campaign landing | CK | P2 |
| A15 | Deals / sale landing | CK | P1 |
| A16 | Upcoming releases / preorder hub | CK | P1 |
| A17 | New releases landing | CK | P1 |
| A18 | Gift cards purchase page | CK | P2 |
| A19 | Gift card redemption / balance flow | CK | P2 |
| A20 | Store locations / in-person experience | VALIDATE | P2 |
| A21 | About / brand story | VALIDATE | P2 |
| A22 | Contact / support landing | BOTH support | P0 |
| A23 | Promotional landing / campaign URLs | VALIDATE | P2 |
| A24 | 404 / 410 / error / maintenance | BOTH implicit | P0 |
| A25 | Region, currency, language preferences | MODEL | P2 |
| B01 | Canonical card/product detail | BOTH | P0 |
| B02 | Variant/printing selector | BOTH | P0 |
| B03 | Condition-specific purchase selection | BOTH | P0 |
| B04 | Marketplace seller-offer list | TCG | P0 if marketplace |
| B05 | Photo-specific / unique-item listing | TCG | P1 if marketplace |
| B06 | Sealed product detail | BOTH | P0 |
| B07 | Accessories/supplies detail | BOTH | P0 |
| B08 | Graded / collectible premium detail | CK | P1 |
| B09 | Bundled / curated deck product detail | CK | P1 |
| B10 | Complete set / collection product detail | CK | P1 |
| B11 | Product image gallery / zoom | BOTH implicit | P0 |
| B12 | Product price guide / market data view | TCG | P1 |
| B13 | Product inventory unavailable / restock state | VALIDATE | P1 |
| B14 | Product recommendations / related cards | MODEL | P2 |
| B15 | Card rules / metadata panel | MODEL | P1 |
| B16 | Price-history chart/detail | TCG pricing ecosystem | P2 |
| B17 | Product Q&A / reviews | VALIDATE | P3 |
| B18 | Product comparison view | MODEL | P3 |
| C01 | Mini cart / cart drawer | BOTH | P0 |
| C02 | Full cart page | BOTH | P0 |
| C03 | Cart optimizer | TCG | P1 if marketplace |
| C04 | Mass-entry shopping list | TCG | P1 |
| C05 | Guest / login checkout entry | BOTH | P0 |
| C06 | Shipping address checkout step | BOTH | P0 |
| C07 | Shipping options step | BOTH | P0 |
| C08 | Payment step | BOTH | P0 |
| C09 | Order review / place order | BOTH | P0 |
| C10 | Order confirmation / receipt | BOTH | P0 |
| C11 | Order detail / status | BOTH | P0 |
| C12 | Order history list | BOTH support evidence | P0 |
| C13 | Tracking / shipment detail | BOTH support evidence | P0 |
| C14 | Cancel / modify order flow | CK support; TCG support model | P1 |
| C15 | Return / refund request | BOTH support model | P1 |
| C16 | Dispute / missing/damaged item flow | BOTH support model | P1 |
| C17 | Tax, customs and shipping estimate explainer | BOTH support model | P1 |
| C18 | Saved cart / wishlist | VALIDATE | P2 |
| D01 | Register | BOTH | P0 |
| D02 | Sign in / sign out | BOTH | P0 |
| D03 | Forgot/reset password | BOTH | P0 |
| D04 | Customer dashboard | BOTH | P1 |
| D05 | Profile/contact details | BOTH | P0 |
| D06 | Address book | BOTH | P0 |
| D07 | Saved payment methods | MODEL | P1 |
| D08 | Preferences / email subscriptions | MODEL | P2 |
| D09 | Account security | MODEL | P1 |
| D10 | Account deletion / privacy requests | MODEL | P1 |
| D11 | Store credit / gift balance ledger | CK selling/payment | P1 |
| D12 | Sales-to-store history | CK | P1 |
| D13 | Seller feedback given / received | TCG | P1 if marketplace |
| E01 | Sell-to-us landing | CK | P1 |
| E02 | How selling works | CK | P1 |
| E03 | Searchable singles/foils buylist | CK | P1 |
| E04 | Sealed/complete-set buylist | CK | P1 |
| E05 | CSV buylist import | CK | P1 |
| E06 | Bulk collection intake / inquiry | CK | P2 |
| E07 | Sell cart / quote review | CK | P1 |
| E08 | Sell order checkout / submission | CK | P1 |
| E09 | Packing / shipping instructions | CK | P1 |
| E10 | Card grading guide | CK | P1 |
| E11 | Buylist status tracker | CK | P1 |
| E12 | Grade adjustment review | CK workflow | P1 |
| E13 | Payout / store-credit selection | CK | P1 |
| E14 | Buylist FAQs and policy | CK | P1 |
| E15 | Internal buylist valuation rules | CK operational inference | P1 |
| F01 | Sell-with-us marketing landing | TCG | P1 if marketplace |
| F02 | Seller registration / verification | TCG | P0 if marketplace |
| F03 | Seller storefront | TCG | P0 if marketplace |
| F04 | Seller directory / search | TCG seller search evidence | P2 |
| F05 | Seller ratings / feedback detail | TCG | P1 |
| F06 | Seller portal dashboard | TCG | P0 if marketplace |
| F07 | Seller inventory catalog/search | TCG | P0 if marketplace |
| F08 | Create/edit individual listing | TCG | P0 if marketplace |
| F09 | Bulk CSV inventory import/export | TCG | P1 |
| F10 | Bulk pricing / channel pricing | TCG | P1 |
| F11 | Staged vs live inventory | TCG | P1 |
| F12 | Seller pricing rules / repricing | TCG | P2 |
| F13 | Seller orders queue | TCG | P0 if marketplace |
| F14 | Seller order detail / fulfillment | TCG | P0 if marketplace |
| F15 | Seller shipping settings | TCG | P0 if marketplace |
| F16 | Seller return/refund/dispute console | TCG | P1 |
| F17 | Seller payments/payouts | TCG | P0 if marketplace |
| F18 | Seller fees/commissions explainer | TCG | P1 |
| F19 | Seller analytics / sales reports | TCG | P1 |
| F20 | Seller account/store settings | TCG | P1 |
| F21 | Seller badges / eligibility | TCG | P2 |
| F22 | Seller promotional tools | MODEL | P2 |
| F23 | Direct/managed fulfillment program landing | TCG | P2 |
| F24 | Direct fulfillment operational console | TCG | P3 |
| F25 | Storefront Pro / in-store kiosk buylist | TCG Pro | P3 |
| F26 | Seller integrations / API access | TCG | P3 |
| F27 | Robotics/scanning/listing solution pages | TCG | P3 |
| F28 | Seller support / policy hub | TCG | P1 |
| G01 | Deck builder workspace | CK | P1 |
| G02 | Public deck detail | TCG content/decks | P2 |
| G03 | Deck discovery/search | TCG | P2 |
| G04 | Advanced deck search | TCG | P2 |
| G05 | Deck import/export | MODEL | P2 |
| G06 | Deck analysis / statistics | MODEL | P2 |
| G07 | Collection tracker dashboard | TCG historical navigation | P2 |
| G08 | Collection item/list detail | MODEL | P2 |
| G09 | Collection CSV/scanner import | MODEL | P2 |
| G10 | Price guide index | TCG historical navigation | P2 |
| G11 | Article/content homepage | TCG | P2 |
| G12 | Article category/tag/author archive | TCG | P2 |
| G13 | Article detail | TCG | P2 |
| G14 | Buying guides / strategy content | TCG | P2 |
| G15 | Event/tournament results | TCG historical deck search (changed) | P3 |
| G16 | Community / newsletter signup | MODEL | P2 |
| H01 | Help center home | BOTH | P0 |
| H02 | Help category / FAQ index | BOTH | P0 |
| H03 | Individual support article | BOTH | P0 |
| H04 | Shipping rates / destinations | CK | P0 |
| H05 | Returns / refunds policy | BOTH | P0 |
| H06 | Condition grading policy | CK; TCG seller listing policies | P1 |
| H07 | Buyer protection / safeguard | TCG | P1 if marketplace |
| H08 | Seller policies / conduct | TCG | P1 if marketplace |
| H09 | Privacy policy | BOTH | P0 |
| H10 | Terms of service | BOTH | P0 |
| H11 | Cookie preferences / consent | MODEL | P1 |
| H12 | Accessibility statement | TCG historical navigation | P2 |
| H13 | Intellectual property / DMCA | MODEL | P2 |
| H14 | Fraud / counterfeit / authenticity policy | MODEL | P1 |
| H15 | Contact ticket submission | BOTH support | P1 |
| H16 | Support case status | MODEL | P2 |

## Detailed build contracts — every public page/view

### A01 — Main storefront homepage

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Compose merchandising hero, game/category entry points, featured releases, promotions, trust/service blocks, search, SEO metadata; CMS-managed modules.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A02 — Game-specific landing page (MTG, Pokémon, Yu-Gi-Oh!, etc.)

- **Competitor evidence classification:** `TCG; CK MTG-focused`. **Priority:** `P0`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Route by game; display game-specific sets, singles/sealed/accessories, filters and editorial modules.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A03 — Global header, mega menu, mobile drawer

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Data-driven game/set/format/category menus, account/cart/buylist links, keyboard navigation.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A04 — Global search results

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Full-text search, spelling/synonyms, filters, sort, pagination, result counts, no-results suggestions.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A05 — Search autocomplete / suggestions

- **Competitor evidence classification:** `TCG`. **Priority:** `P1`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Debounced suggestions for products, sets, categories; keyboard controls and click analytics. TCG also exposes Articles/Decks shortcuts.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A06 — Search tabs: products, articles, decks

- **Competitor evidence classification:** `TCG`. **Priority:** `P2`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Unified query with separate tab schemas and filters; product-line selection can persist across tabs.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A07 — Advanced search

- **Competitor evidence classification:** `CK; TCG advanced deck search`. **Priority:** `P1`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Structured game-specific fields, saved URL parameters, filter combinations and clear-all.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A08 — Shop-all catalog landing

- **Competitor evidence classification:** `CK`. **Priority:** `P0`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Cross-category browse with hierarchical navigation and sort.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A09 — Category / subcategory listing

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Reusable product listing page with breadcrumbs, filters, stock, price and sorting.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A10 — Set / edition index A–Z

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Alphabetical searchable set directory with release date, game, era and product counts.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A11 — Set / expansion landing

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Set artwork, metadata, singles/sealed tabs, card grid, set filters, release status.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A12 — Format landing (Commander, Standard, Pioneer, Modern)

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Curated format navigation, relevant cards/decks and format-specific taxonomy.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A13 — Manufacturer / brand landing

- **Competitor evidence classification:** `CK supplies`. **Priority:** `P1`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Brand-specific category listings, logos and facets.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A14 — Featured collection / campaign landing

- **Competitor evidence classification:** `CK`. **Priority:** `P2`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** CMS landing for themes such as Universes Beyond, Secret Lair, curated picks.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A15 — Deals / sale landing

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Promotional SKUs, original/discounted price, dates, inventory and exclusions.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A16 — Upcoming releases / preorder hub

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Release calendar, preorder products, cutoff dates, preorder policies.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A17 — New releases landing

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Latest sets and products by date/game.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A18 — Gift cards purchase page

- **Competitor evidence classification:** `CK`. **Priority:** `P2`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Denominations, recipient/delivery options, checkout integration.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A19 — Gift card redemption / balance flow

- **Competitor evidence classification:** `CK`. **Priority:** `P2`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Secure code validation, balance, redemption ledger and failure handling.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A20 — Store locations / in-person experience

- **Competitor evidence classification:** `VALIDATE`. **Priority:** `P2`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Only if physical locations exist: locations, hours, map, services, local SEO.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A21 — About / brand story

- **Competitor evidence classification:** `VALIDATE`. **Priority:** `P2`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Editorial CMS page, company mission, credibility and contact links.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A22 — Contact / support landing

- **Competitor evidence classification:** `BOTH support`. **Priority:** `P0`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Contact channels, topic selection, order context, response expectations.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A23 — Promotional landing / campaign URLs

- **Competitor evidence classification:** `VALIDATE`. **Priority:** `P2`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** CMS campaign templates, UTMs, scheduling and conversion analytics.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A24 — 404 / 410 / error / maintenance

- **Competitor evidence classification:** `BOTH implicit`. **Priority:** `P0`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Branded recovery links, search, proper HTTP codes, error reporting.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### A25 — Region, currency, language preferences

- **Competitor evidence classification:** `MODEL`. **Priority:** `P2`. **Area:** `discovery`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Localize availability, tax/shipping, currency and legal text if international.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Query, filters, taxonomy, merchandising placements, locale and availability. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Navigate from menu/search; preserve URL state on refresh; keyboard-search and mobile browse.
- **Implementation dependencies:** Search index, taxonomy service, CMS placements, analytics events.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### B01 — Canonical card/product detail

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `catalog`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Unique product identity, card image, name, game, set, collector number, rarity, attributes, variants, stock, price, add-to-cart.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Canonical game/set/product identifiers; printing, language, finish, condition, price and stock. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Switch variants; verify image, price, stock, seller/condition context; add eligible SKU to cart.
- **Implementation dependencies:** Product catalog, variant resolver, inventory/pricing service, image assets.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### B02 — Variant/printing selector

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `catalog`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Different editions, foil/nonfoil, language, printing, art; stable variant IDs.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Canonical game/set/product identifiers; printing, language, finish, condition, price and stock. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Switch variants; verify image, price, stock, seller/condition context; add eligible SKU to cart.
- **Implementation dependencies:** Product catalog, variant resolver, inventory/pricing service, image assets.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### B03 — Condition-specific purchase selection

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `catalog`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** NM/LP/MP/HP/damaged mapping, stock and price per condition; explain grades.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Canonical game/set/product identifiers; printing, language, finish, condition, price and stock. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Switch variants; verify image, price, stock, seller/condition context; add eligible SKU to cart.
- **Implementation dependencies:** Product catalog, variant resolver, inventory/pricing service, image assets.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### B04 — Marketplace seller-offer list

- **Competitor evidence classification:** `TCG`. **Priority:** `P0 if marketplace`. **Area:** `catalog`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Seller, condition, quantity, price, shipping, seller badges, feedback, filters and add-to-cart per listing.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Canonical game/set/product identifiers; printing, language, finish, condition, price and stock. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Switch variants; verify image, price, stock, seller/condition context; add eligible SKU to cart.
- **Implementation dependencies:** Product catalog, variant resolver, inventory/pricing service, image assets.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### B05 — Photo-specific / unique-item listing

- **Competitor evidence classification:** `TCG`. **Priority:** `P1 if marketplace`. **Area:** `catalog`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Actual card photos, unique item quantity, photo moderation, condition notes and authenticity flags.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Canonical game/set/product identifiers; printing, language, finish, condition, price and stock. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Switch variants; verify image, price, stock, seller/condition context; add eligible SKU to cart.
- **Implementation dependencies:** Product catalog, variant resolver, inventory/pricing service, image assets.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### B06 — Sealed product detail

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `catalog`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Box/pack/bundle specifics, configuration, preorder/release, stock and shipping constraints.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Canonical game/set/product identifiers; printing, language, finish, condition, price and stock. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Switch variants; verify image, price, stock, seller/condition context; add eligible SKU to cart.
- **Implementation dependencies:** Product catalog, variant resolver, inventory/pricing service, image assets.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### B07 — Accessories/supplies detail

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `catalog`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Brand, dimensions, colors, compatibility, gallery, variants and fulfillment.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Canonical game/set/product identifiers; printing, language, finish, condition, price and stock. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Switch variants; verify image, price, stock, seller/condition context; add eligible SKU to cart.
- **Implementation dependencies:** Product catalog, variant resolver, inventory/pricing service, image assets.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### B08 — Graded / collectible premium detail

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `catalog`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Grading company, numeric grade, certification ID, images, provenance and one-of-one stock.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Canonical game/set/product identifiers; printing, language, finish, condition, price and stock. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Switch variants; verify image, price, stock, seller/condition context; add eligible SKU to cart.
- **Implementation dependencies:** Product catalog, variant resolver, inventory/pricing service, image assets.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### B09 — Bundled / curated deck product detail

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `catalog`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Deck contents, playstyle, power level, substitution policy, decklist and inventory.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Canonical game/set/product identifiers; printing, language, finish, condition, price and stock. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Switch variants; verify image, price, stock, seller/condition context; add eligible SKU to cart.
- **Implementation dependencies:** Product catalog, variant resolver, inventory/pricing service, image assets.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### B10 — Complete set / collection product detail

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `catalog`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Contents/completeness, edition, condition rules, pricing and shipping.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Canonical game/set/product identifiers; printing, language, finish, condition, price and stock. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Switch variants; verify image, price, stock, seller/condition context; add eligible SKU to cart.
- **Implementation dependencies:** Product catalog, variant resolver, inventory/pricing service, image assets.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### B11 — Product image gallery / zoom

- **Competitor evidence classification:** `BOTH implicit`. **Priority:** `P0`. **Area:** `catalog`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** High-resolution front/back images, alternate printings, accessible zoom and fallbacks.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Canonical game/set/product identifiers; printing, language, finish, condition, price and stock. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Switch variants; verify image, price, stock, seller/condition context; add eligible SKU to cart.
- **Implementation dependencies:** Product catalog, variant resolver, inventory/pricing service, image assets.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### B12 — Product price guide / market data view

- **Competitor evidence classification:** `TCG`. **Priority:** `P1`. **Area:** `catalog`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Market/low/mid/high prices and timestamp, price-source disclosure, time-series chart if licensed data available.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Canonical game/set/product identifiers; printing, language, finish, condition, price and stock. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Switch variants; verify image, price, stock, seller/condition context; add eligible SKU to cart.
- **Implementation dependencies:** Product catalog, variant resolver, inventory/pricing service, image assets.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### B13 — Product inventory unavailable / restock state

- **Competitor evidence classification:** `VALIDATE`. **Priority:** `P1`. **Area:** `catalog`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Out-of-stock UX, related products, optional notifications and search-engine handling.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Canonical game/set/product identifiers; printing, language, finish, condition, price and stock. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Switch variants; verify image, price, stock, seller/condition context; add eligible SKU to cart.
- **Implementation dependencies:** Product catalog, variant resolver, inventory/pricing service, image assets.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### B14 — Product recommendations / related cards

- **Competitor evidence classification:** `MODEL`. **Priority:** `P2`. **Area:** `catalog`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Same set, alternative printings, commonly purchased accessories, personalized modules with safe fallback.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Canonical game/set/product identifiers; printing, language, finish, condition, price and stock. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Switch variants; verify image, price, stock, seller/condition context; add eligible SKU to cart.
- **Implementation dependencies:** Product catalog, variant resolver, inventory/pricing service, image assets.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### B15 — Card rules / metadata panel

- **Competitor evidence classification:** `MODEL`. **Priority:** `P1`. **Area:** `catalog`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Mana cost, colors, type, oracle text, legality, identifiers, cross-set printings; source/licensing.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Canonical game/set/product identifiers; printing, language, finish, condition, price and stock. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Switch variants; verify image, price, stock, seller/condition context; add eligible SKU to cart.
- **Implementation dependencies:** Product catalog, variant resolver, inventory/pricing service, image assets.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### B16 — Price-history chart/detail

- **Competitor evidence classification:** `TCG pricing ecosystem`. **Priority:** `P2`. **Area:** `catalog`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Historical series, date selector, source attribution, caching and unavailable-data state.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Canonical game/set/product identifiers; printing, language, finish, condition, price and stock. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Switch variants; verify image, price, stock, seller/condition context; add eligible SKU to cart.
- **Implementation dependencies:** Product catalog, variant resolver, inventory/pricing service, image assets.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### B17 — Product Q&A / reviews

- **Competitor evidence classification:** `VALIDATE`. **Priority:** `P3`. **Area:** `catalog`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Only where supported: moderation, anti-spam, ratings and structured data.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Canonical game/set/product identifiers; printing, language, finish, condition, price and stock. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Switch variants; verify image, price, stock, seller/condition context; add eligible SKU to cart.
- **Implementation dependencies:** Product catalog, variant resolver, inventory/pricing service, image assets.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### B18 — Product comparison view

- **Competitor evidence classification:** `MODEL`. **Priority:** `P3`. **Area:** `catalog`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Compare editions, conditions, offers and landed prices.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Canonical game/set/product identifiers; printing, language, finish, condition, price and stock. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Switch variants; verify image, price, stock, seller/condition context; add eligible SKU to cart.
- **Implementation dependencies:** Product catalog, variant resolver, inventory/pricing service, image assets.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### C01 — Mini cart / cart drawer

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `commerce`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Line items, quantity changes, totals, checkout CTA, stock errors.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Cart lines, quantities, allocations, totals, shipping/tax estimates, payment/order state. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Update item and recalculate totals; block oversell; recover from failed payment; inspect confirmation.
- **Implementation dependencies:** Cart/order state machine, inventory reservations, tax/shipping/payment adapters.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### C02 — Full cart page

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `commerce`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Edit/remove, shipping estimate, coupons, seller grouping if marketplace, stock revalidation.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Cart lines, quantities, allocations, totals, shipping/tax estimates, payment/order state. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Update item and recalculate totals; block oversell; recover from failed payment; inspect confirmation.
- **Implementation dependencies:** Cart/order state machine, inventory reservations, tax/shipping/payment adapters.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### C03 — Cart optimizer

- **Competitor evidence classification:** `TCG`. **Priority:** `P1 if marketplace`. **Area:** `commerce`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Optimize sellers/shipments/landed cost subject to conditions, availability and buyer preferences; explain tradeoffs.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Cart lines, quantities, allocations, totals, shipping/tax estimates, payment/order state. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Update item and recalculate totals; block oversell; recover from failed payment; inspect confirmation.
- **Implementation dependencies:** Cart/order state machine, inventory reservations, tax/shipping/payment adapters.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### C04 — Mass-entry shopping list

- **Competitor evidence classification:** `TCG`. **Priority:** `P1`. **Area:** `commerce`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Paste card names/quantities, match canonical catalog, disambiguate printings, add many items to cart.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Cart lines, quantities, allocations, totals, shipping/tax estimates, payment/order state. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Update item and recalculate totals; block oversell; recover from failed payment; inspect confirmation.
- **Implementation dependencies:** Cart/order state machine, inventory reservations, tax/shipping/payment adapters.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### C05 — Guest / login checkout entry

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `commerce`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Guest path, login, registration, secure return to checkout.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Cart lines, quantities, allocations, totals, shipping/tax estimates, payment/order state. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Update item and recalculate totals; block oversell; recover from failed payment; inspect confirmation.
- **Implementation dependencies:** Cart/order state machine, inventory reservations, tax/shipping/payment adapters.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### C06 — Shipping address checkout step

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `commerce`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Address validation, multiple addresses, restrictions and international fields.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Cart lines, quantities, allocations, totals, shipping/tax estimates, payment/order state. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Update item and recalculate totals; block oversell; recover from failed payment; inspect confirmation.
- **Implementation dependencies:** Cart/order state machine, inventory reservations, tax/shipping/payment adapters.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### C07 — Shipping options step

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `commerce`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Rate calculation, delivery estimates, seller-specific fulfillment, threshold messaging.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Cart lines, quantities, allocations, totals, shipping/tax estimates, payment/order state. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Update item and recalculate totals; block oversell; recover from failed payment; inspect confirmation.
- **Implementation dependencies:** Cart/order state machine, inventory reservations, tax/shipping/payment adapters.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### C08 — Payment step

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `commerce`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** PCI-compliant payment provider, wallets, gift/store credit, taxes and authorization.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Cart lines, quantities, allocations, totals, shipping/tax estimates, payment/order state. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Update item and recalculate totals; block oversell; recover from failed payment; inspect confirmation.
- **Implementation dependencies:** Cart/order state machine, inventory reservations, tax/shipping/payment adapters.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### C09 — Order review / place order

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `commerce`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Final totals, policies, stock lock, idempotent submission and error recovery.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Cart lines, quantities, allocations, totals, shipping/tax estimates, payment/order state. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Update item and recalculate totals; block oversell; recover from failed payment; inspect confirmation.
- **Implementation dependencies:** Cart/order state machine, inventory reservations, tax/shipping/payment adapters.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### C10 — Order confirmation / receipt

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `commerce`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Order ID, items, estimated fulfillment, email receipt and analytics event.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Cart lines, quantities, allocations, totals, shipping/tax estimates, payment/order state. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Update item and recalculate totals; block oversell; recover from failed payment; inspect confirmation.
- **Implementation dependencies:** Cart/order state machine, inventory reservations, tax/shipping/payment adapters.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### C11 — Order detail / status

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `commerce`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Payment, picking, shipped, tracking, delivery, cancellation/return eligibility.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Cart lines, quantities, allocations, totals, shipping/tax estimates, payment/order state. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Update item and recalculate totals; block oversell; recover from failed payment; inspect confirmation.
- **Implementation dependencies:** Cart/order state machine, inventory reservations, tax/shipping/payment adapters.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### C12 — Order history list

- **Competitor evidence classification:** `BOTH support evidence`. **Priority:** `P0`. **Area:** `commerce`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Search/filter orders, reorder/view details, pagination.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Cart lines, quantities, allocations, totals, shipping/tax estimates, payment/order state. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Update item and recalculate totals; block oversell; recover from failed payment; inspect confirmation.
- **Implementation dependencies:** Cart/order state machine, inventory reservations, tax/shipping/payment adapters.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### C13 — Tracking / shipment detail

- **Competitor evidence classification:** `BOTH support evidence`. **Priority:** `P0`. **Area:** `commerce`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Carrier events, tracking links, multi-package support, exceptions.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Cart lines, quantities, allocations, totals, shipping/tax estimates, payment/order state. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Update item and recalculate totals; block oversell; recover from failed payment; inspect confirmation.
- **Implementation dependencies:** Cart/order state machine, inventory reservations, tax/shipping/payment adapters.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### C14 — Cancel / modify order flow

- **Competitor evidence classification:** `CK support; TCG support model`. **Priority:** `P1`. **Area:** `commerce`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Eligibility by fulfillment state, inventory restoration and notification.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Cart lines, quantities, allocations, totals, shipping/tax estimates, payment/order state. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Update item and recalculate totals; block oversell; recover from failed payment; inspect confirmation.
- **Implementation dependencies:** Cart/order state machine, inventory reservations, tax/shipping/payment adapters.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### C15 — Return / refund request

- **Competitor evidence classification:** `BOTH support model`. **Priority:** `P1`. **Area:** `commerce`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Reason, items, photos, RMA, policy checks, refund method and statuses.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Cart lines, quantities, allocations, totals, shipping/tax estimates, payment/order state. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Update item and recalculate totals; block oversell; recover from failed payment; inspect confirmation.
- **Implementation dependencies:** Cart/order state machine, inventory reservations, tax/shipping/payment adapters.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### C16 — Dispute / missing/damaged item flow

- **Competitor evidence classification:** `BOTH support model`. **Priority:** `P1`. **Area:** `commerce`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Structured evidence intake, case tracking, support routing.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Cart lines, quantities, allocations, totals, shipping/tax estimates, payment/order state. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Update item and recalculate totals; block oversell; recover from failed payment; inspect confirmation.
- **Implementation dependencies:** Cart/order state machine, inventory reservations, tax/shipping/payment adapters.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### C17 — Tax, customs and shipping estimate explainer

- **Competitor evidence classification:** `BOTH support model`. **Priority:** `P1`. **Area:** `commerce`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Explain calculations and regional rules, avoid hard-coded estimates.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Cart lines, quantities, allocations, totals, shipping/tax estimates, payment/order state. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Update item and recalculate totals; block oversell; recover from failed payment; inspect confirmation.
- **Implementation dependencies:** Cart/order state machine, inventory reservations, tax/shipping/payment adapters.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### C18 — Saved cart / wishlist

- **Competitor evidence classification:** `VALIDATE`. **Priority:** `P2`. **Area:** `commerce`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Persistent items and variants, stock change warnings and privacy controls.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Cart lines, quantities, allocations, totals, shipping/tax estimates, payment/order state. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Update item and recalculate totals; block oversell; recover from failed payment; inspect confirmation.
- **Implementation dependencies:** Cart/order state machine, inventory reservations, tax/shipping/payment adapters.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### D01 — Register

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `identity`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Verification, bot controls, terms acceptance and duplicate account handling.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Account ID, session, preferences, addresses, consent and history. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Authenticate, update own data, sign out, test expired session and forbidden access.
- **Implementation dependencies:** Identity provider, authorization middleware, customer profile persistence.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### D02 — Sign in / sign out

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `identity`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Secure sessions, rate limiting, MFA support, redirect handling.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Account ID, session, preferences, addresses, consent and history. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Authenticate, update own data, sign out, test expired session and forbidden access.
- **Implementation dependencies:** Identity provider, authorization middleware, customer profile persistence.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### D03 — Forgot/reset password

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `identity`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Expiring one-use token, neutral responses, session revocation.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Account ID, session, preferences, addresses, consent and history. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Authenticate, update own data, sign out, test expired session and forbidden access.
- **Implementation dependencies:** Identity provider, authorization middleware, customer profile persistence.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### D04 — Customer dashboard

- **Competitor evidence classification:** `BOTH`. **Priority:** `P1`. **Area:** `identity`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Orders, selling status, store credit, account shortcuts.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Account ID, session, preferences, addresses, consent and history. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Authenticate, update own data, sign out, test expired session and forbidden access.
- **Implementation dependencies:** Identity provider, authorization middleware, customer profile persistence.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### D05 — Profile/contact details

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `identity`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Update name/email/phone with verification and audit logs.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Account ID, session, preferences, addresses, consent and history. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Authenticate, update own data, sign out, test expired session and forbidden access.
- **Implementation dependencies:** Identity provider, authorization middleware, customer profile persistence.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### D06 — Address book

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `identity`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Add/edit/default/delete with validation.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Account ID, session, preferences, addresses, consent and history. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Authenticate, update own data, sign out, test expired session and forbidden access.
- **Implementation dependencies:** Identity provider, authorization middleware, customer profile persistence.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### D07 — Saved payment methods

- **Competitor evidence classification:** `MODEL`. **Priority:** `P1`. **Area:** `identity`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Tokenized PSP methods, never store raw PAN.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Account ID, session, preferences, addresses, consent and history. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Authenticate, update own data, sign out, test expired session and forbidden access.
- **Implementation dependencies:** Identity provider, authorization middleware, customer profile persistence.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### D08 — Preferences / email subscriptions

- **Competitor evidence classification:** `MODEL`. **Priority:** `P2`. **Area:** `identity`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Marketing consent, notifications, unsubscribe and consent history.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Account ID, session, preferences, addresses, consent and history. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Authenticate, update own data, sign out, test expired session and forbidden access.
- **Implementation dependencies:** Identity provider, authorization middleware, customer profile persistence.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### D09 — Account security

- **Competitor evidence classification:** `MODEL`. **Priority:** `P1`. **Area:** `identity`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Password change, sessions, MFA and device review.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Account ID, session, preferences, addresses, consent and history. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Authenticate, update own data, sign out, test expired session and forbidden access.
- **Implementation dependencies:** Identity provider, authorization middleware, customer profile persistence.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### D10 — Account deletion / privacy requests

- **Competitor evidence classification:** `MODEL`. **Priority:** `P1`. **Area:** `identity`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Export/delete request workflow, legal retention exceptions.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Account ID, session, preferences, addresses, consent and history. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Authenticate, update own data, sign out, test expired session and forbidden access.
- **Implementation dependencies:** Identity provider, authorization middleware, customer profile persistence.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### D11 — Store credit / gift balance ledger

- **Competitor evidence classification:** `CK selling/payment`. **Priority:** `P1`. **Area:** `identity`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Credit history, balance and checkout application.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Account ID, session, preferences, addresses, consent and history. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Authenticate, update own data, sign out, test expired session and forbidden access.
- **Implementation dependencies:** Identity provider, authorization middleware, customer profile persistence.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### D12 — Sales-to-store history

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `identity`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Submitted buylist orders, grading adjustments, payment statuses.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Account ID, session, preferences, addresses, consent and history. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Authenticate, update own data, sign out, test expired session and forbidden access.
- **Implementation dependencies:** Identity provider, authorization middleware, customer profile persistence.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### D13 — Seller feedback given / received

- **Competitor evidence classification:** `TCG`. **Priority:** `P1 if marketplace`. **Area:** `identity`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Feedback submission, moderation, seller response and policy enforcement.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Account ID, session, preferences, addresses, consent and history. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Authenticate, update own data, sign out, test expired session and forbidden access.
- **Implementation dependencies:** Identity provider, authorization middleware, customer profile persistence.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### E01 — Sell-to-us landing

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `buylist`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Value proposition, steps, eligibility, payment choices and CTA.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Buylist SKU, offered quantity, condition, quote, inspection outcome and payout preference. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Quote cards; change quantities; submit intake; review revised quote; accept/decline payout.
- **Implementation dependencies:** Buylist pricing, intake workflow, inspection, notifications, payout ledger.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### E02 — How selling works

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `buylist`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Submission, packing, shipping, grading, approval and payment timeline.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Buylist SKU, offered quantity, condition, quote, inspection outcome and payout preference. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Quote cards; change quantities; submit intake; review revised quote; accept/decline payout.
- **Implementation dependencies:** Buylist pricing, intake workflow, inspection, notifications, payout ledger.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### E03 — Searchable singles/foils buylist

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `buylist`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Search by name/set, buy prices, wanted quantity, variant/condition, add to sell cart.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Buylist SKU, offered quantity, condition, quote, inspection outcome and payout preference. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Quote cards; change quantities; submit intake; review revised quote; accept/decline payout.
- **Implementation dependencies:** Buylist pricing, intake workflow, inspection, notifications, payout ledger.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### E04 — Sealed/complete-set buylist

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `buylist`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Separate acceptance rules, product search, offered price and quantity.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Buylist SKU, offered quantity, condition, quote, inspection outcome and payout preference. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Quote cards; change quantities; submit intake; review revised quote; accept/decline payout.
- **Implementation dependencies:** Buylist pricing, intake workflow, inspection, notifications, payout ledger.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### E05 — CSV buylist import

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `buylist`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Upload, parse, normalize identifiers, fuzzy-match, resolve errors and show quote.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Buylist SKU, offered quantity, condition, quote, inspection outcome and payout preference. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Quote cards; change quantities; submit intake; review revised quote; accept/decline payout.
- **Implementation dependencies:** Buylist pricing, intake workflow, inspection, notifications, payout ledger.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### E06 — Bulk collection intake / inquiry

- **Competitor evidence classification:** `CK`. **Priority:** `P2`. **Area:** `buylist`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Qualification form, images, approximate value, approval workflow; current CK bulk purchasing may be paused.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Buylist SKU, offered quantity, condition, quote, inspection outcome and payout preference. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Quote cards; change quantities; submit intake; review revised quote; accept/decline payout.
- **Implementation dependencies:** Buylist pricing, intake workflow, inspection, notifications, payout ledger.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### E07 — Sell cart / quote review

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `buylist`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Offered estimate, quantity, conditions, warnings, expiration and submit.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Buylist SKU, offered quantity, condition, quote, inspection outcome and payout preference. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Quote cards; change quantities; submit intake; review revised quote; accept/decline payout.
- **Implementation dependencies:** Buylist pricing, intake workflow, inspection, notifications, payout ledger.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### E08 — Sell order checkout / submission

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `buylist`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Address, payout choice, declaration, quote ID and shipping instructions.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Buylist SKU, offered quantity, condition, quote, inspection outcome and payout preference. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Quote cards; change quantities; submit intake; review revised quote; accept/decline payout.
- **Implementation dependencies:** Buylist pricing, intake workflow, inspection, notifications, payout ledger.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### E09 — Packing / shipping instructions

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `buylist`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Checklist, labels/addresses, deadline and order-number requirement.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Buylist SKU, offered quantity, condition, quote, inspection outcome and payout preference. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Quote cards; change quantities; submit intake; review revised quote; accept/decline payout.
- **Implementation dependencies:** Buylist pricing, intake workflow, inspection, notifications, payout ledger.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### E10 — Card grading guide

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `buylist`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Condition definitions, photos, adjustment percentages and dispute policy.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Buylist SKU, offered quantity, condition, quote, inspection outcome and payout preference. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Quote cards; change quantities; submit intake; review revised quote; accept/decline payout.
- **Implementation dependencies:** Buylist pricing, intake workflow, inspection, notifications, payout ledger.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### E11 — Buylist status tracker

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `buylist`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Created, shipped, received, grading, adjustment, approved, paid/returned.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Buylist SKU, offered quantity, condition, quote, inspection outcome and payout preference. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Quote cards; change quantities; submit intake; review revised quote; accept/decline payout.
- **Implementation dependencies:** Buylist pricing, intake workflow, inspection, notifications, payout ledger.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### E12 — Grade adjustment review

- **Competitor evidence classification:** `CK workflow`. **Priority:** `P1`. **Area:** `buylist`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Line-item original vs assessed grade and revised payout; accept/dispute policy.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Buylist SKU, offered quantity, condition, quote, inspection outcome and payout preference. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Quote cards; change quantities; submit intake; review revised quote; accept/decline payout.
- **Implementation dependencies:** Buylist pricing, intake workflow, inspection, notifications, payout ledger.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### E13 — Payout / store-credit selection

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `buylist`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Payment method, incentives, ledger, tax/identity compliance where needed.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Buylist SKU, offered quantity, condition, quote, inspection outcome and payout preference. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Quote cards; change quantities; submit intake; review revised quote; accept/decline payout.
- **Implementation dependencies:** Buylist pricing, intake workflow, inspection, notifications, payout ledger.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### E14 — Buylist FAQs and policy

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `buylist`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Shipping risk, deadlines, excluded items, payment, rejected cards.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Buylist SKU, offered quantity, condition, quote, inspection outcome and payout preference. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Quote cards; change quantities; submit intake; review revised quote; accept/decline payout.
- **Implementation dependencies:** Buylist pricing, intake workflow, inspection, notifications, payout ledger.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### E15 — Internal buylist valuation rules

- **Competitor evidence classification:** `CK operational inference`. **Priority:** `P1`. **Area:** `buylist`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Admin demand caps, buy-price updates, grade modifiers, fraud checks and audit.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Buylist SKU, offered quantity, condition, quote, inspection outcome and payout preference. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Quote cards; change quantities; submit intake; review revised quote; accept/decline payout.
- **Implementation dependencies:** Buylist pricing, intake workflow, inspection, notifications, payout ledger.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F01 — Sell-with-us marketing landing

- **Competitor evidence classification:** `TCG`. **Priority:** `P1 if marketplace`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Seller benefits, tools, fees, onboarding CTA and trust.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F02 — Seller registration / verification

- **Competitor evidence classification:** `TCG`. **Priority:** `P0 if marketplace`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Identity, tax, payout, policies, risk screening and onboarding status.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F03 — Seller storefront

- **Competitor evidence classification:** `TCG`. **Priority:** `P0 if marketplace`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Seller inventory, branding, policies, rating, filters and follow/contact if supported.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F04 — Seller directory / search

- **Competitor evidence classification:** `TCG seller search evidence`. **Priority:** `P2`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Search sellers, ratings, badges and storefront links.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F05 — Seller ratings / feedback detail

- **Competitor evidence classification:** `TCG`. **Priority:** `P1`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Reviews, response, aggregate scores, dispute and abuse handling.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F06 — Seller portal dashboard

- **Competitor evidence classification:** `TCG`. **Priority:** `P0 if marketplace`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** KPIs, action queues, alerts and links to orders/inventory.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F07 — Seller inventory catalog/search

- **Competitor evidence classification:** `TCG`. **Priority:** `P0 if marketplace`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Filter by product, set, condition, printing, quantity, price, listing type.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F08 — Create/edit individual listing

- **Competitor evidence classification:** `TCG`. **Priority:** `P0 if marketplace`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Catalog match, condition, quantity, price, shipping, photos where allowed.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F09 — Bulk CSV inventory import/export

- **Competitor evidence classification:** `TCG`. **Priority:** `P1`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Template, schema validation, dry run, partial errors, versioned export.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F10 — Bulk pricing / channel pricing

- **Competitor evidence classification:** `TCG`. **Priority:** `P1`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Apply market-based pricing across selected channels with confirmation and logs.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F11 — Staged vs live inventory

- **Competitor evidence classification:** `TCG`. **Priority:** `P1`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Draft changes, preview, publish batch, conflicts, rollback and permissions.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F12 — Seller pricing rules / repricing

- **Competitor evidence classification:** `TCG`. **Priority:** `P2`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Floors, ceilings, market anchors, schedules, exception handling.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F13 — Seller orders queue

- **Competitor evidence classification:** `TCG`. **Priority:** `P0 if marketplace`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Status tabs, SLA timers, bulk actions and order details.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F14 — Seller order detail / fulfillment

- **Competitor evidence classification:** `TCG`. **Priority:** `P0 if marketplace`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Pick/pack, labels, tracking, refunds, customer communications.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F15 — Seller shipping settings

- **Competitor evidence classification:** `TCG`. **Priority:** `P0 if marketplace`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Shipping matrix, countries, thresholds, rates, handling time.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F16 — Seller return/refund/dispute console

- **Competitor evidence classification:** `TCG`. **Priority:** `P1`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Case workflows, policy enforcement, evidence, refund reconciliation.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F17 — Seller payments/payouts

- **Competitor evidence classification:** `TCG`. **Priority:** `P0 if marketplace`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Balance, holds, payout schedule, fees, reconciliation and tax reports.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F18 — Seller fees/commissions explainer

- **Competitor evidence classification:** `TCG`. **Priority:** `P1`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Tier/channel fees, worked examples and policy updates.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F19 — Seller analytics / sales reports

- **Competitor evidence classification:** `TCG`. **Priority:** `P1`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Revenue, orders, conversion, sell-through, fees, inventory aging and exports.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F20 — Seller account/store settings

- **Competitor evidence classification:** `TCG`. **Priority:** `P1`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Branding, policies, users, notifications and billing.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F21 — Seller badges / eligibility

- **Competitor evidence classification:** `TCG`. **Priority:** `P2`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Verified, Gold Star, certified hobby, program qualification and display.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F22 — Seller promotional tools

- **Competitor evidence classification:** `MODEL`. **Priority:** `P2`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Discounts/campaigns, eligibility and performance; verify competitor implementation.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F23 — Direct/managed fulfillment program landing

- **Competitor evidence classification:** `TCG`. **Priority:** `P2`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Benefits, fees, eligibility, onboarding and FAQs.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F24 — Direct fulfillment operational console

- **Competitor evidence classification:** `TCG`. **Priority:** `P3`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Inbound shipments, reconciliation, exceptions, program orders and reimbursements.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F25 — Storefront Pro / in-store kiosk buylist

- **Competitor evidence classification:** `TCG Pro`. **Priority:** `P3`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Store-specific buylist, filters, CSV/print and in-store workflows.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F26 — Seller integrations / API access

- **Competitor evidence classification:** `TCG`. **Priority:** `P3`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Developer keys, docs, limits, webhooks, credentials and usage.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F27 — Robotics/scanning/listing solution pages

- **Competitor evidence classification:** `TCG`. **Priority:** `P3`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Product marketing and integration for inventory digitization tools.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### F28 — Seller support / policy hub

- **Competitor evidence classification:** `TCG`. **Priority:** `P1`. **Area:** `marketplace`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Topic-indexed onboarding, pricing, shipping, photo listings, special programs.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Seller ID, verification, listing, stock, pricing, fee, order, shipment and settlement. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Seller can create/edit listing; buyer can buy; stock decrements; fees and payout reconcile.
- **Implementation dependencies:** Seller RBAC, listing engine, marketplace order splitting, ledger, moderation.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### G01 — Deck builder workspace

- **Competitor evidence classification:** `CK`. **Priority:** `P1`. **Area:** `engagement`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Add/remove cards, quantities, zones (main/side/commander), validation, autosave, share/export and buy deck.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Deck/collection entries, product mappings, prices, content metadata and privacy. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Create/import/edit; resolve ambiguous cards; persist; share/export and handle missing prices.
- **Implementation dependencies:** Deck/collection service, price snapshots, content CMS, permissions.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### G02 — Public deck detail

- **Competitor evidence classification:** `TCG content/decks`. **Priority:** `P2`. **Area:** `engagement`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Decklist, format, author, legality, estimated cost, card links and bulk purchase.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Deck/collection entries, product mappings, prices, content metadata and privacy. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Create/import/edit; resolve ambiguous cards; persist; share/export and handle missing prices.
- **Implementation dependencies:** Deck/collection service, price snapshots, content CMS, permissions.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### G03 — Deck discovery/search

- **Competitor evidence classification:** `TCG`. **Priority:** `P2`. **Area:** `engagement`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Filters by game, format, archetype, author, date; pagination.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Deck/collection entries, product mappings, prices, content metadata and privacy. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Create/import/edit; resolve ambiguous cards; persist; share/export and handle missing prices.
- **Implementation dependencies:** Deck/collection service, price snapshots, content CMS, permissions.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### G04 — Advanced deck search

- **Competitor evidence classification:** `TCG`. **Priority:** `P2`. **Area:** `engagement`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Game-specific filters, card inclusion, format and deck characteristics.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Deck/collection entries, product mappings, prices, content metadata and privacy. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Create/import/edit; resolve ambiguous cards; persist; share/export and handle missing prices.
- **Implementation dependencies:** Deck/collection service, price snapshots, content CMS, permissions.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### G05 — Deck import/export

- **Competitor evidence classification:** `MODEL`. **Priority:** `P2`. **Area:** `engagement`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Text/CSV/common deck formats, parse errors, edition mapping and share links.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Deck/collection entries, product mappings, prices, content metadata and privacy. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Create/import/edit; resolve ambiguous cards; persist; share/export and handle missing prices.
- **Implementation dependencies:** Deck/collection service, price snapshots, content CMS, permissions.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### G06 — Deck analysis / statistics

- **Competitor evidence classification:** `MODEL`. **Priority:** `P2`. **Area:** `engagement`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Curve, colors, types, price, legality and missing cards.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Deck/collection entries, product mappings, prices, content metadata and privacy. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Create/import/edit; resolve ambiguous cards; persist; share/export and handle missing prices.
- **Implementation dependencies:** Deck/collection service, price snapshots, content CMS, permissions.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### G07 — Collection tracker dashboard

- **Competitor evidence classification:** `TCG historical navigation`. **Priority:** `P2`. **Area:** `engagement`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Inventory/owned cards, value totals, watchlists, import/export; **verify current availability**.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Deck/collection entries, product mappings, prices, content metadata and privacy. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Create/import/edit; resolve ambiguous cards; persist; share/export and handle missing prices.
- **Implementation dependencies:** Deck/collection service, price snapshots, content CMS, permissions.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### G08 — Collection item/list detail

- **Competitor evidence classification:** `MODEL`. **Priority:** `P2`. **Area:** `engagement`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Quantity, condition, printing, purchase price, market value and privacy.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Deck/collection entries, product mappings, prices, content metadata and privacy. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Create/import/edit; resolve ambiguous cards; persist; share/export and handle missing prices.
- **Implementation dependencies:** Deck/collection service, price snapshots, content CMS, permissions.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### G09 — Collection CSV/scanner import

- **Competitor evidence classification:** `MODEL`. **Priority:** `P2`. **Area:** `engagement`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Canonical matching, dedupe, correction queue and progress.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Deck/collection entries, product mappings, prices, content metadata and privacy. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Create/import/edit; resolve ambiguous cards; persist; share/export and handle missing prices.
- **Implementation dependencies:** Deck/collection service, price snapshots, content CMS, permissions.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### G10 — Price guide index

- **Competitor evidence classification:** `TCG historical navigation`. **Priority:** `P2`. **Area:** `engagement`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Game/set/rarity filters, price table and source/date.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Deck/collection entries, product mappings, prices, content metadata and privacy. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Create/import/edit; resolve ambiguous cards; persist; share/export and handle missing prices.
- **Implementation dependencies:** Deck/collection service, price snapshots, content CMS, permissions.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### G11 — Article/content homepage

- **Competitor evidence classification:** `TCG`. **Priority:** `P2`. **Area:** `engagement`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Editorial hubs, featured content, game/topic taxonomy, search.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Deck/collection entries, product mappings, prices, content metadata and privacy. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Create/import/edit; resolve ambiguous cards; persist; share/export and handle missing prices.
- **Implementation dependencies:** Deck/collection service, price snapshots, content CMS, permissions.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### G12 — Article category/tag/author archive

- **Competitor evidence classification:** `TCG`. **Priority:** `P2`. **Area:** `engagement`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Faceted lists, author bios, related content and SEO pagination.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Deck/collection entries, product mappings, prices, content metadata and privacy. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Create/import/edit; resolve ambiguous cards; persist; share/export and handle missing prices.
- **Implementation dependencies:** Deck/collection service, price snapshots, content CMS, permissions.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### G13 — Article detail

- **Competitor evidence classification:** `TCG`. **Priority:** `P2`. **Area:** `engagement`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Rich text, card embeds, deck embeds, author/date, schema and related products.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Deck/collection entries, product mappings, prices, content metadata and privacy. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Create/import/edit; resolve ambiguous cards; persist; share/export and handle missing prices.
- **Implementation dependencies:** Deck/collection service, price snapshots, content CMS, permissions.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### G14 — Buying guides / strategy content

- **Competitor evidence classification:** `TCG`. **Priority:** `P2`. **Area:** `engagement`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Long-form guides with commerce links and editorial governance.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Deck/collection entries, product mappings, prices, content metadata and privacy. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Create/import/edit; resolve ambiguous cards; persist; share/export and handle missing prices.
- **Implementation dependencies:** Deck/collection service, price snapshots, content CMS, permissions.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### G15 — Event/tournament results

- **Competitor evidence classification:** `TCG historical deck search (changed)`. **Priority:** `P3`. **Area:** `engagement`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Only if needed; **current TCG search FAQ says deck results no longer show events/tournament results**.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Deck/collection entries, product mappings, prices, content metadata and privacy. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Create/import/edit; resolve ambiguous cards; persist; share/export and handle missing prices.
- **Implementation dependencies:** Deck/collection service, price snapshots, content CMS, permissions.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### G16 — Community / newsletter signup

- **Competitor evidence classification:** `MODEL`. **Priority:** `P2`. **Area:** `engagement`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Opt-in forms, confirmation, preference center and unsubscribe.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Deck/collection entries, product mappings, prices, content metadata and privacy. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Create/import/edit; resolve ambiguous cards; persist; share/export and handle missing prices.
- **Implementation dependencies:** Deck/collection service, price snapshots, content CMS, permissions.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### H01 — Help center home

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `support`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Search, top questions, category navigation and contact escalation.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Article/policy content, revision dates, help taxonomy, forms and support ticket references. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Open directly; search help; submit valid and invalid forms; verify links and accessibility.
- **Implementation dependencies:** CMS/help center, forms/ticket integration, consent and version history.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### H02 — Help category / FAQ index

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `support`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Topic hierarchy, article cards, breadcrumbs and search.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Article/policy content, revision dates, help taxonomy, forms and support ticket references. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Open directly; search help; submit valid and invalid forms; verify links and accessibility.
- **Implementation dependencies:** CMS/help center, forms/ticket integration, consent and version history.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### H03 — Individual support article

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `support`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Rich content, updated timestamp, feedback, related articles.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Article/policy content, revision dates, help taxonomy, forms and support ticket references. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Open directly; search help; submit valid and invalid forms; verify links and accessibility.
- **Implementation dependencies:** CMS/help center, forms/ticket integration, consent and version history.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### H04 — Shipping rates / destinations

- **Competitor evidence classification:** `CK`. **Priority:** `P0`. **Area:** `support`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Domestic/international, thresholds, PO boxes, restrictions and delivery times.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Article/policy content, revision dates, help taxonomy, forms and support ticket references. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Open directly; search help; submit valid and invalid forms; verify links and accessibility.
- **Implementation dependencies:** CMS/help center, forms/ticket integration, consent and version history.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### H05 — Returns / refunds policy

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `support`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Eligibility, windows, condition exceptions, process and contact.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Article/policy content, revision dates, help taxonomy, forms and support ticket references. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Open directly; search help; submit valid and invalid forms; verify links and accessibility.
- **Implementation dependencies:** CMS/help center, forms/ticket integration, consent and version history.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### H06 — Condition grading policy

- **Competitor evidence classification:** `CK; TCG seller listing policies`. **Priority:** `P1`. **Area:** `support`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Photos/examples, grading definitions, dispute rules.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Article/policy content, revision dates, help taxonomy, forms and support ticket references. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Open directly; search help; submit valid and invalid forms; verify links and accessibility.
- **Implementation dependencies:** CMS/help center, forms/ticket integration, consent and version history.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### H07 — Buyer protection / safeguard

- **Competitor evidence classification:** `TCG`. **Priority:** `P1 if marketplace`. **Area:** `support`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Coverage, exceptions, claims, seller obligations.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Article/policy content, revision dates, help taxonomy, forms and support ticket references. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Open directly; search help; submit valid and invalid forms; verify links and accessibility.
- **Implementation dependencies:** CMS/help center, forms/ticket integration, consent and version history.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### H08 — Seller policies / conduct

- **Competitor evidence classification:** `TCG`. **Priority:** `P1 if marketplace`. **Area:** `support`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Listings, prohibited goods, shipping SLAs, feedback, enforcement.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Article/policy content, revision dates, help taxonomy, forms and support ticket references. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Open directly; search help; submit valid and invalid forms; verify links and accessibility.
- **Implementation dependencies:** CMS/help center, forms/ticket integration, consent and version history.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### H09 — Privacy policy

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `support`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Data collection, processors, rights, retention and contact.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Article/policy content, revision dates, help taxonomy, forms and support ticket references. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Open directly; search help; submit valid and invalid forms; verify links and accessibility.
- **Implementation dependencies:** CMS/help center, forms/ticket integration, consent and version history.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### H10 — Terms of service

- **Competitor evidence classification:** `BOTH`. **Priority:** `P0`. **Area:** `support`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Buyer/seller terms, legal jurisdiction and versioning.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Article/policy content, revision dates, help taxonomy, forms and support ticket references. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Open directly; search help; submit valid and invalid forms; verify links and accessibility.
- **Implementation dependencies:** CMS/help center, forms/ticket integration, consent and version history.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### H11 — Cookie preferences / consent

- **Competitor evidence classification:** `MODEL`. **Priority:** `P1`. **Area:** `support`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Region-aware consent, scripts gating and auditable preference record.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Article/policy content, revision dates, help taxonomy, forms and support ticket references. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Open directly; search help; submit valid and invalid forms; verify links and accessibility.
- **Implementation dependencies:** CMS/help center, forms/ticket integration, consent and version history.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### H12 — Accessibility statement

- **Competitor evidence classification:** `TCG historical navigation`. **Priority:** `P2`. **Area:** `support`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Accessibility commitment and reporting channel.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Article/policy content, revision dates, help taxonomy, forms and support ticket references. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Open directly; search help; submit valid and invalid forms; verify links and accessibility.
- **Implementation dependencies:** CMS/help center, forms/ticket integration, consent and version history.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### H13 — Intellectual property / DMCA

- **Competitor evidence classification:** `MODEL`. **Priority:** `P2`. **Area:** `support`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Notice procedure, card imagery licensing and takedown process.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Article/policy content, revision dates, help taxonomy, forms and support ticket references. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Open directly; search help; submit valid and invalid forms; verify links and accessibility.
- **Implementation dependencies:** CMS/help center, forms/ticket integration, consent and version history.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### H14 — Fraud / counterfeit / authenticity policy

- **Competitor evidence classification:** `MODEL`. **Priority:** `P1`. **Area:** `support`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Counterfeit handling, reporting and refund workflow.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Article/policy content, revision dates, help taxonomy, forms and support ticket references. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Open directly; search help; submit valid and invalid forms; verify links and accessibility.
- **Implementation dependencies:** CMS/help center, forms/ticket integration, consent and version history.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### H15 — Contact ticket submission

- **Competitor evidence classification:** `BOTH support`. **Priority:** `P1`. **Area:** `support`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** Auth/guest ticket, order references, attachments, confirmation.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Article/policy content, revision dates, help taxonomy, forms and support ticket references. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Open directly; search help; submit valid and invalid forms; verify links and accessibility.
- **Implementation dependencies:** CMS/help center, forms/ticket integration, consent and version history.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

### H16 — Support case status

- **Competitor evidence classification:** `MODEL`. **Priority:** `P2`. **Area:** `support`. Treat as a separate view/workflow even when implemented in a shared template.
- **Purpose / initial acceptance:** User-visible timeline, updates and evidence uploads.
- **Page anatomy:** Heading/breadcrumbs; contextual navigation; primary content region; relevant search/filter/sort or form controls; action area; status/validation messaging; support links; desktop/mobile responsive layouts. Hide inapplicable controls rather than rendering nonfunctional buttons.
- **Data contract:** Article/policy content, revision dates, help taxonomy, forms and support ticket references. Define nullable fields, ownership, timestamps, pagination and server-side validation. Distinguish canonical card identity from purchasable condition/printing/listing variants.
- **Primary journey to test:** Open directly; search help; submit valid and invalid forms; verify links and accessibility.
- **Implementation dependencies:** CMS/help center, forms/ticket integration, consent and version history.
- **States to explicitly implement:** initial loading/skeleton; populated; empty/no results; input validation; unauthorized/forbidden (if gated); stale/deleted record; network failure with retry; success confirmation; small viewport; no-JavaScript fallback for public SEO pages where feasible.
- **Security and quality:** Enforce authorization on server; sanitize query/form input; rate-limit sensitive actions; emit structured events; meet WCAG keyboard/focus/label expectations; add canonical URL and structured metadata on indexable pages; noindex private/transactional views.
- **AI agent output required:** locate existing matching route(s), cite file paths and tests, score `Missing / Shell only / Partial / Functional / Parity / N/A / Unverified`, propose component changes, database migrations, endpoints, fixtures, integration tests, screenshot test and a PR-sized task breakdown.
- **Completion proof:** route screenshot (desktop + mobile), request/response sample or API test, database persistence assertion, role/permission test, error-path test, and end-to-end user journey result. Never mark complete on visual similarity alone.

## Cross-page workflow acceptance suites

### 1. Catalog-to-order
Search card name → narrow to game/set/printing → choose condition and seller → verify available quantity → add multiple cards → update quantities → shipping and tax → checkout → payment success → order history → shipment/tracking → return or support. Verify concurrent stock changes, partial stock, payment declines, tax changes and duplicate submission idempotency.

### 2. Retail buylist-to-payout
Search sellable card → choose edition/finish/quantity → get offer → build sell cart → choose payout method → submit → obtain packing instructions → staff receive and grade → revised offer notification → seller accepts/rejects → payout created and reconciled. Verify invalid quantities, expired quotes, rejected cards, counterfeit suspicion and no-payout holds.

### 3. Marketplace listing-to-settlement
Seller registration → verification → catalog match → list SKU by condition → price/shipping policy → publish → buyer adds to cart → seller-specific allocation → seller order queue → label/tracking → buyer delivery → dispute/refund → fee reconciliation → payout. Verify oversell, multiple sellers in one cart, seller suspension, negative balances and chargebacks.

### 4. Bulk card entry and optimizer
Paste decklist/CSV → parse quantity/name/set code/card number → identify ambiguous matches → choose printing/condition tolerance → show match errors → create cart → compare current cart with optimized alternatives → disclose item/shipping totals and seller counts → apply/undo optimization. Test 500+ lines, duplicates, malformed CSV, missing products and inventory changes.

### 5. Content-to-commerce
Read game/format article → inspect decklist → edit list → resolve card versions → buy available cards → show unavailable substitutions → checkout; verify content SEO, attribution, link integrity and canonical routes.

## Non-page infrastructure that a page audit must not overlook

| Capability | Minimum implementation evidence |
|---|---|
| Canonical product graph | Games, sets, products, printings, finishes, languages, conditions, SKUs and seller offers are separately modeled. |
| Inventory | Reservations, adjustment reasons, stock location, concurrent decrement and audit trail. |
| Search | Index jobs, relevance, synonyms, filters, pagination, facets, zero-result analytics. |
| Price engine | Retail prices, buylist offers, seller listings, historical snapshots, rounding and tax handling. |
| Promotions | Eligibility, coupon stacking rules, redemption caps, refunds and audit. |
| Payment | Tokenized provider integration, webhooks, idempotency, refunds and reconciliation. |
| Shipping | Rates, seller/package splits, tracking, labels, fulfillment exceptions and address validation. |
| Ledger | Orders, fees, refunds, payouts, store credit and immutable financial events. |
| Notifications | Email templates, retries, preference/consent handling and transactional delivery. |
| Permissions | Customer/seller/staff/admin RBAC, object ownership, impersonation audit. |
| Moderation | Seller/card image reports, fraud queues, condition disputes, evidence and appeals. |
| Content | CMS blocks, SEO metadata, redirects, sitemap, schema markup and localization. |
| Analytics | Funnel events, attribution, conversion, search zero results and operational SLAs. |
| Reliability | Queues, retries, dead-letter handling, monitoring, backups and restore testing. |

## AI execution protocol (repository-first)

```text
ROLE: Senior full-stack auditor and implementation planner.
INPUTS: this markdown, repository, deployed preview, schema, API definitions, test suite.
RULES:
1. Do not assume a page exists because a similarly named component exists.
2. Inventory every public and private route; note dynamic segments and role restrictions.
3. For each inventory ID, find routes/components/APIs/tables/tests; include exact file paths.
4. Run the app and exercise representative journeys; do not infer functionality from JSX alone.
5. Output CSV with: id,title,benchmark,priority,status,existing_routes,components,
   api_endpoints,db_tables,test_files,evidence,missing_requirements,dependencies,
   complexity,estimate,acceptance_tests,implementation_ticket.
6. Group missing tasks by reusable foundations; avoid 1 new page per catalog SKU.
7. Propose migrations with rollback, API schemas, auth rules, UI states, tests and telemetry.
8. Flag unverified competitor claims and product decisions requiring approval.
9. Do not implement until the audit and dependency plan are approved.
10. After each implementation, rerun the affected journey and update the matrix.
```

## Additional verified TCGplayer references (official help)

- [Cart Optimizer](https://help.tcgplayer.com/hc/en-us/articles/201769673-How-does-the-Cart-Optimizer-work) — configurable printing/condition/set/rarity preferences and Direct/Verified/Any Seller alternatives.
- [Mass Entry](https://help.tcgplayer.com/hc/en-us/articles/360055768913-Getting-Started-With-Mass-Entry) — quantity, card name, set code and card number parsing; buy deck integration.
- [Searching and buying](https://help.tcgplayer.com/hc/en-us/articles/115015435287-How-can-I-search-for-products-and-place-an-order) — autocomplete, browse, detail pricing, seller offers, saved-for-later, checkout.
- [Seller pricing tools](https://help.tcgplayer.com/hc/en-us/articles/115002353707-Using-Our-Pricing-Tools) — channel-based mass repricing.
- [CSV inventory/pricing import-export](https://help.tcgplayer.com/hc/en-us/articles/115002358027-Importing-and-Exporting-CSVs-to-Mass-Update-Prices-and-Quantities).
- [Seller orders tab](https://help.tcgplayer.com/hc/en-us/articles/202094143-Navigating-Your-Orders-Tab) — pull sheets, packing slips, shipping export, bulk shipped status.
- [Seller shipping rates](https://help.tcgplayer.com/hc/en-us/articles/201358886-What-Should-I-Charge-for-Shipping) — product size-based rates.
- [Direct program](https://help.tcgplayer.com/hc/en-us/articles/201996857-Buying-from-TCGplayer-Direct) — consolidated fulfillment.

## Appendix — original compact inventory and source notes

# Trading Card Commerce Competitive Page Inventory & AI Build Specification

**Benchmarks:** [Card Kingdom](https://www.cardkingdom.com/) and [TCGplayer](https://www.tcgplayer.com/)  
**Prepared:** October 22, 2026  
**Purpose:** Compare an in-development trading-card website against a comprehensive reference taxonomy of page templates, workflows, supporting data, and operational tooling.  
**Important scope note:** This is a **page-type and capability audit**, not a verified URL-by-URL crawl of every live page. Publicly indexed pages and help documentation confirm many items; others are recommended templates inferred from the business model and marked **Validate**. Do not treat an inferred feature as an observed competitor feature. Pages behind authentication, dynamic JS, geo-specific experiences, and discontinued features require manual verification.

## 1. How to use this document

For each row in the inventory, record **Existing route**, **Status** (`Complete / Partial / Missing / Not applicable`), **Evidence / screenshot**, **Owner**, **Priority**, and **Ticket**. A page counts as *Complete* only if the route, data, UI states, user actions, security, SEO where relevant, accessibility, analytics, and back-office dependencies work. Different URLs using the same template are *not* different page types; different user jobs and workflows often *are*.

**Evidence notation:** `CK` = observed in Card Kingdom navigation or official support; `TCG` = observed in TCGplayer official pages/help; `BOTH` = evidenced at both or fundamental to both models; `VALIDATE` = sensible comparable page/workflow, not individually verified in research; `MODEL` = optional based on your business model. Some items are *features or application views*, rather than independently indexed public URLs.

**Priorities:** `P0` essential to sell products; `P1` core differentiating TCG functionality; `P2` growth/retention/content; `P3` advanced seller and enterprise operations. A single-inventory retailer can omit third-party seller features; a marketplace cannot.

## 2. Critical business-model difference

**Card Kingdom:** Retailer-first experience: owned inventory, curated Magic: The Gathering catalog, supplies, sealed product, grading, direct buylist (customers sell to the store), deck builder, special products. **TCGplayer:** Multi-seller marketplace: canonical catalog, seller-specific listings and conditions, seller feedback/storefronts, cart optimization, bulk entry, collection/pricing data, content/decks, seller onboarding and inventory/pricing/fulfillment tooling. **Do not copy marketplace seller complexity if you only operate a single merchant.** Conversely, do not mark marketplace parity achieved just because you have a single SKU product detail page.

## 3. Master page-template inventory

The **AI build instruction** in each row describes what an implementation agent must create *if the page is absent*. Each must include responsive layouts, empty/loading/error states, accessibility, telemetry, permissions, and tests unless explicitly unnecessary.

### A. Site shell, discovery and marketing

| ID | Page type / view | Benchmark | Priority | AI build instruction / acceptance criteria |
|---|---|---|---|---|
| A01 | Main storefront homepage | BOTH | P0 | Compose merchandising hero, game/category entry points, featured releases, promotions, trust/service blocks, search, SEO metadata; CMS-managed modules. |
| A02 | Game-specific landing page (MTG, Pokémon, Yu-Gi-Oh!, etc.) | TCG; CK MTG-focused | P0 | Route by game; display game-specific sets, singles/sealed/accessories, filters and editorial modules. |
| A03 | Global header, mega menu, mobile drawer | BOTH | P0 | Data-driven game/set/format/category menus, account/cart/buylist links, keyboard navigation. |
| A04 | Global search results | BOTH | P0 | Full-text search, spelling/synonyms, filters, sort, pagination, result counts, no-results suggestions. |
| A05 | Search autocomplete / suggestions | TCG | P1 | Debounced suggestions for products, sets, categories; keyboard controls and click analytics. TCG also exposes Articles/Decks shortcuts. |
| A06 | Search tabs: products, articles, decks | TCG | P2 | Unified query with separate tab schemas and filters; product-line selection can persist across tabs. |
| A07 | Advanced search | CK; TCG advanced deck search | P1 | Structured game-specific fields, saved URL parameters, filter combinations and clear-all. |
| A08 | Shop-all catalog landing | CK | P0 | Cross-category browse with hierarchical navigation and sort. |
| A09 | Category / subcategory listing | BOTH | P0 | Reusable product listing page with breadcrumbs, filters, stock, price and sorting. |
| A10 | Set / edition index A–Z | CK | P1 | Alphabetical searchable set directory with release date, game, era and product counts. |
| A11 | Set / expansion landing | BOTH | P0 | Set artwork, metadata, singles/sealed tabs, card grid, set filters, release status. |
| A12 | Format landing (Commander, Standard, Pioneer, Modern) | CK | P1 | Curated format navigation, relevant cards/decks and format-specific taxonomy. |
| A13 | Manufacturer / brand landing | CK supplies | P1 | Brand-specific category listings, logos and facets. |
| A14 | Featured collection / campaign landing | CK | P2 | CMS landing for themes such as Universes Beyond, Secret Lair, curated picks. |
| A15 | Deals / sale landing | CK | P1 | Promotional SKUs, original/discounted price, dates, inventory and exclusions. |
| A16 | Upcoming releases / preorder hub | CK | P1 | Release calendar, preorder products, cutoff dates, preorder policies. |
| A17 | New releases landing | CK | P1 | Latest sets and products by date/game. |
| A18 | Gift cards purchase page | CK | P2 | Denominations, recipient/delivery options, checkout integration. |
| A19 | Gift card redemption / balance flow | CK | P2 | Secure code validation, balance, redemption ledger and failure handling. |
| A20 | Store locations / in-person experience | VALIDATE | P2 | Only if physical locations exist: locations, hours, map, services, local SEO. |
| A21 | About / brand story | VALIDATE | P2 | Editorial CMS page, company mission, credibility and contact links. |
| A22 | Contact / support landing | BOTH support | P0 | Contact channels, topic selection, order context, response expectations. |
| A23 | Promotional landing / campaign URLs | VALIDATE | P2 | CMS campaign templates, UTMs, scheduling and conversion analytics. |
| A24 | 404 / 410 / error / maintenance | BOTH implicit | P0 | Branded recovery links, search, proper HTTP codes, error reporting. |
| A25 | Region, currency, language preferences | MODEL | P2 | Localize availability, tax/shipping, currency and legal text if international. |

### B. Catalog, card identity and product details

| ID | Page type / view | Benchmark | Priority | AI build instruction / acceptance criteria |
|---|---|---|---|---|
| B01 | Canonical card/product detail | BOTH | P0 | Unique product identity, card image, name, game, set, collector number, rarity, attributes, variants, stock, price, add-to-cart. |
| B02 | Variant/printing selector | BOTH | P0 | Different editions, foil/nonfoil, language, printing, art; stable variant IDs. |
| B03 | Condition-specific purchase selection | BOTH | P0 | NM/LP/MP/HP/damaged mapping, stock and price per condition; explain grades. |
| B04 | Marketplace seller-offer list | TCG | P0 if marketplace | Seller, condition, quantity, price, shipping, seller badges, feedback, filters and add-to-cart per listing. |
| B05 | Photo-specific / unique-item listing | TCG | P1 if marketplace | Actual card photos, unique item quantity, photo moderation, condition notes and authenticity flags. |
| B06 | Sealed product detail | BOTH | P0 | Box/pack/bundle specifics, configuration, preorder/release, stock and shipping constraints. |
| B07 | Accessories/supplies detail | BOTH | P0 | Brand, dimensions, colors, compatibility, gallery, variants and fulfillment. |
| B08 | Graded / collectible premium detail | CK | P1 | Grading company, numeric grade, certification ID, images, provenance and one-of-one stock. |
| B09 | Bundled / curated deck product detail | CK | P1 | Deck contents, playstyle, power level, substitution policy, decklist and inventory. |
| B10 | Complete set / collection product detail | CK | P1 | Contents/completeness, edition, condition rules, pricing and shipping. |
| B11 | Product image gallery / zoom | BOTH implicit | P0 | High-resolution front/back images, alternate printings, accessible zoom and fallbacks. |
| B12 | Product price guide / market data view | TCG | P1 | Market/low/mid/high prices and timestamp, price-source disclosure, time-series chart if licensed data available. |
| B13 | Product inventory unavailable / restock state | VALIDATE | P1 | Out-of-stock UX, related products, optional notifications and search-engine handling. |
| B14 | Product recommendations / related cards | MODEL | P2 | Same set, alternative printings, commonly purchased accessories, personalized modules with safe fallback. |
| B15 | Card rules / metadata panel | MODEL | P1 | Mana cost, colors, type, oracle text, legality, identifiers, cross-set printings; source/licensing. |
| B16 | Price-history chart/detail | TCG pricing ecosystem | P2 | Historical series, date selector, source attribution, caching and unavailable-data state. |
| B17 | Product Q&A / reviews | VALIDATE | P3 | Only where supported: moderation, anti-spam, ratings and structured data. |
| B18 | Product comparison view | MODEL | P3 | Compare editions, conditions, offers and landed prices. |

### C. Cart, checkout and post-purchase

| ID | Page type / view | Benchmark | Priority | AI build instruction / acceptance criteria |
|---|---|---|---|---|
| C01 | Mini cart / cart drawer | BOTH | P0 | Line items, quantity changes, totals, checkout CTA, stock errors. |
| C02 | Full cart page | BOTH | P0 | Edit/remove, shipping estimate, coupons, seller grouping if marketplace, stock revalidation. |
| C03 | Cart optimizer | TCG | P1 if marketplace | Optimize sellers/shipments/landed cost subject to conditions, availability and buyer preferences; explain tradeoffs. |
| C04 | Mass-entry shopping list | TCG | P1 | Paste card names/quantities, match canonical catalog, disambiguate printings, add many items to cart. |
| C05 | Guest / login checkout entry | BOTH | P0 | Guest path, login, registration, secure return to checkout. |
| C06 | Shipping address checkout step | BOTH | P0 | Address validation, multiple addresses, restrictions and international fields. |
| C07 | Shipping options step | BOTH | P0 | Rate calculation, delivery estimates, seller-specific fulfillment, threshold messaging. |
| C08 | Payment step | BOTH | P0 | PCI-compliant payment provider, wallets, gift/store credit, taxes and authorization. |
| C09 | Order review / place order | BOTH | P0 | Final totals, policies, stock lock, idempotent submission and error recovery. |
| C10 | Order confirmation / receipt | BOTH | P0 | Order ID, items, estimated fulfillment, email receipt and analytics event. |
| C11 | Order detail / status | BOTH | P0 | Payment, picking, shipped, tracking, delivery, cancellation/return eligibility. |
| C12 | Order history list | BOTH support evidence | P0 | Search/filter orders, reorder/view details, pagination. |
| C13 | Tracking / shipment detail | BOTH support evidence | P0 | Carrier events, tracking links, multi-package support, exceptions. |
| C14 | Cancel / modify order flow | CK support; TCG support model | P1 | Eligibility by fulfillment state, inventory restoration and notification. |
| C15 | Return / refund request | BOTH support model | P1 | Reason, items, photos, RMA, policy checks, refund method and statuses. |
| C16 | Dispute / missing/damaged item flow | BOTH support model | P1 | Structured evidence intake, case tracking, support routing. |
| C17 | Tax, customs and shipping estimate explainer | BOTH support model | P1 | Explain calculations and regional rules, avoid hard-coded estimates. |
| C18 | Saved cart / wishlist | VALIDATE | P2 | Persistent items and variants, stock change warnings and privacy controls. |

### D. Account, identity and customer self-service

| ID | Page type / view | Benchmark | Priority | AI build instruction / acceptance criteria |
|---|---|---|---|---|
| D01 | Register | BOTH | P0 | Verification, bot controls, terms acceptance and duplicate account handling. |
| D02 | Sign in / sign out | BOTH | P0 | Secure sessions, rate limiting, MFA support, redirect handling. |
| D03 | Forgot/reset password | BOTH | P0 | Expiring one-use token, neutral responses, session revocation. |
| D04 | Customer dashboard | BOTH | P1 | Orders, selling status, store credit, account shortcuts. |
| D05 | Profile/contact details | BOTH | P0 | Update name/email/phone with verification and audit logs. |
| D06 | Address book | BOTH | P0 | Add/edit/default/delete with validation. |
| D07 | Saved payment methods | MODEL | P1 | Tokenized PSP methods, never store raw PAN. |
| D08 | Preferences / email subscriptions | MODEL | P2 | Marketing consent, notifications, unsubscribe and consent history. |
| D09 | Account security | MODEL | P1 | Password change, sessions, MFA and device review. |
| D10 | Account deletion / privacy requests | MODEL | P1 | Export/delete request workflow, legal retention exceptions. |
| D11 | Store credit / gift balance ledger | CK selling/payment | P1 | Credit history, balance and checkout application. |
| D12 | Sales-to-store history | CK | P1 | Submitted buylist orders, grading adjustments, payment statuses. |
| D13 | Seller feedback given / received | TCG | P1 if marketplace | Feedback submission, moderation, seller response and policy enforcement. |

### E. Sell cards to retailer / buylist (Card Kingdom-style)

| ID | Page type / view | Benchmark | Priority | AI build instruction / acceptance criteria |
|---|---|---|---|---|
| E01 | Sell-to-us landing | CK | P1 | Value proposition, steps, eligibility, payment choices and CTA. |
| E02 | How selling works | CK | P1 | Submission, packing, shipping, grading, approval and payment timeline. |
| E03 | Searchable singles/foils buylist | CK | P1 | Search by name/set, buy prices, wanted quantity, variant/condition, add to sell cart. |
| E04 | Sealed/complete-set buylist | CK | P1 | Separate acceptance rules, product search, offered price and quantity. |
| E05 | CSV buylist import | CK | P1 | Upload, parse, normalize identifiers, fuzzy-match, resolve errors and show quote. |
| E06 | Bulk collection intake / inquiry | CK | P2 | Qualification form, images, approximate value, approval workflow; current CK bulk purchasing may be paused. |
| E07 | Sell cart / quote review | CK | P1 | Offered estimate, quantity, conditions, warnings, expiration and submit. |
| E08 | Sell order checkout / submission | CK | P1 | Address, payout choice, declaration, quote ID and shipping instructions. |
| E09 | Packing / shipping instructions | CK | P1 | Checklist, labels/addresses, deadline and order-number requirement. |
| E10 | Card grading guide | CK | P1 | Condition definitions, photos, adjustment percentages and dispute policy. |
| E11 | Buylist status tracker | CK | P1 | Created, shipped, received, grading, adjustment, approved, paid/returned. |
| E12 | Grade adjustment review | CK workflow | P1 | Line-item original vs assessed grade and revised payout; accept/dispute policy. |
| E13 | Payout / store-credit selection | CK | P1 | Payment method, incentives, ledger, tax/identity compliance where needed. |
| E14 | Buylist FAQs and policy | CK | P1 | Shipping risk, deadlines, excluded items, payment, rejected cards. |
| E15 | Internal buylist valuation rules | CK operational inference | P1 | Admin demand caps, buy-price updates, grade modifiers, fraud checks and audit. |

### F. Marketplace sellers and storefronts (TCGplayer-style)

| ID | Page type / view | Benchmark | Priority | AI build instruction / acceptance criteria |
|---|---|---|---|---|
| F01 | Sell-with-us marketing landing | TCG | P1 if marketplace | Seller benefits, tools, fees, onboarding CTA and trust. |
| F02 | Seller registration / verification | TCG | P0 if marketplace | Identity, tax, payout, policies, risk screening and onboarding status. |
| F03 | Seller storefront | TCG | P0 if marketplace | Seller inventory, branding, policies, rating, filters and follow/contact if supported. |
| F04 | Seller directory / search | TCG seller search evidence | P2 | Search sellers, ratings, badges and storefront links. |
| F05 | Seller ratings / feedback detail | TCG | P1 | Reviews, response, aggregate scores, dispute and abuse handling. |
| F06 | Seller portal dashboard | TCG | P0 if marketplace | KPIs, action queues, alerts and links to orders/inventory. |
| F07 | Seller inventory catalog/search | TCG | P0 if marketplace | Filter by product, set, condition, printing, quantity, price, listing type. |
| F08 | Create/edit individual listing | TCG | P0 if marketplace | Catalog match, condition, quantity, price, shipping, photos where allowed. |
| F09 | Bulk CSV inventory import/export | TCG | P1 | Template, schema validation, dry run, partial errors, versioned export. |
| F10 | Bulk pricing / channel pricing | TCG | P1 | Apply market-based pricing across selected channels with confirmation and logs. |
| F11 | Staged vs live inventory | TCG | P1 | Draft changes, preview, publish batch, conflicts, rollback and permissions. |
| F12 | Seller pricing rules / repricing | TCG | P2 | Floors, ceilings, market anchors, schedules, exception handling. |
| F13 | Seller orders queue | TCG | P0 if marketplace | Status tabs, SLA timers, bulk actions and order details. |
| F14 | Seller order detail / fulfillment | TCG | P0 if marketplace | Pick/pack, labels, tracking, refunds, customer communications. |
| F15 | Seller shipping settings | TCG | P0 if marketplace | Shipping matrix, countries, thresholds, rates, handling time. |
| F16 | Seller return/refund/dispute console | TCG | P1 | Case workflows, policy enforcement, evidence, refund reconciliation. |
| F17 | Seller payments/payouts | TCG | P0 if marketplace | Balance, holds, payout schedule, fees, reconciliation and tax reports. |
| F18 | Seller fees/commissions explainer | TCG | P1 | Tier/channel fees, worked examples and policy updates. |
| F19 | Seller analytics / sales reports | TCG | P1 | Revenue, orders, conversion, sell-through, fees, inventory aging and exports. |
| F20 | Seller account/store settings | TCG | P1 | Branding, policies, users, notifications and billing. |
| F21 | Seller badges / eligibility | TCG | P2 | Verified, Gold Star, certified hobby, program qualification and display. |
| F22 | Seller promotional tools | MODEL | P2 | Discounts/campaigns, eligibility and performance; verify competitor implementation. |
| F23 | Direct/managed fulfillment program landing | TCG | P2 | Benefits, fees, eligibility, onboarding and FAQs. |
| F24 | Direct fulfillment operational console | TCG | P3 | Inbound shipments, reconciliation, exceptions, program orders and reimbursements. |
| F25 | Storefront Pro / in-store kiosk buylist | TCG Pro | P3 | Store-specific buylist, filters, CSV/print and in-store workflows. |
| F26 | Seller integrations / API access | TCG | P3 | Developer keys, docs, limits, webhooks, credentials and usage. |
| F27 | Robotics/scanning/listing solution pages | TCG | P3 | Product marketing and integration for inventory digitization tools. |
| F28 | Seller support / policy hub | TCG | P1 | Topic-indexed onboarding, pricing, shipping, photo listings, special programs. |

### G. Decks, collection, prices and editorial

| ID | Page type / view | Benchmark | Priority | AI build instruction / acceptance criteria |
|---|---|---|---|---|
| G01 | Deck builder workspace | CK | P1 | Add/remove cards, quantities, zones (main/side/commander), validation, autosave, share/export and buy deck. |
| G02 | Public deck detail | TCG content/decks | P2 | Decklist, format, author, legality, estimated cost, card links and bulk purchase. |
| G03 | Deck discovery/search | TCG | P2 | Filters by game, format, archetype, author, date; pagination. |
| G04 | Advanced deck search | TCG | P2 | Game-specific filters, card inclusion, format and deck characteristics. |
| G05 | Deck import/export | MODEL | P2 | Text/CSV/common deck formats, parse errors, edition mapping and share links. |
| G06 | Deck analysis / statistics | MODEL | P2 | Curve, colors, types, price, legality and missing cards. |
| G07 | Collection tracker dashboard | TCG historical navigation | P2 | Inventory/owned cards, value totals, watchlists, import/export; **verify current availability**. |
| G08 | Collection item/list detail | MODEL | P2 | Quantity, condition, printing, purchase price, market value and privacy. |
| G09 | Collection CSV/scanner import | MODEL | P2 | Canonical matching, dedupe, correction queue and progress. |
| G10 | Price guide index | TCG historical navigation | P2 | Game/set/rarity filters, price table and source/date. |
| G11 | Article/content homepage | TCG | P2 | Editorial hubs, featured content, game/topic taxonomy, search. |
| G12 | Article category/tag/author archive | TCG | P2 | Faceted lists, author bios, related content and SEO pagination. |
| G13 | Article detail | TCG | P2 | Rich text, card embeds, deck embeds, author/date, schema and related products. |
| G14 | Buying guides / strategy content | TCG | P2 | Long-form guides with commerce links and editorial governance. |
| G15 | Event/tournament results | TCG historical deck search (changed) | P3 | Only if needed; **current TCG search FAQ says deck results no longer show events/tournament results**. |
| G16 | Community / newsletter signup | MODEL | P2 | Opt-in forms, confirmation, preference center and unsubscribe. |

### H. Trust, policies, support and legal

| ID | Page type / view | Benchmark | Priority | AI build instruction / acceptance criteria |
|---|---|---|---|---|
| H01 | Help center home | BOTH | P0 | Search, top questions, category navigation and contact escalation. |
| H02 | Help category / FAQ index | BOTH | P0 | Topic hierarchy, article cards, breadcrumbs and search. |
| H03 | Individual support article | BOTH | P0 | Rich content, updated timestamp, feedback, related articles. |
| H04 | Shipping rates / destinations | CK | P0 | Domestic/international, thresholds, PO boxes, restrictions and delivery times. |
| H05 | Returns / refunds policy | BOTH | P0 | Eligibility, windows, condition exceptions, process and contact. |
| H06 | Condition grading policy | CK; TCG seller listing policies | P1 | Photos/examples, grading definitions, dispute rules. |
| H07 | Buyer protection / safeguard | TCG | P1 if marketplace | Coverage, exceptions, claims, seller obligations. |
| H08 | Seller policies / conduct | TCG | P1 if marketplace | Listings, prohibited goods, shipping SLAs, feedback, enforcement. |
| H09 | Privacy policy | BOTH | P0 | Data collection, processors, rights, retention and contact. |
| H10 | Terms of service | BOTH | P0 | Buyer/seller terms, legal jurisdiction and versioning. |
| H11 | Cookie preferences / consent | MODEL | P1 | Region-aware consent, scripts gating and auditable preference record. |
| H12 | Accessibility statement | TCG historical navigation | P2 | Accessibility commitment and reporting channel. |
| H13 | Intellectual property / DMCA | MODEL | P2 | Notice procedure, card imagery licensing and takedown process. |
| H14 | Fraud / counterfeit / authenticity policy | MODEL | P1 | Counterfeit handling, reporting and refund workflow. |
| H15 | Contact ticket submission | BOTH support | P1 | Auth/guest ticket, order references, attachments, confirmation. |
| H16 | Support case status | MODEL | P2 | User-visible timeline, updates and evidence uploads. |

### I. Internal admin pages required to power the public pages

These are **build dependencies**, not claims that competitors expose these URLs publicly.

| ID | Admin / operations view | Priority | AI build instruction / acceptance criteria |
|---|---|---|---|
| I01 | Product information management (PIM) | P0 | Canonical games, sets, products, printings, variants, identifiers and media. |
| I02 | Inventory/stock management | P0 | Warehouse bins, condition-specific quantities, reservations and adjustments. |
| I03 | Pricing management | P0 | Retail price rules, promos, margin floors and audit trails. |
| I04 | Order management | P0 | Payments, picking, packing, shipment, cancellation and returns. |
| I05 | Customer/support CRM | P1 | Profiles, orders, tickets, credits and access logs. |
| I06 | CMS and merchandising | P1 | Homepage, campaigns, articles, menus, scheduling and preview. |
| I07 | Search/index management | P1 | Synonyms, ranking, redirects, zero-result reports and reindex. |
| I08 | Buylist processing/grading | P1 if buylist | Intake, inspect, regrade, revise quotes, approve and payout. |
| I09 | Seller moderation/compliance | P0 if marketplace | KYC, listing review, counterfeit detection, sanctions and enforcement. |
| I10 | Settlement/ledger/reconciliation | P0 if marketplace | Double-entry money movement, fees, holds, refunds and payouts. |
| I11 | Content moderation | P2 | Photos, reviews, articles, user decks, abuse queues. |
| I12 | Promotion/coupon management | P1 | Rules, eligibility, usage limits, start/end dates, exclusions. |
| I13 | Analytics/reporting dashboard | P1 | Funnel, GMV/revenue, search conversion, out-of-stock, returns and margin. |
| I14 | Roles/permissions/audit logs | P0 | Least privilege, admin MFA, immutable change logs and approvals. |
| I15 | Integration monitoring | P1 | PSP, carriers, tax, catalog imports, emails, retries and dead-letter queues. |
| I16 | Feature flags / experimentation | P2 | Controlled rollout, segmentation, exposure and rollback. |

## 4. Shared UI components to compare separately

Check for **mega menu; global search/autocomplete; breadcrumbs; product card; listing/offer row; card hover preview; condition badge; foil/variant selector; stock badge; set icon; rarity symbol; seller badge; seller score; price trend; filter sidebar/drawer; sort control; pagination/infinite scroll; quantity selector; cart badge; shipping estimator; promotion banner; empty state; skeleton loader; toast; validation errors; authentication modal; image zoom; decklist row; CSV upload preview; support widget; cookie manager; footer; mobile sticky add-to-cart; accessible dialogs; and print/share controls.** Components can exist without the corresponding end-to-end page working.

## 5. Domain model an AI implementation needs

| Entity | Essential fields / relationships |
|---|---|
| Game | ID, name, aliases, taxonomy, supported formats. |
| Set/edition | ID, game ID, code, release date, type, symbol, parent set, preorder state. |
| Canonical card | ID, game, name, rules text, attributes, image references, legality. |
| Printing/product | ID, canonical card ID, set, collector number, rarity, art, language, foil treatment, external IDs. |
| SKU/variant | Product ID, condition, finish, language, grade, sealed configuration, barcode. |
| Inventory | SKU, warehouse/seller, available, reserved, incoming, bin, updated time. |
| Price | SKU/offer, currency, retail price, buy price, market benchmark, timestamp, promotion. |
| Seller | ID, verification, policies, shipping matrix, ratings, payout status. |
| Offer/listing | Seller ID, SKU, price, condition, quantity, photos, shipping eligibility, status. |
| Customer | Identity, roles, addresses, preferences, privacy consent. |
| Cart/order | Line items, exact variant/offer, price snapshot, tax, shipping, payment, status events. |
| Shipment | Order, seller/warehouse, carrier, tracking, packages, fulfillment events. |
| Buylist quote | Customer, lines, quoted price, received grade, adjustment, expiration, payout. |
| Deck | Owner, format, zones, card quantities, printing preferences, visibility. |
| Collection | Owner, card printings, quantities, conditions, acquisition price, visibility. |
| Content | Slug, type, author, game, tags, product/deck embeds, SEO, publish state. |
| Support case | Customer/order/seller, category, evidence, messages, status and SLA. |
| Ledger event | Payment, capture, refund, store credit, commission, payout, reconciliation ID. |

**Hard requirements:** Canonical identity must distinguish card *name* from *printing* from *sellable variant* from *seller offer*. Prevent overselling with atomic reservations. Store money in integer minor units, with currency. Preserve pricing snapshots on orders. Enforce per-role access and tenant isolation. Maintain a full status history for orders, buylists and payouts. Do not fabricate market prices or card attributes with an LLM; import licensed/authorized structured data and surface provenance.

## 6. AI build workflow for every missing page

1. **Discover existing code:** Inventory routes, UI components, database schema, APIs, feature flags, test suites, design tokens, SEO conventions and role permissions. Map every row above to existing code; mark `Missing`, `Partial`, `Complete`, `N/A` with evidence.
2. **Write a page contract:** Route pattern, page purpose, actors/roles, data dependencies, SEO policy, interactions, validations, states, responsive behavior, accessibility, analytics and acceptance tests. Distinguish public indexable pages from private/noindex workflows.
3. **Model the data:** Reuse existing canonical entities. Add schema migrations, indexes, referential integrity, provenance and audit logs. Do not create one-off fake product arrays as production data.
4. **Implement backend and services:** Typed APIs, authentication/authorization, pagination, search, pricing, inventory, transactional writes, idempotency, error codes and rate limits. Integrate payments/carriers only via authorized providers and test environments.
5. **Implement frontend:** Reuse design system, consistent navigation, filters and card widgets. Build desktop/mobile layouts, keyboard support, image alt text, focus management and meaningful loading/error/empty states.
6. **Add admin workflows:** Every editable or stateful public page needs an operator workflow to populate, moderate, correct and audit its data.
7. **Add SEO/content:** Canonicals, titles, descriptions, schema.org Product/BreadcrumbList/Article where valid, XML sitemaps, internal links, redirects, robots rules, duplicate-variant strategy and image licensing checks.
8. **Instrument:** Page view, search query, filter use, product impression, add-to-cart, checkout, purchase, buylist submission, seller listing and failures. Avoid sensitive-data leakage.
9. **Test:** Unit, integration, API contract, E2E happy/error paths, accessibility, performance, security, concurrency, payment idempotency and mobile screenshots.
10. **Release safely:** Seed with real validated catalog data, deploy behind flag, run smoke tests, verify indexing and monitor errors/conversion. Mark complete only after acceptance evidence.

### Universal page contract (copy into each build ticket)

```yaml
page_id: B01
name: Canonical product detail
route: /games/:game/sets/:set/products/:slug
status: Missing # Missing | Partial | Complete | N/A
benchmark: [CardKingdom, TCGplayer]
priority: P0
roles: [guest, customer]
indexable: true
source_of_truth: [product_catalog, inventory, pricing]
api_contracts: [GET /api/products/:id, POST /api/cart/items]
required_components: [breadcrumbs, gallery, variant_selector, condition_selector, price, availability, add_to_cart]
states: [loading, ready, unavailable, not_found, error]
analytics: [view_item, select_variant, add_to_cart]
security: [validate_variant, reserve_inventory, rate_limit]
acceptance:
  - Correct product, printing, condition and stock are shown
  - Variant change updates price and inventory without mismatched identity
  - Add-to-cart prevents oversell and reports useful errors
  - Mobile and keyboard navigation work
  - Canonical URL, metadata and structured data validate
  - E2E tests pass against seeded catalog
existing_route: null
owner: null
ticket: null
```

## 7. Gap-scoring methodology

For each row, score: **0 absent; 1 placeholder/static mock; 2 functional UI but missing integrations or key states; 3 functional end-to-end; 4 production-ready with monitoring, tests, admin, accessibility and SEO where relevant.** Set `N/A` explicitly rather than treating as missing. Calculate `Weighted completion = sum(score / 4 × priority weight) / sum(priority weight for applicable rows)`, with weights `P0=5, P1=3, P2=2, P3=1`. Report separate scores for **Shopper**, **Buylist**, **Marketplace Seller**, **Content/Decks**, **Support**, and **Operations**. Do not hide a missing checkout behind a high score from dozens of article templates.

### Suggested CSV schema for automated site-to-spec comparison

```csv
id,section,page_type,benchmark,priority,applicable,status,score,existing_url,route_file,api_endpoint,data_source,missing_components,missing_workflows,seo_gap,a11y_gap,tests_gap,owner,ticket,evidence,notes
B01,Catalog,Product detail,BOTH,P0,yes,Partial,2,/cards/example,src/pages/Product.tsx,/api/products/:id,products,"condition selector","inventory reservation",yes,yes,yes,,,,
```

### Repository audit prompts for an AI coding agent

**Phase 1 — inventory only:** “Read this markdown and inspect the repository without changing files. List all routes and route patterns, templates, user roles, API endpoints, database tables and reusable components. Match each inventory ID to concrete file paths and URLs. For each item mark Complete/Partial/Missing/N/A with evidence. Never infer that a workflow works merely from a route name or UI mock. Output a gap CSV and executive summary grouped by priority.”

**Phase 2 — validate workflows:** “For every Partial/Complete item, run the app and test the primary user journey, edge cases, mobile layout, auth, inventory updates, errors and analytics. Record screenshots and reproducible findings. Downgrade unsupported claims.”

**Phase 3 — implementation:** “Select the highest-priority Missing item with its prerequisite data/services. Propose the smallest coherent implementation plan and migrations. Implement production-quality frontend, backend, admin controls and tests using the existing architecture. Do not invent card data, market prices, seller ratings, or third-party credentials. Demonstrate acceptance criteria and update the gap CSV.”

**Phase 4 — regression:** “Run end-to-end buyer, buylist and/or seller workflows after each release; test inventory concurrency, payments, refunds, variant identity, seller isolation, sitemap and accessibility. Recompute weighted coverage.”

## 8. Recommended implementation order

**Milestone 1 — storefront viability:** A01–A04, A08–A11, B01–B03, B06–B07, C01–C02, C05–C13, D01–D03, D05–D06, H01–H05, H09–H10, I01–I04, I14. **Milestone 2 — trading-card parity:** A07, A10, B08–B09, B15, E01–E14 if buying cards, G01 if deck building, better search, bulk entry and condition/printing UX. **Milestone 3 — marketplace parity (only if needed):** B04–B05, F01–F20, C03, seller settlement, seller feedback and trust. **Milestone 4 — growth:** G02–G14, campaign pages, personalization, collection tracking, pricing analytics. **Milestone 5 — enterprise:** advanced seller programs, integrations, fulfillment, automation and operations dashboards.

## 9. Competitor-specific observations and caveats

- Card Kingdom's public navigation explicitly includes **Shop All Singles, Shop All Sealed, Advanced Search, Deck Builder, MTG Editions A–Z, format links, Battle Decks, Pure Bulk, Rookie Decks, Tokens, graded sets, selling singles/foils, selling sealed/sets, selling collections, CSV import, deals, gift cards, supplies, apparel and curated collections**. Some navigation labels represent category pages rather than unique templates.
- Card Kingdom's official selling instructions confirm **buylist search by edition/keyword, sell-cart checkout, condition-based repricing, packing instructions, sealed buylist, collection approval and CSV import**. Their guidance explicitly notes that **bulk purchasing is paused** at the time indexed; do not assume every menu label denotes an active intake program.
- Card Kingdom's support knowledge base exposes distinct groups for **shipping, website/accounts, buying, selling, rates, returns and order status**.
- TCGplayer's official search FAQ confirms **Products, Articles and Decks search tabs**, content migration to `/content`, and deck search differences. This is especially important when evaluating old Infinite URLs or screenshots.
- TCGplayer's official seller pages/documentation confirm **seller onboarding, storefronts, feedback, individual and sealed listings, listings with photos, pricing, CSV import/export, staged/live inventory, shipping, international orders, seller programs, Direct fulfillment and seller tools**.
- Historical navigation mentions **Collection Tracker, Price Guide, Cart Optimizer and Mass Entry**; check current live accessibility and product status before promising exact parity. A feature may exist as an authenticated tool, legacy path or modified flow.
- **Not verified in this audit:** exact checkout steps/screens, every authentication-only page, exact seller portal route structure, current live prices, all supported games, complete legal footer, regional variations, and whether each historical tool is still offered. Treat the inventory as a robust comparison checklist, not proof of current live feature availability.

## 10. Primary research sources

1. [Card Kingdom public catalog/navigation](https://www.cardkingdom.com/index.php?category_id=110066&main=catalog)
2. [Card Kingdom — How to sell](https://www.cardkingdom.com/purchasing/how_to_sell)
3. [Card Kingdom support knowledge base](https://cardkingdom.freshdesk.com/support/home)
4. [TCGplayer — Search and content site updates FAQ](https://help.tcgplayer.com/hc/en-us/articles/31288542069527-Search-and-Content-Site-Updates-FAQs)
5. [TCGplayer — Start Selling help topics](https://help.tcgplayer.com/hc/en-us/categories/115000529487-Start-Selling)
6. [TCGplayer — Pricing tools, staged inventory, CSV](https://help.tcgplayer.com/hc/en-us/articles/115002353707-Using-Our-Pricing-Tools)
7. [TCGplayer — Seller marketing and tools](https://seller.tcgplayer.com/)
8. [TCGplayer — Pro buylist/kiosk](https://help.tcgplayer.com/hc/en-us/articles/115016050147-Buylist-on-TCGplayer-Pro-Websites-and-Kiosk)
9. [TCGplayer historical seller search/navigation](https://store.tcgplayer.com/sellerfeedback)

**Maintenance next step:** Continue the repository audit in priority order. For each
newly audited row, add exact route/component/API/test evidence to the snapshot near
the top of this file, retain `Unverified` when the primary journey has not been
exercised, and update the implementation status only after the stated completion
proof exists.
