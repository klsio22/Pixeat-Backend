import type { SessionAuthObject } from "elysia-clerk";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { QRCode } from "../domain/qr-code.entity";
import { QRCodeRepository } from "../infra/qr-code.repository";

/**
 * Get QR Code Use Case
 *
 * Responsabilidades:
 * 1. Validar autenticação
 * 2. Buscar restaurante ativo
 * 3. Buscar QR code por ID
 * 4. Validar ownership (QR code pertence ao restaurante)
 *
 * Regras de negócio:
 * - Requer autenticação
 * - QR code deve pertencer ao restaurante ativo do usuário
 *
 * @param authContext Contexto de autenticação
 * @param id ID do QR code
 * @returns QR code encontrado
 * @throws NotFoundError se QR code não existe
 * @throws Error se QR code não pertence ao restaurante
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
        throw new Error("QR code não pertence a este restaurante");
    }

    return qrCode;
};
