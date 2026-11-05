# Cookie and Browser-Storage Consent

> Implementation and legal-requirements reference. Last reviewed October 26, 2026. This document records the product's technical baseline; it is not a
> substitute for jurisdiction-specific legal advice or a recurring cookie audit.

## Implemented Model

`@repo/cookie-consent` is the framework-neutral source of truth for consent
state. It provides site configuration, opt-in defaults, six-month expiry,
policy-version invalidation, first-party persistence, category cleanup, change
events, and Global Privacy Control (GPC) detection. Its `react` entry point adds
a shared headless consent manager and style-neutral settings button. Each site
still owns its catalog, wording, markup, and styling, so MTGCubeRec can use its
Tailwind/Radix system while TCGRec remains plain CSS.

Each public site supplies its own `ConsentSiteConfig`:

| Site       | Config                                 | Consent record                                       | Public details |
| ---------- | -------------------------------------- | ---------------------------------------------------- | -------------- |
| MTGCubeRec | `mtg-main/lib/cookie-consent.ts`       | `mtgcuberec_consent` and `mtgcuberec:cookie-consent` | `/privacy`     |
| TCGRec     | `tcg-main/lib/privacy-preferences.mjs` | `tcgrec_privacy` and `tcgrec:privacy-preferences`    | `/privacy`     |

The records are origin- and policy-specific. A choice on one site never becomes
a choice on the other. Each record includes the categories, decision method,
time, expiry, policy version, and whether GPC was detected. The record itself is
strictly necessary because it prevents repeated prompts and proves what this
browser selected; it contains no user identifier.

The first layer exposes equally prominent **Reject optional** and **Accept all**
actions plus **Manage choices**. Essential storage is always active. Functional,
analytics, and marketing categories default off, remain off on silence, and
require an affirmative choice. A footer control reopens the settings on every
page. Signed-in users also have a control in the MTGCubeRec profile/settings
experience and the TCGRec account page. The decision remains browser- and
origin-scoped rather than being copied onto the shared account. Withdrawal
clears declared optional cookies and browser storage; revoking MTGCubeRec
analytics reloads the page so an already-running Umami client stops.

MTGCubeRec's Umami script and browser-side Sentry performance/replay client do
not run before analytics permission. Changing analytics permission reloads the
page so those clients start or stop from a clean browser lifecycle. Server-side
Sentry monitoring is not controlled by a device-storage banner. TCGRec currently
has no analytics or marketing provider. GPC always forces the marketing category
off. Any future sale, sharing, or targeted-advertising system must also consume
that choice throughout its server and vendor integrations; the banner alone is
not an opt-out processing system.

## Regulatory Basis

The implementation uses a conservative common baseline derived from these
primary or regulator sources:

- EU ePrivacy Directive Article 5(3) requires clear information and prior
  consent before storing or accessing information on a device, except when
  strictly necessary for transmission or a service explicitly requested by the
  user: [Directive 2002/58/EC](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32002L0058).
- GDPR consent must be freely given, specific, informed, unambiguous, affirmative,
  and as easy to withdraw as to give. The request must identify purposes and
  relevant controllers: [European Commission consent guidance](https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/legal-grounds-processing-data_en)
  and [EDPB Guidelines 05/2020](https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-052020-consent-under-regulation-2016679_en).
- The CJEU's Planet49 judgment rejects preselected consent and treats cookie
  duration and third-party access as required transparency information:
  [C‑673/17](https://eur-lex.europa.eu/legal-content/EN/ALL/?uri=CELEX%3A62017CJ0673).
- UK PECR applies to cookies and similar storage technologies, requires prior
  consent for non-essential uses, granular purposes, records, and an equally
  easy withdrawal path: [ICO storage and access technology guidance](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/)
  and [ICO consent management guidance](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/how-do-we-manage-consent-in-practice/).
- France's CNIL states that refusing must be as easy as accepting, users must be
  able to change their choice at any time, and six months is generally a good
  interval for retaining either acceptance or refusal:
  [CNIL cookie FAQ](https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies/FAQ)
  and [CNIL implementation guidance](https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies/comment-mettre-mon-site-web-en-conformite).
- Covered California businesses that sell or share personal information must
  provide a clear opt-out and process qualifying opt-out preference signals such
  as GPC: [California Attorney General CCPA guidance](https://www.oag.ca.gov/privacy/ccpa)
  and [California regulation § 7025](https://privacy.ca.gov/wp-content/uploads/sites/357/2026/01/20230203_item4_text.pdf).
- Covered Colorado controllers must honor a recognized universal opt-out
  mechanism for sale and targeted advertising; Colorado currently recognizes
  GPC: [Colorado Attorney General UOOM guidance](https://coag.gov/opt-out/).
- In the United States, misleading emphasis, hidden disclosures, or obstructive
  refusal can also create consumer-protection risk: [FTC dark-pattern report](https://www.ftc.gov/news-events/news/press-releases/2022/09/ftc-report-shows-rise-sophisticated-dark-patterns-designed-trick-trap-consumers).

## What This Does Not Decide

Legal applicability depends on the operator, audience, processing, vendors,
revenue, volume, and jurisdictions. A banner does not by itself satisfy privacy
notice, data-subject request, processor-contract, retention, children's privacy,
sensitive-data, breach, international-transfer, or sale/share obligations.
Before launch, the operator must confirm its legal identity and contact details,
audit production cookies and SDKs, verify provider contracts and durations,
decide applicable lawful bases, and have counsel review the public notices.

## Adding or Changing a Technology

1. Add the technology to the owning site's catalog with its real name or key,
   provider, purpose, type, category, and duration.
2. Treat it as optional unless the service cannot technically deliver a feature
   explicitly requested by the user without it. Convenience to the operator is
   not strict necessity.
3. Ensure optional code checks the category before reading, writing, or loading.
   Declaring a technology without gating it is not sufficient.
4. Add its storage key or prefix so withdrawal removes it where JavaScript can.
   Server-set/httpOnly cleanup requires a server endpoint.
5. Change `policyVersion` when purposes, controllers, or the declared set changes
   materially. Existing records then become pending and the banner asks again.
6. Update the site's privacy notice and focused tests. Re-run a production
   browser audit because third-party tags may create storage not visible in code.
