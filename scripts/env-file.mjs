/** Minimal dotenv-style helpers shared by the development scripts. */

export function readEnvAssignment(source, key) {
  for (const line of source.split(/\r?\n/)) {
    const candidate = line.trim();
    if (!candidate || candidate.startsWith("#")) continue;
    const separator = candidate.indexOf("=");
    if (separator < 1 || candidate.slice(0, separator).trim() !== key) continue;
    const value = candidate.slice(separator + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      return value.slice(1, -1);
    }
    return value;
  }
  return "";
}

/** Returns `source` with `key` set to `value`, replacing an existing assignment. */
export function upsertEnvAssignment(source, key, value) {
  const assignment = `${key}="${value}"`;
  const lines = source.split(/\r?\n/);
  const index = lines.findIndex((line) => {
    const candidate = line.trim();
    if (candidate.startsWith("#")) return false;
    const separator = candidate.indexOf("=");
    return separator > 0 && candidate.slice(0, separator).trim() === key;
  });
  if (index >= 0) {
    lines[index] = assignment;
    return lines.join("\n");
  }
  const body = source.endsWith("\n") || source === "" ? source : `${source}\n`;
  return `${body}${assignment}\n`;
}
