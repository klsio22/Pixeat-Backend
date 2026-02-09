import { index, jsonb, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";

/**
 * Idempotency Keys Table
 *
 * Stores idempotency keys and cached responses to prevent duplicate requests.
 * Keys are stored with a hash of the request body to detect body changes.
 *
 * TTL: Default 24 hours, then automatically expired (cleanup via cron).
 */
export const idempotencyKeys = pgTable(
    "IDEMPOTENCY_KEYS",
    {
        /** UUID v4 provided by client as idempotency key (primary key) */
        key: varchar("key", { length: 36 }).primaryKey().notNull(),

        /** SHA-256 hash of request body for change detection */
        requestHash: varchar("request_hash", { length: 64 }).notNull(),

        /** HTTP status code of cached response */
        responseStatus: varchar("response_status", { length: 3 }).notNull(),

        /** Cached response body (JSON) */
        responseBody: jsonb("response_body"),

        /** When this key expires and can be reused */
        expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    },
    (table) => [
        index("idx_idempotency_keys_expires_at").on(table.expiresAt),
    ],
);

export type IdempotencyKeyRecord = typeof idempotencyKeys.$inferSelect;
export type IdempotencyKeyInsert = typeof idempotencyKeys.$inferInsert;
