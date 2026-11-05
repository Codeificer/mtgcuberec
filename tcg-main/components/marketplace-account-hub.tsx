"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Bell,
  Bookmark,
  Boxes,
  Coins,
  Languages,
  Search,
  Store,
  Tags,
} from "lucide-react";

type Item = Record<string, any>;
type Account = {
  watchlist: Item[];
  savedSearches: Item[];
  restockAlerts: Item[];
  sellerFollows: Item[];
  printingPreferences: Item;
  rewardPoints: number;
  storeCreditMinor: number;
  rewardLedger: Item[];
  tradeIns: Item[];
  releaseWaitlists: Item[];
  buylistEntries: Item[];
  sellerBundles: Item[];
  sellerAnnouncements: Item[];
  sellerSlug: string | null;
};

function money(minor: number) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
  }).format(minor / 100);
}

async function responseData(response: Response) {
  const text = await response.text();
  if (!text) return { error: "Marketplace tools returned an empty response." };
  try {
    return JSON.parse(text) as { account?: Account; error?: string };
  } catch {
    return { error: "Marketplace tools returned an invalid response." };
  }
}

export default function MarketplaceAccountHub() {
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch("/api/marketplace/account", { cache: "no-store" })
      .then(async (response) => {
        const data = await responseData(response);
        if (response.status === 401) {
          window.location.assign("/auth/signin?returnTo=%2Fmarketplace");
          return;
        }
        if (!response.ok)
          throw new Error(data.error ?? "Could not load marketplace tools.");
        if (!data.account)
          throw new Error("Marketplace account data was not returned.");
        setAccount(data.account);
      })
      .catch((reason) =>
        setError(
          reason instanceof Error
            ? reason.message
            : "Could not load marketplace tools.",
        ),
      );
  }, []);
  async function action(body: unknown) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/marketplace/account", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await responseData(response);
      if (!response.ok)
        throw new Error(data.error ?? "Could not save this change.");
      if (!data.account)
        throw new Error("Marketplace account data was not returned.");
      setAccount(data.account);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not save this change.",
      );
    } finally {
      setBusy(false);
    }
  }
  function formObject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    return new FormData(event.currentTarget);
  }
  if (!account)
    return (
      <div className="auth-shell">
        <div className="form-card">
          <p className="eyebrow eyebrow--mint">Marketplace</p>
          <h1>Your marketplace tools</h1>
          <p>{error || "Loading saved tools…"}</p>
        </div>
      </div>
    );
  return (
    <>
      <section className="page-hero marketplace-hub-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">Your TCGRec marketplace</p>
          <h1>Watch, optimize, trade, and earn.</h1>
          <p>
            Saved card research, availability alerts, seller updates, printing
            preferences, trade-in credit, and rewards now travel with your
            account.
          </p>
          <div className="marketplace-balance">
            <span>
              <Coins /> <strong>{account.rewardPoints.toLocaleString()}</strong>{" "}
              points
            </span>
            <span>
              <strong>{money(account.storeCreditMinor)}</strong> checkout credit
            </span>
          </div>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell marketplace-hub-grid">
          <section className="marketplace-tool-card marketplace-tool-card--wide">
            <header>
              <Bookmark />
              <div>
                <p className="eyebrow">Card watchlists</p>
                <h2>Cards and exact printings</h2>
              </div>
              <span>{account.watchlist.length}</span>
            </header>
            {account.watchlist.length ? (
              <ul className="marketplace-saved-list">
                {account.watchlist.map((item) => (
                  <li key={item.id}>
                    {item.imageUrl && <img src={item.imageUrl} alt="" />}
                    <span>
                      <strong>{item.cardName}</strong>
                      <small>
                        {item.exactPrinting
                          ? `${item.setName} · #${item.collectorNumber}`
                          : "Any printing"}
                      </small>
                    </span>
                    <button
                      onClick={() =>
                        action({ action: "watchlist.remove", id: item.id })
                      }
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="marketplace-empty">
                Use “Watch this printing” on a card page to start a private
                watchlist without changing your shopping list.
              </p>
            )}
          </section>
          <section className="marketplace-tool-card">
            <header>
              <Languages />
              <div>
                <p className="eyebrow">Printing profile</p>
                <h2>Automatic preferences</h2>
              </div>
            </header>
            <form
              onSubmit={(event) => {
                const data = formObject(event);
                void action({
                  action: "preferences.update",
                  preferences: {
                    priority: data.get("priority"),
                    languages: String(data.get("languages") || "en")
                      .split(",")
                      .map((value) => value.trim())
                      .filter(Boolean),
                    allowAlternates: data.get("allowAlternates") === "on",
                  },
                });
              }}
            >
              <label>
                Prefer
                <select
                  className="field"
                  name="priority"
                  defaultValue={
                    account.printingPreferences.priority ?? "CHEAPEST"
                  }
                >
                  <option value="CHEAPEST">Cheapest landed copy</option>
                  <option value="ORIGINAL">Original printing</option>
                  <option value="FOIL">Foil</option>
                  <option value="BORDERLESS">Borderless</option>
                  <option value="LANGUAGE">Preferred language</option>
                </select>
              </label>
              <label>
                Languages, in order
                <input
                  className="field"
                  name="languages"
                  defaultValue={(
                    account.printingPreferences.languages ?? ["en"]
                  ).join(", ")}
                />
              </label>
              <label className="check-row">
                <input
                  type="checkbox"
                  name="allowAlternates"
                  defaultChecked={
                    account.printingPreferences.allowAlternates ?? true
                  }
                />{" "}
                Use the next-best printing when unavailable
              </label>
              <button className="button button--small" disabled={busy}>
                Save profile
              </button>
            </form>
          </section>
          <section className="marketplace-tool-card">
            <header>
              <Search />
              <div>
                <p className="eyebrow">Saved searches</p>
                <h2>New-match alerts</h2>
              </div>
              <span>{account.savedSearches.length}</span>
            </header>
            <form
              onSubmit={(event) => {
                const data = formObject(event);
                const q = String(data.get("q"));
                void action({
                  action: "savedSearch.add",
                  search: {
                    name: String(data.get("name")),
                    gameSlug: null,
                    path: `/shop?q=${encodeURIComponent(q)}`,
                    query: { q },
                    notify: true,
                  },
                });
                event.currentTarget.reset();
              }}
            >
              <input
                className="field"
                name="name"
                placeholder="Search name"
                required
              />
              <input
                className="field"
                name="q"
                placeholder="Card, set, seller, or accessory"
                required
              />
              <button className="button button--small" disabled={busy}>
                Save and notify
              </button>
            </form>
            <ul className="compact-record-list">
              {account.savedSearches.map((item) => (
                <li key={item.id}>
                  <Link href={item.path}>
                    <strong>{item.name}</strong>
                    <small>{item.query?.q}</small>
                  </Link>
                  <button
                    onClick={() =>
                      action({ action: "savedSearch.remove", id: item.id })
                    }
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section className="marketplace-tool-card">
            <header>
              <Bell />
              <div>
                <p className="eyebrow">Restock & release alerts</p>
                <h2>Availability watches</h2>
              </div>
              <span>
                {account.restockAlerts.length + account.releaseWaitlists.length}
              </span>
            </header>
            <ul className="compact-record-list">
              {[...account.restockAlerts, ...account.releaseWaitlists].map(
                (item) => (
                  <li key={item.id}>
                    <span>
                      <strong>{item.label ?? item.releaseName}</strong>
                      <small>
                        {item.targetType
                          ? `${item.targetType.toLowerCase()} restock`
                          : "Preorder waitlist"}
                      </small>
                    </span>
                  </li>
                ),
              )}
            </ul>
            {!account.restockAlerts.length &&
              !account.releaseWaitlists.length && (
                <p className="marketplace-empty">
                  Create alerts from unavailable card, accessory,
                  exact-printing, and upcoming-release pages.
                </p>
              )}
          </section>
          <section className="marketplace-tool-card">
            <header>
              <Store />
              <div>
                <p className="eyebrow">Follow sellers</p>
                <h2>Storefront feed</h2>
              </div>
              <span>{account.sellerFollows.length}</span>
            </header>
            <ul className="compact-record-list">
              {account.sellerFollows.map((item) => (
                <li key={item.id}>
                  <Link href={`/shop/sellers/${item.sellerSlug}`}>
                    <strong>{item.sellerName}</strong>
                    <small>Inventory · promotions · announcements</small>
                  </Link>
                  <button
                    onClick={() =>
                      action({
                        action: "sellerFollow.toggle",
                        sellerSlug: item.sellerSlug,
                        sellerName: item.sellerName,
                      })
                    }
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
            {!account.sellerFollows.length && (
              <p className="marketplace-empty">
                Follow a seller from their storefront to surface new inventory
                and shop updates here.
              </p>
            )}
          </section>
          <section className="marketplace-tool-card marketplace-tool-card--wide">
            <header>
              <Coins />
              <div>
                <p className="eyebrow">Trade-in credit & rewards</p>
                <h2>Turn cards and activity into balance</h2>
              </div>
            </header>
            <div className="rewards-grid">
              <div>
                <strong>{money(account.storeCreditMinor)}</strong>
                <span>Available TCGRec credit</span>
              </div>
              <div>
                <strong>{account.rewardPoints.toLocaleString()}</strong>
                <span>Reward points</span>
              </div>
            </div>
            <form
              className="inline-market-form"
              onSubmit={(event) => {
                const data = formObject(event);
                void action({
                  action: "tradeIn.create",
                  items: [
                    {
                      name: String(data.get("name")),
                      quantity: Number(data.get("quantity")),
                      referencePriceMinor: Math.round(
                        Number(data.get("referencePrice")) * 100,
                      ),
                    },
                  ],
                });
                event.currentTarget.reset();
              }}
            >
              <input
                className="field"
                name="name"
                placeholder="Card or lot"
                required
              />
              <input
                className="field"
                name="quantity"
                type="number"
                min="1"
                max="99"
                defaultValue="1"
                required
              />
              <input
                className="field"
                name="referencePrice"
                type="number"
                min="0"
                step="0.01"
                placeholder="Reference value"
                required
              />
              <button className="button button--small" disabled={busy}>
                Get trade-in quote
              </button>
            </form>
            <ul className="compact-record-list">
              {account.tradeIns.map((item) => (
                <li key={item.id}>
                  <span>
                    <strong>{item.items?.[0]?.name}</strong>
                    <small>
                      {money(item.estimateMinor)} credit ·{" "}
                      {item.status.toLowerCase()}
                    </small>
                  </span>
                  {item.status === "QUOTED" && (
                    <button
                      onClick={() =>
                        action({ action: "tradeIn.accept", id: item.id })
                      }
                    >
                      Accept
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <p className="form-note">
              Earn points from eligible purchases, verified reviews, referrals,
              and promotions. Accepted trade-ins become TCGRec credit for
              marketplace checkout.
            </p>
          </section>
          <section className="marketplace-tool-card marketplace-tool-card--wide">
            <header>
              <Tags />
              <div>
                <p className="eyebrow">Seller programs</p>
                <h2>Buylists, bundles, and storefront news</h2>
              </div>
            </header>
            <div className="seller-program-grid">
              <form
                onSubmit={(event) => {
                  const data = formObject(event);
                  void action({
                    action: "seller.buylist.add",
                    entry: {
                      gameSlug: String(data.get("gameSlug")),
                      cardName: String(data.get("cardName")),
                      printingId: "",
                      condition: "ANY",
                      priceMinor: Math.round(Number(data.get("price")) * 100),
                      quantityWanted: Number(data.get("quantity")),
                      currency: "USD",
                    },
                  });
                  event.currentTarget.reset();
                }}
              >
                <h3>Publish a buylist row</h3>
                <select
                  className="field"
                  name="gameSlug"
                  defaultValue="magic-the-gathering"
                >
                  <option value="magic-the-gathering">Magic</option>
                  <option value="pokemon-tcg">Pokémon</option>
                  <option value="one-piece-card-game">One Piece</option>
                  <option value="dragon-ball-super">Dragon Ball</option>
                  <option value="lorcana">Lorcana</option>
                  <option value="star-wars-unlimited">Star Wars</option>
                </select>
                <input
                  className="field"
                  name="cardName"
                  placeholder="Card or exact printing"
                  required
                />
                <input
                  className="field"
                  name="price"
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="Buy price"
                  required
                />
                <input
                  className="field"
                  name="quantity"
                  type="number"
                  min="1"
                  defaultValue="4"
                  required
                />
                <button className="button button--small">
                  Publish buy offer
                </button>
              </form>
              <form
                onSubmit={(event) => {
                  const data = formObject(event);
                  void action({
                    action: "seller.bundle.add",
                    bundle: {
                      name: String(data.get("name")),
                      description: String(data.get("description")),
                      kind: data.get("kind"),
                      priceMinor: Math.round(Number(data.get("price")) * 100),
                      itemCount: Number(data.get("itemCount")),
                      currency: "USD",
                    },
                  });
                  event.currentTarget.reset();
                }}
              >
                <h3>Create a bundle</h3>
                <input
                  className="field"
                  name="name"
                  placeholder="Bundle name"
                  required
                />
                <select className="field" name="kind">
                  <option value="DECK_CORE">Deck core</option>
                  <option value="PLAYSET">Playset</option>
                  <option value="SET_LOT">Set lot</option>
                  <option value="ACCESSORY_KIT">Accessory kit</option>
                </select>
                <textarea
                  className="field"
                  name="description"
                  placeholder="What is included?"
                  minLength={10}
                  required
                />
                <input
                  className="field"
                  name="itemCount"
                  type="number"
                  min="1"
                  placeholder="Item count"
                  required
                />
                <input
                  className="field"
                  name="price"
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="Bundle price"
                  required
                />
                <button className="button button--small">Publish bundle</button>
              </form>
              <form
                onSubmit={(event) => {
                  const data = formObject(event);
                  void action({
                    action: "seller.announcement.add",
                    title: String(data.get("title")),
                    message: String(data.get("message")),
                    promotion: data.get("promotion") === "on",
                  });
                  event.currentTarget.reset();
                }}
              >
                <h3>Post a storefront update</h3>
                <input
                  className="field"
                  name="title"
                  placeholder="Announcement title"
                  required
                />
                <textarea
                  className="field"
                  name="message"
                  placeholder="New inventory, shipping update, or promotion"
                  minLength={10}
                  required
                />
                <label className="check-row">
                  <input type="checkbox" name="promotion" /> Promotion
                </label>
                <button className="button button--small">Publish update</button>
              </form>
            </div>
            <div className="program-counts">
              <span>
                <Boxes /> {account.buylistEntries.length} buylist rows
              </span>
              <span>
                <Tags /> {account.sellerBundles.length} bundles
              </span>
              <span>
                <Bell /> {account.sellerAnnouncements.length} updates
              </span>
            </div>
          </section>
          {error && (
            <p className="form-error marketplace-hub-error" role="alert">
              {error}
            </p>
          )}
        </div>
      </section>
    </>
  );
}
