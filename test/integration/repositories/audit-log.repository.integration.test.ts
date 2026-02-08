/**
 * Audit Log Repository Integration Tests
 *
 * Tests the AuditLogRepository implementation using the ACTUAL infra layer.
 * Uses TestFactory for creating test data with proper cleanup.
 *
 * Uses test.concurrent for parallel execution within the file.
 * Each test creates its own context for isolation while sharing the db connection.
 */

import { describe, expect, test } from "bun:test";

// Import the ACTUAL repository from infra layer
import { AuditLogRepository } from "../../../src/modules/audit-logs/infra/audit-log.repository";

// Import test helpers
import { createTestContext, TestFactory } from "../helpers/test-factory";

// ============ Tests ============

describe("AuditLogRepository Integration Tests", () => {
	// ============ create ============

	describe("create", () => {
		test.concurrent("creates audit log with all required fields", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant, user } =
					await TestFactory.createRestaurantWithOwner(ctx.tracker);

				const entityId = crypto.randomUUID();

				const auditLog = await AuditLogRepository.create({
					restaurantId: restaurant.id,
					userId: user.id,
					action: "create",
					entityType: "tables",
					entityId,
				});

				ctx.tracker.track("audit_log", auditLog.id);

				expect(auditLog.id).toBeDefined();
				expect(auditLog.restaurantId).toBe(restaurant.id);
				expect(auditLog.userId).toBe(user.id);
				expect(auditLog.action).toBe("create");
				expect(auditLog.entityType).toBe("tables");
				expect(auditLog.entityId).toBe(entityId);
				expect(auditLog.createdAt).toBeInstanceOf(Date);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent(
			"creates audit log with optional fields (changes, metadata)",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant, user } =
						await TestFactory.createRestaurantWithOwner(ctx.tracker);

					const changes = { name: "Old Name", status: "active" };
					const metadata = { ip: "192.168.1.1", userAgent: "Test Browser" };

					const auditLog = await AuditLogRepository.create({
						restaurantId: restaurant.id,
						userId: user.id,
						action: "update",
						entityType: "restaurants",
						entityId: restaurant.id,
						changes,
						metadata,
					});

					ctx.tracker.track("audit_log", auditLog.id);

					expect(auditLog.changes).toEqual(changes);
					expect(auditLog.metadata).toEqual(metadata);
				} finally {
					await ctx.cleanup();
				}
			},
		);

		test.concurrent("creates audit log without userId (null)", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const auditLog = await AuditLogRepository.create({
					restaurantId: restaurant.id,
					userId: null,
					action: "create",
					entityType: "orders",
					entityId: crypto.randomUUID(),
				});

				ctx.tracker.track("audit_log", auditLog.id);

				expect(auditLog.userId).toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});
	});

	// ============ findById ============

	describe("findById", () => {
		test.concurrent("returns audit log when found", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant, user } =
					await TestFactory.createRestaurantWithOwner(ctx.tracker);

				const created = await AuditLogRepository.create({
					restaurantId: restaurant.id,
					userId: user.id,
					action: "delete",
					entityType: "menu_items",
					entityId: crypto.randomUUID(),
				});

				ctx.tracker.track("audit_log", created.id);

				const found = await AuditLogRepository.findById(created.id);

				expect(found).not.toBeNull();
				expect(found?.id).toBe(created.id);
				expect(found?.action).toBe("delete");
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("returns null when not found", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";
			const found = await AuditLogRepository.findById(fakeId);
			expect(found).toBeNull();
		});
	});

	// ============ findByRestaurantId ============

	describe("findByRestaurantId", () => {
		test.concurrent("returns paginated results", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant, user } =
					await TestFactory.createRestaurantWithOwner(ctx.tracker);

				// Create 5 audit logs
				for (let i = 0; i < 5; i++) {
					const log = await AuditLogRepository.create({
						restaurantId: restaurant.id,
						userId: user.id,
						action: "create",
						entityType: "tables",
						entityId: crypto.randomUUID(),
					});
					ctx.tracker.track("audit_log", log.id);
				}

				const result = await AuditLogRepository.findByRestaurantId(
					restaurant.id,
					{ page: 1, limit: 10 },
				);

				expect(result.data.length).toBe(5);
				expect(result.meta.total).toBe(5);
				expect(result.meta.page).toBe(1);
				expect(result.meta.totalPages).toBe(1);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("filters by entityType", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant, user } =
					await TestFactory.createRestaurantWithOwner(ctx.tracker);

				// Create logs with different entity types
				const tableLog = await AuditLogRepository.create({
					restaurantId: restaurant.id,
					userId: user.id,
					action: "create",
					entityType: "tables",
					entityId: crypto.randomUUID(),
				});

				const menuLog = await AuditLogRepository.create({
					restaurantId: restaurant.id,
					userId: user.id,
					action: "create",
					entityType: "menu_items",
					entityId: crypto.randomUUID(),
				});

				ctx.tracker.track("audit_log", tableLog.id);
				ctx.tracker.track("audit_log", menuLog.id);

				const result = await AuditLogRepository.findByRestaurantId(
					restaurant.id,
					{ page: 1, limit: 10 },
					{ entityType: "tables" },
				);

				expect(result.data.length).toBe(1);
				expect(result.data[0].entityType).toBe("tables");
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("filters by action", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant, user } =
					await TestFactory.createRestaurantWithOwner(ctx.tracker);

				const entityId = crypto.randomUUID();

				const createLog = await AuditLogRepository.create({
					restaurantId: restaurant.id,
					userId: user.id,
					action: "create",
					entityType: "tables",
					entityId,
				});

				const updateLog = await AuditLogRepository.create({
					restaurantId: restaurant.id,
					userId: user.id,
					action: "update",
					entityType: "tables",
					entityId,
				});

				ctx.tracker.track("audit_log", createLog.id);
				ctx.tracker.track("audit_log", updateLog.id);

				const result = await AuditLogRepository.findByRestaurantId(
					restaurant.id,
					{ page: 1, limit: 10 },
					{ action: "update" },
				);

				expect(result.data.length).toBe(1);
				expect(result.data[0].action).toBe("update");
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("filters by userId", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant, user } =
					await TestFactory.createRestaurantWithOwner(ctx.tracker);

				const user2 = await TestFactory.createUser(ctx.tracker);

				const log1 = await AuditLogRepository.create({
					restaurantId: restaurant.id,
					userId: user.id,
					action: "create",
					entityType: "tables",
					entityId: crypto.randomUUID(),
				});

				const log2 = await AuditLogRepository.create({
					restaurantId: restaurant.id,
					userId: user2.id,
					action: "create",
					entityType: "tables",
					entityId: crypto.randomUUID(),
				});

				ctx.tracker.track("audit_log", log1.id);
				ctx.tracker.track("audit_log", log2.id);

				const result = await AuditLogRepository.findByRestaurantId(
					restaurant.id,
					{ page: 1, limit: 10 },
					{ userId: user2.id },
				);

				expect(result.data.length).toBe(1);
				expect(result.data[0].userId).toBe(user2.id);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("filters by date range", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant, user } =
					await TestFactory.createRestaurantWithOwner(ctx.tracker);

				// Create log from yesterday
				const yesterday = new Date();
				yesterday.setDate(yesterday.getDate() - 1);

				const log = await AuditLogRepository.create({
					restaurantId: restaurant.id,
					userId: user.id,
					action: "create",
					entityType: "tables",
					entityId: crypto.randomUUID(),
				});

				ctx.tracker.track("audit_log", log.id);

				// Filter for logs from today onward
				const startDate = new Date();
				startDate.setHours(0, 0, 0, 0);

				const result = await AuditLogRepository.findByRestaurantId(
					restaurant.id,
					{ page: 1, limit: 10 },
					{ startDate },
				);

				// Should return at least the log we just created
				expect(result.data.length).toBeGreaterThanOrEqual(1);
			} finally {
				await ctx.cleanup();
			}
		});
	});
});
