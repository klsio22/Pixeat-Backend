/**
 * Restaurant Member Repository Integration Tests
 */

import { describe, expect, test } from "bun:test";
import { RestaurantMemberRepository } from "../../../src/modules/restaurant-members/infra/restaurant-member.repository";
import { createTestContext, TestFactory } from "../helpers/test-factory";

describe("RestaurantMemberRepository Integration Tests", () => {
	describe("findById", () => {
		test.concurrent("returns member when found", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(ctx.tracker);
				const user = await TestFactory.createUser(ctx.tracker);
				const member = await TestFactory.createRestaurantMember(ctx.tracker, restaurant.id, user.id);

				const result = await RestaurantMemberRepository.findById(member.id);

				expect(result).not.toBeNull();
				expect(result?.id).toBe(member.id);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("returns null when member not found", async () => {
			const result = await RestaurantMemberRepository.findById("00000000-0000-0000-0000-000000000000");
			expect(result).toBeNull();
		});
	});

	describe("findByRestaurantAndUser", () => {
		test.concurrent("returns member for restaurant and user", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(ctx.tracker);
				const user = await TestFactory.createUser(ctx.tracker);
				await TestFactory.createRestaurantMember(ctx.tracker, restaurant.id, user.id);

				const result = await RestaurantMemberRepository.findByRestaurantAndUser(restaurant.id, user.id);

				expect(result).not.toBeNull();
				expect(result?.restaurantId).toBe(restaurant.id);
			} finally {
				await ctx.cleanup();
			}
		});
	});

	describe("update", () => {
		test.concurrent("updates member fields correctly", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(ctx.tracker);
				const user = await TestFactory.createUser(ctx.tracker);
				const member = await TestFactory.createRestaurantMember(ctx.tracker, restaurant.id, user.id, { role: "member" });

				const updated = await RestaurantMemberRepository.update(member.id, { role: "admin" });

				expect(updated.role).toBe("admin");
				expect(updated.updatedAt).toBeInstanceOf(Date);
			} finally {
				await ctx.cleanup();
			}
		});
	});
});
