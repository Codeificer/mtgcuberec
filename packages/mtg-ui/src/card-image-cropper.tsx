'use client';

/**
 * CardImageCropper
 *
 * Shows a card image inside a fixed 16:9 crop frame.
 * The user can drag to pan and use the slider to zoom.
 *
 * "Use This Crop" draws the visible region to a canvas, converts it to a JPEG
 * Blob, and POSTs it to `uploadUrl` (defaults to /api/upload/cube-image).
 * On success it calls onCrop(uploadedUrl, previewDataUrl).
 */

import { useCallback, useRef, useState } from 'react';
import { Button } from './ui/button';
import { Slider } from './ui/slider';
import { CROP_OUTPUT_W, CROP_OUTPUT_H, CROP_FRAME_W, CROP_FRAME_H } from './card-display-controls';

export interface CardImageCropperProps {
  /** Full-resolution card image URL */
  imageUrl: string;
  /**
   * Called after a successful upload.
   * `uploadedUrl` is the stored URL; `previewDataUrl` is a data: URL for immediate preview.
   */
  onCrop: (uploadedUrl: string, previewDataUrl: string) => void;
  /** Called when the user clicks Cancel */
  onCancel: () => void;
  /**
   * Server endpoint that accepts a multipart/form-data POST with a `file` field
   * and returns JSON `{ url: string }`. Defaults to '/api/upload/cube-image'.
   */
  uploadUrl?: string;
  /**
   * Optional: server-side image proxy URL template.
   * The component will fetch `${imageProxyBase}?url=${encodedImageUrl}` to avoid CORS issues.
   * Defaults to '/api/image-proxy'.
   */
  imageProxyBase?: string;
}

export function CardImageCropper({ imageUrl, onCrop, onCancel, uploadUrl = '/api/upload/cube-image', imageProxyBase = '/api/image-proxy' }: CardImageCropperProps) {
  const [imgNatural, setImgNatural] = useState({ w: 672, h: 936 });

  const scaleRef = useRef(1);
  const [scale, setScaleState] = useState(1);
  const setScale = useCallback((s: number) => { scaleRef.current = s; setScaleState(s); }, []);

  const offsetRef = useRef({ x: 0, y: 0 });
  const [offset, setOffsetState] = useState({ x: 0, y: 0 });
  const setOffset = useCallback((o: { x: number; y: number }) => { offsetRef.current = o; setOffsetState(o); }, []);

  const dragging = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const clampOffset = useCallback(
    (ox: number, oy: number, sc: number, nat = imgNatural) => ({
      x: Math.min(0, Math.max(CROP_FRAME_W - nat.w * sc, ox)),
      y: Math.min(0, Math.max(CROP_FRAME_H - nat.h * sc, oy)),
    }),
    [imgNatural]
  );

  const handleImgLoad = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
    setImgNatural({ w, h });
    const minSc = Math.max(CROP_FRAME_W / w, CROP_FRAME_H / h);
    const displayW = w * minSc;
    const displayH = h * minSc;
    setScale(minSc);
    setOffset({ x: (CROP_FRAME_W - displayW) / 2, y: (CROP_FRAME_H - displayH) / 2 });
  }, [setScale, setOffset]);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    dragging.current = true;
    lastPos.current = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragging.current) return;
    const dx = e.clientX - lastPos.current.x;
    const dy = e.clientY - lastPos.current.y;
    lastPos.current = { x: e.clientX, y: e.clientY };
    setOffset(clampOffset(offsetRef.current.x + dx, offsetRef.current.y + dy, scaleRef.current));
  }, [clampOffset, setOffset]);

  const onPointerUp = useCallback(() => { dragging.current = false; }, []);

  const handleScaleChange = useCallback((val: number[]) => {
    const newSc = val[0]!;
    const factor = newSc / scaleRef.current;
    const pivotX = CROP_FRAME_W / 2;
    const pivotY = CROP_FRAME_H / 2;
    setOffset(clampOffset(pivotX - (pivotX - offsetRef.current.x) * factor, pivotY - (pivotY - offsetRef.current.y) * factor, newSc));
    setScale(newSc);
  }, [clampOffset, setOffset, setScale]);

  const minScale = Math.max(CROP_FRAME_W / imgNatural.w, CROP_FRAME_H / imgNatural.h);
  const maxScale = minScale * 4;
  const scaleToT = (sc: number) => Math.log(sc / minScale) / Math.log(maxScale / minScale);
  const tToScale = (t: number) => minScale * Math.pow(maxScale / minScale, t);
  const sliderT = Math.max(0, Math.min(1, scaleToT(scale)));

  const handleConfirm = useCallback(async () => {
    setError('');
    setUploading(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = CROP_OUTPUT_W;
      canvas.height = CROP_OUTPUT_H;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas not available');

      const proxyUrl = `${imageProxyBase}?url=${encodeURIComponent(imageUrl)}`;
      const imgRes = await fetch(proxyUrl);
      if (!imgRes.ok) throw new Error('Could not fetch image for cropping');
      const blobUrl = URL.createObjectURL(await imgRes.blob());

      const img = new window.Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Could not load image for cropping'));
        img.src = blobUrl;
      });

      const sc = scaleRef.current;
      const off = offsetRef.current;
      const pixelRatio = img.naturalWidth / (imgNatural.w * sc);
      ctx.drawImage(img, -off.x * pixelRatio, -off.y * pixelRatio, CROP_FRAME_W * pixelRatio, CROP_FRAME_H * pixelRatio, 0, 0, CROP_OUTPUT_W, CROP_OUTPUT_H);

      const previewDataUrl = canvas.toDataURL('image/jpeg', 0.92);
      const blob: Blob = await new Promise((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas toBlob failed'))), 'image/jpeg', 0.92)
      );

      const fd = new FormData();
      fd.append('file', new File([blob], 'cover.jpg', { type: 'image/jpeg' }));
      const res = await fetch(uploadUrl, { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Upload failed');
      URL.revokeObjectURL(blobUrl);
      onCrop(json.url, previewDataUrl);
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : String(err)) || 'Crop failed. Please try again.');
    } finally {
      setUploading(false);
    }
  }, [imageUrl, imgNatural, onCrop, uploadUrl, imageProxyBase]);

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">Drag to reposition · use the slider to zoom</p>
      <div
        className="relative mx-auto cursor-grab select-none overflow-hidden rounded-md border border-border active:cursor-grabbing"
        style={{ width: CROP_FRAME_W, height: CROP_FRAME_H }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageUrl} alt="Card image — drag to crop" onLoad={handleImgLoad} draggable={false}
          style={{ position: 'absolute', left: offset.x, top: offset.y, width: imgNatural.w * scale, height: 'auto', userSelect: 'none', pointerEvents: 'none' }}
        />
        <div className="pointer-events-none absolute inset-0 rounded-md ring-2 ring-primary/60" />
      </div>
      <div className="flex items-center gap-3 px-1" style={{ width: CROP_FRAME_W }}>
        <span className="w-8 text-right text-xs text-muted-foreground">−</span>
        <Slider min={0} max={1} step={0.001} value={[sliderT]}
          onValueChange={(val) => handleScaleChange([tToScale(val[0]!)])} className="flex-1" />
        <span className="w-4 text-xs text-muted-foreground">+</span>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button size="sm" onClick={handleConfirm} disabled={uploading}>
          {uploading ? 'Uploading…' : 'Use This Crop'}
        </Button>
        <Button size="sm" variant="outline" onClick={onCancel} disabled={uploading}>Cancel</Button>
      </div>
    </div>
  );
}
