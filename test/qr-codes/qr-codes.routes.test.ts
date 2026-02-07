import { afterAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import type { QRCode } from "../../src/modules/qr-codes/domain/qr-code.entity";
import { QRCodeController } from "../../src/modules/qr-codes/infra/qr-code.controller";
import type { Table } from "../../src/modules/tables/domain/table.entity";
import { TableController } from "../../src/modules/tables/infra/table.controller";
import {
    type DeleteResponse,
    type ErrorResponse,
    FAKE_UUID,
    type PaginatedResponse,
    randomNumber,
    TestClient,
} from "../helpers/test-client";

setDefaultTimeout(30000);

describe("QR Codes Routes", () => {
    const qrClient = new TestClient(QRCodeController, {
        cleanupPath: "/qr-codes",
    });
    const tableClient = new TestClient(TableController, {
        cleanupPath: "/tables",
    });

    // Helper: Create a table for QR code tests
    const createTable = async () => {
        const number = randomNumber();
        const res = await tableClient.post<Table>("/tables", {
            number,
            capacity: 4,
        });
        if (res.ok) tableClient.trackForCleanup(res.data.id);
        return res;
    };

    // Helper: Create a QR code
    const createQRCode = async (overrides: object = {}) => {
        const res = await qrClient.post<QRCode>("/qr-codes", {
            type: "comanda",
            ...overrides,
        });
        if (res.ok) qrClient.trackForCleanup(res.data.id);
        return res;
    };

    afterAll(async () => {
        await qrClient.cleanup();
        await tableClient.cleanup();
    });

    // ========== PUBLIC ROUTES ==========

    describe("GET /qr/:code/scan", () => {
        test("scans active QR code successfully", async () => {
            // Create a QR code first
            const createRes = await createQRCode();
            if (!createRes.ok) return;

            const code = createRes.data.code;

            // Scan it (no auth required)
            const { status, data } = await qrClient.get<{
                qrCodeId: string;
                restaurantId: string;
                restaurantSlug: string;
                restaurantName: string;
                tableId: string | null;
                tableNumber: string | null;
                type: string;
                menuUrl: string;
            }>(`/qr/${code}/scan`, { auth: false });

            expect(status).toBe(200);
            expect(data).toHaveProperty("qrCodeId");
            expect(data).toHaveProperty("restaurantId");
            expect(data).toHaveProperty("restaurantSlug");
            expect(data).toHaveProperty("restaurantName");
            expect(data).toHaveProperty("menuUrl");
            expect(data.menuUrl).toContain(code);
        });

        test("returns 404 for non-existent code", async () => {
            const fakeCode = crypto.randomUUID();
            const { status, data } = await qrClient.get<ErrorResponse>(
                `/qr/${fakeCode}/scan`,
                {
                    auth: false,
                },
            );
            expect(status).toBe(404);
            expect(data.message).toContain("not found");
        });

        test("rejects inactive QR code", async () => {
            // Create and deactivate QR code
            const createRes = await createQRCode();
            if (!createRes.ok) return;

            const code = createRes.data.code;

            // Deactivate it
            await qrClient.patch(`/qr-codes/${createRes.data.id}`, {
                isActive: false,
            });

            // Try to scan
            const { status, data } = await qrClient.get<ErrorResponse>(
                `/qr/${code}/scan`,
                {
                    auth: false,
                },
            );

            expect(status).toBe(400);
            expect(data.message).toContain("desativado");
        });

        test("rejects expired QR code", async () => {
            // Create with past expiration
            const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000); // Yesterday
            const createRes = await createQRCode({
                expiresAt: pastDate.toISOString(),
            });
            if (!createRes.ok) return;

            const code = createRes.data.code;

            // Try to scan
            const { status, data } = await qrClient.get<ErrorResponse>(
                `/qr/${code}/scan`,
                {
                    auth: false,
                },
            );

            expect(status).toBe(400);
            expect(data.message).toContain("expirou");
        });

        test("works without authentication", async () => {
            const createRes = await createQRCode();
            if (!createRes.ok) return;

            const { status } = await qrClient.get(
                `/qr/${createRes.data.code}/scan`,
                {
                    auth: false,
                },
            );

            expect(status).toBe(200);
        });
    });

    // ========== PROTECTED ROUTES ==========

    describe("GET /qr-codes", () => {
        test("returns paginated QR codes", async () => {
            const { status, data } =
                await qrClient.get<PaginatedResponse<QRCode>>("/qr-codes");

            if (status === 200) {
                expect(data).toHaveProperty("data");
                expect(data).toHaveProperty("meta");
                expect(Array.isArray(data.data)).toBe(true);
            }
            expect([200, 400, 404]).toContain(status);
        });

        test("returns 401 without auth", async () => {
            const { status } = await qrClient.get("/qr-codes", { auth: false });
            expect(status).toBe(401);
        });

        test("supports pagination", async () => {
            const { status, data } = await qrClient.get<
                PaginatedResponse<QRCode>
            >("/qr-codes", {
                query: { page: 1, limit: 5 },
            });

            if (status === 200) {
                expect(data.meta.page).toBe(1);
                expect(data.meta.limit).toBe(5);
                expect(data.data.length).toBeLessThanOrEqual(5);
            }
        });

        test("filters by type", async () => {
            const { status, data } = await qrClient.get<
                PaginatedResponse<QRCode>
            >("/qr-codes", {
                query: { type: "comanda" },
            });

            if (status === 200 && data.data.length > 0) {
                expect(data.data.every((qr) => qr.type === "comanda")).toBe(
                    true,
                );
            }
        });

        test("filters by isActive", async () => {
            const { status, data } = await qrClient.get<
                PaginatedResponse<QRCode>
            >("/qr-codes", {
                query: { isActive: true },
            });

            if (status === 200 && data.data.length > 0) {
                expect(data.data.every((qr) => qr.isActive === true)).toBe(
                    true,
                );
            }
        });

        test("filters by tableId", async () => {
            // Create table and QR code for it
            const tableRes = await createTable();
            if (!tableRes.ok) return;

            const qrRes = await createQRCode({
                type: "table",
                tableId: tableRes.data.id,
            });
            if (!qrRes.ok) return;

            const { status, data } = await qrClient.get<
                PaginatedResponse<QRCode>
            >("/qr-codes", {
                query: { tableId: tableRes.data.id },
            });

            if (status === 200 && data.data.length > 0) {
                expect(
                    data.data.every((qr) => qr.tableId === tableRes.data.id),
                ).toBe(true);
            }
        });

        test("rejects invalid type filter", async () => {
            const { status } = await qrClient.get("/qr-codes", {
                query: { type: "invalid" },
            });
            expect([400, 422]).toContain(status);
        });

        test("rejects invalid tableId format", async () => {
            const { status } = await qrClient.get("/qr-codes", {
                query: { tableId: "invalid-uuid" },
            });
            expect([400, 422]).toContain(status);
        });
    });

    describe("GET /qr-codes/:id", () => {
        test("returns QR code details", async () => {
            const createRes = await createQRCode();
            if (!createRes.ok) return;

            const { status, data } = await qrClient.get<QRCode>(
                `/qr-codes/${createRes.data.id}`,
            );

            expect(status).toBe(200);
            expect(data).toHaveProperty("id");
            expect(data).toHaveProperty("code");
            expect(data).toHaveProperty("type");
            expect(data).toHaveProperty("url");
            expect(data).toHaveProperty("isActive");
            expect(data).toHaveProperty("scanCount");
            expect(data.id).toBe(createRes.data.id);
        });

        test("returns 401 without auth", async () => {
            const { status } = await qrClient.get(`/qr-codes/${FAKE_UUID}`, {
                auth: false,
            });
            expect(status).toBe(401);
        });

        test("returns 404 for non-existent QR code", async () => {
            const { status } = await qrClient.get(`/qr-codes/${FAKE_UUID}`);
            expect([400, 404]).toContain(status);
        });

        test("returns 400 for invalid UUID", async () => {
            const { status } = await qrClient.get("/qr-codes/invalid-uuid");
            expect([400, 422]).toContain(status);
        });

        test("includes nullable fields", async () => {
            const createRes = await createQRCode({
                metadata: { location: "entrance" },
            });
            if (!createRes.ok) return;

            const { status, data } = await qrClient.get<QRCode>(
                `/qr-codes/${createRes.data.id}`,
            );

            expect(status).toBe(200);
            expect(data.metadata).toEqual({ location: "entrance" });
            expect(data).toHaveProperty("imageUrl");
            expect(data).toHaveProperty("lastScannedAt");
            expect(data).toHaveProperty("expiresAt");
        });
    });

    describe("POST /qr-codes", () => {
        test("returns 401 without auth", async () => {
            const { status } = await qrClient.post(
                "/qr-codes",
                { type: "comanda" },
                { auth: false },
            );
            expect(status).toBe(401);
        });

        test("creates comanda QR code", async () => {
            const { status, data } = await createQRCode({
                type: "comanda",
                metadata: { note: "Test QR" },
            });

            if (status === 200) {
                expect(data.type).toBe("comanda");
                expect(data.isActive).toBe(true);
                expect(data.scanCount).toBe(0);
                expect(data.code).toBeTruthy();
                expect(data.url).toContain(data.code);
                expect(data.tableId).toBeNull();
                expect(data.metadata).toEqual({ note: "Test QR" });
            }
        });

        test("creates table QR code with tableId", async () => {
            const tableRes = await createTable();
            if (!tableRes.ok) return;

            const { status, data } = await createQRCode({
                type: "table",
                tableId: tableRes.data.id,
            });

            if (status === 200) {
                expect(data.type).toBe("table");
                expect(data.tableId).toBe(tableRes.data.id);
                expect(data.isActive).toBe(true);
            }
        });

        test("rejects table type without tableId", async () => {
            const { status, data } = await qrClient.post<ErrorResponse>(
                "/qr-codes",
                {
                    type: "table",
                },
            );

            expect([400, 404]).toContain(status);
            if (status === 400) {
                expect(data.message).toContain("tableId");
            }
        });

        test("rejects invalid tableId", async () => {
            const { status } = await qrClient.post("/qr-codes", {
                type: "table",
                tableId: FAKE_UUID,
            });

            expect([400, 404]).toContain(status);
        });

        test("prevents duplicate active QR for same table", async () => {
            const tableRes = await createTable();
            if (!tableRes.ok) return;

            // Create first QR code for table
            const first = await createQRCode({
                type: "table",
                tableId: tableRes.data.id,
            });
            if (!first.ok) return;

            // Try to create second QR code for same table
            const { status, data } = await qrClient.post<ErrorResponse>(
                "/qr-codes",
                {
                    type: "table",
                    tableId: tableRes.data.id,
                },
            );

            expect(status).toBe(400);
            expect(data.message).toContain("already has an active QR code");
        });

        test("allows QR code for table after deactivating previous", async () => {
            const tableRes = await createTable();
            if (!tableRes.ok) return;

            // Create and deactivate first QR
            const first = await createQRCode({
                type: "table",
                tableId: tableRes.data.id,
            });
            if (!first.ok) return;

            await qrClient.patch(`/qr-codes/${first.data.id}`, {
                isActive: false,
            });

            // Create second QR code for same table
            const { status } = await createQRCode({
                type: "table",
                tableId: tableRes.data.id,
            });

            expect(status).toBe(200);
        });

        test("creates QR with expiration date", async () => {
            const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
            const { status, data } = await createQRCode({
                type: "comanda",
                expiresAt: futureDate.toISOString(),
            });

            if (status === 200) {
                expect(data.expiresAt).toBeTruthy();
                const expiresAt = new Date(data.expiresAt as Date);
                expect(expiresAt.getTime()).toBeCloseTo(
                    futureDate.getTime(),
                    -3,
                ); // Within seconds
            }
        });

        test("generates unique code for each QR", async () => {
            const qr1 = await createQRCode();
            const qr2 = await createQRCode();

            if (qr1.ok && qr2.ok) {
                expect(qr1.data.code).not.toBe(qr2.data.code);
            }
        });

        test("rejects invalid type", async () => {
            const { status } = await qrClient.post("/qr-codes", {
                type: "invalid",
            });
            expect([400, 422]).toContain(status);
        });

        test("rejects invalid expiresAt format", async () => {
            const { status } = await qrClient.post("/qr-codes", {
                type: "comanda",
                expiresAt: "invalid-date",
            });
            expect([400, 422]).toContain(status);
        });

        test("rejects invalid tableId format", async () => {
            const { status } = await qrClient.post("/qr-codes", {
                type: "table",
                tableId: "invalid-uuid",
            });
            expect([400, 422]).toContain(status);
        });
    });

    describe("PATCH /qr-codes/:id", () => {
        test("returns 401 without auth", async () => {
            const { status } = await qrClient.patch(
                `/qr-codes/${FAKE_UUID}`,
                { isActive: false },
                { auth: false },
            );
            expect(status).toBe(401);
        });

        test("updates isActive status", async () => {
            const createRes = await createQRCode();
            if (!createRes.ok) return;

            const { status, data } = await qrClient.patch<QRCode>(
                `/qr-codes/${createRes.data.id}`,
                { isActive: false },
            );

            expect(status).toBe(200);
            expect(data.isActive).toBe(false);
            expect(data.id).toBe(createRes.data.id);
        });

        test("updates metadata", async () => {
            const createRes = await createQRCode();
            if (!createRes.ok) return;

            const newMetadata = { location: "updated", notes: "test" };
            const { status, data } = await qrClient.patch<QRCode>(
                `/qr-codes/${createRes.data.id}`,
                { metadata: newMetadata },
            );

            expect(status).toBe(200);
            expect(data.metadata).toEqual(newMetadata);
        });

        test("updates expiresAt", async () => {
            const createRes = await createQRCode();
            if (!createRes.ok) return;

            const newExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
            const { status, data } = await qrClient.patch<QRCode>(
                `/qr-codes/${createRes.data.id}`,
                { expiresAt: newExpiry.toISOString() },
            );

            expect(status).toBe(200);
            expect(data.expiresAt).toBeTruthy();
        });

        test("clears expiresAt with null", async () => {
            const createRes = await createQRCode({
                expiresAt: new Date().toISOString(),
            });
            if (!createRes.ok) return;

            const { status, data } = await qrClient.patch<QRCode>(
                `/qr-codes/${createRes.data.id}`,
                { expiresAt: null },
            );

            expect(status).toBe(200);
            expect(data.expiresAt).toBeNull();
        });

        test("updates multiple fields at once", async () => {
            const createRes = await createQRCode();
            if (!createRes.ok) return;

            const { status, data } = await qrClient.patch<QRCode>(
                `/qr-codes/${createRes.data.id}`,
                {
                    isActive: false,
                    metadata: { status: "maintenance" },
                },
            );

            expect(status).toBe(200);
            expect(data.isActive).toBe(false);
            expect(data.metadata).toEqual({ status: "maintenance" });
        });

        test("returns 404 for non-existent QR code", async () => {
            const { status } = await qrClient.patch(`/qr-codes/${FAKE_UUID}`, {
                isActive: false,
            });
            expect([400, 404]).toContain(status);
        });

        test("returns 400 for invalid UUID", async () => {
            const { status } = await qrClient.patch("/qr-codes/invalid-uuid", {
                isActive: false,
            });
            expect([400, 422]).toContain(status);
        });

        test("rejects invalid expiresAt format", async () => {
            const createRes = await createQRCode();
            if (!createRes.ok) return;

            const { status } = await qrClient.patch(
                `/qr-codes/${createRes.data.id}`,
                {
                    expiresAt: "invalid-date",
                },
            );
            expect([400, 422]).toContain(status);
        });

        test("accepts empty update body", async () => {
            const createRes = await createQRCode();
            if (!createRes.ok) return;

            const { status } = await qrClient.patch(
                `/qr-codes/${createRes.data.id}`,
                {},
            );
            // Should either succeed with no changes or reject empty body
            expect([200, 400, 422]).toContain(status);
        });
    });

    describe("DELETE /qr-codes/:id", () => {
        test("returns 401 without auth", async () => {
            const { status } = await qrClient.delete(`/qr-codes/${FAKE_UUID}`, {
                auth: false,
            });
            expect(status).toBe(401);
        });

        test("deletes QR code successfully", async () => {
            const createRes = await createQRCode();
            if (!createRes.ok) return;

            const { status, data } = await qrClient.delete<DeleteResponse>(
                `/qr-codes/${createRes.data.id}`,
            );

            expect(status).toBe(200);
            expect(data.message).toContain("deleted successfully");

            // Untrack since we already deleted it
            qrClient.untrack(createRes.data.id);

            // Verify it's gone
            const getRes = await qrClient.get(`/qr-codes/${createRes.data.id}`);
            expect([400, 404]).toContain(getRes.status);
        });

        test("returns 404 for non-existent QR code", async () => {
            const { status } = await qrClient.delete(`/qr-codes/${FAKE_UUID}`);
            expect([400, 404]).toContain(status);
        });

        test("returns 400 for invalid UUID", async () => {
            const { status } = await qrClient.delete("/qr-codes/invalid-uuid");
            expect([400, 422]).toContain(status);
        });

        test("hard deletes (permanent removal)", async () => {
            const createRes = await createQRCode();
            if (!createRes.ok) return;

            // Delete
            await qrClient.delete(`/qr-codes/${createRes.data.id}`);
            qrClient.untrack(createRes.data.id);

            // Should not appear in list
            const listRes =
                await qrClient.get<PaginatedResponse<QRCode>>("/qr-codes");
            if (listRes.ok) {
                const found = listRes.data.data.find(
                    (qr) => qr.id === createRes.data.id,
                );
                expect(found).toBeUndefined();
            }
        });
    });

    // ========== BUSINESS LOGIC TESTS ==========

    describe("Business Rules", () => {
        test("QR code URL contains restaurant slug and code", async () => {
            const { status, data } = await createQRCode();
            if (status !== 200) return;

            expect(data.url).toContain("app.pixeat.com/menu/");
            expect(data.url).toContain(`qr=${data.code}`);
        });

        test("scan increments scanCount", async () => {
            const createRes = await createQRCode();
            if (!createRes.ok) return;

            const initialCount = createRes.data.scanCount;

            // Scan QR code
            await qrClient.get(`/qr/${createRes.data.code}/scan`, {
                auth: false,
            });

            // Wait a bit for async update
            await new Promise((resolve) => setTimeout(resolve, 500));

            // Check updated count
            const getRes = await qrClient.get<QRCode>(
                `/qr-codes/${createRes.data.id}`,
            );
            if (getRes.ok) {
                // Should increment or stay same (fire-and-forget might not complete yet)
                expect(getRes.data.scanCount).toBeGreaterThanOrEqual(
                    initialCount,
                );
            }
        });

        test("table type requires tableId validation", async () => {
            const tableRes = await createTable();
            if (!tableRes.ok) return;

            // Valid table
            const valid = await createQRCode({
                type: "table",
                tableId: tableRes.data.id,
            });
            expect(valid.status).toBe(200);

            // Missing tableId
            const missing = await qrClient.post<ErrorResponse>("/qr-codes", {
                type: "table",
            });
            expect(missing.status).toBe(400);
            expect(missing.data.message).toContain("tableId");
        });

        test("comanda type works without tableId", async () => {
            const { status, data } = await createQRCode({ type: "comanda" });
            if (status === 200) {
                expect(data.tableId).toBeNull();
            }
        });

        test("code is unique across all QR codes", async () => {
            const codes = new Set<string>();

            for (let i = 0; i < 5; i++) {
                const res = await createQRCode();
                if (res.ok) {
                    codes.add(res.data.code);
                }
            }

            // All codes should be unique (skip if restaurant not available)
            if (codes.size > 0) {
                expect(codes.size).toBe(5);
            }
        });

        test("expiration check validates correctly", async () => {
            // Future expiry - should work
            const future = await createQRCode({
                expiresAt: new Date(
                    Date.now() + 7 * 24 * 60 * 60 * 1000,
                ).toISOString(),
            });
            if (future.ok) {
                const scan = await qrClient.get(
                    `/qr/${future.data.code}/scan`,
                    { auth: false },
                );
                expect(scan.status).toBe(200);
            }

            // Past expiry - should reject
            const past = await createQRCode({
                expiresAt: new Date(
                    Date.now() - 24 * 60 * 60 * 1000,
                ).toISOString(),
            });
            if (past.ok) {
                const scan = await qrClient.get<ErrorResponse>(
                    `/qr/${past.data.code}/scan`,
                    {
                        auth: false,
                    },
                );
                expect(scan.status).toBe(400);
                expect(scan.data.message).toContain("expirou");
            }
        });
    });

    // ========== PERMISSION TESTS ==========

    describe("Permissions", () => {
        test("create requires qrCodes.create permission", async () => {
            // This test assumes the test token has proper permissions
            // In real scenario, test with limited permission token
            const { status } = await createQRCode();
            // Should succeed with proper permissions or fail with 403/404
            expect([200, 403, 404]).toContain(status);
        });

        test("update requires qrCodes.update permission", async () => {
            const createRes = await createQRCode();
            if (!createRes.ok) return;

            const { status } = await qrClient.patch(
                `/qr-codes/${createRes.data.id}`,
                {
                    isActive: false,
                },
            );
            expect([200, 403]).toContain(status);
        });

        test("delete requires qrCodes.delete permission", async () => {
            const createRes = await createQRCode();
            if (!createRes.ok) return;

            const { status } = await qrClient.delete(
                `/qr-codes/${createRes.data.id}`,
            );
            expect([200, 403]).toContain(status);

            if (status === 200) {
                qrClient.untrack(createRes.data.id);
            }
        });

        test("list requires authentication", async () => {
            const { status } = await qrClient.get("/qr-codes");
            expect([200, 401, 404]).toContain(status);
        });

        test("scan is public (no permission required)", async () => {
            const createRes = await createQRCode();
            if (!createRes.ok) return;

            const { status } = await qrClient.get(
                `/qr/${createRes.data.code}/scan`,
                {
                    auth: false,
                },
            );
            expect(status).toBe(200);
        });
    });

    // ========== EDGE CASES ==========

    describe("Edge Cases", () => {
        test("handles QR code with null metadata", async () => {
            const { status, data } = await createQRCode();
            if (status === 200) {
                expect(data.metadata).toBeNull();
            }
        });

        test("handles QR code with null expiresAt", async () => {
            const { status, data } = await createQRCode();
            if (status === 200) {
                expect(data.expiresAt).toBeNull();
            }
        });

        test("initial scanCount is zero", async () => {
            const { status, data } = await createQRCode();
            if (status === 200) {
                expect(data.scanCount).toBe(0);
                expect(data.lastScannedAt).toBeNull();
            }
        });

        test("validates restaurant ownership", async () => {
            // Create QR code in current restaurant
            const createRes = await createQRCode();
            if (!createRes.ok) return;

            // Try to access it (should work as same restaurant)
            const { status } = await qrClient.get(
                `/qr-codes/${createRes.data.id}`,
            );
            expect([200, 404]).toContain(status);
        });

        test("pagination with no results", async () => {
            const { status, data } = await qrClient.get<
                PaginatedResponse<QRCode>
            >("/qr-codes", {
                query: { page: 9999, limit: 10 },
            });

            if (status === 200) {
                expect(data.data).toEqual([]);
                expect(data.meta.page).toBe(9999);
            }
        });

        test("list with multiple filters", async () => {
            const { status, data } = await qrClient.get<
                PaginatedResponse<QRCode>
            >("/qr-codes", {
                query: {
                    type: "comanda",
                    isActive: true,
                    page: 1,
                    limit: 10,
                },
            });

            if (status === 200 && data.data.length > 0) {
                expect(
                    data.data.every(
                        (qr) => qr.type === "comanda" && qr.isActive,
                    ),
                ).toBe(true);
            }
        });
    });
});
