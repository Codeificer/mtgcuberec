import { normalizeTcgSiteConfig, TCG_SITE_CONFIG_KEY } from "@repo/tcg-config";
import { saveSiteConfigAction } from "@/app/actions";
import { HeroCardPicker } from "@/components/hero-card-picker";
import { NavigationMenuEditor } from "@/components/navigation-menu-editor";
import { PageHeader } from "@/components/page-header";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Site controls" };

export default async function ContentPage() {
  await requireAdmin("/content");
  const stored = await db.appSetting.findUnique({
    where: { key: TCG_SITE_CONFIG_KEY },
  });
  const config = normalizeTcgSiteConfig(stored?.value);
  return (
    <>
      <PageHeader
        eyebrow="Publishing"
        title="Site controls"
        description="Manage small operational content that appears on the public TCGRec site without a code deployment."
      />
      <section className="panel form-panel form-panel--wide">
        <div className="panel__header">
          <div>
            <p className="eyebrow">Public site</p>
            <h2>Content and navigation</h2>
          </div>
          <span className="security-note">Changes are audited</span>
        </div>
        <form action={saveSiteConfigAction} className="settings-form">
          <fieldset className="settings-fieldset">
            <legend>Global announcement</legend>
            <label className="toggle-row">
              <input
                type="checkbox"
                name="announcementEnabled"
                defaultChecked={config.announcementEnabled}
              />
              <span>
                <strong>Show announcement</strong>
                <small>Displays above the TCGRec header on every page.</small>
              </span>
            </label>
            <label>
              Message
              <textarea
                name="announcementMessage"
                defaultValue={config.announcementMessage}
                maxLength={240}
                rows={3}
                placeholder="Scheduled maintenance begins at 10 PM Eastern."
              />
              <small>3–240 characters when enabled.</small>
            </label>
            <div className="form-grid">
              <label>
                Tone
                <select
                  name="announcementTone"
                  defaultValue={config.announcementTone}
                >
                  <option value="info">Information</option>
                  <option value="success">Success</option>
                  <option value="warning">Warning</option>
                </select>
              </label>
              <label>
                Optional link label
                <input
                  name="announcementLinkLabel"
                  defaultValue={config.announcementLinkLabel}
                  maxLength={60}
                  placeholder="View status"
                />
              </label>
            </div>
            <label>
              Optional link URL
              <input
                name="announcementLinkUrl"
                defaultValue={config.announcementLinkUrl}
                placeholder="/articles/update or https://status.tcgrec.app"
              />
              <small>
                Use a local path or an HTTPS URL. A link label and URL must be
                supplied together.
              </small>
            </label>
            <div
              className={`announcement-preview announcement-preview--${config.announcementTone}`}
            >
              <strong>Preview</strong>
              <span>
                {config.announcementMessage ||
                  "Your public announcement will appear here."}
              </span>
              {config.announcementLinkLabel && (
                <u>{config.announcementLinkLabel}</u>
              )}
            </div>
          </fieldset>
          <HeroCardPicker initialCards={config.homepageHeroCards} />
          <NavigationMenuEditor initialMenus={config.navigationMenus} />
          <button className="button">Save site controls</button>
        </form>
      </section>
    </>
  );
}
