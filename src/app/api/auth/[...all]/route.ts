import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/modules/auth/auth";

// Login, Logout, Passwort vergessen, Passwort setzen (ADR-004)
export const { GET, POST } = toNextJsHandler(auth);
