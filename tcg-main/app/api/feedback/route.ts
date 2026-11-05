import { NextRequest, NextResponse } from "next/server";
import {
  FeedbackServiceError,
  createFeedbackClient,
  feedbackSubmissionSchema,
  firstFeedbackValidationMessage,
} from "@repo/feedback";
import { DEFAULT_MTGCUBEREC_URL, createMtgAuthClient } from "@repo/mtg-auth";
import { rejectCrossOrigin } from "@/lib/cart-session";
import { isTcgRecAccessBlocked } from "@/lib/site-access";

export const dynamic = "force-dynamic";

const serviceUrl = process.env.MTGCUBEREC_URL ?? DEFAULT_MTGCUBEREC_URL;
const feedbackClient = createFeedbackClient({ baseUrl: serviceUrl });
const authClient = createMtgAuthClient({ baseUrl: serviceUrl });

export async function POST(request: NextRequest) {
  const rejected = rejectCrossOrigin(request);
  if (rejected) return rejected;

  const parsed = feedbackSubmissionSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: firstFeedbackValidationMessage(parsed.error) },
      { status: 400 },
    );
  }

  const cookie = request.headers.get("cookie") ?? "";
  const session = await authClient.getSession(cookie);
  if (!session.user?.id || (await isTcgRecAccessBlocked(session.user))) {
    return NextResponse.json(
      {
        success: false,
        error: "Create an account or sign in to share feedback.",
      },
      { status: 401 },
    );
  }

  try {
    const result =
      parsed.data.kind === "bug"
        ? await feedbackClient.submitBug(
            { ...parsed.data.payload, sourceSite: "TCGREC" },
            cookie,
          )
        : await feedbackClient.submitFeature(
            {
              ...parsed.data.payload,
              sourceSite: "TCGREC",
              name: parsed.data.payload.name ?? session.user.name ?? undefined,
              email:
                parsed.data.payload.email ?? session.user.email ?? undefined,
            },
            cookie,
          );
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    const status = error instanceof FeedbackServiceError ? error.status : 503;
    const message =
      error instanceof FeedbackServiceError
        ? error.message
        : "Feedback is temporarily unavailable. Try again shortly.";
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
