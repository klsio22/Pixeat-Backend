import { and, asc, count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/connection";
import { menuItems } from "@/db/schemas/menuItems";
import type { MenuItem } from "../domain/menu-item.entity";
import type {
    IMenuItemRepository,
    ListMenuItemsFilters,
} from "../domain/menu-item.repository";

/**
 * Implementação do Repositório de Itens de Menu usando Drizzle ORM
 * 
 * Nota: Este repositório trabalha com priceInCents (inteiro) no banco de dados,
 * mas a API retorna price em reais (decimal) para facilitar o uso pelo frontend.
 */
class MenuItemRepositoryImpl implements IMenuItemRepository {
    async findById(id: string): Promise<MenuItem | null> {
        const result = await db
            .select()
            .from(menuItems)
            .where(eq(menuItems.id, id))
            .limit(1);

        if (!result || result.length === 0) return null;

        return this.mapToEntity(result[0]);
    }

    async findByRestaurantId(
        restaurantId: string,
        pagination: { page: number; limit: number },
        filters?: ListMenuItemsFilters,
    ): Promise<{
        data: MenuItem[];
        meta: { total: number; page: number; limit: number; totalPages: number };
    }> {
        const { page, limit } = pagination;
        const offset = (page - 1) * limit;
        const conditions = [eq(menuItems.restaurantId, restaurantId)];

        // Apply filters
        if (filters?.categoryId) {
            conditions.push(eq(menuItems.categoryId, filters.categoryId));
        }
        if (filters?.isAvailable !== undefined) {
            conditions.push(eq(menuItems.isAvailable, filters.isAvailable));
        }
        if (filters?.isFeatured !== undefined) {
            conditions.push(eq(menuItems.isFeatured, filters.isFeatured));
        }
        if (filters?.isActive !== undefined) {
            conditions.push(eq(menuItems.isActive, filters.isActive));
        }
        if (filters?.name) {
            conditions.push(sql`${menuItems.name} ILIKE ${`%${filters.name}%`}`);
        }
        if (filters?.minPrice !== undefined) {
            const minPriceInCents = Math.round(filters.minPrice * 100);
            conditions.push(
                sql`${menuItems.priceInCents} >= ${minPriceInCents}`,
            );
        }
        if (filters?.maxPrice !== undefined) {
            const maxPriceInCents = Math.round(filters.maxPrice * 100);
            conditions.push(
                sql`${menuItems.priceInCents} <= ${maxPriceInCents}`,
            );
        }

        // Get total count
        const total = await this.countByRestaurantId(restaurantId, filters);

        // Get paginated data
        const result = await db
            .select()
            .from(menuItems)
            .where(and(...conditions))
            .orderBy(
                asc(menuItems.displayOrder),
                desc(menuItems.isFeatured),
                asc(menuItems.name),
            )
            .limit(limit)
            .offset(offset);

        return {
            data: result.map((item) => this.mapToEntity(item)),
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    async findByCategoryId(
        categoryId: string,
        pagination: { page: number; limit: number },
    ): Promise<MenuItem[]> {
        const { page, limit } = pagination;
        const offset = (page - 1) * limit;

        const result = await db
            .select()
            .from(menuItems)
            .where(eq(menuItems.categoryId, categoryId))
            .orderBy(
                asc(menuItems.displayOrder),
                desc(menuItems.isFeatured),
                asc(menuItems.name),
            )
            .limit(limit)
            .offset(offset);

        return result.map((item) => this.mapToEntity(item));
    }

    async create(data: Partial<MenuItem>): Promise<MenuItem> {
        const result = await db
            .insert(menuItems)
            .values(data as typeof menuItems.$inferInsert)
            .returning();

        if (!result || !result[0]) {
            throw new Error("Failed to create menu item");
        }

        return this.mapToEntity(result[0]);
    }

    async update(id: string, data: Partial<MenuItem>): Promise<MenuItem> {
        const result = await db
            .update(menuItems)
            .set({ ...data, updatedAt: new Date() })
            .where(eq(menuItems.id, id))
            .returning();

        if (!result || !result[0]) {
            throw new Error("Menu item not found");
        }

        return this.mapToEntity(result[0]);
    }

    async delete(id: string): Promise<boolean> {
        const result = await db
            .delete(menuItems)
            .where(eq(menuItems.id, id))
            .returning();

        return result.length > 0;
    }

    async countByRestaurantId(
        restaurantId: string,
        filters?: ListMenuItemsFilters,
    ): Promise<number> {
        const conditions = [eq(menuItems.restaurantId, restaurantId)];

        // Apply filters
        if (filters?.categoryId) {
            conditions.push(eq(menuItems.categoryId, filters.categoryId));
        }
        if (filters?.isAvailable !== undefined) {
            conditions.push(eq(menuItems.isAvailable, filters.isAvailable));
        }
        if (filters?.isFeatured !== undefined) {
            conditions.push(eq(menuItems.isFeatured, filters.isFeatured));
        }
        if (filters?.isActive !== undefined) {
            conditions.push(eq(menuItems.isActive, filters.isActive));
        }
        if (filters?.name) {
            conditions.push(sql`${menuItems.name} ILIKE ${`%${filters.name}%`}`);
        }
        if (filters?.minPrice !== undefined) {
            const minPriceInCents = Math.round(filters.minPrice * 100);
            conditions.push(
                sql`${menuItems.priceInCents} >= ${minPriceInCents}`,
            );
        }
        if (filters?.maxPrice !== undefined) {
            const maxPriceInCents = Math.round(filters.maxPrice * 100);
            conditions.push(
                sql`${menuItems.priceInCents} <= ${maxPriceInCents}`,
            );
        }

        const result = await db
            .select({ count: count() })
            .from(menuItems)
            .where(and(...conditions));

        return result[0]?.count ?? 0;
    }

    async countByCategoryId(categoryId: string): Promise<number> {
        const result = await db
            .select({ count: count() })
            .from(menuItems)
            .where(eq(menuItems.categoryId, categoryId));

        return result[0]?.count ?? 0;
    }

    /**
     * Mapeia linha do banco de dados para entidade MenuItem
     * Converte priceInCents (integer) para price (decimal em reais) para uso na API
     */
    private mapToEntity(
        row: Record<string, unknown> & { priceInCents: number },
    ): MenuItem {
        return {
            ...row,
            priceInCents: row.priceInCents,
        } as MenuItem;
    }
}

export const MenuItemRepository = new MenuItemRepositoryImpl();
