import { getActor } from "@/modules/auth/session";
import { listMyBookings } from "@/modules/bookings/service";
import { AppError } from "@/lib/errors";

/** Excel führt Zellen aus, die mit = + - @ beginnen. Ein Apostroph davor macht daraus Text. */
const cell = (text: string) => `"${(/^[=+\-@\t\r]/.test(text) ? "'" : "") + text.replaceAll('"', '""')}"`;

// US-11 (Could): Verlauf als CSV
export async function GET(req: Request) {
  try {
    const actor = await getActor(req.headers);
    const rows: string[] = ["Datum;Beschreibung;Minuten;Storniert"];
    for (let page = 1; ; page++) {
      const { rows: batch, total, pageSize } = await listMyBookings(actor, page);
      for (const b of batch) {
        rows.push([b.workDate, cell(b.description), b.durationMinutes, b.cancelledAt ? "ja" : "nein"].join(";"));
      }
      if (page * pageSize >= total) break;
    }
    return new Response("﻿" + rows.join("\n"), {
      headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="verlauf.csv"' },
    });
  } catch (err) {
    if (err instanceof AppError) return Response.json({ error: { code: err.code, message: err.message } }, { status: err.status });
    throw err;
  }
}
