"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronDown, Menu, ShoppingCart, Store, X } from "lucide-react";
import type {
  TcgNavigationGroup,
  TcgNavigationItem,
  TcgNavigationMenu,
} from "@repo/tcg-config";
import { games, type Game } from "@/lib/site-data";
import { Logo } from "@/components/logo";
import { GlobalSearchBox } from "@/components/global-search-box";
import { cartPath, gameHref, gamePath, gameToolPath } from "@/lib/game-routes";
import { CART_CHANGED_EVENT } from "@/lib/storefront.mjs";
import {
  gameFromPath,
  persistSelectedGame,
  readSelectedGame,
} from "@/lib/game-preference";
import {
  exclusiveMenuState,
  navigationMenusForContext,
  resolveNavigationHref,
  resolveNavigationLabel,
} from "@/lib/navigation-menu";

function gameLinks(game: Game) {
  return [
    { href: gameHref(game), label: "Overview", path: gamePath(game) },
    { href: gameToolPath(game, "cards"), label: "Cards", path: gameToolPath(game, "cards") },
    { href: gameToolPath(game, "deck-builder"), label: "Deck Builder", path: gameToolPath(game, "deck-builder") },
    { href: gameToolPath(game, "recommendations"), label: "Recommendations", path: gameToolPath(game, "recommendations") },
    { href: gameToolPath(game, "articles"), label: "Articles", path: gameToolPath(game, "articles") },
    { href: gameToolPath(game, "shop"), label: "Shop", path: gameToolPath(game, "shop") },
  ];
}

function NavigationItems({
  items,
  game,
  pathname,
  depth = 0,
}: {
  items: TcgNavigationItem[];
  game: Game | null;
  pathname: string;
  depth?: number;
}) {
  return (
    <ul className={`mega-menu__items mega-menu__items--depth-${depth}`}>
      {items.map((item) => {
        if (item.kind === "divider") {
          return <li key={item.id} className="mega-menu__divider" aria-hidden="true" />;
        }
        const href = resolveNavigationHref(item.href, game);
        const label = resolveNavigationLabel(item.label, game);
        const content = href ? (
          <Link
            href={href}
            className={item.kind === "button" ? "mega-menu__button" : undefined}
            aria-current={pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined}
          >
            <span>{label}</span>
            {item.description && <small>{resolveNavigationLabel(item.description, game)}</small>}
          </Link>
        ) : (
          <span className="mega-menu__text">
            <span>{label}</span>
            {item.description && <small>{resolveNavigationLabel(item.description, game)}</small>}
          </span>
        );
        return (
          <li key={item.id}>
            {content}
            {item.children.length > 0 && (
              <NavigationItems items={item.children} game={game} pathname={pathname} depth={depth + 1} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

function NavigationGroupView({
  group,
  game,
  pathname,
}: {
  group: TcgNavigationGroup;
  game: Game | null;
  pathname: string;
}) {
  const href = resolveNavigationHref(group.href, game);
  if (group.kind === "promo") {
    return (
      <section
        className={`mega-menu__group mega-menu__group--promo${group.imageUrl ? " mega-menu__group--image" : ""}`}
        style={group.imageUrl ? { backgroundImage: `linear-gradient(110deg, rgba(6, 24, 32, .96), rgba(6, 24, 32, .55)), url("${group.imageUrl}")` } : undefined}
      >
        <h3>{resolveNavigationLabel(group.title, game)}</h3>
        {group.description && <p>{resolveNavigationLabel(group.description, game)}</p>}
        {href && <Link href={href}>{resolveNavigationLabel(group.ctaLabel, game)}</Link>}
      </section>
    );
  }
  return (
    <section className={`mega-menu__group mega-menu__group--${group.kind}`}>
      {href ? <h3><Link href={href}>{resolveNavigationLabel(group.title, game)}</Link></h3> : <h3>{resolveNavigationLabel(group.title, game)}</h3>}
      {group.description && <p>{resolveNavigationLabel(group.description, game)}</p>}
      <NavigationItems items={group.items} game={game} pathname={pathname} />
    </section>
  );
}

function MegaMenu({ menu, game, pathname, menuId, isOpen, onOpenChange, mobile = false }: {
  menu: TcgNavigationMenu;
  game: Game | null;
  pathname: string;
  menuId: string;
  isOpen: boolean;
  onOpenChange: (menuId: string, open: boolean) => void;
  mobile?: boolean;
}) {
  const href = resolveNavigationHref(menu.href, game);
  const label = resolveNavigationLabel(menu.label, game);
  return (
    <details
      className={mobile ? "mobile-mega" : "nav-dropdown nav-mega"}
      open={isOpen}
      onToggle={(event) => onOpenChange(menuId, event.currentTarget.open)}
    >
      <summary>
        {label}
        <ChevronDown size={14} aria-hidden="true" />
      </summary>
      <div className="mega-menu">
        <div className={mobile ? "mega-menu__inner" : "shell mega-menu__inner"}>
          <div className="mega-menu__heading">
            <strong>{label}</strong>
            {href && <Link href={href}>View all</Link>}
          </div>
          <div className="mega-menu__grid">
            {menu.groups.map((group) => (
              <NavigationGroupView key={group.id} group={group} game={game} pathname={pathname} />
            ))}
          </div>
        </div>
      </div>
    </details>
  );
}

export function SiteHeader({ navigationMenus }: { navigationMenus: TcgNavigationMenu[] }) {
  const [open, setOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [sessionUser, setSessionUser] = useState<{
    name?: string | null;
    email?: string | null;
  } | null>(null);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeGame = gameFromPath(pathname);
  const [selectedGame, setSelectedGame] = useState<Game | null>(routeGame);
  const [cartCount, setCartCount] = useState(0);
  const activeGame = routeGame ?? selectedGame;
  const contextualLinks = useMemo(
    () => (activeGame ? gameLinks(activeGame) : []),
    [activeGame],
  );
  const visibleMenus = useMemo(
    () => navigationMenusForContext(navigationMenus, activeGame),
    [activeGame, navigationMenus],
  );
  const currentLocation = `${pathname}${searchParams.size ? `?${searchParams.toString()}` : ""}`;
  const authReturnQuery = `?returnTo=${encodeURIComponent(currentLocation)}`;

  useEffect(() => {
    setOpen(false);
    setOpenMenuId(null);
  }, [pathname, searchParams]);

  function updateOpenMenu(menuId: string, nextOpen: boolean) {
    setOpenMenuId((current) => exclusiveMenuState(current, menuId, nextOpen));
  }

  useEffect(() => {
    if (routeGame) {
      setSelectedGame(routeGame);
      persistSelectedGame(routeGame);
      return;
    }

    setSelectedGame(readSelectedGame());
  }, [routeGame]);

  useEffect(() => {
    let active = true;

    fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => response.json())
      .then(
        (session: {
          user?: { name?: string | null; email?: string | null } | null;
        }) => {
          if (active) setSessionUser(session.user ?? null);
        },
      )
      .catch(() => {
        if (active) setSessionUser(null);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      fetch("/api/cart", { cache: "no-store" })
        .then((response) => response.json())
        .then((cart: { itemCount?: number }) => {
          if (active) setCartCount(cart.itemCount ?? 0);
        })
        .catch(() => {
          if (active) setCartCount(0);
        });
    };

    refresh();
    window.addEventListener(CART_CHANGED_EVENT, refresh);
    return () => {
      active = false;
      window.removeEventListener(CART_CHANGED_EVENT, refresh);
    };
  }, []);

  const cartHref = cartPath(activeGame ?? undefined);
  const cartLink = (
    <Link
      href={cartHref}
      className="cart-link"
      aria-label={cartCount ? `Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}` : "Cart"}
    >
      <ShoppingCart size={20} aria-hidden="true" />
      {cartCount > 0 && <span className="cart-link__count">{cartCount}</span>}
    </Link>
  );

  const mobileCartLink = (
    <Link
      href={cartHref}
      className="cart-link cart-link--mobile"
      aria-label={cartCount ? `Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}` : "Cart"}
    >
      <ShoppingCart size={20} aria-hidden="true" />
      {cartCount > 0 && <span className="cart-link__count">{cartCount}</span>}
    </Link>
  );

  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Logo />
        <nav className="desktop-nav" aria-label="Primary navigation">
          {activeGame ? (
            <>
              <details
                className="nav-dropdown game-switcher"
                open={openMenuId === "desktop:game-switcher"}
                onToggle={(event) => updateOpenMenu("desktop:game-switcher", event.currentTarget.open)}
              >
                <summary aria-label={`Current game: ${activeGame.name}`}>
                  <span style={{ color: activeGame.accent }}>{activeGame.symbol}</span>
                  {activeGame.shortName}
                  <ChevronDown size={14} aria-hidden="true" />
                </summary>
                <div className="nav-dropdown__menu">
                  <Link href="/games" className="nav-dropdown__all">
                    Switch game
                  </Link>
                  {games.map((game) => (
                    <Link key={game.slug} href={gameHref(game)}>
                      <span style={{ color: game.accent }}>{game.symbol}</span>
                      <span>{game.name}</span>
                    </Link>
                  ))}
                </div>
              </details>
              {visibleMenus.length > 0 ? visibleMenus.map((menu) => (
                <MegaMenu key={`${menu.id}:${pathname}`} menu={menu} game={activeGame} pathname={pathname} menuId={`desktop:${menu.id}`} isOpen={openMenuId === `desktop:${menu.id}`} onOpenChange={updateOpenMenu} />
              )) : contextualLinks.map((item) => (
                <Link key={item.href} href={item.href} aria-current={pathname === item.path || pathname.startsWith(`${item.path}/`) ? "page" : undefined}>
                  {item.label}
                </Link>
              ))}
            </>
          ) : (
            <>
              <Link href="/games" className="choose-game-link">
                Choose a game
              </Link>
              {visibleMenus.map((menu) => (
                <MegaMenu key={`${menu.id}:${pathname}`} menu={menu} game={null} pathname={pathname} menuId={`desktop:${menu.id}`} isOpen={openMenuId === `desktop:${menu.id}`} onOpenChange={updateOpenMenu} />
              ))}
              {visibleMenus.length === 0 && games.map((game) => (
                <Link
                  className="game-nav-link"
                  key={game.slug}
                  href={gameHref(game)}
                >
                  <span style={{ color: game.accent }}>{game.symbol}</span>
                  {game.shortName}
                </Link>
              ))}
            </>
          )}
        </nav>
        <GlobalSearchBox action={activeGame ? `/${activeGame.slug}/search` : "/search"} gameSlug={activeGame?.slug} />
        <div className="header-actions">
          <Link href="/sell" className="sell-link">
            <Store size={17} aria-hidden="true" /> Sell cards
          </Link>
          {cartLink}
          {sessionUser ? (
            <Link href="/auth/account" className="button button--small">
              {sessionUser.name ?? sessionUser.email ?? "Account"}
            </Link>
          ) : (
            <>
              <Link href={`/auth/signin${authReturnQuery}`} className="sign-in">
                Sign in
              </Link>
              <Link
                href={`/auth/signup${authReturnQuery}`}
                className="button button--small"
              >
                Sign up
              </Link>
            </>
          )}
        </div>
        {mobileCartLink}
        <button
          className="menu-toggle"
          onClick={() => {
            setOpenMenuId(null);
            setOpen((value) => !value);
          }}
          aria-expanded={open}
          aria-controls="mobile-navigation"
          aria-label="Toggle navigation"
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav
          id="mobile-navigation"
          className="mobile-nav"
          aria-label="Mobile navigation"
        >
          <GlobalSearchBox action={activeGame ? `/${activeGame.slug}/search` : "/search"} gameSlug={activeGame?.slug} mobile />
          {activeGame ? (
            <>
              <p className="mobile-nav__context">
                <span style={{ color: activeGame.accent }}>{activeGame.symbol}</span>
                {activeGame.name}
              </p>
              {visibleMenus.length > 0 ? visibleMenus.map((menu) => (
                <MegaMenu key={`${menu.id}:${pathname}`} menu={menu} game={activeGame} pathname={pathname} menuId={`mobile:${menu.id}`} isOpen={openMenuId === `mobile:${menu.id}`} onOpenChange={updateOpenMenu} mobile />
              )) : contextualLinks.map((item) => (
                <Link key={item.href} href={item.href} aria-current={pathname === item.path || pathname.startsWith(`${item.path}/`) ? "page" : undefined}>
                  {item.label}
                </Link>
              ))}
              <Link className="mobile-nav__switch" href="/games">
                Switch game
              </Link>
            </>
          ) : (
            <>
              <p className="mobile-nav__context">Choose your game</p>
              {visibleMenus.map((menu) => (
                <MegaMenu key={`${menu.id}:${pathname}`} menu={menu} game={null} pathname={pathname} menuId={`mobile:${menu.id}`} isOpen={openMenuId === `mobile:${menu.id}`} onOpenChange={updateOpenMenu} mobile />
              ))}
              {games.map((game) => (
                <Link key={game.slug} href={gameHref(game)}>
                  <span style={{ color: game.accent }}>{game.symbol}</span>
                  {game.name}
                </Link>
              ))}
              <Link className="mobile-nav__switch" href="/games">
                Explore all games
              </Link>
            </>
          )}
          <Link href="/sell" className="mobile-nav__sell">
            <Store size={18} aria-hidden="true" /> Sell cards
          </Link>
          <div className="mobile-nav__actions">
            {sessionUser ? (
              <Link href="/auth/account" className="button button--small">
                {sessionUser.name ?? sessionUser.email ?? "Account"}
              </Link>
            ) : (
              <>
                <Link href={`/auth/signin${authReturnQuery}`}>Sign in</Link>
                <Link
                  href={`/auth/signup${authReturnQuery}`}
                  className="button button--small"
                >
                  Sign up
                </Link>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
