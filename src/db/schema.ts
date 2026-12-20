import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Fachliche Tabellen (siehe docs/architecture.md, Abschnitt Datenmodell)
// Zeiten in ganzen Minuten, Geld in Cent.
// ---------------------------------------------------------------------------

export const company = pgTable("company", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  // US-09: gesetzt, sobald die Warnung verschickt wurde; null = darf warnen
  lowBalanceWarnedAt: timestamp("low_balance_warned_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const PACKAGE_STATUS = ["requested", "open", "paid", "rejected"] as const;
export type PackageStatus = (typeof PACKAGE_STATUS)[number];

export const pkg = pgTable(
  "package",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => company.id),
    status: text("status").$type<PackageStatus>().notNull(),
    totalMinutes: integer("total_minutes").notNull(),
    remainingMinutes: integer("remaining_minutes").notNull().default(0),
    hourlyRateCents: integer("hourly_rate_cents"),
    rejectReason: text("reject_reason"),
    requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
  },
  (t) => [
    unique("package_id_company_uq").on(t.id, t.companyId),
    index("package_company_status_paid_idx").on(t.companyId, t.status, t.paidAt, t.id),
    check("package_status_ck", sql`${t.status} in ('requested', 'open', 'paid', 'rejected')`),
    check("package_total_positive_ck", sql`${t.totalMinutes} > 0 and ${t.totalMinutes} % 15 = 0`),
    // NFA-01: Restguthaben nie negativ, Stornieren gibt nie mehr zurück als gekauft
    check(
      "package_remaining_range_ck",
      sql`${t.remainingMinutes} between 0 and ${t.totalMinutes}`,
    ),
    // FA-03: nur bezahlte Pakete haben Guthaben
    check("package_remaining_only_paid_ck", sql`${t.status} = 'paid' or ${t.remainingMinutes} = 0`),
    // US-06: offene und bezahlte Pakete haben immer einen Stundensatz
    check(
      "package_rate_ck",
      sql`${t.status} in ('requested', 'rejected') or ${t.hourlyRateCents} > 0`,
    ),
    check("package_paid_at_ck", sql`(${t.status} = 'paid') = (${t.paidAt} is not null)`),
  ],
);

export const booking = pgTable(
  "booking",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => company.id),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id),
    workDate: date("work_date", { mode: "string" }).notNull(),
    description: text("description").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancelReason: text("cancel_reason"),
    // US-13: Begründung, wenn länger gebucht wurde als in der Arbeitsanfrage geschätzt
    overrunReason: text("overrun_reason"),
  },
  (t) => [
    unique("booking_id_company_uq").on(t.id, t.companyId),
    index("booking_company_date_idx").on(t.companyId, t.workDate.desc()),
    // FA-06: 15-Minuten-Schritte
    check(
      "booking_duration_ck",
      sql`${t.durationMinutes} > 0 and ${t.durationMinutes} % 15 = 0`,
    ),
    check("booking_description_ck", sql`length(trim(${t.description})) > 0`),
    check(
      "booking_cancel_reason_ck",
      sql`(${t.cancelledAt} is null) = (${t.cancelReason} is null)`,
    ),
  ],
);

export const bookingAllocation = pgTable(
  "booking_allocation",
  {
    bookingId: uuid("booking_id").notNull(),
    packageId: uuid("package_id").notNull(),
    companyId: uuid("company_id").notNull(),
    minutes: integer("minutes").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.bookingId, t.packageId] }),
    // FA-02: eine Buchung kann nie von einem Paket einer anderen Firma abbuchen
    foreignKey({
      name: "allocation_booking_fk",
      columns: [t.bookingId, t.companyId],
      foreignColumns: [booking.id, booking.companyId],
    }),
    foreignKey({
      name: "allocation_package_fk",
      columns: [t.packageId, t.companyId],
      foreignColumns: [pkg.id, pkg.companyId],
    }),
    check("allocation_minutes_ck", sql`${t.minutes} > 0`),
  ],
);

export const WORK_REQUEST_STATUS = ["open", "accepted", "done", "declined"] as const;
export type WorkRequestStatus = (typeof WORK_REQUEST_STATUS)[number];

/**
 * US-13: Der Kunde fragt Arbeit an (was, wann, ungefähr wie lange). Gebucht wird weiterhin
 * nur vom Admin, mit der tatsächlichen Dauer. Erledigt = genau eine Buchung derselben Firma.
 * Ablauf: angefragt (open) → angenommen mit Termin (accepted) → erledigt und gebucht (done).
 */
export const workRequest = pgTable(
  "work_request",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => company.id),
    requestedBy: text("requested_by")
      .notNull()
      .references(() => user.id),
    description: text("description").notNull(),
    wantedDate: date("wanted_date", { mode: "string" }).notNull(),
    estimatedMinutes: integer("estimated_minutes").notNull(),
    status: text("status").$type<WorkRequestStatus>().notNull().default("open"),
    bookingId: uuid("booking_id"),
    declineReason: text("decline_reason"),
    plannedDate: date("planned_date", { mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (t) => [
    index("work_request_status_created_idx").on(t.status, t.createdAt),
    index("work_request_company_status_idx").on(t.companyId, t.status),
    // Eine Buchung erledigt höchstens eine Anfrage, und nur eine Buchung derselben Firma
    uniqueIndex("work_request_booking_uq").on(t.bookingId),
    foreignKey({
      name: "work_request_booking_fk",
      columns: [t.bookingId, t.companyId],
      foreignColumns: [booking.id, booking.companyId],
    }),
    check("work_request_status_ck", sql`${t.status} in ('open', 'accepted', 'done', 'declined')`),
    check("work_request_estimate_ck", sql`${t.estimatedMinutes} > 0 and ${t.estimatedMinutes} % 15 = 0`),
    check("work_request_description_ck", sql`length(trim(${t.description})) > 0`),
    check("work_request_done_ck", sql`(${t.status} = 'done') = (${t.bookingId} is not null)`),
    check("work_request_declined_ck", sql`(${t.status} = 'declined') = (${t.declineReason} is not null)`),
    check("work_request_closed_ck", sql`(${t.status} in ('open', 'accepted')) = (${t.closedAt} is null)`),
    check("work_request_planned_ck", sql`${t.status} <> 'accepted' or ${t.plannedDate} is not null`),
  ],
);

/** US-14: Mitteilungen in der App, eine Zeile je Empfänger */
export const notification = pgTable(
  "notification",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    href: text("href").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (t) => [index("notification_user_created_idx").on(t.userId, t.createdAt.desc())],
);

// ---------------------------------------------------------------------------
// Tabellen von Better Auth (ADR-004). Feldnamen so, wie Better Auth sie erwartet.
// ---------------------------------------------------------------------------

export const user = pgTable(
  "user",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    // eigene Felder
    role: text("role").$type<"admin" | "customer">().notNull().default("customer"),
    companyId: uuid("company_id").references(() => company.id),
  },
  (t) => [
    uniqueIndex("user_email_lower_uq").on(sql`lower(${t.email})`),
    check("user_role_ck", sql`${t.role} in ('admin', 'customer')`),
    // Admins gehören zu keiner Firma, Kunden zu genau einer
    check("user_role_company_ck", sql`(${t.role} = 'admin') = (${t.companyId} is null)`),
  ],
);

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});
