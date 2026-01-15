import type { SessionAuthObject } from "elysia-clerk";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { QRCode } from "../domain/qr-code.entity";
import { QRCodeRepository } from "../infra/qr-code.repository";

/**
 * Get QR Code Use Case
 *
 * Responsibilities:
 * 1. Validate authentication
 * 2. Fetch active restaurant
 * 3. Fetch QR code by ID
 * 4. Validate ownership (QR code belongs to restaurant)
 *
 * Business rules:
 * - Requires authentication
 * - QR code must belong to user's active restaurant
 *
 * @param authContext Authentication context
 * @param id QR code ID
 * @returns Found QR code
 * @throws NotFoundError if QR code doesn't exist
 * @throws Error if QR code doesn't belong to restaurant
 */
export const getQRCodeUseCase = async (
    authContext: SessionAuthObject,
    id: string,
): Promise<QRCode> => {
    // 1. Validar restaurante ativo
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Buscar QR code por ID
    const qrCode = await QRCodeRepository.findById(id);

    if (!qrCode) {
        throw new NotFoundError("QR code");
    }

    // 3. Validar ownership
    if (qrCode.restaurantId !== restaurant.id) {
        throw new Error("QR code does not belong to this restaurant");
    }

    return qrCode;
};
