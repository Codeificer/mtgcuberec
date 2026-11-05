# TCGRec CMS Landing Pages

TCGRec renders published Strapi entries at:

```text
/{game-slug}/features/{landing-slug}
```

For example, a `reality-fracture` entry assigned to `magic-the-gathering` is
available at `/magic-the-gathering/features/reality-fracture`.

## Collection type

Create a Strapi collection type with API ID `landing-pages` (or set
`TCGREC_CMS_LANDING_COLLECTION` to its API ID). Fields:

| Field | Type | Notes |
| --- | --- | --- |
| `slug` | UID/string | Lowercase descriptive slug; unique with `gameSlug` |
| `gameSlug` | Enumeration/string | A supported TCGRec game slug |
| `template` | Enumeration | `release`, `affiliate`, `editorial`, `collection`, `campaign`, `event`, `guide`, or `deck` |
| `eyebrow` | Short text | Optional hero label |
| `title` | Short text | Required |
| `description` | Long text | Hero summary |
| `heroImagePath` | Short text | Optional local `/images/...` path; remote hotlinks are rejected |
| `heroImageAlt` | Short text | Alt text for the hero art |
| `heroImageCredit` | Short text | Required attribution when applicable |
| `ctaLabel` / `ctaHref` | Short text | Optional internal hero action |
| `affiliateName` | Short text | Creator/partner display name; used only by `affiliate` |
| `affiliateCode` | UID/string | Required lowercase attribution code for `affiliate` pages |
| `affiliateDisclosure` | Long text | Optional custom disclosure; a reviewed default is rendered when empty |
| `seoTitle` / `seoDescription` | Short/long text | Optional search metadata |
| `blocks` | Dynamic zone | Ordered blocks described below |

Templates provide the overall visual treatment. Blocks remain freely orderable
inside every template, so a release page can mix story copy, curated cards,
release features, and calls to action without a deployment.

## Template recipes

Templates set the hero scale, typography, and visual emphasis; they do not
restrict the ordered dynamic zone. Recommended compositions are:

| Template | Intended use | Useful blocks |
| --- | --- | --- |
| `release` | Set launch, preorder, or release spotlight | `copy`, `timeline`, `card-group`, `feature-grid`, `faq` |
| `affiliate` | Creator or partner storefront | `profile`, `quote`, two or more `card-group` blocks, `link-list` |
| `editorial` | Story, interview, or long-form feature | `copy`, `quote`, `card-group`, `profile` |
| `collection` | Theme, format, mechanic, or curated catalog | `card-group`, `feature-grid`, `link-list` |
| `campaign` | Seasonal promotion or site initiative | `feature-grid`, `card-group`, `callout` |
| `event` | Convention, tournament, or launch event | `timeline`, `feature-grid`, `faq`, `callout` |
| `guide` | Buyer guide, how-to, or evergreen explainer | `copy`, `faq`, `link-list`, `card-group` |
| `deck` | Deck spotlight or upgrade path | `copy`, ordered `card-group` blocks, `quote`, `callout` |

## Dynamic-zone components

Use component API IDs ending in the names below (for example,
`landing.card-group`).

### `landing.copy`

`eyebrow`, `heading`, `body`, and `tone` (`light`, `ink`, or `mint`). The body
is plain text; blank lines create paragraphs.

### `landing.card-group`

`eyebrow`, `heading`, `description`, `tone`, `layout` (`spotlight`, `grid`, or
`rail`), and a repeatable `cards` component. Card order in Strapi is the display
order.

Each card has:

| Field | Purpose |
| --- | --- |
| `printingId` | Required Scryfall UUID for the exact printing |
| `badge` | Optional label such as `Preorder` or `Featured` |
| `title` | Optional editorial title; catalog card name is the fallback |
| `description` | Optional editorial copy |

The CMS never stores offer IDs, prices, quantities, seller details, or purchase
URLs. At request time TCGRec resolves `printingId` through the catalog, queries
live offers from internal TCGRec sellers, and binds the best available exact
offer to the existing cart action. This prevents stale CMS prices and keeps
external sellers out of the purchase flow.

### `landing.feature-grid`

`eyebrow`, `heading`, `description`, `tone`, and repeatable `features` entries
containing `title` and `body`.

### `landing.profile`

`eyebrow`, `heading`, `body`, `tone`, an optional local `imagePath` with
`imageAlt` and `imageCredit`, plus optional internal `label` and `href`. Use for
creator bios, designers, artists, or event hosts.

### `landing.quote`

`eyebrow`, optional `heading`, `quote`, `attribution`, and `tone`.

### `landing.timeline`

`eyebrow`, `heading`, `description`, `tone`, and repeatable `items` containing
`label` (or `date`), `title`, and `body`.

### `landing.faq`

`eyebrow`, `heading`, `description`, `tone`, and repeatable `items` containing
`question` and `answer`.

### `landing.link-list`

`eyebrow`, `heading`, `description`, `tone`, and repeatable `links` containing
`label`, internal `href`, and optional `description`. External destinations are
discarded.

### `landing.callout`

`eyebrow`, `heading`, `description`, `tone`, `label`, and an internal `href`.

## Affiliate attribution

An `affiliate` entry must have a valid `affiliateCode` or it will not render.
The page places its disclosure immediately after the hero. Add-to-cart actions
from its card groups send the first-party code and canonical landing path with
the selected internal offer. Medusa stores those fields on the cart line and
copies them to the immutable marketplace order line at checkout. Existing cart
lines retain their current attribution unless a later attributed add replaces
it. Attribution does not alter offer sorting, prices, shipping, or seller
selection, and it never redirects a buyer to an external marketplace.

## Publishing and safety

- Only published entries are read.
- The route requires both `gameSlug` and `slug` to match the CMS entry.
- CTA destinations must be internal TCGRec paths.
- Hero artwork must be checked into `tcg-main/public/images` and referenced with
  a local path.
- Malformed blocks are omitted; an unavailable CMS entry returns the normal 404.
- A page is bounded to 30 valid blocks and 60 exact-printing card references.
- Repeatable timeline, FAQ, feature, and link content is individually bounded.
- CMS credentials and catalog calls remain server-side.
