/**
 * Unit Tests: Table Use Cases (V2 - Streamlined)
 *
 * Tests REAL use cases with mocked dependencies using Bun's mock.module().
 * Much cleaner and actually tests production code.
 */

import { describe, test, expect, beforeEach } from "bun:test";
import { setupUseCaseTest, f, auth } from "../../helpers/test-utils";

// Setup mocks BEFORE importing use cases
const t = setupUseCaseTest();

describe("Table Use Cases", () => {
  beforeEach(() => {
    t.reset();
  });

  describe("createTableUseCase", () => {
    test("creates table successfully", async () => {
      const restaurant = f.restaurant();
      const tableData = { number: 1, capacity: 4 };
      const createdTable = f.table({ ...tableData, restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findByRestaurantAndNumber.mockResolvedValue(null);
      t.mock.table.create.mockResolvedValue(createdTable);

      const { createTableUseCase } = await import(
        "../../../src/modules/tables/application/create-table.use-case"
      );

      const result = await createTableUseCase(t.auth.admin(), tableData);

      expect(result.number).toBe(tableData.number);
      expect(result.capacity).toBe(tableData.capacity);
      expect(result.restaurantId).toBe(restaurant.id);
      expect(t.mock.table.create.calls.length).toBeGreaterThan(0);
    });

    test("throws when table number already exists", async () => {
      const restaurant = f.restaurant();
      const existingTable = f.table({ number: 5, restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findByRestaurantAndNumber.mockResolvedValue(existingTable);

      const { createTableUseCase } = await import(
        "../../../src/modules/tables/application/create-table.use-case"
      );

      await expect(
        createTableUseCase(t.auth.admin(), { number: 5, capacity: 4 })
      ).rejects.toThrow(/already exists/i);
    });

    test("creates table with custom status", async () => {
      const restaurant = f.restaurant();
      const tableData = { number: 1, capacity: 4, status: "reserved" as const };
      const createdTable = f.table({ ...tableData, restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findByRestaurantAndNumber.mockResolvedValue(null);
      t.mock.table.create.mockResolvedValue(createdTable);

      const { createTableUseCase } = await import(
        "../../../src/modules/tables/application/create-table.use-case"
      );

      const result = await createTableUseCase(t.auth.admin(), tableData);

      expect(result.status).toBe("reserved");
    });

    test("creates table with location", async () => {
      const restaurant = f.restaurant();
      const location = { zone: "outdoor", floor: 1, section: "A" };
      const tableData = { number: 1, capacity: 4, location };
      const createdTable = f.table({ ...tableData, restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findByRestaurantAndNumber.mockResolvedValue(null);
      t.mock.table.create.mockResolvedValue(createdTable);

      const { createTableUseCase } = await import(
        "../../../src/modules/tables/application/create-table.use-case"
      );

      const result = await createTableUseCase(t.auth.admin(), tableData);

      expect(result.location).toEqual(location);
    });

    test("checks permissions before creating", async () => {
      const restaurant = f.restaurant();
      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.permissions.require.mockRejectedValue(new Error("Permission denied"));

      const { createTableUseCase } = await import(
        "../../../src/modules/tables/application/create-table.use-case"
      );

      await expect(
        createTableUseCase(t.auth.member(), { number: 1, capacity: 4 })
      ).rejects.toThrow(/permission/i);
    });

    test("logs audit event after creation", async () => {
      const restaurant = f.restaurant();
      const createdTable = f.table({ number: 1, capacity: 4, restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findByRestaurantAndNumber.mockResolvedValue(null);
      t.mock.table.create.mockResolvedValue(createdTable);

      const { createTableUseCase } = await import(
        "../../../src/modules/tables/application/create-table.use-case"
      );

      await createTableUseCase(t.auth.admin(), { number: 1, capacity: 4 });

      expect(t.mock.audit.log.calls.length).toBeGreaterThan(0);
      const auditCall = t.mock.audit.log.calls[0]?.[0] as { action: string; entityType: string };
      expect(auditCall.action).toBe("create");
      expect(auditCall.entityType).toBe("tables");
    });
  });

  describe("updateTableUseCase", () => {
    test("updates table successfully", async () => {
      const restaurant = f.restaurant();
      const table = f.table({ number: 1, restaurantId: restaurant.id });
      const updatedTable = { ...table, capacity: 8 };

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findByIdAndRestaurantId.mockResolvedValue(table);
      t.mock.table.update.mockResolvedValue(updatedTable);

      const { updateTableUseCase } = await import(
        "../../../src/modules/tables/application/update-table.use-case"
      );

      const result = await updateTableUseCase(t.auth.admin(), table.id, { capacity: 8 });

      expect(result.capacity).toBe(8);
    });

    test("throws when table not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findByIdAndRestaurantId.mockResolvedValue(null);

      const { updateTableUseCase } = await import(
        "../../../src/modules/tables/application/update-table.use-case"
      );

      await expect(
        updateTableUseCase(t.auth.admin(), f.id(), { capacity: 8 })
      ).rejects.toThrow(/table/i);
    });

    test("prevents duplicate table numbers", async () => {
      const restaurant = f.restaurant();
      const table = f.table({ number: 1, restaurantId: restaurant.id });
      const existingTable = f.table({ number: 5, restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findByIdAndRestaurantId.mockResolvedValue(table);
      t.mock.table.findByRestaurantAndNumber.mockResolvedValue(existingTable);

      const { updateTableUseCase } = await import(
        "../../../src/modules/tables/application/update-table.use-case"
      );

      await expect(
        updateTableUseCase(t.auth.admin(), table.id, { number: 5 })
      ).rejects.toThrow(/already exists/i);
    });
  });

  describe("deleteTableUseCase", () => {
    test("deletes table successfully", async () => {
      const restaurant = f.restaurant();
      const table = f.table({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findByIdAndRestaurantId.mockResolvedValue(table);
      t.mock.table.delete.mockResolvedValue(true);

      const { deleteTableUseCase } = await import(
        "../../../src/modules/tables/application/delete-table.use-case"
      );

      // deleteTableUseCase returns void, not boolean
      await deleteTableUseCase(t.auth.admin(), table.id);

      expect(t.mock.table.delete.calls.length).toBeGreaterThan(0);
    });

    test("throws when table not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findByIdAndRestaurantId.mockResolvedValue(null);

      const { deleteTableUseCase } = await import(
        "../../../src/modules/tables/application/delete-table.use-case"
      );

      await expect(
        deleteTableUseCase(t.auth.admin(), f.id())
      ).rejects.toThrow(/table/i);
    });
  });

  describe("listTablesUseCase", () => {
    test("returns paginated tables", async () => {
      const restaurant = f.restaurant();
      const tables = f.many(f.table, 3, { restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findByRestaurantIdPaginated.mockResolvedValue(tables);
      t.mock.table.countByRestaurantId.mockResolvedValue(3);

      const { listTablesUseCase } = await import(
        "../../../src/modules/tables/application/list-tables.use-case"
      );

      const result = await listTablesUseCase(t.auth.admin(), { page: 1, limit: 10 });

      expect(result.data).toHaveLength(3);
      expect(result.meta.total).toBe(3);
      expect(result.meta.page).toBe(1);
    });

    test("returns empty array when no tables", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findByRestaurantIdPaginated.mockResolvedValue([]);
      t.mock.table.countByRestaurantId.mockResolvedValue(0);

      const { listTablesUseCase } = await import(
        "../../../src/modules/tables/application/list-tables.use-case"
      );

      const result = await listTablesUseCase(t.auth.admin(), { page: 1, limit: 10 });

      expect(result.data).toHaveLength(0);
      expect(result.meta.total).toBe(0);
    });

    test("filters by status", async () => {
      const restaurant = f.restaurant();
      const tables = f.many(f.table, 2, { restaurantId: restaurant.id, status: "available" });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findByRestaurantIdPaginated.mockResolvedValue(tables);
      t.mock.table.countByRestaurantId.mockResolvedValue(2);

      const { listTablesUseCase } = await import(
        "../../../src/modules/tables/application/list-tables.use-case"
      );

      const result = await listTablesUseCase(
        t.auth.admin(),
        { page: 1, limit: 10 },
        { status: "available" }
      );

      expect(result.data.every((tbl) => tbl.status === "available")).toBe(true);
    });
  });

  describe("validateTableOwnershipUseCase", () => {
    test("returns table when ownership valid", async () => {
      const restaurantId = f.id();
      const table = f.table({ restaurantId });

      t.mock.table.findById.mockResolvedValue(table);

      const { validateTableOwnershipUseCase } = await import(
        "../../../src/modules/tables/application/validate-table-ownership.use-case"
      );

      const result = await validateTableOwnershipUseCase(table.id, restaurantId);

      expect(result.id).toBe(table.id);
    });

    test("throws when table not found", async () => {
      t.mock.table.findById.mockResolvedValue(null);

      const { validateTableOwnershipUseCase } = await import(
        "../../../src/modules/tables/application/validate-table-ownership.use-case"
      );

      await expect(
        validateTableOwnershipUseCase(f.id(), f.id())
      ).rejects.toThrow(/table/i);
    });

    test("throws when table belongs to different restaurant", async () => {
      const table = f.table({ restaurantId: f.id() });
      const differentRestaurantId = f.id();

      t.mock.table.findById.mockResolvedValue(table);

      const { validateTableOwnershipUseCase } = await import(
        "../../../src/modules/tables/application/validate-table-ownership.use-case"
      );

      await expect(
        validateTableOwnershipUseCase(table.id, differentRestaurantId)
      ).rejects.toThrow(/does not belong/i);
    });
  });
});
