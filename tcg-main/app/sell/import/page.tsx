import Link from "next/link";
import { getCoreDb } from "@repo/core-db";
import { ImportWorkspace, SellNav, type ImportSourceRow } from "@/components/seller-workspace";
import { requireSellerPage } from "@/lib/seller-data";

export const metadata = { title: "Import sale inventory" };
export const dynamic = "force-dynamic";

export default async function SellerImportPage() {
  const { identity, state } = await requireSellerPage("/sell/import");
  if (!state.seller) return <main className="shell content-section"><Link href="/sell">Create a seller profile</Link></main>;
  const db = getCoreDb();
  const [collection, lists, cubes] = await Promise.all([
    db.userCollection.findUnique({ where: { userId: identity.id }, select: { id: true, cards: { take: 100, orderBy: { updatedAt: "desc" }, select: { id: true, scryfallId: true, cardName: true, quantity: true, setCode: true, finish: true, condition: true } } } }),
    db.cardList.findMany({ where: { ownerId: identity.id }, take: 10, select: { id: true, name: true, items: { take: 100, orderBy: { position: "asc" }, select: { id: true, scryfallId: true, name: true, meta: true } } } }),
    db.cube.findMany({ where: { ownerId: identity.id }, take: 5, select: { id: true, name: true, cards: { take: 100, select: { id: true, scryfallId: true, name: true, set: true } } } }),
  ]);
  const rows: ImportSourceRow[] = [];
  for (const card of collection?.cards ?? []) rows.push({ key: `collection:${card.id}`, source: "COLLECTION", sourceReference: collection!.id, sourceItemReference: card.id, scryfallId: card.scryfallId, cardName: card.cardName, setCode: card.setCode, quantity: card.quantity, finish: card.finish, condition: card.condition });
  for (const list of lists) for (const item of list.items) rows.push({ key: `list:${item.id}`, source: "SAVED_LIST", sourceReference: list.id, sourceItemReference: item.id, scryfallId: item.scryfallId, cardName: item.name, quantity: Number((item.meta as any)?.quantity ?? 1) || 1 });
  for (const cube of cubes) for (const card of cube.cards) rows.push({ key: `cube:${card.id}`, source: "CUBE_LIST", sourceReference: cube.id, sourceItemReference: card.id, scryfallId: card.scryfallId, cardName: card.name, setCode: card.set, quantity: 1 });
  return <><section className="page-hero"><div className="shell"><p className="eyebrow eyebrow--mint">Explicit sale transfer</p><h1>Import from your lists</h1><p>Select exact rows, review defaults, and confirm. Source records stay unchanged even when listings are later removed.</p></div></section><section className="content-section content-section--tint"><div className="shell"><SellNav /><ImportWorkspace rows={rows} shippingProfileId={state.shippingProfiles[0]?.id} /></div></section></>;
}
