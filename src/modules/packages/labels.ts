import type { PackageStatus } from "@/db/schema";

export const STATUS_LABEL: Record<PackageStatus, string> = {
  requested: "angefragt",
  open: "wartet auf Zahlung",
  paid: "bezahlt",
  rejected: "abgelehnt",
};
