import type { TcgHeroCard } from "@repo/tcg-config";

const cardSlots = [
  {
    transform: "translate(1150 150) rotate(20 95 137)",
    opacity: 0.87,
  },
  {
    transform: "translate(1020 175) rotate(-2 95 137)",
    opacity: 1,
  },
  {
    transform: "translate(870 465) rotate(-17 48 69) scale(.48)",
    opacity: 0.58,
  },
] as const;

export function HomepageHeroArt({ cards }: { cards: TcgHeroCard[] }) {
  if (!cards.length) return null;
  return (
    <div className="hero__card-overlay-viewport" aria-hidden="true">
      <svg
        className="hero__card-overlays"
        viewBox="0 0 1440 680"
        preserveAspectRatio="none"
      >
        <defs>
          <clipPath id="homepage-hero-card-clip">
            <rect width="190" height="275" rx="15" />
          </clipPath>
        </defs>
        {cards.map((card, index) => {
          const slot = cardSlots[index];
          return slot ? (
            <g key={card.id} transform={slot.transform} opacity={slot.opacity}>
              <image
                href={card.imageUrl}
                width="190"
                height="275"
                preserveAspectRatio="xMidYMid slice"
                clipPath="url(#homepage-hero-card-clip)"
              />
            </g>
          ) : null;
        })}
      </svg>
    </div>
  );
}
