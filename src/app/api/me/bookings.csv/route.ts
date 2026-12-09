import { getActor } from "@/modules/auth/session";
import { requireCustomer } from "@/modules/auth/actor";
import { listBookings } from "@/modules/bookings/service";
import { AppError } from "@/lib/errors";

// US-11 (Could): Verlauf als CSV
export async function GET(req: Request) {
  try {
    const companyId = requireCustomer(await getActor(req.headers));
    const rows: string[] = ["Datum;Beschreibung;Minuten;Storniert"];
    for (let page = 1; ; page++) {
      const { rows: batch, total, pageSize } = await listBookings(companyId, page);
      for (const b of batch) {
        const desc = `"${b.description.replaceAll('"', '""')}"`;
        rows.push([b.workDate, desc, b.durationMinutes, b.cancelledAt ? "ja" : "nein"].join(";"));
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
