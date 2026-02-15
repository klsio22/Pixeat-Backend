/**
 * Audit Log Controller - Integration Tests
 *
 * Tests AuditLogController endpoints.
 * Audit logs are created automatically by the system.
 * Tests read-only endpoints.
 */

import { describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { errorHandler } from "@/modules/shared/infra/error-handler.middleware";
import { AuditLogController } from "@/modules/audit-logs/infra/audit-log.controller";
import { createAuthRequest } from "../helpers";

const app = new Elysia().use(errorHandler).use(AuditLogController);

describe("AuditLogController - Integration Tests", () => {
	describe("GET /audit-logs - List Audit Logs", () => {
		test("should list audit logs with pagination", async () => {
			const response = await app.handle(
				createAuthRequest("/audit-logs", "GET"),
			);

			expect(response.status).toBe(200);
			const result = await response.json();

			expect(result).toHaveProperty("data");
			expect(result).toHaveProperty("meta");
			expect(Array.isArray(result.data)).toBe(true);
		});

		test("should filter logs by entity", async () => {
			const response = await app.handle(
				createAuthRequest("/audit-logs?entityType=table", "GET"),
			);

			expect(response.status).toBe(200);
			const result = await response.json();

			// All returned logs should be of entity "table"
			for (const log of result.data) {
				expect(log.entityType).toBe("table");
			}
		});

		test("should filter logs by action", async () => {
			const response = await app.handle(
				createAuthRequest("/audit-logs?action=create", "GET"),
			);

			expect(response.status).toBe(200);
			const result = await response.json();

			// All returned logs should have action "create"
			for (const log of result.data) {
				expect(log.action).toBe("create");
			}
		});

		test.concurrent("should reject listing without authentication", async () => {
			const response = await app.handle(
				new Request("http://localhost/audit-logs", {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	describe("GET /audit-logs/:id - Get Audit Log By ID", () => {
		test.concurrent("should return 404 for non-existent log", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				createAuthRequest(`/audit-logs/${fakeId}`, "GET"),
			);

			expect(response.status).toBe(404);
		});

		test.concurrent("should reject access without authentication", async () => {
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
