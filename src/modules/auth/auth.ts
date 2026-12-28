import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { and, eq, like } from "drizzle-orm";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import { env } from "@/lib/env";
import { sendPasswordLink } from "@/modules/notifications/service";
import { reportInvite } from "./invite-result";
import { hashPassword, verifyPassword } from "./password";

/** Einladung 48 h (US-05), Passwort vergessen 1 h (US-12) */
export const INVITE_TTL_SECONDS = 48 * 60 * 60;
export const RESET_TTL_SECONDS = 60 * 60;

/** Alle offenen Links eines Benutzers ungültig machen, egal ob Einladung oder Reset */
export async function deleteOpenLinks(userId: string) {
  await db
    .delete(schema.verification)
    .where(and(eq(schema.verification.value, userId), like(schema.verification.identifier, "reset-password:%")));
}

// ADR-004: Better Auth, Login mit E-Mail und Passwort, alles in unserer PostgreSQL.
export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [env.BETTER_AUTH_URL],
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
      rateLimit: schema.rateLimit,
    },
  }),
  user: {
    additionalFields: {
      role: { type: "string", required: true, defaultValue: "customer", input: false },
      companyId: { type: "string", required: false, input: false },
    },
  },
  emailAndPassword: {
    enabled: true,
    disableSignUp: true, // Kunden legt nur der Admin an
    minPasswordLength: 10,
    maxPasswordLength: 128,
    resetPasswordTokenExpiresIn: RESET_TTL_SECONDS,
    revokeSessionsOnPasswordReset: true,
    // NFA-02 verlangt bcrypt oder Argon2; der Standard von Better Auth wäre scrypt
    password: {
      hash: hashPassword,
      verify: ({ hash, password }) => verifyPassword(hash, password),
    },
    // Einladungen verschickt nur unser Server selbst (password-links.ts), also ohne HTTP-Anfrage.
    // Mit Anfrage hat jemand „Passwort vergessen“ benutzt. Davon hängt die Gültigkeit in der Mail ab.
    sendResetPassword: async ({ user, url }, request) => {
      const sent = await sendPasswordLink(user.email, url, !request);
      if (!request) reportInvite(user.id, sent);
    },
    // Sonst könnte ein älterer Link das neue Passwort noch einmal überschreiben
    onPasswordReset: async ({ user }) => {
      await deleteOpenLinks(user.id);
      await db.update(schema.user).set({ inviteFailedAt: null }).where(eq(schema.user.id, user.id));
    },
  },
  session: { expiresIn: 7 * 24 * 60 * 60 },
  rateLimit: {
    enabled: true,
    storage: "database",
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/request-password-reset": { window: 60 * 60, max: 3 },
    },
  },
  advanced: {
    // Rate-Limit pro Besucher: Cloudflare setzt diesen Header selbst (ADR-005), X-Forwarded-For kann der Besucher mitschicken
    ipAddress: { ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"] },
    // US-12: nicht auf den Mailversand warten, sonst verrät die Antwortzeit, ob es das Konto gibt
    backgroundTasks: { handler: (task) => void task.catch((err) => console.error("Hintergrundaufgabe fehlgeschlagen:", err)) },
  },
  plugins: [nextCookies()],
});
