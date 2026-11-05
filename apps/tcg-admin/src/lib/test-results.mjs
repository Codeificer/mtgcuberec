import { readFile } from "node:fs/promises";
import path from "node:path";

export function parseTapTestResults(output, options = {}) {
  const tests = [];
  for (const line of output.split(/\r?\n/)) {
    const match = line.match(
      /^(not )?ok\s+\d+\s+-\s+(.+?)(?:\s+#\s+(SKIP|TODO).*)?$/i,
    );
    if (!match) continue;
    tests.push({
      name: match[2].replaceAll("\\n", " ").trim(),
      status: match[3] ? "skipped" : match[1] ? "failed" : "passed",
    });
  }

  const duration = output.match(/^# duration_ms\s+([\d.]+)$/m);
  return {
    generatedAt: options.generatedAt ?? new Date().toISOString(),
    command: options.command ?? "npm test -w tcg-admin",
    passed: tests.filter((result) => result.status === "passed").length,
    failed: tests.filter((result) => result.status === "failed").length,
    skipped: tests.filter((result) => result.status === "skipped").length,
    durationMs: duration ? Number(duration[1]) : null,
    tests,
  };
}

export async function readLatestTestResults() {
  try {
    const reportPath = path.join(
      process.cwd(),
      ".test-results",
      "tcg-admin.json",
    );
    const report = JSON.parse(await readFile(reportPath, "utf8"));
    if (!Array.isArray(report.tests)) return null;
    return report;
  } catch {
    return null;
  }
}
