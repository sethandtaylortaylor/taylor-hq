import { cookies } from "next/headers";

const NAME = "hq_undo";

export async function rememberUndo(payload: unknown) {
  const jar = await cookies();
  jar.set(NAME, JSON.stringify(payload), { path: "/", maxAge: 25, sameSite: "lax" });
}

export async function readUndo(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(NAME)?.value ?? null;
}

export async function forgetUndo() {
  const jar = await cookies();
  jar.delete(NAME);
}
