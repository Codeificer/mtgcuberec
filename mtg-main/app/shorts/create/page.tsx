"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { trpc } from "@/lib/trpc/client";
import { P1P1VideoEditor } from "@/components/p1p1-video-editor";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Film, Shuffle, ArrowLeft, List } from "lucide-react";
import Link from "next/link";

/**
 * /shorts/create
 *
 * Step 1 of the video creation workflow.
 * User selects:
 *   - Content type (P1P1, future types listed but disabled)
 *   - Cube context (optional)
 * Then starts the editor.
 */
export default function CreateShortPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [selectedType, setSelectedType] = useState<"p1p1">("p1p1");
  const [selectedCubeId, setSelectedCubeId] = useState<string>("");
  const [started, setStarted] = useState(false);

  const { data: userCubes } = trpc.cubes.getMyCubes.useQuery(
    undefined,
    {
      enabled: !!session?.user?.id,
    }
  );

  if (status === "loading") {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (status === "unauthenticated") {
    return (
      <div className="max-w-lg mx-auto mt-16 text-center space-y-4">
        <Film className="w-12 h-12 mx-auto text-muted-foreground" />
        <h1 className="text-2xl font-bold">Create a Short</h1>
        <p className="text-muted-foreground">
          Sign in to create MTG short-form videos.
        </p>
        <Button asChild>
          <Link href="/auth/signin">Sign In</Link>
        </Button>
      </div>
    );
  }

  if (started && selectedCubeId) {
    const cube = userCubes?.find((c) => c.id === selectedCubeId);
    return (
      <div className="max-w-5xl mx-auto px-4 py-6">
        <div className="mb-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setStarted(false)}
            className="gap-1"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>
        </div>
        <P1P1VideoEditor
          cubeId={selectedCubeId}
          cubeName={cube?.name}
          onClose={() => setStarted(false)}
          onGenerated={(compositionId) => router.push(`/shorts/${compositionId}`)}
        />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild aria-label="Back to Shorts">
          <Link href="/shorts">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold">Create a Short</h1>
          <p className="text-muted-foreground text-sm">
            Generate a short-form MTG video for TikTok, YouTube Shorts, or Instagram Reels
          </p>
        </div>
      </div>

      {/* Content type selection */}
      <Card>
        <CardHeader>
          <CardTitle>Content Type</CardTitle>
          <CardDescription>Choose what your video is about</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {/* P1P1 — active */}
          <button
            className={`flex items-start gap-3 p-4 rounded-lg border text-left transition-colors ${
              selectedType === "p1p1"
                ? "border-primary bg-primary/5"
                : "border-border hover:border-primary/50"
            }`}
            onClick={() => setSelectedType("p1p1")}
            aria-pressed={selectedType === "p1p1"}
          >
            <Shuffle className="w-5 h-5 mt-0.5 shrink-0 text-primary" />
            <div>
              <p className="font-medium">P1P1 — Pack 1 Pick 1</p>
              <p className="text-sm text-muted-foreground">
                "What&apos;s your P1P1?" Show cards from your cube and ask viewers what they&apos;d pick
              </p>
            </div>
          </button>

          {/* Future types — coming soon */}
          {[
            { label: "Card Comparison", desc: "Which card is better?" },
            { label: "Upgrade or Downgrade", desc: "Evaluate a proposed swap" },
            { label: "Guess the Price", desc: "How much is this card worth?" },
          ].map((item) => (
            <button
              key={item.label}
              className="flex items-start gap-3 p-4 rounded-lg border border-border text-left opacity-40 cursor-not-allowed"
              disabled
              aria-disabled="true"
            >
              <Film className="w-5 h-5 mt-0.5 shrink-0" />
              <div>
                <p className="font-medium">{item.label}</p>
                <p className="text-sm text-muted-foreground">{item.desc}</p>
              </div>
              <span className="ml-auto text-xs bg-muted px-2 py-0.5 rounded">
                Coming soon
              </span>
            </button>
          ))}
        </CardContent>
      </Card>

      {/* Cube context selection */}
      <Card>
        <CardHeader>
          <CardTitle>Cube</CardTitle>
          <CardDescription>
            Select a cube to generate candidate cards from
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {userCubes && userCubes.length > 0 ? (
            <div className="space-y-1">
              <Label htmlFor="cube-select">Your cubes</Label>
              <Select value={selectedCubeId} onValueChange={setSelectedCubeId}>
                <SelectTrigger id="cube-select">
                  <SelectValue placeholder="Select a cube…" />
                </SelectTrigger>
                <SelectContent>
                  {userCubes.map((cube) => (
                    <SelectItem key={cube.id} value={cube.id}>
                      {cube.name}
                      {cube.size && (
                        <span className="text-muted-foreground ml-2">
                          ({cube.size} cards)
                        </span>
                      )}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="text-center py-4 space-y-2">
              <p className="text-sm text-muted-foreground">
                You don&apos;t have any cubes yet.
              </p>
              <Button size="sm" asChild variant="outline">
                <Link href="/cubes/create">Create a Cube</Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Start button */}
      <Button
        className="w-full gap-2"
        size="lg"
        onClick={() => setStarted(true)}
        disabled={!selectedCubeId}
      >
        <Film className="w-5 h-5" />
        Start Creating
      </Button>
    </div>
  );
}
