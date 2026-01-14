import { type Static, t } from "elysia";

/**
 * QRCode Entity
 *
 * Represents a QR code in the system for self-service ordering.
 *
 * Types:
 * - table: Fixed QR code placed on physical restaurant tables
 * - comanda: Portable QR code on order slips for flexible seating
 * - takeout: Future use for takeout/pickup orders
 *
 * Business rules:
 * - code must be unique across all QR codes
 * - table type should have tableId defined
 * - comanda type can have optional expiresAt
 * - scanCount tracks analytics for usage patterns
 */
export const QRCodeEntity = t.Object({
    id: t.String({
        format: "uuid",
        description: "Unique QR code ID",
    }),
    restaurantId: t.String({
        format: "uuid",
        description: "Owner restaurant ID",
    }),
    tableId: t.Nullable(
        t.String({
            format: "uuid",
            description: "Associated table ID (required for type='table')",
        }),
    ),
    code: t.String({
        description: "Unique QR code identifier (UUID)",
    }),
    type: t.Union([t.Literal("table"), t.Literal("comanda"), t.Literal("takeout")], {
        description: "QR code type: table (fixed on table), comanda (portable), takeout (future)",
    }),
    url: t.String({
        format: "uri",
        description: "Full redirect URL when scanned",
    }),
    imageUrl: t.Nullable(
        t.String({
            format: "uri",
            description: "Generated QR code image URL",
        }),
    ),
    metadata: t.Nullable(
        t.Record(t.String(), t.Unknown(), {
            description: "Additional metadata (e.g., location, notes)",
        }),
    ),
    scanCount: t.Number({
        minimum: 0,
        default: 0,
        description: "Number of times QR code was scanned (analytics)",
    }),
    lastScannedAt: t.Nullable(
        t.Date({
            description: "Last scan timestamp",
        }),
    ),
    isActive: t.Boolean({
        default: true,
        description: "Flag indicating if QR code is active and scannable",
    }),
    expiresAt: t.Nullable(
        t.Date({
            description: "Expiration date for temporary QR codes",
        }),
    ),
    createdAt: t.Date({
        description: "Record creation timestamp",
    }),
    updatedAt: t.Nullable(
        t.Date({
            description: "Last update timestamp",
        }),
    ),
});

export type QRCode = Static<typeof QRCodeEntity>;
