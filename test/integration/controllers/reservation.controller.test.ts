/**
 * Reservation Controller - Integration Tests
 *
 * Tests ReservationController endpoints.
 * POST /reservations is unified: without auth → public, with auth → staff.
 * Created data is deleted after each test.
 */

import { afterEach, describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { ReservationController } from "@/modules/reservations/infra/reservation.controller";
import { ReservationRepository } from "@/modules/reservations/infra/reservation.repository";
import { errorHandler } from "@/modules/shared/infra/error-handler.middleware";
import { TableController } from "@/modules/tables/infra/table.controller";
import { TableRepository } from "@/modules/tables/infra/table.repository";
import {
	createAuthRequest,
	createCleanupTracker,
	createPublicRequest,
	generateTableNumber,
} from "../helpers";

const app = new Elysia()
	.use(errorHandler)
	.use(TableController)
	.use(ReservationController);

const reservations = createCleanupTracker(ReservationRepository);
const tables = createCleanupTracker(TableRepository);

let testRestaurantId: string | null = null;

function futureDate(hoursAhead: number): string {
	const d = new Date();
	d.setHours(d.getHours() + hoursAhead);
	return d.toISOString();
}

async function createTestTable(): Promise<string> {
	const response = await app.handle(
		createAuthRequest("/tables", "POST", {
			number: generateTableNumber(),
			capacity: 4,
		}),
	);

	if (response.status !== 200) {
		throw new Error("Failed to create test table");
	}

	const table = await response.json();
	tables.track(table.id);

	if (!testRestaurantId) {
		testRestaurantId = table.restaurantId;
	}

	return table.id;
}

afterEach(async () => {
	await reservations.cleanup();
	await tables.cleanup();
});

describe("ReservationController - Integration Tests", () => {
	/**
	 * POST /reservations - Public creation (no authentication)
	 */
	describe("POST /reservations - Create Public Reservation", () => {
		test("should create public reservation without authentication", async () => {
			const tableId = await createTestTable();

			const response = await app.handle(
				createPublicRequest("/reservations", "POST", {
					restaurantId: testRestaurantId,
					tableId,
					customerInfo: {
						name: "João Silva",
						email: "joao@example.com",
						phone: "+5511999999999",
					},
					partySize: 2,
					datetime: futureDate(168), // 7 days
				}),
			);

			expect(response.status).toBe(200);
			const reservation = await response.json();

			expect(reservation).toHaveProperty("id");
			expect(reservation).toHaveProperty("confirmationCode");
			expect(reservation.status).toBe("pending");

			reservations.track(reservation.id);
		});

		test("should reject reservation with past date", async () => {
			await createTestTable();
			const pastDate = new Date();
			pastDate.setDate(pastDate.getDate() - 1);

			const response = await app.handle(
				createPublicRequest("/reservations", "POST", {
					restaurantId: testRestaurantId,
					customerInfo: {
						name: "Maria",
						email: "maria@example.com",
						phone: "+5511988888888",
					},
					partySize: 2,
					datetime: pastDate.toISOString(),
				}),
			);

			expect(response.status).toBe(400);
		});
	});

	/**
	 * POST /reservations - Staff creation (with authentication)
	 */
	describe("POST /reservations - Create Staff Reservation", () => {
		test("should create reservation with authentication", async () => {
			const tableId = await createTestTable();

			const response = await app.handle(
				createAuthRequest("/reservations", "POST", {
					tableId,
					customerInfo: {
						name: "Cliente Staff",
						email: "staff@example.com",
						phone: "+5511977777777",
					},
					partySize: 4,
					datetime: futureDate(5),
				}),
			);

			expect(response.status).toBe(200);
			const reservation = await response.json();

			expect(reservation).toHaveProperty("id");
			expect(reservation).toHaveProperty("confirmationCode");

			reservations.track(reservation.id);
		});
	});

	/**
	 * GET /reservations - List reservations (staff only)
	 */
	describe("GET /reservations - List Reservations", () => {
		test("should list reservations with pagination", async () => {
			const response = await app.handle(
				createAuthRequest("/reservations", "GET"),
			);

			expect(response.status).toBe(200);
			const result = await response.json();

			expect(result).toHaveProperty("data");
			expect(result).toHaveProperty("meta");
			expect(Array.isArray(result.data)).toBe(true);
		});

		test.concurrent("should reject listing without authentication", async () => {
			const response = await app.handle(
				new Request("http://localhost/reservations", {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	/**
	 * PATCH /reservations/:id - Update reservation (staff)
	 */
	describe("PATCH /reservations/:id - Update Reservation Status", () => {
		test("should update reservation status", async () => {
			const tableId = await createTestTable();

			const createResponse = await app.handle(
				createAuthRequest("/reservations", "POST", {
					tableId,
					customerInfo: {
						name: "Update Test",
						email: "update@example.com",
						phone: "+5511966666666",
					},
					partySize: 2,
					datetime: futureDate(3),
				}),
			);
			const reservation = await createResponse.json();
			reservations.track(reservation.id);

			const updateResponse = await app.handle(
				createAuthRequest(`/reservations/${reservation.id}`, "PATCH", {
					status: "confirmed",
				}),
			);

			expect(updateResponse.status).toBe(200);
			const updated = await updateResponse.json();

			expect(updated.status).toBe("confirmed");
		});

		test.concurrent("should return 404 for non-existent reservation", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				createAuthRequest(`/reservations/${fakeId}`, "PATCH", {
					status: "confirmed",
				}),
			);

			expect(response.status).toBe(404);
		});
	});

	/**
	 * DELETE /reservations/:id - Delete reservation (staff only)
	 */
	describe("DELETE /reservations/:id - Delete Reservation", () => {
		test("should delete reservation successfully", async () => {
			const tableId = await createTestTable();

			const createResponse = await app.handle(
				createAuthRequest("/reservations", "POST", {
					tableId,
					customerInfo: {
						name: "Delete Test",
						email: "delete@example.com",
						phone: "+5511955555555",
					},
					partySize: 3,
					datetime: futureDate(2),
				}),
			);
			const reservation = await createResponse.json();

			const deleteResponse = await app.handle(
				createAuthRequest(`/reservations/${reservation.id}`, "DELETE"),
			);

			expect(deleteResponse.status).toBe(200);

			reservations.untrack(reservation.id);
		});

		test.concurrent("should return 404 for non-existent reservation", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				createAuthRequest(`/reservations/${fakeId}`, "DELETE"),
			);

			expect(response.status).toBe(404);
		});
	});
});
