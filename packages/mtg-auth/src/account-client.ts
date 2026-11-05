import {
  otpSendRequestSchema,
  otpVerifyRequestSchema,
  type AuthSession,
  type OtpSendRequest,
  type OtpVerifyRequest,
  passkeyOptionsRequestSchema,
  passkeyVerifyRequestSchema,
  type PasskeyOptionsRequest,
  type PasskeyVerifyRequest,
} from "./contracts";

export const DEFAULT_MTGCUBEREC_URL = "http://localhost:3001";

export class AuthServiceError extends Error {
  constructor(
    message: string,
    readonly status = 502,
  ) {
    super(message);
    this.name = "AuthServiceError";
  }
}

type FetchImplementation = typeof fetch;

interface AuthClientOptions {
  baseUrl?: string;
  fetchImpl?: FetchImplementation;
}

export interface VerifyOtpResult {
  setCookies: string[];
}

function readSetCookies(headers: Headers): string[] {
  const cookieHeaders = headers as Headers & { getSetCookie?: () => string[] };
  const combined = headers.get("set-cookie") ?? "";
  return (
    cookieHeaders.getSetCookie?.() ??
    combined
      .split(/,(?=\s*(?:__Secure-|__Host-|[A-Za-z0-9_-]+)=)/)
      .map((value) => value.trim())
      .filter(Boolean)
  );
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  return response.json().catch(() => ({})) as Promise<Record<string, unknown>>;
}

function serviceMessage(
  data: Record<string, unknown>,
  fallback: string,
): string {
  return typeof data.error === "string" && data.error.trim()
    ? data.error
    : fallback;
}

export function createMtgAuthClient({
  baseUrl = DEFAULT_MTGCUBEREC_URL,
  fetchImpl = fetch,
}: AuthClientOptions = {}) {
  const serviceUrl = new URL(baseUrl);

  return {
    async sendOtp(input: OtpSendRequest): Promise<void> {
      const request = otpSendRequestSchema.parse(input);
      let response: Response;
      try {
        response = await fetchImpl(new URL("/api/auth/otp/send", serviceUrl), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request),
          cache: "no-store",
        });
      } catch {
        throw new AuthServiceError(
          "Authentication service unavailable. Try again shortly.",
          503,
        );
      }

      const data = await readJson(response);
      if (!response.ok || data.ok === false) {
        throw new AuthServiceError(
          serviceMessage(data, "Failed to send OTP."),
          response.status,
        );
      }
    },

    async verifyOtp(
      input: OtpVerifyRequest,
      existingCookie = "",
    ): Promise<VerifyOtpResult> {
      const request = otpVerifyRequestSchema.parse(input);
      let csrfResponse: Response;
      try {
        csrfResponse = await fetchImpl(new URL("/api/auth/csrf", serviceUrl), {
          cache: "no-store",
          headers: { cookie: existingCookie },
        });
      } catch {
        throw new AuthServiceError(
          "Authentication service unavailable. Try again shortly.",
          503,
        );
      }
      if (!csrfResponse.ok) {
        throw new AuthServiceError(
          "Authentication service unavailable. Try again shortly.",
          503,
        );
      }

      const csrfData = await readJson(csrfResponse);
      const csrfToken =
        typeof csrfData.csrfToken === "string" ? csrfData.csrfToken : "";
      if (!csrfToken) {
        throw new AuthServiceError(
          "Authentication service unavailable. Try again shortly.",
          503,
        );
      }

      const csrfCookie =
        readSetCookies(csrfResponse.headers)[0]?.split(";", 1)[0] ?? "";
      const cookie = [existingCookie, csrfCookie].filter(Boolean).join("; ");
      const provider = request.channel === "email" ? "email-otp" : "sms-otp";
      const form = new URLSearchParams({
        csrfToken,
        callbackUrl: new URL("/", serviceUrl).toString(),
        json: "true",
        redirect: "false",
        otp: request.code,
        ...(request.channel === "email"
          ? { email: request.identifier }
          : { phone: request.identifier }),
      });
      let response: Response;
      try {
        response = await fetchImpl(
          new URL(`/api/auth/callback/${provider}`, serviceUrl),
          {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
              cookie,
            },
            body: form,
            cache: "no-store",
            redirect: "manual",
          },
        );
      } catch {
        throw new AuthServiceError(
          "Authentication service unavailable. Try again shortly.",
          503,
        );
      }

      const result = await readJson(response);
      const resultUrl = typeof result.url === "string" ? result.url : "";
      const failed =
        !response.ok ||
        !resultUrl ||
        new URL(resultUrl, serviceUrl).searchParams.has("error");
      const setCookies = readSetCookies(response.headers);
      if (failed || !setCookies.length) {
        throw new AuthServiceError(
          "Incorrect or expired code. Try again.",
          401,
        );
      }

      return { setCookies };
    },

    async verifyOtpCode(
      input: OtpVerifyRequest,
      existingCookie: string,
    ): Promise<void> {
      const request = otpVerifyRequestSchema.parse(input);
      let response: Response;
      try {
        response = await fetchImpl(
          new URL("/api/auth/otp/verify-only", serviceUrl),
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              cookie: existingCookie,
            },
            body: JSON.stringify(request),
            cache: "no-store",
          },
        );
      } catch {
        throw new AuthServiceError(
          "Authentication service unavailable. Try again shortly.",
          503,
        );
      }
      const data = await readJson(response);
      if (!response.ok || data.ok === false)
        throw new AuthServiceError(
          serviceMessage(data, "Incorrect or expired code. Try again."),
          response.status,
        );
    },

    async recoverWithOtp(
      input: OtpVerifyRequest,
    ): Promise<VerifyOtpResult & { userId: string }> {
      const request = otpVerifyRequestSchema.parse(input);
      let response: Response;
      try {
        response = await fetchImpl(
          new URL("/api/auth/recovery/verify", serviceUrl),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(request),
            cache: "no-store",
          },
        );
      } catch {
        throw new AuthServiceError(
          "Authentication service unavailable. Try again shortly.",
          503,
        );
      }
      const data = await readJson(response);
      const userId = typeof data.userId === "string" ? data.userId : "";
      const setCookies = readSetCookies(response.headers);
      if (!response.ok || !userId || !setCookies.length)
        throw new AuthServiceError(
          serviceMessage(data, "Incorrect or expired recovery code."),
          response.status,
        );
      return { userId, setCookies };
    },

    async getSession(cookie = ""): Promise<AuthSession> {
      try {
        const response = await fetchImpl(
          new URL("/api/auth/shared-session", serviceUrl),
          {
            cache: "no-store",
            headers: { cookie },
          },
        );
        if (!response.ok) return { user: null };
        return (await response.json()) as AuthSession;
      } catch {
        return { user: null };
      }
    },

    async passkeyOptions(input: PasskeyOptionsRequest, cookie = "") {
      const response = await fetchImpl(
        new URL("/api/auth/passkey/options", serviceUrl),
        {
          method: "POST",
          headers: { "content-type": "application/json", cookie },
          body: JSON.stringify(passkeyOptionsRequestSchema.parse(input)),
          cache: "no-store",
        },
      );
      const data = await readJson(response);
      if (!response.ok)
        throw new AuthServiceError(
          serviceMessage(data, "Could not start passkey verification."),
          response.status,
        );
      return data;
    },

    async verifyPasskey(input: PasskeyVerifyRequest, cookie = "") {
      const response = await fetchImpl(
        new URL("/api/auth/passkey/verify", serviceUrl),
        {
          method: "POST",
          headers: { "content-type": "application/json", cookie },
          body: JSON.stringify(passkeyVerifyRequestSchema.parse(input)),
          cache: "no-store",
        },
      );
      const data = await readJson(response);
      if (!response.ok)
        throw new AuthServiceError(
          serviceMessage(data, "Passkey verification failed."),
          response.status,
        );
      return { data, setCookies: readSetCookies(response.headers) };
    },
  };
}
