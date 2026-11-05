"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Aperture, Camera, CameraOff, ImagePlus, Loader2 } from "lucide-react";
import { analyzeCardFrame, centeredCardCrop } from "@/lib/card-scan-camera";

export function ContinuousCardCamera({
  disabled,
  scannedCount,
  maximum,
  onCapture,
}: {
  disabled: boolean;
  scannedCount: number;
  maximum: number;
  onCapture: (file: File) => Promise<void>;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previousRef = useRef<number[] | null>(null);
  const stableFramesRef = useRef(0);
  const waitForChangeRef = useRef(false);
  const capturingRef = useRef(false);
  const onCaptureRef = useRef(onCapture);
  onCaptureRef.current = onCapture;
  const [retry, setRetry] = useState(0);
  const [cameraState, setCameraState] = useState<"starting" | "live" | "unavailable">("starting");
  const [guidance, setGuidance] = useState("Starting the rear camera…");
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function start() {
      setCameraState("starting");
      setGuidance("Starting the rear camera…");
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setCameraState("unavailable");
        setGuidance("Continuous camera access requires HTTPS. You can still choose a camera photo below.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        if (cancelled) { stream.getTracks().forEach((track) => track.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        previousRef.current = null;
        stableFramesRef.current = 0;
        setProgress(0);
        setCameraState("live");
        setGuidance("Center one card in the frame and hold still. It will capture automatically.");
      } catch {
        setCameraState("unavailable");
        setGuidance("Camera permission was blocked or the camera is unavailable. Allow access or choose a camera photo.");
      }
    }
    void start();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [retry]);

  async function captureCurrentFrame() {
    const video = videoRef.current;
    if (!video || video.videoWidth < 1 || video.videoHeight < 1 || capturingRef.current || disabled) return;
    capturingRef.current = true;
    setProgress(100);
    setGuidance("Card captured. Finding the exact printing…");
    try {
      const crop = centeredCardCrop(video.videoWidth, video.videoHeight);
      const targetHeight = Math.min(1600, crop.height);
      const targetWidth = Math.round(targetHeight * crop.width / crop.height);
      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      canvas.getContext("2d", { alpha: false })?.drawImage(
        video,
        crop.x,
        crop.y,
        crop.width,
        crop.height,
        0,
        0,
        targetWidth,
        targetHeight,
      );
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
      if (!blob) throw new Error("capture_failed");
      waitForChangeRef.current = true;
      previousRef.current = null;
      stableFramesRef.current = 0;
      await onCaptureRef.current(new File([blob], `card-${Date.now()}.jpg`, { type: "image/jpeg", lastModified: Date.now() }));
      setGuidance(scannedCount + 1 >= maximum ? "Batch complete. Review the cards on your computer." : "Move this card away, then place the next card in the frame.");
    } catch {
      setGuidance("That frame could not be captured. Hold the card steady and try again.");
      waitForChangeRef.current = false;
    } finally {
      capturingRef.current = false;
      setProgress(0);
    }
  }

  useEffect(() => {
    if (cameraState !== "live") return;
    const sampleCanvas = document.createElement("canvas");
    sampleCanvas.width = 18;
    sampleCanvas.height = 24;
    const context = sampleCanvas.getContext("2d", { willReadFrequently: true });
    if (!context) return;
    const interval = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || capturingRef.current || disabled) return;
      const crop = centeredCardCrop(video.videoWidth, video.videoHeight);
      context.drawImage(video, crop.x, crop.y, crop.width, crop.height, 0, 0, 18, 24);
      const frame = analyzeCardFrame(context.getImageData(0, 0, 18, 24).data, 18, 24, previousRef.current);
      previousRef.current = frame.signature;
      if (waitForChangeRef.current) {
        if (frame.difference > 12) {
          waitForChangeRef.current = false;
          stableFramesRef.current = 0;
          setGuidance("Next card detected. Hold it still inside the frame.");
        }
        return;
      }
      stableFramesRef.current = frame.steady ? stableFramesRef.current + 1 : 0;
      const nextProgress = Math.min(100, stableFramesRef.current * 20);
      setProgress(nextProgress);
      if (!frame.cardLike) setGuidance("Fill the guide with one card in good light.");
      else if (!frame.steady) setGuidance("Card detected. Hold the phone and card still.");
      else setGuidance(nextProgress >= 80 ? "Almost there…" : "Hold still for automatic capture…");
      if (stableFramesRef.current >= 5) void captureCurrentFrame();
    }, 240);
    return () => window.clearInterval(interval);
  }, [cameraState, disabled]);

  async function chooseFallback(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || disabled) return;
    await onCapture(file);
  }

  return <section className="continuous-card-camera" aria-label="Automatic card scanner">
    <div className="continuous-card-camera__viewport">
      <video ref={videoRef} muted playsInline autoPlay aria-label="Live rear camera preview" />
      <div className="continuous-card-camera__shade" aria-hidden="true" />
      <div className={`continuous-card-camera__guide${progress >= 80 ? " is-ready" : ""}`} aria-hidden="true">
        <span /><span /><span /><span />
      </div>
      <div className="continuous-card-camera__status" role="status" aria-live="polite">
        {disabled || capturingRef.current ? <Loader2 className="spin" /> : cameraState === "live" ? <Aperture /> : <CameraOff />}
        <span>{guidance}</span>
      </div>
      <div className="continuous-card-camera__progress" aria-hidden="true"><span style={{ width: `${progress}%` }} /></div>
    </div>
    <div className="continuous-card-camera__actions">
      {cameraState === "live" && <button className="button button--outline button--small" type="button" disabled={disabled} onClick={() => void captureCurrentFrame()}><Camera size={17} /> Capture now</button>}
      {cameraState === "unavailable" && <button className="button button--outline button--small" type="button" onClick={() => setRetry((value) => value + 1)}><Camera size={17} /> Enable camera</button>}
      <label className="button button--outline button--small"><ImagePlus size={17} /> Choose camera photo<input className="sr-only" type="file" accept="image/*" capture="environment" disabled={disabled} onChange={(event) => void chooseFallback(event)} /></label>
      <span>{scannedCount} of {maximum} cards scanned</span>
    </div>
  </section>;
}
