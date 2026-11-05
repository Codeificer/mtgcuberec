"use client";

import { useEffect, useState } from "react";
import { ThemeSwitcher } from "@repo/mtg-ui";

/**
 * Renders nothing on the server, then mounts ThemeSwitcher on the client.
 * This prevents the server/client SVG icon mismatch that causes hydration errors,
 * since next-themes resolvedTheme is undefined during SSR.
 */
export function ClientThemeSwitcher() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  if (!mounted) return <div className="h-9 w-9" />;
  return <ThemeSwitcher variant="icon" />;
}
