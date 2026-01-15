import type { SessionAuthObject } from "elysia-clerk";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { QRCodeRepository } from "../infra/qr-code.repository";
import type {
    ListQRCodesFilters,
    ListQRCodesPagination,
    ListQRCodesResult,
} from "./qr-code.dto";

/**
 * List QR Codes Use Case
 *
 * Responsibilities:
 * 1. Validate authentication and permissions
 * 2. Fetch active restaurant
 * 3. List QR codes with pagination and filters
 * 4. Return paginated result
 *
 * Business rules:
 * - Requires authentication
 * - User must be linked to a restaurant
 * - Default pagination: page=1, limit=10
 * - Optional filters: type, tableId, isActive
 *
 * @param authContext Authentication context
 * @param pagination Pagination parameters
 * @param filters Optional filters
 * @returns Paginated result with QR codes
 */
export const listQRCodesUseCase = async (
    authContext: SessionAuthObject,
    pagination?: ListQRCodesPagination,
    filters?: ListQRCodesFilters,
): Promise<ListQRCodesResult> => {
    // 1. Validar restaurante ativo
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Aplicar valores padrão para paginação
    const page = pagination?.page ?? 1;
    const limit = Math.min(pagination?.limit ?? 10, 100);

    // 3. Buscar QR codes com paginação e filtros
    const [data, total] = await Promise.all([
        QRCodeRepository.findByRestaurantId(
            restaurant.id,
            page,
            limit,
            filters,
        ),
        QRCodeRepository.count(restaurant.id, filters),
    ]);

    // 4. Retornar resultado paginado
    return {
        data,
        meta: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        },
    };
};
