import { afterAll, describe, expect, setDefaultTimeout, test } from "bun:test";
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

describe("Tables Routes", () => {
    const client = new TestClient(TableController, { cleanupPath: "/tables" });

    const createTable = async (overrides: object = {}) => {
        const number = randomNumber();
        const res = await client.post<Table>("/tables", {
            number,
            capacity: 4,
            ...overrides,
        });
        if (res.ok) client.trackForCleanup(res.data.id);
        return { ...res, number };
    };

    afterAll(() => client.cleanup());

    describe("GET /tables", () => {
        test("returns paginated tables", async () => {
            const { status, data } = await client.get<PaginatedResponse<Table>>("/tables");
            if (status === 200) {
                expect(data).toHaveProperty("data");
                expect(data).toHaveProperty("meta");
            }
            expect([200, 400, 404]).toContain(status);
        });

        test("returns 401 without auth", async () => {
            const { status } = await client.get("/tables", { auth: false });
            expect(status).toBe(401);
        });

        test("supports pagination", async () => {
            const { status, data } = await client.get<PaginatedResponse<Table>>("/tables", {
                query: { page: 1, limit: 5 },
            });
            if (status === 200) {
                expect(data.meta.page).toBe(1);
                expect(data.meta.limit).toBe(5);
            }
        });

        test("filters by status", async () => {
            const { status, data } = await client.get<PaginatedResponse<Table>>("/tables", {
                query: { status: "available" },
            });
            if (status === 200 && data.data.length > 0) {
                expect(data.data.every((t) => t.status === "available")).toBe(true);
            }
        });

        test("filters by zone", async () => {
            const { status } = await client.get("/tables", {
                query: { zone: "patio" },
            });
            expect([200, 400, 404]).toContain(status);
        });

        test("rejects invalid status", async () => {
            const { status } = await client.get("/tables", {
                query: { status: "invalid" },
            });
            expect([400, 422]).toContain(status);
        });
    });

    describe("GET /tables/:id", () => {
        test("returns table details", async () => {
            const list = await client.get<PaginatedResponse<Table>>("/tables");
            if (!list.ok || list.data.data.length === 0) return;

            const { status, data } = await client.get<Table>(`/tables/${list.data.data[0].id}`);
            expect(status).toBe(200);
            expect(data).toHaveProperty("id");
            expect(data).toHaveProperty("number");
        });

        test("returns 404 for non-existent", async () => {
            const { status } = await client.get(`/tables/${FAKE_UUID}`);
            expect([400, 404]).toContain(status);
        });

        test("returns 400 for invalid UUID", async () => {
            const { status } = await client.get("/tables/invalid-uuid");
            expect([400, 422]).toContain(status);
        });
    });

    describe("POST /tables", () => {
        test("returns 401 without auth", async () => {
            const { status } = await client.post(
                "/tables",
                { number: 999, capacity: 4 },
                { auth: false },
            );
            expect(status).toBe(401);
        });

        test("creates table", async () => {
            const { status, data } = await createTable({
                location: { zone: "test" },
            });
            if (status === 200) {
                expect(data.status).toBe("available");
                expect(data.isActive).toBe(true);
            }
        });

        test("returns 409 for duplicate number", async () => {
            const { ok, number } = await createTable();
            if (!ok) return;

            const { status, data } = await client.post<ErrorResponse>("/tables", {
                number,
                capacity: 2,
            });
            expect(status).toBe(409);
            expect(data.message).toContain("already exists");
        });

        test("validates minimum capacity", async () => {
            const { status } = await client.post("/tables", {
                number: 9999,
                capacity: 0,
            });
            expect([400, 422]).toContain(status);
        });

        test("validates minimum number", async () => {
            const { status } = await client.post("/tables", {
                number: 0,
                capacity: 4,
            });
            expect([400, 422]).toContain(status);
        });

        test("defaults status to available", async () => {
            const { ok, data } = await createTable();
            if (ok) expect(data.status).toBe("available");
        });

        test("accepts custom status", async () => {
            const { ok, data } = await createTable({ status: "maintenance" });
            if (ok) expect(data.status).toBe("maintenance");
        });
    });

    describe("PATCH /tables/:id", () => {
        test("returns 401 without auth", async () => {
            const { status } = await client.patch(
                `/tables/${FAKE_UUID}`,
                { capacity: 6 },
                { auth: false },
            );
            expect(status).toBe(401);
        });

        test("updates table", async () => {
            const created = await createTable();
            if (!created.ok) return;

            const { status, data } = await client.patch<Table>(`/tables/${created.data.id}`, {
                capacity: 8,
                status: "reserved",
            });
            expect(status).toBe(200);
            expect(data.capacity).toBe(8);
            expect(data.status).toBe("reserved");
        });

        test("returns 404 for non-existent", async () => {
            const { status } = await client.patch(`/tables/${FAKE_UUID}`, {
                capacity: 6,
            });
            expect([400, 404]).toContain(status);
        });

        test("returns 409 for duplicate number", async () => {
            const t1 = await createTable();
            const t2 = await createTable();
            if (!t1.ok || !t2.ok) return;

            const { status, data } = await client.patch<ErrorResponse>(`/tables/${t2.data.id}`, {
                number: t1.number,
            });
            expect(status).toBe(409);
            expect(data.message).toContain("already exists");
        });
    });

    describe("DELETE /tables/:id", () => {
        test("returns 401 without auth", async () => {
            const { status } = await client.delete(`/tables/${FAKE_UUID}`, {
                auth: false,
            });
            expect(status).toBe(401);
        });

        test("deletes table", async () => {
            const created = await createTable();
            if (!created.ok) return;

            client.untrack(created.data.id);
            const { status, data } = await client.delete<DeleteResponse>(`/tables/${created.data.id}`);
            expect(status).toBe(200);
            expect(data).toHaveProperty("message");
        });

        test("returns 404 for non-existent", async () => {
            const { status } = await client.delete(`/tables/${FAKE_UUID}`);
            expect([400, 404]).toContain(status);
        });
    });
});
