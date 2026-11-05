import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  FileSearch,
  Layers3,
  Lightbulb,
  ListChecks,
  MessageSquareText,
  Mic2,
  Play,
  Radio,
  Search,
  Sparkles,
} from "lucide-react";

export const metadata: Metadata = {
  title: "For Content Creators",
  description:
    "Turn TCGRec card search, discovery, deck-building, and recommendation tools into stronger research for videos, streams, podcasts, and articles.",
  alternates: { canonical: "/creators" },
};

const capabilities = [
  {
    icon: FileSearch,
    number: "01",
    title: "Find the proof",
    description:
      "Search across supported games, then use deeper Magic filters when a specific printing, rule, rarity, or format detail matters.",
    label: "Search cards",
    href: "/cards",
  },
  {
    icon: Compass,
    number: "02",
    title: "Surface the hook",
    description:
      "Use discovery and editorial pages to spot role-players, overlooked options, releases, and questions worth exploring.",
    label: "Browse discovery",
    href: "/discover",
  },
  {
    icon: Layers3,
    number: "03",
    title: "Test the list",
    description:
      "Bring in a deck list, preserve quantities and sideboards, and review the curve before you turn an opinion into a deck tech.",
    label: "Open deck builder",
    href: "/deck-builder",
  },
  {
    icon: Sparkles,
    number: "04",
    title: "Explain the why",
    description:
      "Explore role-aware recommendations that give you a reason to discuss—not just another unexplained pile of cards.",
    label: "Preview recommendations",
    href: "/recommendations",
  },
];

const formats = [
  {
    icon: Play,
    title: "Short-form video",
    prompt: "Start with one card, one role, and one clear reason it matters.",
  },
  {
    icon: Radio,
    title: "Streams & live shows",
    prompt:
      "Move between discovery, deck context, and exact card searches on one site.",
  },
  {
    icon: Mic2,
    title: "Podcasts & deep dives",
    prompt:
      "Build an outline around comparisons, upgrade paths, and the choices behind them.",
  },
  {
    icon: BookOpen,
    title: "Articles & guides",
    prompt:
      "Give readers useful next steps through game, card, article, and shop pages.",
  },
];

const workflow = [
  {
    title: "Start with a question",
    text: "A new release, an underplayed card, a common deck problem, or a buying decision is enough to begin.",
  },
  {
    title: "Gather useful context",
    text: "Search cards, compare roles, inspect a list, and keep your research inside the game you are covering.",
  },
  {
    title: "Build your point of view",
    text: "Use the evidence as a starting point, then add the experience, testing, and voice only you can bring.",
  },
  {
    title: "Give people a next step",
    text: "Direct your audience to continue exploring cards, decks, articles, and available TCGRec offers.",
  },
];

export default function CreatorsPage() {
  return (
    <>
      <section className="creator-hero">
        <div className="shell creator-hero__grid">
          <div className="creator-hero__copy">
            <p className="eyebrow eyebrow--mint">TCGRec for content creators</p>
            <h1>
              Spend less time gathering. <em>More time saying something.</em>
            </h1>
            <p className="creator-hero__lede">
              A research workbench for TCG videos, streams, podcasts, and
              articles—built to help you find the angle, check the cards, and
              give your audience a useful next step.
            </p>
            <div className="creator-hero__actions">
              <Link className="button" href="#creator-toolkit">
                Explore the toolkit <ArrowRight aria-hidden="true" />
              </Link>
              <Link className="button button--outline" href="/contact">
                Plan a collaboration
              </Link>
            </div>
            <ul className="creator-hero__proof" aria-label="Creator access">
              <li>
                <Check aria-hidden="true" /> Public research tools
              </li>
              <li>
                <Check aria-hidden="true" /> No creator application
              </li>
              <li>
                <Check aria-hidden="true" /> Multi-game by design
              </li>
            </ul>
          </div>

          <div
            className="creator-board"
            aria-label="Illustrative creator workflow"
          >
            <div className="creator-board__topline">
              <span>
                <i aria-hidden="true" /> Creator workbench
              </span>
              <small>Example workflow</small>
            </div>
            <div className="creator-board__games" aria-hidden="true">
              <span>MTG</span>
              <span>Pokémon</span>
              <span>One Piece</span>
              <span>+3</span>
            </div>
            <article className="creator-board__idea">
              <div>
                <Lightbulb aria-hidden="true" />
                <span>Angle 04</span>
              </div>
              <p>What does this card replace—and who actually wants it?</p>
              <ul>
                <li>Role</li>
                <li>Deck fit</li>
                <li>Tradeoff</li>
              </ul>
            </article>
            <div className="creator-board__notes">
              <span>
                <Search aria-hidden="true" /> Search the printing
              </span>
              <span>
                <ListChecks aria-hidden="true" /> Check the list
              </span>
              <span>
                <MessageSquareText aria-hidden="true" /> Make the case
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="creator-intro">
        <div className="shell creator-intro__grid">
          <p className="eyebrow">Your point of view is the product</p>
          <p>
            TCGRec handles the useful groundwork around cards and decks. You
            decide what is surprising, what deserves testing, and what your
            audience should remember.
          </p>
        </div>
      </section>

      <section className="content-section creator-toolkit" id="creator-toolkit">
        <div className="shell">
          <div className="creator-section-heading">
            <div>
              <p className="eyebrow">The creator toolkit</p>
              <h2>Four ways to get from blank page to a sharper premise.</h2>
            </div>
            <p>
              Use one tool for a quick answer or move through the full workflow
              while keeping the selected game in context.
            </p>
          </div>
          <div className="creator-capability-grid">
            {capabilities.map(({ icon: Icon, ...capability }) => (
              <article key={capability.title}>
                <div className="creator-capability-grid__top">
                  <span>{capability.number}</span>
                  <Icon aria-hidden="true" />
                </div>
                <h3>{capability.title}</h3>
                <p>{capability.description}</p>
                <Link href={capability.href}>
                  {capability.label} <ArrowRight aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="content-section content-section--tint creator-workflow">
        <div className="shell creator-workflow__grid">
          <div className="creator-workflow__heading">
            <p className="eyebrow">A repeatable research rhythm</p>
            <h2>From spark to publish, without losing the thread.</h2>
            <p>
              The tools stay connected by game, so the research can keep moving
              even when the final format changes.
            </p>
            <Link className="button button--outline" href="/games">
              Choose your game <ArrowRight aria-hidden="true" />
            </Link>
          </div>
          <ol>
            {workflow.map((step, index) => (
              <li key={step.title}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="content-section creator-formats">
        <div className="shell">
          <div className="creator-section-heading">
            <div>
              <p className="eyebrow">Built for the format you make</p>
              <h2>One research layer. Plenty of ways to tell the story.</h2>
            </div>
          </div>
          <div className="creator-format-grid">
            {formats.map(({ icon: Icon, title, prompt }) => (
              <article key={title}>
                <Icon aria-hidden="true" />
                <h3>{title}</h3>
                <p>{prompt}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="creator-expectations">
        <div className="shell creator-expectations__grid">
          <div className="creator-expectations__heading">
            <p className="eyebrow eyebrow--mint">What to expect</p>
            <h2>
              A useful starting point, not a substitute for your judgment.
            </h2>
          </div>
          <div className="creator-expectations__columns">
            <article>
              <span>TCGRec brings</span>
              <ul>
                <li>Public card, deck, discovery, and recommendation tools</li>
                <li>Game-aware routes that keep your research in context</li>
                <li>Clear paths for your audience to explore further</li>
              </ul>
            </article>
            <article>
              <span>You bring</span>
              <ul>
                <li>The testing, taste, and original point of view</li>
                <li>
                  Final checks on legality, pricing, and time-sensitive facts
                </li>
                <li>Appropriate sourcing and sponsorship disclosures</li>
              </ul>
            </article>
          </div>
        </div>
      </section>

      <section className="creator-final">
        <div className="shell creator-final__inner">
          <p className="eyebrow">Your next idea can start here</p>
          <h2>
            Make the next post easier to begin—and more useful when it lands.
          </h2>
          <p>
            Explore the tools now, or tell us what you make and where a closer
            collaboration could help.
          </p>
          <div>
            <Link className="button" href="/discover">
              Find an angle <ArrowRight aria-hidden="true" />
            </Link>
            <Link className="button button--outline" href="/contact">
              Talk with TCGRec
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
