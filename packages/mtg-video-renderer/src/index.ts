/**
 * Video Render Processor
 *
 * Processes `render_short_video` jobs submitted to the core-rec database.
 *
 * Pipeline:
 *   1. Load VideoRender + VideoComposition from core-rec DB
 *   2. Validate composition schema
 *   3. Resolve card image assets
 *   4. Resolve template
 *   5. Build scene frame instructions
 *   6. Generate frames via Canvas (sharp/canvas)
 *   7. Encode MP4 via FFmpeg
 *   8. Upload to storage
 *   9. Update VideoRender record
 *
 * Security:
 *   - All file paths validated against temp dir
 *   - FFmpeg invoked with argument arrays (never string interpolation)
 *   - Template IDs validated against known registry
 *   - Numeric values validated before use
 *
 * Resource management:
 *   - Temp directory cleaned up after success OR failure
 *   - Render timeout configurable via VIDEO_RENDER_TIMEOUT_MS
 */

import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import * as https from "https";
import * as http from "http";
import { execFile } from "child_process";
import { promisify } from "util";
import { createObjectStorage } from "@repo/object-storage";

const execFileAsync = promisify(execFile);

// ─── Config ───────────────────────────────────────────────────────────────────

const TEMP_BASE =
  process.env.VIDEO_RENDER_TEMP_PATH ?? path.join(os.tmpdir(), "mtg-video-renders");
const OUTPUT_BASE =
  process.env.VIDEO_RENDER_OUTPUT_PATH ?? path.join(os.tmpdir(), "mtg-video-output");
const TIMEOUT_MS = parseInt(process.env.VIDEO_RENDER_TIMEOUT_MS ?? "120000", 10);
const FFMPEG_PATH = process.env.FFMPEG_PATH ?? "ffmpeg";

const storage = createObjectStorage();

// ─── Types ────────────────────────────────────────────────────────────────────

interface RenderPayload {
  renderId: string;
  compositionId: string;
}

interface ResolvedAsset {
  scryfallId: string;
  localPath: string;
  width: number;
  height: number;
}

// ─── Utility ──────────────────────────────────────────────────────────────────

export function safeRenderPath(base: string, relative: string): string {
  const root = path.resolve(base);
  const resolved = path.resolve(base, relative);
  if (resolved !== root && !resolved.startsWith(`${root}${path.sep}`)) {
    throw new Error(`Path traversal attempt detected: ${relative}`);
  }
  return resolved;
}

export function validatePositiveNumber(value: unknown, name: string, integer = false): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0 || (integer && !Number.isInteger(n))) {
    throw new Error(`Invalid ${name}: ${value}`);
  }
  return n;
}

const validatePositiveInt = (value: unknown, name: string) => validatePositiveNumber(value, name, true);
const validateFloat = (value: unknown, name: string) => validatePositiveNumber(value, name);

// ─── Asset Download ───────────────────────────────────────────────────────────

function downloadFile(url: string, destPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    // Validate URL scheme
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      return reject(new Error(`Unsupported URL scheme: ${parsedUrl.protocol}`));
    }

    const protocol = parsedUrl.protocol === "https:" ? https : http;
    const file = fs.createWriteStream(destPath);

    const request = protocol.get(url, { timeout: 15000 }, (res) => {
      if (res.statusCode && res.statusCode >= 400) {
        file.destroy();
        fs.unlink(destPath, () => {});
        return reject(new Error(`HTTP ${res.statusCode} fetching ${url}`));
      }
      res.pipe(file);
      file.on("finish", () => file.close(() => resolve()));
    });

    request.on("error", (err) => {
      file.destroy();
      fs.unlink(destPath, () => {});
      reject(err);
    });

    request.on("timeout", () => {
      request.destroy();
      reject(new Error(`Download timed out: ${url}`));
    });
  });
}

// ─── Storage Upload ───────────────────────────────────────────────────────────

async function uploadToStorage(
  key: string,
  filePath: string,
  contentType: string
): Promise<string> {
  if (!storage.configured) {
    // No cloud storage configured — return local file path as a file:// URL
    return `file://${filePath}`;
  }

  return storage.uploadFile(key, filePath, contentType);
}

// ─── Frame Generation ─────────────────────────────────────────────────────────
//
// We use FFmpeg's lavfi (lavfi + drawtext + overlay) for simple scene composition,
// optionally enhanced by pre-generated PNG frames from canvas when images are needed.
//
// For card images, we download them and pass them as overlay inputs to FFmpeg.
// All text is rendered with FFmpeg's drawtext filter (no arbitrary command injection).

interface SceneSpec {
  id: string;
  type: string;
  start: number;
  duration: number;
  layout: Record<string, unknown>;
  cardIndices?: number[];
  data?: Record<string, unknown>;
  cardAssets?: ResolvedAsset[];
  content?: Record<string, unknown>;
}

/**
 * Build an FFmpeg lavfi filter_complex string for a single scene.
 * Returns: { filterLines, outputs }
 */
function buildSceneFilter(
  scene: SceneSpec,
  sceneIndex: number,
  width: number,
  height: number,
  imageInputIndices: Map<string, number>
): { filterLines: string[]; outputLabel: string } {
  const lines: string[] = [];
  const bgColor = String(scene.layout.backgroundColor ?? "#0a0a0a").replace(
    "#",
    "0x"
  );
  const accentColor = String(scene.layout.accentColor ?? "#e5c77b").replace(
    "#",
    "0x"
  );
  const sceneLabel = `scene${sceneIndex}`;

  // Base: solid color background for this scene's duration
  lines.push(
    `color=color=${bgColor}:size=${width}x${height}:rate=30:duration=${scene.duration}[${sceneLabel}_bg]`
  );

  let currentStream = `[${sceneLabel}_bg]`;
  let overlayCount = 0;

  // Add card images if any
  if (scene.cardAssets && scene.cardAssets.length > 0) {
    const assets = scene.cardAssets;
    const cardCount = assets.length;

    // Layout: center single card, grid for multiple
    for (let ci = 0; ci < cardCount; ci++) {
      const asset = assets[ci];
      const inputIdx = imageInputIndices.get(asset.scryfallId);
      if (inputIdx === undefined) continue;

      // Calculate card position
      const cardAspect = 488 / 680; // Standard MTG card aspect ratio
      const availWidth = width - 120; // 60px safe area each side
      const availHeight = height - 200; // top/bottom safe area

      let cardW: number, cardH: number, cardX: number, cardY: number;

      if (cardCount === 1) {
        // Single card: large, centered
        cardH = Math.floor(availHeight * 0.65);
        cardW = Math.floor(cardH * cardAspect);
        cardX = Math.floor((width - cardW) / 2);
        cardY = Math.floor((height - cardH) / 2) - 40;
      } else {
        // Multiple cards: 2-column grid
        const cols = Math.min(cardCount, 2);
        const rows = Math.ceil(cardCount / cols);
        const cellW = Math.floor(availWidth / cols) - 20;
        const cellH = Math.floor(availHeight / rows) - 20;

        if (cellH * cardAspect <= cellW) {
          cardH = cellH;
          cardW = Math.floor(cardH * cardAspect);
        } else {
          cardW = cellW;
          cardH = Math.floor(cardW / cardAspect);
        }

        const col = ci % cols;
        const row = Math.floor(ci / cols);
        cardX = 60 + col * (Math.floor(availWidth / cols)) + Math.floor((Math.floor(availWidth / cols) - cardW) / 2);
        cardY = 100 + row * (Math.floor(availHeight / rows)) + Math.floor((Math.floor(availHeight / rows) - cardH) / 2);
      }

      const scaledLabel = `${sceneLabel}_card${ci}_scaled`;
      lines.push(
        `[${inputIdx}:v]scale=${cardW}:${cardH}:force_original_aspect_ratio=decrease,pad=${cardW}:${cardH}:0:0:color=00000000[${scaledLabel}]`
      );

      const overlayLabel = `${sceneLabel}_ov${overlayCount}`;
      lines.push(
        `${currentStream}[${scaledLabel}]overlay=${cardX}:${cardY}[${overlayLabel}]`
      );
      currentStream = `[${overlayLabel}]`;
      overlayCount++;
    }
  }

  // Add text overlays based on scene type
  if (scene.type === "intro") {
    const headline = String(scene.layout.headline ?? "WHAT'S YOUR P1P1?")
      .replace(/'/g, "'\\''")
      .replace(/:/g, "\\:")
      .replace(/\[/g, "\\[")
      .replace(/\]/g, "\\]");

    const textLabel = `${sceneLabel}_text`;
    lines.push(
      `${currentStream}drawtext=text='${headline}':fontsize=72:fontcolor=white:x=(w-text_w)/2:y=(h-text_h)/2:box=0:alpha='if(lt(t,0.5),t/0.5,1)'[${textLabel}]`
    );
    currentStream = `[${textLabel}]`;
  } else if (scene.type === "call_to_action") {
    const primary = String(scene.layout.primaryText ?? "WHAT'S YOUR PICK?")
      .replace(/'/g, "'\\''")
      .replace(/:/g, "\\:");
    const secondary = String(scene.layout.secondaryText ?? "COMMENT BELOW")
      .replace(/'/g, "'\\''")
      .replace(/:/g, "\\:");

    const t1Label = `${sceneLabel}_t1`;
    const t2Label = `${sceneLabel}_t2`;
    lines.push(
      `${currentStream}drawtext=text='${primary}':fontsize=68:fontcolor=white:x=(w-text_w)/2:y=(h/2-80):box=0[${t1Label}]`
    );
    lines.push(
      `[${t1Label}]drawtext=text='${secondary}':fontsize=52:fontcolor=${accentColor}:x=(w-text_w)/2:y=(h/2+20):box=0[${t2Label}]`
    );
    currentStream = `[${t2Label}]`;
  } else if (scene.type === "card_reveal" && scene.data?.pickNumber !== undefined) {
    const pickNum = String(scene.data.pickNumber);
    const numLabel = `${sceneLabel}_picknum`;
    lines.push(
      `${currentStream}drawtext=text='${pickNum}':fontsize=120:fontcolor=${accentColor}:x=(w-text_w)/2:y=80:box=0[${numLabel}]`
    );
    currentStream = `[${numLabel}]`;
  }

  return { filterLines: lines, outputLabel: currentStream };
}

// ─── Main Renderer ────────────────────────────────────────────────────────────

async function resolveCardAssets(
  cards: Array<{ scryfallId: string; imageUrl?: string | null; name: string }>,
  tempDir: string,
  onProgress: (msg: string) => void
): Promise<ResolvedAsset[]> {
  const resolved: ResolvedAsset[] = [];

  for (const card of cards) {
    if (!card.imageUrl) {
      throw new Error(
        `Card "${card.name}" (${card.scryfallId}) has no image URL. ` +
          `Please ensure card images are available before rendering.`
      );
    }

    const localPath = safeRenderPath(tempDir, `card-${card.scryfallId}.jpg`);

    onProgress(`Downloading image for ${card.name}...`);

    try {
      await downloadFile(card.imageUrl, localPath);
    } catch (err) {
      throw new Error(
        `Failed to download image for card "${card.name}" (${card.scryfallId}): ${String(err)}`
      );
    }

    // Verify the file is readable and non-empty
    const stat = fs.statSync(localPath);
    if (stat.size < 100) {
      throw new Error(
        `Downloaded image for "${card.name}" appears corrupt (size: ${stat.size} bytes)`
      );
    }

    // Standard MTG card dimensions
    resolved.push({
      scryfallId: card.scryfallId,
      localPath,
      width: 488,
      height: 680,
    });
  }

  return resolved;
}

export async function renderVideoComposition(
  renderId: string,
  composition: Record<string, unknown>,
  _db: unknown,
  onProgress: (stage: string, pct: number) => Promise<void>
): Promise<{ outputUrl: string; outputKey: string; fileSizeBytes: number; durationSeconds: number }> {
  const tempDir = safeRenderPath(
    TEMP_BASE,
    `render-${renderId}-${Date.now()}`
  );
  fs.mkdirSync(tempDir, { recursive: true });

  try {
    await onProgress("preparing_assets", 5);

    // ── Validate composition ──────────────────────────────────────────────────
    // Import validateComposition and registerTemplate from the barrel (safe — defined
    // early in index.ts). Import template directly to avoid circular init.
    const { validateComposition, registerTemplate, p1p1DefaultTemplate } = await import("@repo/mtg-video");

    registerTemplate(p1p1DefaultTemplate);

    const comp = composition as {
      schemaVersion: number;
      type: string;
      templateId: string;
      format: { width: number; height: number; fps: number };
      duration: number;
      scenes: Array<{
        id: string;
        type: string;
        start: number;
        duration: number;
        layout?: Record<string, unknown>;
        cardIndices?: number[];
        data?: Record<string, unknown>;
      }>;
      content: {
        type: string;
        data: {
          cards: Array<{
            scryfallId: string;
            name: string;
            imageUrl?: string | null;
          }>;
          headline?: string;
          callToAction?: string;
        };
      };
    };

    const validationResult = validateComposition(comp as unknown as import("@repo/mtg-video").VideoComposition);
    if (!validationResult.valid) {
      throw new Error(
        `Composition validation failed:\n${validationResult.errors.join("\n")}`
      );
    }

    const width = validatePositiveInt(comp.format.width, "width");
    const height = validatePositiveInt(comp.format.height, "height");
    const fps = validatePositiveInt(comp.format.fps, "fps");
    const durationSeconds = validateFloat(comp.duration, "duration");

    if (width > 3840 || height > 7680) {
      throw new Error(`Output dimensions too large: ${width}x${height}`);
    }

    // ── Resolve card assets ───────────────────────────────────────────────────

    const cards = comp.content.data.cards;
    const allAssets = await resolveCardAssets(cards, tempDir, (msg) => {
      void onProgress("preparing_assets", 10);
    });

    await onProgress("rendering_scenes", 30);

    // ── Build FFmpeg command ──────────────────────────────────────────────────
    //
    // Strategy: one input per card image + lavfi color source per scene,
    // concatenated with the concat filter.

    const assetMap = new Map<string, ResolvedAsset>(
      allAssets.map((a) => [a.scryfallId, a])
    );

    // Build input list: lavfi inputs + card image inputs
    // FFmpeg inputs are referenced by index; we assign them carefully.
    const ffmpegArgs: string[] = ["-y"]; // overwrite output

    // Card image inputs (added first so indices are predictable)
    const imageInputIndices = new Map<string, number>();
    let inputIdx = 0;

    for (const asset of allAssets) {
      ffmpegArgs.push("-i", asset.localPath);
      imageInputIndices.set(asset.scryfallId, inputIdx);
      inputIdx++;
    }

    // Build filter_complex for all scenes
    const filterLines: string[] = [];
    const sceneOutputLabels: string[] = [];

    for (let si = 0; si < comp.scenes.length; si++) {
      const scene = comp.scenes[si];
      const sceneCards =
        scene.cardIndices
          ?.map((ci) => cards[ci])
          .filter(Boolean)
          .map((c) => assetMap.get(c.scryfallId))
          .filter((a): a is ResolvedAsset => a !== undefined) ?? [];

      const sceneSpec: SceneSpec = {
        id: scene.id,
        type: scene.type,
        start: scene.start,
        duration: scene.duration,
        layout: (scene.layout as Record<string, unknown>) ?? {},
        cardIndices: scene.cardIndices,
        data: (scene.data as Record<string, unknown>) ?? {},
        cardAssets: sceneCards,
        content: comp.content.data as Record<string, unknown>,
      };

      const { filterLines: sceneFilters, outputLabel } = buildSceneFilter(
        sceneSpec,
        si,
        width,
        height,
        imageInputIndices
      );

      filterLines.push(...sceneFilters);

      // Duration trim per scene
      const trimLabel = `scene${si}_trimmed`;
      filterLines.push(
        `${outputLabel}trim=duration=${scene.duration}[${trimLabel}]`
      );
      sceneOutputLabels.push(`[${trimLabel}]`);
    }

    // Concatenate all scenes
    const concatLabel = "[outv]";
    filterLines.push(
      `${sceneOutputLabels.join("")}concat=n=${comp.scenes.length}:v=1:a=0${concatLabel}`
    );

    const filterComplex = filterLines.join(";");

    // Output path
    const outputFileName = `render-${renderId}.mp4`;
    const outputPath = safeRenderPath(OUTPUT_BASE, outputFileName);
    fs.mkdirSync(OUTPUT_BASE, { recursive: true });

    await onProgress("encoding_video", 50);

    // Build FFmpeg args (argument array — no string interpolation of user data)
    ffmpegArgs.push(
      "-filter_complex", filterComplex,
      "-map", concatLabel,
      "-vcodec", "libx264",
      "-preset", "medium",
      "-crf", "23",
      "-pix_fmt", "yuv420p",
      "-movflags", "+faststart",
      "-s", `${width}x${height}`,
      "-r", String(fps),
      "-t", String(durationSeconds),
      outputPath
    );

    // Run FFmpeg with timeout
    const ffmpegPromise = execFileAsync(FFMPEG_PATH, ffmpegArgs, {
      timeout: TIMEOUT_MS,
      maxBuffer: 50 * 1024 * 1024, // 50MB stderr buffer
    });

    await ffmpegPromise;

    await onProgress("finalizing", 80);

    // ── Verify output ─────────────────────────────────────────────────────────

    if (!fs.existsSync(outputPath)) {
      throw new Error("FFmpeg completed but output file was not created");
    }

    const outputStat = fs.statSync(outputPath);
    if (outputStat.size < 1000) {
      throw new Error(
        `Output file appears empty or corrupt (size: ${outputStat.size} bytes)`
      );
    }

    // ── Upload to storage ─────────────────────────────────────────────────────

    const storageKey = `video-renders/${renderId}.mp4`;
    const outputUrl = await uploadToStorage(storageKey, outputPath, "video/mp4");

    await onProgress("finalizing", 95);

    return {
      outputUrl,
      outputKey: storageKey,
      fileSizeBytes: outputStat.size,
      durationSeconds,
    };
  } finally {
    // Always clean up temp directory
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // Best-effort cleanup
    }

    // Clean up output file if it was uploaded to cloud storage
    if (storage.configured) {
      const outputPath = path.join(OUTPUT_BASE, `render-${renderId}.mp4`);
      try {
        if (fs.existsSync(outputPath)) {
          fs.unlinkSync(outputPath);
        }
      } catch {
        // Best-effort cleanup
      }
    }
  }
}
