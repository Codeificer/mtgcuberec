import { expect, test } from "@playwright/test";

test("searches the card catalog from the homepage", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator(".hero");
  await expect(hero.getByRole("heading", { name: /Discover/ })).toBeVisible();
  await hero.getByLabel("Search cards, decks, or games").fill("Sol Ring");
  await hero.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/\/cards\?q=Sol\+Ring/);
  await expect(page.getByRole("heading", { name: "Sol Ring" })).toBeVisible();
  await expect(page.getByAltText("Sol Ring").first()).toBeVisible();
});

test("shops an MTG card through details and internal offers", async ({
  page,
}) => {
  await page.goto("/magic-the-gathering/shop?q=Sol%20Ring");

  await expect(
    page.getByRole("heading", {
      name: "Cards, sellers, and table gear in one shop.",
    }),
  ).toBeVisible();
  const card = page.locator(".shop-card").first();
  await expect(card.getByRole("heading", { name: "Sol Ring" })).toBeVisible();
  await expect(card.getByAltText("Sol Ring Magic card")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Solemn Offering" }),
  ).toHaveCount(0);
  await expect(
    card.getByRole("link", { name: "Card details", exact: true }),
  ).toHaveAttribute("href", "/magic-the-gathering/cards/sol-ring");
  await expect(
    card.getByText(/No TCGRec seller offer|Add best available/),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /TCGplayer|Card Kingdom|Cardmarket/ }),
  ).toHaveCount(0);
  await card.getByRole("button", { name: "Add to list" }).click();
  await card.getByRole("link", { name: "Card details", exact: true }).click();
  await expect(page).toHaveURL(/\/magic-the-gathering\/cards\/sol-ring$/);
  await expect(page.locator("h1")).toHaveText("Sol Ring");
  expect(new URL(page.url()).port).toBe("3003");

  await page.goto("/magic-the-gathering/shopping-list");
  await expect(
    page.getByRole("heading", { name: "Shopping list" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sol Ring" })).toBeVisible();
  await expect(page.getByLabel("Quantity")).toHaveValue("1");
  await page.getByLabel("Finish").selectOption("foil");
  await page.getByLabel("Condition").selectOption("near-mint");
  await expect(page.getByText(/Reference subtotal/)).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: /Open Magic mass entry|TCGplayer|Card Kingdom|Cardmarket/,
    }),
  ).toHaveCount(0);
});

test("uses clean game routes before switching to a game toolkit", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  if (testInfo.project.name.startsWith("mobile")) {
    await page.getByRole("button", { name: "Toggle navigation" }).click();
  }

  const navigation = page.getByRole("navigation", {
    name: testInfo.project.name.startsWith("mobile")
      ? "Mobile navigation"
      : "Primary navigation",
  });
  await expect(navigation.getByText(/Choose (a|your) game/i)).toBeVisible();
  await expect(
    navigation.getByRole("link", { name: /Magic: The Gathering|MTG/ }),
  ).toHaveAttribute("href", "/magic-the-gathering");
  await navigation.getByRole("link", { name: /Pokémon TCG|Pokémon/ }).click();
  await expect(page).toHaveURL(/\/pokemon-tcg$/);

  if (testInfo.project.name.startsWith("mobile")) {
    await page.getByRole("button", { name: "Toggle navigation" }).click();
  }
  const gameNavigation = page.getByRole("navigation", {
    name: testInfo.project.name.startsWith("mobile")
      ? "Mobile navigation"
      : "Primary navigation",
  });
  await expect(
    gameNavigation.getByRole("link", { name: "Overview" }),
  ).toBeVisible();
  await expect(
    gameNavigation.getByRole("link", { name: "Overview" }),
  ).toHaveAttribute("href", "/pokemon-tcg");
  await expect(
    gameNavigation.getByRole("link", { name: "Deck Builder" }),
  ).toHaveAttribute("href", "/pokemon-tcg/deck-builder");
  for (const [name, href] of [
    ["Cards", "/pokemon-tcg/cards"],
    ["Recommendations", "/pokemon-tcg/recommendations"],
    ["Articles", "/pokemon-tcg/articles"],
    ["Shop", "/pokemon-tcg/shop"],
  ] as const) {
    await expect(
      gameNavigation.getByRole("link", { name, exact: true }),
    ).toHaveAttribute("href", href);
  }
});

test("keeps the selected game in the top menu until another game is chosen", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await page.locator(".game-card").filter({ hasText: "Pokémon TCG" }).click();
  await expect(page).toHaveURL(/\/pokemon-tcg$/);

  await page.goto("/about");
  await page.reload();
  if (testInfo.project.name.startsWith("mobile")) {
    await page.getByRole("button", { name: "Toggle navigation" }).click();
  }
  let navigation = page.getByRole("navigation", {
    name: testInfo.project.name.startsWith("mobile")
      ? "Mobile navigation"
      : "Primary navigation",
  });
  await expect(
    navigation.getByRole("link", { name: "Deck Builder" }),
  ).toHaveAttribute("href", "/pokemon-tcg/deck-builder");
  if (testInfo.project.name.startsWith("mobile")) {
    await expect(navigation.locator(".mobile-nav__context")).toContainText(
      "Pokémon TCG",
    );
  } else {
    await expect(
      navigation.getByLabel("Current game: Pokémon TCG"),
    ).toBeVisible();
  }
  await expect
    .poll(() =>
      page.evaluate(() => localStorage.getItem("tcgrec:selected-game")),
    )
    .toBe("pokemon-tcg");

  await page.goto("/games");
  await page
    .locator(".game-directory__card")
    .filter({ hasText: "Disney Lorcana" })
    .click();
  await expect(page).toHaveURL(/\/lorcana$/);
  await page.goto("/contact");
  if (testInfo.project.name.startsWith("mobile")) {
    await page.getByRole("button", { name: "Toggle navigation" }).click();
  }
  navigation = page.getByRole("navigation", {
    name: testInfo.project.name.startsWith("mobile")
      ? "Mobile navigation"
      : "Primary navigation",
  });
  await expect(
    navigation.getByRole("link", { name: "Deck Builder" }),
  ).toHaveAttribute("href", "/lorcana/deck-builder");
  await expect
    .poll(() =>
      page.evaluate(() => localStorage.getItem("tcgrec:selected-game")),
    )
    .toBe("lorcana");
});

test("starts signup through the shared OTP service without leaving TCGRec", async ({
  page,
}) => {
  await page.route("**/api/auth/otp/send", async (route) => {
    const request = route.request();
    expect(request.method()).toBe("POST");
    expect(request.postDataJSON()).toEqual({
      identifier: "reader@example.com",
      channel: "email",
    });
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true }),
    });
  });

  await page.goto("/auth/signup?returnTo=%2Fmagic-the-gathering");
  await page.getByLabel("Email or phone number").fill("reader@example.com");
  await page.getByRole("button", { name: "Send code via email" }).click();
  await expect(page.getByText(/Code sent to/)).toContainText(
    "reader@example.com",
  );
  await expect(page.getByLabel("Verification code")).toBeFocused();
  await expect(page).toHaveURL(/:3003\/auth\/signup/);
});

test("renders CMS-managed informational pages with local fallback content", async ({
  page,
}) => {
  await page.goto("/about");
  await expect(page).toHaveTitle(/About TCGRec/);
  await expect(
    page.getByRole("heading", {
      name: "One recommendation layer for every table.",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Our approach" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Designed across games" }),
  ).toBeVisible();
});

test("keeps the footer at the bottom of short pages", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.goto("/community");

  const layout = await page.evaluate(() => {
    const footer = document.querySelector("footer");
    const main = document.querySelector("main");
    if (!footer || !main) throw new Error("Missing page layout elements");
    const footerRect = footer.getBoundingClientRect();
    return {
      documentHeight: document.documentElement.scrollHeight,
      footerBottom: footerRect.bottom + window.scrollY,
      mainFlexGrow: getComputedStyle(main).flexGrow,
      viewportHeight: window.innerHeight,
    };
  });

  expect(layout.mainFlexGrow).toBe("1");
  expect(layout.documentHeight).toBeGreaterThanOrEqual(layout.viewportHeight);
  expect(
    Math.abs(layout.footerBottom - layout.documentHeight),
  ).toBeLessThanOrEqual(1);
});

test("saves privacy choices and removes local deck drafts", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("tcgrec:deck:mtg", "saved draft");
    window.localStorage.setItem("tcgrec:selected-game", "pokemon-tcg");
  });
  await page.goto("/privacy");

  const functional = page.getByRole("checkbox", { name: /Functional storage/ });
  await expect(functional).toBeChecked();
  await functional.uncheck();
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Privacy preferences saved.",
  );

  const stored = await page.evaluate(() => ({
    deck: window.localStorage.getItem("tcgrec:deck:mtg"),
    selectedGame: window.localStorage.getItem("tcgrec:selected-game"),
    preferences: JSON.parse(
      window.localStorage.getItem("tcgrec:privacy-preferences") ?? "{}",
    ),
  }));
  expect(stored.deck).toBeNull();
  expect(stored.selectedGame).toBe("pokemon-tcg");
  expect(stored.preferences.functional).toBe(false);

  await page.reload();
  await expect(functional).not.toBeChecked();
});

test("shows and reopens the site-wide privacy choices", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.removeItem("tcgrec:privacy-preferences");
    document.cookie = "tcgrec_privacy=; Max-Age=0; Path=/; SameSite=Lax";
  });
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      name: "You choose what this browser remembers",
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Manage choices" }).click();
  await expect(
    page.getByRole("checkbox", { name: /Functional storage/ }),
  ).not.toBeChecked();
  await page.getByRole("button", { name: "Reject optional" }).click();
  await expect(
    page.getByRole("heading", {
      name: "You choose what this browser remembers",
    }),
  ).toBeHidden();

  await page.getByRole("button", { name: "Cookie settings" }).click();
  await expect(
    page.getByRole("heading", {
      name: "You choose what this browser remembers",
    }),
  ).toBeVisible();
});

test("explains the service terms and labeled preview limitations", async ({
  page,
}) => {
  await page.goto("/terms");
  await expect(
    page.getByRole("heading", { name: "Using TCGRec" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Recommendations, prices, and rulings" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Acceptable use" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Contact TCGRec" }),
  ).toHaveAttribute("href", "/contact");
});

test("submits the contact form and displays its success state", async ({
  page,
}) => {
  await page.goto("/contact");
  await page.getByLabel("Name", { exact: true }).fill("Browser Tester");
  await page.getByLabel("Email", { exact: true }).fill("tester@example.com");
  await page.getByLabel("What can we help with?").selectOption("game-request");
  await page
    .getByLabel("Message", { exact: true })
    .fill("Please consider another game for the directory.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(
    page.getByRole("heading", { name: "Thanks for reaching out." }),
  ).toBeVisible();
  await expect(page.getByText("We’ll review your note")).toBeVisible();
});

test("generates a recommendation preview", async ({ page }) => {
  await page.goto("/recommendations");
  await page.getByLabel("Primary goal").selectOption("Add more interaction");
  await page
    .getByLabel("Deck list or description")
    .fill("A proactive deck with too few answers.");
  await page.getByRole("button", { name: "Analyze this deck" }).click();
  await expect(
    page.getByRole("heading", { name: "Add more interaction" }),
  ).toBeVisible();
  await expect(page.getByText("Lower the setup cost")).toBeVisible();
});

test("redirects legacy game query URLs to canonical game routes", async ({
  page,
}) => {
  await page.goto("/shop?game=MTG&q=Sol%20Ring");
  await expect(page).toHaveURL(
    /\/magic-the-gathering\/shop\?q=Sol(%20|\+)Ring$/,
  );
});

test("redirects the common Magic route typo and submits the shop search", async ({
  page,
}) => {
  await page.goto("/magtic-the-gathering/shop?category=cards");
  await expect(page).toHaveURL(/\/magic-the-gathering\/shop\?category=cards$/);

  await page
    .getByLabel("Search Magic cards and accessories to buy")
    .fill("Sol Ring");
  await page
    .locator("form.shop-search")
    .getByRole("button", { name: "Search", exact: true })
    .click();

  await expect(page).toHaveURL(
    /\/magic-the-gathering\/shop\?category=cards&q=Sol(\+|%20)Ring$/,
  );
  await expect(
    page.locator(".shop-card").getByRole("heading", { name: "Sol Ring" }),
  ).toBeVisible();
});

test("rewrites the short Magic alias to the local landing implementation", async ({
  page,
}) => {
  await page.goto("/magic");
  await expect(page).toHaveURL(/:3003\/magic$/);
  await expect(
    page.getByRole("heading", { name: "Magic: The Gathering" }),
  ).toBeVisible();
});

test("imports an MTG deck list with quantities and sideboard cards", async ({
  page,
}) => {
  await page.goto("/magic-the-gathering/deck-builder");
  await page
    .getByLabel("Deck list", { exact: true })
    .fill(
      "4 Sol Ring\n1 Swords to Plowshares (CMM) 836\n\nSideboard\n2 Pyroblast",
    );
  await expect(page.getByText("Detected Arena / card versions")).toBeVisible();
  await page.getByRole("button", { name: "Import 7 cards" }).click();
  await expect(page.getByRole("status")).toContainText("Imported 7 cards");
  await expect(page.getByText("4×")).toBeVisible();
  await expect(page.getByText("Sol Ring", { exact: true })).toBeVisible();
  await expect(page.getByText("Sideboard · Cost not cataloged")).toBeVisible();
  await page.getByRole("button", { name: "Remove Sol Ring" }).click();
  await expect(page.getByText("Sol Ring", { exact: true })).toHaveCount(0);
});

test("loads a deck export from a file", async ({ page }) => {
  await page.goto("/magic-the-gathering/deck-builder");
  await page.getByLabel("Load deck list from file").setInputFiles({
    name: "cube-night.dck",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "[metadata]\nname=Cube Night\n[Main]\n1 Sol Ring|CMM\n1 Arcane Signet|CMM",
    ),
  });
  await expect(page.getByLabel("Deck name")).toHaveValue("cube-night");
  await expect(page.getByText("Detected Forge .dck")).toBeVisible();
  await page.getByRole("button", { name: "Import 2 cards" }).click();
  await expect(page.getByRole("heading", { name: "Cube Night" })).toBeVisible();
});

test("opens mobile navigation without horizontal page overflow", async ({
  page,
}, testInfo) => {
  test.skip(
    !testInfo.project.name.startsWith("mobile"),
    "mobile-only assertion",
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await expect(
    page.getByRole("navigation", { name: "Mobile navigation" }),
  ).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(dimensions.scrollWidth).toBe(dimensions.width);
});

test("keeps the current page when handing sign-in to the shared account flow", async ({
  page,
}, testInfo) => {
  await page.goto("/deck-builder");
  if (testInfo.project.name.startsWith("mobile")) {
    await page.getByRole("button", { name: "Toggle navigation" }).click();
  }
  await expect(
    page.getByRole("link", { name: "Sign in", exact: true }),
  ).toHaveAttribute("href", "/auth/signin?returnTo=%2Fdeck-builder");
});

test("shops gear from catalog to a placed order on port 3003", async ({
  page,
}) => {
  await page.goto("/pokemon-tcg/gear");
  await expect(
    page.getByRole("heading", { name: "Protect the deck. Own the table." }),
  ).toBeVisible();
  await expect(page.locator(".gear-card").first()).toBeVisible();

  await page
    .getByRole("navigation", { name: "Gear categories" })
    .getByRole("link", { name: "Sleeves" })
    .click();
  await expect(page).toHaveURL(/\/pokemon-tcg\/gear\?category=sleeves$/);

  await page.locator(".gear-card h3 a").first().click();
  await expect(page).toHaveURL(/\/pokemon-tcg\/gear\/[a-z0-9-]+$/);
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByText("Added to your cart.")).toBeVisible();

  await page.goto("/pokemon-tcg/cart");
  await expect(
    page.getByRole("heading", { name: "Order summary" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Checkout" }).click();
  await expect(page).toHaveURL(/\/pokemon-tcg\/checkout$/);

  await page.getByLabel("Email").fill("smoke@example.com");
  await page.getByLabel("First name").fill("Smoke");
  await page.getByLabel("Last name").fill("Test");
  await page.getByLabel("Address", { exact: true }).fill("1 Main St");
  await page.getByLabel("City").fill("Austin");
  await page.getByLabel("State").fill("TX");
  await page.getByLabel("ZIP code").fill("78701");
  await page.getByRole("button", { name: /Place order/ }).click();

  await expect(page).toHaveURL(/\/pokemon-tcg\/checkout\/confirmation$/);
  await expect(
    page.getByRole("heading", { name: /Order #\d+ is confirmed/ }),
  ).toBeVisible();
  expect(new URL(page.url()).port).toBe("3003");
});
