import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Boxes,
  CheckCircle2,
  Compass,
  Layers3,
  Search,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';

export const metadata: Metadata = {
  title: 'Magic: The Gathering Cube Tools | CubeRec',
  description:
    'Design, discover, draft, and improve Magic: The Gathering cubes with CubeRec’s complete cube-building toolkit.',
  alternates: { canonical: '/magic-the-gathering' },
};

const paths = [
  {
    icon: Boxes,
    eyebrow: 'Build',
    title: 'Create your cube',
    description:
      'Start from a clear idea, import a list, and organize every card into a cube your group will want to draft again.',
    href: '/cubes/create',
    label: 'Start a cube',
  },
  {
    icon: Compass,
    eyebrow: 'Discover',
    title: 'Find proven designs',
    description:
      'Explore public cubes, compare format choices, and save the builds that spark your next breakthrough.',
    href: '/discover',
    label: 'Explore cubes',
  },
  {
    icon: Swords,
    eyebrow: 'Draft',
    title: 'Put the list to the test',
    description:
      'Run drafts, review picks, and learn which archetypes and cards create the decisions you intended.',
    href: '/drafts',
    label: 'Open drafts',
  },
  {
    icon: BarChart3,
    eyebrow: 'Improve',
    title: 'Tune with real context',
    description:
      'Audit balance, study card performance, and make transparent changes without sanding away your cube’s identity.',
    href: '/audit',
    label: 'Audit a cube',
  },
];

const principles = [
  {
    number: '01',
    title: 'Define the experience',
    description:
      'Choose a format, target power level, and the kinds of decisions you want every draft to create.',
  },
  {
    number: '02',
    title: 'Build and pressure-test',
    description:
      'Import cards, shape archetypes, run drafts, and see where the environment is delivering—or drifting.',
  },
  {
    number: '03',
    title: 'Change with confidence',
    description:
      'Use explainable recommendations, community context, and snapshots to improve without losing your vision.',
  },
];

const formats = [
  ['Vintage & Powered', 'High-ceiling environments where sequencing, interaction, and iconic cards all matter.'],
  ['Commander Cube', 'Multiplayer designs with commanders, color identity, and social gameplay built into the draft.'],
  ['Pauper & Peasant', 'Restriction-driven cubes that reward synergy, fundamentals, and careful role coverage.'],
  ['Set & Custom', 'Retail-set remixes, themed environments, and entirely original ways to draft Magic.'],
];

export default function MagicTheGatheringPage() {
  return (
    <div style={{ backgroundColor: 'var(--cr-background)' }}>
      <section
        className="relative isolate overflow-hidden border-b"
        style={{
          borderColor: 'var(--cr-border)',
          background:
            'radial-gradient(circle at 78% 18%, var(--cr-primary-subtle), transparent 30%), linear-gradient(145deg, var(--cr-background) 0%, var(--cr-background-subtle) 100%)',
        }}
      >
        <div className="container grid min-h-[640px] items-center gap-12 py-16 lg:grid-cols-[1.05fr_.95fr] lg:py-20">
          <div className="relative z-10 max-w-3xl">
            <div
              className="mb-6 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em]"
              style={{
                borderColor: 'var(--cr-badge-border)',
                color: 'var(--cr-badge-foreground)',
                backgroundColor: 'var(--cr-badge-background)',
              }}
            >
              <Sparkles className="h-3.5 w-3.5" /> Magic: The Gathering on CubeRec
            </div>
            <h1
              className="max-w-3xl text-5xl font-black leading-[0.94] tracking-[-0.055em] sm:text-6xl lg:text-7xl"
              style={{ color: 'var(--cr-foreground)' }}
            >
              Build the cube your table wants to draft again.
            </h1>
            <p
              className="mt-6 max-w-2xl text-lg leading-8"
              style={{ color: 'var(--cr-foreground-secondary)' }}
            >
              One focused workspace for designing environments, discovering cards,
              running drafts, and making smarter changes to your Magic cube.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link
                href="/cubes/create"
                className="inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-bold shadow-sm transition-transform hover:-translate-y-0.5"
                style={{
                  color: 'var(--cr-primary-foreground)',
                  backgroundColor: 'var(--cr-primary)',
                }}
              >
                Create your cube <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/cubes"
                className="inline-flex items-center gap-2 rounded-lg border px-5 py-3 text-sm font-bold transition-colors"
                style={{
                  color: 'var(--cr-foreground)',
                  borderColor: 'var(--cr-border-strong)',
                  backgroundColor: 'var(--cr-surface)',
                }}
              >
                Browse public cubes
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
              {['Import existing lists', 'Draft with friends or bots', 'Track every iteration'].map(
                (item) => (
                  <span
                    className="inline-flex items-center gap-2 text-sm"
                    style={{ color: 'var(--cr-foreground-secondary)' }}
                    key={item}
                  >
                    <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--cr-primary)' }} />
                    {item}
                  </span>
                )
              )}
            </div>
          </div>

          <div className="relative mx-auto h-[430px] w-full max-w-[540px]" aria-hidden="true">
            <div
              className="absolute inset-8 rounded-[2rem] opacity-70 blur-3xl"
              style={{ backgroundColor: 'var(--cr-primary-subtle)' }}
            />
            <div className="absolute left-[4%] top-[15%] h-[320px] w-[224px] -rotate-12 rounded-2xl border p-4 shadow-2xl" style={{ borderColor: 'var(--cr-border-strong)', backgroundColor: 'var(--cr-surface-elevated)' }}>
              <div className="h-2/3 rounded-xl" style={{ background: 'radial-gradient(circle at 38% 30%, var(--cr-secondary-subtle), transparent 35%), var(--cr-background-subtle)' }} />
              <div className="mt-4 h-3 w-2/3 rounded-full" style={{ backgroundColor: 'var(--cr-border-strong)' }} />
              <div className="mt-2 h-2 w-full rounded-full" style={{ backgroundColor: 'var(--cr-border)' }} />
              <div className="mt-2 h-2 w-4/5 rounded-full" style={{ backgroundColor: 'var(--cr-border)' }} />
            </div>
            <div className="absolute left-[29%] top-[5%] z-10 h-[350px] w-[245px] rotate-2 rounded-2xl border p-5 shadow-2xl" style={{ borderColor: 'var(--cr-card-hover-border)', backgroundColor: 'var(--cr-surface-elevated)' }}>
              <div className="flex h-2/3 items-center justify-center rounded-xl" style={{ background: 'radial-gradient(circle, var(--cr-primary-subtle), transparent 62%), var(--cr-background-subtle)' }}>
                <Layers3 className="h-24 w-24" style={{ color: 'var(--cr-primary)' }} />
              </div>
              <p className="mt-5 text-lg font-black" style={{ color: 'var(--cr-foreground)' }}>Your cube. Your rules.</p>
              <p className="mt-1 text-xs leading-5" style={{ color: 'var(--cr-foreground-muted)' }}>Built around the experience your table values.</p>
            </div>
            <div className="absolute right-[1%] top-[18%] h-[320px] w-[224px] rotate-12 rounded-2xl border p-4 shadow-2xl" style={{ borderColor: 'var(--cr-border-strong)', backgroundColor: 'var(--cr-surface-elevated)' }}>
              <div className="flex h-2/3 items-center justify-center rounded-xl" style={{ backgroundColor: 'var(--cr-background-subtle)' }}>
                <Swords className="h-20 w-20" style={{ color: 'var(--cr-secondary)' }} />
              </div>
              <div className="mt-4 h-3 w-3/4 rounded-full" style={{ backgroundColor: 'var(--cr-border-strong)' }} />
              <div className="mt-2 h-2 w-full rounded-full" style={{ backgroundColor: 'var(--cr-border)' }} />
              <div className="mt-2 h-2 w-3/5 rounded-full" style={{ backgroundColor: 'var(--cr-border)' }} />
            </div>
          </div>
        </div>
      </section>

      <section className="container py-16 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-black uppercase tracking-[0.2em]" style={{ color: 'var(--cr-primary)' }}>Choose your path</p>
          <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl" style={{ color: 'var(--cr-foreground)' }}>Everything your cube needs, connected.</h2>
          <p className="mt-4 leading-7" style={{ color: 'var(--cr-foreground-secondary)' }}>Move from the first idea to the next draft without stitching together disconnected tools.</p>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {paths.map(({ icon: Icon, eyebrow, title, description, href, label }) => (
            <Link
              href={href}
              key={title}
              className="group flex min-h-[290px] flex-col rounded-2xl border p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg"
              style={{ borderColor: 'var(--cr-card-border)', backgroundColor: 'var(--cr-card-background)' }}
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ color: 'var(--cr-primary)', backgroundColor: 'var(--cr-primary-subtle)' }}><Icon className="h-5 w-5" /></span>
              <p className="mt-6 text-xs font-black uppercase tracking-[0.16em]" style={{ color: 'var(--cr-primary)' }}>{eyebrow}</p>
              <h3 className="mt-2 text-xl font-black" style={{ color: 'var(--cr-foreground)' }}>{title}</h3>
              <p className="mt-3 flex-1 text-sm leading-6" style={{ color: 'var(--cr-foreground-secondary)' }}>{description}</p>
              <span className="mt-6 inline-flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--cr-primary)' }}>{label} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="border-y py-16 lg:py-20" style={{ borderColor: 'var(--cr-border)', backgroundColor: 'var(--cr-background-subtle)' }}>
        <div className="container grid gap-12 lg:grid-cols-[.8fr_1.2fr] lg:items-start">
          <div className="max-w-lg lg:sticky lg:top-24">
            <p className="text-xs font-black uppercase tracking-[0.2em]" style={{ color: 'var(--cr-primary)' }}>A better design loop</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl" style={{ color: 'var(--cr-foreground)' }}>From idea to insight—and back to the table.</h2>
            <p className="mt-4 leading-7" style={{ color: 'var(--cr-foreground-secondary)' }}>CubeRec keeps design intent, draft evidence, and community context in the same workflow.</p>
          </div>
          <div className="divide-y rounded-2xl border px-6 sm:px-8" style={{ borderColor: 'var(--cr-border)', backgroundColor: 'var(--cr-surface)' }}>
            {principles.map((principle) => (
              <article className="grid gap-4 py-8 sm:grid-cols-[54px_1fr]" style={{ borderColor: 'var(--cr-border)' }} key={principle.number}>
                <span className="text-xs font-black tracking-[0.18em]" style={{ color: 'var(--cr-primary)' }}>{principle.number}</span>
                <div><h3 className="text-xl font-black" style={{ color: 'var(--cr-foreground)' }}>{principle.title}</h3><p className="mt-2 leading-7" style={{ color: 'var(--cr-foreground-secondary)' }}>{principle.description}</p></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="container py-16 lg:py-20">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.25fr] lg:items-center">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.2em]" style={{ color: 'var(--cr-primary)' }}>Every kind of cube</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl" style={{ color: 'var(--cr-foreground)' }}>Built for the way you draft Magic.</h2>
            <p className="mt-4 leading-7" style={{ color: 'var(--cr-foreground-secondary)' }}>Start with a known format or invent something your playgroup has never seen. The tools adapt to the structure you choose.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/themes" className="inline-flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--cr-primary)' }}><Search className="h-4 w-4" /> Explore themes</Link>
              <Link href="/learn" className="inline-flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--cr-primary)' }}><BookOpen className="h-4 w-4" /> Read cube guides</Link>
              <Link href="/community" className="inline-flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--cr-primary)' }}><Users className="h-4 w-4" /> Meet the community</Link>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {formats.map(([title, description]) => (
              <article className="rounded-xl border p-5" style={{ borderColor: 'var(--cr-border)', backgroundColor: 'var(--cr-surface)' }} key={title}>
                <h3 className="font-black" style={{ color: 'var(--cr-foreground)' }}>{title}</h3>
                <p className="mt-2 text-sm leading-6" style={{ color: 'var(--cr-foreground-secondary)' }}>{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="container pb-16 lg:pb-20">
        <div className="flex flex-col items-start justify-between gap-8 overflow-hidden rounded-3xl p-8 sm:p-10 lg:flex-row lg:items-center" style={{ color: 'var(--cr-primary-foreground)', backgroundColor: 'var(--cr-primary)' }}>
          <div className="max-w-2xl"><p className="text-xs font-black uppercase tracking-[0.2em]">Your next draft starts here</p><h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Make every card earn its place.</h2><p className="mt-3 leading-7">Build, test, and share a Magic environment that feels unmistakably yours.</p></div>
          <Link href="/cubes/create" className="inline-flex shrink-0 items-center gap-2 rounded-lg px-5 py-3 text-sm font-black shadow-sm" style={{ color: 'var(--cr-primary)', backgroundColor: 'var(--cr-primary-foreground)' }}>Create a cube <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>
    </div>
  );
}
