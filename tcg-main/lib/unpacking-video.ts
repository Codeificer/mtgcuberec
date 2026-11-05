export const MAX_UNPACKING_VIDEO_BYTES = 100 * 1024 * 1024;

const extensions = new Map([
  ["video/mp4", "mp4"],
  ["video/webm", "webm"],
  ["video/quicktime", "mov"],
  ["video/x-m4v", "m4v"],
]);

export function unpackingVideoExtension(type: string): string | null {
  return extensions.get(type) ?? null;
}

export function hasUnpackingVideoSignature(
  bytes: Uint8Array,
  type: string,
): boolean {
  if (type === "video/webm") {
    return (
      bytes.length >= 4 &&
      bytes[0] === 0x1a &&
      bytes[1] === 0x45 &&
      bytes[2] === 0xdf &&
      bytes[3] === 0xa3
    );
  }
  if (["video/mp4", "video/quicktime", "video/x-m4v"].includes(type)) {
    return (
      bytes.length >= 12 &&
      new TextDecoder().decode(bytes.slice(4, 8)) === "ftyp"
    );
  }
  return false;
}
