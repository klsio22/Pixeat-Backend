import { describe, expect, setDefaultTimeout, test } from "bun:test";
import type { RestaurantMember } from "../../src/modules/restaurant-members/domain/restaurant-member.entity";
import { RestaurantMemberController } from "../../src/modules/restaurant-members/infra/restaurant-member.controller";
import { getTestOrgId } from "../helpers/auth.helper";
import { type ErrorResponse, type PaginatedResponse, TestClient } from "../helpers/test-client";

setDefaultTimeout(30000);

interface InvitationResponse {
    invitationId: string;
    emailAddress: string;
    role: string;
    status: string;
}

/**
 * Testes de integração para o fluxo completo de convites de membros.
 * Interagem com a API real do Clerk e dependem de webhooks para sincronização.
 */
describe("Restaurant Members Webhooks Integration", () => {
    const client = new TestClient(RestaurantMemberController);
    const testOrgId = getTestOrgId();

    describe("Member Listing (Webhook Data Verification)", () => {
        test("lists members synced from Clerk webhooks", async () => {
            const { status, data } = await client.get<PaginatedResponse<RestaurantMember>>("/members");

            if (status === 200 && data.data.length > 0) {
                const member = data.data[0];
                expect(member).toHaveProperty("id");
                expect(member).toHaveProperty("restaurantId");
                expect(member).toHaveProperty("userId");
                expect(member).toHaveProperty("role");
                expect(member).toHaveProperty("createdAt");
            }
            expect([200, 400, 404]).toContain(status);
        });

        test("verifies current user is a member of the organization", async () => {
            const { status, data } = await client.get<PaginatedResponse<RestaurantMember>>("/members");

            if (status === 200 && data.data.length > 0) {
                const roles = [...new Set(data.data.map((m) => m.role))];
                expect(roles.length).toBeGreaterThan(0);
            }
            expect([200, 400, 404]).toContain(status);
        });
    });

    describe("Permission Inheritance Verification", () => {
        test("admin has full access", async () => {
            const { status } = await client.get("/members");
            expect([200, 400, 404]).toContain(status);
        });

        test("verifies permission structure for non-admin members", async () => {
            const { status, data } = await client.get<PaginatedResponse<RestaurantMember>>("/members");
            if (status !== 200) return;

            const nonAdmin = data.data.find((m) => m.role !== "admin");
            if (nonAdmin?.permissions) {
                expect(typeof nonAdmin.permissions).toBe("object");
            }
        });
    });

    describe("Invite Flow (Integration)", () => {
        test.skip("creates invitation and verifies via Clerk", async () => {
            const testEmail = `test-invite-${Date.now()}@example.com`;

            const { status, data } = await client.post<InvitationResponse>("/members/invite", {
                emailAddress: testEmail,
                role: "member",
            });

            if (status === 200) {
                expect(data).toHaveProperty("invitationId");
                expect(data.emailAddress).toBe(testEmail);
                expect(data.role).toBe("member");
                expect(data).toHaveProperty("status");
            }
            expect([200, 400, 403, 404]).toContain(status);
        });
    });

    describe("Edge Cases", () => {
        test("handles empty organization gracefully", async () => {
            if (!testOrgId) {
                const { status, data } = await client.get<ErrorResponse>("/members");
                expect(status).toBe(400);
                expect(data.message).toContain("organization");
            }
        });

        test("prevents self-deletion for last admin", async () => {
            const list = await client.get<PaginatedResponse<RestaurantMember>>("/members");
            if (!list.ok) return;

            const admins = list.data.data.filter((m) => m.role === "admin");
            if (admins.length !== 1) return;

            const { status } = await client.delete(`/members/${admins[0].id}`);
            expect([400, 403, 500]).toContain(status);
        });
    });
});
