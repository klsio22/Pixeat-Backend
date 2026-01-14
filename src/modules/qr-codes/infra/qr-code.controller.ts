import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import {
    CreateQRCodeDTO,
    createQRCodeUseCase,
    deleteQRCodeUseCase,
    getQRCodeUseCase,
    ListQRCodesResultDTO,
    listQRCodesUseCase,
    ScanQRCodeResponseDTO,
    scanQRCodeUseCase,
    UpdateQRCodeDTO,
    updateQRCodeUseCase,
} from "../application";
import { QRCodeEntity } from "../domain/qr-code.entity";

/**
 * QR Code Controller
 *
 * PUBLIC ROUTES (no authentication required):
 * - GET /qr/:code/scan - Scan QR code and get restaurant info
 *
 * PROTECTED ROUTES (authentication + permissions required):
 * - GET /qr-codes - List QR codes for active restaurant
 * - GET /qr-codes/:id - Get QR code details
 * - POST /qr-codes - Create new QR code
 * - PATCH /qr-codes/:id - Update QR code
 * - DELETE /qr-codes/:id - Delete QR code
 */
export const QRCodeController = new Elysia()
    // ========== PUBLIC ROUTES ==========

    // Scan QR Code (Public - Most Critical Route!)
    .get(
        "/qr/:code/scan",
        async ({ params }) => {
            return await scanQRCodeUseCase(params.code);
        },
        {
            params: t.Object({
                code: t.String({ description: "QR code unique identifier" }),
            }),
            response: {
                200: ScanQRCodeResponseDTO,
                400: t.Object({ message: t.String() }),
                404: t.Object({ message: t.String() }),
            },
            detail: {
                tags: ["QR Codes (Public)"],
                summary: "Scan QR code",
                description:
                    "Public endpoint for customers to scan QR codes and access restaurant menu. Returns restaurant information and menu URL for redirection. No authentication required.",
            },
        },
    )

    // ========== PROTECTED ROUTES ==========

    .group("/qr-codes", (app) =>
        app
            .use(authPlugin)

            // List QR Codes (Staff)
            .get(
                "/",
                async ({ auth, query }) => {
                    const page = query.page ?? 1;
                    const limit = query.limit ?? 10;

                    // Extract filters
                    const filters: {
                        type?: "table" | "comanda" | "takeout";
                        tableId?: string;
                        isActive?: boolean;
                    } = {};

                    if (query.type) filters.type = query.type;
                    if (query.tableId) filters.tableId = query.tableId;
                    if (query.isActive !== undefined) filters.isActive = query.isActive;

                    return await listQRCodesUseCase(
                        auth(),
                        { page, limit },
                        Object.keys(filters).length > 0 ? filters : undefined,
                    );
                },
                {
                    query: t.Object({
                        page: t.Optional(t.Number({ minimum: 1, default: 1 })),
                        limit: t.Optional(
                            t.Number({ minimum: 1, maximum: 100, default: 10 }),
                        ),
                        type: t.Optional(
                            t.Union([
                                t.Literal("table"),
                                t.Literal("comanda"),
                                t.Literal("takeout"),
                            ]),
                        ),
                        tableId: t.Optional(t.String({ format: "uuid" })),
                        isActive: t.Optional(t.Boolean()),
                    }),
                    response: {
                        200: ListQRCodesResultDTO,
                        400: t.Object({ message: t.String() }),
                        401: t.Object({ message: t.String() }),
                        404: t.Object({ message: t.String() }),
                    },
                    detail: {
                        tags: ["QR Codes"],
                        summary: "List QR codes",
                        description:
                            "Returns paginated QR codes for the active restaurant. Supports filtering by type, table, and active status.",
                        security: [{ bearerAuth: [] }],
                    },
                },
            )

            // Get QR Code (Staff)
            .get(
                "/:id",
                async ({ auth, params }) => {
                    return await getQRCodeUseCase(auth(), params.id);
                },
                {
                    params: t.Object({
                        id: t.String({ format: "uuid" }),
                    }),
                    response: {
                        200: QRCodeEntity,
                        400: t.Object({ message: t.String() }),
                        401: t.Object({ message: t.String() }),
                        404: t.Object({ message: t.String() }),
                    },
                    detail: {
                        tags: ["QR Codes"],
                        summary: "Get QR code details",
                        description:
                            "Returns details of a specific QR code. Validates ownership.",
                        security: [{ bearerAuth: [] }],
                    },
                },
            )

            // Create QR Code (Staff)
            .post(
                "/",
                async ({ auth, body }) => {
                    return await createQRCodeUseCase(auth(), body);
                },
                {
                    body: CreateQRCodeDTO,
                    response: {
                        200: QRCodeEntity,
                        400: t.Object({ message: t.String() }),
                        401: t.Object({ message: t.String() }),
                        403: t.Object({ message: t.String() }),
                        404: t.Object({ message: t.String() }),
                        409: t.Object({ message: t.String() }),
                    },
                    detail: {
                        tags: ["QR Codes"],
                        summary: "Create QR code",
                        description:
                            "Creates a new QR code for the active restaurant. Type 'table' requires tableId. Generates unique code and URL automatically. Requires qrCodes.create permission.",
                        security: [{ bearerAuth: [] }],
                    },
                },
            )

            // Update QR Code (Staff)
            .patch(
                "/:id",
                async ({ auth, params, body }) => {
                    return await updateQRCodeUseCase(
                        auth(),
                        params.id,
                        body,
                    );
                },
                {
                    params: t.Object({
                        id: t.String({ format: "uuid" }),
                    }),
                    body: UpdateQRCodeDTO,
                    response: {
                        200: QRCodeEntity,
                        400: t.Object({ message: t.String() }),
                        401: t.Object({ message: t.String() }),
                        403: t.Object({ message: t.String() }),
                        404: t.Object({ message: t.String() }),
                    },
                    detail: {
                        tags: ["QR Codes"],
                        summary: "Update QR code",
                        description:
                            "Updates QR code properties (active status, metadata, expiration). Core fields like code and restaurant cannot be changed. Requires qrCodes.update permission.",
                        security: [{ bearerAuth: [] }],
                    },
                },
            )

            // Delete QR Code (Staff)
            .delete(
                "/:id",
                async ({ auth, params }) => {
                    await deleteQRCodeUseCase(auth(), params.id);
                    return { message: "QR code deleted successfully" };
                },
                {
                    params: t.Object({
                        id: t.String({ format: "uuid" }),
                    }),
                    response: {
                        200: t.Object({ message: t.String() }),
                        400: t.Object({ message: t.String() }),
                        401: t.Object({ message: t.String() }),
                        403: t.Object({ message: t.String() }),
                        404: t.Object({ message: t.String() }),
                    },
                    detail: {
                        tags: ["QR Codes"],
                        summary: "Delete QR code",
                        description:
                            "Permanently deletes a QR code (hard delete). Requires qrCodes.delete permission.",
                        security: [{ bearerAuth: [] }],
                    },
                },
            ),
    );
