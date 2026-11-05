export async function compressCardImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const maximum = 2000;
    const scale = Math.min(1, maximum / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    if (scale === 1 && file.size <= 2_500_000 && ["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d", { alpha: false })?.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg", lastModified: Date.now() });
  } catch {
    return file;
  }
}

export async function scanApi<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const data = await response.json().catch(() => ({})) as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? "The card scan request failed.");
  return data;
}

export function cardScanStatusLabel(status: string) {
  return ({
    waiting_for_phone: "Waiting for phone",
    phone_connected: "Phone connected",
    uploading: "Uploading photos",
    identifying: "Identifying card",
    ready: "Matches ready",
    failed: "Needs more details",
    confirmed: "Card confirmed",
    cancelled: "Session cancelled",
    expired: "Session expired",
  } as Record<string, string>)[status] ?? "Preparing scanner";
}
