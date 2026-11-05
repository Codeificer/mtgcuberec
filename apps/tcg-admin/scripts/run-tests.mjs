import { spawn } from "node:child_process";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

import { parseTapTestResults } from "../src/lib/test-results.mjs";

const workspace = process.cwd();
const testDirectory = path.join(workspace, "tests");
const testFiles = (await readdir(testDirectory))
  .filter((file) => file.endsWith(".test.mjs"))
  .sort()
  .map((file) => path.join("tests", file));
const child = spawn(
  process.execPath,
  ["--test", "--test-reporter=tap", ...testFiles],
  { cwd: workspace, env: process.env },
);
let tap = "";

child.stdout.on("data", (chunk) => {
  const text = chunk.toString();
  tap += text;
  process.stdout.write(text);
});
child.stderr.on("data", (chunk) => process.stderr.write(chunk));

child.on("error", (error) => {
  console.error(error);
  process.exitCode = 1;
});

child.on("close", async (code) => {
  const report = parseTapTestResults(tap);
  const resultDirectory = path.join(workspace, ".test-results");
  await mkdir(resultDirectory, { recursive: true });
  await writeFile(
    path.join(resultDirectory, "tcg-admin.json"),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8",
  );
  process.exitCode = code ?? 1;
});
