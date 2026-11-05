import assert from "node:assert/strict";
import test from "node:test";
import {
  fallbackSitePages,
  getSitePage,
  normalizeCmsPageResponse,
} from "../lib/site-pages.mjs";

test("normalizes a Strapi v5 site page and repeatable sections", () => {
  const page = normalizeCmsPageResponse(
    {
      data: [
        {
          documentId: "about-document",
          slug: "about",
          eyebrow: "Our story",
          title: "Built for every table",
          description: "CMS-managed introduction.",
          sections: [
            { id: 1, title: "Why", body: "A clear reason." },
            { id: 2, title: "How", body: "A transparent approach." },
          ],
          seoTitle: "About our platform",
          seoDescription: "CMS-managed search description.",
        },
      ],
    },
    fallbackSitePages.about,
  );

  assert.equal(page.source, "cms");
  assert.equal(page.title, "Built for every table");
  assert.deepEqual(page.sections, [
    { title: "Why", body: "A clear reason." },
    { title: "How", body: "A transparent approach." },
  ]);
  assert.equal(page.seoTitle, "About our platform");
});

test("uses the matching fallback when Strapi is unavailable", async () => {
  const page = await getSitePage("about", {
    baseUrl: "https://cms.example",
    fetchImpl: async () => {
      throw new Error("offline");
    },
  });

  assert.deepEqual(page, fallbackSitePages.about);
});

test("queries the shared CMS server-side with its API token", async () => {
  let request;
  const page = await getSitePage("contact", {
    baseUrl: "https://cms.example/",
    token: "server-only-token",
    fetchImpl: async (url, init) => {
      request = { url: String(url), init };
      return {
        ok: true,
        async json() {
          return { data: [{ title: "CMS contact" }] };
        },
      };
    },
  });

  assert.match(request.url, /^https:\/\/cms\.example\/api\/site-pages\?/);
  assert.match(request.url, /filters%5Bslug%5D%5B%24eq%5D=contact/);
  assert.equal(request.init.headers.Authorization, "Bearer server-only-token");
  assert.equal(page.title, "CMS contact");
  assert.equal(page.description, fallbackSitePages.contact.description);
});

test("does not query the CMS for an unsupported route", async () => {
  let called = false;
  const page = await getSitePage("not-a-page", {
    fetchImpl: async () => {
      called = true;
      throw new Error("should not run");
    },
  });

  assert.equal(page, null);
  assert.equal(called, false);
});
