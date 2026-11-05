"use client";

import { useSession } from "next-auth/react";
import { trpc } from "@/lib/trpc/client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Film,
  Plus,
  CheckCircle2,
  Clock,
  Loader2,
  AlertCircle,
  ChevronRight,
} from "lucide-react";
import type { VideoComposition } from "@repo/mtg-video";

function statusBadge(status: string) {
  switch (status) {
    case "draft":
      return <Badge variant="secondary">Draft</Badge>;
    case "ready":
      return <Badge variant="outline">Ready</Badge>;
    case "archived":
      return <Badge variant="secondary" className="opacity-50">Archived</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

function renderBadge(renderStatus?: string) {
  switch (renderStatus) {
    case "COMPLETED":
      return (
        <Badge variant="default" className="gap-1 bg-green-600 text-xs">
          <CheckCircle2 className="w-3 h-3" /> Video ready
        </Badge>
      );
    case "RUNNING":
      return (
        <Badge variant="secondary" className="gap-1 text-xs animate-pulse">
          <Loader2 className="w-3 h-3 animate-spin" /> Rendering
        </Badge>
      );
    case "PENDING":
      return (
        <Badge variant="secondary" className="gap-1 text-xs">
          <Clock className="w-3 h-3" /> Queued
        </Badge>
      );
    case "FAILED":
      return (
        <Badge variant="destructive" className="gap-1 text-xs">
          <AlertCircle className="w-3 h-3" /> Failed
        </Badge>
      );
    default:
      return null;
  }
}

function CompositionCard({
  item,
}: {
  item: {
    id: string;
    contentType: string;
    status: string;
    createdAt: Date;
    updatedAt: Date;
    compositionJson: unknown;
    renders: Array<{ id: string; status: string; outputUrl: string | null; createdAt: Date }>;
  };
}) {
  const comp = item.compositionJson as VideoComposition;
  const cards = comp?.content?.type === "p1p1" ? comp.content.data.cards : [];
  const headline =
    comp?.content?.type === "p1p1"
      ? comp.content.data.headline
      : item.contentType;
  const latestRender = item.renders[0];

  return (
    <Link
      href={`/shorts/${item.id}`}
      className="flex items-center gap-4 rounded-xl border bg-card p-4 hover:bg-muted/40 transition-colors group"
    >
      {/* Card image strip */}
      <div className="flex shrink-0 gap-1">
        {cards.slice(0, 4).map((card, i) =>
          card.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={card.scryfallId}
              src={card.imageUrl}
              alt={card.name}
              className="rounded"
              style={{ width: 28, height: 39, objectFit: "cover" }}
            />
          ) : (
            <div
              key={i}
              className="rounded bg-muted"
              style={{ width: 28, height: 39 }}
            />
          )
        )}
        {cards.length === 0 && (
          <div
            className="rounded bg-muted flex items-center justify-center"
            style={{ width: 56, height: 39 }}
          >
            <Film className="w-4 h-4 text-muted-foreground" />
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm truncate">{headline}</p>
        <div className="flex items-center gap-2 mt-1 flex-wrap">
          <span className="text-xs text-muted-foreground">
            {cards.length > 0 ? `${cards.length} cards` : item.contentType}
          </span>
          <span className="text-xs text-muted-foreground">·</span>
          <span className="text-xs text-muted-foreground">
            {new Date(item.updatedAt).toLocaleDateString()}
          </span>
          {statusBadge(item.status)}
          {latestRender && renderBadge(latestRender.status)}
        </div>
      </div>

      <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0 group-hover:translate-x-0.5 transition-transform" />
    </Link>
  );
}

export default function ShortsPage() {
  const { data: session, status } = useSession();

  const { data, isLoading } = trpc.video.listCompositions.useQuery(
    { limit: 50 },
    { enabled: !!session?.user }
  );

  if (status === "loading" || isLoading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8 space-y-3">
        <Skeleton className="h-8 w-40" />
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-20 rounded-xl" />
        ))}
      </div>
    );
  }

  if (status === "unauthenticated") {
    return (
      <div className="max-w-lg mx-auto mt-16 text-center space-y-4">
        <Film className="w-12 h-12 mx-auto text-muted-foreground" />
        <h1 className="text-2xl font-bold">My Shorts</h1>
        <p className="text-muted-foreground">Sign in to see your shorts.</p>
        <Button asChild>
          <Link href="/auth/signin">Sign In</Link>
        </Button>
      </div>
    );
  }

  const items = data?.items ?? [];
  const active = items.filter((i) => i.status !== "archived");
  const archived = items.filter((i) => i.status === "archived");

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">My Shorts</h1>
        <Button asChild size="sm" className="gap-2">
          <Link href="/shorts/create">
            <Plus className="w-4 h-4" />
            New Short
          </Link>
        </Button>
      </div>

      {active.length === 0 && archived.length === 0 ? (
        <div className="text-center py-16 space-y-4 border rounded-xl bg-muted/10">
          <Film className="w-12 h-12 mx-auto text-muted-foreground" />
          <p className="font-medium">No shorts yet</p>
          <p className="text-sm text-muted-foreground">
            Generate a P1P1 short from one of your cubes.
          </p>
          <Button asChild>
            <Link href="/shorts/create">
              <Plus className="w-4 h-4 mr-2" />
              Create your first short
            </Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {active.map((item) => (
            <CompositionCard key={item.id} item={item} />
          ))}

          {archived.length > 0 && (
            <details className="mt-4">
              <summary className="text-sm text-muted-foreground cursor-pointer select-none py-2">
                {archived.length} archived
              </summary>
              <div className="space-y-2 mt-2">
                {archived.map((item) => (
                  <CompositionCard key={item.id} item={item} />
                ))}
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
