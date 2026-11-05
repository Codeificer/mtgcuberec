import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { UnifiedCartPanel } from "@/components/unified-cart-view";
import { MarketplaceCheckoutForm } from "@/components/marketplace-checkout-form";
import { CheckoutForm } from "@/components/checkout-form";
import { GearUnavailable } from "@/components/gear-catalog";
import { readCartId, readOrderId } from "@/lib/cart-session";
import { gearPath } from "@/lib/game-routes";
import {
  getCart,
  getOrder,
  isStoreConfigured,
  listProducts,
  listShippingChoices,
  type CartView,
  type OrderView,
  type ShippingChoice,
} from "@/lib/medusa-store";
import { formatMoney } from "@/lib/storefront.mjs";
import type { Game } from "@/lib/site-data";
import { loadMarketplaceCart } from "@/lib/marketplace-cart";
import {
  getMarketplaceIdentity,
  marketplaceActor,
  marketplaceClient,
} from "@/lib/marketplace-server";
import { giftCardsForOrder } from "@/lib/gift-card-server";
import { ensureMarketplaceAccount } from "@/lib/marketplace-account";

function Hero({
  eyebrow,
  title,
  game,
}: {
  eyebrow: string;
  title: string;
  game?: Game;
}) {
  return (
    <section className="page-hero shop-hero">
      <div className="shell">
        <p className="eyebrow eyebrow--mint">
          {game ? `${game.name} · ${eyebrow}` : eyebrow}
        </p>
        <h1>{title}</h1>
      </div>
    </section>
  );
}

async function loadCart(): Promise<{ cart: CartView | null; failed: boolean }> {
  const cartId = readCartId();
  if (!cartId) return { cart: null, failed: false };
  try {
    return { cart: await getCart(cartId), failed: false };
  } catch {
    return { cart: null, failed: true };
  }
}

export async function CartPage({ game }: { game?: Game }) {
  const configured = isStoreConfigured();
  const loaded = configured ? await loadCart() : { cart: null, failed: true };
  const { failed } = loaded;
  let cart = loaded.cart;
  const marketplace = await loadMarketplaceCart();

  if (cart?.items.length) {
    try {
      const { products } = await listProducts({ limit: 50 });
      const categoryByHandle = new Map(
        products.map((p) => [p.handle, p.category?.handle ?? null]),
      );
      cart = {
        ...cart,
        items: cart.items.map((line) => ({
          ...line,
          categoryHandle:
            (line.productHandle && categoryByHandle.get(line.productHandle)) ||
            null,
        })),
      };
    } catch {
      // Art falls back to the generic illustration.
    }
  }

  return (
    <>
      <Hero eyebrow="Your cart" title="Review fulfillment groups" game={game} />
      <section className="content-section content-section--tint">
        <div className="shell">
          {failed && marketplace.groups.length === 0 ? (
            <GearUnavailable configured={configured} />
          ) : (
            <UnifiedCartPanel
              cart={cart}
              marketplaceGroups={marketplace.groups}
              game={game}
            />
          )}
        </div>
      </section>
    </>
  );
}

export async function CheckoutPage({
  game,
  groupId,
}: {
  game?: Game;
  groupId?: string;
}) {
  const identity = await getMarketplaceIdentity();
  const account = identity ? await ensureMarketplaceAccount(identity.id) : null;
  const addresses = Array.isArray(account?.savedAddresses)
    ? (account.savedAddresses as Array<Record<string, unknown>>)
    : [];
  const defaultAddress =
    addresses.find(
      (address) => address.isDefault === true && address.countryCode === "US",
    ) ??
    addresses.find((address) => address.countryCode === "US") ??
    null;
  const marketplace = await loadMarketplaceCart();
  const marketplaceGroup = groupId?.startsWith("marketplace:")
    ? marketplace.groups.find((group) => group.id === groupId)
    : null;
  if (marketplaceGroup) {
    const storeCreditMinor = identity ? (account?.storeCreditMinor ?? 0) : 0;
    return (
      <>
        <Hero
          eyebrow="Seller checkout"
          title={`Order from ${marketplaceGroup.sellerName}`}
          game={game}
        />
        <section className="content-section content-section--tint">
          <div className="shell">
            <MarketplaceCheckoutForm
              group={marketplaceGroup}
              storeCreditMinor={storeCreditMinor}
              defaultAddress={defaultAddress}
            />
          </div>
        </section>
      </>
    );
  }
  const configured = isStoreConfigured();
  const { cart, failed } = configured
    ? await loadCart()
    : { cart: null, failed: true };
  let shippingChoices: ShippingChoice[] = [];
  let shippingFailed = false;

  if (cart && cart.items.length && cart.requiresShipping) {
    try {
      shippingChoices = await listShippingChoices(cart.id);
    } catch {
      shippingFailed = true;
    }
  }

  return (
    <>
      <Hero eyebrow="Checkout" title="Where should we send it?" game={game} />
      <section className="content-section content-section--tint">
        <div className="shell">
          {failed || shippingFailed ? (
            <GearUnavailable configured={configured} />
          ) : (
            <CheckoutForm
              cart={cart}
              shippingChoices={shippingChoices}
              game={game}
              defaultEmail={identity?.email}
              defaultAddress={defaultAddress}
            />
          )}
        </div>
      </section>
    </>
  );
}

export async function ConfirmationPage({ game }: { game?: Game }) {
  const orderId = readOrderId();
  let order: OrderView | null = null;
  let giftCards = [] as Awaited<ReturnType<typeof giftCardsForOrder>>;
  let marketplaceOrder: any = null;
  if (orderId?.startsWith("mord_")) {
    const identity = await getMarketplaceIdentity();
    if (identity) {
      const result = await marketplaceClient()
        .orders<any>(
          marketplaceActor(identity),
          new URLSearchParams({ role: "buyer", limit: "50" }),
        )
        .catch(() => ({ orders: [] }));
      marketplaceOrder =
        result.orders.find((candidate: any) => candidate.id === orderId) ??
        null;
    }
  } else if (orderId && isStoreConfigured()) {
    try {
      order = await getOrder(orderId);
      if (order) giftCards = await giftCardsForOrder(orderId);
    } catch {
      order = null;
    }
  }

  return (
    <>
      <Hero
        eyebrow="Order placed"
        title={
          order || marketplaceOrder
            ? "Thanks for your order"
            : "No recent order"
        }
        game={game}
      />
      <section className="content-section content-section--tint">
        <div className="shell">
          {marketplaceOrder ? (
            <div className="confirmation">
              <CheckCircle2 aria-hidden="true" className="confirmation__icon" />
              <h2>
                Marketplace order {marketplaceOrder.order_number} is confirmed
              </h2>
              <p>
                This sandbox order is grouped by seller. The seller can now
                record shipment and tracking; no real payment or payout
                occurred.
              </p>
              <dl className="confirmation__totals">
                <div>
                  <dt>Subtotal</dt>
                  <dd>
                    {formatMoney(
                      Number(marketplaceOrder.subtotal_minor) / 100,
                      marketplaceOrder.currency,
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Shipping</dt>
                  <dd>
                    {formatMoney(
                      Number(marketplaceOrder.shipping_minor) / 100,
                      marketplaceOrder.currency,
                    )}
                  </dd>
                </div>
                <div className="confirmation__grand">
                  <dt>Total</dt>
                  <dd>
                    {formatMoney(
                      Number(marketplaceOrder.total_minor) / 100,
                      marketplaceOrder.currency,
                    )}
                  </dd>
                </div>
              </dl>
              <Link className="button" href="/shop">
                Keep shopping
              </Link>
            </div>
          ) : order ? (
            <div className="confirmation">
              <CheckCircle2 aria-hidden="true" className="confirmation__icon" />
              <h2>Order #{order.displayId} is confirmed</h2>
              {order.email && (
                <p>
                  We&apos;ll email updates to <strong>{order.email}</strong>.
                  Payment is collected after you&apos;re contacted — you
                  haven&apos;t been charged.
                </p>
              )}
              {order.items.some((item) => item.title.includes("Gift Card")) &&
                giftCards.length === 0 && (
                  <p>
                    Your gift card is pending. It will activate only after
                    payment is captured.
                  </p>
                )}
              {giftCards.map((card) => (
                <div className="confirmation__gift-card" key={card.id}>
                  <strong>
                    {formatMoney(card.amount, card.currency)} gift card for{" "}
                    {card.recipientName}
                  </strong>
                  <code>{card.code}</code>
                  <Link
                    className="button button--outline button--small"
                    href={`/gift-cards/${encodeURIComponent(card.accessToken)}/print`}
                  >
                    View or print
                  </Link>
                </div>
              ))}
              <ul className="summary-lines">
                {order.items.map((item) => (
                  <li key={item.id}>
                    <span>
                      {item.title}
                      {item.variantTitle && item.variantTitle !== "Default"
                        ? ` · ${item.variantTitle}`
                        : ""}{" "}
                      × {item.quantity}
                    </span>
                    <span>{formatMoney(item.total, order.currency)}</span>
                  </li>
                ))}
              </ul>
              <dl className="confirmation__totals">
                <div>
                  <dt>Subtotal</dt>
                  <dd>{formatMoney(order.subtotal, order.currency)}</dd>
                </div>
                <div>
                  <dt>
                    Shipping
                    {order.shippingMethodName
                      ? ` · ${order.shippingMethodName}`
                      : ""}
                  </dt>
                  <dd>{formatMoney(order.shippingTotal, order.currency)}</dd>
                </div>
                {order.taxTotal > 0 && (
                  <div>
                    <dt>Tax</dt>
                    <dd>{formatMoney(order.taxTotal, order.currency)}</dd>
                  </div>
                )}
                <div className="confirmation__grand">
                  <dt>Total</dt>
                  <dd>{formatMoney(order.total, order.currency)}</dd>
                </div>
              </dl>
              {order.shippingAddress && (
                <address className="confirmation__address">
                  <strong>Shipping to</strong>
                  <br />
                  {order.shippingAddress.name}
                  <br />
                  {order.shippingAddress.address1}
                  {order.shippingAddress.address2
                    ? `, ${order.shippingAddress.address2}`
                    : ""}
                  <br />
                  {order.shippingAddress.city}, {order.shippingAddress.province}{" "}
                  {order.shippingAddress.postalCode}
                </address>
              )}
              <Link className="button" href={gearPath(game)}>
                Keep shopping
              </Link>
            </div>
          ) : (
            <div className="empty-state gear-empty">
              <h2>We can&apos;t find a recent order</h2>
              <p>
                Order details are only shown in the browser that placed the
                order.
              </p>
              <Link className="button button--small" href={gearPath(game)}>
                Browse gear
              </Link>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
