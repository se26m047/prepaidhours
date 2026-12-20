import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { assertId } from "@/lib/validation";
import type { Actor } from "@/modules/auth/actor";
import { getActor } from "@/modules/auth/session";

type Ctx = { actor: Actor | null; body: unknown; params: Record<string, string> };

function errorResponse(err: AppError) {
  return NextResponse.json({ error: { code: err.code, message: err.message, ...err.details } }, { status: err.status });
}

/**
 * Hülle für jede API-Route, die etwas ändert:
 * - CSRF: Origin muss die eigene App sein, Body muss JSON sein (docs/architecture.md, Sicherheit)
 * - Fehler immer in derselben Form { error: { code, message } }
 * Die Berechtigung prüft der aufgerufene Service selbst, nicht diese Hülle.
 */
export function mutation(fn: (ctx: Ctx) => Promise<unknown>, successStatus = 200) {
  return async (req: Request, route: { params: Promise<Record<string, string>> }) => {
    try {
      const origin = req.headers.get("origin");
      if (origin !== new URL(env.BETTER_AUTH_URL).origin) {
        throw new AppError("FORBIDDEN", "Anfrage von einer fremden Seite.");
      }
      if (!req.headers.get("content-type")?.startsWith("application/json")) {
        throw new AppError("UNSUPPORTED_MEDIA_TYPE", "Nur JSON wird angenommen.");
      }
      // Next.js übergibt bei Adressen ohne [id] keine Parameter, auch wenn der Typ etwas anderes sagt
      const params = (await route.params) ?? {};
      if (params.id !== undefined) assertId(params.id);
      const body = await req.json().catch(() => {
        throw new AppError("VALIDATION_ERROR", "Ungültiges JSON.");
      });
      const result = await fn({ actor: await getActor(req.headers), body, params });
      return NextResponse.json(result ?? { ok: true }, { status: successStatus });
    } catch (err) {
      if (err instanceof AppError) return errorResponse(err);
      if (err instanceof ZodError) {
        return errorResponse(new AppError("VALIDATION_ERROR", err.issues[0]?.message ?? "Ungültige Eingabe."));
      }
      console.error(err);
      return NextResponse.json({ error: { code: "INTERNAL", message: "Unerwarteter Fehler." } }, { status: 500 });
    }
  };
}
