/**
 * Unit Tests: Menu Item Use Cases
 *
 * Tests REAL use cases with mocked dependencies using Bun's mock.module().
 */

import { describe, test, expect, beforeEach } from "bun:test";
import { setupUseCaseTest, f } from "../../helpers/test-utils";

// Setup mocks BEFORE importing use cases
const t = setupUseCaseTest();

describe("Menu Item Use Cases", () => {
  beforeEach(() => {
    t.reset();
  });

  describe("createMenuItemUseCase", () => {
    test("creates menu item successfully", async () => {
      const restaurant = f.restaurant();
      const menuItemData = { name: "Pizza Margherita", price: 25.90 };
      const createdItem = f.menuItem({
        ...menuItemData,
        restaurantId: restaurant.id,
        priceInCents: 2590,
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findByRestaurantId.mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 1, totalPages: 0 },
      });
      t.mock.menuItem.create.mockResolvedValue(createdItem);

      const { createMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/create-menu-item.use-case"
      );

      const result = await createMenuItemUseCase(t.auth.admin(), menuItemData);

      expect(result.name).toBe(menuItemData.name);
      expect(result.restaurantId).toBe(restaurant.id);
      expect(t.mock.menuItem.create.calls.length).toBeGreaterThan(0);
    });

    test("creates menu item with category", async () => {
      const restaurant = f.restaurant();
      const category = f.menuCategory({ restaurantId: restaurant.id });
      const menuItemData = { name: "Lasagna", price: 32.00, categoryId: category.id };
      const createdItem = f.menuItem({
        ...menuItemData,
        restaurantId: restaurant.id,
        priceInCents: 3200,
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuCategory.findById.mockResolvedValue(category);
      t.mock.menuItem.findByRestaurantId.mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 1, totalPages: 0 },
      });
      t.mock.menuItem.create.mockResolvedValue(createdItem);

      const { createMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/create-menu-item.use-case"
      );

      const result = await createMenuItemUseCase(t.auth.admin(), menuItemData);

      expect(result.categoryId).toBe(category.id);
    });

    test("throws when category not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuCategory.findById.mockResolvedValue(null);

      const { createMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/create-menu-item.use-case"
      );

      await expect(
        createMenuItemUseCase(t.auth.admin(), {
          name: "Test Item",
          price: 10.00,
          categoryId: f.id(),
        })
      ).rejects.toThrow(/category/i);
    });

    test("throws when category belongs to different restaurant", async () => {
      const restaurant = f.restaurant();
      const otherRestaurantCategory = f.menuCategory({ restaurantId: f.id() });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuCategory.findById.mockResolvedValue(otherRestaurantCategory);

      const { createMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/create-menu-item.use-case"
      );

      await expect(
        createMenuItemUseCase(t.auth.admin(), {
          name: "Test Item",
          price: 10.00,
          categoryId: otherRestaurantCategory.id,
        })
      ).rejects.toThrow(/does not belong/i);
    });

    test("throws when item with same name already exists", async () => {
      const restaurant = f.restaurant();
      const existingItem = f.menuItem({ name: "Duplicate Item", restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findByRestaurantId.mockResolvedValue({
        data: [existingItem],
        meta: { total: 1, page: 1, limit: 1, totalPages: 1 },
      });

      const { createMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/create-menu-item.use-case"
      );

      await expect(
        createMenuItemUseCase(t.auth.admin(), {
          name: "Duplicate Item",
          price: 15.00,
        })
      ).rejects.toThrow(/already exists/i);
    });

    test("checks permissions before creating", async () => {
      const restaurant = f.restaurant();
      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.permissions.require.mockRejectedValue(new Error("Permission denied"));

      const { createMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/create-menu-item.use-case"
      );

      await expect(
        createMenuItemUseCase(t.auth.member(), { name: "Test", price: 10.00 })
      ).rejects.toThrow(/permission/i);
    });

    test("logs audit event after creation", async () => {
      const restaurant = f.restaurant();
      const createdItem = f.menuItem({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findByRestaurantId.mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 1, totalPages: 0 },
      });
      t.mock.menuItem.create.mockResolvedValue(createdItem);

      const { createMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/create-menu-item.use-case"
      );

      await createMenuItemUseCase(t.auth.admin(), { name: "Test", price: 10.00 });

      expect(t.mock.audit.log.calls.length).toBeGreaterThan(0);
    });

    test("converts price from reais to cents", async () => {
      const restaurant = f.restaurant();
      const createdItem = f.menuItem({ restaurantId: restaurant.id, priceInCents: 2599 });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findByRestaurantId.mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 1, totalPages: 0 },
      });
      t.mock.menuItem.create.mockResolvedValue(createdItem);

      const { createMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/create-menu-item.use-case"
      );

      await createMenuItemUseCase(t.auth.admin(), { name: "Test", price: 25.99 });

      const createCall = t.mock.menuItem.create.calls[0];
      expect(createCall).toBeDefined();
      expect((createCall[0] as any).priceInCents).toBe(2599);
    });
  });

  describe("getMenuItemUseCase", () => {
    test("returns menu item by id", async () => {
      const restaurant = f.restaurant();
      const menuItem = f.menuItem({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findById.mockResolvedValue(menuItem);

      const { getMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/get-menu-item.use-case"
      );

      const result = await getMenuItemUseCase(t.auth.admin(), menuItem.id);

      expect(result.id).toBe(menuItem.id);
      expect(result.name).toBe(menuItem.name);
    });

    test("throws when menu item not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findById.mockResolvedValue(null);

      const { getMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/get-menu-item.use-case"
      );

      await expect(getMenuItemUseCase(t.auth.admin(), f.id())).rejects.toThrow(
        /menu item/i
      );
    });

    test("throws when menu item belongs to different restaurant", async () => {
      const restaurant = f.restaurant();
      const otherRestaurantItem = f.menuItem({ restaurantId: f.id() });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findById.mockResolvedValue(otherRestaurantItem);

      const { getMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/get-menu-item.use-case"
      );

      await expect(
        getMenuItemUseCase(t.auth.admin(), otherRestaurantItem.id)
      ).rejects.toThrow(/does not belong/i);
    });
  });

  describe("listMenuItemsUseCase", () => {
    test("returns paginated menu items", async () => {
      const restaurant = f.restaurant();
      const items = f.many(f.menuItem, 3, { restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findByRestaurantId.mockResolvedValue({
        data: items,
        meta: { total: 3, page: 1, limit: 10, totalPages: 1 },
      });

      const { listMenuItemsUseCase } = await import(
        "../../../src/modules/menu-items/application/list-menu-items.use-case"
      );

      const result = await listMenuItemsUseCase(t.auth.admin(), { page: 1, limit: 10 });

      expect(result.data.length).toBe(3);
      expect(result.meta.total).toBe(3);
    });

    test("returns empty array when no menu items", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findByRestaurantId.mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
      });

      const { listMenuItemsUseCase } = await import(
        "../../../src/modules/menu-items/application/list-menu-items.use-case"
      );

      const result = await listMenuItemsUseCase(t.auth.admin(), { page: 1, limit: 10 });

      expect(result.data.length).toBe(0);
      expect(result.meta.total).toBe(0);
    });

    test("passes filters to repository", async () => {
      const restaurant = f.restaurant();
      const category = f.menuCategory({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findByRestaurantId.mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
      });

      const { listMenuItemsUseCase } = await import(
        "../../../src/modules/menu-items/application/list-menu-items.use-case"
      );

      await listMenuItemsUseCase(
        t.auth.admin(),
        { page: 1, limit: 10 },
        { categoryId: category.id, isAvailable: true }
      );

      expect(t.mock.menuItem.findByRestaurantId.calls.length).toBe(1);
      const call = t.mock.menuItem.findByRestaurantId.calls[0];
      expect(call[2]).toEqual({ categoryId: category.id, isAvailable: true });
    });
  });

  describe("updateMenuItemUseCase", () => {
    test("updates menu item successfully", async () => {
      const restaurant = f.restaurant();
      const existingItem = f.menuItem({ restaurantId: restaurant.id, name: "Old Name" });
      const updatedItem = { ...existingItem, name: "New Name" };

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findById.mockResolvedValue(existingItem);
      t.mock.menuItem.update.mockResolvedValue(updatedItem);

      const { updateMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/update-menu-item.use-case"
      );

      const result = await updateMenuItemUseCase(t.auth.admin(), existingItem.id, {
        name: "New Name",
      });

      expect(result.name).toBe("New Name");
    });

    test("throws when menu item not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findById.mockResolvedValue(null);

      const { updateMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/update-menu-item.use-case"
      );

      await expect(
        updateMenuItemUseCase(t.auth.admin(), f.id(), { name: "New Name" })
      ).rejects.toThrow(/menu item/i);
    });

    test("throws when menu item belongs to different restaurant", async () => {
      const restaurant = f.restaurant();
      const otherRestaurantItem = f.menuItem({ restaurantId: f.id() });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findById.mockResolvedValue(otherRestaurantItem);

      const { updateMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/update-menu-item.use-case"
      );

      await expect(
        updateMenuItemUseCase(t.auth.admin(), otherRestaurantItem.id, { name: "New Name" })
      ).rejects.toThrow(/does not belong/i);
    });

    test("validates category when updating categoryId", async () => {
      const restaurant = f.restaurant();
      const existingItem = f.menuItem({ restaurantId: restaurant.id });
      const newCategory = f.menuCategory({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findById.mockResolvedValue(existingItem);
      t.mock.menuCategory.findById.mockResolvedValue(newCategory);
      t.mock.menuItem.update.mockResolvedValue({ ...existingItem, categoryId: newCategory.id });

      const { updateMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/update-menu-item.use-case"
      );

      const result = await updateMenuItemUseCase(t.auth.admin(), existingItem.id, {
        categoryId: newCategory.id,
      });

      expect(result.categoryId).toBe(newCategory.id);
    });

    test("converts price from reais to cents when updating", async () => {
      const restaurant = f.restaurant();
      const existingItem = f.menuItem({ restaurantId: restaurant.id, priceInCents: 1000 });
      const updatedItem = { ...existingItem, priceInCents: 1599 };

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findById.mockResolvedValue(existingItem);
      t.mock.menuItem.update.mockResolvedValue(updatedItem);

      const { updateMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/update-menu-item.use-case"
      );

      await updateMenuItemUseCase(t.auth.admin(), existingItem.id, { price: 15.99 });

      const updateCall = t.mock.menuItem.update.calls[0];
      expect(updateCall).toBeDefined();
      expect((updateCall[1] as any).priceInCents).toBe(1599);
    });

    test("logs audit event after update", async () => {
      const restaurant = f.restaurant();
      const existingItem = f.menuItem({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findById.mockResolvedValue(existingItem);
      t.mock.menuItem.update.mockResolvedValue(existingItem);

      const { updateMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/update-menu-item.use-case"
      );

      await updateMenuItemUseCase(t.auth.admin(), existingItem.id, { name: "Updated" });

      expect(t.mock.audit.log.calls.length).toBeGreaterThan(0);
    });
  });

  describe("deleteMenuItemUseCase", () => {
    test("deletes menu item successfully", async () => {
      const restaurant = f.restaurant();
      const menuItem = f.menuItem({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findById.mockResolvedValue(menuItem);
      t.mock.menuItem.delete.mockResolvedValue(true);

      const { deleteMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/delete-menu-item.use-case"
      );

      const result = await deleteMenuItemUseCase(t.auth.admin(), menuItem.id);

      expect(result).toBe(true);
      expect(t.mock.menuItem.delete.calls.length).toBe(1);
    });

    test("throws when menu item not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findById.mockResolvedValue(null);

      const { deleteMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/delete-menu-item.use-case"
      );

      await expect(deleteMenuItemUseCase(t.auth.admin(), f.id())).rejects.toThrow(
        /menu item/i
      );
    });

    test("throws when menu item belongs to different restaurant", async () => {
      const restaurant = f.restaurant();
      const otherRestaurantItem = f.menuItem({ restaurantId: f.id() });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findById.mockResolvedValue(otherRestaurantItem);

      const { deleteMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/delete-menu-item.use-case"
      );

      await expect(
        deleteMenuItemUseCase(t.auth.admin(), otherRestaurantItem.id)
      ).rejects.toThrow(/does not belong/i);
    });

    test("checks permissions before deleting", async () => {
      const restaurant = f.restaurant();
      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.permissions.require.mockRejectedValue(new Error("Permission denied"));

      const { deleteMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/delete-menu-item.use-case"
      );

      await expect(
        deleteMenuItemUseCase(t.auth.member(), f.id())
      ).rejects.toThrow(/permission/i);
    });

    test("logs audit event after deletion", async () => {
      const restaurant = f.restaurant();
      const menuItem = f.menuItem({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.menuItem.findById.mockResolvedValue(menuItem);
      t.mock.menuItem.delete.mockResolvedValue(true);

      const { deleteMenuItemUseCase } = await import(
        "../../../src/modules/menu-items/application/delete-menu-item.use-case"
      );

      await deleteMenuItemUseCase(t.auth.admin(), menuItem.id);

      expect(t.mock.audit.log.calls.length).toBeGreaterThan(0);
    });
  });

  describe("validateMenuItemsForOrderUseCase", () => {
    test("validates menu items and calculates total", async () => {
      const restaurant = f.restaurant();
      const item1 = f.menuItem({ restaurantId: restaurant.id, priceInCents: 1000, isActive: true, isAvailable: true });
      const item2 = f.menuItem({ restaurantId: restaurant.id, priceInCents: 2000, isActive: true, isAvailable: true });

      t.mock.menuItem.findById
        .mockImplementation(async (id: unknown) => {
          if (id === item1.id) return item1;
          if (id === item2.id) return item2;
          return null;
        });

      const { validateMenuItemsForOrderUseCase } = await import(
        "../../../src/modules/menu-items/application/validate-menu-items-for-order.use-case"
      );

      const result = await validateMenuItemsForOrderUseCase(restaurant.id, [
        { menuItemId: item1.id, quantity: 2 },
        { menuItemId: item2.id, quantity: 1 },
      ]);

      expect(result.validatedItems.length).toBe(2);
      expect(result.totalInCents).toBe(4000); // 2*1000 + 1*2000
    });

    test("throws when menu item not found", async () => {
      const restaurant = f.restaurant();

      t.mock.menuItem.findById.mockResolvedValue(null);

      const { validateMenuItemsForOrderUseCase } = await import(
        "../../../src/modules/menu-items/application/validate-menu-items-for-order.use-case"
      );

      await expect(
        validateMenuItemsForOrderUseCase(restaurant.id, [
          { menuItemId: f.id(), quantity: 1 },
        ])
      ).rejects.toThrow(/menu item/i);
    });

    test("throws when menu item belongs to different restaurant", async () => {
      const restaurant = f.restaurant();
      const otherRestaurantItem = f.menuItem({ restaurantId: f.id(), isActive: true, isAvailable: true });

      t.mock.menuItem.findById.mockResolvedValue(otherRestaurantItem);

      const { validateMenuItemsForOrderUseCase } = await import(
        "../../../src/modules/menu-items/application/validate-menu-items-for-order.use-case"
      );

      await expect(
        validateMenuItemsForOrderUseCase(restaurant.id, [
          { menuItemId: otherRestaurantItem.id, quantity: 1 },
        ])
      ).rejects.toThrow(/does not belong/i);
    });

    test("throws when menu item is not available", async () => {
      const restaurant = f.restaurant();
      const unavailableItem = f.menuItem({
        restaurantId: restaurant.id,
        isActive: true,
        isAvailable: false,
      });

      t.mock.menuItem.findById.mockResolvedValue(unavailableItem);

      const { validateMenuItemsForOrderUseCase } = await import(
        "../../../src/modules/menu-items/application/validate-menu-items-for-order.use-case"
      );

      await expect(
        validateMenuItemsForOrderUseCase(restaurant.id, [
          { menuItemId: unavailableItem.id, quantity: 1 },
        ])
      ).rejects.toThrow(/not available/i);
    });

    test("throws when menu item is not active", async () => {
      const restaurant = f.restaurant();
      const inactiveItem = f.menuItem({
        restaurantId: restaurant.id,
        isActive: false,
        isAvailable: true,
      });

      t.mock.menuItem.findById.mockResolvedValue(inactiveItem);

      const { validateMenuItemsForOrderUseCase } = await import(
        "../../../src/modules/menu-items/application/validate-menu-items-for-order.use-case"
      );

      await expect(
        validateMenuItemsForOrderUseCase(restaurant.id, [
          { menuItemId: inactiveItem.id, quantity: 1 },
        ])
      ).rejects.toThrow(/not available/i);
    });

    test("includes selected options and notes in validated items", async () => {
      const restaurant = f.restaurant();
      const menuItem = f.menuItem({ restaurantId: restaurant.id, isActive: true, isAvailable: true });

      t.mock.menuItem.findById.mockResolvedValue(menuItem);

      const { validateMenuItemsForOrderUseCase } = await import(
        "../../../src/modules/menu-items/application/validate-menu-items-for-order.use-case"
      );

      const result = await validateMenuItemsForOrderUseCase(restaurant.id, [
        {
          menuItemId: menuItem.id,
          quantity: 1,
          selectedOptions: { size: "large" },
          notes: "Extra cheese",
        },
      ]);

      expect(result.validatedItems[0].selectedOptions).toEqual({ size: "large" });
      expect(result.validatedItems[0].notes).toBe("Extra cheese");
    });
  });
});
