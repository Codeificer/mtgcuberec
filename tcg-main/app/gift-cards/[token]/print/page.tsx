import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Gift } from "lucide-react";
import { PrintGiftCardButton } from "@/components/print-gift-card-button";
import { getGiftCard } from "@/lib/medusa-store";
import { formatMoney } from "@/lib/storefront.mjs";

export const metadata: Metadata = {
  title: "Print Gift Card",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function PrintGiftCardPage({
  params,
}: {
  params: { token: string };
}) {
  const card = await getGiftCard(params.token).catch(() => null);
  if (!card) notFound();
  return (
    <main className="gift-card-print-page">
      <div className="gift-card-print-actions">
        <PrintGiftCardButton />
      </div>
      <article className="gift-card-certificate">
        <header>
          <Gift aria-hidden="true" />
          <span>TCGRec</span>
          <small>Digital gift card</small>
        </header>
        <div className="gift-card-certificate__body">
          <p className="eyebrow">For {card.recipientName}</p>
          <h1>{formatMoney(card.amount, card.currency)}</h1>
          {card.message && <blockquote>{card.message}</blockquote>}
          <p className="gift-card-certificate__from">From {card.senderName}</p>
        </div>
        <footer>
          <span>Redeem at TCGRec checkout</span>
          <code>{card.code}</code>
          <small>
            Remaining balance: {formatMoney(card.balance, card.currency)}
          </small>
        </footer>
      </article>
    </main>
  );
}
