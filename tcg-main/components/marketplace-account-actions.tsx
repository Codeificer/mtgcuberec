"use client";

import { useState } from "react";
import { Bell, Bookmark, Check, Store } from "lucide-react";

async function mutate(body: unknown) {
  const response = await fetch("/api/marketplace/account", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = (await response.json().catch(() => ({}))) as {
    error?: string;
  };
  if (!response.ok)
    throw new Error(result.error ?? "Could not save this change.");
  return result;
}

export function WatchCardButton({
  item,
}: {
  item: {
    gameSlug: string;
    catalogId: string;
    cardName: string;
    setName: string;
    collectorNumber: string;
    imageUrl?: string | null;
    exactPrinting: boolean;
  };
}) {
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState("");
  async function save() {
    try {
      await mutate({ action: "watchlist.add", item });
      setSaved(true);
      setMessage("Saved to your card watchlist.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not save this card.",
      );
    }
  }
  return (
    <span className="account-action-wrap">
      <button
        className="button button--outline"
        type="button"
        onClick={save}
        disabled={saved}
      >
        {saved ? <Check size={17} /> : <Bookmark size={17} />}{" "}
        {saved
          ? "Watching"
          : item.exactPrinting
            ? "Watch this printing"
            : "Watch this card"}
      </button>
      <small role="status">{message}</small>
    </span>
  );
}

export function RestockAlertButton({
  alert,
}: {
  alert: {
    targetType: "CARD" | "PRINTING" | "ACCESSORY";
    targetId: string;
    gameSlug: string | null;
    label: string;
    path: string;
  };
}) {
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState("");
  async function save() {
    try {
      await mutate({ action: "restock.add", alert });
      setSaved(true);
      setMessage("Restock alert is active.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not create the alert.",
      );
    }
  }
  return (
    <span className="account-action-wrap">
      <button
        className="button button--outline"
        type="button"
        onClick={save}
        disabled={saved}
      >
        {saved ? <Check size={17} /> : <Bell size={17} />}{" "}
        {saved ? "Alert active" : "Alert me when available"}
      </button>
      <small role="status">{message}</small>
    </span>
  );
}

export function FollowSellerButton({
  sellerSlug,
  sellerName,
}: {
  sellerSlug: string;
  sellerName: string;
}) {
  const [following, setFollowing] = useState(false);
  const [message, setMessage] = useState("");
  async function toggle() {
    try {
      await mutate({ action: "sellerFollow.toggle", sellerSlug, sellerName });
      setFollowing((value) => !value);
      setMessage(
        following
          ? "Seller unfollowed."
          : "You’ll see this seller’s new inventory and updates.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not update this seller.",
      );
    }
  }
  return (
    <span className="account-action-wrap">
      <button className="button button--outline" type="button" onClick={toggle}>
        <Store size={17} /> {following ? "Following" : "Follow seller"}
      </button>
      <small role="status">{message}</small>
    </span>
  );
}

export function ReleaseWaitlistButton({
  releaseId,
  releaseName,
  gameSlug,
}: {
  releaseId: string;
  releaseName: string;
  gameSlug: string;
}) {
  const [joined, setJoined] = useState(false);
  const [message, setMessage] = useState("");
  async function toggle() {
    try {
      await mutate({
        action: "releaseWaitlist.toggle",
        releaseId,
        releaseName,
        gameSlug,
      });
      setJoined((value) => !value);
      setMessage(
        joined
          ? "Removed from waitlist."
          : "Waitlist joined. We’ll notify you when verified preorder stock opens.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not update the waitlist.",
      );
    }
  }
  return (
    <span className="account-action-wrap">
      <button className="button button--small" type="button" onClick={toggle}>
        {joined ? <Check size={16} /> : <Bell size={16} />}{" "}
        {joined ? "On waitlist" : "Join preorder waitlist"}
      </button>
      <small role="status">{message}</small>
    </span>
  );
}
