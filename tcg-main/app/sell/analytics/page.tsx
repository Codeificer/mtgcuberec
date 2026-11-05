import Link from "next/link";
import { BarChart3, Boxes, CircleDollarSign, ClipboardList, PackageCheck, Truck } from "lucide-react";
import { SellNav } from "@/components/seller-workspace";
import { requireSellerPage } from "@/lib/seller-data";
import { summarizeSellerActivity } from "@/lib/seller-metrics";

export const metadata = { title: "Seller insights" };
export const dynamic = "force-dynamic";

function money(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value / 100);
}

export default async function SellerAnalyticsPage() {
  const { actor, client, state } = await requireSellerPage("/sell/analytics");
  if (!state.seller) return <main className="shell content-section"><Link className="button" href="/sell">Create a seller profile</Link></main>;
  const [inventory, offers, orders] = await Promise.all([
    client.inventory<any>(actor, new URLSearchParams({ limit: "100" })).catch(() => ({ items: [] })),
    client.offers<any>(actor, new URLSearchParams({ limit: "100" })).catch(() => ({ offers: [] })),
    client.orders<any>(actor, new URLSearchParams({ role: "seller", limit: "100" })).catch(() => ({ orders: [] })),
  ]);
  const metrics = summarizeSellerActivity({ inventory: inventory.items, offers: offers.offers, orders: orders.orders });

  return <><section className="page-hero"><div className="shell"><p className="eyebrow eyebrow--mint">Seller reporting</p><h1>Performance insights</h1><p>Track listed stock, sandbox order volume, fulfillment work, fees, and the cards buyers choose.</p></div></section><section className="content-section content-section--tint"><div className="shell"><SellNav /><div className="seller-insight-grid"><article><Boxes /><span><small>Available units</small><strong>{metrics.unitsAvailable}</strong><em>{metrics.unitsReserved} reserved</em></span></article><article><ClipboardList /><span><small>Active listings</small><strong>{metrics.activeListings}</strong><em>{metrics.draftListings} drafts</em></span></article><article><Truck /><span><small>Orders to ship</small><strong>{metrics.ordersToShip}</strong><em>{metrics.shippedOrders} shipped</em></span></article><article><CircleDollarSign /><span><small>Sandbox order volume</small><strong>{money(metrics.grossMinor)}</strong><em>{money(metrics.averageOrderMinor)} average</em></span></article><article><BarChart3 /><span><small>Listing value</small><strong>{money(metrics.listingValueMinor)}</strong><em>at current prices</em></span></article><article><PackageCheck /><span><small>Sandbox proceeds</small><strong>{money(metrics.proceedsMinor)}</strong><em>{money(metrics.feeMinor)} fees</em></span></article></div><div className="seller-report-grid"><section className="info-card"><p className="eyebrow">Order pipeline</p><h2>Fulfillment status</h2>{Object.keys(metrics.orderStates).length ? <dl className="seller-report-list">{Object.entries(metrics.orderStates).map(([status, count]) => <div key={status}><dt>{status.replaceAll("_", " ")}</dt><dd>{count}</dd></div>)}</dl> : <p>No orders are available yet.</p>}<Link className="button button--small" href="/sell/orders">Manage orders</Link></section><section className="info-card"><p className="eyebrow">Top cards</p><h2>Units sold</h2>{metrics.topCards.length ? <ol className="seller-top-cards">{metrics.topCards.map((card) => <li key={card.name}><span><strong>{card.name}</strong><small>{money(card.salesMinor)} card sales</small></span><b>{card.quantity}</b></li>)}</ol> : <p>Completed card sales will appear here.</p>}<Link className="button button--outline button--small" href="/sell/listings">Review pricing</Link></section></div><p className="form-note seller-report-disclosure">These figures cover the latest 100 marketplace records and sandbox activity only. They are operational estimates, not payout or tax statements.</p></div></section></>;
}
