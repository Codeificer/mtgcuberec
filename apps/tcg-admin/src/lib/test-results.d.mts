export type AdminTestResult = {
  name: string;
  status: "passed" | "failed" | "skipped";
};

export type AdminTestReport = {
  generatedAt: string;
  command: string;
  passed: number;
  failed: number;
  skipped: number;
  durationMs: number | null;
  tests: AdminTestResult[];
};

export function parseTapTestResults(
  output: string,
  options?: { generatedAt?: string; command?: string },
): AdminTestReport;
export function readLatestTestResults(): Promise<AdminTestReport | null>;
