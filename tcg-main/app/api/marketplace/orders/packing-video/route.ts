import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createObjectStorage } from "@repo/object-storage";
import { opaqueIdSchema } from "@repo/marketplace-contracts";
import {
  marketplaceMutationContext,
  marketplaceRouteError,
} from "@/lib/marketplace-route";
import {
  hasUnpackingVideoSignature,
  MAX_UNPACKING_VIDEO_BYTES,
  unpackingVideoExtension,
} from "@/lib/unpacking-video";

export async function POST(request: NextRequest) {
  const context = await marketplaceMutationContext(request, "SELL_MARKETPLACE");
  if ("response" in context) return context.response;
  const parsedOrderId = opaqueIdSchema.safeParse(
    request.nextUrl.searchParams.get("sellerOrderId"),
  );
  if (!parsedOrderId.success)
    return NextResponse.json(
      { error: "Choose a valid seller order.", code: "invalid_order" },
      { status: 400 },
    );

  const storage = createObjectStorage();
  let uploadedKey: string | null = null;
  try {
    const authorization = await context.client.packingVideo<{
      eligible: boolean;
      video: unknown;
    }>(context.actor, parsedOrderId.data);
    if (!authorization.eligible || authorization.video)
      return NextResponse.json(
        {
          error: "A packing video is already attached to this seller order.",
          code: "packing_video_exists",
        },
        { status: 409 },
      );
    const form = await request.formData();
    const file = form.get("video");
    if (!(file instanceof File))
      return NextResponse.json(
        { error: "Choose a packing video.", code: "video_required" },
        { status: 400 },
      );
    const extension = unpackingVideoExtension(file.type);
    if (!extension || file.size < 1 || file.size > MAX_UNPACKING_VIDEO_BYTES)
      return NextResponse.json(
        {
          error: "Use an MP4, WebM, MOV, or M4V video no larger than 100 MB.",
          code: "invalid_video",
        },
        { status: 400 },
      );
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!hasUnpackingVideoSignature(bytes, file.type))
      return NextResponse.json(
        {
          error: "The file content does not match its video type.",
          code: "invalid_video",
        },
        { status: 400 },
      );
    const owner = createHash("sha256")
      .update(context.identity.id)
      .digest("hex")
      .slice(0, 24);
    uploadedKey = `marketplace/packing-videos/${owner}/${parsedOrderId.data}/${randomUUID()}.${extension}`;
    const url = await storage.upload(uploadedKey, bytes, file.type);
    const originalFilename =
      file.name.trim().split(/[\\/]/).pop()?.slice(0, 200) ||
      `packing-video.${extension}`;
    const result = await context.client.registerPackingVideo(
      context.actor,
      {
        sellerOrderId: parsedOrderId.data,
        url,
        objectKey: uploadedKey,
        originalFilename,
        mimeType: file.type,
        sizeBytes: file.size,
        shareWithBuyer: form.get("shareWithBuyer") === "on",
      },
      context.idempotencyKey,
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (uploadedKey) await storage.delete(uploadedKey).catch(() => undefined);
    return marketplaceRouteError(error);
  }
}

export async function PATCH(request: NextRequest) {
  const context = await marketplaceMutationContext(request, "SELL_MARKETPLACE");
  if ("response" in context) return context.response;
  try {
    return NextResponse.json(
      await context.client.updatePackingVideoSharing(
        context.actor,
        await request.json(),
        context.idempotencyKey,
      ),
    );
  } catch (error) {
    return marketplaceRouteError(error);
  }
}
