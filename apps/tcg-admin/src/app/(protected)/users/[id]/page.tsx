import Link from "next/link";
import { notFound } from "next/navigation";
import {
  updateModerationGrantAction,
  updateFeatureBanAction,
  updateSiteBanAction,
  updateUserAction,
} from "@/app/actions";
import {
  canActOnUser,
  canAssignModerationLevel,
  canRevokeModerationGrant,
  canUseCapability,
  isFeatureBanActive,
  isSiteBanActive,
  LEVEL_LABELS,
  MODERATION_LEVELS,
  MODERATION_SITES,
  SITE_LABELS,
  TCGREC_FEATURE_LABELS,
  TCGREC_FEATURES,
  type ModerationActor,
} from "@repo/moderation-policy";
import { ConfirmButton } from "@/components/confirm-button";
import { PageHeader } from "@/components/page-header";
import { StatusPill } from "@/components/status-pill";
import { moderationActor, requireConsoleAccess } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { getAccountRiskReview } from "@/lib/account-risk";
import {
  getAccountComparisonEvidence,
  getUserCommerceSummary,
  type AccountAddressEvidence,
  type UserCommerceSummary,
} from "@/lib/user-commerce";
import { formatMarketplaceMoney } from "@/lib/marketplace-admin";

type RiskSignal = {
  kind: string;
  value: string | null;
  firstSeenAt: Date;
  lastSeenAt: Date;
  observationCount: number;
  expiresAt: Date;
};

function SignalHistory({ signals }: { signals: RiskSignal[] }) {
  if (!signals.length) {
    return (
      <div className="empty-state empty-state--compact">
        No retained TCGRec sign-in signals.
      </div>
    );
  }
  return (
    <div className="signal-history">
      {signals.map((signal, index) => (
        <div key={`${signal.kind}:${signal.value ?? index}`}>
          <span>
            <strong>{signal.kind.replaceAll("_", " ")}</strong>
            <small>
              Seen {signal.observationCount} time
              {signal.observationCount === 1 ? "" : "s"} · last{" "}
              {formatDate(signal.lastSeenAt)}
            </small>
          </span>
          <code>{signal.value ?? "Legacy protected value unavailable"}</code>
        </div>
      ))}
    </div>
  );
}

function CommerceMetrics({ summary }: { summary: UserCommerceSummary }) {
  if (!summary.available) {
    return (
      <div className="empty-state empty-state--compact">
        Marketplace account data is temporarily unavailable.
      </div>
    );
  }
  const currency = summary.seller?.currency ?? "USD";
  return (
    <div className="commerce-metrics">
      <div>
        <strong>{summary.availableUnits}</strong>
        <span>Items available</span>
        <small>
          {summary.inventoryRows} inventory rows · {summary.reservedUnits}{" "}
          reserved
        </small>
      </div>
      <div>
        <strong>{summary.activeListings}</strong>
        <span>Active listings</span>
        <small>{summary.draftListings} drafts</small>
      </div>
      <div>
        <strong>
          {formatMarketplaceMoney(summary.listingValueMinor, currency)}
        </strong>
        <span>Total listing value</span>
        <small>Available quantity at current prices</small>
      </div>
      <div>
        <strong>
          {formatMarketplaceMoney(summary.grossSalesMinor, currency)}
        </strong>
        <span>Total sales</span>
        <small>
          {summary.sellerOrders} orders · {summary.unitsSold} items sold
        </small>
      </div>
      <div>
        <strong>
          {formatMarketplaceMoney(summary.sellerProceedsMinor, currency)}
        </strong>
        <span>Seller proceeds</span>
        <small>
          {formatMarketplaceMoney(summary.sellerFeesMinor, currency)} fees
        </small>
      </div>
      <div>
        <strong>
          {formatMarketplaceMoney(summary.buyerSpendMinor, currency)}
        </strong>
        <span>Total purchases</span>
        <small>{summary.buyerOrders} buyer orders</small>
      </div>
    </div>
  );
}

const formatAddress = (address: AccountAddressEvidence) =>
  [
    [address.firstName, address.lastName].filter(Boolean).join(" "),
    [address.address1, address.address2].filter(Boolean).join(", "),
    [address.city, address.province, address.postalCode]
      .filter(Boolean)
      .join(", "),
    address.countryCode,
  ].filter(Boolean);

const proximityLabel = (value: string) =>
  value === "SAME_ADDRESS"
    ? "Same normalized address"
    : value === "SAME_POSTAL_CODE"
      ? "Same postal code"
      : value === "SAME_CITY"
        ? "Same city and region"
        : value === "SAME_REGION"
          ? "Same region"
          : "No geographic match established";

export default async function UserDetailPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams?: { compare?: string };
}) {
  const actor = await requireConsoleAccess(`/users/${params.id}`);
  const visibleSites =
    actor.role === "ADMIN"
      ? [...MODERATION_SITES]
      : MODERATION_SITES.filter((site) =>
          actor.grants.some((grant) => grant.site === site),
        );
  const canViewMtgData = visibleSites.includes("MTGCUBEREC");
  const user = await db.user.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      slug: true,
      role: true,
      createdAt: true,
      updatedAt: true,
      bannedAt: true,
      hiddenAt: true,
      commentsHiddenAt: true,
      abuseFlaggedAt: true,
      abuseNotes: true,
      tcgMarketplaceAccount: {
        select: { verificationBadges: true },
      },
      siteBans: {
        where: { site: { in: visibleSites } },
        orderBy: { site: "asc" },
        select: {
          site: true,
          reason: true,
          bannedAt: true,
          expiresAt: true,
          revokedAt: true,
        },
      },
      featureBans: {
        orderBy: { feature: "asc" },
        select: {
          feature: true,
          reason: true,
          bannedAt: true,
          expiresAt: true,
          revokedAt: true,
        },
      },
      moderationGrants: {
        where: { revokedAt: null, site: { in: visibleSites } },
        orderBy: { site: "asc" },
        select: { site: true, level: true, revokedAt: true },
      },
      _count: {
        select: {
          cubes: true,
          comments: true,
          bugReports: true,
          draftSessions: true,
          sessions: true,
        },
      },
      cubes: {
        take: 10,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          slug: true,
          visibility: true,
          moderationHidden: true,
        },
      },
    },
  });
  if (!user) notFound();
  const actorPolicy = moderationActor(actor);
  const storedBadges = Array.isArray(
    user.tcgMarketplaceAccount?.verificationBadges,
  )
    ? user.tcgMarketplaceAccount.verificationBadges.flatMap((badge) => {
        if (!badge || typeof badge !== "object" || Array.isArray(badge))
          return [];
        const key = "key" in badge ? badge.key : null;
        return typeof key === "string" ? [key] : [];
      })
    : [];
  const badgeValue = ["VERIFIED_JUDGE", "APPROVED_CREATOR"]
    .filter((badge) => storedBadges.includes(badge))
    .join(",");
  const targetPolicy: ModerationActor = {
    userId: user.id,
    platformRole: user.role,
    grants: user.moderationGrants,
  };
  const canReviewRisk = canActOnUser(
    actorPolicy,
    targetPolicy,
    "TCGREC",
    "BAN_USERS",
  );
  const riskReview = canReviewRisk
    ? await getAccountRiskReview(user.id, actor)
    : null;
  const canViewCommerce =
    visibleSites.includes("TCGREC") &&
    canUseCapability(actorPolicy, "TCGREC", "VIEW_MARKETPLACE");
  const commerce = canViewCommerce
    ? await getUserCommerceSummary(user.id, actor)
    : null;
  const comparisonCandidate = riskReview?.candidates.find(
    (candidate) => candidate.userId === searchParams?.compare,
  );
  const comparison = comparisonCandidate
    ? await db.user.findUnique({
        where: { id: comparisonCandidate.userId },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          slug: true,
          role: true,
          createdAt: true,
          bannedAt: true,
          siteBans: {
            where: { site: "TCGREC" },
            select: { revokedAt: true, expiresAt: true },
          },
          featureBans: {
            select: {
              feature: true,
              reason: true,
              bannedAt: true,
              expiresAt: true,
              revokedAt: true,
            },
          },
        },
      })
    : null;
  const comparisonRisk = comparison
    ? await getAccountRiskReview(comparison.id, actor)
    : null;
  const comparisonCommerce =
    comparison && canViewCommerce
      ? await getUserCommerceSummary(comparison.id, actor)
      : null;
  const comparisonEvidence =
    comparison && canViewCommerce
      ? await getAccountComparisonEvidence(user.id, comparison.id, actor)
      : null;
  return (
    <>
      <PageHeader
        eyebrow="User record"
        title={user.name ?? user.email ?? "Unnamed account"}
        description={`Account ${user.id}`}
      />
      <div className="detail-grid">
        <section className="panel">
          <div className="panel__header">
            <h2>Account</h2>
            <StatusPill value={user.role} />
          </div>
          <dl className="definition-list">
            <div>
              <dt>Email</dt>
              <dd>{user.email ?? "—"}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>{user.phone ?? "—"}</dd>
            </div>
            <div>
              <dt>Profile slug</dt>
              <dd>{user.slug ?? "—"}</dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>{formatDate(user.createdAt)}</dd>
            </div>
            <div>
              <dt>Updated</dt>
              <dd>{formatDate(user.updatedAt)}</dd>
            </div>
          </dl>
        </section>
        {canViewMtgData && (
          <section className="panel">
            <h2>MTGCubeRec activity</h2>
            <div className="mini-metrics">
              <div>
                <strong>{user._count.cubes}</strong>
                <span>Cubes</span>
              </div>
              <div>
                <strong>{user._count.comments}</strong>
                <span>Comments</span>
              </div>
              <div>
                <strong>{user._count.draftSessions}</strong>
                <span>Drafts</span>
              </div>
              <div>
                <strong>{user._count.sessions}</strong>
                <span>Sessions</span>
              </div>
            </div>
          </section>
        )}
      </div>
      {commerce && (
        <section className="panel">
          <div className="panel__header">
            <div>
              <p className="eyebrow">TCGRec commerce</p>
              <h2>Marketplace activity</h2>
            </div>
            {commerce.seller && <StatusPill value={commerce.seller.status} />}
          </div>
          <p className="panel__description">
            Inventory, current listing value, completed sandbox sales, proceeds,
            and purchase totals for this account.
          </p>
          <CommerceMetrics summary={commerce} />
        </section>
      )}
      {comparison && comparisonCandidate && comparisonRisk && (
        <section className="panel account-comparison" id="account-comparison">
          <div className="panel__header">
            <div>
              <p className="eyebrow">Related-account review</p>
              <h2>Side-by-side account comparison</h2>
            </div>
            <Link
              className="button button--small button--secondary"
              href={`/users/${user.id}#related-accounts`}
            >
              Close comparison
            </Link>
          </div>
          <p className="panel__description">
            Compare identity, restrictions, sign-in infrastructure, inventory,
            and sales without leaving the original account record. Similarity is
            a review lead, not proof of shared ownership.
          </p>
          <div className="comparison-grid">
            <article>
              <header>
                <div>
                  <small>Original account</small>
                  <h3>{user.name ?? user.slug ?? "Unnamed account"}</h3>
                  <span>{user.email ?? user.phone ?? user.id}</span>
                </div>
                <StatusPill value={user.bannedAt ? "BANNED" : user.role} />
              </header>
              <dl className="definition-list definition-list--compact">
                <div>
                  <dt>Created</dt>
                  <dd>{formatDate(user.createdAt)}</dd>
                </div>
                <div>
                  <dt>Profile</dt>
                  <dd>{user.slug ?? "—"}</dd>
                </div>
                <div>
                  <dt>TCGRec access</dt>
                  <dd>
                    {user.siteBans.some((ban) => isSiteBanActive(ban))
                      ? "Fully banned"
                      : "Active"}
                  </dd>
                </div>
                <div>
                  <dt>Feature bans</dt>
                  <dd>
                    {user.featureBans
                      .filter((ban) => isFeatureBanActive(ban))
                      .map((ban) => TCGREC_FEATURE_LABELS[ban.feature])
                      .join(", ") || "None"}
                  </dd>
                </div>
              </dl>
              <h4>Sign-in IP and device history</h4>
              <SignalHistory signals={riskReview?.signals ?? []} />
              {commerce && <CommerceMetrics summary={commerce} />}
            </article>
            <article>
              <header>
                <div>
                  <small>Potentially related account</small>
                  <h3>
                    {comparison.name ?? comparison.slug ?? "Unnamed account"}
                  </h3>
                  <span>
                    {comparison.email ?? comparison.phone ?? comparison.id}
                  </span>
                </div>
                <div className="pill-row">
                  {comparison.bannedAt && <StatusPill value="BANNED" />}
                  <StatusPill
                    value={`${comparisonCandidate.level} · ${comparisonCandidate.score}`}
                  />
                </div>
              </header>
              <dl className="definition-list definition-list--compact">
                <div>
                  <dt>Created</dt>
                  <dd>{formatDate(comparison.createdAt)}</dd>
                </div>
                <div>
                  <dt>Profile</dt>
                  <dd>{comparison.slug ?? "—"}</dd>
                </div>
                <div>
                  <dt>TCGRec access</dt>
                  <dd>
                    {comparison.siteBans.some((ban) => isSiteBanActive(ban))
                      ? "Fully banned"
                      : "Active"}
                  </dd>
                </div>
                <div>
                  <dt>Feature bans</dt>
                  <dd>
                    {comparison.featureBans
                      .filter((ban) => isFeatureBanActive(ban))
                      .map((ban) => TCGREC_FEATURE_LABELS[ban.feature])
                      .join(", ") || "None"}
                  </dd>
                </div>
              </dl>
              <div className="comparison-reasons">
                {comparisonCandidate.reasons.map((reason) => (
                  <span key={reason.code}>{reason.label}</span>
                ))}
              </div>
              <h4>Sign-in IP and device history</h4>
              <SignalHistory signals={comparisonRisk.signals} />
              {comparisonCommerce && (
                <CommerceMetrics summary={comparisonCommerce} />
              )}
            </article>
          </div>
          {comparisonEvidence && (
            <div className="comparison-evidence">
              <section>
                <div className="comparison-evidence__header">
                  <div>
                    <p className="eyebrow">Purchasable inventory overlap</p>
                    <h3>Items both accounts currently offer</h3>
                  </div>
                  <StatusPill
                    value={
                      Math.round(
                        comparisonEvidence.inventory.similarity * 100,
                      ) + "% SIMILAR"
                    }
                  />
                </div>
                <p>
                  Exact printing, finish, language, and condition are compared
                  only when an active listing has at least one unreserved unit.
                  The original account has{" "}
                  {comparisonEvidence.inventory.leftAvailableItems} available
                  items; the related account has{" "}
                  {comparisonEvidence.inventory.rightAvailableItems}.
                </p>
                {comparisonEvidence.inventory.sharedItems.length ? (
                  <div className="table-shell comparison-items-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Shared purchasable item</th>
                          <th>Original</th>
                          <th>Related</th>
                        </tr>
                      </thead>
                      <tbody>
                        {comparisonEvidence.inventory.sharedItems.map(
                          (item) => (
                            <tr key={item.identity}>
                              <td>
                                <strong>{item.cardName}</strong>
                                <small>
                                  {item.setName} ({item.setCode.toUpperCase()}){" "}
                                  #{item.collectorNumber} ·{" "}
                                  {item.condition.replaceAll("_", " ")} ·{" "}
                                  {item.finish.replaceAll("_", " ")}
                                </small>
                              </td>
                              <td>
                                <strong>{item.left.available} available</strong>
                                <small>
                                  {formatMarketplaceMoney(
                                    item.left.unitPriceMinor,
                                    item.left.currency,
                                  )}{" "}
                                  each
                                </small>
                              </td>
                              <td>
                                <strong>
                                  {item.right.available} available
                                </strong>
                                <small>
                                  {formatMarketplaceMoney(
                                    item.right.unitPriceMinor,
                                    item.right.currency,
                                  )}{" "}
                                  each
                                </small>
                              </td>
                            </tr>
                          ),
                        )}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="empty-state empty-state--compact">
                    No exact purchasable items overlap between these accounts.
                  </div>
                )}
              </section>
              <section>
                <div className="comparison-evidence__header">
                  <div>
                    <p className="eyebrow">Address linkage</p>
                    <h3>Saved and historical address comparison</h3>
                  </div>
                  <StatusPill
                    value={
                      comparisonEvidence.addresses.comparisons.length +
                      " MATCHES REVIEWED"
                    }
                  />
                </div>
                <p>
                  Saved account addresses and buyer order addresses stay
                  connected to their account. Formatting differences are
                  normalized before comparing street similarity and geographic
                  proximity.
                </p>
                <div className="address-columns">
                  {[
                    {
                      title: "Original account addresses",
                      addresses: comparisonEvidence.addresses.left,
                    },
                    {
                      title: "Related account addresses",
                      addresses: comparisonEvidence.addresses.right,
                    },
                  ].map((column) => (
                    <article key={column.title}>
                      <h4>{column.title}</h4>
                      {column.addresses.length ? (
                        column.addresses.map((address, index) => (
                          <address key={address.label + ":" + index}>
                            <strong>{address.label}</strong>
                            {formatAddress(address).map((line) => (
                              <span key={line}>{line}</span>
                            ))}
                            <small>{address.source}</small>
                          </address>
                        ))
                      ) : (
                        <div className="empty-state empty-state--compact">
                          No address is connected to this account yet.
                        </div>
                      )}
                    </article>
                  ))}
                </div>
                {comparisonEvidence.addresses.comparisons.length > 0 && (
                  <div className="address-match-list">
                    {comparisonEvidence.addresses.comparisons.map(
                      ({ left, right, result }, index) => (
                        <article
                          key={left.label + ":" + right.label + ":" + index}
                          className={
                            result.proximity === "SAME_ADDRESS"
                              ? "address-match address-match--strong"
                              : "address-match"
                          }
                        >
                          <div>
                            <strong>
                              {Math.round(result.similarity * 100)}% normalized
                              address similarity
                            </strong>
                            <span>
                              {left.label} ↔ {right.label}
                            </span>
                          </div>
                          <div>
                            <strong>{proximityLabel(result.proximity)}</strong>
                            <span>
                              {result.distanceKm === null
                                ? "Exact distance unavailable without geocoded coordinates"
                                : result.distanceKm.toFixed(1) + " km apart"}
                            </span>
                          </div>
                        </article>
                      ),
                    )}
                  </div>
                )}
              </section>
            </div>
          )}
        </section>
      )}
      {riskReview && (
        <section className="panel risk-review" id="related-accounts">
          <div className="panel__header">
            <div>
              <p className="eyebrow">Identity risk</p>
              <h2>Potentially related accounts</h2>
            </div>
            <StatusPill value={`${riskReview.candidates.length} CANDIDATES`} />
          </div>
          <p className="panel__description">
            These are explainable review leads, not proof that accounts share an
            owner. Shared networks, households, names, and inventory can have
            legitimate causes. Verify the underlying account and case history
            before taking action.
          </p>
          <div className="risk-signal-history">
            <h3>Sign-in IP and device history</h3>
            <p>
              Exact IP and network values are encrypted at rest, retained only
              for the configured risk window, and visible here only to
              authorized moderators.
            </p>
            <SignalHistory signals={riskReview.signals} />
          </div>
          <div className="mini-metrics">
            <div>
              <strong>{riskReview.signals.length}</strong>
              <span>Active pseudonymous signals</span>
            </div>
            <div>
              <strong>{riskReview.evidence.buyerOrdersReviewed}</strong>
              <span>Buyer addresses reviewed</span>
            </div>
            <div>
              <strong>
                {riskReview.evidence.sellerInventoryItemsReviewed}
              </strong>
              <span>Sell-list items reviewed</span>
            </div>
          </div>
          {!riskReview.evidence.commerceAvailable && (
            <p className="form-note">
              Marketplace address and sell-list comparison is temporarily
              unavailable; security-signal and name results are still shown.
            </p>
          )}
          {!riskReview.securitySignalsAvailable && (
            <p className="form-note">
              Security-signal history is temporarily unavailable; name and
              marketplace results are still shown.
            </p>
          )}
          {riskReview.signals.length > 0 && (
            <div className="risk-signal-summary">
              {Object.entries(
                riskReview.signals.reduce<Record<string, number>>(
                  (counts, signal) => {
                    counts[signal.kind] = (counts[signal.kind] ?? 0) + 1;
                    return counts;
                  },
                  {},
                ),
              ).map(([kind, count]) => (
                <span key={kind}>
                  {kind.replace(/_/g, " ")}: {count}
                </span>
              ))}
            </div>
          )}
          {riskReview.candidates.length ? (
            <div className="risk-candidate-list">
              {riskReview.candidates.map((candidate) => (
                <article key={candidate.userId}>
                  <header>
                    <div>
                      <strong>
                        {candidate.name ?? candidate.slug ?? "Unnamed account"}
                      </strong>
                      <small>
                        {candidate.email ?? candidate.phone ?? candidate.userId}
                      </small>
                    </div>
                    <div className="pill-row">
                      {candidate.banned && <StatusPill value="BANNED" />}
                      <StatusPill
                        value={`${candidate.level} · ${candidate.score}`}
                      />
                    </div>
                  </header>
                  <ul>
                    {candidate.reasons.map((reason) => (
                      <li key={reason.code}>{reason.label}</li>
                    ))}
                  </ul>
                  <Link
                    className="button button--small button--secondary"
                    href={`/users/${user.id}?compare=${encodeURIComponent(candidate.userId)}#account-comparison`}
                  >
                    Review side by side
                  </Link>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              No related accounts met the review thresholds.
            </div>
          )}
        </section>
      )}
      <section className="panel">
        <div className="panel__header">
          <div>
            <p className="eyebrow">Site access</p>
            <h2>Site access and bans</h2>
          </div>
        </div>
        <div className="control-grid">
          {visibleSites.map((site) => {
            const storedBan = user.siteBans.find((ban) => ban.site === site);
            const activeBan = isSiteBanActive(storedBan) ? storedBan : null;
            const canBan = canActOnUser(
              actorPolicy,
              targetPolicy,
              site,
              "BAN_USERS",
            );
            return (
              <article
                className={`control-card${activeBan ? " control-card--danger" : ""}`}
                key={site}
              >
                <div className="panel__header">
                  <h3>{SITE_LABELS[site]}</h3>
                  <StatusPill value={activeBan ? "BANNED" : "ACTIVE"} />
                </div>
                {activeBan ? (
                  <p>
                    Banned {formatDate(activeBan.bannedAt)}.{" "}
                    {activeBan.expiresAt
                      ? `Expires ${formatDate(activeBan.expiresAt)}.`
                      : "No expiration."}
                    <br />
                    Reason: {activeBan.reason}
                  </p>
                ) : (
                  <p>
                    This account may sign in to and use {SITE_LABELS[site]}.
                  </p>
                )}
                {canBan && (
                  <form action={updateSiteBanAction} className="stack-form">
                    <input type="hidden" name="userId" value={user.id} />
                    <input type="hidden" name="site" value={site} />
                    <input
                      type="hidden"
                      name="action"
                      value={activeBan ? "UNBAN" : "BAN"}
                    />
                    {activeBan ? (
                      <input
                        type="hidden"
                        name="reason"
                        value="Access restored by moderator"
                      />
                    ) : (
                      <>
                        <label>
                          Reason
                          <textarea
                            name="reason"
                            required
                            minLength={3}
                            maxLength={1000}
                            placeholder="Required moderation reason"
                          />
                        </label>
                        <label>
                          Expires (optional)
                          <input type="datetime-local" name="expiresAt" />
                        </label>
                        {site === "TCGREC" && (
                          <label className="review-acknowledgement">
                            <input
                              type="checkbox"
                              name="riskReviewAcknowledged"
                              value="yes"
                              required
                            />{" "}
                            I reviewed the related-account evidence above and
                            will not treat a match as proof by itself.
                          </label>
                        )}
                      </>
                    )}
                    <ConfirmButton
                      className={`button button--small${activeBan ? "" : " button--danger"}`}
                      message={`${activeBan ? "Restore" : "Ban"} access to ${SITE_LABELS[site]}?`}
                    >
                      {activeBan
                        ? `Restore ${SITE_LABELS[site]} access`
                        : `Ban from ${SITE_LABELS[site]}`}
                    </ConfirmButton>
                  </form>
                )}
                {!canBan && (
                  <small>
                    Your role cannot change this user’s access for this site.
                  </small>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {visibleSites.includes("TCGREC") && (
        <section className="panel">
          <div className="panel__header">
            <div>
              <p className="eyebrow">Capability restrictions</p>
              <h2>TCGRec feature access</h2>
            </div>
          </div>
          <p className="panel__description">
            Restrict only buying, selling, or article publishing while leaving
            the rest of the account available. Use the TCGRec site ban above to
            ban everything.
          </p>
          <div className="control-grid">
            {TCGREC_FEATURES.map((feature) => {
              const storedBan = user.featureBans.find(
                (ban) => ban.feature === feature,
              );
              const activeBan = isFeatureBanActive(storedBan)
                ? storedBan
                : null;
              const canBan = canActOnUser(
                actorPolicy,
                targetPolicy,
                "TCGREC",
                "BAN_USERS",
              );
              const description = {
                BUY_MARKETPLACE:
                  "Blocks cart changes and checkout while preserving order history and support access.",
                SELL_MARKETPLACE:
                  "Blocks seller onboarding, inventory, listings, uploads, scanning, and fulfillment.",
                PUBLISH_ARTICLES:
                  "Blocks current and future article submission or publishing actions.",
              }[feature];
              return (
                <article
                  className={`control-card${activeBan ? " control-card--danger" : ""}`}
                  key={feature}
                >
                  <div className="panel__header">
                    <h3>{TCGREC_FEATURE_LABELS[feature]}</h3>
                    <StatusPill value={activeBan ? "RESTRICTED" : "ACTIVE"} />
                  </div>
                  <p>{description}</p>
                  {activeBan && (
                    <p className="restriction-detail">
                      Restricted {formatDate(activeBan.bannedAt)}.{" "}
                      {activeBan.expiresAt
                        ? `Expires ${formatDate(activeBan.expiresAt)}.`
                        : "No expiration."}
                      <br />
                      Reason: {activeBan.reason}
                    </p>
                  )}
                  {canBan ? (
                    <form
                      action={updateFeatureBanAction}
                      className="stack-form"
                    >
                      <input type="hidden" name="userId" value={user.id} />
                      <input type="hidden" name="feature" value={feature} />
                      <input
                        type="hidden"
                        name="action"
                        value={activeBan ? "UNBAN" : "BAN"}
                      />
                      {activeBan ? (
                        <input
                          type="hidden"
                          name="reason"
                          value="Feature access restored by moderator"
                        />
                      ) : (
                        <>
                          <label>
                            Reason
                            <textarea
                              name="reason"
                              required
                              minLength={3}
                              maxLength={1000}
                              placeholder="Required moderation reason"
                            />
                          </label>
                          <label>
                            Expires (optional)
                            <input type="datetime-local" name="expiresAt" />
                          </label>
                          <label className="review-acknowledgement">
                            <input
                              type="checkbox"
                              name="riskReviewAcknowledged"
                              value="yes"
                              required
                            />{" "}
                            I reviewed the related-account evidence and will not
                            treat a match as proof by itself.
                          </label>
                        </>
                      )}
                      <ConfirmButton
                        className={`button button--small${activeBan ? "" : " button--danger"}`}
                        message={`${activeBan ? "Restore" : "Restrict"} ${TCGREC_FEATURE_LABELS[feature].toLowerCase()} access?`}
                      >
                        {activeBan
                          ? `Restore ${TCGREC_FEATURE_LABELS[feature].toLowerCase()}`
                          : `Ban from ${TCGREC_FEATURE_LABELS[feature].toLowerCase()}`}
                      </ConfirmButton>
                    </form>
                  ) : (
                    <small>Your role cannot change this feature.</small>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      <section className="panel">
        <div className="panel__header">
          <div>
            <p className="eyebrow">Moderation grants</p>
            <h2>Delegated moderation</h2>
          </div>
        </div>
        <p className="panel__description">
          Grants are site-specific. Site administrators can delegate only lower
          levels; platform administrators can assign every level.
        </p>
        <div className="control-grid">
          {visibleSites.map((site) => {
            const current = user.moderationGrants.find(
              (grant) => grant.site === site,
            );
            const assignable = MODERATION_LEVELS.filter((level) =>
              canAssignModerationLevel(actorPolicy, targetPolicy, site, level),
            );
            const canRevoke =
              Boolean(current) &&
              canRevokeModerationGrant(actorPolicy, targetPolicy, site);
            return (
              <article className="control-card" key={site}>
                <div className="panel__header">
                  <h3>{SITE_LABELS[site]}</h3>
                  {current ? (
                    <StatusPill value={LEVEL_LABELS[current.level]} />
                  ) : (
                    <StatusPill value="NO ACCESS" />
                  )}
                </div>
                {assignable.length > 0 && (
                  <form
                    action={updateModerationGrantAction}
                    className="stack-form"
                  >
                    <input type="hidden" name="userId" value={user.id} />
                    <input type="hidden" name="site" value={site} />
                    <input type="hidden" name="action" value="SET" />
                    <label>
                      Moderation level
                      <select
                        name="level"
                        defaultValue={current?.level ?? assignable[0]}
                      >
                        {assignable.map((level) => (
                          <option key={level} value={level}>
                            {LEVEL_LABELS[level]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <ConfirmButton
                      className="button button--small"
                      message={`Change ${SITE_LABELS[site]} moderation access?`}
                    >
                      Save grant
                    </ConfirmButton>
                  </form>
                )}
                {canRevoke && (
                  <form action={updateModerationGrantAction}>
                    <input type="hidden" name="userId" value={user.id} />
                    <input type="hidden" name="site" value={site} />
                    <input type="hidden" name="action" value="REVOKE" />
                    <ConfirmButton
                      className="button button--small button--secondary"
                      message={`Revoke ${SITE_LABELS[site]} moderation access?`}
                    >
                      Revoke grant
                    </ConfirmButton>
                  </form>
                )}
                {!assignable.length && !canRevoke && (
                  <small>Your role cannot change this site grant.</small>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {actor.role === "ADMIN" && user.role !== "ADMIN" && (
        <section className="panel">
          <div className="panel__header">
            <div>
              <p className="eyebrow">Platform administrator controls</p>
              <h2>Global access and visibility</h2>
            </div>
          </div>
          <div className="control-grid">
            <form action={updateUserAction} className="control-card">
              <input type="hidden" name="userId" value={user.id} />
              <input type="hidden" name="operation" value="set-badges" />
              <label>
                Optional verification badges
                <select name="value" defaultValue={badgeValue}>
                  <option value="">No professional badges</option>
                  <option value="VERIFIED_JUDGE">Verified judge</option>
                  <option value="APPROVED_CREATOR">Approved creator</option>
                  <option value="VERIFIED_JUDGE,APPROVED_CREATOR">
                    Verified judge and approved creator
                  </option>
                </select>
              </label>
              <p>
                Seller and established-buyer badges are derived automatically.
              </p>
              <ConfirmButton
                className="button button--small"
                message="Replace this user’s optional verification badges?"
              >
                Save verification badges
              </ConfirmButton>
            </form>
            <form action={updateUserAction} className="control-card">
              <input type="hidden" name="userId" value={user.id} />
              <input type="hidden" name="operation" value="set-role" />
              <label>
                Platform role
                <select name="value" defaultValue={user.role}>
                  <option value="USER">User</option>
                  <option value="MODERATOR">
                    Moderator (requires an active site grant)
                  </option>
                  <option value="ADMIN">Administrator</option>
                </select>
              </label>
              <ConfirmButton
                className="button button--small"
                message="Change this user’s platform role? Non-moderator roles revoke delegated site grants."
              >
                Save platform role
              </ConfirmButton>
            </form>
            <form action={updateUserAction} className="control-card">
              <input type="hidden" name="userId" value={user.id} />
              <input
                type="hidden"
                name="operation"
                value={user.hiddenAt ? "unhide" : "hide"}
              />
              <h3>{user.hiddenAt ? "Restore profile" : "Hide profile"}</h3>
              <p>
                {user.hiddenAt
                  ? "Make this profile visible in public listings again."
                  : "Remove this profile from public discovery without disabling sign-in."}
              </p>
              <ConfirmButton
                className="button button--small button--secondary"
                message={`${user.hiddenAt ? "Restore" : "Hide"} this profile?`}
              >
                {user.hiddenAt ? "Restore profile" : "Hide profile"}
              </ConfirmButton>
            </form>
            <form
              action={updateUserAction}
              className="control-card control-card--danger"
            >
              <input type="hidden" name="userId" value={user.id} />
              <input
                type="hidden"
                name="operation"
                value={user.bannedAt ? "unban" : "ban"}
              />
              <h3>
                {user.bannedAt ? "Remove global ban" : "Global account ban"}
              </h3>
              <p>
                {user.bannedAt
                  ? "Restore access to every site."
                  : "Disable this account across every site. Prefer a site-specific ban when possible."}
              </p>
              {!user.bannedAt && (
                <label className="review-acknowledgement">
                  <input
                    type="checkbox"
                    name="riskReviewAcknowledged"
                    value="yes"
                    required
                  />{" "}
                  I reviewed the related-account evidence and will not treat a
                  match as proof by itself.
                </label>
              )}
              <ConfirmButton
                message={`${user.bannedAt ? "Remove" : "Apply"} global account ban?`}
              >
                {user.bannedAt ? "Remove global ban" : "Ban from every site"}
              </ConfirmButton>
            </form>
          </div>
        </section>
      )}
      {canViewMtgData && (
        <section className="panel">
          <h2>Recent cubes</h2>
          {user.cubes.length ? (
            <div className="list-stack">
              {user.cubes.map((cube) => (
                <div className="list-item" key={cube.id}>
                  <div>
                    <strong>{cube.name}</strong>
                    <small>
                      {cube.visibility} · {cube.slug ?? cube.id}
                    </small>
                  </div>
                  {cube.moderationHidden && <StatusPill value="HIDDEN" />}
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">This account has no cubes.</div>
          )}
        </section>
      )}
    </>
  );
}
