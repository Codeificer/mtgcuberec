"use client";

import { useState, type ChangeEvent } from "react";
import { Image as ImageIcon, ImagePlus, Trash2 } from "lucide-react";
import { listingPhotoUrls, selectListingImage } from "@/lib/listing-images";

type InventoryUpdate = {
  inventory?: { version?: number; photo_urls?: unknown };
  error?: string;
};

export function ListingPhotoManager({
  inventoryId,
  cardName,
  catalogImageUrl,
  initialPhotoUrls,
  initialVersion,
}: {
  inventoryId: string;
  cardName: string;
  catalogImageUrl?: string | null;
  initialPhotoUrls: unknown;
  initialVersion: number;
}) {
  const [photoUrls, setPhotoUrls] = useState(() =>
    listingPhotoUrls(initialPhotoUrls),
  );
  const [version, setVersion] = useState(initialVersion);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const image = selectListingImage(photoUrls, catalogImageUrl);

  async function save(nextPhotoUrls: string[]) {
    const response = await fetch(
      `/api/marketplace/inventory/${encodeURIComponent(inventoryId)}`,
      {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-idempotency-key": crypto.randomUUID(),
        },
        body: JSON.stringify({ photoUrls: nextPhotoUrls, version }),
      },
    );
    const data = (await response.json().catch(() => ({}))) as InventoryUpdate;
    if (!response.ok)
      throw new Error(data.error ?? "Could not update the listing photo.");
    setPhotoUrls(listingPhotoUrls(data.inventory?.photo_urls ?? nextPhotoUrls));
    setVersion(Number(data.inventory?.version ?? version + 1));
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setMessage("Uploading your listing photo…");
    try {
      const body = new FormData();
      body.set("image", file);
      const uploadResponse = await fetch("/api/marketplace/images", {
        method: "POST",
        headers: { "x-idempotency-key": crypto.randomUUID() },
        body,
      });
      const uploaded = (await uploadResponse.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };
      if (!uploadResponse.ok || !uploaded.url)
        throw new Error(
          uploaded.error ?? "Could not upload the listing photo.",
        );
      await save([uploaded.url, ...photoUrls].slice(0, 6));
      setMessage(
        "Seller photo saved. This listing now uses your uploaded image.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not upload the listing photo.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setMessage("Removing seller photos…");
    try {
      await save([]);
      setMessage(
        "Seller photos removed. The representative catalog image is shown instead.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not remove the listing photos.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="listing-photo-manager"
      aria-labelledby="listing-photo-heading"
    >
      <div className={`listing-photo-frame listing-photo-frame--${image.kind}`}>
        {image.src ? (
          <img
            src={image.src}
            alt={`${cardName} — ${image.label.toLowerCase()}`}
          />
        ) : (
          <div className="listing-photo-placeholder">
            <ImageIcon aria-hidden="true" />
            <span>No card image available</span>
          </div>
        )}
        <span className="listing-photo-badge">{image.label}</span>
      </div>
      <div className="listing-photo-controls">
        <p className="eyebrow">Listing image</p>
        <h2 id="listing-photo-heading">
          Show buyers the card they will receive
        </h2>
        <p>
          {image.kind === "seller"
            ? "This seller-provided photo is attached to the inventory record."
            : "This catalog image identifies the exact printing, but it is not a photo of your physical card."}
        </p>
        <div className="listing-photo-actions">
          <label className="button button--small">
            <ImagePlus size={16} aria-hidden="true" />{" "}
            {busy
              ? "Working…"
              : image.kind === "seller"
                ? "Upload another photo"
                : "Upload your card photo"}
            <input
              className="sr-only"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={(event) => void upload(event)}
            />
          </label>
          {photoUrls.length > 0 && (
            <button
              className="button button--outline button--small"
              type="button"
              disabled={busy}
              onClick={() => void remove()}
            >
              <Trash2 size={15} aria-hidden="true" /> Use catalog image
            </button>
          )}
        </div>
        <small>JPG, PNG, or WebP · 5 MB maximum · up to 6 listing photos</small>
        <p className="listing-photo-status" role="status" aria-live="polite">
          {message}
        </p>
      </div>
    </section>
  );
}
