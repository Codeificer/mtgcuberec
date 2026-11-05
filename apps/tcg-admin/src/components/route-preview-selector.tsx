"use client";

import { useId, useRef, useState } from "react";
import { ExternalLink, X } from "lucide-react";

type RoutePreviewOption = {
  label: string;
  path: string;
};

export function RoutePreviewSelector({
  baseUrl,
  label,
  options,
}: {
  baseUrl: string;
  label: string;
  options: RoutePreviewOption[];
}) {
  const [path, setPath] = useState(options[0]?.path ?? "");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  return (
    <>
      <button
        type="button"
        className="site-map-route__link"
        onClick={() => dialogRef.current?.showModal()}
        aria-label={`Choose a ${label} page to open`}
        title="Choose a page to open"
      >
        <ExternalLink aria-hidden="true" />
      </button>
      <dialog
        ref={dialogRef}
        className="site-map-route-modal"
        aria-labelledby={titleId}
      >
        <form method="dialog">
          <header>
            <div>
              <p className="eyebrow">Dynamic route</p>
              <h2 id={titleId}>Open {label}</h2>
            </div>
            <button
              type="submit"
              className="site-map-route-modal__close"
              aria-label="Close route selector"
              title="Close"
            >
              <X aria-hidden="true" />
            </button>
          </header>
          <div className="site-map-route-modal__body">
            <label>
              <span>Page / slug selection</span>
              <select
                value={path}
                onChange={(event) => setPath(event.target.value)}
              >
                {options.map((option) => (
                  <option key={option.path} value={option.path}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <code>{path}</code>
          </div>
          <footer>
            <button type="submit" className="site-map-route-modal__cancel">
              Cancel
            </button>
            <a
              className="site-map-route-modal__launch"
              href={`${baseUrl}${path}`}
              target="_blank"
              rel="noreferrer"
              onClick={() => dialogRef.current?.close()}
            >
              Launch page
              <ExternalLink aria-hidden="true" />
            </a>
          </footer>
        </form>
      </dialog>
    </>
  );
}
