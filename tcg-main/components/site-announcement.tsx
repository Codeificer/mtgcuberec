import Link from "next/link";
import type { TcgSiteConfig } from "@repo/tcg-config";

export function SiteAnnouncement({ config }: { config: TcgSiteConfig }) {
  if (!config.announcementEnabled) return null;
  const content = <>{config.announcementMessage}{config.announcementLinkLabel && <strong>{config.announcementLinkLabel} →</strong>}</>;
  return (
    <aside className={`site-announcement site-announcement--${config.announcementTone}`} aria-label="Site announcement">
      {config.announcementLinkUrl ? (
        config.announcementLinkUrl.startsWith("/")
          ? <Link href={config.announcementLinkUrl}>{content}</Link>
          : <a href={config.announcementLinkUrl} target="_blank" rel="noreferrer">{content}</a>
      ) : <span>{content}</span>}
    </aside>
  );
}
