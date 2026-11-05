"use client";

import { useParams } from "next/navigation";
import { trpc } from "@/lib/trpc/client";
import { P1P1VideoEditor } from "@/components/p1p1-video-editor";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

/**
 * /shorts/[id]
 *
 * Edit an existing composition by ID.
 */
export default function ShortEditorPage() {
  const params = useParams<{ id: string }>();

  const { data, isLoading, error } = trpc.video.getComposition.useQuery(
    { compositionId: params.id },
    { enabled: !!params.id }
  );

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="flex gap-6">
          <Skeleton className="w-[270px] h-[480px] rounded-xl" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-20" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-lg mx-auto mt-16 text-center space-y-4">
        <p className="text-muted-foreground">
          {error?.message ?? "Composition not found."}
        </p>
        <Button asChild variant="outline">
          <Link href="/shorts/create">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Create New Short
          </Link>
        </Button>
      </div>
    );
  }

  const cubeId = data.composition.content.type === "p1p1"
    ? (data as { cubeId?: string }).cubeId ?? ""
    : "";

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <div className="mb-4">
        <Button variant="ghost" size="sm" asChild className="gap-1">
          <Link href="/shorts/create">
            <ArrowLeft className="w-4 h-4" />
            Back
          </Link>
        </Button>
      </div>
      <P1P1VideoEditor
        cubeId={cubeId}
        compositionId={params.id}
      />
    </div>
  );
}
