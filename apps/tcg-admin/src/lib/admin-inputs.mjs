import {
  TCG_HOMEPAGE_HERO_CARD_SLOTS,
  TCG_SHOP_AD_TEMPLATES,
  isTcgAdSlotKey,
  parseTcgNavigationMenus,
} from "@repo/tcg-config";

const USER_OPERATIONS = new Set([
  "set-role",
  "set-badges",
  "ban",
  "unban",
  "hide",
  "unhide",
]);
const USER_ROLES = new Set(["USER", "MODERATOR", "ADMIN"]);
const VERIFICATION_BADGE_VALUES = new Set([
  "",
  "VERIFIED_JUDGE",
  "APPROVED_CREATOR",
  "VERIFIED_JUDGE,APPROVED_CREATOR",
]);
const USER_SEARCH_FIELDS = new Set([
  "all",
  "id",
  "name",
  "email",
  "phone",
  "slug",
  "ip",
  "network",
  "device",
]);
const CONTACT_STATUSES = new Set([
  "NEW",
  "IN_PROGRESS",
  "RESOLVED",
  "ARCHIVED",
]);
const ANNOUNCEMENT_TONES = new Set(["info", "success", "warning"]);
const MODERATION_SITES = new Set(["MTGCUBEREC", "TCGREC"]);
const MODERATION_LEVELS = new Set([
  "VIEWER",
  "CONTENT_MODERATOR",
  "USER_MODERATOR",
  "SITE_ADMIN",
]);
const TCGREC_FEATURES = new Set([
  "BUY_MARKETPLACE",
  "SELL_MARKETPLACE",
  "PUBLISH_ARTICLES",
]);

function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

function browserUrl(value, label, allowInternal = true) {
  const candidate = text(value);
  if (
    allowInternal &&
    candidate.startsWith("/") &&
    !candidate.startsWith("//")
  ) {
    return candidate;
  }
  try {
    const url = new URL(candidate);
    if (url.protocol === "https:") return url.toString();
  } catch {}
  throw new Error(`${label} must be a secure browser URL.`);
}

export function parsePageNumber(value) {
  const parsed = Number.parseInt(String(value ?? "1"), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, 500);
}

export function parseUserSearchField(value) {
  const field = text(value);
  return USER_SEARCH_FIELDS.has(field) ? field : "all";
}

export function parseUserUpdate(value) {
  const userId = text(value?.userId);
  const operation = text(value?.operation);
  const rawValue = text(value?.value);
  if (!userId || !USER_OPERATIONS.has(operation)) {
    throw new Error("Invalid user administration request.");
  }
  if (operation === "set-role" && !USER_ROLES.has(rawValue)) {
    throw new Error("Invalid user administration request.");
  }
  if (operation === "set-badges" && !VERIFICATION_BADGE_VALUES.has(rawValue)) {
    throw new Error("Invalid verification badge selection.");
  }
  return {
    userId,
    operation,
    ...(["set-role", "set-badges"].includes(operation)
      ? { value: rawValue }
      : {}),
  };
}

export function parseSiteBanUpdate(value) {
  const userId = text(value?.userId);
  const site = text(value?.site);
  const action = text(value?.action);
  const reason = text(value?.reason).slice(0, 1000);
  const rawExpiresAt = text(value?.expiresAt);
  const expiresAt = rawExpiresAt ? new Date(rawExpiresAt) : null;
  if (
    !userId ||
    !MODERATION_SITES.has(site) ||
    !["BAN", "UNBAN"].includes(action) ||
    (action === "BAN" && reason.length < 3) ||
    (rawExpiresAt && !Number.isFinite(expiresAt?.getTime()))
  )
    throw new Error("Invalid site ban request.");
  return {
    userId,
    site,
    action,
    reason,
    ...(action === "BAN" ? { expiresAt } : {}),
  };
}

export function parseFeatureBanUpdate(value) {
  const userId = text(value?.userId);
  const feature = text(value?.feature);
  const action = text(value?.action);
  const reason = text(value?.reason).slice(0, 1000);
  const rawExpiresAt = text(value?.expiresAt);
  const expiresAt = rawExpiresAt ? new Date(rawExpiresAt) : null;
  if (
    !userId ||
    !TCGREC_FEATURES.has(feature) ||
    !["BAN", "UNBAN"].includes(action) ||
    (action === "BAN" && reason.length < 3) ||
    (rawExpiresAt && !Number.isFinite(expiresAt?.getTime()))
  )
    throw new Error("Invalid feature ban request.");
  return {
    userId,
    feature,
    action,
    reason,
    ...(action === "BAN" ? { expiresAt } : {}),
  };
}

export function parseModerationGrantUpdate(value) {
  const userId = text(value?.userId);
  const site = text(value?.site);
  const action = text(value?.action);
  const level = text(value?.level);
  if (
    !userId ||
    !MODERATION_SITES.has(site) ||
    !["SET", "REVOKE"].includes(action) ||
    (action === "SET" && !MODERATION_LEVELS.has(level))
  )
    throw new Error("Invalid moderation grant request.");
  return { userId, site, action, ...(action === "SET" ? { level } : {}) };
}

export function parseContactUpdate(value) {
  const id = text(value?.id);
  const status = text(value?.status);
  const note = text(value?.note);
  if (!id || !CONTACT_STATUSES.has(status) || note.length > 4000) {
    throw new Error("Invalid contact update.");
  }
  return { id, status, note };
}

function safeLink(value) {
  const candidate = text(value);
  if (!candidate) return "";
  if (candidate.startsWith("/") && !candidate.startsWith("//"))
    return candidate;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "https:") throw new Error();
    return url.toString();
  } catch {
    throw new Error("Invalid site configuration.");
  }
}

export function parseSiteConfig(value) {
  const announcementEnabled =
    value?.announcementEnabled === "on" || value?.announcementEnabled === true;
  const announcementMessage = text(value?.announcementMessage);
  const announcementTone = text(value?.announcementTone) || "info";
  const announcementLinkLabel = text(value?.announcementLinkLabel);
  const announcementLinkUrl = safeLink(value?.announcementLinkUrl);
  const navigationJson = text(value?.navigationMenus);
  const heroCardsJson = text(value?.homepageHeroCards);
  let navigationMenus;
  let homepageHeroCards = [];

  try {
    if (!navigationJson || navigationJson.length > 100_000) throw new Error();
    navigationMenus = parseTcgNavigationMenus(JSON.parse(navigationJson));
  } catch {
    throw new Error("Invalid navigation configuration.");
  }

  if (heroCardsJson) {
    let rawCards;
    try {
      if (heroCardsJson.length > 12_000) throw new Error();
      rawCards = JSON.parse(heroCardsJson);
    } catch {
      throw new Error("Invalid homepage hero cards.");
    }
    if (
      !Array.isArray(rawCards) ||
      rawCards.length > TCG_HOMEPAGE_HERO_CARD_SLOTS
    ) {
      throw new Error(
        `Choose no more than ${TCG_HOMEPAGE_HERO_CARD_SLOTS} homepage hero cards.`,
      );
    }
    homepageHeroCards = rawCards.map((card) => {
      const id = text(card?.id);
      const name = text(card?.name);
      if (!id || id.length > 128 || !name || name.length > 120) {
        throw new Error("Invalid homepage hero cards.");
      }
      return {
        id,
        name,
        imageUrl: browserUrl(card?.imageUrl, "Hero card image"),
      };
    });
    if (
      new Set(homepageHeroCards.map((card) => card.id)).size !==
      homepageHeroCards.length
    ) {
      throw new Error("Choose a different card for each homepage hero slot.");
    }
  }

  if (
    !ANNOUNCEMENT_TONES.has(announcementTone) ||
    announcementMessage.length > 240 ||
    announcementLinkLabel.length > 60 ||
    (announcementEnabled && announcementMessage.length < 3) ||
    Boolean(announcementLinkLabel) !== Boolean(announcementLinkUrl)
  ) {
    throw new Error("Invalid site configuration.");
  }

  return {
    announcementEnabled,
    announcementMessage,
    announcementTone,
    announcementLinkLabel,
    announcementLinkUrl,
    homepageHeroCards,
    navigationMenus,
  };
}

export function parseTcgAdSelection(value) {
  const slotKey = text(value?.slotKey);
  const adUnitId = text(value?.adUnitId);
  if (!isTcgAdSlotKey(slotKey) || adUnitId.length > 128) {
    throw new Error("Invalid TCGRec advertising selection.");
  }
  return { slotKey, adUnitId: adUnitId || null };
}

export function parseTcgShopAd(value) {
  const name = text(value?.name);
  const shopName = text(value?.shopName);
  const headline = text(value?.headline);
  const template = TCG_SHOP_AD_TEMPLATES.find(
    (candidate) => candidate.key === text(value?.template),
  );
  if (
    name.length < 3 ||
    name.length > 100 ||
    shopName.length < 2 ||
    shopName.length > 80 ||
    headline.length < 3 ||
    headline.length > 100 ||
    !template
  ) {
    throw new Error("Invalid shop advertising creative.");
  }
  const linkUrl = browserUrl(value?.shopUrl, "Shop link", false);
  const logoUrl = browserUrl(value?.logoUrl, "Shop logo");
  let rawItems;
  try {
    const itemsJson = text(value?.itemsJson || value?.cardsJson);
    if (!itemsJson || itemsJson.length > 12_000) throw new Error();
    rawItems = JSON.parse(itemsJson);
  } catch {
    throw new Error("Invalid shop advertising items.");
  }
  if (
    !Array.isArray(rawItems) ||
    rawItems.length < template.minItems ||
    rawItems.length > template.maxItems
  ) {
    throw new Error(
      `Select ${
        template.minItems === template.maxItems
          ? template.maxItems
          : `${template.minItems} to ${template.maxItems}`
      } ${template.mediaKind} for this layout.`,
    );
  }
  const items = rawItems.map((item) => {
    const id = text(item?.id);
    const itemName = text(item?.name);
    if (!id || id.length > 128 || !itemName || itemName.length > 120) {
      throw new Error("Invalid shop advertising items.");
    }
    return {
      id,
      name: itemName,
      imageUrl: browserUrl(
        item?.imageUrl,
        template.mediaKind === "cards" ? "Card image" : "Product image",
      ),
    };
  });
  if (new Set(items.map((item) => item.id)).size !== items.length) {
    throw new Error("Choose a different item for each advertising slot.");
  }
  return {
    name,
    linkUrl,
    altText: `${shopName}: ${headline}`,
    creative: {
      kind: "shop-showcase",
      template: template.key,
      mediaKind: template.mediaKind,
      shopName,
      logoUrl,
      headline,
      items,
    },
  };
}
