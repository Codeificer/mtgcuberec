import assert from "node:assert/strict";
import test from "node:test";
import { getHelpArticle, getHelpCategory, helpArticles, helpCategories, searchHelpArticles } from "../lib/help-center.ts";

test("every help article has a valid category and unique route", () => {
  const routes = new Set();
  for (const article of helpArticles) {
    assert.ok(getHelpCategory(article.category));
    assert.ok(article.sections.length > 0);
    const route = `${article.category}/${article.slug}`;
    assert.equal(routes.has(route), false);
    routes.add(route);
    assert.equal(getHelpArticle(article.category, article.slug)?.title, article.title);
  }
  assert.ok(helpCategories.length >= 5);
});

test("help search matches titles, summaries, and article body copy", () => {
  assert.ok(searchHelpArticles("shipping").some((article) => article.slug === "shipping-rates-and-destinations"));
  assert.ok(searchHelpArticles("counterfeit").some((article) => article.slug === "missing-damaged-or-suspicious-cards"));
  assert.deepEqual(searchHelpArticles("no phrase in the help center"), []);
});
