"use client";

import { useState, type ReactNode } from "react";
import { AlignLeft, Image as ImageIcon } from "lucide-react";

type CardResultsViewMode = "image" | "text";

export default function CardResultsView({
  children,
  summary,
}: {
  children: ReactNode;
  summary: ReactNode;
}) {
  const [viewMode, setViewMode] = useState<CardResultsViewMode>("image");

  return (
    <div className="card-results-view">
      <div className="card-results-toolbar">
        <div className="card-results-toolbar__summary">{summary}</div>
        <div
          className="card-view-toggle"
          role="group"
          aria-label="Card result view"
        >
          <button
            type="button"
            title="Card image view"
            aria-pressed={viewMode === "image"}
            onClick={() => setViewMode("image")}
          >
            <ImageIcon aria-hidden="true" />
            Image
          </button>
          <button
            type="button"
            title="Card text view"
            aria-pressed={viewMode === "text"}
            onClick={() => setViewMode("text")}
          >
            <AlignLeft aria-hidden="true" />
            Text
          </button>
        </div>
      </div>
      <div
        className={`search-results search-results--${viewMode}`}
        aria-live="polite"
      >
        {children}
      </div>
    </div>
  );
}
