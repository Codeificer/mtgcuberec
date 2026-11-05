import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  createApiKeysWorkflow,
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  createRegionsWorkflow,
  createShippingOptionsWorkflow,
  createShippingProfilesWorkflow,
  createStockLocationsWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateProductCategoriesWorkflow,
  updateProductsWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows";
import {
  ACCESSORY_CATEGORIES,
  LEGACY_ACCESSORY_CATEGORY_HANDLES,
  type AccessoryCategoryHandle,
} from "@repo/commerce-links";
import { GIFT_CARD_AMOUNTS, GIFT_CARD_PRODUCT_HANDLE } from "@repo/gift-cards";

/**
 * Seed script — bootstraps a shippable US store. Safe to re-run: every step
 * looks for existing records first.
 *
 *   • Store currency (USD) and default sales channel
 *   • US region with the built-in system payment provider and a US tax region
 *   • A stock location with a US shipping fulfillment set and two shipping options
 *   • Accessory categories and published products with stocked inventory
 *   • Publishable API key (created if missing) linked to the sales channel
 *
 * Prices are Medusa v2 major units: `24.99` means $24.99.
 *
 * Run via:  npm run seed  (from apps/medusa-backend)
 * Admin user:  npx medusa user -e <email> -p <password>
 */

type SeedVariant = {
  title: string;
  sku: string;
  option: string;
  price: number;
};
type SeedProduct = {
  title: string;
  subtitle: string;
  description: string;
  handle: string;
  category: AccessoryCategoryHandle;
  optionTitle: string;
  weight: number;
  variants: SeedVariant[];
};

const PRODUCTS: SeedProduct[] = [
  {
    title: "Matte Card Sleeves — 100 Pack",
    subtitle: "Standard size, glare-free finish",
    description:
      "Matte standard-size sleeves with a smooth shuffle and a reinforced seam. " +
      "Fits Magic, Pokémon, Lorcana, One Piece, and other standard 63 × 88 mm cards.",
    handle: "matte-card-sleeves-100",
    category: "card-sleeves",
    optionTitle: "Color",
    weight: 120,
    variants: [
      { title: "Black", sku: "SLEEVE-100-BLK", option: "Black", price: 9.99 },
      { title: "Mint", sku: "SLEEVE-100-MNT", option: "Mint", price: 9.99 },
      {
        title: "Ink Blue",
        sku: "SLEEVE-100-BLU",
        option: "Ink Blue",
        price: 9.99,
      },
    ],
  },
  {
    title: "Perfect-Fit Inner Sleeves — 200 Pack",
    subtitle: "Double-sleeve premium cards",
    description:
      "Clear inner sleeves that sit snugly inside a standard outer sleeve so valuable cards stay protected and the deck stays easy to shuffle.",
    handle: "perfect-fit-inner-sleeves-200",
    category: "card-sleeves",
    optionTitle: "Size",
    weight: 140,
    variants: [
      {
        title: "Standard",
        sku: "INNER-200-STD",
        option: "Standard",
        price: 6.49,
      },
    ],
  },
  {
    title: "Magnetic Deck Box — 100+ Cards",
    subtitle: "Holds a sleeved 100-card deck plus tokens",
    description:
      "Hard-shell deck box with a magnetic lid, a divider for tokens, and a recessed label panel.",
    handle: "magnetic-deck-box-100",
    category: "deck-boxes",
    optionTitle: "Color",
    weight: 180,
    variants: [
      { title: "Black", sku: "DECKBOX-100-BLK", option: "Black", price: 14.99 },
      {
        title: "Forest Green",
        sku: "DECKBOX-100-GRN",
        option: "Forest Green",
        price: 14.99,
      },
      {
        title: "Crimson",
        sku: "DECKBOX-100-RED",
        option: "Crimson",
        price: 14.99,
      },
    ],
  },
  {
    title: "Cube Storage Box — 360 Cards",
    subtitle: "Sleeved cube storage with dividers",
    description:
      "Sturdy storage box sized for a sleeved 360-card cube with five printed dividers for colors and archetypes.",
    handle: "cube-storage-box-360",
    category: "deck-boxes",
    optionTitle: "Color",
    weight: 650,
    variants: [
      { title: "Black", sku: "CUBEBOX-360-BLK", option: "Black", price: 24.99 },
      { title: "Navy", sku: "CUBEBOX-360-NVY", option: "Navy", price: 24.99 },
    ],
  },
  {
    title: "Stitched-Edge Playmat",
    subtitle: "24 × 14 in, non-slip rubber base",
    description:
      "Smooth-surface playmat with stitched edges and a natural rubber base that keeps cards and sleeves exactly where you place them.",
    handle: "stitched-edge-playmat",
    category: "playmats",
    optionTitle: "Design",
    weight: 420,
    variants: [
      {
        title: "Ink and Mint",
        sku: "MAT-24-INK",
        option: "Ink and Mint",
        price: 22.99,
      },
      {
        title: "Plain Black",
        sku: "MAT-24-BLK",
        option: "Plain Black",
        price: 19.99,
      },
    ],
  },
  {
    title: "Polyhedral Dice Set — 7 Piece",
    subtitle: "D4, D6, D8, D10, D%, D12, D20",
    description:
      "Seven-piece resin polyhedral set in a drawstring pouch, handy for counters, life totals, and RPG nights.",
    handle: "polyhedral-dice-set-7",
    category: "dice",
    optionTitle: "Finish",
    weight: 60,
    variants: [
      {
        title: "Mint Marble",
        sku: "DICE-7-MNT",
        option: "Mint Marble",
        price: 8.99,
      },
      { title: "Midnight", sku: "DICE-7-MID", option: "Midnight", price: 8.99 },
    ],
  },
  {
    title: "Life Counter Dial Set — 4 Pack",
    subtitle: "Spin-down dials for multiplayer pods",
    description:
      "Four high-contrast spin-down life counters that are easy to read across the table in Commander pods.",
    handle: "life-counter-dials-4",
    category: "life-counters",
    optionTitle: "Pack",
    weight: 90,
    variants: [
      { title: "4 Pack", sku: "DIAL-4", option: "4 Pack", price: 11.99 },
    ],
  },
  {
    title: "9-Pocket Card Binder",
    subtitle: "Zip-around binder with 20 pages",
    description:
      "Zippered 9-pocket binder with twenty side-loading pages (360 cards) and a padded cover for collection trading.",
    handle: "nine-pocket-card-binder",
    category: "storage-binders",
    optionTitle: "Color",
    weight: 780,
    variants: [
      { title: "Black", sku: "BINDER-9-BLK", option: "Black", price: 29.99 },
      { title: "Grey", sku: "BINDER-9-GRY", option: "Grey", price: 29.99 },
    ],
  },
  {
    title: "Archival 9-Pocket Pages — 100 Pack",
    subtitle: "Acid-free, side-loading binder pages",
    description:
      "Clear, acid-free polypropylene pages with nine side-loading pockets per side. Fits standard three-ring binders and protects up to 1,800 cards.",
    handle: "archival-nine-pocket-pages-100",
    category: "protective-pages",
    optionTitle: "Pack",
    weight: 920,
    variants: [
      {
        title: "100 Pack",
        sku: "PAGES-9-100",
        option: "100 Pack",
        price: 24.99,
      },
    ],
  },
];

const GIFT_CARD_PRODUCT = {
  title: "TCGRec Digital Gift Card",
  subtitle: "Email it or print it after payment",
  description:
    "Give store credit for cards and accessories across TCGRec. The card is activated only after payment is captured.",
  handle: GIFT_CARD_PRODUCT_HANDLE,
  optionTitle: "Amount",
};

const STOCK_PER_VARIANT = 100;
const COUNTRY = "us";

export default async function seedStore({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const link = container.resolve(ContainerRegistrationKeys.LINK);
  const storeModule = container.resolve(Modules.STORE);
  const fulfillmentModule = container.resolve(Modules.FULFILLMENT);
  const apiKeyModule = container.resolve(Modules.API_KEY);

  // ── Store + sales channel ────────────────────────────────────────────────
  const [store] = await storeModule.listStores();
  if (!store?.default_sales_channel_id) {
    throw new Error(
      "The default store has no sales channel. Run `npm run db:migrate` first.",
    );
  }
  const salesChannelId = store.default_sales_channel_id;

  logger.info("Configuring store currency…");
  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: store.id },
      update: {
        name: "TCGRec Store",
        supported_currencies: [{ currency_code: "usd", is_default: true }],
      },
    },
  });

  // ── Region + tax ─────────────────────────────────────────────────────────
  logger.info("Ensuring United States region…");
  const { data: existingRegions } = await query.graph({
    entity: "region",
    fields: ["id", "name"],
    filters: { name: "United States" },
  });
  let regionId = existingRegions[0]?.id as string | undefined;
  if (!regionId) {
    const { result } = await createRegionsWorkflow(container).run({
      input: {
        regions: [
          {
            name: "United States",
            currency_code: "usd",
            countries: [COUNTRY],
            payment_providers: ["pp_system_default"],
          },
        ],
      },
    });
    regionId = result[0].id;
    await createTaxRegionsWorkflow(container).run({
      input: [{ country_code: COUNTRY, provider_id: "tp_system" }],
    });
  }

  // ── Stock location + fulfillment ─────────────────────────────────────────
  logger.info("Ensuring stock location and shipping…");
  const { data: existingLocations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name", "fulfillment_sets.id"],
    filters: { name: "TCGRec Warehouse" },
  });
  let locationId = existingLocations[0]?.id as string | undefined;
  const hasFulfillmentSet =
    (existingLocations[0]?.fulfillment_sets?.length ?? 0) > 0;
  if (!locationId) {
    const { result } = await createStockLocationsWorkflow(container).run({
      input: {
        locations: [
          {
            name: "TCGRec Warehouse",
            address: {
              city: "Austin",
              country_code: "US",
              address_1: "100 Congress Ave",
            },
          },
        ],
      },
    });
    locationId = result[0].id;
    await updateStoresWorkflow(container).run({
      input: {
        selector: { id: store.id },
        update: { default_location_id: locationId },
      },
    });
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: locationId },
      [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
    });
    await linkSalesChannelsToStockLocationWorkflow(container).run({
      input: { id: locationId, add: [salesChannelId] },
    });
  }

  let [shippingProfile] = await fulfillmentModule.listShippingProfiles({
    type: "default",
  });
  if (!shippingProfile) {
    const { result } = await createShippingProfilesWorkflow(container).run({
      input: { data: [{ name: "Default Shipping Profile", type: "default" }] },
    });
    shippingProfile = result[0];
  }

  if (!hasFulfillmentSet) {
    const fulfillmentSet = await fulfillmentModule.createFulfillmentSets({
      name: "TCGRec US delivery",
      type: "shipping",
      service_zones: [
        {
          name: "United States",
          geo_zones: [{ country_code: COUNTRY, type: "country" }],
        },
      ],
    });
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: locationId },
      [Modules.FULFILLMENT]: { fulfillment_set_id: fulfillmentSet.id },
    });

    const rules = [
      { attribute: "enabled_in_store", value: "true", operator: "eq" as const },
      { attribute: "is_return", value: "false", operator: "eq" as const },
    ];
    await createShippingOptionsWorkflow(container).run({
      input: [
        {
          name: "Standard Shipping",
          price_type: "flat",
          provider_id: "manual_manual",
          service_zone_id: fulfillmentSet.service_zones[0].id,
          shipping_profile_id: shippingProfile.id,
          type: {
            label: "Standard",
            description: "Delivered in 3–5 business days.",
            code: "standard",
          },
          prices: [
            { currency_code: "usd", amount: 4.99 },
            { region_id: regionId, amount: 4.99 },
          ],
          rules,
        },
        {
          name: "Express Shipping",
          price_type: "flat",
          provider_id: "manual_manual",
          service_zone_id: fulfillmentSet.service_zones[0].id,
          shipping_profile_id: shippingProfile.id,
          type: {
            label: "Express",
            description: "Delivered in 1–2 business days.",
            code: "express",
          },
          prices: [
            { currency_code: "usd", amount: 12.99 },
            { region_id: regionId, amount: 12.99 },
          ],
          rules,
        },
      ],
    });
  }

  // ── Publishable API key ──────────────────────────────────────────────────
  logger.info("Ensuring publishable API key linked to the sales channel…");
  let [publishableKey] = await apiKeyModule.listApiKeys({
    type: "publishable",
  });
  if (!publishableKey) {
    const { result } = await createApiKeysWorkflow(container).run({
      input: {
        api_keys: [
          { title: "TCGRec Storefront", type: "publishable", created_by: "" },
        ],
      },
    });
    publishableKey = result[0];
  }
  await linkSalesChannelsToApiKeyWorkflow(container).run({
    input: { id: publishableKey.id, add: [salesChannelId] },
  });

  // ── Categories ───────────────────────────────────────────────────────────
  logger.info("Ensuring product categories…");
  const { data: existingCategories } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle"],
  });
  const categoryIds = new Map<string, string>(
    existingCategories.map((category) => [
      category.handle as string,
      category.id as string,
    ]),
  );
  const missingCategories = ACCESSORY_CATEGORIES.filter(
    (category) => !categoryIds.has(category.handle),
  );
  if (missingCategories.length > 0) {
    const { result } = await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: missingCategories.map((category) => ({
          ...category,
          is_active: true,
        })),
      },
    });
    for (const category of result)
      categoryIds.set(category.handle, category.id);
  }

  // Old development databases used three combined category handles. Keep the
  // seed rerunnable while hiding those obsolete filters after products move to
  // the canonical seven-category taxonomy.
  const legacyCategories = existingCategories.filter((category) =>
    LEGACY_ACCESSORY_CATEGORY_HANDLES.includes(
      category.handle as (typeof LEGACY_ACCESSORY_CATEGORY_HANDLES)[number],
    ),
  );
  for (const category of legacyCategories) {
    await updateProductCategoriesWorkflow(container).run({
      input: {
        selector: { id: category.id as string },
        update: { is_active: false },
      },
    });
  }

  // ── Products ─────────────────────────────────────────────────────────────
  logger.info("Ensuring products…");
  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "categories.handle"],
  });
  const existingHandles = new Set(
    existingProducts.map((product) => product.handle as string),
  );
  const newProducts = PRODUCTS.filter(
    (product) => !existingHandles.has(product.handle),
  );
  if (newProducts.length > 0) {
    await createProductsWorkflow(container).run({
      input: {
        products: newProducts.map((product) => ({
          title: product.title,
          subtitle: product.subtitle,
          description: product.description,
          handle: product.handle,
          status: "published" as const,
          weight: product.weight,
          shipping_profile_id: shippingProfile.id,
          categories: [{ id: categoryIds.get(product.category)! }],
          sales_channels: [{ id: salesChannelId }],
          options: [
            {
              title: product.optionTitle,
              values: product.variants.map((v) => v.option),
            },
          ],
          variants: product.variants.map((variant) => ({
            title: variant.title,
            sku: variant.sku,
            manage_inventory: true,
            options: { [product.optionTitle]: variant.option },
            prices: [{ currency_code: "usd", amount: variant.price }],
          })),
        })),
      },
    });
  }

  if (!existingHandles.has(GIFT_CARD_PRODUCT.handle)) {
    await createProductsWorkflow(container).run({
      input: {
        products: [
          {
            title: GIFT_CARD_PRODUCT.title,
            subtitle: GIFT_CARD_PRODUCT.subtitle,
            description: GIFT_CARD_PRODUCT.description,
            handle: GIFT_CARD_PRODUCT.handle,
            status: "published" as const,
            is_giftcard: true,
            discountable: false,
            shipping_profile_id: shippingProfile.id,
            sales_channels: [{ id: salesChannelId }],
            options: [
              {
                title: GIFT_CARD_PRODUCT.optionTitle,
                values: GIFT_CARD_AMOUNTS.map((amount) => `$${amount}`),
              },
            ],
            variants: GIFT_CARD_AMOUNTS.map((amount) => ({
              title: `$${amount}`,
              sku: `GIFT-${amount}`,
              manage_inventory: false,
              options: { [GIFT_CARD_PRODUCT.optionTitle]: `$${amount}` },
              prices: [{ currency_code: "usd", amount }],
            })),
          },
        ],
      },
    });
  }

  const seededByHandle = new Map(
    PRODUCTS.map((product) => [product.handle, product]),
  );
  const productsToRecategorize = existingProducts.flatMap((product) => {
    const seedProduct = seededByHandle.get(product.handle as string);
    if (
      !seedProduct ||
      product.categories?.some(
        (category) => category?.handle === seedProduct.category,
      )
    )
      return [];
    return [
      {
        id: product.id as string,
        categories: [{ id: categoryIds.get(seedProduct.category)! }],
      },
    ];
  });
  if (productsToRecategorize.length > 0) {
    logger.info("Updating seeded product categories…");
    await updateProductsWorkflow(container).run({
      input: { products: productsToRecategorize },
    });
  }

  // ── Inventory ────────────────────────────────────────────────────────────
  logger.info("Ensuring inventory levels…");
  const { data: inventoryItems } = await query.graph({
    entity: "inventory_item",
    fields: ["id", "location_levels.location_id"],
  });
  const unstocked = inventoryItems.filter(
    (item) =>
      !item.location_levels?.some((level) => level?.location_id === locationId),
  );
  if (unstocked.length > 0) {
    await createInventoryLevelsWorkflow(container).run({
      input: {
        inventory_levels: unstocked.map((item) => ({
          inventory_item_id: item.id as string,
          location_id: locationId!,
          stocked_quantity: STOCK_PER_VARIANT,
        })),
      },
    });
  }

  logger.info(
    `✅ Seed complete: ${PRODUCTS.length + 1} products, ${unstocked.length} inventory items newly stocked.`,
  );
}
