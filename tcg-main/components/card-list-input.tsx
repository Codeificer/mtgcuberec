"use client";

import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { CheckCircle2, FileUp, ListPlus } from "lucide-react";
import { parseDeckList, type ParsedDeckList } from "@repo/mtg-deck-import";

export function CardListInput({
  label = "Card list",
  actionLabel,
  onSubmit,
  onFileName,
  fileInputLabel = "Load card list from file",
  placeholder = "4 Lightning Bolt\n1 Sol Ring (CMM) 396\n2 Swords to Plowshares",
}: {
  label?: string;
  actionLabel: (parsed: ParsedDeckList) => string;
  onSubmit: (parsed: ParsedDeckList) => void | Promise<void>;
  onFileName?: (name: string) => void;
  fileInputLabel?: string;
  placeholder?: string;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const parsed = useMemo(() => parseDeckList(text), [text]);

  async function loadFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 1_000_000) {
      setMessage("Choose a card-list file smaller than 1 MB.");
      return;
    }
    try {
      setText(await file.text());
      onFileName?.(file.name.replace(/\.(txt|csv|dck|dec)$/i, ""));
      setMessage(`${file.name} is ready.`);
    } catch {
      setMessage(
        "That file could not be read. Try a plain-text export instead.",
      );
    }
  }

  async function submit() {
    if (!parsed.cards.length || busy) return;
    setBusy(true);
    setMessage("");
    try {
      await onSubmit(parsed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card-list-input">
      <label className="builder-label">
        {label}
        <textarea
          className="field import-textarea"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setMessage("");
          }}
          placeholder={placeholder}
          rows={11}
        />
      </label>

      {text.trim() && (
        <div className="format-note">
          <CheckCircle2 aria-hidden="true" />
          <span>
            Detected <strong>{parsed.formatLabel}</strong> · {parsed.totalCards}{" "}
            card
            {parsed.totalCards === 1 ? "" : "s"} · {parsed.cards.length} unique
            entr
            {parsed.cards.length === 1 ? "y" : "ies"}
          </span>
        </div>
      )}

      <div className="import-actions">
        <button
          className="button"
          type="button"
          onClick={() => void submit()}
          disabled={!parsed.cards.length || busy}
        >
          <ListPlus size={17} /> {busy ? "Working…" : actionLabel(parsed)}
        </button>
        <input
          ref={fileInputRef}
          className="sr-only"
          type="file"
          accept=".txt,.csv,.dck,.dec,text/plain,text/csv"
          onChange={(event) => void loadFile(event)}
          aria-label={fileInputLabel}
        />
        <button
          className="button button--outline"
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={busy}
        >
          <FileUp size={17} /> Load file
        </button>
      </div>

      {parsed.issues.length > 0 && (
        <p className="import-warning">
          {parsed.issues.length} line{parsed.issues.length === 1 ? "" : "s"}{" "}
          could not be read and will be skipped.
        </p>
      )}
      {message && <p className="builder-message">{message}</p>}
    </div>
  );
}
