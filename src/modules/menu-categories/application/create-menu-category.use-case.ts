import type { SessionAuthObject } from "elysia-clerk";
import { MenuCategoryRepository } from "@/modules/menu-categories/infra/menu-category.repository";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { MenuCategory } from "../domain/menu-category.entity";
import type { CreateMenuCategoryInput } from "./menu-category.dto";

/**
 * Use case para criar uma nova categoria de menu
 *
 * Este use case é responsável por:
 * 1. Validar organização ativa e buscar restaurante
 * 2. Validar permissões (menuCategories.create)
 * 3. Validar que o nome da categoria é único no restaurante
 * 4. Criar a categoria no banco de dados
 *
 * Regras de negócio:
 * - Nome da categoria deve ser único por restaurante (constraint no DB)
 * - displayOrder padrão é 0 (gerenciado manualmente pelo cliente)
 * - Categoria é criada como ativa (isActive = true)
 *
 * @param authContext Contexto de autenticação com orgId
 * @param data Dados da categoria a ser criada
 * @returns Promise<MenuCategory> Categoria criada
 * @throws OrganizationError se não houver organização ativa
 * @throws NotFoundError se restaurante não for encontrado
 * @throws PermissionError se usuário não tiver permissão
 * @throws Error se nome da categoria já existir
 */
export const createMenuCategoryUseCase = async (
    authContext: SessionAuthObject,
    data: CreateMenuCategoryInput,
): Promise<MenuCategory> => {
    // Validar organização ativa e buscar restaurante
    const restaurant = await getActiveRestaurant(authContext);

    // Validar permissões
    await requirePermission(
        authContext,
        restaurant.id,
        "menuCategories",
        "create",
    );

    // Verificar se já existe categoria com esse nome no restaurante
    const existingCategory = await MenuCategoryRepository.findByName(
        restaurant.id,
        data.name,
    );

    if (existingCategory) {
        throw new Error(
            `Category with name "${data.name}" already exists in this restaurant`,
        );
    }

    // Criar categoria
    const category = await MenuCategoryRepository.create({
        restaurantId: restaurant.id,
        name: data.name,
        description: data.description ?? null,
        imageUrl: data.imageUrl ?? null,
        displayOrder: data.displayOrder ?? 0,
        isActive: true,
    });

    // Registrar auditoria de criação
    await logAuditEvent({
        restaurantId: restaurant.id,
        userId: authContext.userId,
        action: "create",
        entityType: "menu_categories",
        entityId: category.id,
        changes: {
            name: category.name,
            description: category.description,
            displayOrder: category.displayOrder,
        },
    });

    return category;
};
