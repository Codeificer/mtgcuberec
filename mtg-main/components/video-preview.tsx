/**
 * VideoPreview Component
 *
 * Browser-side preview of a VideoComposition.
 * Renders a 9:16 preview pane with scene playback using CSS animations.
 *
 * Design:
 *   - Shares scene data with the server renderer via VideoComposition
 *   - CSS animations approximate FFmpeg filter timings
 *   - Each scene is mounted/unmounted based on current playback time
 *   - No video element — pure HTML/CSS/React
 *   - Replay button resets state
 *
 * Usage:
 *   <VideoPreview
 *     composition={composition}
 *     onComplete={() => ...}
 *   />
 */

"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import type { VideoComposition, Scene } from "@repo/mtg-video";
import { Button } from "@/components/ui/button";
import { Play, RotateCcw, Pause } from "lucide-react";

// ─── Scene Renderers ──────────────────────────────────────────────────────────

interface SceneProps {
  scene: Scene;
  cards: Array<{
    scryfallId: string;
    name: string;
    imageUrl?: string | null;
    type: string;
    manaCost?: string | null;
    rarity: string;
  }>;
  isActive: boolean;
  elapsed: number; // seconds since scene start
  layout: {
    backgroundColor?: string;
    accentColor?: string;
    fontFamily?: string;
    headline?: string;
    subheadline?: string;
    primaryText?: string;
    secondaryText?: string;
    showPickNumbers?: boolean;
    animations?: Array<{ name: string; duration: number; delay: number }>;
  };
}

function IntroScene({ elapsed, layout }: SceneProps) {
  const progress = Math.min(1, elapsed / 0.5);
  const bg = layout.backgroundColor ?? "#0a0a0a";
  const accent = layout.accentColor ?? "#e5c77b";
  const fontFamily = layout.fontFamily ?? "Inter, system-ui, sans-serif";

  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center"
      style={{ backgroundColor: bg, fontFamily }}
    >
      {/* Decorative lines */}
      <div
        className="absolute left-0 right-0 h-px"
        style={{
          top: "42%",
          backgroundColor: accent,
          opacity: progress,
          transform: `scaleX(${progress})`,
          transformOrigin: "center",
        }}
      />
      <div
        className="absolute left-0 right-0 h-px"
        style={{
          top: "58%",
          backgroundColor: accent,
          opacity: progress,
          transform: `scaleX(${progress})`,
          transformOrigin: "center",
        }}
      />
      <h1
        className="font-black text-white text-center px-8 leading-tight tracking-widest uppercase"
        style={{
          fontSize: "clamp(1.5rem, 8vw, 4rem)",
          opacity: progress,
          transform: `translateY(${(1 - progress) * 20}px)`,
          transition: "none",
          textShadow: `0 0 30px ${accent}44`,
          color: "white",
          fontFamily,
        }}
      >
        {layout.headline ?? "WHAT'S YOUR P1P1?"}
      </h1>
      {layout.subheadline && (
        <p
          className="mt-4 text-center px-8"
          style={{
            opacity: progress * 0.8,
            color: accent,
            fontSize: "clamp(0.8rem, 4vw, 1.5rem)",
            fontFamily,
          }}
        >
          {layout.subheadline}
        </p>
      )}
    </div>
  );
}

function CardRevealScene({ scene, cards, elapsed, layout }: SceneProps) {
  const cardIndex = scene.cardIndices?.[0] ?? 0;
  const card = cards[cardIndex];
  const pickNumber = (scene.data as Record<string, unknown>)?.pickNumber as
    | number
    | undefined;

  const progress = Math.min(1, elapsed / 0.4);
  const bg = layout.backgroundColor ?? "#0a0a0a";
  const accent = layout.accentColor ?? "#e5c77b";
  const fontFamily = layout.fontFamily ?? "Inter, system-ui, sans-serif";
  const showNumbers = layout.showPickNumbers !== false;

  if (!card) return null;

  const floatOffset = Math.sin(elapsed * 2) * 4; // gentle float

  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center"
      style={{ backgroundColor: bg, fontFamily }}
    >
      {showNumbers && pickNumber !== undefined && (
        <div
          className="absolute font-black"
          style={{
            top: "6%",
            left: "50%",
            transform: `translateX(-50%)`,
            color: accent,
            fontSize: "clamp(3rem, 15vw, 6rem)",
            opacity: progress,
            fontFamily,
            textShadow: `0 0 40px ${accent}66`,
          }}
        >
          {pickNumber}
        </div>
      )}

      {/* Card image */}
      <div
        className="relative"
        style={{
          width: "62%",
          transform: `translateY(${(1 - progress) * 60 + floatOffset}px)`,
          opacity: progress,
          filter: `drop-shadow(0 20px 40px ${accent}33)`,
        }}
      >
        {card.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={card.imageUrl}
            alt={card.name}
            className="w-full rounded-xl"
            style={{ aspectRatio: "488 / 680", objectFit: "cover" }}
          />
        ) : (
          <CardPlaceholder card={card} accent={accent} />
        )}
      </div>
    </div>
  );
}

function MultiCardScene({ scene, cards, elapsed, layout }: SceneProps) {
  const cardIndices = scene.cardIndices ?? cards.map((_, i) => i);
  const shownCards = cardIndices.map((i) => cards[i]).filter(Boolean);
  const count = shownCards.length;

  const bg = layout.backgroundColor ?? "#0a0a0a";
  const accent = layout.accentColor ?? "#e5c77b";
  const fontFamily = layout.fontFamily ?? "Inter, system-ui, sans-serif";

  const cols = count <= 2 ? count : 2;
  const rows = Math.ceil(count / cols);

  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-5"
      style={{ backgroundColor: bg, fontFamily }}
    >
      <div
        className="w-full grid gap-3"
        style={{
          gridTemplateColumns: `repeat(${cols}, 1fr)`,
          gridTemplateRows: `repeat(${rows}, 1fr)`,
        }}
      >
        {shownCards.map((card, idx) => {
          if (!card) return null;
          const delay = idx * 0.1;
          const localElapsed = Math.max(0, elapsed - delay);
          const entryProgress = Math.min(1, localElapsed / 0.3);

          return (
            <div
              key={card.scryfallId}
              style={{
                opacity: entryProgress,
                transform: `scale(${0.85 + entryProgress * 0.15})`,
              }}
            >
              {card.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={card.imageUrl}
                  alt={card.name}
                  className="w-full rounded-lg"
                  style={{
                    aspectRatio: "488 / 680",
                    objectFit: "cover",
                    filter: `drop-shadow(0 8px 16px ${accent}22)`,
                  }}
                />
              ) : (
                <CardPlaceholder card={card} accent={accent} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CtaScene({ elapsed, layout }: SceneProps) {
  const progress = Math.min(1, elapsed / 0.5);
  const bg = layout.backgroundColor ?? "#0a0a0a";
  const accent = layout.accentColor ?? "#e5c77b";
  const fontFamily = layout.fontFamily ?? "Inter, system-ui, sans-serif";
  const primary = layout.primaryText ?? "WHAT'S YOUR PICK?";
  const secondary = layout.secondaryText ?? "COMMENT BELOW";

  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-6"
      style={{ backgroundColor: bg, fontFamily }}
    >
      {/* Animated border */}
      <div
        className="relative px-10 py-8 flex flex-col items-center gap-4"
        style={{
          border: `2px solid ${accent}`,
          opacity: progress,
          transform: `scale(${0.8 + progress * 0.2})`,
        }}
      >
        <h2
          className="font-black text-white text-center tracking-widest uppercase"
          style={{
            fontSize: "clamp(1.5rem, 8vw, 3.5rem)",
            fontFamily,
          }}
        >
          {primary}
        </h2>
        <p
          className="font-semibold text-center tracking-wider uppercase"
          style={{
            color: accent,
            fontSize: "clamp(1rem, 5vw, 2rem)",
            fontFamily,
          }}
        >
          {secondary}
        </p>
      </div>
    </div>
  );
}

function CardPlaceholder({
  card,
  accent,
}: {
  card: { name: string; type: string; manaCost?: string | null; rarity: string };
  accent: string;
}) {
  return (
    <div
      className="w-full rounded-xl flex flex-col items-center justify-center p-3 gap-1 text-white"
      style={{
        aspectRatio: "488 / 680",
        backgroundColor: "#1a1a2e",
        border: `1px solid ${accent}44`,
      }}
    >
      <span className="text-xs font-mono opacity-60">{card.manaCost ?? ""}</span>
      <span className="font-bold text-center text-sm leading-tight">{card.name}</span>
      <span className="text-xs opacity-60 text-center">{card.type}</span>
    </div>
  );
}

// ─── Scene Switcher ───────────────────────────────────────────────────────────

function SceneRenderer({
  scene,
  cards,
  elapsed,
  isActive,
}: {
  scene: Scene;
  cards: SceneProps["cards"];
  elapsed: number;
  isActive: boolean;
}) {
  const layout = (scene.layout ?? {}) as SceneProps["layout"];

  const commonProps: SceneProps = {
    scene,
    cards,
    isActive,
    elapsed,
    layout,
  };

  switch (scene.type) {
    case "intro":
      return <IntroScene {...commonProps} />;
    case "card_reveal":
      return <CardRevealScene {...commonProps} />;
    case "multi_card":
      return <MultiCardScene {...commonProps} />;
    case "call_to_action":
      return <CtaScene {...commonProps} />;
    default:
      return (
        <div className="absolute inset-0 flex items-center justify-center bg-black text-white text-sm">
          Scene: {scene.type}
        </div>
      );
  }
}

// ─── Main Preview Component ───────────────────────────────────────────────────

interface VideoPreviewProps {
  composition: VideoComposition;
  onComplete?: () => void;
  autoPlay?: boolean;
}

export function VideoPreview({
  composition,
  onComplete,
  autoPlay = false,
}: VideoPreviewProps) {
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [elapsed, setElapsed] = useState(0);
  const [completed, setCompleted] = useState(false);
  const animFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);
  const totalDuration = composition.duration;

  const cards =
    composition.content.type === "p1p1" ? composition.content.data.cards : [];

  const reset = useCallback(() => {
    setElapsed(0);
    setCompleted(false);
    setIsPlaying(false);
    lastTimeRef.current = null;
  }, []);

  const replay = useCallback(() => {
    reset();
    setTimeout(() => setIsPlaying(true), 50);
  }, [reset]);

  // Animation loop
  useEffect(() => {
    if (!isPlaying) {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      return;
    }

    const tick = (timestamp: number) => {
      if (lastTimeRef.current === null) {
        lastTimeRef.current = timestamp;
      }

      const delta = (timestamp - lastTimeRef.current) / 1000;
      lastTimeRef.current = timestamp;

      setElapsed((prev) => {
        const next = prev + delta;
        if (next >= totalDuration) {
          setIsPlaying(false);
          setCompleted(true);
          onComplete?.();
          return totalDuration;
        }
        return next;
      });

      animFrameRef.current = requestAnimationFrame(tick);
    };

    animFrameRef.current = requestAnimationFrame(tick);

    return () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [isPlaying, totalDuration, onComplete]);

  // Find active scene
  const activeScene = composition.scenes.find(
    (s) => elapsed >= s.start && elapsed < s.start + s.duration
  ) ?? composition.scenes[composition.scenes.length - 1];

  const sceneElapsed = activeScene ? elapsed - activeScene.start : 0;

  return (
    <div className="flex flex-col items-center gap-3 select-none">
      {/* 9:16 Preview Pane */}
      <div
        className="relative overflow-hidden rounded-xl shadow-2xl"
        style={{
          width: "100%",
          maxWidth: 270,
          aspectRatio: "9 / 16",
        }}
      >
        {/* Background */}
        <div className="absolute inset-0 bg-black" />

        {/* Active scene */}
        {activeScene && (
          <SceneRenderer
            key={activeScene.id}
            scene={activeScene}
            cards={cards}
            elapsed={sceneElapsed}
            isActive={true}
          />
        )}

        {/* Safe area overlay lines (visual reference only) */}
        <div className="absolute inset-x-0 top-0 h-[8%] pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-[12%] pointer-events-none" />

        {/* Play overlay when not playing */}
        {!isPlaying && !completed && elapsed === 0 && (
          <button
            className="absolute inset-0 flex items-center justify-center bg-black/40 hover:bg-black/50 transition-colors"
            onClick={() => setIsPlaying(true)}
            aria-label="Play preview"
          >
            <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center">
              <Play className="w-8 h-8 text-white fill-white ml-1" />
            </div>
          </button>
        )}

        {/* Completed overlay */}
        {completed && (
          <button
            className="absolute inset-0 flex items-center justify-center bg-black/50 hover:bg-black/60 transition-colors"
            onClick={replay}
            aria-label="Replay preview"
          >
            <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center">
              <RotateCcw className="w-8 h-8 text-white" />
            </div>
          </button>
        )}

        {/* Progress bar */}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/10">
          <div
            className="h-full bg-white/70 transition-none"
            style={{ width: `${(elapsed / totalDuration) * 100}%` }}
          />
        </div>

        {/* Duration label */}
        <div className="absolute top-2 right-3 text-white/50 text-xs font-mono">
          {elapsed.toFixed(1)}s / {totalDuration}s
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2">
        {isPlaying ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setIsPlaying(false);
              lastTimeRef.current = null;
            }}
            aria-label="Pause"
          >
            <Pause className="w-4 h-4 mr-1" />
            Pause
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              if (completed) {
                replay();
              } else {
                setIsPlaying(true);
              }
            }}
            aria-label={completed ? "Replay" : "Play"}
          >
            {completed ? (
              <>
                <RotateCcw className="w-4 h-4 mr-1" />
                Replay
              </>
            ) : (
              <>
                <Play className="w-4 h-4 mr-1" />
                Play
              </>
            )}
          </Button>
        )}

        <Button
          size="sm"
          variant="ghost"
          onClick={reset}
          aria-label="Reset to beginning"
        >
          <RotateCcw className="w-4 h-4" />
        </Button>
      </div>

      {/* Scene timeline indicators */}
      <div className="flex gap-1 flex-wrap justify-center max-w-[270px]">
        {composition.scenes.map((scene) => {
          const isActive =
            elapsed >= scene.start && elapsed < scene.start + scene.duration;
          return (
            <button
              key={scene.id}
              onClick={() => {
                setElapsed(scene.start + 0.01);
                lastTimeRef.current = null;
                if (!isPlaying) setIsPlaying(false);
              }}
              className={`h-1.5 rounded-full transition-all ${
                isActive ? "bg-white" : "bg-white/20"
              }`}
              style={{
                width: `${(scene.duration / totalDuration) * 100}%`,
                minWidth: 8,
              }}
              title={`${scene.type} (${scene.start.toFixed(1)}–${(scene.start + scene.duration).toFixed(1)}s)`}
              aria-label={`Jump to ${scene.type} scene`}
            />
          );
        })}
      </div>
    </div>
  );
}
