import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import { env } from "@/lib/env";
import { sendPasswordLink } from "@/modules/notifications/service";
import { hashPassword, verifyPassword } from "./password";

/** Einladung 48 h (US-05), Passwort vergessen 1 h (US-12) */
export const INVITE_TTL_SECONDS = 48 * 60 * 60;
export const RESET_TTL_SECONDS = 60 * 60;

async function hasPassword(userId: string): Promise<boolean> {
  const rows = await db
    .select({ password: schema.account.password })
    .from(schema.account)
    .where(eq(schema.account.userId, userId));
  return rows.some((r) => r.password);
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
    // Hat der Benutzer noch kein Passwort, ist der Link eine Einladung
    sendResetPassword: async ({ user, url }) => {
      await sendPasswordLink(user.email, url, !(await hasPassword(user.id)));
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
  plugins: [nextCookies()],
});
