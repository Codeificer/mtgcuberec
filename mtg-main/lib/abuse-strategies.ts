/**
 * Abuse detection strategies for the admin panel.
 *
 * Each strategy receives a snapshot of a user's activity counts and returns a
 * list of {code, label, severity} signals when something looks suspicious.
 *
 * Add new strategies here as the site grows — they are intentionally simple
 * heuristic rules with configurable thresholds so they can be tuned without
 * code changes (override THRESHOLDS at runtime if needed).
 */

export type AbuseSeverity = 'low' | 'medium' | 'high';

export interface AbuseSignal {
  code: string;
  label: string;
  severity: AbuseSeverity;
}

export interface UserActivitySnapshot {
  /** Total cubes created */
  cubeCount: number;
  /** Total comments posted */
  commentCount: number;
  /** Total bug reports filed */
  bugReportCount: number;
  /** Total draft sessions created */
  draftSessionCount: number;
  /** Total inspiration boards */
  inspirationBoardCount: number;
  /** Account age in hours */
  accountAgeHours: number;
  /** True when no email AND no phone are set */
  noContactInfo: boolean;
  /** Number of distinct IP-based sessions (if available; 0 if unknown) */
  sessionCount: number;
}

/** Thresholds — adjust without touching strategy logic. */
export const THRESHOLDS = {
  // Cube spam
  cubesPerDay_medium: 3,
  cubesPerDay_high: 8,
  // Comment spam
  commentsPerDay_medium: 20,
  commentsPerDay_high: 50,
  // Bug report flooding
  bugReportsPerDay_medium: 5,
  bugReportsPerDay_high: 15,
  // New-account burst (hours)
  newAccountWindow: 24,
  // Session count anomaly
  highSessionCount: 30,
} as const;

// ── Individual strategy functions ─────────────────────────────────────────────

/**
 * STRATEGY: cube-spam
 * Detects accounts creating an unusually high number of cubes in a short time.
 */
export function detectCubeSpam(snap: UserActivitySnapshot): AbuseSignal[] {
  const signals: AbuseSignal[] = [];
  const days = Math.max(snap.accountAgeHours / 24, 1);
  const perDay = snap.cubeCount / days;

  if (perDay >= THRESHOLDS.cubesPerDay_high) {
    signals.push({ code: 'cube-spam-high', label: `${perDay.toFixed(1)} cubes/day (high)`, severity: 'high' });
  } else if (perDay >= THRESHOLDS.cubesPerDay_medium) {
    signals.push({ code: 'cube-spam-medium', label: `${perDay.toFixed(1)} cubes/day (medium)`, severity: 'medium' });
  }
  return signals;
}

/**
 * STRATEGY: comment-spam
 * Detects accounts posting an unusually high number of comments.
 */
export function detectCommentSpam(snap: UserActivitySnapshot): AbuseSignal[] {
  const signals: AbuseSignal[] = [];
  const days = Math.max(snap.accountAgeHours / 24, 1);
  const perDay = snap.commentCount / days;

  if (perDay >= THRESHOLDS.commentsPerDay_high) {
    signals.push({ code: 'comment-spam-high', label: `${perDay.toFixed(1)} comments/day (high)`, severity: 'high' });
  } else if (perDay >= THRESHOLDS.commentsPerDay_medium) {
    signals.push({ code: 'comment-spam-medium', label: `${perDay.toFixed(1)} comments/day (medium)`, severity: 'medium' });
  }
  return signals;
}

/**
 * STRATEGY: bug-report-flood
 * Detects accounts filing excessive bug reports (potential harassment/spam tool).
 */
export function detectBugReportFlood(snap: UserActivitySnapshot): AbuseSignal[] {
  const signals: AbuseSignal[] = [];
  const days = Math.max(snap.accountAgeHours / 24, 1);
  const perDay = snap.bugReportCount / days;

  if (perDay >= THRESHOLDS.bugReportsPerDay_high) {
    signals.push({ code: 'bug-flood-high', label: `${perDay.toFixed(1)} bug reports/day (high)`, severity: 'high' });
  } else if (perDay >= THRESHOLDS.bugReportsPerDay_medium) {
    signals.push({ code: 'bug-flood-medium', label: `${perDay.toFixed(1)} bug reports/day`, severity: 'medium' });
  }
  return signals;
}

/**
 * STRATEGY: new-account-burst
 * New accounts that create lots of content within the first 24 hours.
 */
export function detectNewAccountBurst(snap: UserActivitySnapshot): AbuseSignal[] {
  const signals: AbuseSignal[] = [];
  if (snap.accountAgeHours > THRESHOLDS.newAccountWindow) return signals;

  const total = snap.cubeCount + snap.commentCount + snap.draftSessionCount;
  if (total >= 10) {
    signals.push({ code: 'new-account-burst', label: `${total} actions in first 24 h`, severity: 'high' });
  } else if (total >= 5) {
    signals.push({ code: 'new-account-burst', label: `${total} actions in first 24 h`, severity: 'medium' });
  }
  return signals;
}

/**
 * STRATEGY: ghost-account
 * Account with no contact info and suspicious activity (harder to reach/action).
 */
export function detectGhostAccount(snap: UserActivitySnapshot): AbuseSignal[] {
  if (!snap.noContactInfo) return [];
  const active = snap.cubeCount + snap.commentCount > 3;
  if (active) {
    return [{ code: 'ghost-account', label: 'No email or phone — contact impossible', severity: 'low' }];
  }
  return [];
}

// ── Master runner ──────────────────────────────────────────────────────────────

/** All registered strategies in priority order. Add new ones here. */
const STRATEGIES = [
  detectNewAccountBurst,
  detectCubeSpam,
  detectCommentSpam,
  detectBugReportFlood,
  detectGhostAccount,
];

/**
 * Run all abuse strategies against a snapshot and return every signal found,
 * sorted high → medium → low.
 */
export function runAbuseStrategies(snap: UserActivitySnapshot): AbuseSignal[] {
  const order: Record<AbuseSeverity, number> = { high: 0, medium: 1, low: 2 };
  const all = STRATEGIES.flatMap((fn) => fn(snap));
  return all.sort((a, b) => order[a.severity] - order[b.severity]);
}
