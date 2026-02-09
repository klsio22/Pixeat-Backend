/**
 * Reservation Repository Integration Tests
 *
 * Tests the ReservationRepository implementation using the ACTUAL infra layer.
 * Uses TestFactory for creating test data with proper cleanup.
 *
 * Uses test.concurrent for parallel execution within the file.
 */

import { afterAll, describe, expect, test } from "bun:test";
import type { Reservation } from "../../../src/modules/reservations/domain/reservation.entity";
// Import the ACTUAL repository from infra layer
import { ReservationRepository } from "../../../src/modules/reservations/infra/reservation.repository";
// Import test helpers
import { createTestContext, TestFactory } from "../helpers/test-factory";

// ============ Tests ============

describe("ReservationRepository Integration Tests", () => {
	// Only close connection after all tests complete
	afterAll(async () => {
		const ctx = createTestContext();
		await ctx.close();
	});

	// ============ create ============

	describe("create", () => {
		test.concurrent(
			"creates reservation with all required fields",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);
					const table = await TestFactory.createTable(
						ctx.tracker,
						restaurant.id,
					);

					const reservation = await TestFactory.createReservation(
						ctx.tracker,
						restaurant.id,
						{
							tableId: table.id,
							partySize: 4,
							status: "pending",
							customerInfo: {
								name: "John Doe",
								email: "john@example.com",
								phone: "+5511999999999",
							},
						},
					);

					expect(reservation.id).toBeDefined();
					expect(reservation.restaurantId).toBe(restaurant.id);
					expect(reservation.tableId).toBe(table.id);
					expect(reservation.partySize).toBe(4);
					expect(reservation.status).toBe("pending");
					expect(reservation.customerInfo?.name).toBe("John Doe");
					expect(reservation.createdAt).toBeInstanceOf(Date);
				} finally {
					await ctx.cleanup();
				}
			},
		);

		test.concurrent("creates reservation without table (walk-in)", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const reservation = await TestFactory.createReservation(
					ctx.tracker,
					restaurant.id,
					{
						tableId: null,
						partySize: 2,
					},
				);

				expect(reservation.tableId).toBeNull();
				expect(reservation.partySize).toBe(2);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent(
			"creates reservations with different statuses",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);
					const statuses: Reservation["status"][] = [
						"pending",
						"confirmed",
						"seated",
						"completed",
						"cancelled",
					];

					for (const status of statuses) {
						const reservation = await TestFactory.createReservation(
							ctx.tracker,
							restaurant.id,
							{
								status,
							},
						);
						expect(reservation.status).toBe(status);
					}
				} finally {
					await ctx.cleanup();
				}
			},
			{ timeout: 10000 },
		);
	});

	// ============ findById ============

	describe("findById", () => {
		test.concurrent("returns reservation when found", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const reservation = await TestFactory.createReservation(
					ctx.tracker,
					restaurant.id,
					{
						partySize: 6,
						specialRequests: "Window seat please",
					},
				);

				const result = await ReservationRepository.findById(reservation.id);

				expect(result).not.toBeNull();
				expect(result?.id).toBe(reservation.id);
				expect(result?.partySize).toBe(6);
				expect(result?.specialRequests).toBe("Window seat please");
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("returns null when reservation not found", async () => {
			const result = await ReservationRepository.findById(
				"00000000-0000-0000-0000-000000000000",
			);
			expect(result).toBeNull();
		});
	});

	// ============ findByConfirmationCode ============

	describe("findByConfirmationCode", () => {
		test.concurrent(
			"returns reservation when found by confirmation code",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);
					const confirmationCode = `TC${Date.now().toString().slice(-6)}`;
					const reservation = await TestFactory.createReservation(
						ctx.tracker,
						restaurant.id,
						{
							confirmationCode,
						},
					);

					const result =
						await ReservationRepository.findByConfirmationCode(
							confirmationCode,
						);

					expect(result).not.toBeNull();
					expect(result?.id).toBe(reservation.id);
					expect(result?.confirmationCode).toBe(confirmationCode);
				} finally {
					await ctx.cleanup();
				}
			},
		);

		test.concurrent(
			"returns null when confirmation code not found",
			async () => {
				const result =
					await ReservationRepository.findByConfirmationCode("NOTFOUND");
				expect(result).toBeNull();
			},
		);
	});

	// ============ findByIdAndRestaurantId ============

	describe("findByIdAndRestaurantId", () => {
		test.concurrent(
			"returns reservation when found with matching restaurant",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);
					const reservation = await TestFactory.createReservation(
						ctx.tracker,
						restaurant.id,
					);

					const result = await ReservationRepository.findByIdAndRestaurantId(
						reservation.id,
						restaurant.id,
					);

					expect(result).not.toBeNull();
					expect(result?.id).toBe(reservation.id);
					expect(result?.restaurantId).toBe(restaurant.id);
				} finally {
					await ctx.cleanup();
				}
			},
		);

		test.concurrent("returns null when restaurant doesn't match", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const reservation = await TestFactory.createReservation(
					ctx.tracker,
					restaurant.id,
				);

				const result = await ReservationRepository.findByIdAndRestaurantId(
					reservation.id,
					"00000000-0000-0000-0000-000000000000",
				);

				expect(result).toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});
	});

	// ============ listByRestaurant ============

	describe("listByRestaurant", () => {
		test.concurrent(
			"returns paginated reservations for restaurant",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);

					// Create 5 reservations
					for (let i = 0; i < 5; i++) {
						await TestFactory.createReservation(ctx.tracker, restaurant.id);
					}

					// Get first page
					const page1 = await ReservationRepository.listByRestaurant(
						restaurant.id,
						{ page: 1, limit: 2 },
					);

					expect(page1).toHaveLength(2);

					// Get second page
					const page2 = await ReservationRepository.listByRestaurant(
						restaurant.id,
						{ page: 2, limit: 2 },
					);

					expect(page2).toHaveLength(2);

					// Different reservations on different pages
					expect(page1[0].id).not.toBe(page2[0].id);
				} finally {
					await ctx.cleanup();
				}
			},
			{ timeout: 10000 },
		);

		test.concurrent("filters by status", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				await TestFactory.createReservation(ctx.tracker, restaurant.id, {
					status: "pending",
				});
				await TestFactory.createReservation(ctx.tracker, restaurant.id, {
					status: "confirmed",
				});
				await TestFactory.createReservation(ctx.tracker, restaurant.id, {
					status: "pending",
				});

				const results = await ReservationRepository.listByRestaurant(
					restaurant.id,
					{ page: 1, limit: 10 },
					{ status: "pending" },
				);

				expect(results).toHaveLength(2);
				expect(results.every((r: Reservation) => r.status === "pending")).toBe(
					true,
				);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent(
			"filters by tableId",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);
					const table1 = await TestFactory.createTable(
						ctx.tracker,
						restaurant.id,
						{ number: 201 },
					);
					const table2 = await TestFactory.createTable(
						ctx.tracker,
						restaurant.id,
						{ number: 202 },
					);

					await TestFactory.createReservation(ctx.tracker, restaurant.id, {
						tableId: table1.id,
					});
					await TestFactory.createReservation(ctx.tracker, restaurant.id, {
						tableId: table2.id,
					});
					await TestFactory.createReservation(ctx.tracker, restaurant.id, {
						tableId: table1.id,
					});

					const results = await ReservationRepository.listByRestaurant(
						restaurant.id,
						{ page: 1, limit: 10 },
						{ tableId: table1.id },
					);

					expect(results).toHaveLength(2);
					expect(
						results.every((r: Reservation) => r.tableId === table1.id),
					).toBe(true);
				} finally {
					await ctx.cleanup();
				}
			},
			{ timeout: 10000 },
		);

		test.concurrent("filters by date range", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const tomorrow = new Date();
				tomorrow.setDate(tomorrow.getDate() + 1);
				tomorrow.setHours(19, 0, 0, 0);

				const nextWeek = new Date();
				nextWeek.setDate(nextWeek.getDate() + 7);
				nextWeek.setHours(19, 0, 0, 0);

				await TestFactory.createReservation(ctx.tracker, restaurant.id, {
					datetime: tomorrow,
				});
				await TestFactory.createReservation(ctx.tracker, restaurant.id, {
					datetime: nextWeek,
				});

				const startOfTomorrow = new Date(tomorrow);
				startOfTomorrow.setHours(0, 0, 0, 0);
				const endOfTomorrow = new Date(tomorrow);
				endOfTomorrow.setHours(23, 59, 59, 999);

				const results = await ReservationRepository.listByRestaurant(
					restaurant.id,
					{ page: 1, limit: 10 },
					{ dateFrom: startOfTomorrow, dateTo: endOfTomorrow },
				);

				expect(results).toHaveLength(1);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent(
			"returns empty array for restaurant with no reservations",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);

					const results = await ReservationRepository.listByRestaurant(
						restaurant.id,
						{ page: 1, limit: 10 },
					);

					expect(results).toHaveLength(0);
				} finally {
					await ctx.cleanup();
				}
			},
		);
	});

	// ============ countByRestaurant ============

	describe("countByRestaurant", () => {
		test.concurrent("returns correct count", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				await TestFactory.createReservation(ctx.tracker, restaurant.id);
				await TestFactory.createReservation(ctx.tracker, restaurant.id);
				await TestFactory.createReservation(ctx.tracker, restaurant.id);

				const count = await ReservationRepository.countByRestaurant(
					restaurant.id,
				);

				expect(count).toBe(3);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent(
			"filters count by status",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);

					await TestFactory.createReservation(ctx.tracker, restaurant.id, {
						status: "pending",
					});
					await TestFactory.createReservation(ctx.tracker, restaurant.id, {
						status: "confirmed",
					});
					await TestFactory.createReservation(ctx.tracker, restaurant.id, {
						status: "pending",
					});

					const pendingCount = await ReservationRepository.countByRestaurant(
						restaurant.id,
						{ status: "pending" },
					);
					const confirmedCount = await ReservationRepository.countByRestaurant(
						restaurant.id,
						{ status: "confirmed" },
					);

					expect(pendingCount).toBe(2);
					expect(confirmedCount).toBe(1);
				} finally {
					await ctx.cleanup();
				}
			},
			{ timeout: 10000 },
		);
	});

	// ============ checkAvailability ============

	describe("checkAvailability", () => {
		test.concurrent(
			"returns true when no conflicting reservations",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);
					const table = await TestFactory.createTable(
						ctx.tracker,
						restaurant.id,
					);

					const futureDate = new Date();
					futureDate.setDate(futureDate.getDate() + 2);
					futureDate.setHours(20, 0, 0, 0);

					const isAvailable = await ReservationRepository.checkAvailability(
						restaurant.id,
						futureDate,
						4, // partySize
						table.id,
					);

					expect(isAvailable).toBe(true);
				} finally {
					await ctx.cleanup();
				}
			},
		);

		test.concurrent(
			"returns false when conflicting reservation exists",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);
					const table = await TestFactory.createTable(
						ctx.tracker,
						restaurant.id,
					);

					const futureDate = new Date();
					futureDate.setDate(futureDate.getDate() + 2);
					futureDate.setHours(20, 0, 0, 0);

					// Create existing reservation
					await TestFactory.createReservation(ctx.tracker, restaurant.id, {
						tableId: table.id,
						datetime: futureDate,
						status: "confirmed",
					});

					const isAvailable = await ReservationRepository.checkAvailability(
						restaurant.id,
						futureDate,
						4, // partySize
						table.id,
					);

					expect(isAvailable).toBe(false);
				} finally {
					await ctx.cleanup();
				}
			},
		);

		test.concurrent(
			"excludes specified reservation from availability check",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);
					const table = await TestFactory.createTable(
						ctx.tracker,
						restaurant.id,
					);

					const futureDate = new Date();
					futureDate.setDate(futureDate.getDate() + 2);
					futureDate.setHours(20, 0, 0, 0);

					const existingReservation = await TestFactory.createReservation(
						ctx.tracker,
						restaurant.id,
						{
							tableId: table.id,
							datetime: futureDate,
							status: "confirmed",
						},
					);

					// When checking for the same reservation (e.g., during update), should return true
					const isAvailable = await ReservationRepository.checkAvailability(
						restaurant.id,
						futureDate,
						4, // partySize
						table.id,
						existingReservation.id, // Exclude this reservation
					);

					expect(isAvailable).toBe(true);
				} finally {
					await ctx.cleanup();
				}
			},
		);
	});

	// ============ update ============

	describe("update", () => {
		test.concurrent("updates reservation fields correctly", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const reservation = await TestFactory.createReservation(
					ctx.tracker,
					restaurant.id,
					{
						partySize: 2,
						status: "pending",
					},
				);

				const updated = await ReservationRepository.update(reservation.id, {
					partySize: 4,
					status: "confirmed",
					confirmedAt: new Date(),
				});

				expect(updated.id).toBe(reservation.id);
				expect(updated.partySize).toBe(4);
				expect(updated.status).toBe("confirmed");
				expect(updated.confirmedAt).not.toBeNull();
				expect(updated.updatedAt).not.toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("updates special requests", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const reservation = await TestFactory.createReservation(
					ctx.tracker,
					restaurant.id,
					{
						specialRequests: "Original request",
					},
				);

				const updated = await ReservationRepository.update(reservation.id, {
					specialRequests: "Updated special request - window seat",
				});

				expect(updated.specialRequests).toBe(
					"Updated special request - window seat",
				);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("throws error when reservation not found", async () => {
			expect(
				ReservationRepository.update("00000000-0000-0000-0000-000000000000", {
					partySize: 4,
				}),
			).rejects.toThrow();
		});

		test.concurrent("updates status to cancelled with reason", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const reservation = await TestFactory.createReservation(
					ctx.tracker,
					restaurant.id,
					{
						status: "pending",
					},
				);

				const cancelledAt = new Date();
				const updated = await ReservationRepository.update(reservation.id, {
					status: "cancelled",
					cancelledAt,
					cancellationReason: "Customer requested cancellation",
				});

				expect(updated.status).toBe("cancelled");
				expect(updated.cancelledAt).not.toBeNull();
				expect(updated.cancellationReason).toBe(
					"Customer requested cancellation",
				);
			} finally {
				await ctx.cleanup();
			}
		});
	});

	// ============ delete ============

	describe("delete", () => {
		test.concurrent("deletes reservation and returns true", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				// Create reservation without tracking (we're testing delete)
				const reservation = await ReservationRepository.create({
					restaurantId: restaurant.id,
					tableId: null,
					customerId: null,
					customerInfo: {
						name: "Test",
						email: "test@test.com",
						phone: "+5511999999999",
					},
					partySize: 2,
					datetime: new Date(Date.now() + 86400000),
					status: "pending",
					specialRequests: null,
					confirmationCode: `D${Date.now().toString().slice(-7)}`,
					confirmedAt: null,
					seatedAt: null,
					completedAt: null,
					cancelledAt: null,
					cancellationReason: null,
					reminderSent: false,
				});

				const result = await ReservationRepository.delete(reservation.id);
				expect(result).toBe(true);

				const found = await ReservationRepository.findById(reservation.id);
				expect(found).toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent(
			"returns false when reservation doesn't exist",
			async () => {
				const result = await ReservationRepository.delete(
					"00000000-0000-0000-0000-000000000000",
				);
				expect(result).toBe(false);
			},
		);
	});

	// ============ Edge Cases ============

	describe("edge cases", () => {
		test.concurrent("handles customer info correctly", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const reservation = await TestFactory.createReservation(
					ctx.tracker,
					restaurant.id,
					{
						customerInfo: {
							name: "John Doe",
							email: "johndoe@example.com",
							phone: "+5511999999999",
						},
					},
				);

				const found = await ReservationRepository.findById(reservation.id);
				expect(found?.customerInfo?.name).toBe("John Doe");
				expect(found?.customerInfo?.email).toBe("johndoe@example.com");
				expect(found?.customerInfo?.phone).toBe("+5511999999999");
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("handles special characters in customer info", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const reservation = await TestFactory.createReservation(
					ctx.tracker,
					restaurant.id,
					{
						customerInfo: {
							name: "José O'Connor",
							email: "jose+test@example.com",
							phone: "+5511999999999",
						},
					},
				);

				const found = await ReservationRepository.findById(reservation.id);
				expect(found?.customerInfo?.name).toBe("José O'Connor");
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("handles unicode in special requests", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const reservation = await TestFactory.createReservation(
					ctx.tracker,
					restaurant.id,
					{
						specialRequests: "アレルギー：ナッツ 🥜 お祝い：誕生日 🎂",
					},
				);

				const found = await ReservationRepository.findById(reservation.id);
				expect(found?.specialRequests).toBe(
					"アレルギー：ナッツ 🥜 お祝い：誕生日 🎂",
				);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent(
			"handles multiple reservations for same table at different times",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);
					const table = await TestFactory.createTable(
						ctx.tracker,
						restaurant.id,
					);

					const date1 = new Date();
					date1.setDate(date1.getDate() + 3);
					date1.setHours(12, 0, 0, 0);

					const date2 = new Date();
					date2.setDate(date2.getDate() + 3);
					date2.setHours(20, 0, 0, 0);

					const res1 = await TestFactory.createReservation(
						ctx.tracker,
						restaurant.id,
						{
							tableId: table.id,
							datetime: date1,
						},
					);

					const res2 = await TestFactory.createReservation(
						ctx.tracker,
						restaurant.id,
						{
							tableId: table.id,
							datetime: date2,
						},
					);

					expect(res1.tableId).toBe(table.id);
					expect(res2.tableId).toBe(table.id);
					expect(res1.id).not.toBe(res2.id);
				} finally {
					await ctx.cleanup();
				}
			},
		);

		test.concurrent("reservation belongs to correct restaurant", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant: restaurant1 } =
					await TestFactory.createRestaurantWithOwner(ctx.tracker);
				const { restaurant: restaurant2 } =
					await TestFactory.createRestaurantWithOwner(ctx.tracker);

				const res1 = await TestFactory.createReservation(
					ctx.tracker,
					restaurant1.id,
				);
				const res2 = await TestFactory.createReservation(
					ctx.tracker,
					restaurant2.id,
				);

				// Each reservation belongs to its restaurant
				expect(res1.restaurantId).toBe(restaurant1.id);
				expect(res2.restaurantId).toBe(restaurant2.id);

				// Query only returns reservations for the specific restaurant
				const results1 = await ReservationRepository.listByRestaurant(
					restaurant1.id,
					{ page: 1, limit: 10 },
				);
				const results2 = await ReservationRepository.listByRestaurant(
					restaurant2.id,
					{ page: 1, limit: 10 },
				);

				expect(
					results1.every((r: Reservation) => r.restaurantId === restaurant1.id),
				).toBe(true);
				expect(
					results2.every((r: Reservation) => r.restaurantId === restaurant2.id),
				).toBe(true);
			} finally {
				await ctx.cleanup();
			}
		});
	});
});
