"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import type { GlobalSearchItem } from "@/lib/global-search";

export function GlobalSearchBox({ action, gameSlug, mobile = false }: { action: string; gameSlug?: string; mobile?: boolean }) {
  const router = useRouter();
  const listId = useId();
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const requestSequence = useRef(0);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<GlobalSearchItem[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);

  useEffect(() => () => {
    requestSequence.current += 1;
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function update(value: string) {
    const sequence = ++requestSequence.current;
    setQuery(value);
    setActive(-1);
    if (timer.current) clearTimeout(timer.current);
    if (value.trim().length < 2) { setItems([]); setOpen(false); setLoading(false); return; }
    setLoading(true);
    timer.current = setTimeout(async () => {
      const params = new URLSearchParams({ q: value.trim() });
      if (gameSlug) params.set("game", gameSlug);
      try {
        const response = await fetch(`/api/search/suggestions?${params}`, { cache: "no-store" });
        const payload = await response.json() as { items?: GlobalSearchItem[] };
        if (sequence !== requestSequence.current) return;
        setItems(response.ok ? payload.items ?? [] : []);
        setOpen(true);
      } catch {
        if (sequence !== requestSequence.current) return;
        setItems([]);
        setOpen(false);
      } finally {
        if (sequence === requestSequence.current) setLoading(false);
      }
    }, 250);
  }

  function keyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && items.length) { event.preventDefault(); setOpen(true); setActive((value) => (value + 1) % items.length); }
    else if (event.key === "ArrowUp" && items.length) { event.preventDefault(); setOpen(true); setActive((value) => value <= 0 ? items.length - 1 : value - 1); }
    else if (event.key === "Escape") { setOpen(false); setActive(-1); }
    else if (event.key === "Enter" && open && active >= 0 && items[active]) { event.preventDefault(); router.push(items[active].href); setOpen(false); }
  }

  return <div className={mobile ? "global-search global-search--mobile" : "global-search"} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <form className={mobile ? "mobile-search" : "header-search"} action={action} role="search">
      {mobile && <Search size={18} aria-hidden="true" />}
      <label className="sr-only" htmlFor={`${listId}-input`}>{gameSlug ? "Search this game on TCGRec" : "Search TCGRec"}</label>
      <input id={`${listId}-input`} name="q" value={query} onChange={(event) => update(event.target.value)} onFocus={() => items.length && setOpen(true)} onKeyDown={keyDown} placeholder={gameSlug ? "Search this game…" : "Search cards, gear, articles…"} role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={listId} aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined} maxLength={100} />
      {!mobile && <button aria-label="Search"><Search size={18} /></button>}
    </form>
    {open && <div className="global-search__suggestions" id={listId} role="listbox">
      {items.map((item, index) => <a id={`${listId}-${index}`} role="option" aria-selected={active === index} className={active === index ? "is-active" : undefined} href={item.href} key={item.id} onMouseDown={(event) => event.preventDefault()} onClick={() => setOpen(false)}>
        {item.imageUrl ? <img src={item.imageUrl} alt="" /> : <span aria-hidden="true">{item.kind === "cards" ? "✦" : item.kind === "articles" ? "¶" : item.kind === "gear" ? "◇" : "→"}</span>}
        <span><strong>{item.title}</strong><small>{item.detail}</small></span>
      </a>)}
      {!items.length && <p>{loading ? "Searching…" : "No suggestions. Press Enter for full results."}</p>}
      {items.length > 0 && <a className="global-search__all" href={`${action}?q=${encodeURIComponent(query)}`}>See all results for “{query}”</a>}
    </div>}
  </div>;
}
