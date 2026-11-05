export interface SlugOptions {
  fallback?: string;
  unicode?: boolean;
}

export function slugify(value: string, options: SlugOptions = {}): string {
  const normalized = options.unicode === false ? value : value.normalize("NFKD");
  const slug = normalized
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || options.fallback || "";
}

export function normalizeLocalPath(
  value?: string | string[] | null,
  fallback = "/",
): string {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return fallback;
  }
  try {
    const parsed = new URL(candidate, "https://local.invalid");
    if (parsed.origin !== "https://local.invalid") return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function routeWithReturnPath(
  route: string,
  parameter: string,
  returnPath?: string | null,
): string {
  if (!returnPath) return route;
  return `${route}?${new URLSearchParams({ [parameter]: returnPath })}`;
}
