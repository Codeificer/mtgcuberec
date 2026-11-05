"use client";

import { useState } from "react";
import { TCG_SHOP_AD_TEMPLATES } from "@repo/tcg-config";
import type {
  TcgShopAdItem,
  TcgShopAdTemplate,
  TcgShopAdTemplateKey,
} from "@repo/tcg-config";
import { createTcgShopAdAction } from "@/app/actions";
import { ShopAdPreview } from "@/components/shop-ad-preview";

type SearchCard = TcgShopAdItem & { detail: string };

const EMPTY_PRODUCTS = Array.from({ length: 3 }, (_, index) => ({
  id: `product-${index + 1}`,
  name: "",
  imageUrl: "",
}));

export function ShopAdBuilder() {
  const [template, setTemplate] =
    useState<TcgShopAdTemplateKey>("three-card-fan");
  const [shopName, setShopName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [headline, setHeadline] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchCard[]>([]);
  const [cards, setCards] = useState<TcgShopAdItem[]>([]);
  const [products, setProducts] = useState<TcgShopAdItem[]>(EMPTY_PRODUCTS);
  const [message, setMessage] = useState(
    "Search for exact card printings to fill the layout.",
  );
  const [searching, setSearching] = useState(false);
  const templateDefinition =
    TCG_SHOP_AD_TEMPLATES.find((candidate) => candidate.key === template) ??
    TCG_SHOP_AD_TEMPLATES[0];
  const isProductLayout = templateDefinition.mediaKind === "products";
  const visibleProducts = products.slice(0, templateDefinition.maxItems);
  const productFieldsComplete = visibleProducts.every(
    (product) =>
      Boolean(product.name.trim()) === Boolean(product.imageUrl.trim()),
  );
  const selectedProducts = visibleProducts.filter(
    (product) => product.name.trim() && product.imageUrl.trim(),
  );
  const items = isProductLayout ? selectedProducts : cards;
  const hasRequiredItems =
    items.length >= templateDefinition.minItems &&
    items.length <= templateDefinition.maxItems &&
    (!isProductLayout || productFieldsComplete);

  function chooseTemplate(nextTemplate: TcgShopAdTemplate) {
    setTemplate(nextTemplate.key);
    setCards((current) => current.slice(0, nextTemplate.maxItems));
  }

  async function searchCards() {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setMessage("Enter at least two characters.");
      return;
    }
    setSearching(true);
    setMessage("Searching the card catalog…");
    try {
      const response = await fetch(
        `/api/advertising/cards?q=${encodeURIComponent(trimmed)}`,
      );
      const body = (await response.json()) as {
        items?: SearchCard[];
        error?: string;
      };
      if (!response.ok) throw new Error(body.error || "Card search failed.");
      const nextResults = body.items ?? [];
      setResults(nextResults);
      setMessage(
        nextResults.length
          ? `${nextResults.length} printings found. Choose one for the next open slot.`
          : "No image-ready printings found. Try another card name.",
      );
    } catch (error) {
      setResults([]);
      setMessage(
        error instanceof Error ? error.message : "Card search is unavailable.",
      );
    } finally {
      setSearching(false);
    }
  }

  function addCard(card: SearchCard) {
    setCards((current) => {
      if (current.some((candidate) => candidate.id === card.id)) return current;
      if (current.length >= templateDefinition.maxItems) return current;
      return [
        ...current,
        { id: card.id, name: card.name, imageUrl: card.imageUrl },
      ];
    });
  }

  function updateProduct(
    index: number,
    field: "name" | "imageUrl",
    value: string,
  ) {
    setProducts((current) =>
      current.map((product, productIndex) =>
        productIndex === index ? { ...product, [field]: value } : product,
      ),
    );
  }

  return (
    <form action={createTcgShopAdAction} className="shop-ad-builder">
      <div className="shop-ad-builder__fields">
        <label>
          Library name
          <input
            name="name"
            minLength={3}
            maxLength={100}
            placeholder="October partner · three-card fan"
            required
          />
          <small>Internal label used by the placement picker.</small>
        </label>
        <label>
          Shop name
          <input
            name="shopName"
            value={shopName}
            onChange={(event) => setShopName(event.target.value)}
            minLength={2}
            maxLength={80}
            placeholder="Example Cards"
            required
          />
        </label>
        <label>
          Shop link
          <input
            name="shopUrl"
            type="url"
            placeholder="https://shop.example.com/featured"
            required
          />
          <small>The entire public ad links here in a sponsored tab.</small>
        </label>
        <label>
          Logo image URL
          <input
            name="logoUrl"
            value={logoUrl}
            onChange={(event) => setLogoUrl(event.target.value)}
            placeholder="https://shop.example.com/logo.png"
            required
          />
          <small>Use a square or horizontal HTTPS PNG, JPG, or WebP.</small>
        </label>
        <label className="shop-ad-builder__headline">
          Headline
          <input
            name="headline"
            value={headline}
            onChange={(event) => setHeadline(event.target.value)}
            minLength={3}
            maxLength={100}
            placeholder="Find the card your deck needs."
            required
          />
        </label>
      </div>

      <fieldset className="shop-ad-template-picker">
        <legend>Ad layout</legend>
        {TCG_SHOP_AD_TEMPLATES.map((candidate) => (
          <label
            className={candidate.key === template ? "is-selected" : ""}
            key={candidate.key}
          >
            <input
              type="radio"
              name="template"
              value={candidate.key}
              checked={candidate.key === template}
              onChange={() => chooseTemplate(candidate)}
            />
            <strong>{candidate.label}</strong>
            <span>{candidate.description}</span>
            <small>
              {candidate.minItems === candidate.maxItems
                ? `${candidate.maxItems} ${candidate.mediaKind === "cards" ? "card" : "product"} slot${candidate.maxItems === 1 ? "" : "s"}`
                : `${candidate.minItems}–${candidate.maxItems} product slots`}
            </small>
          </label>
        ))}
      </fieldset>

      <ShopAdPreview
        template={template}
        shopName={shopName}
        logoUrl={logoUrl}
        headline={headline}
        items={items}
      />

      {isProductLayout ? (
        <section
          className="shop-ad-product-picker"
          aria-labelledby="product-picker-title"
        >
          <div>
            <p className="eyebrow">Product artwork</p>
            <h3 id="product-picker-title">
              {templateDefinition.minItems === templateDefinition.maxItems
                ? `Add ${templateDefinition.maxItems === 1 ? "one product" : `${templateDefinition.maxItems} products`}`
                : `Add ${templateDefinition.minItems} to ${templateDefinition.maxItems} products`}
            </h3>
            <p>
              Use secure image URLs for sealed product, accessories, apparel,
              supplies, or any other non-card merchandise.
            </p>
          </div>
          <div className="shop-ad-product-fields">
            {visibleProducts.map((product, index) => (
              <fieldset key={product.id}>
                <legend>Product {index + 1}</legend>
                <label>
                  Product name
                  <input
                    value={product.name}
                    onChange={(event) =>
                      updateProduct(index, "name", event.target.value)
                    }
                    maxLength={120}
                    placeholder={
                      index < templateDefinition.minItems
                        ? "Premium deck box"
                        : "Optional"
                    }
                    required={index < templateDefinition.minItems}
                  />
                </label>
                <label>
                  Product image URL
                  <input
                    type="url"
                    value={product.imageUrl}
                    onChange={(event) =>
                      updateProduct(index, "imageUrl", event.target.value)
                    }
                    placeholder="https://shop.example.com/product.webp"
                    required={index < templateDefinition.minItems}
                  />
                </label>
              </fieldset>
            ))}
          </div>
          {!productFieldsComplete ? (
            <p className="shop-ad-card-picker__message" aria-live="polite">
              Each product needs both a name and an image URL.
            </p>
          ) : null}
        </section>
      ) : (
        <section
          className="shop-ad-card-picker"
          aria-labelledby="card-picker-title"
        >
          <div>
            <p className="eyebrow">Card artwork</p>
            <h3 id="card-picker-title">
              Fill {templateDefinition.maxItems} card slot
              {templateDefinition.maxItems === 1 ? "" : "s"}
            </h3>
          </div>
          <div className="shop-ad-card-picker__search">
            <label>
              <span>Card name</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void searchCards();
                  }
                }}
                minLength={2}
                maxLength={100}
                placeholder="Search Black Lotus, Sol Ring…"
              />
            </label>
            <button
              className="button button--secondary"
              type="button"
              onClick={() => void searchCards()}
              disabled={searching}
            >
              {searching ? "Searching…" : "Search cards"}
            </button>
          </div>
          <p className="shop-ad-card-picker__message" aria-live="polite">
            {message}
          </p>
          {results.length ? (
            <div className="shop-ad-card-results">
              {results.map((card) => {
                const selected = cards.some(
                  (candidate) => candidate.id === card.id,
                );
                return (
                  <button
                    type="button"
                    onClick={() => addCard(card)}
                    disabled={
                      selected || cards.length >= templateDefinition.maxItems
                    }
                    key={card.id}
                  >
                    <img src={card.imageUrl} alt="" />
                    <span>
                      <strong>{card.name}</strong>
                      <small>{card.detail || "Exact printing"}</small>
                    </span>
                    <em>{selected ? "Added" : "Add"}</em>
                  </button>
                );
              })}
            </div>
          ) : null}
          {cards.length ? (
            <div className="shop-ad-selected-cards">
              {cards.map((card, index) => (
                <div key={card.id}>
                  <img src={card.imageUrl} alt="" />
                  <span>
                    <small>Slot {index + 1}</small>
                    <strong>{card.name}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCards((current) =>
                        current.filter((candidate) => candidate.id !== card.id),
                      )
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </section>
      )}
      <input type="hidden" name="itemsJson" value={JSON.stringify(items)} />
      <div className="shop-ad-builder__submit">
        <span>
          {items.length} of {templateDefinition.maxItems}{" "}
          {isProductLayout ? "product" : "card"} slots filled
        </span>
        <button className="button" type="submit" disabled={!hasRequiredItems}>
          Add to image ad library
        </button>
      </div>
    </form>
  );
}
