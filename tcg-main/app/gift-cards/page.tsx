import type { Metadata } from "next";
import Link from "next/link";
import { Gift, Lock, Mail, Printer } from "lucide-react";
import { GIFT_CARD_PRODUCT_HANDLE } from "@repo/gift-cards";
import { GiftCardPurchaseForm } from "@/components/gift-card-purchase-form";
import { GearUnavailable } from "@/components/gear-catalog";
import { getProductByHandle, isStoreConfigured } from "@/lib/medusa-store";

export const metadata: Metadata = {
  title: "Digital Gift Cards",
  description:
    "Create a TCGRec digital gift card to email or print after payment.",
};
export const dynamic = "force-dynamic";

export default async function GiftCardsPage() {
  let product = null;
  if (isStoreConfigured()) {
    try {
      product = await getProductByHandle(GIFT_CARD_PRODUCT_HANDLE);
    } catch {
      product = null;
    }
  }
  return (
    <>
      <section className="page-hero gift-card-hero">
        <div className="shell gift-card-hero__grid">
          <div>
            <p className="eyebrow eyebrow--mint">TCGRec digital gift card</p>
            <h1>Give them the fun part: choosing.</h1>
            <p>
              Pick an amount, add a note, then email the gift or print a
              polished card to hand over in person.
            </p>
          </div>
          <div className="gift-card-preview" aria-hidden="true">
            <Gift />
            <span>TCGRec</span>
            <strong>
              Good for the next great pull, deck, or table upgrade.
            </strong>
          </div>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell gift-card-layout">
          <div>
            <p className="eyebrow">Make the gift</p>
            <h2>Personalize your card</h2>
            {product ? (
              <GiftCardPurchaseForm variants={product.variants} />
            ) : (
              <GearUnavailable configured={isStoreConfigured()} />
            )}
          </div>
          <aside className="gift-card-facts">
            <h2>How it works</h2>
            <ol>
              <li>
                <Lock aria-hidden="true" />
                <span>
                  <strong>Pay first</strong>The card is created but cannot be
                  used until the order payment is captured.
                </span>
              </li>
              <li>
                <Mail aria-hidden="true" />
                <span>
                  <strong>Email delivery</strong>The recipient gets the value,
                  code, message, and private print link.
                </span>
              </li>
              <li>
                <Printer aria-hidden="true" />
                <span>
                  <strong>Print delivery</strong>A private print link goes to
                  your checkout email after payment is captured.
                </span>
              </li>
            </ol>
            <p>
              Gift cards can be redeemed at TCGRec checkout and cannot be used
              to purchase another gift card.
            </p>
            <Link href="/shop">Browse the shop</Link>
          </aside>
        </div>
      </section>
    </>
  );
}
