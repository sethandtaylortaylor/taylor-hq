import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { nextSignInLock, signInLockoutMs } from "@/lib/sign-in-lockout";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(path) ? [path] : [];
  });
}

describe("password sign-in", () => {
  it("waits only after five failures, then doubles up to a minute", () => {
    expect(signInLockoutMs(4)).toBe(0);
    expect(signInLockoutMs(5)).toBe(2_000);
    expect(signInLockoutMs(6)).toBe(4_000);
    expect(signInLockoutMs(10)).toBe(60_000);
    expect(nextSignInLock(4, 1_000)).toEqual({ count: 5, until: 3_000 });
    expect(nextSignInLock(3, 1_000)).toEqual({ count: 4, until: 0 });
  });

  it("has no sign-up or magic-link call in the app", () => {
    const hits = sourceFiles("src").filter((path) => {
      const source = readFileSync(path, "utf8");
      return /auth\.signUp|\.signUp\(|signInWithOtp|shouldCreateUser/.test(source);
    });
    expect(hits).toEqual([]);
  });
});
