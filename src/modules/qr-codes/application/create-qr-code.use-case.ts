import type { SessionAuthObject } from "elysia-clerk";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { validateTableOwnershipUseCase } from "@/modules/tables/application";
import type { QRCode } from "../domain/qr-code.entity";
import { QRCodeRepository } from "../infra/qr-code.repository";
import type { CreateQRCodeInput } from "./qr-code.dto";

/**
 * Create QR Code Use Case
 *
 * Responsabilidades:
 * 1. Validar autenticação e permissões
 * 2. Buscar restaurante ativo
 * 3. Validar tableId ownership (se fornecido)
 * 4. Validar regras de negócio (table deve ter tableId)
 * 5. Gerar código único
 * 6. Gerar URL do QR code
 * 7. Criar QR code no banco
 *
 * Regras de negócio:
 * - Requer autenticação e permissão qrCodes.create
 * - type='table' deve ter tableId definido
 * - tableId deve pertencer ao restaurante
 * - code deve ser único (UUID)
 * - URL segue padrão: /menu/{slug}?qr={code}
 *
 * @param authContext Contexto de autenticação
 * @param data Dados do QR code a ser criado
 * @returns QR code criado
 * @throws Error se validações falharem
 */
export const createQRCodeUseCase = async (
    authContext: SessionAuthObject,
    data: CreateQRCodeInput,
): Promise<QRCode> => {
    // 1. Validar restaurante ativo
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Validar permissões
    await requirePermission(authContext, restaurant.id, "qrCodes", "create");

    // 3. Validar regras de negócio por tipo
    if (data.type === "table") {
        if (!data.tableId) {
            throw new Error("tableId é obrigatório para QR codes do tipo 'table'");
        }

        // Validar que a mesa pertence ao restaurante
        await validateTableOwnershipUseCase(data.tableId, restaurant.id);

        // Verificar se já existe QR code ativo para esta mesa
        const existingQRCode = await QRCodeRepository.findByTableId(data.tableId);
        if (existingQRCode?.isActive) {
            throw new Error(
                "Esta mesa já possui um QR code ativo. Desative o anterior antes de criar um novo.",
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

    return qrCode;
};
