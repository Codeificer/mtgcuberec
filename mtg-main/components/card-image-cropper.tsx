'use client';

/**
 * CardImageCropper
 *
 * Shows a card image inside a fixed 16:9 crop frame matching the cube banner
 * aspect ratio used in CubeCard (condensed h-52 / expanded h-44, full width).
 *
 * The user can:
 *   - Drag the image to pan it within the frame
 *   - Use the zoom slider to scale uniformly (both axes at the same rate)
 *
 * "Use This Crop" draws the visible region to a canvas, converts it to a JPEG
 * Blob, and POSTs it to /api/upload/cube-image.  On success it calls
 * onCrop(url) with the R2 URL.
 */

import { useCallback, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import {
  CROP_OUTPUT_W,
  CROP_OUTPUT_H,
  CROP_FRAME_W,
  CROP_FRAME_H,
} from '@/components/card-display-controls';

interface Props {
  /** Full-resolution card image URL (Scryfall normal ~672×936) */
  imageUrl: string;
  /**
   * Called after a successful upload.
   * `uploadedUrl` is the R2 URL to store; `previewDataUrl` is a data: URL safe
   * to use as an immediate local preview without any network dependency.
   */
  onCrop: (uploadedUrl: string, previewDataUrl: string) => void;
  /** Called when the user clicks Cancel */
  onCancel: () => void;
}

export function CardImageCropper({ imageUrl, onCrop, onCancel }: Props) {
  // Intrinsic pixel dimensions of the loaded image
  const [imgNatural, setImgNatural] = useState({ w: 672, h: 936 });

  // Scale: how many CSS pixels wide one intrinsic pixel is.
  // Minimum = short-side fills the frame; stored in a ref so zoom handler always
  // reads the latest value without stale-closure issues.
  const scaleRef = useRef(1);
  const [scale, setScaleState] = useState(1);
  const setScale = useCallback((s: number) => {
    scaleRef.current = s;
    setScaleState(s);
  }, []);

  // Pan offset (CSS pixels from top-left of frame to top-left of image).
  // Kept as a ref for the pointer-move handler to avoid re-render on every frame.
  const offsetRef = useRef({ x: 0, y: 0 });
  const [offset, setOffsetState] = useState({ x: 0, y: 0 });
  const setOffset = useCallback((o: { x: number; y: number }) => {
    offsetRef.current = o;
    setOffsetState(o);
  }, []);

  const dragging = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  // Clamp offset so the image always fully covers the frame
  const clampOffset = useCallback(
    (ox: number, oy: number, sc: number, nat = imgNatural) => ({
      x: Math.min(0, Math.max(CROP_FRAME_W - nat.w * sc, ox)),
      y: Math.min(0, Math.max(CROP_FRAME_H - nat.h * sc, oy)),
    }),
    [imgNatural]
  );

  // On image load: record intrinsic size, set minimum scale, centre
  const handleImgLoad = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => {
      const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
      setImgNatural({ w, h });
      const minSc = Math.max(CROP_FRAME_W / w, CROP_FRAME_H / h);
      const displayW = w * minSc;
      const displayH = h * minSc;
      const centred = {
        x: (CROP_FRAME_W - displayW) / 2,
        y: (CROP_FRAME_H - displayH) / 2,
      };
      setScale(minSc);
      setOffset(centred);
    },
    [setScale, setOffset]
  );

  // Pointer handlers — read/write refs directly for smooth 60fps dragging
  const onPointerDown = useCallback((e: React.PointerEvent) => {
    dragging.current = true;
    lastPos.current = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }, []);

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragging.current) return;
      const dx = e.clientX - lastPos.current.x;
      const dy = e.clientY - lastPos.current.y;
      lastPos.current = { x: e.clientX, y: e.clientY };
      const clamped = clampOffset(
        offsetRef.current.x + dx,
        offsetRef.current.y + dy,
        scaleRef.current
      );
      setOffset(clamped);
    },
    [clampOffset, setOffset]
  );

  const onPointerUp = useCallback(() => {
    dragging.current = false;
  }, []);

  // Zoom: pivot around the frame centre so neither axis drifts
  const handleScaleChange = useCallback(
    (val: number[]) => {
      const newSc = val[0]!;
      const prevSc = scaleRef.current;
      const factor = newSc / prevSc;

      // Keep the frame-centre point stationary in image coordinates
      const pivotX = CROP_FRAME_W / 2;
      const pivotY = CROP_FRAME_H / 2;
      const newOx = pivotX - (pivotX - offsetRef.current.x) * factor;
      const newOy = pivotY - (pivotY - offsetRef.current.y) * factor;

      const clamped = clampOffset(newOx, newOy, newSc);
      setOffset(clamped);
      setScale(newSc);
    },
    [clampOffset, setOffset, setScale]
  );

  // Slider: normalised 0–1 range → actual scale, avoids floating-point min/max issues
  const minScale = Math.max(CROP_FRAME_W / imgNatural.w, CROP_FRAME_H / imgNatural.h);
  const maxScale = minScale * 4;
  // t=0 → minScale, t=1 → maxScale (log interpolation for perceptual linearity)
  const scaleToT = (sc: number) => Math.log(sc / minScale) / Math.log(maxScale / minScale);
  const tToScale = (t: number) => minScale * Math.pow(maxScale / minScale, t);
  const sliderT = Math.max(0, Math.min(1, scaleToT(scale)));

  // Draw crop region to canvas and upload
  const handleConfirm = useCallback(async () => {
    setError('');
    setUploading(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = CROP_OUTPUT_W;
      canvas.height = CROP_OUTPUT_H;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas not available');

      // Fetch the image through our server-side proxy so the canvas isn't
      // CORS-tainted by the external Scryfall CDN domain.
      const proxyUrl = `/api/image-proxy?url=${encodeURIComponent(imageUrl)}`;
      const imgRes = await fetch(proxyUrl);
      if (!imgRes.ok) throw new Error('Could not fetch image for cropping');
      const imgBlob = await imgRes.blob();
      const blobUrl = URL.createObjectURL(imgBlob);

      const img = new window.Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Could not load image for cropping'));
        img.src = blobUrl;
      });

      // Convert frame viewport → source pixel rectangle
      // display px → intrinsic px factor: (naturalWidth / displayedWidth) = 1 / scale
      const sc = scaleRef.current;
      const off = offsetRef.current;
      const pixelRatio = img.naturalWidth / (imgNatural.w * sc);
      const srcX = -off.x * pixelRatio;
      const srcY = -off.y * pixelRatio;
      const srcW = CROP_FRAME_W * pixelRatio;
      const srcH = CROP_FRAME_H * pixelRatio;

      ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, CROP_OUTPUT_W, CROP_OUTPUT_H);

      // Capture a data URL for immediate local preview (no network dependency)
      const previewDataUrl = canvas.toDataURL('image/jpeg', 0.92);

      // Convert to File with an explicit MIME type so the upload route accepts it
      const blob: Blob = await new Promise((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Canvas toBlob failed'))),
          'image/jpeg',
          0.92
        )
      );
      const file = new File([blob], 'cover.jpg', { type: 'image/jpeg' });

      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload/cube-image', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Upload failed');
      URL.revokeObjectURL(blobUrl);
      onCrop(json.url, previewDataUrl);
    } catch (err: any) {
      setError(err?.message ?? 'Crop failed. Please try again.');
    } finally {
      setUploading(false);
    }
  }, [imageUrl, imgNatural, onCrop]);

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">Drag to reposition · use the slider to zoom</p>

      {/* 16:9 crop frame */}
      <div
        className="relative mx-auto cursor-grab select-none overflow-hidden rounded-md border border-border active:cursor-grabbing"
        style={{ width: CROP_FRAME_W, height: CROP_FRAME_H }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt="Card image — drag to crop"
          onLoad={handleImgLoad}
          draggable={false}
          style={{
            position: 'absolute',
            left: offset.x,
            top: offset.y,
            width: imgNatural.w * scale,
            height: 'auto',
            userSelect: 'none',
            pointerEvents: 'none',
          }}
        />
        {/* Frame border overlay */}
        <div className="pointer-events-none absolute inset-0 rounded-md ring-2 ring-primary/60" />
      </div>

      {/* Zoom slider — normalised 0–1 with log scale for perceptual linearity */}
      <div className="flex items-center gap-3 px-1" style={{ width: CROP_FRAME_W }}>
        <span className="w-8 text-right text-xs text-muted-foreground">−</span>
        <Slider
          min={0}
          max={1}
          step={0.001}
          value={[sliderT]}
          onValueChange={(val) => handleScaleChange([tToScale(val[0]!)])}
          className="flex-1"
        />
        <span className="w-4 text-xs text-muted-foreground">+</span>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex gap-2">
        <Button size="sm" onClick={handleConfirm} disabled={uploading}>
          {uploading ? 'Uploading…' : 'Use This Crop'}
        </Button>
        <Button size="sm" variant="outline" onClick={onCancel} disabled={uploading}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
