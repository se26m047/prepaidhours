import { and, eq, like } from "drizzle-orm";
import { db } from "@/db/client";
import { user, verification } from "@/db/schema";
import { auth, INVITE_TTL_SECONDS } from "./auth";
import { env } from "@/lib/env";

/**
 * Einladung und Passwort vergessen nutzen denselben Mechanismus von Better Auth (ADR-004).
 * Für eine Einladung werden alte Links gelöscht und die Gültigkeit auf 48 h verlängert.
 */
export async function sendPasswordSetupLink(email: string, kind: "invite" | "reset") {
  if (kind === "invite") await deleteOpenLinks(email);
  await auth.api.requestPasswordReset({
    body: { email, redirectTo: `${env.BETTER_AUTH_URL}/passwort-setzen` },
  });
  if (kind === "invite") await extendOpenLinks(email);
}

async function userIdOf(email: string): Promise<string | null> {
  const [u] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  return u?.id ?? null;
}

async function deleteOpenLinks(email: string) {
  const id = await userIdOf(email);
  if (!id) return;
  await db.delete(verification).where(and(eq(verification.value, id), like(verification.identifier, "reset-password:%")));
}

async function extendOpenLinks(email: string) {
  const id = await userIdOf(email);
  if (!id) return;
  await db
    .update(verification)
    .set({ expiresAt: new Date(Date.now() + INVITE_TTL_SECONDS * 1000) })
    .where(and(eq(verification.value, id), like(verification.identifier, "reset-password:%")));
}
