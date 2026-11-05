import { DeckBuilder } from "@/components/deck-builder";

export const metadata = { title: "Deck Builder" };

export default function DeckBuilderPage({
  game: gameContext,
}: {
  game?: string;
}) {
  const game = gameContext || "TCG";

  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">Deck optimizer</p>
          <h1>Bring the whole deck.</h1>
          <p>
            Paste a list or upload an export, then review quantities, sideboard
            cards, and the curve information available in the catalog.
          </p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell">
          <DeckBuilder game={game} />
        </div>
      </section>
    </>
  );
}
