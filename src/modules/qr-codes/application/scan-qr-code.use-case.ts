import { NotFoundError } from "@/modules/shared/infra/errors";
import { QRCodeRepository } from "../infra/qr-code.repository";
import type { ScanQRCodeResult } from "./qr-code.dto";

/**
 * Scan QR Code Use Case (Public - No Auth Required)
 *
 * Responsibilities:
 * 1. Fetch QR code by unique code
 * 2. Validate if QR code exists and is active
 * 3. Check if not expired
 * 4. Increment scan counter (async tracking)
 * 5. Update last scan timestamp
 * 6. Return restaurant information for redirect
 *
 * Business rules:
 * - QR code must exist
 * - QR code must be active (isActive = true)
 * - QR code cannot be expired (if expiresAt defined)
 * - Scan tracking is mandatory for analytics
 * - Endpoint is public - client doesn't need to be authenticated
 *
 * Client flow:
 * 1. Client scans physical QR at table/order slip
 * 2. App redirects to GET /qr/{code}/scan
 * 3. Use case returns restaurant data
 * 4. Frontend redirects to digital menu
 * 5. Client browses menu and places order
 *
 * @param code Unique QR code
 * @returns Information for menu redirect
 * @throws NotFoundError if QR code doesn't exist
 * @throws Error if QR code is inactive or expired
 */
export const scanQRCodeUseCase = async (
    code: string,
): Promise<ScanQRCodeResult> => {
    // 1. Buscar QR code pelo código único com dados do restaurante e mesa
    const qrCode = await QRCodeRepository.findByCodeWithRestaurant(code);

    if (!qrCode) {
        throw new NotFoundError("QR code not found");
    }

    // 2. Validar se está ativo
    if (!qrCode.isActive) {
        throw new Error(
            "Este QR code está desativado. Entre em contato com o restaurante.",
        );
    }

    // 3. Validate if not expired (order slips can have expiration)
    if (qrCode.expiresAt) {
        const expirationDate = new Date(qrCode.expiresAt);
        const now = new Date();

        if (expirationDate < now) {
            throw new Error("Este QR code expirou. Solicite uma nova comanda.");
        }
    }

    // 4. Incrementar contador de scans (tracking assíncrono - fire and forget)
    // Doesn't block client response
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
