/**
 * P1P1 Video Editor Component
 *
 * Full editor workflow for creating and editing P1P1 short-form video compositions.
 *
 * Features:
 *   - 9:16 browser preview (live updates on change)
 *   - Card list with replace/reorder controls
 *   - Headline and CTA text editing
 *   - Template selector
 *   - Render request and status polling
 *   - Download completed video
 *   - Retry failed renders
 */

"use client";

import { useState, useCallback } from "react";
import { trpc } from "@/lib/trpc/client";
import { VideoPreview } from "@/components/video-preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Film,
  Loader2,
  RefreshCw,
  Shuffle,
  ArrowUp,
  ArrowDown,
  X,
} from "lucide-react";
import type { VideoComposition } from "@repo/mtg-video";
import { useToast } from "@/hooks/use-toast";

// ─── Types ────────────────────────────────────────────────────────────────────

interface CardData {
  scryfallId: string;
  name: string;
  manaCost?: string | null;
  cmc: number;
  colors: string[];
  colorIdentity: string[];
  type: string;
  oracleText?: string | null;
  rarity: string;
  set: string;
  collectorNumber: string;
  imageUrl?: string | null;
}

interface P1P1EditorProps {
  cubeId: string;
  cubeName?: string;
  /** Existing composition to edit (undefined = create new) */
  compositionId?: string;
  onClose?: () => void;
  /** Called with the new compositionId immediately after a successful generate */
  onGenerated?: (compositionId: string) => void;
}

// ─── Template Options ─────────────────────────────────────────────────────────

const TEMPLATES = [
  {
    id: "p1p1-default",
    label: "Default — Sequential reveals",
    description: "Cards revealed one by one",
  },
] as const;

const REVEAL_STYLES = [
  { value: "sequential", label: "Sequential (one at a time)" },
  { value: "simultaneous", label: "Simultaneous (all at once)" },
];

// ─── Render Status Badge ──────────────────────────────────────────────────────

function RenderStatusBadge({
  status,
  progressStage,
  progressPct,
}: {
  status: string;
  progressStage?: string | null;
  progressPct?: number;
}) {
  switch (status) {
    case "PENDING":
      return (
        <Badge variant="secondary" className="gap-1">
          <Clock className="w-3 h-3" />
          Queued
        </Badge>
      );
    case "RUNNING":
      return (
        <Badge variant="secondary" className="gap-1 animate-pulse">
          <Loader2 className="w-3 h-3 animate-spin" />
          {progressStage ? `${progressStage.replace(/_/g, " ")}` : "Rendering"}
          {progressPct !== undefined && progressPct > 0 && ` ${progressPct}%`}
        </Badge>
      );
    case "COMPLETED":
      return (
        <Badge variant="default" className="gap-1 bg-green-600">
          <CheckCircle2 className="w-3 h-3" />
          Ready
        </Badge>
      );
    case "FAILED":
      return (
        <Badge variant="destructive" className="gap-1">
          <AlertCircle className="w-3 h-3" />
          Failed
        </Badge>
      );
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

// ─── Card Item ────────────────────────────────────────────────────────────────

function CardItem({
  card,
  index,
  total,
  onMoveUp,
  onMoveDown,
  onRemove,
}: {
  card: CardData;
  index: number;
  total: number;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center gap-2 rounded-lg border p-2 bg-card">
      {/* Card image thumbnail */}
      <div
        className="shrink-0 rounded overflow-hidden"
        style={{ width: 36, height: 50 }}
      >
        {card.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={card.imageUrl}
            alt={card.name}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <div className="w-full h-full bg-muted flex items-center justify-center">
            <span className="text-[8px] text-muted-foreground">?</span>
          </div>
        )}
      </div>

      {/* Card info */}
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm truncate">{card.name}</p>
        <p className="text-xs text-muted-foreground truncate">{card.type}</p>
        {card.manaCost && (
          <p className="text-xs text-muted-foreground font-mono">{card.manaCost}</p>
        )}
      </div>

      {/* Pick number */}
      <span className="text-xs text-muted-foreground shrink-0">#{index + 1}</span>

      {/* Order controls */}
      <div className="flex flex-col gap-0.5">
        <Button
          size="icon"
          variant="ghost"
          className="h-5 w-5"
          onClick={onMoveUp}
          disabled={index === 0}
          aria-label={`Move ${card.name} up`}
        >
          <ArrowUp className="h-3 w-3" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className="h-5 w-5"
          onClick={onMoveDown}
          disabled={index === total - 1}
          aria-label={`Move ${card.name} down`}
        >
          <ArrowDown className="h-3 w-3" />
        </Button>
      </div>

      {/* Remove */}
      <Button
        size="icon"
        variant="ghost"
        className="h-6 w-6 text-muted-foreground hover:text-destructive"
        onClick={onRemove}
        aria-label={`Remove ${card.name}`}
      >
        <X className="h-3 w-3" />
      </Button>
    </div>
  );
}

// ─── Render Panel ─────────────────────────────────────────────────────────────

function RenderPanel({
  compositionId,
  onRenderRequested,
}: {
  compositionId: string;
  onRenderRequested: () => void;
}) {
  const { toast } = useToast();

  const { data: renders, refetch: refetchRenders } = trpc.video.listRenders.useQuery(
    { compositionId },
    { refetchInterval: (data) => {
        const hasActive = data?.some(
          (r) => r.status === "PENDING" || r.status === "RUNNING"
        );
        return hasActive ? 2000 : false;
      }
    }
  );

  const requestRenderMutation = trpc.video.requestRender.useMutation({
    onSuccess: () => {
      void refetchRenders();
      onRenderRequested();
      toast({ title: "Video render queued", description: "Your video is being generated." });
    },
    onError: (err) => {
      toast({
        title: "Render request failed",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const retryMutation = trpc.video.retryRender.useMutation({
    onSuccess: () => {
      void refetchRenders();
      toast({ title: "Render retrying", description: "Your video render has been requeued." });
    },
    onError: (err) => {
      toast({
        title: "Retry failed",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const latestRender = renders?.[0];

  return (
    <div className="space-y-3">
      {/* Request render button */}
      <Button
        className="w-full gap-2"
        onClick={() => requestRenderMutation.mutate({ compositionId })}
        disabled={
          requestRenderMutation.isLoading ||
          latestRender?.status === "PENDING" ||
          latestRender?.status === "RUNNING"
        }
      >
        {requestRenderMutation.isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Film className="w-4 h-4" />
        )}
        {latestRender ? "Render Again" : "Generate Video"}
      </Button>

      {/* Render history */}
      {renders && renders.length > 0 && (
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground uppercase tracking-wide">
            Render History
          </Label>
          {renders.map((render) => (
            <div
              key={render.id}
              className="rounded-lg border p-3 space-y-2"
            >
              <div className="flex items-center justify-between">
                <RenderStatusBadge
                  status={render.status}
                  progressStage={render.progressStage}
                  progressPct={render.progressPct ?? 0}
                />
                <span className="text-xs text-muted-foreground">
                  {new Date(render.createdAt).toLocaleDateString()}
                </span>
              </div>

              {render.status === "RUNNING" && (
                <div className="space-y-1">
                  <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all duration-1000"
                      style={{ width: `${render.progressPct ?? 0}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground capitalize">
                    {render.progressStage?.replace(/_/g, " ") ?? "Processing"}
                    {(render.progressPct ?? 0) > 0 && ` — ${render.progressPct}%`}
                  </p>
                </div>
              )}

              {render.status === "COMPLETED" && render.outputUrl && (
                <div className="flex gap-2">
                  {/* Play inline */}
                  <video
                    src={render.outputUrl}
                    controls
                    className="w-full rounded"
                    style={{ maxHeight: 200 }}
                    aria-label="Completed video"
                  />
                </div>
              )}

              {render.status === "COMPLETED" && render.outputUrl && (
                <a
                  href={render.outputUrl}
                  download={`p1p1-video-${render.id}.mp4`}
                  className="w-full"
                >
                  <Button size="sm" variant="outline" className="w-full gap-2">
                    <Download className="w-3 h-3" />
                    Download MP4
                  </Button>
                </a>
              )}

              {render.status === "FAILED" && (
                <div className="space-y-2">
                  {render.errorMessage && (
                    <p className="text-xs text-destructive">
                      {render.errorMessage}
                    </p>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full gap-2"
                    onClick={() => retryMutation.mutate({ renderId: render.id })}
                    disabled={retryMutation.isLoading}
                  >
                    <RefreshCw className="w-3 h-3" />
                    Retry
                  </Button>
                </div>
              )}

              {render.durationSeconds && (
                <p className="text-xs text-muted-foreground">
                  {render.durationSeconds.toFixed(1)}s
                  {render.fileSizeBytes &&
                    ` · ${(render.fileSizeBytes / 1024 / 1024).toFixed(1)} MB`}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Editor ──────────────────────────────────────────────────────────────

export function P1P1VideoEditor({
  cubeId,
  cubeName,
  compositionId: initialCompositionId,
  onClose,
  onGenerated,
}: P1P1EditorProps) {
  const { toast } = useToast();

  // Editor state
  const [compositionId, setCompositionId] = useState<string | undefined>(
    initialCompositionId
  );
  const [liveComposition, setLiveComposition] = useState<VideoComposition | null>(null);
  const [cards, setCards] = useState<CardData[]>([]);
  const [headline, setHeadline] = useState("WHAT'S YOUR P1P1?");
  const [callToAction, setCallToAction] = useState("COMMENT YOUR PICK");
  const [templateId, setTemplateId] = useState("p1p1-default");
  const [revealStyle, setRevealStyle] = useState<"sequential" | "simultaneous">(
    "sequential"
  );
  const [candidateCount, setCandidateCount] = useState(4);
  const [activeTab, setActiveTab] = useState<"edit" | "render">("edit");

  // Load existing composition
  const { isLoading: loadingExisting } = trpc.video.getComposition.useQuery(
    { compositionId: initialCompositionId! },
    {
      enabled: !!initialCompositionId,
      onSuccess: (data) => {
        const comp = data.composition;
        setLiveComposition(comp);
        if (comp.content.type === "p1p1") {
          setCards(comp.content.data.cards);
          setHeadline(comp.content.data.headline ?? "WHAT'S YOUR P1P1?");
          setCallToAction(comp.content.data.callToAction ?? "COMMENT YOUR PICK");
        }
        setTemplateId(comp.templateId);
        setRevealStyle(
          (comp.templateOptions?.revealStyle as "sequential" | "simultaneous") ??
            "sequential"
        );
      },
    }
  );

  // Generate mutation
  const generateMutation = trpc.video.generateP1P1.useMutation({
    onSuccess: (data) => {
      setCompositionId(data.compositionId);
      setLiveComposition(data.composition);
      if (data.composition.content.type === "p1p1") {
        setCards(data.composition.content.data.cards);
      }
      onGenerated?.(data.compositionId);
      toast({
        title: "P1P1 generated",
        description: `${data.composition.content.type === "p1p1" ? data.composition.content.data.cards.length : 0} cards selected`,
      });
    },
    onError: (err) => {
      toast({
        title: "Generation failed",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  // Update composition mutation
  const updateMutation = trpc.video.updateComposition.useMutation({
    onSuccess: (data) => {
      setLiveComposition(data.composition);
      toast({ title: "Saved", description: "Composition updated." });
    },
    onError: (err) => {
      toast({
        title: "Save failed",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  // Build a live preview composition from current editor state
  const buildPreviewComposition = useCallback((): VideoComposition | null => {
    if (!liveComposition || cards.length < 2) return liveComposition;

    return {
      ...liveComposition,
      templateId,
      templateOptions: {
        ...(liveComposition.templateOptions ?? {}),
        revealStyle,
      },
      content: {
        type: "p1p1",
        data: {
          ...(liveComposition.content.type === "p1p1"
            ? liveComposition.content.data
            : { cards, headline, callToAction, revealPreferred: false }),
          cards,
          headline,
          callToAction,
        },
      },
    };
  }, [liveComposition, cards, headline, callToAction, templateId, revealStyle]);

  const previewComposition = buildPreviewComposition();

  // Card manipulation
  const moveCard = (index: number, direction: "up" | "down") => {
    setCards((prev) => {
      const arr = [...prev];
      const swapIdx = direction === "up" ? index - 1 : index + 1;
      if (swapIdx < 0 || swapIdx >= arr.length) return prev;
      const tmp = arr[index]!;
      arr[index] = arr[swapIdx]!;
      arr[swapIdx] = tmp;
      return arr;
    });
  };

  const removeCard = (index: number) => {
    setCards((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    if (!compositionId) return;
    updateMutation.mutate({
      compositionId,
      contentPatch: {
        cards,
        headline,
        callToAction,
      },
      templateId,
      templateOptions: { revealStyle },
    });
  };

  const handleGenerate = () => {
    generateMutation.mutate({
      mode: "automatic",
      cubeId,
      candidateCount,
      templateId,
      templateOptions: { revealStyle },
      headline,
      callToAction,
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">Create P1P1 Short</h2>
          {cubeName && (
            <p className="text-sm text-muted-foreground">{cubeName}</p>
          )}
        </div>
        {onClose && (
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close editor">
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Tab buttons */}
      <div className="flex gap-2">
        <Button
          size="sm"
          variant={activeTab === "edit" ? "default" : "outline"}
          onClick={() => setActiveTab("edit")}
        >
          Edit
        </Button>
        <Button
          size="sm"
          variant={activeTab === "render" ? "default" : "outline"}
          onClick={() => setActiveTab("render")}
          disabled={!compositionId}
        >
          Render
        </Button>
      </div>

      {/* Main layout: preview + controls */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Left: 9:16 Preview */}
        <div className="shrink-0 w-full lg:w-auto lg:sticky lg:top-4">
          {previewComposition ? (
            <VideoPreview composition={previewComposition} />
          ) : (
            <div
              className="flex flex-col items-center justify-center rounded-xl border bg-muted/20"
              style={{ width: "100%", maxWidth: 270, aspectRatio: "9/16" }}
            >
              {generateMutation.isLoading || loadingExisting ? (
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              ) : (
                <div className="text-center p-6 space-y-3">
                  <Film className="w-10 h-10 text-muted-foreground mx-auto" />
                  <p className="text-sm text-muted-foreground">
                    Generate a P1P1 scenario to preview
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Controls */}
        <div className="flex-1 space-y-4 min-w-0">
          {activeTab === "edit" ? (
            <>
              {/* Generate Section */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Generate Scenario</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="card-count" className="text-xs">
                        Cards
                      </Label>
                      <Select
                        value={String(candidateCount)}
                        onValueChange={(v) => setCandidateCount(Number(v))}
                      >
                        <SelectTrigger id="card-count" className="h-8 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[2, 3, 4, 5, 6].map((n) => (
                            <SelectItem key={n} value={String(n)}>
                              {n} cards
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="reveal-style" className="text-xs">
                        Reveal Style
                      </Label>
                      <Select
                        value={revealStyle}
                        onValueChange={(v) =>
                          setRevealStyle(v as "sequential" | "simultaneous")
                        }
                      >
                        <SelectTrigger id="reveal-style" className="h-8 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {REVEAL_STYLES.map((s) => (
                            <SelectItem key={s.value} value={s.value}>
                              {s.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <Button
                    className="w-full gap-2"
                    onClick={handleGenerate}
                    disabled={generateMutation.isLoading}
                  >
                    {generateMutation.isLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Shuffle className="w-4 h-4" />
                    )}
                    {compositionId ? "Regenerate" : "Generate"} P1P1
                  </Button>
                </CardContent>
              </Card>

              {/* Cards Section */}
              {cards.length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center justify-between">
                      Cards ({cards.length})
                      <span className="text-xs text-muted-foreground font-normal">
                        Drag to reorder
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {cards.map((card, index) => (
                      <CardItem
                        key={card.scryfallId}
                        card={card}
                        index={index}
                        total={cards.length}
                        onMoveUp={() => moveCard(index, "up")}
                        onMoveDown={() => moveCard(index, "down")}
                        onRemove={() => removeCard(index)}
                      />
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Text Section */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Text</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor="headline" className="text-xs">
                      Headline
                    </Label>
                    <Input
                      id="headline"
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      maxLength={80}
                      placeholder="WHAT'S YOUR P1P1?"
                      className="h-8 text-sm"
                    />
                    <p className="text-xs text-muted-foreground">
                      {headline.length}/80
                    </p>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="cta" className="text-xs">
                      Call to Action
                    </Label>
                    <Input
                      id="cta"
                      value={callToAction}
                      onChange={(e) => setCallToAction(e.target.value)}
                      maxLength={120}
                      placeholder="COMMENT YOUR PICK"
                      className="h-8 text-sm"
                    />
                    <p className="text-xs text-muted-foreground">
                      {callToAction.length}/120
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Template Section */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Template</CardTitle>
                </CardHeader>
                <CardContent>
                  <Select value={templateId} onValueChange={setTemplateId}>
                    <SelectTrigger className="text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TEMPLATES.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          <div>
                            <p>{t.label}</p>
                            <p className="text-xs text-muted-foreground">
                              {t.description}
                            </p>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>

              {/* Save */}
              {compositionId && (
                <Button
                  className="w-full"
                  onClick={handleSave}
                  disabled={updateMutation.isLoading}
                  variant="outline"
                >
                  {updateMutation.isLoading ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : null}
                  Save Changes
                </Button>
              )}

              {/* Move to render tab */}
              {compositionId && (
                <Button
                  className="w-full gap-2"
                  onClick={() => {
                    if (cards.length >= 2) {
                      handleSave();
                    }
                    setActiveTab("render");
                  }}
                  disabled={cards.length < 2}
                >
                  <Film className="w-4 h-4" />
                  Proceed to Render
                </Button>
              )}
            </>
          ) : (
            /* Render Tab */
            compositionId ? (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Generate Video</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Renders a 1080×1920 H.264 MP4 suitable for TikTok,
                    YouTube Shorts, and Instagram Reels.
                  </p>
                </CardHeader>
                <CardContent>
                  <RenderPanel
                    compositionId={compositionId}
                    onRenderRequested={() => {}}
                  />
                </CardContent>
              </Card>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                Generate a composition first.
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
