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
 * Responsabilidades:
 * 1. Validar autenticação e permissões
 * 2. Buscar restaurante ativo
 * 3. Listar QR codes com paginação e filtros
 * 4. Retornar resultado paginado
 *
 * Regras de negócio:
 * - Requer autenticação
 * - Usuário precisa estar vinculado a um restaurante
 * - Paginação padrão: page=1, limit=10
 * - Filtros opcionais: type, tableId, isActive
 *
 * @param authContext Contexto de autenticação
 * @param pagination Parâmetros de paginação
 * @param filters Filtros opcionais
 * @returns Resultado paginado com QR codes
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
