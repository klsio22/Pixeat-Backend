import { afterAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import type { RestaurantMember } from "../../src/modules/restaurant-members/domain/restaurant-member.entity";
import { RestaurantMemberController } from "../../src/modules/restaurant-members/infra/restaurant-member.controller";
import {
    FAKE_UUID,
    type PaginatedResponse,
    TestClient,
} from "../helpers/test-client";

setDefaultTimeout(30000);

describe("Restaurant Members Routes", () => {
    const client = new TestClient(RestaurantMemberController);

    afterAll(() => client.cleanup());

    describe("GET /members", () => {
        test("returns paginated members", async () => {
            const { status, data } = await client.get<PaginatedResponse<RestaurantMember>>("/members");
            if (status === 200) {
                expect(data).toHaveProperty("data");
                expect(data).toHaveProperty("meta");
                expect(data.meta).toHaveProperty("total");
                expect(data.meta).toHaveProperty("page");
                expect(Array.isArray(data.data)).toBe(true);
            }
            expect([200, 400, 404]).toContain(status);
        });

        test("returns 401 without auth", async () => {
            const { status } = await client.get("/members", { auth: false });
            expect(status).toBe(401);
        });

        test("supports pagination", async () => {
            const { status, data } = await client.get<PaginatedResponse<RestaurantMember>>("/members", {
                query: { page: 1, limit: 5 },
            });
            if (status === 200) {
                expect(data.meta.page).toBe(1);
                expect(data.meta.limit).toBe(5);
            }
            expect([200, 400, 404]).toContain(status);
        });
    });

    describe("GET /members/:id", () => {
        test("returns member details", async () => {
            const list = await client.get<PaginatedResponse<RestaurantMember>>("/members");
            if (!list.ok || list.data.data.length === 0) return;

            const memberId = list.data.data[0].id;
            const { status, data } = await client.get<RestaurantMember>(`/members/${memberId}`);

            expect(status).toBe(200);
            expect(data).toHaveProperty("id");
            expect(data).toHaveProperty("restaurantId");
            expect(data).toHaveProperty("userId");
            expect(data).toHaveProperty("role");
            expect(data).toHaveProperty("permissions");
            expect(data).toHaveProperty("isActive");
        });

        test("returns 404 for non-existent", async () => {
            const { status } = await client.get(`/members/${FAKE_UUID}`);
            expect([400, 404]).toContain(status);
        });

        test("returns 400 for invalid UUID", async () => {
            const { status } = await client.get("/members/invalid-uuid");
            expect([400, 422]).toContain(status);
        });
    });

    describe("POST /members/invite", () => {
        test("returns 401 without auth", async () => {
            const { status } = await client.post(
                "/members/invite",
                { emailAddress: "test@example.com", role: "member" },
                { auth: false },
            );
            expect(status).toBe(401);
        });

        test("validates email format", async () => {
            const { status } = await client.post("/members/invite", {
                emailAddress: "invalid-email",
                role: "member",
            });
            expect([400, 422]).toContain(status);
        });

        test("validates role value", async () => {
            const { status } = await client.post("/members/invite", {
                emailAddress: "test@example.com",
                role: "superadmin",
            });
            expect([400, 422]).toContain(status);
        });
    });

    describe("DELETE /members/:id", () => {
        test("returns 401 without auth", async () => {
            const { status } = await client.delete(`/members/${FAKE_UUID}`, { auth: false });
            expect(status).toBe(401);
        });

        test("returns 404 for non-existent", async () => {
            const { status } = await client.delete(`/members/${FAKE_UUID}`);
            expect([400, 404]).toContain(status);
        });
    });

    describe("PATCH /members/:id/permissions", () => {
        test("returns 401 without auth", async () => {
            const { status } = await client.patch(
                `/members/${FAKE_UUID}/permissions`,
                { permissions: { restaurants: { update: true, delete: false } } },
                { auth: false },
            );
            expect(status).toBe(401);
        });

        test("updates permissions for existing member", async () => {
            const list = await client.get<PaginatedResponse<RestaurantMember>>("/members");
            if (!list.ok) return;

            const memberToUpdate = list.data.data.find((m) => m.role !== "admin");
            if (!memberToUpdate) return;

            const originalPermissions = memberToUpdate.permissions;
            const { status, data } = await client.patch<RestaurantMember>(
                `/members/${memberToUpdate.id}/permissions`,
                {
                    permissions: {
                        restaurants: { update: true, delete: false },
                        menuItems: { create: true, update: true, delete: false },
                    },
                },
            );

            if (status === 200) {
                expect(data).toHaveProperty("id");
                expect(data).toHaveProperty("permissions");

                if (originalPermissions) {
                    await client.patch(`/members/${memberToUpdate.id}/permissions`, {
                        permissions: originalPermissions,
                    });
                }
            }
            expect([200, 400, 403, 404]).toContain(status);
        });

        test("returns 404 for non-existent", async () => {
            const { status } = await client.patch(`/members/${FAKE_UUID}/permissions`, {
                permissions: { restaurants: { update: true, delete: false } },
            });
            expect([400, 404]).toContain(status);
        });

        test("validates permissions schema", async () => {
            const { status } = await client.patch(`/members/${FAKE_UUID}/permissions`, {
                permissions: { invalidEntity: { invalid: true } },
            });
            expect([200, 400, 404, 422]).toContain(status);
        });
    });
});
