import type { SessionAuthObject } from "elysia-clerk";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { QRCodeRepository } from "../infra/qr-code.repository";

/**
 * Delete QR Code Use Case
 *
 * Responsibilities:
 * 1. Validate authentication and permissions
 * 2. Fetch active restaurant
 * 3. Fetch QR code and validate ownership
 * 4. Delete QR code (hard delete)
 *
 * Business rules:
 * - Requires authentication and qrCodes.delete permission
 * - QR code must belong to active restaurant
 * - Hard delete (permanent removal)
 * - Database already handles related orders (qrCodeId nullable)
 *
 * @param authContext Authentication context
 * @param id QR code ID to delete
 * @returns true if deleted successfully
 * @throws NotFoundError if QR code doesn't exist
 * @throws Error if validations fail
 */
export const deleteQRCodeUseCase = async (
    authContext: SessionAuthObject,
    id: string,
): Promise<boolean> => {
    // 1. Validar restaurante ativo
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Validar permissões
    await requirePermission(authContext, restaurant.id, "qrCodes", "delete");

    // 3. Buscar QR code e validar ownership
    const qrCode = await QRCodeRepository.findById(id);

    if (!qrCode) {
        throw new NotFoundError("QR code");
    }

    if (qrCode.restaurantId !== restaurant.id) {
        throw new Error("QR code does not belong to this restaurant");
    }

    // 4. Deletar QR code
    const deleted = await QRCodeRepository.delete(id);

    // 5. Register deletion audit log
    await logAuditEvent({
        restaurantId: restaurant.id,
        userId: authContext.userId,
        action: "delete",
        entityType: "qrCodes",
        entityId: id,
        changes: {
            code: qrCode.code,
            type: qrCode.type,
            tableId: qrCode.tableId,
            url: qrCode.url,
            isActive: qrCode.isActive,
        },
    });

    return deleted;
};
