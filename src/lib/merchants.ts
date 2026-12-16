export type Merchant = { name: string; category: string };
export const merchantKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

// History arrives newest first. Never rewrite old purchases when a category changes.
export function recentMerchants(rows: Merchant[]) {
  const seen = new Map<string, Merchant>();
  for (const row of rows) {
    const key = merchantKey(row.name);
    if (key && row.category && !seen.has(key))
      seen.set(key, { name: row.name.trim(), category: row.category });
  }
  return [...seen.values()];
}
