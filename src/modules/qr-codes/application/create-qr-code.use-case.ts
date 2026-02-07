import type { SessionAuthObject } from "elysia-clerk";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { validateTableOwnershipUseCase } from "@/modules/tables/application";
import type { QRCode } from "../domain/qr-code.entity";
import { QRCodeRepository } from "../infra/qr-code.repository";
import type { CreateQRCodeInput } from "./qr-code.dto";

/**
 * Create QR Code Use Case
 *
 * Responsibilities:
 * 1. Validate authentication and permissions
 * 2. Fetch active restaurant
 * 3. Validate tableId ownership (if provided)
 * 4. Validate business rules (table must have tableId)
 * 5. Generate unique code
 * 6. Generate QR code URL
 * 7. Create QR code in database
 *
 * Business rules:
 * - Requires authentication and qrCodes.create permission
 * - type='table' must have tableId defined
 * - tableId must belong to restaurant
 * - code must be unique (UUID)
 * - URL follows pattern: /menu/{slug}?qr={code}
 *
 * @param authContext Authentication context
 * @param data QR code data to be created
 * @returns Created QR code
 * @throws Error if validations fail
 */
export const createQRCodeUseCase = async (
    authContext: SessionAuthObject,
    data: CreateQRCodeInput,
): Promise<QRCode> => {
    // 1. Validar restaurante ativo
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Validar permissões
    await requirePermission(authContext, restaurant.id, "qrCodes", "create");

    // 3. Validate business rules by type
    if (data.type === "table") {
        if (!data.tableId) {
            throw new Error(
                "tableId é obrigatório para QR codes do tipo 'table'",
            );
        }

        // Validate that table belongs to restaurant
        await validateTableOwnershipUseCase(data.tableId, restaurant.id);

        // Check if active QR code already exists for this table
        const existingQRCode = await QRCodeRepository.findByTableId(
            data.tableId,
        );
        if (existingQRCode?.isActive) {
            throw new Error(
                "This table already has an active QR code. Deactivate the previous one before creating a new one.",
            );
        }
    }

    // 4. Gerar código único (UUID-based)
    const code = crypto.randomUUID();

    // 5. Gerar URL do QR code
    const url = `https://app.pixeat.com/menu/${restaurant.slug}?qr=${code}`;

    // 6. Criar QR code
    const qrCode = await QRCodeRepository.create({
        restaurantId: restaurant.id,
        tableId: data.tableId || null,
        code,
        type: data.type,
        url,
        imageUrl: null, // Geração de imagem pode ser implementada futuramente
        metadata: data.metadata || null,
        scanCount: 0,
        lastScannedAt: null,
        isActive: true,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
    });

    // 7. Register creation audit log
    await logAuditEvent({
        restaurantId: restaurant.id,
        userId: authContext.userId,
        action: "create",
        entityType: "qrCodes",
        entityId: qrCode.id,
        changes: {
            type: qrCode.type,
            tableId: qrCode.tableId,
            code: qrCode.code,
            url: qrCode.url,
            isActive: qrCode.isActive,
            expiresAt: qrCode.expiresAt,
            metadata: qrCode.metadata,
        },
    });

    return qrCode;
};
