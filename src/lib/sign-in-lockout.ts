export type SignInLock = { count: number; until: number };

/** Client-side pause after repeated failures. Supabase rate limits are the real protection. */
export function signInLockoutMs(failureCount: number): number {
  if (failureCount < 5) return 0;
  const seconds = Math.min(60, 2 ** (failureCount - 4));
  return seconds * 1000;
}

export function nextSignInLock(previousCount: number, now = Date.now()): SignInLock {
  const count = previousCount + 1;
  const wait = signInLockoutMs(count);
  return { count, until: wait > 0 ? now + wait : 0 };
}
