const ISSUE_TITLE_LIMIT = 256;
const ISSUE_BODY_LIMIT = 60_000;

/**
 * @param {unknown} value
 * @returns {string}
 */
export function featureConversationText(value) {
  if (!Array.isArray(value)) return "Conversation details are unavailable.";
  return value
    .filter(
      (message) =>
        message &&
        typeof message === "object" &&
        typeof message.content === "string",
    )
    .map(
      (message) =>
        `**${message.role === "assistant" ? "Assistant" : "Requester"}:** ${message.content.trim()}`,
    )
    .join("\n\n");
}

/**
 * @param {string | undefined} value
 * @returns {{ owner: string, repository: string, fullName: string } | null}
 */
export function parseGithubRepository(value) {
  const match = value?.trim().match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (!match) return null;
  return {
    owner: match[1],
    repository: match[2],
    fullName: `${match[1]}/${match[2]}`,
  };
}

/**
 * @param {{
 *   kind: "bug" | "feature",
 *   id: string,
 *   sourceSite: string,
 *   originalTitle: string,
 *   originalBody: string,
 *   pathname?: string | null,
 *   aiTitle?: string | null,
 *   aiBody?: string | null,
 * }} input
 */
export function buildFeedbackIssue(input) {
  const kindLabel = input.kind === "bug" ? "Bug" : "Feature";
  const title = (input.aiTitle?.trim() || input.originalTitle.trim()).slice(
    0,
    ISSUE_TITLE_LIMIT,
  );
  const content = input.aiBody?.trim()
    ? input.aiBody.trim()
    : input.kind === "bug"
      ? `## Report\n\n${input.originalBody.trim()}`
      : `## Request conversation\n\n${input.originalBody.trim()}`;
  const metadata = [
    "---",
    `Source: ${input.sourceSite}`,
    `Feedback type: ${kindLabel}`,
    `Internal feedback ID: \`${input.id}\``,
    input.pathname ? `Reported path: \`${input.pathname}\`` : null,
    input.aiBody?.trim()
      ? "Draft source: AI-assisted admin review"
      : "Draft source: Original submission",
  ]
    .filter(Boolean)
    .join("\n");
  return {
    title,
    body: `${content}\n\n${metadata}`.slice(0, ISSUE_BODY_LIMIT),
  };
}
