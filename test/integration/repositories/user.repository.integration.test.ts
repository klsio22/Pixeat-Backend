/**
 * User Repository Integration Tests
 *
 * Tests the UserRepository implementation using the ACTUAL infra layer.
 * Uses TestFactory for creating test data with proper cleanup.
 *
 * Uses test.concurrent for parallel execution within the file.
 * Each test creates its own tracker for isolation while sharing the db connection.
 */

import { describe, expect, test } from "bun:test";

// Import the ACTUAL repository from infra layer
import { UserRepository } from "../../../src/modules/users/infra/user.repository";

// Import test helpers
import { TestDataTracker, TestFactory } from "../helpers/test-factory";

// ============ Tests ============

describe("UserRepository Integration Tests", () => {
	// ============ findById ============

	describe("findById", () => {
		test.concurrent("returns user when found", async () => {
			const tracker = new TestDataTracker();
			try {
				const user = await TestFactory.createUser(tracker, {
					firstName: "John",
					lastName: "Doe",
				});

				const result = await UserRepository.findById(user.id);

				expect(result).not.toBeNull();
				expect(result!.id).toBe(user.id);
				expect(result!.firstName).toBe("John");
				expect(result!.lastName).toBe("Doe");
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("returns null when user not found", async () => {
			const result = await UserRepository.findById(
				"00000000-0000-0000-0000-000000000000",
			);
			expect(result).toBeNull();
		});
	});

	// ============ findByClerkUserId ============

	describe("findByClerkUserId", () => {
		test.concurrent("returns user when found by Clerk ID", async () => {
			const tracker = new TestDataTracker();
			try {
				const clerkUserId = `user_test_${Date.now()}_${Math.random().toString(36).slice(2)}`;
				const user = await TestFactory.createUser(tracker, { clerkUserId });

				const result = await UserRepository.findByClerkUserId(clerkUserId);

				expect(result).not.toBeNull();
				expect(result!.id).toBe(user.id);
				expect(result!.clerkUserId).toBe(clerkUserId);
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("returns null when Clerk ID not found", async () => {
			const result = await UserRepository.findByClerkUserId(
				"user_nonexistent123",
			);
			expect(result).toBeNull();
		});
	});

	// ============ findByEmail ============

	describe("findByEmail", () => {
		test.concurrent("returns user when found by email", async () => {
			const tracker = new TestDataTracker();
			try {
				const email = `unique-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
				const user = await TestFactory.createUser(tracker, { email });

				const result = await UserRepository.findByEmail(email);

				expect(result).not.toBeNull();
				expect(result!.id).toBe(user.id);
				expect(result!.email).toBe(email);
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("returns null when email not found", async () => {
			const result = await UserRepository.findByEmail(
				"nonexistent@example.com",
			);
			expect(result).toBeNull();
		});
	});

	// ============ findByPhone ============

	describe("findByPhone", () => {
		test.concurrent("returns user when found by phone", async () => {
			const tracker = new TestDataTracker();
			try {
				const phone = `+55${Date.now().toString().slice(-11)}`;
				const user = await TestFactory.createUser(tracker, { phone });

				const result = await UserRepository.findByPhone(phone);

				expect(result).not.toBeNull();
				expect(result!.id).toBe(user.id);
				expect(result!.phone).toBe(phone);
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("returns null when phone not found", async () => {
			const result = await UserRepository.findByPhone("+5500000000000");
			expect(result).toBeNull();
		});
	});

	// ============ findAll ============

	describe("findAll", () => {
		test.concurrent("returns users with pagination", async () => {
			const tracker = new TestDataTracker();
			try {
				await TestFactory.createUser(tracker);
				await TestFactory.createUser(tracker);
				await TestFactory.createUser(tracker);

				const page1 = await UserRepository.findAll(2, 0);
				expect(page1.length).toBeLessThanOrEqual(2);

				const all = await UserRepository.findAll(100, 0);
				expect(all.length).toBeGreaterThanOrEqual(3);
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("handles empty result set with high offset", async () => {
			const result = await UserRepository.findAll(10, 999999);
			expect(result).toBeInstanceOf(Array);
			expect(result.length).toBe(0);
		});
	});

	// ============ update ============

	describe("update", () => {
		test.concurrent("updates user fields correctly", async () => {
			const tracker = new TestDataTracker();
			try {
				const user = await TestFactory.createUser(tracker, {
					firstName: "Original",
					lastName: "Name",
				});

				const updated = await UserRepository.update(user.id, {
					firstName: "Updated",
					lastName: "Person",
					phone: "+5511888777666",
				});

				expect(updated.id).toBe(user.id);
				expect(updated.firstName).toBe("Updated");
				expect(updated.lastName).toBe("Person");
				expect(updated.phone).toBe("+5511888777666");
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("updates metadata correctly", async () => {
			const tracker = new TestDataTracker();
			try {
				const user = await TestFactory.createUser(tracker);

				const updated = await UserRepository.update(user.id, {
					metadata: { preferences: { theme: "dark", notifications: true } },
				});

				expect(updated.metadata).toEqual({
					preferences: { theme: "dark", notifications: true },
				});
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("throws error when user not found", async () => {
			await expect(
				UserRepository.update("00000000-0000-0000-0000-000000000000", {
					firstName: "Test",
				}),
			).rejects.toThrow("User not found");
		});

		test.concurrent(
			"preserves existing fields when updating partial data",
			async () => {
				const tracker = new TestDataTracker();
				try {
					const user = await TestFactory.createUser(tracker, {
						firstName: "Original",
						lastName: "User",
						phone: "+5511999998888",
					});

					const updated = await UserRepository.update(user.id, {
						firstName: "Changed",
					});

					expect(updated.firstName).toBe("Changed");
					expect(updated.lastName).toBe("User");
					expect(updated.phone).toBe("+5511999998888");
				} finally {
					await tracker.cleanup();
				}
			},
		);
	});

	// ============ Edge Cases ============

	describe("edge cases", () => {
		test.concurrent("handles special characters in names", async () => {
			const tracker = new TestDataTracker();
			try {
				const user = await TestFactory.createUser(tracker, {
					firstName: "José María",
					lastName: "O'Connor-Smith",
				});

				const result = await UserRepository.findById(user.id);

				expect(result!.firstName).toBe("José María");
				expect(result!.lastName).toBe("O'Connor-Smith");
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("handles emoji in metadata", async () => {
			const tracker = new TestDataTracker();
			try {
				const user = await TestFactory.createUser(tracker, {
					metadata: { bio: "Hello 👋 World 🌍" },
				});

				const result = await UserRepository.findById(user.id);
				expect(result!.metadata).toEqual({ bio: "Hello 👋 World 🌍" });
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("handles null to value updates", async () => {
			const tracker = new TestDataTracker();
			try {
				const user = await TestFactory.createUser(tracker, {
					phone: null,
					avatarUrl: null,
				});

				expect(user.phone).toBeNull();
				expect(user.avatarUrl).toBeNull();

				const updated = await UserRepository.update(user.id, {
					phone: "+5511999998888",
					avatarUrl: "https://example.com/avatar.jpg",
				});

				expect(updated.phone).toBe("+5511999998888");
				expect(updated.avatarUrl).toBe("https://example.com/avatar.jpg");
			} finally {
				await tracker.cleanup();
			}
		});
	});

	// ============ Constraint Tests ============

	describe("database constraints", () => {
		test.concurrent("enforces unique clerkUserId constraint", async () => {
			const tracker = new TestDataTracker();
			try {
				const clerkUserId = `user_unique_${Date.now()}_${Math.random().toString(36).slice(2)}`;
				await TestFactory.createUser(tracker, { clerkUserId });

				let errorThrown = false;

				try {
					await TestFactory.createUser(tracker, { clerkUserId });
				} catch {
					errorThrown = true;
				}

				expect(errorThrown).toBe(true);
			} finally {
				await tracker.cleanup();
			}
		});
	});
});
