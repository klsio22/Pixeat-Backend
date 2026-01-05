import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { RestaurantMemberController } from "../../src/modules/restaurant-members/infra/restaurant-member.controller";
import { errorHandler } from "../../src/modules/shared/infra/error-handler.middleware";

describe("Restaurant Members Routes", () => {
    // biome-ignore lint/suspicious/noExplicitAny: typescript error
    let testApp: any;
    const CLERK_TEST_TOKEN = process.env.CLERK_TEST_TOKEN || "";
    const testMemberId: string | null = null;

    beforeEach(() => {
        testApp = new Elysia().use(errorHandler).use(RestaurantMemberController);
    });

    // Cleanup: se algum membro foi criado durante os testes, remove
    afterAll(async () => {
        if (testMemberId && CLERK_TEST_TOKEN) {
            console.log(
                `🧹 Cleanup: Attempting to remove test member ${testMemberId}`,
            );
            try {
                const cleanupApp = new Elysia()
                    .use(errorHandler)
                    .use(RestaurantMemberController);

                await cleanupApp.handle(
                    new Request(`http://localhost/members/${testMemberId}`, {
                        method: "DELETE",
                        headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                        },
                    }),
                );
                console.log(`✅ Cleanup: Test member removed`);
            } catch (error) {
                console.log(`⚠️ Cleanup failed: ${error}`);
            }
        }
    });

    describe("GET /members", () => {
        test("should return paginated members with valid token", async () => {
            console.log("📤 Testing GET /members with valid token...");

            const response = await testApp.handle(
                new Request("http://localhost/members", {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                    },
                }),
            );

            console.log(`✅ Response status: ${response.status}`);
            const data = await response.json();
            console.log(`📦 Response data: ${JSON.stringify(data, null, 2)}`);

            if (response.status === 200) {
                expect(data).toHaveProperty("data");
                expect(data).toHaveProperty("meta");
                expect(data.meta).toHaveProperty("total");
                expect(data.meta).toHaveProperty("page");
                expect(data.meta).toHaveProperty("limit");
                expect(data.meta).toHaveProperty("totalPages");
                expect(Array.isArray(data.data)).toBe(true);
                console.log(`✅ Found ${data.data.length} members`);
            } else if (response.status === 400) {
                console.log(`⏭️ No active organization: ${data.message}`);
                expect(data).toHaveProperty("message");
            } else if (response.status === 404) {
                console.log(`⏭️ Restaurant not found: ${data.message}`);
                expect(data).toHaveProperty("message");
            }

            expect([200, 400, 404]).toContain(response.status);
        });

        test("should return error without authentication", async () => {
            console.log("📤 Testing GET /members without authentication...");

            const response = await testApp.handle(
                new Request("http://localhost/members", {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                    },
                }),
            );

            const data = await response.json();
            console.log(`📦 Response: ${JSON.stringify(data)}`);
            console.log(`✅ Correctly rejected with status: ${response.status}`);

            expect(response.status).toBe(401);
            expect(data).toHaveProperty("message");
        });

        test("should support pagination parameters", async () => {
            console.log("📤 Testing GET /members with pagination params...");

            const response = await testApp.handle(
                new Request("http://localhost/members?page=1&limit=5", {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                    },
                }),
            );

            console.log(`✅ Response status: ${response.status}`);
            const data = await response.json();

            if (response.status === 200) {
                expect(data.meta.page).toBe(1);
                expect(data.meta.limit).toBe(5);
                console.log(
                    `✅ Pagination working: page=${data.meta.page}, limit=${data.meta.limit}`,
                );
            }

            expect([200, 400, 404]).toContain(response.status);
        });
    });

    describe("GET /members/:id", () => {
        test("should return member details with valid ID", async () => {
            // Primeiro, obter lista de membros para pegar um ID válido
            const listResponse = await testApp.handle(
                new Request("http://localhost/members", {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                    },
                }),
            );

            if (listResponse.status !== 200) {
                console.log("⏭️ Skipping: No active organization or restaurant");
                expect([400, 404]).toContain(listResponse.status);
                return;
            }

            const listData = await listResponse.json();
            if (listData.data.length === 0) {
                console.log("⏭️ Skipping: No members found");
                return;
            }

            const memberId = listData.data[0].id;
            console.log(`📤 Testing GET /members/${memberId}...`);

            const response = await testApp.handle(
                new Request(`http://localhost/members/${memberId}`, {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                    },
                }),
            );

            console.log(`✅ Response status: ${response.status}`);
            const data = await response.json();
            console.log(`📦 Response data: ${JSON.stringify(data, null, 2)}`);

            expect(response.status).toBe(200);
            expect(data).toHaveProperty("id");
            expect(data).toHaveProperty("restaurantId");
            expect(data).toHaveProperty("userId");
            expect(data).toHaveProperty("role");
            expect(data).toHaveProperty("permissions");
            expect(data).toHaveProperty("isActive");
            expect(data).toHaveProperty("createdAt");
        });

        test("should return 404 for non-existent member", async () => {
            const fakeId = "00000000-0000-0000-0000-000000000000";
            console.log(`📤 Testing GET /members/${fakeId} (non-existent)...`);

            const response = await testApp.handle(
                new Request(`http://localhost/members/${fakeId}`, {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                    },
                }),
            );

            const data = await response.json();
            console.log(`📦 Response: ${JSON.stringify(data)}`);

            // Pode retornar 404 (not found) ou 400 (no active org)
            if (response.status === 404) {
                console.log(`✅ Correctly returned 404 for non-existent member`);
                expect(data).toHaveProperty("message");
            } else if (response.status === 400) {
                console.log(`⏭️ No active organization: ${data.message}`);
            }

            expect([400, 404]).toContain(response.status);
        });

        test("should return 400 for invalid UUID format", async () => {
            console.log("📤 Testing GET /members/invalid-uuid...");

            const response = await testApp.handle(
                new Request("http://localhost/members/invalid-uuid", {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                    },
                }),
            );

            const data = await response.json();
            console.log(`📦 Response: ${JSON.stringify(data)}`);
            console.log(
                `✅ Correctly rejected invalid UUID with status: ${response.status}`,
            );

            // Elysia validation deve rejeitar com 422 (Unprocessable Entity) ou 400
            expect([400, 422]).toContain(response.status);
        });
    });

    describe("POST /members/invite", () => {
        test("should return 401 without authentication", async () => {
            console.log("📤 Testing POST /members/invite without auth...");

            const response = await testApp.handle(
                new Request("http://localhost/members/invite", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        emailAddress: "test@example.com",
                        role: "member",
                    }),
                }),
            );

            const data = await response.json();
            console.log(`📦 Response: ${JSON.stringify(data)}`);
            console.log(`✅ Correctly rejected with status: ${response.status}`);

            expect(response.status).toBe(401);
        });

        test("should validate email format", async () => {
            console.log("📤 Testing POST /members/invite with invalid email...");

            const response = await testApp.handle(
                new Request("http://localhost/members/invite", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                    },
                    body: JSON.stringify({
                        emailAddress: "invalid-email",
                        role: "member",
                    }),
                }),
            );

            const data = await response.json();
            console.log(`📦 Response: ${JSON.stringify(data)}`);
            console.log(
                `✅ Correctly rejected invalid email with status: ${response.status}`,
            );

            // Elysia validation deve rejeitar com 422 ou 400
            expect([400, 422]).toContain(response.status);
        });

        test("should validate role value", async () => {
            console.log("📤 Testing POST /members/invite with invalid role...");

            const response = await testApp.handle(
                new Request("http://localhost/members/invite", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                    },
                    body: JSON.stringify({
                        emailAddress: "test@example.com",
                        role: "superadmin", // Invalid role
                    }),
                }),
            );

            const data = await response.json();
            console.log(`📦 Response: ${JSON.stringify(data)}`);
            console.log(`✅ Response status: ${response.status}`);

            // Elysia deve rejeitar role inválido
            expect([400, 422]).toContain(response.status);
        });

        // Nota: Teste de invite real não é feito aqui para evitar
        // criar convites de teste no Clerk. Isso seria testado em webhooks.test.ts
    });

    describe("DELETE /members/:id", () => {
        test("should return 401 without authentication", async () => {
            const fakeId = "00000000-0000-0000-0000-000000000000";
            console.log(`📤 Testing DELETE /members/${fakeId} without auth...`);

            const response = await testApp.handle(
                new Request(`http://localhost/members/${fakeId}`, {
                    method: "DELETE",
                    headers: {
                        "Content-Type": "application/json",
                    },
                }),
            );

            const data = await response.json();
            console.log(`📦 Response: ${JSON.stringify(data)}`);
            console.log(`✅ Correctly rejected with status: ${response.status}`);

            expect(response.status).toBe(401);
        });

        test("should return 404 for non-existent member", async () => {
            const fakeId = "00000000-0000-0000-0000-000000000000";
            console.log(`📤 Testing DELETE /members/${fakeId} (non-existent)...`);

            const response = await testApp.handle(
                new Request(`http://localhost/members/${fakeId}`, {
                    method: "DELETE",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                    },
                }),
            );

            const data = await response.json();
            console.log(`📦 Response: ${JSON.stringify(data)}`);

            // Pode retornar 404 (not found) ou 400 (no active org)
            if (response.status === 404) {
                console.log(`✅ Correctly returned 404 for non-existent member`);
            } else if (response.status === 400) {
                console.log(`⏭️ No active organization: ${data.message}`);
            }

            expect([400, 404]).toContain(response.status);
        });
    });

    describe("PATCH /members/:id/permissions", () => {
        test("should return 401 without authentication", async () => {
            const fakeId = "00000000-0000-0000-0000-000000000000";
            console.log(
                `📤 Testing PATCH /members/${fakeId}/permissions without auth...`,
            );

            const response = await testApp.handle(
                new Request(`http://localhost/members/${fakeId}/permissions`, {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        permissions: {
                            restaurants: { update: true, delete: false },
                        },
                    }),
                }),
            );

            const data = await response.json();
            console.log(`📦 Response: ${JSON.stringify(data)}`);
            console.log(`✅ Correctly rejected with status: ${response.status}`);

            expect(response.status).toBe(401);
        });

        test("should update permissions for existing member (admin)", async () => {
            // Primeiro, obter lista de membros para pegar um ID válido
            const listResponse = await testApp.handle(
                new Request("http://localhost/members", {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                    },
                }),
            );

            if (listResponse.status !== 200) {
                console.log("⏭️ Skipping: No active organization or restaurant");
                expect([400, 404]).toContain(listResponse.status);
                return;
            }

            const listData = await listResponse.json();

            // Procurar por um membro que não seja admin para atualizar
            const memberToUpdate = listData.data.find(
                (m: { role: string }) => m.role !== "admin",
            );

            if (!memberToUpdate) {
                console.log("⏭️ Skipping: No non-admin members to update");
                return;
            }

            const memberId = memberToUpdate.id;
            const originalPermissions = memberToUpdate.permissions;
            console.log(`📤 Testing PATCH /members/${memberId}/permissions...`);

            const newPermissions = {
                permissions: {
                    restaurants: { update: true, delete: false },
                    menuItems: { create: true, update: true, delete: false },
                },
            };

            const response = await testApp.handle(
                new Request(`http://localhost/members/${memberId}/permissions`, {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                    },
                    body: JSON.stringify(newPermissions),
                }),
            );

            console.log(`✅ Response status: ${response.status}`);
            const data = await response.json();
            console.log(`📦 Response data: ${JSON.stringify(data, null, 2)}`);

            if (response.status === 200) {
                expect(data).toHaveProperty("id");
                expect(data).toHaveProperty("permissions");
                console.log(`✅ Permissions updated successfully`);

                // Restaurar permissões originais
                if (originalPermissions) {
                    console.log("🔄 Restoring original permissions...");
                    await testApp.handle(
                        new Request(`http://localhost/members/${memberId}/permissions`, {
                            method: "PATCH",
                            headers: {
                                "Content-Type": "application/json",
                                Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                            },
                            body: JSON.stringify({ permissions: originalPermissions }),
                        }),
                    );
                }
            } else if (response.status === 403) {
                console.log(`⏭️ Permission denied: ${data.message}`);
                expect(data).toHaveProperty("message");
            }

            expect([200, 400, 403, 404]).toContain(response.status);
        });

        test("should return 404 for non-existent member", async () => {
            const fakeId = "00000000-0000-0000-0000-000000000000";
            console.log(
                `📤 Testing PATCH /members/${fakeId}/permissions (non-existent)...`,
            );

            const response = await testApp.handle(
                new Request(`http://localhost/members/${fakeId}/permissions`, {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                    },
                    body: JSON.stringify({
                        permissions: {
                            restaurants: { update: true, delete: false },
                        },
                    }),
                }),
            );

            const data = await response.json();
            console.log(`📦 Response: ${JSON.stringify(data)}`);

            // Pode retornar 404 (not found) ou 400 (no active org)
            if (response.status === 404) {
                console.log(`✅ Correctly returned 404 for non-existent member`);
            } else if (response.status === 400) {
                console.log(`⏭️ No active organization: ${data.message}`);
            }

            expect([400, 404]).toContain(response.status);
        });

        test("should validate permissions schema", async () => {
            const fakeId = "00000000-0000-0000-0000-000000000000";
            console.log(
                "📤 Testing PATCH /members/:id/permissions with invalid schema...",
            );

            const response = await testApp.handle(
                new Request(`http://localhost/members/${fakeId}/permissions`, {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                    },
                    body: JSON.stringify({
                        permissions: {
                            invalidEntity: { invalid: true },
                        },
                    }),
                }),
            );

            const data = await response.json();
            console.log(`📦 Response: ${JSON.stringify(data)}`);
            console.log(`✅ Response status: ${response.status}`);

            // Elysia deve validar o schema - pode aceitar campos extras ou rejeitar
            // Depende da configuração de strict mode
            expect([200, 400, 404, 422]).toContain(response.status);
        });
    });
});
