import { type Static, t } from "elysia";
import { QRCodeEntity } from "../domain/qr-code.entity";

/**
 * Create QR Code DTO
 *
 * Input for creating a new QR code.
 * Requires authentication and qrCodes.create permission.
 */
export const CreateQRCodeDTO = t.Object({
    type: t.Union([t.Literal("table"), t.Literal("comanda"), t.Literal("takeout")], {
        description: "QR code type",
    }),
    tableId: t.Optional(
        t.String({
            format: "uuid",
            description: "Table ID (required for type='table')",
        }),
    ),
    metadata: t.Optional(
        t.Record(t.String(), t.Unknown(), {
            description: "Additional metadata (location, notes, etc.)",
        }),
    ),
    expiresAt: t.Optional(
        t.String({
            format: "date-time",
            description: "Optional expiration date for comandas",
        }),
    ),
});

export type CreateQRCodeInput = Static<typeof CreateQRCodeDTO>;

/**
 * Update QR Code DTO
 *
 * Allows updating active status, metadata, and expiration.
 * Core fields like code and restaurant cannot be changed.
 */
export const UpdateQRCodeDTO = t.Object({
    isActive: t.Optional(
        t.Boolean({
            description: "Activate or deactivate QR code",
        }),
    ),
    metadata: t.Optional(
        t.Record(t.String(), t.Unknown(), {
            description: "Update metadata",
        }),
    ),
    expiresAt: t.Optional(
        t.Nullable(
            t.String({
                format: "date-time",
                description: "Set or clear expiration date",
            }),
        ),
    ),
});

export type UpdateQRCodeInput = Static<typeof UpdateQRCodeDTO>;

/**
 * List QR Codes Filters
 */
export interface ListQRCodesFilters {
    type?: "table" | "comanda" | "takeout";
    tableId?: string;
    isActive?: boolean;
}

/**
 * List QR Codes Pagination
 */
export interface ListQRCodesPagination {
    page?: number;
    limit?: number;
}

/**
 * Scan Response DTO
 *
 * Data returned when a customer scans a QR code.
 * Used to redirect to menu and pre-fill order information.
 */
export const ScanQRCodeResponseDTO = t.Object({
    qrCodeId: t.String({ format: "uuid" }),
    restaurantId: t.String({ format: "uuid" }),
    restaurantSlug: t.String(),
    restaurantName: t.String(),
    tableId: t.Nullable(t.String({ format: "uuid" })),
    tableNumber: t.Nullable(t.String()),
    type: t.Union([t.Literal("table"), t.Literal("comanda"), t.Literal("takeout")]),
    menuUrl: t.String({ format: "uri" }),
});

export type ScanQRCodeResult = Static<typeof ScanQRCodeResponseDTO>;

/**
 * List QR Codes Result DTO
 */
export const ListQRCodesResultDTO = t.Object({
    data: t.Array(QRCodeEntity),
    meta: t.Object({
        total: t.Number(),
        page: t.Number(),
        limit: t.Number(),
        totalPages: t.Number(),
    }),
});

export type ListQRCodesResult = Static<typeof ListQRCodesResultDTO>;
