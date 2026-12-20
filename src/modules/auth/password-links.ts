import { and, eq, like } from "drizzle-orm";
import { db } from "@/db/client";
import { verification } from "@/db/schema";
import { auth, deleteOpenLinks, INVITE_TTL_SECONDS } from "./auth";
import { env } from "@/lib/env";

/**
 * Einladung (US-05): derselbe Mechanismus von Better Auth wie „Passwort vergessen“ (ADR-004).
 * Alte Links werden gelöscht, die Gültigkeit wird auf 48 h verlängert.
 */
export async function sendInviteLink(userId: string, email: string) {
  await deleteOpenLinks(userId);
  await auth.api.requestPasswordReset({
    body: { email, redirectTo: `${env.BETTER_AUTH_URL}/passwort-setzen` },
  });
  await db
    .update(verification)
    .set({ expiresAt: new Date(Date.now() + INVITE_TTL_SECONDS * 1000) })
    .where(and(eq(verification.value, userId), like(verification.identifier, "reset-password:%")));
}
