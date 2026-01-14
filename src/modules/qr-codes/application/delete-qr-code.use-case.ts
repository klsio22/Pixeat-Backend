import type { SessionAuthObject } from "elysia-clerk";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { QRCodeRepository } from "../infra/qr-code.repository";

/**
 * Delete QR Code Use Case
 *
 * Responsabilidades:
 * 1. Validar autenticação e permissões
 * 2. Buscar restaurante ativo
 * 3. Buscar QR code e validar ownership
 * 4. Deletar QR code (hard delete)
 *
 * Regras de negócio:
 * - Requer autenticação e permissão qrCodes.delete
 * - QR code deve pertencer ao restaurante ativo
 * - Hard delete (remoção permanente)
 * - Database já trata related orders (qrCodeId nullable)
 *
 * @param authContext Contexto de autenticação
 * @param id ID do QR code a deletar
 * @returns true se deletado com sucesso
 * @throws NotFoundError se QR code não existe
 * @throws Error se validações falharem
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
        throw new Error("QR code não pertence a este restaurante");
    }

    // 4. Deletar QR code
    const deleted = await QRCodeRepository.delete(id);

    return deleted;
};
