export interface CmsClientOptions {
  baseUrl?: string;
  token?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export class CmsRequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = "CmsRequestError";
  }
}

export function createCmsClient(options: CmsClientOptions = {}) {
  const baseUrl = (options.baseUrl ?? "http://localhost:1337").replace(/\/$/, "");
  const token = options.token ?? "";
  const fetchImpl = options.fetchImpl ?? fetch;
  return {
    absoluteUrl(url: string): string {
      return url.startsWith("http") ? url : `${baseUrl}${url}`;
    },
    async request<T>(path: string, init: RequestInit = {}): Promise<T> {
      const response = await fetchImpl(`${baseUrl}/api${path}`, {
        ...init,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...((init.headers as Record<string, string> | undefined) ?? {}),
        },
        cache: "no-store",
        signal: init.signal ?? AbortSignal.timeout(options.timeoutMs ?? 2500),
      });
      if (!response.ok) {
        const body = await response.text().catch(() => response.statusText);
        throw new CmsRequestError(response.status, body);
      }
      return response.json() as Promise<T>;
    },
  };
}

export function unwrapCmsEntry<T extends object>(value: unknown): T | null {
  if (!value || typeof value !== "object") return null;
  const entry = value as Record<string, unknown>;
  return (entry.attributes && typeof entry.attributes === "object"
    ? { ...entry, ...(entry.attributes as object) }
    : entry) as T;
}
