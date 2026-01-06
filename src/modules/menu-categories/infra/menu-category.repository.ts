import { and, asc, count, eq, sql } from "drizzle-orm";
import { db } from "@/db/connection";
import { menuCategories } from "@/db/schemas/menuCategories";
import type { MenuCategory } from "../domain/menu-category.entity";
import type { IMenuCategoryRepository } from "../domain/menu-category.repository";

/**
 * Implementação do repositório de Menu Categories usando Drizzle ORM
 */
class MenuCategoryRepositoryImpl implements IMenuCategoryRepository {
    async findById(id: string): Promise<MenuCategory | null> {
        const result = await db
            .select()
            .from(menuCategories)
            .where(eq(menuCategories.id, id))
            .limit(1);

        if (!result || result.length === 0) return null;

        return result[0] as MenuCategory;
    }

    async findByRestaurantId(
        restaurantId: string,
        page: number,
        limit: number,
        filters?: {
            isActive?: boolean;
            name?: string;
        },
    ): Promise<MenuCategory[]> {
        const offset = (page - 1) * limit;

        const conditions = [eq(menuCategories.restaurantId, restaurantId)];

        if (filters?.isActive !== undefined) {
            conditions.push(eq(menuCategories.isActive, filters.isActive));
        }

        if (filters?.name) {
            conditions.push(sql`${menuCategories.name} ILIKE ${`%${filters.name}%`}`);
        }

        const result = await db
            .select()
            .from(menuCategories)
            .where(and(...conditions))
            .orderBy(asc(menuCategories.displayOrder), asc(menuCategories.name))
            .limit(limit)
            .offset(offset);

        return result as MenuCategory[];
    }

    async findByName(
        restaurantId: string,
        name: string,
    ): Promise<MenuCategory | null> {
        const result = await db
            .select()
            .from(menuCategories)
            .where(
                and(
                    eq(menuCategories.restaurantId, restaurantId),
                    eq(menuCategories.name, name),
                ),
            )
            .limit(1);

        if (!result || result.length === 0) return null;

        return result[0] as MenuCategory;
    }

    async count(
        restaurantId: string,
        filters?: {
            isActive?: boolean;
            name?: string;
        },
    ): Promise<number> {
        const conditions = [eq(menuCategories.restaurantId, restaurantId)];

        if (filters?.isActive !== undefined) {
            conditions.push(eq(menuCategories.isActive, filters.isActive));
        }

        if (filters?.name) {
            conditions.push(sql`${menuCategories.name} ILIKE ${`%${filters.name}%`}`);
        }

        const result = await db
            .select({ count: count() })
            .from(menuCategories)
            .where(and(...conditions));

        return result[0]?.count ?? 0;
    }

    async create(
        data: Omit<MenuCategory, "id" | "createdAt" | "updatedAt">,
    ): Promise<MenuCategory> {
        const result = await db
            .insert(menuCategories)
            .values({
                restaurantId: data.restaurantId,
                name: data.name,
                description: data.description,
                imageUrl: data.imageUrl,
                displayOrder: data.displayOrder,
                isActive: data.isActive,
            })
            .returning();

        if (!result || !result[0]) {
            throw new Error("Failed to create menu category");
        }

        return result[0] as MenuCategory;
    }

    async update(
        id: string,
        data: Partial<Omit<MenuCategory, "id" | "restaurantId" | "createdAt">>,
    ): Promise<MenuCategory> {
        const result = await db
            .update(menuCategories)
            .set({
                ...data,
                updatedAt: new Date(),
            })
            .where(eq(menuCategories.id, id))
            .returning();

        if (!result || !result[0]) {
            throw new Error("Menu category not found");
        }

        return result[0] as MenuCategory;
    }

    async updateDisplayOrder(
        id: string,
        displayOrder: number,
    ): Promise<MenuCategory> {
        const result = await db
            .update(menuCategories)
            .set({
                displayOrder,
                updatedAt: new Date(),
            })
            .where(eq(menuCategories.id, id))
            .returning();

        if (!result || !result[0]) {
            throw new Error("Menu category not found");
        }

        return result[0] as MenuCategory;
    }

    async delete(id: string): Promise<boolean> {
        const result = await db
            .delete(menuCategories)
            .where(eq(menuCategories.id, id))
            .returning();

        return result.length > 0;
    }
}

export const MenuCategoryRepository = new MenuCategoryRepositoryImpl();
