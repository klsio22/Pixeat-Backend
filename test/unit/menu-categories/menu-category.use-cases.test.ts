/**
 * Unit Tests: Menu Category Use Cases
 *
 * Tests REAL use cases with mocked dependencies using Bun's mock.module().
 */

import { beforeEach, describe, expect, test } from "bun:test";
import { f, setupUseCaseTest } from "../../helpers/test-utils";

// Setup mocks BEFORE importing use cases
const t = setupUseCaseTest();

describe("Menu Category Use Cases", () => {
  beforeEach(() => {
    t.reset();
  });

  describe("createMenuCategoryUseCase", () => {
    test("creates category successfully", async () => {
      const restaurant = f.restaurant();
      const categoryData = { name: "Entradas", displayOrder: 0 };
      const createdCategory = f.menuCategory({
        ...categoryData,
        restaurantId: restaurant.id,
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuCategory.findByName.mockResolvedValue(null);
      t.mock.menuCategory.create.mockResolvedValue(createdCategory);

      const { createMenuCategoryUseCase } = await import(
        "../../../src/modules/menu-categories/application/create-menu-category.use-case"
      );

      const result = await createMenuCategoryUseCase(
        t.auth.admin(),
        categoryData,
      );

      expect(result.name).toBe(categoryData.name);
      expect(result.restaurantId).toBe(restaurant.id);
      expect(t.mock.menuCategory.create.calls.length).toBeGreaterThan(0);
    });

    test("creates category with description", async () => {
      const restaurant = f.restaurant();
      const categoryData = {
        name: "Pratos Principais",
        description: "Delicious main courses",
        displayOrder: 1,
      };
      const createdCategory = f.menuCategory({
        ...categoryData,
        restaurantId: restaurant.id,
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuCategory.findByName.mockResolvedValue(null);
      t.mock.menuCategory.create.mockResolvedValue(createdCategory);

      const { createMenuCategoryUseCase } = await import(
        "../../../src/modules/menu-categories/application/create-menu-category.use-case"
      );

      const result = await createMenuCategoryUseCase(
        t.auth.admin(),
        categoryData,
      );

      expect(result.description).toBe(categoryData.description);
    });

    test("throws when category name already exists", async () => {
      const restaurant = f.restaurant();
      const existingCategory = f.menuCategory({
        name: "Entradas",
        restaurantId: restaurant.id,
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuCategory.findByName.mockResolvedValue(existingCategory);

      const { createMenuCategoryUseCase } = await import(
        "../../../src/modules/menu-categories/application/create-menu-category.use-case"
      );

      expect(
        createMenuCategoryUseCase(t.auth.admin(), {
          name: "Entradas",
          displayOrder: 0,
        })
      ).rejects.toThrow(/already exists/i);
    });

    test("checks permissions before creating", async () => {
      const restaurant = f.restaurant();
      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.permissions.require.mockRejectedValue(
        new Error("Permission denied"),
      );

      const { createMenuCategoryUseCase } = await import(
        "../../../src/modules/menu-categories/application/create-menu-category.use-case"
      );

      expect(
        createMenuCategoryUseCase(t.auth.member(), {
          name: "Test",
          displayOrder: 0,
        })
      ).rejects.toThrow(/permission/i);
    });

    test("logs audit event after creation", async () => {
      const restaurant = f.restaurant();
      const createdCategory = f.menuCategory({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuCategory.findByName.mockResolvedValue(null);
      t.mock.menuCategory.create.mockResolvedValue(createdCategory);

      const { createMenuCategoryUseCase } = await import(
        "../../../src/modules/menu-categories/application/create-menu-category.use-case"
      );

      await createMenuCategoryUseCase(t.auth.admin(), {
        name: "Test",
        displayOrder: 0,
      });

      expect(t.mock.audit.log.calls.length).toBeGreaterThan(0);
      const auditCall = t.mock.audit.log.calls[0]?.[0] as {
        action: string;
        entityType: string;
      };
      expect(auditCall.action).toBe("create");
      expect(auditCall.entityType).toBe("menuCategories");
    });
  });

  describe("updateMenuCategoryUseCase", () => {
    test("updates category successfully", async () => {
      const restaurant = f.restaurant();
      const category = f.menuCategory({
        name: "Old Name",
        restaurantId: restaurant.id,
      });
      const updatedCategory = { ...category, name: "New Name" };

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuCategory.findById.mockResolvedValue(category);
      t.mock.menuCategory.findByName.mockResolvedValue(null);
      t.mock.menuCategory.update.mockResolvedValue(updatedCategory);

      const { updateMenuCategoryUseCase } = await import(
        "../../../src/modules/menu-categories/application/update-menu-category.use-case"
      );

      const result = await updateMenuCategoryUseCase(
        t.auth.admin(),
        category.id,
        {
          name: "New Name",
        },
      );

      expect(result.name).toBe("New Name");
    });

    test("throws when category not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuCategory.findById.mockResolvedValue(null);

      const { updateMenuCategoryUseCase } = await import(
        "../../../src/modules/menu-categories/application/update-menu-category.use-case"
      );

      expect(
        updateMenuCategoryUseCase(t.auth.admin(), f.id(), { name: "Test" })
      ).rejects.toThrow(/category/i);
    });

    test("prevents duplicate category names", async () => {
      const restaurant = f.restaurant();
      const category = f.menuCategory({
        name: "Current",
        restaurantId: restaurant.id,
      });
      const existingCategory = f.menuCategory({
        name: "Existing",
        restaurantId: restaurant.id,
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuCategory.findById.mockResolvedValue(category);
      t.mock.menuCategory.findByName.mockResolvedValue(existingCategory);

      const { updateMenuCategoryUseCase } = await import(
        "../../../src/modules/menu-categories/application/update-menu-category.use-case"
      );

      expect(
        updateMenuCategoryUseCase(t.auth.admin(), category.id, {
          name: "Existing",
        })
      ).rejects.toThrow(/already exists/i);
    });
  });

  describe("deleteMenuCategoryUseCase", () => {
    test("deletes category successfully", async () => {
      const restaurant = f.restaurant();
      const category = f.menuCategory({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuCategory.findById.mockResolvedValue(category);
      t.mock.menuCategory.delete.mockResolvedValue(true);

      const { deleteMenuCategoryUseCase } = await import(
        "../../../src/modules/menu-categories/application/delete-menu-category.use-case"
      );

      // deleteMenuCategoryUseCase returns void
      await deleteMenuCategoryUseCase(t.auth.admin(), category.id);

      expect(t.mock.menuCategory.delete.calls.length).toBeGreaterThan(0);
    });

    test("throws when category not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuCategory.findById.mockResolvedValue(null);

      const { deleteMenuCategoryUseCase } = await import(
        "../../../src/modules/menu-categories/application/delete-menu-category.use-case"
      );

      expect(
        deleteMenuCategoryUseCase(t.auth.admin(), f.id())
      ).rejects.toThrow(/category/i);
    });
  });

  describe("listMenuCategoriesUseCase", () => {
    test("returns paginated categories", async () => {
      const restaurant = f.restaurant();
      const categories = f.many(f.menuCategory, 5, {
        restaurantId: restaurant.id,
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuCategory.findByRestaurantId.mockResolvedValue(categories);
      t.mock.menuCategory.count.mockResolvedValue(5);

      const { listMenuCategoriesUseCase } = await import(
        "../../../src/modules/menu-categories/application/list-menu-categories.use-case"
      );

      const result = await listMenuCategoriesUseCase(t.auth.admin(), {
        page: 1,
        limit: 10,
      });

      expect(result.data).toHaveLength(5);
      expect(result.meta.total).toBe(5);
    });

    test("returns empty array when no categories", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuCategory.findByRestaurantId.mockResolvedValue([]);
      t.mock.menuCategory.count.mockResolvedValue(0);

      const { listMenuCategoriesUseCase } = await import(
        "../../../src/modules/menu-categories/application/list-menu-categories.use-case"
      );

      const result = await listMenuCategoriesUseCase(t.auth.admin(), {
        page: 1,
        limit: 10,
      });

      expect(result.data).toHaveLength(0);
      expect(result.meta.total).toBe(0);
    });
  });

  describe("getMenuCategoryUseCase", () => {
    test("returns category by id", async () => {
      const restaurant = f.restaurant();
      const category = f.menuCategory({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuCategory.findById.mockResolvedValue(category);

      const { getMenuCategoryUseCase } = await import(
        "../../../src/modules/menu-categories/application/get-menu-category.use-case"
      );

      const result = await getMenuCategoryUseCase(t.auth.admin(), category.id);

      expect(result.id).toBe(category.id);
      expect(result.name).toBe(category.name);
    });

    test("throws when category not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuCategory.findById.mockResolvedValue(null);

      const { getMenuCategoryUseCase } = await import(
        "../../../src/modules/menu-categories/application/get-menu-category.use-case"
      );

      expect(
        getMenuCategoryUseCase(t.auth.admin(), f.id())
      ).rejects.toThrow(/category/i);
    });
  });

  describe("validateCategoryOwnershipUseCase", () => {
    test("returns category when ownership valid", async () => {
      const restaurantId = f.id();
      const category = f.menuCategory({ restaurantId });

      t.mock.menuCategory.findById.mockResolvedValue(category);

      const { validateCategoryOwnershipUseCase } = await import(
        "../../../src/modules/menu-categories/application/validate-category-ownership.use-case"
      );

      const result = await validateCategoryOwnershipUseCase(
        category.id,
        restaurantId,
      );

      expect(result.id).toBe(category.id);
    });

    test("throws when category not found", async () => {
      t.mock.menuCategory.findById.mockResolvedValue(null);

      const { validateCategoryOwnershipUseCase } = await import(
        "../../../src/modules/menu-categories/application/validate-category-ownership.use-case"
      );

      expect(
        validateCategoryOwnershipUseCase(f.id(), f.id())
      ).rejects.toThrow(/category/i);
    });

    test("throws when category belongs to different restaurant", async () => {
      const category = f.menuCategory({ restaurantId: f.id() });
      const differentRestaurantId = f.id();

      t.mock.menuCategory.findById.mockResolvedValue(category);

      const { validateCategoryOwnershipUseCase } = await import(
        "../../../src/modules/menu-categories/application/validate-category-ownership.use-case"
      );

      expect(
        validateCategoryOwnershipUseCase(category.id, differentRestaurantId)
      ).rejects.toThrow(/does not belong/i);
    });
  });
});
