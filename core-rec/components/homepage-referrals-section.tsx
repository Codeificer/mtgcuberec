import Image from 'next/image';
import Link from 'next/link';
import { ExternalLink, Link2 } from 'lucide-react';
import { db } from '@/lib/db';

/** Strip scheme+www and trailing slash for display. */
function displayOrigin(origin: string): string {
  return origin.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
}

/** Format relative time. */
function timeAgo(date: Date): string {
  const secs = Math.floor((Date.now() - date.getTime()) / 1000);
  if (secs < 3600) return `${Math.max(1, Math.floor(secs / 60))}m ago`;
  if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`;
  if (secs < 604800) return `${Math.floor(secs / 86400)}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export async function getRecentReferrals(limit = 8) {
  return db.cubeReferral.findMany({
    where: { approved: true },
    orderBy: { lastSeenAt: 'desc' },
    take: limit,
    select: {
      id:              true,
      cubeId:          true,
      referrerUrl:     true,
      referrerOrigin:  true,
      pageTitle:       true,
      pageDescription: true,
      ogImageUrl:      true,
      faviconUrl:      true,
      hitCount:        true,
      lastSeenAt:      true,
      cube: {
        select: { id: true, name: true, slug: true },
      },
    },
  });
}

type Referral = Awaited<ReturnType<typeof getRecentReferrals>>[number];

interface Props {
  referrals: Referral[];
}

export function HomepageReferralsSection({ referrals }: Props) {
  if (referrals.length === 0) return null;

  return (
    <section className="py-10">
      {/*
        Pure-CSS hover for the referral cards and cube links.
        We use CSS custom-property values so both light and dark tokens apply
        without any client-side JS.
      */}
      <style>{`
        .ref-card {
          background-color: var(--cr-card-background);
          border-color: var(--cr-card-border);
          box-shadow: var(--cr-card-shadow);
          transition: border-color 200ms ease, box-shadow 200ms ease;
        }
        .ref-card:hover {
          border-color: var(--cr-card-hover-border);
          box-shadow: var(--cr-card-hover-shadow);
        }
        .ref-cube-link {
          color: var(--cr-foreground-muted);
          transition: color 120ms ease;
        }
        .ref-cube-link:hover {
          color: var(--cr-foreground);
        }
      `}</style>

      {/* Section header */}
      <div className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-cr-md"
            style={{
              backgroundColor: 'var(--cr-secondary-subtle)',
              color: 'var(--cr-secondary)',
            }}
          >
            <Link2 className="h-4 w-4" />
          </div>
          <div>
            <h2
              className="text-lg font-bold leading-tight"
              style={{ color: 'var(--cr-foreground)' }}
            >
              Around the Web
            </h2>
            <p className="text-xs" style={{ color: 'var(--cr-foreground-muted)' }}>
              Recent mentions of cubes on external sites.
            </p>
          </div>
        </div>
        <a
          href="#"
          className="flex items-center gap-1 text-sm font-medium transition-colors"
          style={{ color: 'var(--cr-primary)' }}
        >
          View all →
        </a>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {referrals.slice(0, 4).map((ref) => (
          <a
            key={ref.id}
            href={ref.referrerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ref-card group flex flex-col overflow-hidden rounded-cr-lg border"
          >
            {/* Source line */}
            <div
              className="flex items-center gap-2 border-b px-4 py-2.5"
              style={{
                borderColor: 'var(--cr-border)',
                backgroundColor: 'var(--cr-surface-hover)',
              }}
            >
              {ref.faviconUrl && (
                <div className="relative h-4 w-4 shrink-0 overflow-hidden rounded-sm">
                  <Image
                    src={ref.faviconUrl}
                    alt=""
                    fill
                    className="object-contain"
                    unoptimized
                  />
                </div>
              )}
              <span
                className="flex-1 truncate text-xs font-medium"
                style={{ color: 'var(--cr-foreground-secondary)' }}
              >
                {displayOrigin(ref.referrerOrigin)}
              </span>
              <ExternalLink
                className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                style={{ color: 'var(--cr-foreground-muted)' }}
              />
            </div>

            {/* Content */}
            <div className="flex flex-1 flex-col gap-2 px-4 py-3">
              <p
                className="line-clamp-2 text-sm font-semibold leading-snug transition-colors group-hover:text-cr-primary"
                style={{ color: 'var(--cr-foreground)' }}
              >
                {ref.pageTitle ?? ref.referrerUrl}
              </p>
              {ref.pageDescription && (
                <p
                  className="line-clamp-2 text-xs"
                  style={{ color: 'var(--cr-foreground-muted)' }}
                >
                  {ref.pageDescription}
                </p>
              )}
            </div>

            {/* Footer: cube link + date */}
            <div
              className="flex items-center justify-between border-t px-4 py-2"
              style={{ borderColor: 'var(--cr-border)' }}
            >
              <Link
                href={`/cubes/${ref.cube.slug ?? ref.cube.id}`}
                className="ref-cube-link truncate text-xs"
              >
                → {ref.cube.name}
              </Link>
              <span
                className="ml-2 shrink-0 text-[11px]"
                style={{ color: 'var(--cr-foreground-disabled)' }}
              >
                {timeAgo(ref.lastSeenAt)}
              </span>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
