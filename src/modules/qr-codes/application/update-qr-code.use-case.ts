import type { SessionAuthObject } from "elysia-clerk";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { QRCode } from "../domain/qr-code.entity";
import { QRCodeRepository } from "../infra/qr-code.repository";
import type { UpdateQRCodeInput } from "./qr-code.dto";

/**
 * Update QR Code Use Case
 *
 * Responsabilidades:
 * 1. Validar autenticação e permissões
 * 2. Buscar restaurante ativo
 * 3. Buscar QR code e validar ownership
 * 4. Atualizar campos permitidos
 *
 * Regras de negócio:
 * - Requer autenticação e permissão qrCodes.update
 * - QR code deve pertencer ao restaurante ativo
 * - Apenas isActive, metadata e expiresAt podem ser atualizados
 * - code, restaurantId, type não podem ser alterados
 *
 * @param authContext Contexto de autenticação
 * @param id ID do QR code
 * @param data Dados para atualizar
 * @returns QR code atualizado
 * @throws NotFoundError se QR code não existe
 * @throws Error se validações falharem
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
        throw new Error("QR code não pertence a este restaurante");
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

    return updatedQRCode;
};
