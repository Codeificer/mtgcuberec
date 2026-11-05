import {
  bugReportInputSchema,
  featureRequestInputSchema,
  type BugReportInput,
  type FeatureRequestInput,
} from "./contracts";

export const DEFAULT_FEEDBACK_SERVICE_URL = "http://localhost:3001";

export class FeedbackServiceError extends Error {
  constructor(
    message: string,
    readonly status = 502,
  ) {
    super(message);
    this.name = "FeedbackServiceError";
  }
}

type FetchImplementation = typeof fetch;

export interface FeedbackClientOptions {
  baseUrl?: string;
  fetchImpl?: FetchImplementation;
}

async function submit(
  fetchImpl: FetchImplementation,
  url: URL,
  body: unknown,
  cookie: string,
): Promise<{ id?: string }> {
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cookie ? { cookie } : {}),
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new FeedbackServiceError(
      "Feedback service unavailable. Try again shortly.",
      503,
    );
  }

  const data = (await response.json().catch(() => ({}))) as {
    error?: unknown;
    id?: unknown;
  };
  if (!response.ok) {
    throw new FeedbackServiceError(
      typeof data.error === "string" && data.error.trim()
        ? data.error
        : "Your feedback could not be submitted.",
      response.status,
    );
  }
  return typeof data.id === "string" ? { id: data.id } : {};
}

export function createFeedbackClient({
  baseUrl = DEFAULT_FEEDBACK_SERVICE_URL,
  fetchImpl = fetch,
}: FeedbackClientOptions = {}) {
  const serviceUrl = new URL(baseUrl);

  return {
    submitBug(input: BugReportInput, cookie = "") {
      return submit(
        fetchImpl,
        new URL("/api/bug-report", serviceUrl),
        bugReportInputSchema.parse(input),
        cookie,
      );
    },

    submitFeature(input: FeatureRequestInput, cookie = "") {
      return submit(
        fetchImpl,
        new URL("/api/feature-request/submit", serviceUrl),
        featureRequestInputSchema.parse(input),
        cookie,
      );
    },
  };
}
