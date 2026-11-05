import Link from "next/link";
import { Compass, Search } from "lucide-react";

export default function NotFound() {
  return <main className="error-page"><div className="shell"><span className="error-page__code">404</span><Compass aria-hidden="true" /><p className="eyebrow">Page not found</p><h1>That page isn’t in this deck.</h1><p>The link may be outdated, or the card, article, seller, or page may no longer be available.</p><form className="search-page-form" action="/search"><Search /><label className="sr-only" htmlFor="not-found-search">Search TCGRec</label><input id="not-found-search" name="q" minLength={2} placeholder="Search TCGRec…" required /><button className="button">Search</button></form><div className="error-page__actions"><Link className="button button--outline" href="/">Go home</Link><Link className="button button--outline" href="/shop">Browse Shop</Link><Link className="button button--outline" href="/help">Visit Help Center</Link></div></div></main>;
}
