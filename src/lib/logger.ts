const BLOCKED = /email|name|body|note|title|token|key|secret|phone|address/i;

/** Logs ids and outcomes only. Drops fields that could carry personal data. */
export function logEvent(event: string, fields: Record<string, string | number | boolean | null> = {}): string {
  const safe: Record<string, string | number | boolean | null> = { event };
  for (const [key, value] of Object.entries(fields)) {
    if (BLOCKED.test(key)) continue;
    if (typeof value === "string" && (value.includes("@") || value.includes(" "))) continue;
    safe[key] = value;
  }
  const line = JSON.stringify(safe);
  console.info(line);
  return line;
}
