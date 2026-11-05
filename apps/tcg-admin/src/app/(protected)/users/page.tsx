import Link from "next/link";
import { Search } from "lucide-react";
import {
  accountRiskIpNetwork,
  hashRiskSignal,
  resolveRiskHashSecret,
} from "@repo/account-risk";
import {
  isSiteBanActive,
  MODERATION_SITES,
  SITE_LABELS,
} from "@repo/moderation-policy";
import { updateUserAction } from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { StatusPill } from "@/components/status-pill";
import { parsePageNumber, parseUserSearchField } from "@/lib/admin-inputs.mjs";
import { requireConsoleAccess } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, initials } from "@/lib/format";

export const metadata = { title: "Users" };
const PAGE_SIZE = 25;

const BASE_SEARCH_OPTIONS = [
  ["all", "All searchable fields"],
  ["id", "Account ID"],
  ["name", "Name"],
  ["email", "Email"],
  ["phone", "Phone"],
  ["slug", "Profile slug"],
] as const;
const ACCESS_SEARCH_OPTIONS = [
  ["ip", "Sign-in IP address"],
  ["network", "Sign-in IP network"],
  ["device", "Device / fingerprint"],
] as const;

export default async function UsersPage({
  searchParams,
}: {
  searchParams: { q?: string; by?: string; page?: string };
}) {
  const actor = await requireConsoleAccess("/users");
  const visibleSites =
    actor.role === "ADMIN"
      ? [...MODERATION_SITES]
      : MODERATION_SITES.filter((site) =>
          actor.grants.some((grant) => grant.site === site),
        );
  const canViewMtgData = visibleSites.includes("MTGCUBEREC");
  const query = searchParams.q?.trim().slice(0, 120) ?? "";
  const requestedSearchField = parseUserSearchField(searchParams.by);
  const searchField =
    actor.role === "ADMIN" ||
    !["ip", "network", "device"].includes(requestedSearchField)
      ? requestedSearchField
      : "all";
  const page = parsePageNumber(searchParams.page);
  const riskSecret =
    actor.role === "ADMIN"
      ? resolveRiskHashSecret(
          process.env.ACCOUNT_RISK_HASH_SECRET,
          process.env.NODE_ENV,
        )
      : null;
  const ipHash =
    riskSecret && query
      ? hashRiskSignal("IP_ADDRESS", query, riskSecret)
      : null;
  const ipNetwork = accountRiskIpNetwork(query);
  const networkHash =
    riskSecret && ipNetwork
      ? hashRiskSignal("IP_NETWORK", ipNetwork, riskSecret)
      : null;
  const deviceCookieHash =
    riskSecret && query
      ? hashRiskSignal("DEVICE_COOKIE", query, riskSecret)
      : null;
  const fingerprintHash =
    riskSecret && query
      ? hashRiskSignal("BROWSER_FINGERPRINT", query, riskSecret)
      : null;
  const noRiskMatch = { id: { equals: "__no_configured_account_risk_hash__" } };
  const fieldPredicates = {
    id: { id: { contains: query } },
    name: { name: { contains: query, mode: "insensitive" as const } },
    email: { email: { contains: query, mode: "insensitive" as const } },
    phone: { phone: { contains: query } },
    slug: { slug: { contains: query, mode: "insensitive" as const } },
    ip: ipHash
      ? {
          riskSignals: {
            some: {
              site: "TCGREC" as const,
              kind: "IP_ADDRESS" as const,
              valueHash: ipHash,
              expiresAt: { gt: new Date() },
            },
          },
        }
      : noRiskMatch,
    network: networkHash
      ? {
          riskSignals: {
            some: {
              site: "TCGREC" as const,
              kind: "IP_NETWORK" as const,
              valueHash: networkHash,
              expiresAt: { gt: new Date() },
            },
          },
        }
      : noRiskMatch,
    device:
      deviceCookieHash && fingerprintHash
        ? {
            riskSignals: {
              some: {
                site: "TCGREC" as const,
                expiresAt: { gt: new Date() },
                OR: [
                  {
                    kind: "DEVICE_COOKIE" as const,
                    valueHash: deviceCookieHash,
                  },
                  {
                    kind: "BROWSER_FINGERPRINT" as const,
                    valueHash: fingerprintHash,
                  },
                ],
              },
            },
          }
        : noRiskMatch,
  };
  const allPredicates = [
    fieldPredicates.id,
    fieldPredicates.name,
    fieldPredicates.email,
    fieldPredicates.phone,
    fieldPredicates.slug,
    ...(actor.role === "ADMIN" && riskSecret
      ? [fieldPredicates.ip, fieldPredicates.network, fieldPredicates.device]
      : []),
  ];
  const where = query
    ? searchField === "all"
      ? { OR: allPredicates }
      : fieldPredicates[searchField as keyof typeof fieldPredicates]
    : {};
  const [users, total] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        slug: true,
        role: true,
        createdAt: true,
        bannedAt: true,
        hiddenAt: true,
        siteBans: {
          where: { revokedAt: null, site: { in: visibleSites } },
          select: { site: true, revokedAt: true, expiresAt: true },
        },
        _count: { select: { cubes: true } },
      },
    }),
    db.user.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeader
        eyebrow="Identity and access"
        title="Users"
        description="Search accounts, review site access, and apply only the moderation controls granted to your role."
      />
      <section className="panel">
        <form className="search-bar" action="/users">
          <Search />
          <label className="sr-only" htmlFor="user-search-field">
            Search field
          </label>
          <select id="user-search-field" name="by" defaultValue={searchField}>
            {BASE_SEARCH_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
            {actor.role === "ADMIN" &&
              ACCESS_SEARCH_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
          </select>
          <label className="sr-only" htmlFor="user-search-query">
            Search users
          </label>
          <input
            id="user-search-query"
            name="q"
            defaultValue={query}
            placeholder="Enter a name, identifier, IP, or device"
          />
          <button className="button">Search</button>
        </form>
        {actor.role === "ADMIN" &&
          ["ip", "network", "device"].includes(searchField) &&
          !riskSecret && (
            <p className="panel__description">
              Security-signal search is unavailable until
              ACCOUNT_RISK_HASH_SECRET is configured for this service.
            </p>
          )}
        <div className="panel__meta">
          {total.toLocaleString()} matching account{total === 1 ? "" : "s"}
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Status</th>
                {canViewMtgData && <th>Cubes</th>}
                <th>Joined</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <Link className="user-cell" href={`/users/${user.id}`}>
                      <span className="avatar">
                        {initials(user.name, user.email)}
                      </span>
                      <span>
                        <strong>
                          {user.name ?? user.slug ?? "Unnamed user"}
                        </strong>
                        <small>{user.email ?? user.phone ?? user.id}</small>
                      </span>
                    </Link>
                  </td>
                  <td>
                    <StatusPill value={user.role} />
                  </td>
                  <td>
                    <div className="pill-row">
                      {user.bannedAt && <StatusPill value="GLOBAL BAN" />}
                      {user.siteBans
                        .filter((ban) => isSiteBanActive(ban))
                        .map((ban) => (
                          <StatusPill
                            key={ban.site}
                            value={`${SITE_LABELS[ban.site]} BAN`}
                          />
                        ))}
                      {user.hiddenAt && <StatusPill value="HIDDEN" />}
                      {!user.bannedAt &&
                        !user.hiddenAt &&
                        !user.siteBans.some((ban) => isSiteBanActive(ban)) && (
                          <StatusPill value="ACTIVE" />
                        )}
                    </div>
                  </td>
                  {canViewMtgData && <td>{user._count.cubes}</td>}
                  <td>{formatDate(user.createdAt)}</td>
                  <td>
                    <div className="action-row">
                      <Link
                        className="button button--small button--secondary"
                        href={`/users/${user.id}`}
                      >
                        {user.bannedAt ? "Review" : "Review & moderate"}
                      </Link>
                      {actor.role === "ADMIN" &&
                        user.role !== "ADMIN" &&
                        user.bannedAt && (
                          <form action={updateUserAction}>
                            <input
                              type="hidden"
                              name="userId"
                              value={user.id}
                            />
                            <input
                              type="hidden"
                              name="operation"
                              value="unban"
                            />
                            <button className="button button--small">
                              Remove global ban
                            </button>
                          </form>
                        )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!users.length && (
          <div className="empty-state">No users match this search.</div>
        )}
        <Pagination
          page={page}
          pages={pages}
          path="/users"
          params={{ q: query, by: searchField }}
        />
      </section>
    </>
  );
}
