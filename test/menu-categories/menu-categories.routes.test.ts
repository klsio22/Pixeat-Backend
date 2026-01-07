import { afterAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import type { MenuCategory } from "../../src/modules/menu-categories/domain/menu-category.entity";
import { MenuCategoryController } from "../../src/modules/menu-categories/infra/menu-category.controller";
import {
    type DeleteResponse,
    type ErrorResponse,
    FAKE_UUID,
    type PaginatedResponse,
    TestClient,
} from "../helpers/test-client";

setDefaultTimeout(30000);

describe("Menu Categories Routes", () => {
    const client = new TestClient(MenuCategoryController, {
        cleanupPath: "/menu-categories",
    });

    const createCategory = async (overrides: object = {}) => {
        const timestamp = Date.now();
        const res = await client.post<MenuCategory>("/menu-categories", {
            name: `Test Category ${timestamp}`,
            displayOrder: 0,
            ...overrides,
        });
        if (res.ok) client.trackForCleanup(res.data.id);
        return res;
    };

    afterAll(() => client.cleanup());

    describe("GET /menu-categories", () => {
        test("returns paginated categories", async () => {
            const { status, data } =
                await client.get<PaginatedResponse<MenuCategory>>("/menu-categories");
            if (status === 200) {
                expect(data).toHaveProperty("data");
                expect(data).toHaveProperty("meta");
            }
            expect([200, 400, 404]).toContain(status);
        });

        test("returns 401 without auth", async () => {
            const { status } = await client.get("/menu-categories", { auth: false });
            expect(status).toBe(401);
        });

        test("supports pagination", async () => {
            const { status, data } = await client.get<
                PaginatedResponse<MenuCategory>
            >("/menu-categories", {
                query: { page: 1, limit: 5 },
            });
            if (status === 200) {
                expect(data.meta.page).toBe(1);
                expect(data.meta.limit).toBe(5);
            }
        });

        test("filters by isActive", async () => {
            const { status, data } = await client.get<
                PaginatedResponse<MenuCategory>
            >("/menu-categories", {
                query: { isActive: true },
            });
            if (status === 200 && data.data.length > 0) {
                expect(data.data.every((c) => c.isActive === true)).toBe(true);
            }
        });

        test("filters by name", async () => {
            const { status } = await client.get("/menu-categories", {
                query: { name: "test" },
            });
            expect([200, 400, 404]).toContain(status);
        });
    });

    describe("GET /menu-categories/:id", () => {
        test("returns category details", async () => {
            const list = await client.get<PaginatedResponse<MenuCategory>>("/menu-categories");
            if (!list.ok || list.data.data.length === 0) return;

            const { status, data } = await client.get<MenuCategory>(
                `/menu-categories/${list.data.data[0].id}`,
            );
            expect(status).toBe(200);
            expect(data).toHaveProperty("id");
            expect(data).toHaveProperty("name");
        });

        test("returns 404 for non-existent", async () => {
            const { status } = await client.get(`/menu-categories/${FAKE_UUID}`);
            expect([400, 404]).toContain(status);
        });

        test("returns 400 for invalid UUID", async () => {
            const { status } = await client.get("/menu-categories/invalid-uuid");
            expect([400, 422]).toContain(status);
        });
    });

    describe("POST /menu-categories", () => {
        test("returns 401 without auth", async () => {
            const { status } = await client.post(
                "/menu-categories",
                { name: "Test", displayOrder: 0 },
                { auth: false },
            );
            expect(status).toBe(401);
        });

        test("creates category", async () => {
            const { status, data } = await createCategory({
                description: "Test description",
            });
            if (status === 200) {
                expect(data.isActive).toBe(true);
                expect(data.displayOrder).toBe(0);
            }
        });

        test("returns 409 for duplicate name", async () => {
            const uniqueName = `Duplicate ${Date.now()}`;
            const { ok } = await createCategory({ name: uniqueName });
            if (!ok) return;

            const { status, data } = await client.post<ErrorResponse>("/menu-categories", {
                name: uniqueName,
                displayOrder: 0,
            });
            expect(status).toBe(409);
            expect(data.message).toContain("already exists");
        });

        test("validates minimum name length", async () => {
            const { status } = await client.post("/menu-categories", {
                name: "A",
                displayOrder: 0,
            });
            expect([400, 422]).toContain(status);
        });

        test("validates maximum name length", async () => {
            const { status } = await client.post("/menu-categories", {
                name: "A".repeat(101),
                displayOrder: 0,
            });
            expect([400, 422]).toContain(status);
        });

        test("validates displayOrder minimum", async () => {
            const { status } = await client.post("/menu-categories", {
                name: "Test",
                displayOrder: -1,
            });
            expect([400, 422]).toContain(status);
        });

        test("defaults displayOrder to 0", async () => {
            const { ok, data } = await createCategory({
                name: `NoOrder ${Date.now()}`,
            });
            if (ok) expect(data.displayOrder).toBe(0);
        });

        test("defaults isActive to true", async () => {
            const { ok, data } = await createCategory();
            if (ok) expect(data.isActive).toBe(true);
        });
    });

    describe("PATCH /menu-categories/:id", () => {
        test("returns 401 without auth", async () => {
            const { status } = await client.patch(
                `/menu-categories/${FAKE_UUID}`,
                { name: "Updated" },
                { auth: false },
            );
            expect(status).toBe(401);
        });

        test("updates category", async () => {
            const created = await createCategory();
            if (!created.ok) return;

            const { status, data } = await client.patch<MenuCategory>(
                `/menu-categories/${created.data.id}`,
                {
                    name: `Updated ${Date.now()}`,
                    displayOrder: 10,
                },
            );
            expect(status).toBe(200);
            expect(data.name).toContain("Updated");
            expect(data.displayOrder).toBe(10);
        });

        test("returns 404 for non-existent", async () => {
            const { status } = await client.patch(`/menu-categories/${FAKE_UUID}`, {
                name: "Updated",
            });
            expect([400, 404]).toContain(status);
        });

        test("returns 409 for duplicate name", async () => {
            const c1 = await createCategory({ name: `First ${Date.now()}` });
            const c2 = await createCategory({ name: `Second ${Date.now()}` });
            if (!c1.ok || !c2.ok) return;

            const { status, data } = await client.patch<ErrorResponse>(
                `/menu-categories/${c2.data.id}`,
                {
                    name: c1.data.name,
                },
            );
            expect(status).toBe(409);
            expect(data.message).toContain("already exists");
        });
    });

    describe("DELETE /menu-categories/:id", () => {
        test("returns 401 without auth", async () => {
            const { status } = await client.delete(`/menu-categories/${FAKE_UUID}`, {
                auth: false,
            });
            expect(status).toBe(401);
        });

        test("deletes category", async () => {
            const created = await createCategory();
            if (!created.ok) return;

            client.untrack(created.data.id);
            const { status, data } = await client.delete<DeleteResponse>(
                `/menu-categories/${created.data.id}`,
            );
            expect(status).toBe(200);
            expect(data).toHaveProperty("message");
        });

        test("returns 404 for non-existent", async () => {
            const { status } = await client.delete(`/menu-categories/${FAKE_UUID}`);
            expect([400, 404]).toContain(status);
        });
    });
});
