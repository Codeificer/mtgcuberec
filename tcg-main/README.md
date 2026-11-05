# TCGRec

Standalone multi-game discovery website inspired by the visual brief in
[`../tcgrec.md`](../tcgrec.md). Product content stays independent from
`mtg-main`; native TCGRec account pages use the shared `@repo/mtg-auth` package
and MTGCubeRec's passwordless account service so both sites use the same users
and session.

The homepage hero uses the decorative static vector asset at
`public/images/tcgrec-hero-cards.svg`. Its card cluster remains on the right at
desktop, tablet, and mobile widths while the existing hero content and controls
retain their original layout. TCGRec admin's `/content` page can select up to
three exact Magic printings for the right, center, and lower front-card slots.
Those catalog images are clipped over the SVG's existing transforms; unfilled
slots continue to show the original vector faces.

The homepage also exposes the labeled `tcgrec_homepage_banner` advertising slot
immediately below the hero. TCGRec admin's `/advertising` page can create
catalog-backed shop creatives across eight card arrangements (single spotlight,
two-card duo, three-card fan, featured trio, four-card stack, four-card shelf,
five-card arc, and six-card grid), plus three non-card product arrangements: a
flexible one-to-three-item gallery, a single-product spotlight, and a three-item
mosaic with one hero product. Product galleries accept named secure image URLs
for sealed product, accessories, apparel, supplies, or other merchandise. The admin can
assign one active, browser-safe uploaded or structured image ad from the shared
library to that slot. Shop creatives carry the shop name, logo, headline,
destination, and selected artwork; the whole ad is the sponsored shop link.
With no compatible placement, the site falls back to the TCGRec Shop house ad
and its local `public/ads/tcgrec-gear-house-ad.webp` artwork. Existing saved
card creatives remain compatible, and TCGRec never renders raw HTML or script
ad units.

## Local development

From the repository root, TCGRec starts with the rest of the workspace:

```bash
npm run dev
```

To run only TCGRec:

```bash
cd tcg-main
npm run dev
```

Open <http://localhost:3003>.

### HTTPS for phone camera development

Continuous card scanning uses `getUserMedia`, so a phone must open TCGRec through
a trusted HTTPS origin. Stop any existing root development stack and run this
from the repository root:

```bash
npm run dev:https
```

The runner selects a private LAN IPv4 address, creates a certificate covering
that address plus localhost, binds TCGRec to all interfaces, sets
`TCGREC_PUBLIC_URL` for scan QR codes, and prints both the phone URL and the CA
certificate path. To select a different active network interface, use for
example `TCGREC_DEV_HOST=10.0.0.113 npm run dev:https`. The selected address must
be a private IPv4 address reachable by the phone.

The first run may ask for the Mac administrator password while Next.js installs
its local development CA. Transfer `tcg-main/certificates/tcgrec-dev-root-ca.crt`
to the phone and install it once. On iPhone, also enable full trust under
**Settings → General → About → Certificate Trust Settings**. Android certificate
menus vary by vendor; on Pixel, use **Settings → Security & privacy → More
security settings → Encryption & credentials → Install a certificate**. Then
open the printed `https://<LAN-IP>:3003` address. Remove the development CA from
the phone when it is no longer needed.

For a smaller stack, `npm run dev:shop:https` and `npm run dev:all:https` use the
same HTTPS setup. Running `npm run dev:https -w tcg-main` starts only TCGRec and
assumes its database, account service, and card catalog dependencies are already
available.

TCGRec renders `/auth/signin` and `/auth/signup` locally on port 3003. Its
server-side OTP and session routes use `@repo/mtg-auth` to call MTGCubeRec on
port 3001, forwarding the shared cookie so the navigation can recognize the same
account without creating a second auth authority. Set `MTGCUBEREC_URL` when that account service uses a
different origin. That value is server-only: TCGRec browser navigation and auth
callbacks always remain on the TCGRec origin.

Individual game hubs use readable root-level slugs such as `/pokemon-tcg`; old
`/games/<slug>` paths redirect to those canonical routes. TCGRec owns its local
Magic landing at `/magic-the-gathering`; it never redirects that page to port 3001. `/magic` and `/mtg/*` rewrite to that same local implementation without
creating a duplicate page. The common misspelling `/magtic-the-gathering/*`
redirects to the canonical Magic route while preserving the remaining path and
query. Game-specific tools extend the active game slug with a real route, such as
`/magic-the-gathering/shop` or `/pokemon-tcg/deck-builder`. Query parameters are
used only for search and filter state. Legacy tool URLs containing `?game=...`
permanently redirect to the canonical game-first path while preserving valid
search parameters. The generic `/cards` route uses the server-only TCG API
adapter to search card identity, printing metadata, and images across all six
supported games and presents game selectors. Provider prices and listing counts
are discarded; displayed costs come only from active TCGRec seller offers. It
never exposes
Magic-only filters. The generic `/deck-builder`, `/recommendations`, `/articles`,
`/shop`, and `/shopping-list` routes use their page implementations without an
active game filter. Contextual shopping lists use routes such as
`/magic-the-gathering/shopping-list`.

Paid and owned campaigns can use the focused persona destinations at
`/for/collectors` and `/for/deck-builders`. The dedicated seller acquisition
page lives at `/sellers` and sends new accounts through the native email-code
signup before returning them to the `/sell` workspace. The former
`/for/sellers` campaign URL permanently redirects to that canonical page. These
pages preserve the product's current browser-storage, reference-price, and
sandbox-payment boundaries.

The indexable `/buyers` landing connects the public deck builder,
recommendation preview, exact-printing shopping list, and internal Shop into a
single buyer journey. It distinguishes catalog reference prices from live
TCGRec seller offers and keeps unavailable cards useful in the browser-local
shopping list instead of implying that every recommended card can be purchased.

Signed-in members can open `/referrals` to receive one permanent personal invite
at `/refer/<code>`, copy it, use the native share sheet, and review total visits,
unique visitors, and new-account conversions. The public invite page introduces
TCGRec before local passwordless signup. It stores one opaque httpOnly first-party
cookie for up to 30 days and the database retains only its hash; conversion is
recorded only when the referred visitor creates a genuinely new account after the
visit. Existing accounts, self-referrals, and repeat verification do not count,
and the referrer never receives the new member's identity.

## CMS-managed pages

About, Contact, Privacy, and Terms read their introductions and summary sections
from the same Strapi v5 service used by MTGCubeRec. Privacy and Terms add
code-backed operational disclosures so the legal pages continue to match the
features that are actually running. Configure `STRAPI_URL` and
`STRAPI_API_TOKEN` in `tcg-main/.env.local`; the token is only read by the
server. `TCGREC_CMS_PAGE_COLLECTION` can override the default `site-pages`
collection API ID.

Published landing entries render at `/{game-slug}/features/{slug}` through
release, affiliate, editorial, collection, campaign, event, guide, and deck
visual templates. Templates accept ordered copy, card-group, feature-grid,
profile, quote, timeline, FAQ, internal-link, and callout blocks. A card-group
stores exact Scryfall printing UUIDs; TCGRec resolves current catalog data and
live internal-seller offers server-side and attaches the existing exact-offer
cart control. Affiliate adds carry a validated first-party code through the cart
onto the marketplace order line, with an on-page disclosure and no change to
offer ranking. The CMS never owns prices or offer IDs. See
`docs/TCGREC_CMS_LANDING_PAGES.md` for the Strapi field contract.

Each entry is selected by `slug` and supports `eyebrow`, `title`,
`description`, `seoTitle`, `seoDescription`, and a repeatable `sections`
component containing `title` and `body`. Publish entries with the slugs
`about`, `contact`, `privacy`, or `terms`. If Strapi is unavailable, missing,
or returns malformed fields, TCGRec renders its reviewed local fallback copy.

The Contact page combines that CMS-managed introduction with a working contact
form. `EMAIL_SERVER` supplies the SMTP connection string, `EMAIL_FROM` controls
the sender, and `CONTACT_EMAIL` controls the destination. When SMTP is not
configured, local development accepts the submission without delivering email,
matching MTGCubeRec's development behavior. The public endpoint validates and
bounds every field, escapes email markup, and silently discards honeypot spam.

The site-wide bottom banner and Privacy page use the shared headless
`@repo/cookie-consent/react` manager with a TCGRec-specific cookie/storage
catalog and local plain-CSS presentation. Essential storage records the privacy
choice and requested services; functional storage controls deck-draft and
shopping-list persistence. All optional categories default off, the choice lasts
six months or until the policy version changes, and Global Privacy Control keeps
marketing off. No analytics or marketing provider is currently loaded. Disabling
functional storage removes all `tcgrec:deck:*` drafts and
`tcgrec:shopping-list:v1` data from that browser and prevents new persistence
until the category is enabled again. Footer Cookie settings reopens the choices
from every page, and the signed-in account page offers the same control. The
choice remains attached to the browser and TCGRec origin, not the shared account.
The legal implementation basis and audit checklist are in `docs/COOKIE_CONSENT.md`.

## Verification

```bash
npm test
npm run type-check
npm run build
```

With the dev server running in another terminal, run the desktop and mobile
interaction checks with `npm run test:browser`.

Editorial and recommendation demonstrations use curated local sample data.
Neutral and non-Magic card search use TCG API when `TCGAPI_KEY` is configured;
they use it only for card identity, printing metadata, and images, and do not
return curated placeholders as catalog results. Provider price and listing data
is discarded; prices shown on these results come only from active internal
TCGRec seller offers. Magic card search
and the MTG shop read real CardCache results from MTGCubeRec;
shop cards link to descriptive TCGRec detail routes and live offers from internal
TCGRec sellers only. Cached catalog prices remain labeled reference data rather
than offers. The shop and card-detail pages can add exact printings to a
browser-local shopping list with quantities, finish and condition preferences,
cached estimates, text/CSV export, and internal-offer cart actions. TCGRec does
not display or link to external card sellers.

Signed-in members use `/marketplace` for private card and exact-printing
watchlists, saved searches, restock and preorder alerts, seller follows,
printing preferences, rewards, trade-in credit, and seller merchandising tools.
Trade-in credit can be applied at seller checkout. Mass Entry optimizes card,
shipping, and seller-group costs together before adding the confirmed plan.

The public `/sell` landing explains seller eligibility and the three-step path
from account verification to profile setup and a first published card. Persistent
Sell cards links in the desktop/mobile header, Shop buyer guide, account page,
homepage tools, and footer all lead to that route. Anonymous users can review the
requirements before choosing a seller-specific passwordless signup that returns
them to `/sell`; authenticated users continue directly into profile onboarding or
their existing seller dashboard.

The seller path includes a required private ship-from/return address,
catalog-backed manual listing, bounded CSV upload,
imports from owned TCGRec data, bulk exact and percentage pricing controls,
reservation-aware stock management, saved-address live-rate shipping-label
purchase with per-label overrides and a replaceable Seller settings default,
tracking,
optional private or buyer-shared packing-video evidence, a private storefront,
and `/sell/analytics` reporting for inventory, listing value, sandbox sales, fees,
proceeds, fulfillment status, and top-selling cards. TCGRec does not advertise
hardware sorting, external-channel synchronization, or managed fulfillment that it
does not provide.

Buyer order history groups purchased cards by seller, shows recorded tracking and
seller-shared packing videos,
and accepts one 1–5 rating and bounded public comment after the owning buyer
confirms receipt of a shipped seller order. That action marks the seller order
delivered and updates the seller's aggregate rating from verified purchases.
Public seller storefronts show recent feedback without buyer identity; refund
review remains available after delivery.

The sale-inventory page contains a faceted exact-printing finder. Seller catalog
requests deliberately opt out of the normal one-row-per-card-name discovery
behavior, so a search such as `Sol Ring` returns all matching versions. Name,
set code/name, collector number, finish availability, color, type, rarity, rules
text, and mana value can be combined before adding one exact printing.

`/search` and `/{game-slug}/search` provide unified search across connected and
curated card data, Medusa gear, articles, games, and deck tools. The header adds
debounced, keyboard-accessible suggestions while preserving active game context.
Advanced Magic search is available at `/magic-the-gathering/cards` and
`/magic-the-gathering/cards/advanced` (with `/mtg/cards` as a short rewrite).
It supports color, type-line, rarity, mana-value, rules, keyword, legality,
power/toughness, price, printing, and variant facets. Magic card pages expose exact catalog printings at
durable `/{game-slug}/cards/{card-slug}/{scryfall-printing-id}` URLs and scope
internal seller offers to the selected printing. Card-search results default to a
responsive image grid with five cards per row on wide screens; the adjacent
Image/Text view switcher follows the card-display control used by the MTG apps.

The searchable `/help` center groups reviewed guidance for orders and shipping,
returns and buyer safeguards, card conditions and checkout, selling operations,
account access, and privacy. Individual articles include update dates, related
guidance, and contact escalation. Custom 404 and branded recoverable error pages
return users to search, Shop, or Help Center instead of framework-default dead
ends. Seller routes use a scoped recovery boundary that makes clear an
interrupted workspace load did not change inventory or listings.

Desktop sellers can also pair a phone with a private 10-minute QR link. On the
phone capture page, the rear camera opens immediately, detects a detailed card
held steadily inside the guide, captures it automatically, and rearms after the
card is removed. Up to 12 recognized cards are queued on the desktop, where the
seller must confirm each exact printing and can add inventory inline. Live camera
streams require HTTPS; the page retains a native camera/file picker fallback for
unsupported, denied, or raw-LAN HTTP sessions. Automatic image-only matching also
requires `CARD_RECOGNITION_URL`; optional hints and manual catalog search remain
available when it is not configured.

The public `/sell/guide` handbook covers the operational path around those tools:
seller and future payout readiness, a guided first listing, conservative condition
grading, full-cost pricing, packing supplies, tracked fulfillment, handling-time
expectations, returns, and customer service. TCGRec expresses advancement as
readiness milestones rather than inventory-based seller levels, and labels all
current payment, fee, and payout examples as sandbox-only.

### Unified Shop and marketplace (Medusa)

Sleeves, deck boxes, playmats, dice, binders, and internal seller card offers are
served by the Medusa v2 backend (`apps/medusa-backend`, port 9000). `/shop` and
`/{game}/shop` are canonical; legacy Gear URLs redirect to Shop.
The browser only talks to TCGRec's own `/api/cart` and `/api/checkout` routes; the Medusa URL and
publishable key (`MEDUSA_BACKEND_URL`, `MEDUSA_PUBLISHABLE_KEY`) stay server-side. The cart id is
stored in an httpOnly, SameSite=Lax cookie (30 days). Checkout is US-only and places the order
with Medusa's system payment provider, so orders are created as pending and no card is charged
until a real payment provider (Stripe) is configured.
Marketplace sellers manage shop-wide or selected-listing codes at `/sell/coupons`.
Buyer checkout quotes a code against one seller group, then Medusa transactionally
revalidates dates, eligible spend, redemption limits, and the final discount.

To run it locally, run `npm run dev` (or `dev:all` / `dev:shop`) from the repository root. The
runner seeds Medusa, creates its admin user, and syncs `MEDUSA_PUBLISHABLE_KEY` into
`tcg-main/.env.local` automatically. The only manual prerequisite is
`apps/medusa-backend/.env` (copy from `.env.example`).
The company and legal pages
optionally load published CMS content. Authentication uses the live MTGCubeRec
OTP account service through the shared auth package.

The homepage header is game-first. Choosing a TCGRec-hosted game changes the
header into configurable desktop and mobile mega menus. The reviewed defaults
cover discovery, advanced card search, deck tools, shopping lists, the shop,
seller tools, articles, community, and support in both game-aware and neutral
contexts; Magic also exposes its set and release catalogs. The admin can load
that complete set, order or duplicate menus, add typed sections and items, choose
from real internal route suggestions, and target supported games without typing
slugs from memory. Navigation paths are internal only and may use `{game}` to
carry context through hierarchical game routes. The selected game remains in the
header on neutral pages and after reloads until another game is selected.
Choosing Magic opens TCGRec's own Magic landing page.

The deck builder accepts pasted lists and `.txt`, `.csv`, `.dck`, or `.dec`
files. It recognizes plain card names plus Arena/card-version, MTGO, XMage,
Forge, and CubeCobra CSV exports, preserves quantities and sideboards, and saves
the current working deck in local browser storage when functional storage is
enabled.

Magic card images are stored locally from Scryfall image data and retain card,
artist, Wizards of the Coast, and Scryfall attribution in the interface.
