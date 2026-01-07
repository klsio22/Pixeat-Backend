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
            conditions.push(
                sql`CAST(${menuItems.price} AS NUMERIC) >= ${filters.minPrice}`,
            );
        }
        if (filters?.maxPrice !== undefined) {
            conditions.push(
                sql`CAST(${menuItems.price} AS NUMERIC) <= ${filters.maxPrice}`,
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
        const insertData = {
            ...data,
            price: data.price !== undefined ? data.price.toString() : undefined,
        } as typeof menuItems.$inferInsert;

        const result = await db
            .insert(menuItems)
            .values(insertData)
            .returning();

        if (!result || !result[0]) {
            throw new Error("Failed to create menu item");
        }

        return this.mapToEntity(result[0]);
    }

    async update(id: string, data: Partial<MenuItem>): Promise<MenuItem> {
        const updateData = this.mapToDatabase(data);

        const result = await db
            .update(menuItems)
            .set({ ...updateData, updatedAt: new Date() })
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
            conditions.push(
                sql`CAST(${menuItems.price} AS NUMERIC) >= ${filters.minPrice}`,
            );
        }
        if (filters?.maxPrice !== undefined) {
            conditions.push(
                sql`CAST(${menuItems.price} AS NUMERIC) <= ${filters.maxPrice}`,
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
     * Converte price de string (numeric) para number
     */
    private mapToEntity(
        row: Record<string, unknown> & { price: string },
    ): MenuItem {
        return {
            ...row,
            price: Number.parseFloat(row.price),
        } as MenuItem;
    }

    /**
     * Mapeia entidade MenuItem para formato do banco de dados
     * Converte price de number para string (numeric)
     */
    private mapToDatabase(
        data: Partial<MenuItem>,
    ): Record<string, unknown> & { price?: string } {
        const mapped: Record<string, unknown> = { ...data };

        if (data.price !== undefined) {
            mapped.price = data.price.toString();
        }

        return mapped as Record<string, unknown> & { price?: string };
    }
}

export const MenuItemRepository = new MenuItemRepositoryImpl();
