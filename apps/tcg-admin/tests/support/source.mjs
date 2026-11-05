import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const APP_ROOT = fileURLToPath(new URL("../../src/", import.meta.url));

export async function readSource(relativePath) {
  return readFile(path.join(APP_ROOT, relativePath), "utf8");
}

export async function discoverSourceFiles(directory = APP_ROOT) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory())
      files.push(...(await discoverSourceFiles(absolute)));
    if (
      entry.isFile() &&
      /\.(?:mjs|ts|tsx)$/.test(entry.name) &&
      !entry.name.endsWith(".d.mts")
    ) {
      files.push(path.relative(APP_ROOT, absolute).split(path.sep).join("/"));
    }
  }
  return files.sort();
}

export function functionBlock(source, name) {
  const start = source.search(
    new RegExp(
      `(?:export\\s+)?(?:default\\s+)?(?:async\\s+)?function\\s+${name}\\b`,
    ),
  );
  if (start < 0) throw new Error(`Function ${name} was not found`);
  const next = source
    .slice(start + 1)
    .search(
      /\n(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+[A-Za-z_$][\w$]*\b/,
    );
  return next < 0 ? source.slice(start) : source.slice(start, start + 1 + next);
}

export function assertContainsAll(assert, source, patterns, label) {
  for (const pattern of patterns) {
    assert.match(source, pattern, `${label} must contain ${pattern}`);
  }
}
