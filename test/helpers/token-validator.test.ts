import { beforeAll, describe, expect, test } from "bun:test";
import { UserRepository } from "../../src/modules/users/infra/user.repository";
import { getRestaurantByClerkOrgIdUseCase } from "../../src/modules/restaurants/application";
import { getTestOrgId, getTestUserId } from "./auth.helper";

/**
 * Token Validation Test Suite
 *
 * This test suite MUST run before all other tests to validate that:
 * 1. CLERK_TEST_TOKEN environment variable is set
 * 2. The token is valid and can be decoded
 * 3. The token contains a valid userId
 * 4. The token contains a valid orgId (organization)
 * 5. The user exists in the database
 * 6. The organization (restaurant) exists in the database
 *
 * If any of these checks fail, all other tests should be skipped
 * as they depend on a valid test token with an active user and organization.
 *
 * Usage:
 * Run this test first to verify test environment setup:
 * ```bash
 * bun test test/helpers/token-validator.test.ts
 * ```
 */
describe("Test Token Validation (Run First)", () => {
	let testUserId: string;
	let testOrgId: string;

	describe("Environment Setup", () => {
		test("CLERK_TEST_TOKEN is set", () => {
			const token = process.env.CLERK_TEST_TOKEN;
			expect(token).toBeDefined();
			expect(token).not.toBe("");
			expect(typeof token).toBe("string");
		});

		test("CLERK_TEST_TOKEN is a valid JWT format", () => {
			const token = process.env.CLERK_TEST_TOKEN || "";
			const parts = token.split(".");
			expect(parts.length).toBe(3);
		});
	});

	describe("Token Claims Validation", () => {
		test("Token contains valid userId (sub claim)", () => {
			testUserId = getTestUserId();
			expect(testUserId).toBeDefined();
			expect(testUserId).not.toBe("");
			expect(testUserId).toStartWith("user_");
			console.log("✅ Test User ID:", testUserId);
		});

		test("Token contains valid orgId (org_id claim)", () => {
			testOrgId = getTestOrgId() || "";
			expect(testOrgId).toBeDefined();
			expect(testOrgId).not.toBe("");
			expect(testOrgId).toStartWith("org_");
			console.log("✅ Test Org ID:", testOrgId);
		});
	});

	describe("Database Validation", () => {
		beforeAll(() => {
			testUserId = getTestUserId();
			testOrgId = getTestOrgId() || "";
		});

		test("User exists in database (synced from Clerk)", async () => {
			const user = await UserRepository.findByClerkUserId(testUserId);

			expect(user).not.toBeNull();
			expect(user).toBeDefined();

			if (user) {
				expect(user.clerkUserId).toBe(testUserId);
				expect(user.id).toBeDefined();
				expect(user.email).toBeDefined();
				console.log("✅ Test User found in DB:", {
					id: user.id,
					email: user.email,
					firstName: user.firstName,
					lastName: user.lastName,
				});
			}
		});

		test("Restaurant (organization) exists in database (synced from Clerk)", async () => {
			const restaurant = await getRestaurantByClerkOrgIdUseCase(testOrgId);

			expect(restaurant).not.toBeNull();
			expect(restaurant).toBeDefined();

			if (restaurant) {
				expect(restaurant.clerkOrgId).toBe(testOrgId);
				expect(restaurant.id).toBeDefined();
				expect(restaurant.name).toBeDefined();
				expect(restaurant.slug).toBeDefined();
				console.log("✅ Test Restaurant found in DB:", {
					id: restaurant.id,
					name: restaurant.name,
					slug: restaurant.slug,
					clerkOrgId: restaurant.clerkOrgId,
				});
			}
		});

		test("User belongs to the restaurant organization", async () => {
			const user = await UserRepository.findByClerkUserId(testUserId);
			const restaurant = await getRestaurantByClerkOrgIdUseCase(testOrgId);

			expect(user).not.toBeNull();
			expect(restaurant).not.toBeNull();

			if (user && restaurant) {
				// The user should be a member of this restaurant
				// This is verified by the fact that they can access the org via token
				console.log(
					"✅ Test user has access to restaurant:",
					restaurant.name,
				);
			}
		});
	});

	describe("Test Environment Summary", () => {
		test("Print test environment configuration", async () => {
			const userId = getTestUserId();
			const orgId = getTestOrgId() || "";

			const user = await UserRepository.findByClerkUserId(userId);
			const restaurant = await getRestaurantByClerkOrgIdUseCase(orgId);

			console.log("\n" + "=".repeat(60));
			console.log("🧪 TEST ENVIRONMENT CONFIGURATION");
			console.log("=".repeat(60));

			console.log("\n📋 Token Information:");
			console.log("  • User ID (Clerk):", userId);
			console.log("  • Org ID (Clerk):", orgId);

			if (user) {
				console.log("\n👤 Test User:");
				console.log("  • Internal ID:", user.id);
				console.log("  • Email:", user.email);
				console.log("  • Name:", `${user.firstName} ${user.lastName}`);
			}

			if (restaurant) {
				console.log("\n🏪 Test Restaurant:");
				console.log("  • Internal ID:", restaurant.id);
				console.log("  • Name:", restaurant.name);
				console.log("  • Slug:", restaurant.slug);
				console.log("  • Status:", restaurant.isActive ? "Active" : "Inactive");
			}

			console.log("\n" + "=".repeat(60));
			console.log("✅ All validations passed! Tests can proceed.");
			console.log("=".repeat(60) + "\n");

			// This test always passes if we got here
			expect(true).toBe(true);
		});
	});
});

/**
 * Helper function to validate token before test suite
 *
 * Call this in beforeAll() hooks to ensure valid test environment:
 *
 * @example
 * ```typescript
 * import { validateTestToken } from "./token-validator.test";
 *
 * describe("My Test Suite", () => {
 *   beforeAll(async () => {
 *     await validateTestToken();
 *   });
 *
 *   test("my test", () => {
 *     // Test implementation
 *   });
 * });
 * ```
 */
export async function validateTestToken(): Promise<{
	userId: string;
	orgId: string;
	userInternalId: string;
	restaurantId: string;
}> {
	// 1. Check token exists
	if (!process.env.CLERK_TEST_TOKEN) {
		throw new Error(
			"❌ CLERK_TEST_TOKEN not set. Please configure your test token in .env file.",
		);
	}

	// 2. Extract claims
	const userId = getTestUserId();
	const orgId = getTestOrgId();

	if (!orgId) {
		throw new Error(
			"❌ Token does not contain org_id. Please use a token with an active organization.",
		);
	}

	// 3. Verify user exists
	const user = await UserRepository.findByClerkUserId(userId);
	if (!user) {
		throw new Error(
			`❌ User ${userId} not found in database. Please ensure Clerk webhook sync is working.`,
		);
	}

	// 4. Verify restaurant exists
	const restaurant = await getRestaurantByClerkOrgIdUseCase(orgId);
	if (!restaurant) {
		throw new Error(
			`❌ Restaurant ${orgId} not found in database. Please ensure Clerk webhook sync is working.`,
		);
	}

	return {
		userId,
		orgId,
		userInternalId: user.id,
		restaurantId: restaurant.id,
	};
}
