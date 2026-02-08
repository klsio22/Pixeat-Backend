/**
 * Unit Tests: Audit Log Use Cases
 *
 * Tests REAL use cases with mocked dependencies using Bun's mock.module().
 */

import { beforeEach, describe, expect, test } from "bun:test";
import { f, setupUseCaseTest } from "../../helpers/test-utils";

// Setup mocks BEFORE importing use cases
const t = setupUseCaseTest();

describe("Audit Log Use Cases", () => {
  beforeEach(() => {
    t.reset();
  });

  describe("getAuditLogUseCase", () => {
    test("returns audit log by id", async () => {
      const restaurant = f.restaurant();
      const auditLog = f.auditLog({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.auditLog.findById.mockResolvedValue(auditLog);

      const { getAuditLogUseCase } = await import(
        "../../../src/modules/audit-logs/application/get-audit-log.use-case"
      );

      const result = await getAuditLogUseCase(t.auth.admin(), auditLog.id);

      expect(result.id).toBe(auditLog.id);
      expect(result.restaurantId).toBe(restaurant.id);
      expect(result.action).toBe(auditLog.action);
    });

    test("throws when audit log not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.auditLog.findById.mockResolvedValue(null);

      const { getAuditLogUseCase } = await import(
        "../../../src/modules/audit-logs/application/get-audit-log.use-case"
      );

      expect(
        getAuditLogUseCase(t.auth.admin(), "nonexistent-id")
      ).rejects.toThrow(/audit log/i);
    });

    test("throws when audit log belongs to different restaurant", async () => {
      const restaurant = f.restaurant();
      const auditLog = f.auditLog({ restaurantId: "different-restaurant-id" });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.auditLog.findById.mockResolvedValue(auditLog);

      const { getAuditLogUseCase } = await import(
        "../../../src/modules/audit-logs/application/get-audit-log.use-case"
      );

      expect(
        getAuditLogUseCase(t.auth.admin(), auditLog.id)
      ).rejects.toThrow(/does not belong/i);
    });

    test("throws when no active organization", async () => {
      t.mock.restaurant.getActive.mockImplementation(() => {
        throw new Error("No active organization");
      });

      const { getAuditLogUseCase } = await import(
        "../../../src/modules/audit-logs/application/get-audit-log.use-case"
      );

      expect(
        getAuditLogUseCase(t.auth.noOrg(), "some-id")
      ).rejects.toThrow(/organization/i);
    });

    test("returns audit log with all fields", async () => {
      const restaurant = f.restaurant();
      const auditLog = f.auditLog({
        restaurantId: restaurant.id,
        action: "update",
        entityType: "menuItems",
        changes: {
          before: { name: "Old Name", price: 1000 },
          after: { name: "New Name", price: 1500 },
        },
        metadata: { ip: "127.0.0.1" },
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.auditLog.findById.mockResolvedValue(auditLog);

      const { getAuditLogUseCase } = await import(
        "../../../src/modules/audit-logs/application/get-audit-log.use-case"
      );

      const result = await getAuditLogUseCase(t.auth.admin(), auditLog.id);

      expect(result.action).toBe("update");
      expect(result.entityType).toBe("menuItems");
      expect(result.changes).toEqual({
        before: { name: "Old Name", price: 1000 },
        after: { name: "New Name", price: 1500 },
      });
      expect(result.metadata).toEqual({ ip: "127.0.0.1" });
    });
  });

  describe("listAuditLogsUseCase", () => {
    test("returns paginated audit logs", async () => {
      const restaurant = f.restaurant();
      const auditLogs = Array.from({ length: 5 }, () =>
        f.auditLog({ restaurantId: restaurant.id }),
      );

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.auditLog.findByRestaurantId.mockResolvedValue({
        data: auditLogs,
        meta: { total: 5, page: 1, limit: 10, totalPages: 1 },
      });

      const { listAuditLogsUseCase } = await import(
        "../../../src/modules/audit-logs/application/list-audit-logs.use-case"
      );

      const result = await listAuditLogsUseCase(t.auth.admin(), {
        page: 1,
        limit: 10,
      });

      expect(result.data.length).toBe(5);
      expect(result.meta.total).toBe(5);
      expect(result.meta.page).toBe(1);
      expect(result.meta.limit).toBe(10);
      expect(result.meta.totalPages).toBe(1);
    });

    test("returns empty list when no audit logs", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.auditLog.findByRestaurantId.mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
      });

      const { listAuditLogsUseCase } = await import(
        "../../../src/modules/audit-logs/application/list-audit-logs.use-case"
      );

      const result = await listAuditLogsUseCase(t.auth.admin(), {
        page: 1,
        limit: 10,
      });

      expect(result.data.length).toBe(0);
      expect(result.meta.total).toBe(0);
    });

    test("passes filters to repository", async () => {
      const restaurant = f.restaurant();
      const filteredLogs = [
        f.auditLog({
          restaurantId: restaurant.id,
          action: "create",
          entityType: "orders",
        }),
      ];

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.auditLog.findByRestaurantId.mockResolvedValue({
        data: filteredLogs,
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      });

      const { listAuditLogsUseCase } = await import(
        "../../../src/modules/audit-logs/application/list-audit-logs.use-case"
      );

      const filters = {
        entityType: "orders",
        action: "create",
      };

      const result = await listAuditLogsUseCase(
        t.auth.admin(),
        { page: 1, limit: 10 },
        filters,
      );

      expect(result.data.length).toBe(1);
      expect(t.mock.auditLog.findByRestaurantId.calls.length).toBe(1);
    });

    test("handles pagination correctly", async () => {
      const restaurant = f.restaurant();
      const auditLogs = Array.from({ length: 10 }, () =>
        f.auditLog({ restaurantId: restaurant.id }),
      );

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.auditLog.findByRestaurantId.mockResolvedValue({
        data: auditLogs.slice(5, 10),
        meta: { total: 25, page: 2, limit: 5, totalPages: 5 },
      });

      const { listAuditLogsUseCase } = await import(
        "../../../src/modules/audit-logs/application/list-audit-logs.use-case"
      );

      const result = await listAuditLogsUseCase(t.auth.admin(), {
        page: 2,
        limit: 5,
      });

      expect(result.data.length).toBe(5);
      expect(result.meta.page).toBe(2);
      expect(result.meta.limit).toBe(5);
      expect(result.meta.total).toBe(25);
      expect(result.meta.totalPages).toBe(5);
    });

    test("throws when no active organization", async () => {
      t.mock.restaurant.getActive.mockImplementation(() => {
        throw new Error("No active organization");
      });

      const { listAuditLogsUseCase } = await import(
        "../../../src/modules/audit-logs/application/list-audit-logs.use-case"
      );

      expect(
        listAuditLogsUseCase(t.auth.noOrg(), { page: 1, limit: 10 })
      ).rejects.toThrow(/organization/i);
    });

    test("member can list audit logs (no permission restriction)", async () => {
      const restaurant = f.restaurant();
      const auditLogs = Array.from({ length: 3 }, () =>
        f.auditLog({ restaurantId: restaurant.id }),
      );

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.auditLog.findByRestaurantId.mockResolvedValue({
        data: auditLogs,
        meta: { total: 3, page: 1, limit: 10, totalPages: 1 },
      });

      const { listAuditLogsUseCase } = await import(
        "../../../src/modules/audit-logs/application/list-audit-logs.use-case"
      );

      const result = await listAuditLogsUseCase(t.auth.member(), {
        page: 1,
        limit: 10,
      });

      expect(result.data.length).toBe(3);
    });

    test("supports date range filters", async () => {
      const restaurant = f.restaurant();
      const auditLog = f.auditLog({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.auditLog.findByRestaurantId.mockResolvedValue({
        data: [auditLog],
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      });

      const { listAuditLogsUseCase } = await import(
        "../../../src/modules/audit-logs/application/list-audit-logs.use-case"
      );

      const startDate = new Date("2024-01-01");
      const endDate = new Date("2024-12-31");

      const result = await listAuditLogsUseCase(
        t.auth.admin(),
        { page: 1, limit: 10 },
        { startDate, endDate },
      );

      expect(result.data.length).toBe(1);
      expect(t.mock.auditLog.findByRestaurantId.calls.length).toBe(1);
    });

    test("supports filtering by entity id", async () => {
      const restaurant = f.restaurant();
      const entityId = "specific-entity-id";
      const auditLog = f.auditLog({ restaurantId: restaurant.id, entityId });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.auditLog.findByRestaurantId.mockResolvedValue({
        data: [auditLog],
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      });

      const { listAuditLogsUseCase } = await import(
        "../../../src/modules/audit-logs/application/list-audit-logs.use-case"
      );

      const result = await listAuditLogsUseCase(
        t.auth.admin(),
        { page: 1, limit: 10 },
        { entityId },
      );

      expect(result.data.length).toBe(1);
      expect(result.data[0].entityId).toBe(entityId);
    });

    test("supports filtering by user id", async () => {
      const restaurant = f.restaurant();
      const userId = "specific-user-id";
      const auditLog = f.auditLog({ restaurantId: restaurant.id, userId });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.auditLog.findByRestaurantId.mockResolvedValue({
        data: [auditLog],
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      });

      const { listAuditLogsUseCase } = await import(
        "../../../src/modules/audit-logs/application/list-audit-logs.use-case"
      );

      const result = await listAuditLogsUseCase(
        t.auth.admin(),
        { page: 1, limit: 10 },
        { userId },
      );

      expect(result.data.length).toBe(1);
      expect(result.data[0].userId).toBe(userId);
    });
  });
});
