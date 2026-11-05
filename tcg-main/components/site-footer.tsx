import Link from "next/link";
import { Instagram, MessageCircle, Twitter, Youtube } from "lucide-react";
import { Logo } from "@/components/logo";
import { CookieSettingsButton } from "@/components/cookie-consent-banner";
import { games } from "@/lib/site-data";
import { gameHref } from "@/lib/game-routes";

const groups = [
  {
    title: "Tools",
    links: [
      ["Card Search", "/cards"],
      ["Recommendations", "/recommendations"],
      ["Deck Optimizer", "/deck-builder"],
      ["Shopping List", "/shopping-list"],
      ["Shop", "/shop"],
      ["Gift cards", "/gift-cards"],
      ["Sell cards", "/sell"],
    ],
  },
  {
    title: "Resources",
    links: [
      ["Articles", "/articles"],
      ["Meta Analysis", "/articles?category=Meta"],
      ["Set Reviews", "/articles?category=Set+Review"],
      ["Buying Guides", "/articles?category=Buying+Guide"],
      ["Community", "/community"],
      ["For buyers", "/buyers"],
      ["For creators", "/creators"],
      ["Refer friends", "/referrals"],
      ["Share feedback", "/feedback"],
      ["Sponsored users", "/sponsored-users"],
      ["For sellers", "/sellers"],
    ],
  },
  {
    title: "Company",
    links: [
      ["About", "/about"],
      ["Help Center", "/help"],
      ["Contact", "/contact"],
      ["Privacy & settings", "/privacy#privacy-settings"],
      ["Terms", "/terms"],
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="shell footer-grid">
        <div className="footer-brand">
          <Logo />
          <p>Better cards. Better decks. More games.</p>
          <div className="social-links" aria-label="Social links">
            <a href="#community" aria-label="Discord">
              <MessageCircle />
            </a>
            <a href="#community" aria-label="Twitter">
              <Twitter />
            </a>
            <a href="#community" aria-label="YouTube">
              <Youtube />
            </a>
            <a href="#community" aria-label="Instagram">
              <Instagram />
            </a>
          </div>
        </div>
        <div>
          <h2>Games</h2>
          {games.map((game) => (
            <Link key={game.slug} href={gameHref(game)}>
              {game.name}
            </Link>
          ))}
        </div>
        {groups.map((group) => (
          <div key={group.title}>
            <h2>{group.title}</h2>
            {group.links.map(([label, href]) => (
              <Link key={href + label} href={href}>
                {label}
              </Link>
            ))}
          </div>
        ))}
      </div>
      <div className="shell footer-bottom">
        <span>
          © 2026 TCGRec. Magic card images © Wizards of the Coast; image data
          via{" "}
          <a href="https://scryfall.com" target="_blank" rel="noreferrer">
            Scryfall
          </a>
          .
        </span>
        <span>For every TCG. A better deck.</span>
        <CookieSettingsButton />
      </div>
    </footer>
  );
}
