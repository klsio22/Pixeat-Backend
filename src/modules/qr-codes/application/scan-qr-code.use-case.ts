import { NotFoundError } from "@/modules/shared/infra/errors";
import { QRCodeRepository } from "../infra/qr-code.repository";
import type { ScanQRCodeResult } from "./qr-code.dto";

/**
 * Scan QR Code Use Case (Public - No Auth Required)
 *
 * Responsabilidades:
 * 1. Buscar QR code pelo código único
 * 2. Validar se QR code existe e está ativo
 * 3. Verificar se não está expirado
 * 4. Incrementar contador de scans (tracking assíncrono)
 * 5. Atualizar timestamp de último scan
 * 6. Retornar informações do restaurante para redirecionamento
 *
 * Regras de negócio:
 * - QR code deve existir
 * - QR code deve estar ativo (isActive = true)
 * - QR code não pode estar expirado (se expiresAt definido)
 * - Scan tracking é obrigatório para analytics
 * - Endpoint é público - cliente não precisa estar autenticado
 *
 * Fluxo do cliente:
 * 1. Cliente escaneia QR físico na mesa/comanda
 * 2. App redireciona para GET /qr/{code}/scan
 * 3. Use case retorna dados do restaurante
 * 4. Frontend redireciona para menu digital
 * 5. Cliente navega no menu e faz pedido
 *
 * @param code Código único do QR code
 * @returns Informações para redirecionamento ao menu
 * @throws NotFoundError se QR code não existe
 * @throws Error se QR code inativo ou expirado
 */
export const scanQRCodeUseCase = async (
    code: string,
): Promise<ScanQRCodeResult> => {
    // 1. Buscar QR code pelo código único com dados do restaurante e mesa
    const qrCode = await QRCodeRepository.findByCodeWithRestaurant(code);

    if (!qrCode) {
        throw new NotFoundError("QR code");
    }

    // 2. Validar se está ativo
    if (!qrCode.isActive) {
        throw new Error(
            "Este QR code está desativado. Entre em contato com o restaurante.",
        );
    }

    // 3. Validar se não está expirado (comandas podem ter expiração)
    if (qrCode.expiresAt) {
        const expirationDate = new Date(qrCode.expiresAt);
        const now = new Date();

        if (expirationDate < now) {
            throw new Error("Este QR code expirou. Solicite uma nova comanda.");
        }
    }

    // 4. Incrementar contador de scans (tracking assíncrono - fire and forget)
    // Não bloqueia a resposta do cliente
    QRCodeRepository.incrementScanCount(qrCode.id).catch((error) => {
        console.error("Failed to increment scan count for QR code:", qrCode.id, error);
    });

    // 5. Construir URL do menu digital
    const menuUrl = `https://app.pixeat.com/menu/${qrCode.restaurant.slug}?qr=${code}`;

    // 6. Retornar dados para redirecionamento
    return {
        qrCodeId: qrCode.id,
        restaurantId: qrCode.restaurantId,
        restaurantSlug: qrCode.restaurant.slug,
        restaurantName: qrCode.restaurant.name,
        tableId: qrCode.tableId,
        tableNumber: qrCode.table?.number || null,
        type: qrCode.type as "table" | "comanda" | "takeout",
        menuUrl,
    };
};
