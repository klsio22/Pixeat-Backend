/**
 * QR Code Controller - Integration Tests
 *
 * Tests QRCodeController endpoints.
 * Created data is deleted after each test.
 */

import { afterEach, describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { QRCodeController } from "@/modules/qr-codes/infra/qr-code.controller";
import { QRCodeRepository } from "@/modules/qr-codes/infra/qr-code.repository";
import { errorHandler } from "@/modules/shared/infra/error-handler.middleware";
import { TableController } from "@/modules/tables/infra/table.controller";
import { TableRepository } from "@/modules/tables/infra/table.repository";
import {
	createAuthRequest,
	createCleanupTracker,
	generateTableNumber,
} from "../helpers";

const app = new Elysia()
	.use(errorHandler)
	.use(TableController)
	.use(QRCodeController);

const qrCodes = createCleanupTracker(QRCodeRepository);
const tables = createCleanupTracker(TableRepository);

async function createTestTable(): Promise<string> {
	const response = await app.handle(
		createAuthRequest("/tables", "POST", {
			number: generateTableNumber(),
			capacity: 4,
		}),
	);
	const table = await response.json();
	tables.track(table.id);
	return table.id;
}

afterEach(async () => {
	await qrCodes.cleanup();
	await tables.cleanup();
});

describe("QRCodeController - Integration Tests", () => {
	describe("POST /qr-codes - Generate QR Code", () => {
		test("should generate QR Code for table", async () => {
			const tableId = await createTestTable();

			const response = await app.handle(
				createAuthRequest("/qr-codes", "POST", {
					type: "table",
					tableId,
				}),
			);

			expect(response.status).toBe(200);
			const qrCode = await response.json();

			expect(qrCode).toHaveProperty("id");
			expect(qrCode).toHaveProperty("code");
			expect(qrCode).toHaveProperty("imageUrl");
			expect(qrCode.tableId).toBe(tableId);

			qrCodes.track(qrCode.id);
		});

		test.concurrent("should reject creation without authentication", async () => {
			const response = await app.handle(
				new Request("http://localhost/qr-codes", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						type: "table",
						tableId: "00000000-0000-0000-0000-000000000000",
					}),
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	describe("GET /qr-codes - List QR Codes", () => {
		test("should list QR Codes", async () => {
			const response = await app.handle(createAuthRequest("/qr-codes", "GET"));

			expect(response.status).toBe(200);
			const result = await response.json();

			expect(result).toHaveProperty("data");
			expect(result).toHaveProperty("meta");
			expect(Array.isArray(result.data)).toBe(true);
		});

		test.concurrent("should reject listing without authentication", async () => {
			const response = await app.handle(
				new Request("http://localhost/qr-codes", {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	describe("GET /qr-codes/:id - Get QR Code", () => {
		test("should return QR Code by ID", async () => {
			const tableId = await createTestTable();

			const createResponse = await app.handle(
				createAuthRequest("/qr-codes", "POST", {
					type: "table",
					tableId,
				}),
			);
			const qrCode = await createResponse.json();
			qrCodes.track(qrCode.id);

			const response = await app.handle(
				createAuthRequest(`/qr-codes/${qrCode.id}`, "GET"),
			);

			expect(response.status).toBe(200);
			const retrieved = await response.json();

			expect(retrieved.id).toBe(qrCode.id);
		});

		test.concurrent("should return 404 for non-existent QR Code", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				createAuthRequest(`/qr-codes/${fakeId}`, "GET"),
			);

			expect(response.status).toBe(404);
		});
	});

	describe("DELETE /qr-codes/:id - Delete QR Code", () => {
		test("should delete QR Code", async () => {
			const tableId = await createTestTable();

			const createResponse = await app.handle(
				createAuthRequest("/qr-codes", "POST", {
					type: "table",
					tableId,
				}),
			);
			const qrCode = await createResponse.json();

			const deleteResponse = await app.handle(
				createAuthRequest(`/qr-codes/${qrCode.id}`, "DELETE"),
			);

			expect(deleteResponse.status).toBe(200);

			qrCodes.untrack(qrCode.id);
		});

		test.concurrent("should return 404 for non-existent QR Code", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				createAuthRequest(`/qr-codes/${fakeId}`, "DELETE"),
			);

			expect(response.status).toBe(404);
		});
	});
});
