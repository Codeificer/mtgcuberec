import {
  createGithubIssueAction,
  enhanceFeedbackAction,
  startFeedbackImpersonationAction,
  updateBugAction,
  updateFeatureAction,
} from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { PageHeader } from "@/components/page-header";
import { StatusPill } from "@/components/status-pill";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Product feedback" };

function summarizeMessages(value: unknown) {
  if (!Array.isArray(value)) return "Conversation details are unavailable.";
  const last = [...value]
    .reverse()
    .find((item) => item && typeof item === "object" && "content" in item);
  return last && typeof last.content === "string"
    ? last.content.slice(0, 500)
    : `${value.length} conversation messages`;
}

function FeedbackDelivery({
  id,
  kind,
  aiTitle,
  aiBody,
  aiEnhancedAt,
  githubIssueNumber,
  githubIssueUrl,
  githubIssueRepository,
}: {
  id: string;
  kind: "bug" | "feature";
  aiTitle: string | null;
  aiBody: string | null;
  aiEnhancedAt: Date | null;
  githubIssueNumber: number | null;
  githubIssueUrl: string | null;
  githubIssueRepository: string | null;
}) {
  return (
    <div className="feedback-delivery">
      {aiTitle && aiBody && (
        <details className="feedback-draft">
          <summary>AI-upgraded draft · {aiTitle}</summary>
          <div className="feedback-draft__body">{aiBody}</div>
          {aiEnhancedAt && <small>Generated {formatDate(aiEnhancedAt)}</small>}
        </details>
      )}
      <div className="feedback-delivery__actions">
        <form action={enhanceFeedbackAction}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="kind" value={kind} />
          <button className="button button--small button--secondary">
            {aiBody ? "Regenerate AI draft" : "Generate AI draft"}
          </button>
        </form>
        {githubIssueUrl ? (
          <a
            className="button button--small"
            href={githubIssueUrl}
            target="_blank"
            rel="noreferrer"
          >
            {githubIssueRepository} #{githubIssueNumber}
          </a>
        ) : (
          <form action={createGithubIssueAction}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="kind" value={kind} />
            <ConfirmButton
              className="button button--small"
              message="Create this issue in the configured GitHub repository? This cannot be undone from TCGRec Admin."
            >
              Create GitHub issue
            </ConfirmButton>
          </form>
        )}
      </div>
      <p className="feedback-delivery__note">
        GitHub uses the reviewed AI draft when present; otherwise it preserves
        the original submission.
      </p>
    </div>
  );
}

export default async function FeedbackPage() {
  await requireAdmin("/feedback");
  const [bugs, features] = await Promise.all([
    db.bugReport.findMany({ orderBy: { createdAt: "desc" }, take: 40 }),
    db.featureRequest.findMany({ orderBy: { createdAt: "desc" }, take: 40 }),
  ]);
  return (
    <>
      <PageHeader
        eyebrow="Product operations"
        title="Feedback queues"
        description="Triage reported defects and move feature requests through a transparent decision workflow."
      />
      <section className="panel">
        <div className="panel__header">
          <div>
            <p className="eyebrow">Defects</p>
            <h2>Bug reports</h2>
          </div>
          <span>{bugs.length} latest</span>
        </div>
        <div className="message-stack message-stack--compact">
          {bugs.map((bug) => (
            <article className="message-card" key={bug.id}>
              <header>
                <div>
                  <StatusPill value={bug.status} />
                  <h3>{bug.title}</h3>
                  <small>
                    {bug.sourceSite} ·{" "}
                    {bug.reporterEmail ?? bug.reporterName ?? "Anonymous"} ·{" "}
                    {formatDate(bug.createdAt)}
                  </small>
                </div>
                <div className="message-card__links">
                  {bug.url && (
                    <a href={bug.url} target="_blank" rel="noreferrer">
                      Reported page
                    </a>
                  )}
                  {bug.sourceSite === "TCGREC" &&
                    bug.url &&
                    (bug.reporterUserId || bug.reporterEmail) && (
                      <form
                        action={startFeedbackImpersonationAction}
                        target="_blank"
                      >
                        <input type="hidden" name="id" value={bug.id} />
                        <ConfirmButton
                          className="message-card__sudo"
                          message="Open the reported page in a read-only 15-minute session as this user? The support session will be recorded in the audit trail."
                        >
                          See as user
                        </ConfirmButton>
                      </form>
                    )}
                </div>
              </header>
              <p className="message-card__body">{bug.description}</p>
              <FeedbackDelivery
                id={bug.id}
                kind="bug"
                aiTitle={bug.aiTitle}
                aiBody={bug.aiBody}
                aiEnhancedAt={bug.aiEnhancedAt}
                githubIssueNumber={bug.githubIssueNumber}
                githubIssueUrl={bug.githubIssueUrl}
                githubIssueRepository={bug.githubIssueRepository}
              />
              <form className="inline-form" action={updateBugAction}>
                <input type="hidden" name="id" value={bug.id} />
                <select name="status" defaultValue={bug.status}>
                  <option>OPEN</option>
                  <option>IN_PROGRESS</option>
                  <option>RESOLVED</option>
                  <option>WONT_FIX</option>
                </select>
                <button className="button button--small">Update</button>
              </form>
            </article>
          ))}
          {!bugs.length && (
            <div className="empty-state">
              No bug reports have been submitted.
            </div>
          )}
        </div>
      </section>
      <section className="panel">
        <div className="panel__header">
          <div>
            <p className="eyebrow">Roadmap input</p>
            <h2>Feature requests</h2>
          </div>
          <span>{features.length} latest</span>
        </div>
        <div className="message-stack message-stack--compact">
          {features.map((feature) => (
            <article className="message-card" key={feature.id}>
              <header>
                <div>
                  <StatusPill value={feature.status} />
                  <h3>{feature.summary}</h3>
                  <small>
                    {feature.sourceSite} ·{" "}
                    {feature.requesterEmail ??
                      feature.requesterName ??
                      "Anonymous"}{" "}
                    · {formatDate(feature.createdAt)}
                  </small>
                </div>
              </header>
              <p className="message-card__body">
                {summarizeMessages(feature.messages)}
              </p>
              <FeedbackDelivery
                id={feature.id}
                kind="feature"
                aiTitle={feature.aiTitle}
                aiBody={feature.aiBody}
                aiEnhancedAt={feature.aiEnhancedAt}
                githubIssueNumber={feature.githubIssueNumber}
                githubIssueUrl={feature.githubIssueUrl}
                githubIssueRepository={feature.githubIssueRepository}
              />
              <form className="inline-form" action={updateFeatureAction}>
                <input type="hidden" name="id" value={feature.id} />
                <select name="status" defaultValue={feature.status}>
                  <option>NEW</option>
                  <option>UNDER_REVIEW</option>
                  <option>PLANNED</option>
                  <option>DONE</option>
                  <option>WONT_DO</option>
                </select>
                <button className="button button--small">Update</button>
              </form>
            </article>
          ))}
          {!features.length && (
            <div className="empty-state">
              No feature requests have been submitted.
            </div>
          )}
        </div>
      </section>
    </>
  );
}
