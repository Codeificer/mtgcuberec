import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import {
  getLandingPage,
  normalizeCmsLandingPage,
} from "../lib/landing-pages.mjs";

const printingId = "12345678-1234-4234-8234-123456789abc";

test("normalizes CMS release templates with ordered, typed content blocks", () => {
  const page = normalizeCmsLandingPage({
    data: [{
      slug: "reality-fracture",
      gameSlug: "magic-the-gathering",
      template: "release",
      eyebrow: "New release",
      title: "Reality Fracture",
      description: "Explore the release and buy exact cards from TCGRec sellers.",
      heroImagePath: "/images/mtg/reality-fracture.webp",
      ctaLabel: "Shop the set",
      ctaHref: "/magic-the-gathering/shop?q=Reality%20Fracture",
      blocks: [
        { __component: "landing.copy", id: 1, heading: "The story", body: "First paragraph.\n\nSecond paragraph.", tone: "ink" },
        {
          __component: "landing.card-group",
          id: 2,
          heading: "Featured cards",
          layout: "spotlight",
          cards: [{ printingId, badge: "Preorder", title: "Featured printing" }],
        },
        {
          __component: "landing.feature-grid",
          id: 3,
          heading: "Release details",
          features: [{ title: "Exact printings", body: "Every card resolves from its stable printing ID." }],
        },
        { __component: "landing.callout", id: 4, heading: "Build next", description: "Start a deck.", label: "Open builder", href: "/magic-the-gathering/deck-builder" },
      ],
      seoTitle: "Reality Fracture cards",
    }],
  }, { gameSlug: "magic-the-gathering", slug: "reality-fracture" });

  assert.equal(page.template, "release");
  assert.equal(page.blocks.length, 4);
  assert.deepEqual(page.blocks.map((block) => block.type), ["copy", "card-group", "feature-grid", "callout"]);
  assert.equal(page.blocks[1].cards[0].printingId, printingId);
  assert.equal(page.blocks[1].layout, "spotlight");
});

test("drops unsafe links, images, and malformed card references", () => {
  const page = normalizeCmsLandingPage({ data: [{
    slug: "safe-page",
    gameSlug: "magic-the-gathering",
    template: "campaign",
    title: "Safe page",
    heroImagePath: "https://example.com/hotlink.jpg",
    ctaLabel: "Unsafe",
    ctaHref: "https://example.com",
    blocks: [{
      type: "cards",
      heading: "Cards",
      cards: [{ printingId: "not-a-printing" }, { printingId }],
    }, {
      type: "callout",
      heading: "External",
      description: "Not allowed",
      label: "Leave",
      href: "https://example.com",
    }],
  }] });

  assert.equal(page.heroImagePath, "");
  assert.equal(page.ctaHref, "");
  assert.equal(page.blocks.length, 1);
  assert.equal(page.blocks[0].cards.length, 1);
});

test("normalizes affiliate pages, disclosure, and reusable creator blocks", () => {
  const page = normalizeCmsLandingPage({ data: [{
    slug: "wheeler-picks",
    gameSlug: "magic-the-gathering",
    template: "affiliate",
    affiliateName: "Wheeler",
    affiliateCode: "wheeler-picks",
    affiliateDisclosure: "Purchases from this page may support this creator.",
    title: "Wheeler's favorites",
    blocks: [{
      type: "profile",
      heading: "Meet Wheeler",
      body: "Creator biography.",
      imagePath: "/images/creators/wheeler.webp",
    }, {
      type: "quote",
      quote: "Play the cards you enjoy.",
      attribution: "Wheeler",
    }, {
      type: "timeline",
      heading: "Upcoming appearances",
      items: [{ date: "October 30", title: "Live stream", body: "A creator event." }],
    }, {
      type: "faq",
      heading: "About this page",
      items: [{ question: "Does this change the price?", answer: "No." }],
    }, {
      type: "link-list",
      heading: "Keep exploring",
      links: [{ label: "Deck builder", href: "/magic-the-gathering/deck-builder" }, { label: "Unsafe", href: "https://example.com" }],
    }],
  }] });

  assert.equal(page.template, "affiliate");
  assert.equal(page.affiliateCode, "wheeler-picks");
  assert.match(page.affiliateDisclosure, /support this creator/);
  assert.deepEqual(page.blocks.map((block) => block.type), ["profile", "quote", "timeline", "faq", "link-list"]);
  assert.equal(page.blocks[4].links.length, 1);
});

test("requires a safe affiliate code for affiliate templates", () => {
  assert.equal(normalizeCmsLandingPage({ data: [{
    slug: "creator",
    gameSlug: "magic-the-gathering",
    template: "affiliate",
    affiliateCode: "Not Safe!",
    title: "Creator picks",
  }] }), null);
});

test("queries the published CMS landing collection by game and slug", async () => {
  let request;
  const page = await getLandingPage("magic-the-gathering", "reality-fracture", {
    baseUrl: "https://cms.example/",
    token: "server-only-token",
    fetchImpl: async (url, init) => {
      request = { url: String(url), init };
      return { ok: true, async json() { return { data: [{ slug: "reality-fracture", gameSlug: "magic-the-gathering", template: "release", title: "Reality Fracture", blocks: [] }] }; } };
    },
  });

  assert.equal(page.title, "Reality Fracture");
  assert.match(request.url, /^https:\/\/cms\.example\/api\/landing-pages\?/);
  assert.match(request.url, /filters%5Bslug%5D%5B%24eq%5D=reality-fracture/);
  assert.match(request.url, /filters%5BgameSlug%5D%5B%24eq%5D=magic-the-gathering/);
  assert.match(request.url, /populate%5Bblocks%5D%5Bpopulate%5D=\*/);
  assert.equal(request.init.headers.Authorization, "Bearer server-only-token");
});

test("the landing route resolves CMS cards into internal marketplace purchases", async () => {
  const [route, renderer] = await Promise.all([
    readFile(new URL("../app/[page]/features/[slug]/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../components/cms-landing-page.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(route, /getLandingPage\(game\.slug, params\.slug\)/);
  assert.match(renderer, /searchCards\(\{ scryfallId: reference\.printingId/);
  assert.match(renderer, /listPublicOffers\(\{ game: game\.slug, printingId: reference\.printingId/);
  assert.match(renderer, /<OfferSummary offer=\{offers\[0\]\} compact/);
  assert.match(renderer, /source: "CMS_AFFILIATE"/);
  assert.match(renderer, /landingPath: `\/\$\{game\.slug\}\/features\/\$\{page\.slug\}`/);
});
