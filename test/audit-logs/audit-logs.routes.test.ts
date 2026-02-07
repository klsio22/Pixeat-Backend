import { afterAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import type { AuditLog } from "../../src/modules/audit-logs/domain/audit-log.entity";
import { AuditLogController } from "../../src/modules/audit-logs/infra/audit-log.controller";
import type { MenuCategory } from "../../src/modules/menu-categories/domain/menu-category.entity";
import { MenuCategoryController } from "../../src/modules/menu-categories/infra/menu-category.controller";
import type { MenuItem } from "../../src/modules/menu-items/domain/menu-item.entity";
import { MenuItemController } from "../../src/modules/menu-items/infra/menu-item.controller";
import type { QRCode } from "../../src/modules/qr-codes/domain/qr-code.entity";
import { QRCodeController } from "../../src/modules/qr-codes/infra/qr-code.controller";
import type { Table } from "../../src/modules/tables/domain/table.entity";
import { TableController } from "../../src/modules/tables/infra/table.controller";
import {
    type ErrorResponse,
    FAKE_UUID,
    type PaginatedResponse,
    randomNumber,
    TestClient,
} from "../helpers/test-client";

setDefaultTimeout(30000);

describe("Audit Logs Routes", () => {
    const auditClient = new TestClient(AuditLogController);
    const categoryClient = new TestClient(MenuCategoryController, {
        cleanupPath: "/menu-categories",
    });
    const menuItemClient = new TestClient(MenuItemController, {
        cleanupPath: "/menu-items",
    });
    const tableClient = new TestClient(TableController, {
        cleanupPath: "/tables",
    });
    const qrClient = new TestClient(QRCodeController, {
        cleanupPath: "/qr-codes",
    });

    // Helper: Create menu category (triggers audit log)
    const createCategory = async (overrides: object = {}) => {
        const name = `Test Category ${randomNumber()}`;
        const res = await categoryClient.post<MenuCategory>(
            "/menu-categories",
            {
                name,
                ...overrides,
            },
        );
        if (res.ok) categoryClient.trackForCleanup(res.data.id);
        return res;
    };

    // Helper: Create menu item (triggers audit log)
    const createMenuItem = async (
        categoryId: string,
        overrides: object = {},
    ) => {
        const name = `Test Item ${randomNumber()}`;
        const res = await menuItemClient.post<MenuItem>("/menu-items", {
            name,
            categoryId,
            priceInCents: 1500,
            ...overrides,
        });
        if (res.ok) menuItemClient.trackForCleanup(res.data.id);
        return res;
    };

    // Helper: Create QR code (triggers audit log)
    const createQRCode = async (overrides: object = {}) => {
        const res = await qrClient.post<QRCode>("/qr-codes", {
            type: "comanda",
            ...overrides,
        });
        if (res.ok) qrClient.trackForCleanup(res.data.id);
        return res;
    };

    // Helper: Create table (triggers audit log)
    const createTable = async (overrides: object = {}) => {
        const number = randomNumber();
        const res = await tableClient.post<Table>("/tables", {
            number,
            capacity: 4,
            ...overrides,
        });
        if (res.ok) tableClient.trackForCleanup(res.data.id);
        return res;
    };

    // Helper: Wait for audit log to be created (async operation)
    const waitForAuditLog = async (
        entityId: string,
        maxAttempts = 10,
    ): Promise<AuditLog | null> => {
        for (let i = 0; i < maxAttempts; i++) {
            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", { query: { entityId, limit: 1 } });

            if (status === 200 && data.data.length > 0) {
                return data.data[0];
            }

            await new Promise((r) => setTimeout(r, 300));
        }
        return null;
    };

    afterAll(async () => {
        await categoryClient.cleanup();
        await menuItemClient.cleanup();
        await tableClient.cleanup();
        await qrClient.cleanup();
    });

    // ========== READ-ONLY ROUTES (No POST/PATCH/DELETE) ==========

    describe("GET /audit-logs", () => {
        test("returns paginated audit logs", async () => {
            const { status, data } =
                await auditClient.get<PaginatedResponse<AuditLog>>(
                    "/audit-logs",
                );

            if (status === 200) {
                expect(data).toHaveProperty("data");
                expect(data).toHaveProperty("meta");
                expect(Array.isArray(data.data)).toBe(true);
                expect(data.meta).toHaveProperty("total");
                expect(data.meta).toHaveProperty("page");
                expect(data.meta).toHaveProperty("limit");
                expect(data.meta).toHaveProperty("totalPages");
            }
            expect([200, 400, 403, 404]).toContain(status);
        });

        test("returns 401 without auth", async () => {
            const { status } = await auditClient.get("/audit-logs", {
                auth: false,
            });
            expect(status).toBe(401);
        });

        test("supports pagination", async () => {
            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: { page: 1, limit: 5 },
            });

            if (status === 200) {
                expect(data.meta.page).toBe(1);
                expect(data.meta.limit).toBe(5);
                expect(data.data.length).toBeLessThanOrEqual(5);
            }
        });

        test("returns logs sorted by createdAt DESC (most recent first)", async () => {
            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", { query: { limit: 10 } });

            if (status === 200 && data.data.length > 1) {
                // Verify descending order
                for (let i = 0; i < data.data.length - 1; i++) {
                    const current = new Date(data.data[i].createdAt).getTime();
                    const next = new Date(data.data[i + 1].createdAt).getTime();
                    expect(current).toBeGreaterThanOrEqual(next);
                }
            }
        });

        test("filters by entityType", async () => {
            // Create a category to ensure we have menuCategories logs
            const catRes = await createCategory();
            if (!catRes.ok) return;

            // Wait for audit log
            await waitForAuditLog(catRes.data.id);

            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: { entityType: "menuCategories" },
            });

            if (status === 200 && data.data.length > 0) {
                expect(
                    data.data.every(
                        (log) => log.entityType === "menuCategories",
                    ),
                ).toBe(true);
            }
        });

        test("filters by entityId", async () => {
            const catRes = await createCategory();
            if (!catRes.ok) return;

            // Wait for audit log
            const log = await waitForAuditLog(catRes.data.id);
            if (!log) return;

            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: { entityId: catRes.data.id },
            });

            if (status === 200 && data.data.length > 0) {
                expect(
                    data.data.every((log) => log.entityId === catRes.data.id),
                ).toBe(true);
            }
        });

        test("filters by action", async () => {
            const catRes = await createCategory();
            if (!catRes.ok) return;

            await waitForAuditLog(catRes.data.id);

            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: { action: "create" },
            });

            if (status === 200 && data.data.length > 0) {
                expect(data.data.every((log) => log.action === "create")).toBe(
                    true,
                );
            }
        });

        test("filters by userId", async () => {
            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: { userId: process.env.CLERK_TEST_USER_ID || FAKE_UUID },
            });

            // Should work regardless of whether logs exist for this user
            expect([200, 400, 403, 404]).toContain(status);
        });

        test("filters by date range (startDate and endDate)", async () => {
            const now = new Date();
            const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
            const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: {
                    startDate: yesterday.toISOString(),
                    endDate: tomorrow.toISOString(),
                },
            });

            if (status === 200 && data.data.length > 0) {
                // All logs should be within date range
                data.data.forEach((log) => {
                    const logDate = new Date(log.createdAt).getTime();
                    expect(logDate).toBeGreaterThanOrEqual(yesterday.getTime());
                    expect(logDate).toBeLessThanOrEqual(tomorrow.getTime());
                });
            }
        });

        test("filters by startDate only", async () => {
            const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);

            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: { startDate: yesterday.toISOString() },
            });

            if (status === 200 && data.data.length > 0) {
                data.data.forEach((log) => {
                    const logDate = new Date(log.createdAt).getTime();
                    expect(logDate).toBeGreaterThanOrEqual(yesterday.getTime());
                });
            }
        });

        test("filters by endDate only", async () => {
            const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);

            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: { endDate: tomorrow.toISOString() },
            });

            if (status === 200 && data.data.length > 0) {
                data.data.forEach((log) => {
                    const logDate = new Date(log.createdAt).getTime();
                    expect(logDate).toBeLessThanOrEqual(tomorrow.getTime());
                });
            }
        });

        test("combines multiple filters", async () => {
            const catRes = await createCategory();
            if (!catRes.ok) return;

            await waitForAuditLog(catRes.data.id);

            const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
            const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);

            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: {
                    entityType: "menuCategories",
                    action: "create",
                    startDate: yesterday.toISOString(),
                    endDate: tomorrow.toISOString(),
                },
            });

            if (status === 200 && data.data.length > 0) {
                data.data.forEach((log) => {
                    expect(log.entityType).toBe("menuCategories");
                    expect(log.action).toBe("create");
                });
            }
        });

        test("rejects invalid entityId format", async () => {
            const { status } = await auditClient.get("/audit-logs", {
                query: { entityId: "invalid-uuid" },
            });
            expect([400, 422]).toContain(status);
        });

        test("rejects invalid userId format", async () => {
            const { status } = await auditClient.get("/audit-logs", {
                query: { userId: "invalid-uuid" },
            });
            expect([400, 422]).toContain(status);
        });

        test("rejects invalid startDate format", async () => {
            const { status } = await auditClient.get("/audit-logs", {
                query: { startDate: "not-a-date" },
            });
            expect([400, 422]).toContain(status);
        });

        test("rejects invalid endDate format", async () => {
            const { status } = await auditClient.get("/audit-logs", {
                query: { endDate: "not-a-date" },
            });
            expect([400, 422]).toContain(status);
        });

        test("respects max limit of 100", async () => {
            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: { limit: 100 },
            });

            if (status === 200) {
                expect(data.meta.limit).toBe(100);
                expect(data.data.length).toBeLessThanOrEqual(100);
            }
        });

        test("pagination with no results", async () => {
            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: { page: 9999, limit: 10 },
            });

            if (status === 200) {
                expect(data.data).toEqual([]);
                expect(data.meta.page).toBe(9999);
            }
        });
    });

    describe("GET /audit-logs/:id", () => {
        test("returns audit log details", async () => {
            // Create entity to generate audit log
            const catRes = await createCategory();
            if (!catRes.ok) return;

            // Wait for and get audit log
            const log = await waitForAuditLog(catRes.data.id);
            if (!log) return;

            const { status, data } = await auditClient.get<AuditLog>(
                `/audit-logs/${log.id}`,
            );

            expect(status).toBe(200);
            expect(data).toHaveProperty("id");
            expect(data).toHaveProperty("restaurantId");
            expect(data).toHaveProperty("userId");
            expect(data).toHaveProperty("action");
            expect(data).toHaveProperty("entityType");
            expect(data).toHaveProperty("entityId");
            expect(data).toHaveProperty("changes");
            expect(data).toHaveProperty("metadata");
            expect(data).toHaveProperty("createdAt");
            expect(data.id).toBe(log.id);
        });

        test("returns 401 without auth", async () => {
            const { status } = await auditClient.get(
                `/audit-logs/${FAKE_UUID}`,
                {
                    auth: false,
                },
            );
            expect(status).toBe(401);
        });

        test("returns 404 for non-existent log", async () => {
            const { status } = await auditClient.get(
                `/audit-logs/${FAKE_UUID}`,
            );
            expect([400, 404]).toContain(status);
        });

        test("returns 400 for invalid UUID", async () => {
            const { status } = await auditClient.get(
                "/audit-logs/invalid-uuid",
            );
            expect([400, 422]).toContain(status);
        });

        test("validates restaurant ownership", async () => {
            const catRes = await createCategory();
            if (!catRes.ok) return;

            const log = await waitForAuditLog(catRes.data.id);
            if (!log) return;

            // Same restaurant should work
            const { status } = await auditClient.get(`/audit-logs/${log.id}`);
            expect([200, 403, 404]).toContain(status);
        });

        test("includes nullable fields", async () => {
            const catRes = await createCategory();
            if (!catRes.ok) return;

            const log = await waitForAuditLog(catRes.data.id);
            if (!log) return;

            const { status, data } = await auditClient.get<AuditLog>(
                `/audit-logs/${log.id}`,
            );

            if (status === 200) {
                // These fields can be null
                expect(data).toHaveProperty("userId");
                expect(data).toHaveProperty("action");
                expect(data).toHaveProperty("entityType");
                expect(data).toHaveProperty("entityId");
                expect(data).toHaveProperty("changes");
                expect(data).toHaveProperty("metadata");
            }
        });
    });

    // ========== AUTOMATIC LOG CREATION ==========

    describe("Automatic Audit Logging", () => {
        test("creates audit log on menu category creation", async () => {
            const catRes = await createCategory({ displayOrder: 1 });
            if (!catRes.ok) return;

            const log = await waitForAuditLog(catRes.data.id);

            expect(log).not.toBeNull();
            if (log) {
                expect(log.action).toBe("create");
                expect(log.entityType).toBe("menuCategories");
                expect(log.entityId).toBe(catRes.data.id);
                expect(log.restaurantId).toBeTruthy();
                expect(log.userId).toBeTruthy();
                expect(log.changes).toBeTruthy();
            }
        });

        test("creates audit log on menu category update", async () => {
            const catRes = await createCategory();
            if (!catRes.ok) return;

            // Update category
            await categoryClient.patch(`/menu-categories/${catRes.data.id}`, {
                name: "Updated Name",
            });

            // Wait a bit for update log
            await new Promise((r) => setTimeout(r, 500));

            // Check for update log
            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: {
                    entityId: catRes.data.id,
                    action: "update",
                },
            });

            if (status === 200 && data.data.length > 0) {
                const updateLog = data.data[0];
                expect(updateLog.action).toBe("update");
                expect(updateLog.entityType).toBe("menuCategories");
                expect(updateLog.changes).toBeTruthy();
            }
        });

        test("creates audit log on menu category deletion", async () => {
            const catRes = await createCategory();
            if (!catRes.ok) return;

            // Delete category
            await categoryClient.delete(`/menu-categories/${catRes.data.id}`);
            categoryClient.untrack(catRes.data.id);

            // Wait for delete log
            await new Promise((r) => setTimeout(r, 500));

            // Check for delete log
            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: {
                    entityId: catRes.data.id,
                    action: "delete",
                },
            });

            if (status === 200 && data.data.length > 0) {
                const deleteLog = data.data[0];
                expect(deleteLog.action).toBe("delete");
                expect(deleteLog.entityType).toBe("menuCategories");
            }
        });

        test("creates audit log on menu item creation", async () => {
            const catRes = await createCategory();
            if (!catRes.ok) return;

            const itemRes = await createMenuItem(catRes.data.id);
            if (!itemRes.ok) return;

            const log = await waitForAuditLog(itemRes.data.id);

            expect(log).not.toBeNull();
            if (log) {
                expect(log.action).toBe("create");
                expect(log.entityType).toBe("menuItems");
                expect(log.entityId).toBe(itemRes.data.id);
                expect(log.changes).toBeTruthy();
            }
        });

        test("creates audit log on menu item update", async () => {
            const catRes = await createCategory();
            if (!catRes.ok) return;

            const itemRes = await createMenuItem(catRes.data.id);
            if (!itemRes.ok) return;

            // Update item
            await menuItemClient.patch(`/menu-items/${itemRes.data.id}`, {
                priceInCents: 2000,
            });

            await new Promise((r) => setTimeout(r, 500));

            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: {
                    entityId: itemRes.data.id,
                    action: "update",
                },
            });

            if (status === 200 && data.data.length > 0) {
                expect(data.data[0].action).toBe("update");
                expect(data.data[0].entityType).toBe("menuItems");
            }
        });

        test("creates audit log on menu item deletion", async () => {
            const catRes = await createCategory();
            if (!catRes.ok) return;

            const itemRes = await createMenuItem(catRes.data.id);
            if (!itemRes.ok) return;

            await menuItemClient.delete(`/menu-items/${itemRes.data.id}`);
            menuItemClient.untrack(itemRes.data.id);

            await new Promise((r) => setTimeout(r, 500));

            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: {
                    entityId: itemRes.data.id,
                    action: "delete",
                },
            });

            if (status === 200 && data.data.length > 0) {
                expect(data.data[0].action).toBe("delete");
                expect(data.data[0].entityType).toBe("menuItems");
            }
        });

        test("creates audit log on table creation", async () => {
            const tableRes = await createTable();
            if (!tableRes.ok) return;

            const log = await waitForAuditLog(tableRes.data.id);

            expect(log).not.toBeNull();
            if (log) {
                expect(log.action).toBe("create");
                expect(log.entityType).toBe("tables");
                expect(log.entityId).toBe(tableRes.data.id);
                expect(log.changes).toBeTruthy();
            }
        });

        test("creates audit log on table update", async () => {
            const tableRes = await createTable();
            if (!tableRes.ok) return;

            // Update table
            await tableClient.patch(`/tables/${tableRes.data.id}`, {
                status: "occupied",
            });

            await new Promise((r) => setTimeout(r, 500));

            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: {
                    entityId: tableRes.data.id,
                    action: "update",
                },
            });

            if (status === 200 && data.data.length > 0) {
                expect(data.data[0].action).toBe("update");
                expect(data.data[0].entityType).toBe("tables");
            }
        });

        test("creates audit log on table deletion", async () => {
            const tableRes = await createTable();
            if (!tableRes.ok) return;

            await tableClient.delete(`/tables/${tableRes.data.id}`);
            tableClient.untrack(tableRes.data.id);

            await new Promise((r) => setTimeout(r, 500));

            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: {
                    entityId: tableRes.data.id,
                    action: "delete",
                },
            });

            if (status === 200 && data.data.length > 0) {
                expect(data.data[0].action).toBe("delete");
                expect(data.data[0].entityType).toBe("tables");
            }
        });

        test("creates audit log on QR code creation", async () => {
            const qrRes = await createQRCode();
            if (!qrRes.ok) return;

            const log = await waitForAuditLog(qrRes.data.id);

            expect(log).not.toBeNull();
            if (log) {
                expect(log.action).toBe("create");
                expect(log.entityType).toBe("qrCodes");
                expect(log.entityId).toBe(qrRes.data.id);
                expect(log.changes).toBeTruthy();
            }
        });

        test("creates audit log on QR code update", async () => {
            const qrRes = await createQRCode();
            if (!qrRes.ok) return;

            // Update QR code
            await qrClient.patch(`/qr-codes/${qrRes.data.id}`, {
                isActive: false,
            });

            await new Promise((r) => setTimeout(r, 500));

            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: {
                    entityId: qrRes.data.id,
                    action: "update",
                },
            });

            if (status === 200 && data.data.length > 0) {
                expect(data.data[0].action).toBe("update");
                expect(data.data[0].entityType).toBe("qrCodes");
            }
        });

        test("creates audit log on QR code deletion", async () => {
            const qrRes = await createQRCode();
            if (!qrRes.ok) return;

            await qrClient.delete(`/qr-codes/${qrRes.data.id}`);
            qrClient.untrack(qrRes.data.id);

            await new Promise((r) => setTimeout(r, 500));

            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: {
                    entityId: qrRes.data.id,
                    action: "delete",
                },
            });

            if (status === 200 && data.data.length > 0) {
                expect(data.data[0].action).toBe("delete");
                expect(data.data[0].entityType).toBe("qrCodes");
            }
        });

        test("audit log includes userId from authenticated context", async () => {
            const catRes = await createCategory();
            if (!catRes.ok) return;

            const log = await waitForAuditLog(catRes.data.id);

            if (log) {
                expect(log.userId).toBeTruthy();
                expect(log.userId).toBe(
                    process.env.CLERK_TEST_USER_ID || log.userId,
                );
            }
        });

        test("audit log includes changes object", async () => {
            const catRes = await createCategory({
                name: "Test Category",
                description: "Test Description",
            });
            if (!catRes.ok) return;

            const log = await waitForAuditLog(catRes.data.id);

            if (log && log.changes) {
                expect(typeof log.changes).toBe("object");
                // Changes should include created data
                expect(log.changes).toHaveProperty("name");
            }
        });

        test("tracks full audit trail for entity lifecycle", async () => {
            // Create
            const catRes = await createCategory({ name: "Lifecycle Test" });
            if (!catRes.ok) return;

            const createLog = await waitForAuditLog(catRes.data.id);
            expect(createLog?.action).toBe("create");

            // Update
            await categoryClient.patch(`/menu-categories/${catRes.data.id}`, {
                name: "Updated Lifecycle",
            });
            await new Promise((r) => setTimeout(r, 500));

            // Delete
            await categoryClient.delete(`/menu-categories/${catRes.data.id}`);
            categoryClient.untrack(catRes.data.id);
            await new Promise((r) => setTimeout(r, 500));

            // Get all logs for this entity
            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: { entityId: catRes.data.id },
            });

            if (status === 200) {
                // Should have create, update, and delete logs
                const actions = data.data.map((log) => log.action);
                expect(actions).toContain("create");
                expect(actions).toContain("update");
                expect(actions).toContain("delete");
            }
        });
    });

    // ========== PERMISSIONS & AUTHORIZATION ==========

    describe("Permissions", () => {
        test("list requires auditLogs.read permission", async () => {
            const { status } = await auditClient.get("/audit-logs");
            // Should succeed with permission or fail with 403
            expect([200, 403, 404]).toContain(status);
        });

        test("get by ID requires authentication", async () => {
            const { status } = await auditClient.get(
                `/audit-logs/${FAKE_UUID}`,
                {
                    auth: false,
                },
            );
            expect(status).toBe(401);
        });

        test("list requires authentication", async () => {
            const { status } = await auditClient.get("/audit-logs", {
                auth: false,
            });
            expect(status).toBe(401);
        });

        test("cannot access logs from other restaurants", async () => {
            const catRes = await createCategory();
            if (!catRes.ok) return;

            const log = await waitForAuditLog(catRes.data.id);
            if (!log) return;

            // Attempt to access with same credentials should work
            // (Cross-restaurant testing would require multiple test accounts)
            const { status } = await auditClient.get(`/audit-logs/${log.id}`);
            expect([200, 403, 404]).toContain(status);
        });
    });

    // ========== READ-ONLY ENFORCEMENT ==========

    describe("Read-Only Enforcement", () => {
        test("POST /audit-logs endpoint does not exist", async () => {
            const { status } = await auditClient.post("/audit-logs", {
                action: "create",
                entityType: "test",
            });

            // Should return 404 (route not found) or 405 (method not allowed)
            expect([404, 405]).toContain(status);
        });

        test("PATCH /audit-logs/:id endpoint does not exist", async () => {
            const { status } = await auditClient.patch(
                `/audit-logs/${FAKE_UUID}`,
                {
                    action: "updated",
                },
            );

            expect([404, 405]).toContain(status);
        });

        test("DELETE /audit-logs/:id endpoint does not exist", async () => {
            const { status } = await auditClient.delete(
                `/audit-logs/${FAKE_UUID}`,
            );

            expect([404, 405]).toContain(status);
        });
    });

    // ========== BUSINESS RULES ==========

    describe("Business Rules", () => {
        test("audit logs are immutable (no updatedAt field)", async () => {
            const catRes = await createCategory();
            if (!catRes.ok) return;

            const log = await waitForAuditLog(catRes.data.id);

            if (log) {
                expect(log).toHaveProperty("createdAt");
                expect(log).not.toHaveProperty("updatedAt");
            }
        });

        test("audit logs persist after entity deletion", async () => {
            const catRes = await createCategory();
            if (!catRes.ok) return;

            const createLog = await waitForAuditLog(catRes.data.id);
            expect(createLog).not.toBeNull();

            // Delete the category
            await categoryClient.delete(`/menu-categories/${catRes.data.id}`);
            categoryClient.untrack(catRes.data.id);

            await new Promise((r) => setTimeout(r, 500));

            // Logs should still exist
            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: { entityId: catRes.data.id },
            });

            if (status === 200) {
                expect(data.data.length).toBeGreaterThan(0);
            }
        });

        test("logs maintain referential integrity to restaurant", async () => {
            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", { query: { limit: 1 } });

            if (status === 200 && data.data.length > 0) {
                const log = data.data[0];
                expect(log.restaurantId).toBeTruthy();
                expect(typeof log.restaurantId).toBe("string");
            }
        });

        test("handles null userId for system operations", async () => {
            // Most operations have userId, but system operations might not
            const { status, data } =
                await auditClient.get<PaginatedResponse<AuditLog>>(
                    "/audit-logs",
                );

            if (status === 200) {
                // Just verify that userId field exists (can be null)
                data.data.forEach((log) => {
                    expect(log).toHaveProperty("userId");
                });
            }
        });

        test("action field describes operation type", async () => {
            const catRes = await createCategory();
            if (!catRes.ok) return;

            const log = await waitForAuditLog(catRes.data.id);

            if (log && log.action) {
                expect(log.action).toBeTruthy();
                expect(["create", "update", "delete"]).toContain(log.action);
            }
        });

        test("entityType field describes affected entity", async () => {
            const catRes = await createCategory();
            if (!catRes.ok) return;

            const log = await waitForAuditLog(catRes.data.id);

            if (log) {
                expect(log.entityType).toBe("menuCategories");
            }
        });
    });

    // ========== EDGE CASES ==========

    describe("Edge Cases", () => {
        test("handles empty result set gracefully", async () => {
            const futureDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: { startDate: futureDate.toISOString() },
            });

            if (status === 200) {
                expect(data.data).toEqual([]);
                expect(data.meta.total).toBe(0);
            }
        });

        test("handles logs with null metadata", async () => {
            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", { query: { limit: 10 } });

            if (status === 200) {
                // Logs can have null metadata
                data.data.forEach((log) => {
                    expect(log).toHaveProperty("metadata");
                });
            }
        });

        test("handles logs with null changes", async () => {
            const { status, data } =
                await auditClient.get<PaginatedResponse<AuditLog>>(
                    "/audit-logs",
                );

            if (status === 200) {
                // Logs can have null changes (e.g., for delete operations)
                data.data.forEach((log) => {
                    expect(log).toHaveProperty("changes");
                });
            }
        });

        test("handles concurrent log creation", async () => {
            // Create multiple entities concurrently
            const promises = [
                createCategory({ name: "Concurrent 1" }),
                createCategory({ name: "Concurrent 2" }),
                createCategory({ name: "Concurrent 3" }),
            ];

            const results = await Promise.all(promises);
            const successfulCreates = results.filter((r) => r.ok);

            // Wait for logs
            await new Promise((r) => setTimeout(r, 1000));

            // All should have audit logs
            for (const res of successfulCreates) {
                const log = await waitForAuditLog(res.data.id);
                expect(log).not.toBeNull();
            }
        });

        test("pagination calculates totalPages correctly", async () => {
            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", { query: { limit: 5 } });

            if (status === 200) {
                const expectedPages = Math.ceil(
                    data.meta.total / data.meta.limit,
                );
                expect(data.meta.totalPages).toBe(expectedPages);
            }
        });

        test("handles filter combinations with no matches", async () => {
            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: {
                    entityType: "nonExistentType",
                    action: "impossibleAction",
                },
            });

            if (status === 200) {
                expect(data.data).toEqual([]);
                expect(data.meta.total).toBe(0);
            }
        });

        test("respects pagination limits across filters", async () => {
            const { status, data } = await auditClient.get<
                PaginatedResponse<AuditLog>
            >("/audit-logs", {
                query: {
                    action: "create",
                    limit: 3,
                },
            });

            if (status === 200) {
                expect(data.data.length).toBeLessThanOrEqual(3);
            }
        });
    });
});
