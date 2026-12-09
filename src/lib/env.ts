import { z } from "zod";

// Konfiguration kommt nur aus Umgebungsvariablen, nie aus dem Quellcode.
const schema = z.object({
  DATABASE_URL: z.string().url(),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET muss mindestens 32 Zeichen haben"),
  BETTER_AUTH_URL: z.string().url(),
  MAIL_FROM: z.string().email().default("portal@example.com"),
  MAIL_ADMIN_TO: z.string().email().default("admin@example.com"),
  BREVO_API_KEY: z.string().optional(),
});

export const env = schema.parse(process.env);
