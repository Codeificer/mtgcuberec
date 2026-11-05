"use client";

import { Printer } from "lucide-react";

export function PrintGiftCardButton() {
  return (
    <button
      className="button gift-card-print-button"
      type="button"
      onClick={() => window.print()}
    >
      <Printer size={17} aria-hidden="true" /> Print gift card
    </button>
  );
}
