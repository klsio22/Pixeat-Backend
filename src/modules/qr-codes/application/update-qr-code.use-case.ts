import type { SessionAuthObject } from "elysia-clerk";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { QRCode } from "../domain/qr-code.entity";
import { QRCodeRepository } from "../infra/qr-code.repository";
import type { UpdateQRCodeInput } from "./qr-code.dto";

/**
 * Update QR Code Use Case
 *
 * Responsibilities:
 * 1. Validate authentication and permissions
 * 2. Fetch active restaurant
 * 3. Fetch QR code and validate ownership
 * 4. Update allowed fields
 *
 * Business rules:
 * - Requires authentication and qrCodes.update permission
 * - QR code must belong to active restaurant
 * - Only isActive, metadata and expiresAt can be updated
 * - code, restaurantId, type cannot be changed
 *
 * @param authContext Authentication context
 * @param id QR code ID
 * @param data Data to update
 * @returns Updated QR code
 * @throws NotFoundError if QR code doesn't exist
 * @throws Error if validations fail
 */
export const updateQRCodeUseCase = async (
    authContext: SessionAuthObject,
    id: string,
    data: UpdateQRCodeInput,
): Promise<QRCode> => {
    // 1. Validar restaurante ativo
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Validar permissões
    await requirePermission(authContext, restaurant.id, "qrCodes", "update");

    // 3. Buscar QR code e validar ownership
    const qrCode = await QRCodeRepository.findById(id);

    if (!qrCode) {
        throw new NotFoundError("QR code");
    }

    if (qrCode.restaurantId !== restaurant.id) {
        throw new Error("QR code does not belong to this restaurant");
    }

    // 4. Atualizar QR code
    const updateData: Partial<QRCode> = {};

    if (data.isActive !== undefined) {
        updateData.isActive = data.isActive;
    }

    if (data.metadata !== undefined) {
        updateData.metadata = data.metadata;
    }

    if (data.expiresAt !== undefined) {
        updateData.expiresAt = data.expiresAt ? new Date(data.expiresAt) : null;
    }

    const updatedQRCode = await QRCodeRepository.update(id, updateData);

    // 5. Register update audit log
    await logAuditEvent({
        restaurantId: restaurant.id,
        userId: authContext.userId,
        action: "update",
        entityType: "qrCodes",
        entityId: id,
        changes: updateData,
        metadata: {
            previousValues: {
                isActive: qrCode.isActive,
                metadata: qrCode.metadata,
                expiresAt: qrCode.expiresAt,
            },
        },
    });

    return updatedQRCode;
};
