import type { ReactNode } from "react";

// Local vector artwork for Medusa products (the catalog ships without images).
// Everything is inline SVG so no third-party image host is contacted.
const ART: Record<string, ReactNode> = {
  "card-sleeves": (
    <>
      <rect
        x="44"
        y="22"
        width="52"
        height="74"
        rx="6"
        fill="#129d88"
        opacity=".45"
      />
      <rect
        x="54"
        y="16"
        width="52"
        height="74"
        rx="6"
        fill="#43c8ae"
        opacity=".7"
      />
      <rect x="64" y="10" width="52" height="74" rx="6" fill="#75e5cb" />
      <rect
        x="72"
        y="20"
        width="36"
        height="6"
        rx="3"
        fill="#0c272f"
        opacity=".5"
      />
    </>
  ),
  "deck-boxes": (
    <>
      <rect x="40" y="30" width="80" height="62" rx="7" fill="#43c8ae" />
      <rect x="40" y="22" width="80" height="18" rx="6" fill="#75e5cb" />
      <rect
        x="70"
        y="52"
        width="20"
        height="22"
        rx="4"
        fill="#0c272f"
        opacity=".55"
      />
    </>
  ),
  playmats: (
    <>
      <rect x="18" y="26" width="124" height="68" rx="8" fill="#129d88" />
      <circle
        cx="80"
        cy="60"
        r="20"
        fill="none"
        stroke="#75e5cb"
        strokeWidth="4"
      />
      <rect
        x="28"
        y="36"
        width="22"
        height="30"
        rx="3"
        fill="#75e5cb"
        opacity=".6"
      />
      <rect
        x="110"
        y="54"
        width="22"
        height="30"
        rx="3"
        fill="#75e5cb"
        opacity=".6"
      />
    </>
  ),
  dice: (
    <>
      <rect
        x="34"
        y="36"
        width="44"
        height="44"
        rx="8"
        fill="#75e5cb"
        transform="rotate(-12 56 58)"
      />
      <circle cx="46" cy="48" r="4" fill="#0c272f" />
      <circle cx="66" cy="68" r="4" fill="#0c272f" />
      <circle cx="56" cy="58" r="4" fill="#0c272f" />
      <polygon points="112,24 138,62 112,92 86,62" fill="#43c8ae" />
      <circle cx="112" cy="62" r="6" fill="#0c272f" opacity=".6" />
    </>
  ),
  "storage-binders": (
    <>
      <rect x="42" y="14" width="76" height="92" rx="8" fill="#129d88" />
      <rect x="42" y="14" width="14" height="92" rx="6" fill="#0a7867" />
      <g fill="#75e5cb" opacity=".85">
        <rect x="66" y="26" width="18" height="24" rx="2" />
        <rect x="90" y="26" width="18" height="24" rx="2" />
        <rect x="66" y="58" width="18" height="24" rx="2" />
        <rect x="90" y="58" width="18" height="24" rx="2" />
      </g>
    </>
  ),
  "life-counters": (
    <>
      <circle cx="80" cy="60" r="42" fill="#129d88" />
      <circle cx="80" cy="60" r="31" fill="#75e5cb" />
      <path
        d="M80 22v13M118 60h-13M80 98V85M42 60h13"
        stroke="#0c272f"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <text
        x="80"
        y="70"
        textAnchor="middle"
        fontSize="30"
        fontWeight="700"
        fill="#0c272f"
      >
        20
      </text>
    </>
  ),
  "protective-pages": (
    <>
      <rect
        x="40"
        y="10"
        width="80"
        height="100"
        rx="5"
        fill="#75e5cb"
        opacity=".72"
      />
      <g fill="#129d88" stroke="#0a7867" strokeWidth="1">
        <rect x="49" y="20" width="18" height="25" rx="2" />
        <rect x="71" y="20" width="18" height="25" rx="2" />
        <rect x="93" y="20" width="18" height="25" rx="2" />
        <rect x="49" y="49" width="18" height="25" rx="2" />
        <rect x="71" y="49" width="18" height="25" rx="2" />
        <rect x="93" y="49" width="18" height="25" rx="2" />
        <rect x="49" y="78" width="18" height="25" rx="2" />
        <rect x="71" y="78" width="18" height="25" rx="2" />
        <rect x="93" y="78" width="18" height="25" rx="2" />
      </g>
    </>
  ),
  // Temporary rendering aliases for catalogs that have not rerun the seed yet.
  sleeves: null,
  "dice-counters": null,
  binders: null,
};

ART.sleeves = ART["card-sleeves"];
ART["dice-counters"] = ART.dice;
ART.binders = ART["storage-binders"];

const FALLBACK = (
  <>
    <rect x="52" y="14" width="56" height="92" rx="7" fill="#43c8ae" />
    <circle cx="80" cy="60" r="14" fill="#0c272f" opacity=".45" />
  </>
);

export function GearArt({
  category,
  className = "",
}: {
  category?: string | null;
  className?: string;
}) {
  return (
    <svg
      className={`gear-art ${className}`.trim()}
      viewBox="0 0 160 120"
      role="presentation"
      aria-hidden="true"
      focusable="false"
    >
      {(category && ART[category]) || FALLBACK}
    </svg>
  );
}
