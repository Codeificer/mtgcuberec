export function parseAdminEmailAllowlist(value) {
  if (!value) return [];
  return [...new Set(value.split(",").map((email) => email.trim().toLowerCase()).filter(Boolean))];
}

export function hasAdminAccess(user, allowlist) {
  if (!user || user.role !== "ADMIN") return false;
  if (!allowlist.length) return true;
  const email = typeof user.email === "string" ? user.email.trim().toLowerCase() : "";
  return Boolean(email) && allowlist.includes(email);
}

export function hasConsoleCandidateAccess(user, allowlist) {
  if (!user) return false;
  if (user.role === "ADMIN") return hasAdminAccess(user, allowlist);
  return user.role === "MODERATOR";
}

export function normalizeAdminReturnPath(value, fallback = "/") {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (typeof candidate !== "string" || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return fallback;
  }
  return candidate;
}

export function isTrustedMutationOrigin(origin, host, protocol) {
  if (!origin || !host || !protocol) return false;
  try {
    return new URL(origin).origin === `${protocol}://${host}`;
  } catch {
    return false;
  }
}
