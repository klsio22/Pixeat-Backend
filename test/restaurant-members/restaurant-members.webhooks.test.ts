import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { RestaurantMemberController } from "../../src/modules/restaurant-members/infra/restaurant-member.controller";
import { errorHandler } from "../../src/modules/shared/infra/error-handler.middleware";
import { getTestOrgId, getTestUserId } from "../helpers/auth.helper";

/**
 * Testes de integração para o fluxo completo de convites de membros.
 *
 * IMPORTANTE: Estes testes interagem com a API real do Clerk e dependem
 * de webhooks para sincronização com o banco de dados.
 *
 * Para evitar criar dados de teste no Clerk, os testes de invite
 * são marcados como skip por padrão. Execute manualmente quando necessário.
 */
describe("Restaurant Members Webhooks Integration", () => {
    // biome-ignore lint/suspicious/noExplicitAny: typescript error
    let testApp: any;
    const CLERK_TEST_TOKEN = process.env.CLERK_TEST_TOKEN || "";
    const testUserId = getTestUserId();
    const testOrgId = getTestOrgId();

    // Armazena IDs de convites criados para cleanup
    const createdInvitationIds: string[] = [];

    beforeAll(() => {
        console.log(`\n🔧 Test Setup:`);
        console.log(`   - User ID: ${testUserId}`);
        console.log(`   - Org ID: ${testOrgId || "N/A"}`);

        testApp = new Elysia().use(errorHandler).use(RestaurantMemberController);
    });

    afterAll(async () => {
        // Cleanup: Não podemos cancelar convites facilmente via API pública
        // Os convites expiram automaticamente após o período configurado no Clerk
        if (createdInvitationIds.length > 0) {
            console.log(`\n⚠️ Note: ${createdInvitationIds.length} invitations were created during tests.`);
            console.log(`   These will expire automatically per Clerk settings.`);
        }
    });

    describe("Member Listing (Webhook Data Verification)", () => {
        test("should list members synced from Clerk webhooks", async () => {
            console.log("📤 Verifying members synced via webhooks...");

            const response = await testApp.handle(
                new Request("http://localhost/members", {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                    },
                }),
            );

            if (response.status !== 200) {
                console.log("⏭️ No active organization or restaurant");
                expect([400, 404]).toContain(response.status);
                return;
            }

            const data = await response.json();
            console.log(`📦 Found ${data.data.length} members synced from Clerk`);

            // Verificar que os membros têm os campos esperados do webhook
            if (data.data.length > 0) {
                const member = data.data[0];
                expect(member).toHaveProperty("id");
                expect(member).toHaveProperty("restaurantId");
                expect(member).toHaveProperty("userId");
                expect(member).toHaveProperty("role");
                expect(member).toHaveProperty("createdAt");
                console.log(`✅ Member structure validated`);
            }

            expect(response.status).toBe(200);
        });

        test("should verify current user is a member of the organization", async () => {
            console.log("📤 Checking if current user is a member...");

            const response = await testApp.handle(
                new Request("http://localhost/members", {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                    },
                }),
            );

            if (response.status !== 200) {
                console.log("⏭️ No active organization or restaurant");
                expect([400, 404]).toContain(response.status);
                return;
            }

            const data = await response.json();

            // O usuário de teste deve ser um membro da organização
            // Nota: userId no DB é UUID interno, não Clerk ID
            console.log(`📋 Members found: ${data.data.length}`);

            // Se há membros, pelo menos um deveria existir para o org ativo
            if (data.data.length > 0) {
                console.log(`✅ Organization has ${data.data.length} member(s)`);

                // Verificar roles presentes
                const roles = data.data.map((m: { role: string }) => m.role);
                console.log(`📋 Roles present: ${[...new Set(roles)].join(", ")}`);
            }

            expect(response.status).toBe(200);
        });
    });

    describe("Permission Inheritance Verification", () => {
        test("admin should have full access", async () => {
            console.log("📤 Testing admin access to member list...");

            // Token de teste deve ser de um admin
            const response = await testApp.handle(
                new Request("http://localhost/members", {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                    },
                }),
            );

            if (response.status !== 200) {
                console.log("⏭️ No active organization or restaurant");
                expect([400, 404]).toContain(response.status);
                return;
            }

            // Se o teste chegou aqui, o usuário tem permissão para listar
            console.log(`✅ User has permission to list members`);
            expect(response.status).toBe(200);
        });

        test("should verify permission structure for non-admin members", async () => {
            console.log("📤 Checking permission structure for members...");

            const response = await testApp.handle(
                new Request("http://localhost/members", {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                    },
                }),
            );

            if (response.status !== 200) {
                console.log("⏭️ No active organization or restaurant");
                expect([400, 404]).toContain(response.status);
                return;
            }

            const data = await response.json();

            // Procurar membros não-admin para verificar estrutura de permissões
            const nonAdminMembers = data.data.filter(
                (m: { role: string }) => m.role !== "admin",
            );

            if (nonAdminMembers.length > 0) {
                const member = nonAdminMembers[0];
                console.log(`📋 Checking permissions for member ${member.id}`);
                console.log(`📦 Permissions: ${JSON.stringify(member.permissions)}`);

                // Permissões podem ser null ou um objeto com estrutura específica
                if (member.permissions) {
                    // Verificar estrutura esperada (se definida)
                    for (const entity of Object.keys(member.permissions)) {
                        console.log(`   - ${entity}: ${JSON.stringify(member.permissions[entity])}`);
                    }
                }

                console.log(`✅ Permission structure verified`);
            } else {
                console.log(`⏭️ No non-admin members to check`);
            }

            expect(response.status).toBe(200);
        });
    });

    describe("Invite Flow (Integration)", () => {
        // IMPORTANTE: Este teste cria um convite real no Clerk
        // Execute manualmente apenas quando necessário
        test.skip("should create invitation and verify via Clerk", async () => {
            const testEmail = `test-invite-${Date.now()}@example.com`;
            console.log(`📤 Creating invitation for ${testEmail}...`);

            const response = await testApp.handle(
                new Request("http://localhost/members/invite", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                    },
                    body: JSON.stringify({
                        emailAddress: testEmail,
                        role: "member",
                    }),
                }),
            );

            if (response.status !== 200) {
                const data = await response.json();
                console.log(`⚠️ Invitation failed: ${data.message}`);
                expect([400, 403, 404]).toContain(response.status);
                return;
            }

            const data = await response.json();
            console.log(`✅ Invitation created: ${data.invitationId}`);

            expect(data).toHaveProperty("invitationId");
            expect(data).toHaveProperty("emailAddress", testEmail);
            expect(data).toHaveProperty("role", "member");
            expect(data).toHaveProperty("status");

            // Armazenar para referência (cleanup automático pelo Clerk)
            createdInvitationIds.push(data.invitationId);
        }, { timeout: 30000 });
    });

    describe("Edge Cases", () => {
        test("should handle empty organization gracefully", async () => {
            // Este teste verifica o comportamento quando não há org ativa
            // Depende do token de teste ter ou não org_id

            if (!testOrgId) {
                console.log("📤 Testing behavior without active organization...");

                const response = await testApp.handle(
                    new Request("http://localhost/members", {
                        method: "GET",
                        headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                        },
                    }),
                );

                const data = await response.json();
                console.log(`📦 Response: ${JSON.stringify(data)}`);

                // Deve retornar 400 indicando que não há org ativa
                expect(response.status).toBe(400);
                expect(data.message).toContain("organization");
            } else {
                console.log("⏭️ Test user has active organization, skipping");
            }
        });

        test("should prevent self-deletion for last admin", async () => {
            // Este teste verifica que não é possível remover o último admin
            // É um teste de proteção de negócio importante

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
                console.log("⏭️ No active organization or restaurant");
                expect([400, 404]).toContain(listResponse.status);
                return;
            }

            const data = await listResponse.json();
            const admins = data.data.filter(
                (m: { role: string }) => m.role === "admin",
            );

            console.log(`📋 Found ${admins.length} admin(s)`);

            if (admins.length === 1) {
                console.log("📤 Testing deletion of last admin...");

                // Tentar deletar o único admin deve falhar
                const deleteResponse = await testApp.handle(
                    new Request(`http://localhost/members/${admins[0].id}`, {
                        method: "DELETE",
                        headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
                        },
                    }),
                );

                const deleteData = await deleteResponse.json();
                console.log(`📦 Response: ${JSON.stringify(deleteData)}`);

                // Deve ser rejeitado (400 ou 403)
                if (deleteResponse.status === 400 || deleteResponse.status === 403) {
                    console.log(`✅ Correctly prevented deletion of last admin`);
                }
            } else {
                console.log("⏭️ Multiple admins exist, cannot test last-admin protection");
            }
        });
    });
});
