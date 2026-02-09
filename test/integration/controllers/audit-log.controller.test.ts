/**
 * Audit Log Controller - Integration Tests
 *
 * Testa endpoints do AuditLogController.
 * Audit logs são criados automaticamente pelo sistema.
 * Testa apenas endpoints de leitura.
 */

import { describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { errorHandler } from "@/modules/shared/infra/error-handler.middleware";
import { AuditLogController } from "@/modules/audit-logs/infra/audit-log.controller";
import { createAuthRequest } from "../helpers";

const app = new Elysia().use(errorHandler).use(AuditLogController);

describe("AuditLogController - Integration Tests", () => {
	describe("GET /audit-logs - List Audit Logs", () => {
		test("deve listar logs de auditoria com paginação", async () => {
			const response = await app.handle(
				createAuthRequest("/audit-logs", "GET"),
			);

			expect(response.status).toBe(200);
			const result = await response.json();

			expect(result).toHaveProperty("data");
			expect(result).toHaveProperty("meta");
			expect(Array.isArray(result.data)).toBe(true);
		});

		test("deve filtrar logs por entity", async () => {
			const response = await app.handle(
				createAuthRequest("/audit-logs?entityType=table", "GET"),
			);

			expect(response.status).toBe(200);
			const result = await response.json();

			// Todos os logs retornados devem ser da entidade "table"
			for (const log of result.data) {
				expect(log.entityType).toBe("table");
			}
		});

		test("deve filtrar logs por action", async () => {
			const response = await app.handle(
				createAuthRequest("/audit-logs?action=create", "GET"),
			);

			expect(response.status).toBe(200);
			const result = await response.json();

			// Todos os logs retornados devem ter action "create"
			for (const log of result.data) {
				expect(log.action).toBe("create");
			}
		});

		test.concurrent("deve rejeitar listagem sem autenticação", async () => {
			const response = await app.handle(
				new Request("http://localhost/audit-logs", {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	describe("GET /audit-logs/:id - Get Audit Log By ID", () => {
		test.concurrent("deve retornar 404 para log inexistente", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				createAuthRequest(`/audit-logs/${fakeId}`, "GET"),
			);

			expect(response.status).toBe(404);
		});

		test.concurrent("deve rejeitar acesso sem autenticação", async () => {
			const validUuid = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				new Request(`http://localhost/audit-logs/${validUuid}`, {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});
});
