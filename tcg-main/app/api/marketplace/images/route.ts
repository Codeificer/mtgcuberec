import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createObjectStorage } from "@repo/object-storage";
import {
  marketplaceMutationContext,
  marketplaceRouteError,
} from "@/lib/marketplace-route";

const allowedTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

function hasExpectedSignature(bytes: Uint8Array, type: string) {
  if (type === "image/jpeg")
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png")
    return bytes
      .slice(0, 8)
      .every(
        (value, index) =>
          value === [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a][index],
      );
  if (type === "image/webp")
    return (
      new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
      new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP"
    );
  return false;
}

export async function POST(request: NextRequest) {
  const context = await marketplaceMutationContext(request, "SELL_MARKETPLACE");
  if ("response" in context) return context.response;
  try {
    const form = await request.formData();
    const file = form.get("image");
    if (!(file instanceof File))
      return NextResponse.json(
        { error: "Choose an image.", code: "image_required" },
        { status: 400 },
      );
    const extension = allowedTypes.get(file.type);
    if (!extension || file.size < 1 || file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        {
          error: "Use a JPG, PNG, or WebP image no larger than 5 MB.",
          code: "invalid_image",
        },
        { status: 400 },
      );
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!hasExpectedSignature(bytes, file.type))
      return NextResponse.json(
        {
          error: "The file content does not match its image type.",
          code: "invalid_image",
        },
        { status: 400 },
      );
    const owner = createHash("sha256")
      .update(context.identity.id)
      .digest("hex")
      .slice(0, 24);
    const storage = createObjectStorage();
    const url = await storage.upload(
      `marketplace/${owner}/${randomUUID()}.${extension}`,
      bytes,
      file.type,
    );
    return NextResponse.json({ url }, { status: 201 });
  } catch (error) {
    return marketplaceRouteError(error);
  }
}
