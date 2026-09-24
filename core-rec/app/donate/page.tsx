import { Metadata } from 'next';
import Link from 'next/link';
import { Heart, ExternalLink, Coffee, Github } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';

export const metadata: Metadata = {
  title: 'Support CubeRec – Donate',
  description:
    'CubeRec is free and community-driven. Support the project via Patreon, PayPal, or Ko-fi.',
};

const DONATION_OPTIONS = [
  {
    id: 'patreon',
    label: 'Patreon',
    tagline: 'Monthly supporter',
    description:
      'Become a patron and get early access to new features, a supporter badge, and monthly development updates.',
    href: 'https://patreon.com/cuberec',
    cta: 'Become a Patron',
    accent: 'bg-[#FF424D] hover:bg-[#e53c46] text-white border-transparent',
    badge: 'Most popular',
  },
  {
    id: 'paypal',
    label: 'PayPal',
    tagline: 'One-time or recurring',
    description:
      'Send any amount directly via PayPal. No account required for a one-time donation.',
    href: 'https://paypal.me/cuberec',
    cta: 'Donate via PayPal',
    accent: 'bg-[#003087] hover:bg-[#00256b] text-white border-transparent',
    badge: null,
  },
  {
    id: 'kofi',
    label: 'Ko-fi',
    tagline: 'Buy us a coffee',
    description:
      'A quick, no-fuss way to toss a few dollars our way. Every coffee keeps the lights on.',
    href: 'https://ko-fi.com/cuberec',
    cta: 'Buy a Coffee',
    accent: 'bg-[#29ABE0] hover:bg-[#1e96c8] text-white border-transparent',
    badge: null,
  },
] as const;

const PERKS = [
  { emoji: '⚡', text: 'Faster server response times' },
  { emoji: '🔍', text: 'Better card data & search accuracy' },
  { emoji: '🛠️', text: 'More frequent feature releases' },
  { emoji: '🆓', text: 'Keep CubeRec free for everyone' },
  { emoji: '🌱', text: 'Support an indie community project' },
];

export default function DonatePage() {
  return (
    <div className="container py-12 max-w-3xl">
      {/* Hero */}
      <div className="mb-10 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-rose-100 dark:bg-rose-900/30 mb-4">
          <Heart className="h-7 w-7 text-rose-500" />
        </div>
        <h1 className="text-4xl font-bold mb-3">Support CubeRec</h1>
        <p className="text-muted-foreground text-lg max-w-xl mx-auto">
          CubeRec is built and maintained by a small team of cube enthusiasts. It&apos;s
          completely free — and your support helps us keep it that way.
        </p>
      </div>

      {/* Donation cards */}
      <div className="grid gap-4 sm:grid-cols-3 mb-10">
        {DONATION_OPTIONS.map((opt) => (
          <Card
            key={opt.id}
            className="relative flex flex-col"
          >
            {opt.badge && (
              <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-xs font-semibold px-3 py-0.5 rounded-full">
                {opt.badge}
              </span>
            )}
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{opt.label}</CardTitle>
              <CardDescription className="text-xs">{opt.tagline}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col flex-1 gap-4">
              <p className="text-sm text-muted-foreground flex-1">{opt.description}</p>
              <a href={opt.href} target="_blank" rel="noopener noreferrer" className="block">
                <Button className={`w-full gap-1.5 ${opt.accent}`}>
                  {opt.cta}
                  <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                </Button>
              </a>
            </CardContent>
          </Card>
        ))}
      </div>

      <Separator className="mb-10" />

      {/* Why donate */}
      <div className="grid sm:grid-cols-2 gap-8 mb-10">
        <div>
          <h2 className="text-xl font-semibold mb-4">Your support goes toward</h2>
          <ul className="space-y-2.5">
            {PERKS.map((p) => (
              <li key={p.text} className="flex items-center gap-3 text-sm">
                <span className="text-lg leading-none">{p.emoji}</span>
                <span>{p.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="text-xl font-semibold mb-4">Other ways to help</h2>
          <div className="space-y-3">
            <div className="rounded-lg border p-4">
              <p className="text-sm font-medium mb-1">Spread the word</p>
              <p className="text-xs text-muted-foreground">
                Tell your playgroup about CubeRec. Word of mouth is our biggest growth channel.
              </p>
            </div>
            <div className="rounded-lg border p-4">
              <p className="text-sm font-medium mb-1 flex items-center gap-1.5">
                <Github className="h-4 w-4" />
                Contribute on GitHub
              </p>
              <p className="text-xs text-muted-foreground">
                Found a bug or have a feature idea? Open an issue or submit a PR.
              </p>
              <Link
                href="https://github.com/cuberec/cuberec"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary hover:underline mt-1.5 inline-flex items-center gap-1"
              >
                github.com/cuberec/cuberec
                <ExternalLink className="h-2.5 w-2.5" />
              </Link>
            </div>
            <div className="rounded-lg border p-4">
              <p className="text-sm font-medium mb-1 flex items-center gap-1.5">
                <Coffee className="h-4 w-4" />
                Leave a review
              </p>
              <p className="text-xs text-muted-foreground">
                Leave feedback on Reddit or Discord communities you're part of.
              </p>
            </div>
          </div>
        </div>
      </div>

      <Separator className="mb-8" />

      {/* Thank you */}
      <p className="text-center text-sm text-muted-foreground">
        Thank you for being part of the CubeRec community. Every contribution, large or small,
        keeps this project alive. 💜
      </p>
    </div>
  );
}
