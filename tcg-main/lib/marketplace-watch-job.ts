import "server-only";
import { getCoreDb, type Prisma } from "@repo/core-db";
import { listPublicOffers, getPublicSeller } from "@/lib/marketplace-public";
import { sellerMarketplaceExtension } from "@/lib/marketplace-account";
import { publishTcgNotification } from "@/lib/notification-publisher";

const db = getCoreDb();
type Entry = Record<string, any>;
const entries = (value: unknown): Entry[] =>
  Array.isArray(value)
    ? value.filter(
        (item): item is Entry =>
          Boolean(item) && typeof item === "object" && !Array.isArray(item),
      )
    : [];

export async function evaluateMarketplaceWatches() {
  const accounts = await db.tcgMarketplaceAccount.findMany({ take: 500 });
  let notifications = 0;
  for (const account of accounts) {
    const savedSearches = entries(account.savedSearches);
    for (const search of savedSearches) {
      if (!search.notify) continue;
      const result = await listPublicOffers({
        q: String(search.query?.q ?? "").slice(0, 100),
        game: search.gameSlug || undefined,
        limit: 50,
      });
      const currentIds = result.offers.map((offer) => offer.id);
      const priorIds = Array.isArray(search.lastMatchIds)
        ? search.lastMatchIds.map(String)
        : null;
      const newCount = priorIds
        ? currentIds.filter((id) => !priorIds.includes(id)).length
        : 0;
      if (newCount) {
        await publishTcgNotification({
          triggerKey: "marketplace.saved-search-match",
          recipientUserId: account.userId,
          title: `${newCount} new match${newCount === 1 ? "" : "es"} for ${search.name}`,
          body: "New TCGRec seller inventory matches your saved marketplace search.",
          link: String(search.path ?? "/marketplace"),
        });
        notifications += 1;
      }
      search.lastMatchIds = currentIds;
      search.lastCheckedAt = new Date().toISOString();
      search.newMatchCount = newCount;
    }
    const restockAlerts = entries(account.restockAlerts);
    for (const alert of restockAlerts) {
      const result = await listPublicOffers({
        game: alert.gameSlug || undefined,
        printingId:
          alert.targetType === "PRINTING" ? String(alert.targetId) : undefined,
        q: alert.targetType !== "PRINTING" ? String(alert.label) : undefined,
        limit: 1,
      });
      const available = result.count > 0;
      if (available && alert.wasAvailable === false) {
        await publishTcgNotification({
          triggerKey: "marketplace.restock",
          recipientUserId: account.userId,
          title: `${alert.label} is available`,
          body: "A watched marketplace item is back in stock.",
          link: String(alert.path ?? "/marketplace"),
        });
        notifications += 1;
      }
      alert.wasAvailable = available;
      alert.lastCheckedAt = new Date().toISOString();
    }
    const sellerFollows = entries(account.sellerFollows);
    for (const follow of sellerFollows) {
      const [seller, extension] = await Promise.all([
        getPublicSeller(String(follow.sellerSlug), { limit: 12 }),
        sellerMarketplaceExtension(String(follow.sellerSlug)),
      ]);
      if (!seller) continue;
      const currentOfferIds = seller.offers.map((offer) => offer.id);
      const latestAnnouncementId = String(extension.announcements[0]?.id ?? "");
      const hasNewOffer =
        Array.isArray(follow.lastOfferIds) &&
        currentOfferIds.some((id) => !follow.lastOfferIds.includes(id));
      const hasAnnouncement = Boolean(
        follow.lastAnnouncementId &&
        latestAnnouncementId &&
        follow.lastAnnouncementId !== latestAnnouncementId,
      );
      if (hasNewOffer || hasAnnouncement) {
        await publishTcgNotification({
          triggerKey: "marketplace.followed-seller-update",
          recipientUserId: account.userId,
          title: `${follow.sellerName} posted an update`,
          body: hasAnnouncement
            ? "A followed seller published a storefront announcement or promotion."
            : "A followed seller added new marketplace inventory.",
          link: `/shop/sellers/${encodeURIComponent(String(follow.sellerSlug))}`,
        });
        notifications += 1;
      }
      follow.lastOfferIds = currentOfferIds;
      follow.lastAnnouncementId = latestAnnouncementId;
      follow.lastCheckedAt = new Date().toISOString();
    }
    const releaseWaitlists = entries(account.releaseWaitlists);
    for (const release of releaseWaitlists) {
      const result = await listPublicOffers({
        game: String(release.gameSlug),
        q: String(release.releaseName),
        limit: 1,
      });
      const available = result.count > 0;
      if (available && release.wasAvailable !== true) {
        await publishTcgNotification({
          triggerKey: "marketplace.preorder-available",
          recipientUserId: account.userId,
          title: `Preorders opened for ${release.releaseName}`,
          body: "Verified TCGRec seller preorder inventory is now available to review.",
          link: `/${release.gameSlug}/shop?q=${encodeURIComponent(String(release.releaseName))}`,
        });
        notifications += 1;
      }
      release.wasAvailable = available;
      release.lastCheckedAt = new Date().toISOString();
    }
    await db.tcgMarketplaceAccount.update({
      where: { id: account.id },
      data: {
        savedSearches: savedSearches as Prisma.InputJsonValue,
        restockAlerts: restockAlerts as Prisma.InputJsonValue,
        sellerFollows: sellerFollows as Prisma.InputJsonValue,
        releaseWaitlists: releaseWaitlists as Prisma.InputJsonValue,
      },
    });
  }
  return { accounts: accounts.length, notifications };
}
