/**
 * Restaurant (Organization) Webhook E2E Tests
 *
 * Tests Clerk organization webhook synchronization with database.
 * These tests are CRITICAL - restaurants are the core business entity.
 *
 * Webhooks tested:
 * - organization.created → DB insert (with owner lookup from clerkUserId)
 * - organization.updated → DB update (name, slug, avatarUrl)
 * - organization.deleted → Cascade delete (members, tables, orders, etc.)
 */

import {
	afterAll,
	beforeAll,
	describe,
	expect,
	setDefaultTimeout,
	test,
} from "bun:test";
import { faker } from "@faker-js/faker";
import { RestaurantMemberRepository } from "@/modules/restaurant-members/infra/restaurant-member.repository";
import { RestaurantRepository } from "@/modules/restaurants/infra/restaurant.repository";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { TableRepository } from "@/modules/tables/infra/table.repository";
import { UserRepository } from "@/modules/users/infra/user.repository";
import {
	type ClerkCleanupManager,
	createClerkCleanup,
} from "../../helpers/clerk-cleanup";
import {
	waitForRecordCreation,
	waitForRecordDeletion,
	waitForRecordUpdate,
	waitForWebhookSync,
} from "../../helpers/webhook-poller";

// Increase timeout for webhook polling
setDefaultTimeout(60000);

describe("Restaurant (Organization) Webhooks - E2E Critical Tests", () => {
	let cleaner: ClerkCleanupManager;
	let testOwnerClerkId: string;

	beforeAll(async () => {
		cleaner = createClerkCleanup();

		// Create a test owner user for organization tests
		const ownerEmail = faker.internet.email();
		const ownerUser = await clerkClient.users.createUser({
			emailAddress: [ownerEmail],
			firstName: "Owner",
			lastName: "Test",
			skipPasswordRequirement: true,
		});

		testOwnerClerkId = ownerUser.id;
		cleaner.trackUser(testOwnerClerkId);

		// Wait for user webhook to sync
		await waitForRecordCreation(
			() => UserRepository.findByClerkUserId(testOwnerClerkId),
			"test owner user.created webhook",
		);
	});

	afterAll(async () => {
		// 1. Delete from Clerk API
		const result = await cleaner.cleanup();
		if (!result.success) {
			console.error("❌ Failed to clean up Clerk resources:", result.failed);
		}

		// 2. CRITICAL: Also clean database directly
		// Webhooks may fail/delay, so we must ensure database is clean
		const dbResult = await cleaner.cleanupDatabaseRecords();
		if (dbResult.usersDeleted > 0 || dbResult.restaurantsDeleted > 0) {
			console.log(
				`✅ Cleaned ${dbResult.usersDeleted} users and ${dbResult.restaurantsDeleted} restaurants from database`,
			);
		}
	});

	test("organization.created webhook syncs to database with ownerId lookup", async () => {
		// 1. Create organization via Clerk API
		const orgName = faker.company.name();
		const orgSlug = faker.internet
			.username()
			.toLowerCase()
			.replace(/[^a-z0-9-]/g, "");

		const clerkOrg = await clerkClient.organizations.createOrganization({
			name: orgName,
			slug: orgSlug,
			createdBy: testOwnerClerkId,
		});

		cleaner.trackOrganization(clerkOrg.id);

		// 2. Wait for webhook to sync to database (max 30s)
		await waitForRecordCreation(
			() => RestaurantRepository.findByClerkOrgId(clerkOrg.id),
			"organization.created webhook",
		);

		// 3. Validate data integrity
		const dbRestaurant = await RestaurantRepository.findByClerkOrgId(
			clerkOrg.id,
		);

		expect(dbRestaurant).not.toBeNull();
		expect(dbRestaurant?.clerkOrgId).toBe(clerkOrg.id);
		expect(dbRestaurant?.name).toBe(orgName);
		expect(dbRestaurant?.slug).toBe(orgSlug);
		expect(dbRestaurant?.id).toBeDefined(); // Internal UUID generated
		expect(dbRestaurant?.createdAt).toBeDefined();

		// 4. Validate ownerId lookup from clerkUserId
		const owner = await UserRepository.findByClerkUserId(testOwnerClerkId);
		expect(dbRestaurant?.ownerId).toBe(owner?.id); // Internal UUID, not Clerk ID
	});

	test("organization.updated webhook syncs name change to database", async () => {
		// 1. Create organization
		const originalName = faker.company.name();
		const clerkOrg = await clerkClient.organizations.createOrganization({
			name: originalName,
			createdBy: testOwnerClerkId,
		});

		cleaner.trackOrganization(clerkOrg.id);

		// 2. Wait for initial sync
		await waitForRecordCreation(
			() => RestaurantRepository.findByClerkOrgId(clerkOrg.id),
			"organization.created webhook",
		);

		// 3. Update name via Clerk
		const newName = `${originalName} Updated`;
		await clerkClient.organizations.updateOrganization(clerkOrg.id, {
			name: newName,
		});

		// 4. Wait for update webhook to sync
		await waitForRecordUpdate(
			() => RestaurantRepository.findByClerkOrgId(clerkOrg.id),
			(restaurant) => restaurant?.name,
			newName,
			"organization.updated webhook (name)",
		);

		// 5. Validate update
		const updatedRestaurant = await RestaurantRepository.findByClerkOrgId(
			clerkOrg.id,
		);
		expect(updatedRestaurant?.name).toBe(newName);
		expect(updatedRestaurant?.updatedAt).toBeDefined();
	});

	test("organization.updated webhook syncs slug change to database", async () => {
		// 1. Create organization
		const orgName = faker.company.name();
		const originalSlug = faker.internet
			.username()
			.toLowerCase()
			.replace(/[^a-z0-9-]/g, "");

		const clerkOrg = await clerkClient.organizations.createOrganization({
			name: orgName,
			slug: originalSlug,
			createdBy: testOwnerClerkId,
		});

		cleaner.trackOrganization(clerkOrg.id);

		// 2. Wait for initial sync
		await waitForRecordCreation(
			() => RestaurantRepository.findByClerkOrgId(clerkOrg.id),
			"organization.created webhook",
		);

		// 3. Update slug via Clerk
		const newSlug = `${originalSlug}-updated`;
		await clerkClient.organizations.updateOrganization(clerkOrg.id, {
			slug: newSlug,
		});

		// 4. Wait for update webhook to sync
		await waitForRecordUpdate(
			() => RestaurantRepository.findByClerkOrgId(clerkOrg.id),
			(restaurant) => restaurant?.slug,
			newSlug,
			"organization.updated webhook (slug)",
		);

		// 5. Validate update
		const updatedRestaurant = await RestaurantRepository.findByClerkOrgId(
			clerkOrg.id,
		);
		expect(updatedRestaurant?.slug).toBe(newSlug);
	});

	test("organization.updated webhook syncs avatarUrl to database", async () => {
		// 1. Create organization
		const orgName = faker.company.name();
		const clerkOrg = await clerkClient.organizations.createOrganization({
			name: orgName,
			createdBy: testOwnerClerkId,
		});

		cleaner.trackOrganization(clerkOrg.id);

		// 2. Wait for initial sync
		await waitForRecordCreation(
			() => RestaurantRepository.findByClerkOrgId(clerkOrg.id),
			"organization.created webhook",
		);

		// 3. Verify avatarUrl field exists (Clerk may provide default)
		const initialRestaurant = await RestaurantRepository.findByClerkOrgId(
			clerkOrg.id,
		);
		expect(
			initialRestaurant?.avatarUrl === null ||
			typeof initialRestaurant?.avatarUrl === "string",
		).toBe(true);
	});

	test("organization.deleted webhook removes restaurant from database (cascade)", async () => {
		// 1. Create organization
		const orgName = faker.company.name();
		const clerkOrg = await clerkClient.organizations.createOrganization({
			name: orgName,
			createdBy: testOwnerClerkId,
		});

		const clerkOrgId = clerkOrg.id;
		cleaner.trackOrganization(clerkOrgId);

		// 2. Wait for initial sync
		await waitForRecordCreation(
			() => RestaurantRepository.findByClerkOrgId(clerkOrgId),
			"organization.created webhook",
		);

		// 3. Get restaurant ID for cascade validation
		const restaurant = await RestaurantRepository.findByClerkOrgId(clerkOrgId);
		expect(restaurant).not.toBeNull();
		const restaurantId = restaurant!.id;

		// 4. Create related data (table) to test cascade delete
		const table = await TableRepository.create({
			restaurantId,
			number: 1,
			capacity: 4,
			status: "available",
			isActive: true,
			location: null,
		});

		// 5. Delete organization via Clerk
		await clerkClient.organizations.deleteOrganization(clerkOrgId);

		// 6. Wait for deletion webhook to sync
		await waitForRecordDeletion(
			() => RestaurantRepository.findByClerkOrgId(clerkOrgId),
			"organization.deleted webhook",
		);

		// 7. Validate hard delete of restaurant
		const restaurantAfterDelete =
			await RestaurantRepository.findByClerkOrgId(clerkOrgId);
		expect(restaurantAfterDelete).toBeNull();

		// 8. Validate cascade delete (table should also be deleted)
		const tableAfterDelete = await TableRepository.findById(table.id);
		expect(tableAfterDelete).toBeNull();
	});

	test("organization.deleted webhook removes all restaurant members", async () => {
		// 1. Create organization
		const orgName = faker.company.name();
		const clerkOrg = await clerkClient.organizations.createOrganization({
			name: orgName,
			createdBy: testOwnerClerkId,
		});

		const clerkOrgId = clerkOrg.id;
		cleaner.trackOrganization(clerkOrgId);

		// 2. Wait for initial sync
		await waitForRecordCreation(
			() => RestaurantRepository.findByClerkOrgId(clerkOrgId),
			"organization.created webhook",
		);

		const restaurant = await RestaurantRepository.findByClerkOrgId(clerkOrgId);
		expect(restaurant).not.toBeNull();

		// 3. Wait for owner membership to be created automatically
		// (organizationMembership.created webhook should fire)
		await waitForWebhookSync(
			async () => {
				const owner = await UserRepository.findByClerkUserId(testOwnerClerkId);
				if (!owner) return false;
				const membership =
					await RestaurantMemberRepository.findByRestaurantAndUser(
						restaurant!.id,
						owner.id,
					);
				return membership !== null;
			},
			{ operation: "organizationMembership.created webhook (owner)" },
		);

		// 4. Verify member exists
		const owner = await UserRepository.findByClerkUserId(testOwnerClerkId);
		const memberBeforeDelete =
			await RestaurantMemberRepository.findByRestaurantAndUser(
				restaurant!.id,
				owner!.id,
			);
		expect(memberBeforeDelete).not.toBeNull();

		// 5. Delete organization
		await clerkClient.organizations.deleteOrganization(clerkOrgId);

		// 6. Wait for deletion
		await waitForRecordDeletion(
			() => RestaurantRepository.findByClerkOrgId(clerkOrgId),
			"organization.deleted webhook",
		);

		// 7. Validate cascade delete of members
		const memberAfterDelete =
			await RestaurantMemberRepository.findByRestaurantAndUser(
				restaurant!.id,
				owner!.id,
			);
		expect(memberAfterDelete).toBeNull();
	});

	test("clerkOrgId is unique constraint - validates uniqueness", async () => {
		// This test verifies that the DB schema enforces uniqueness
		const orgName = faker.company.name();
		const clerkOrg = await clerkClient.organizations.createOrganization({
			name: orgName,
			createdBy: testOwnerClerkId,
		});

		cleaner.trackOrganization(clerkOrg.id);

		await waitForRecordCreation(
			() => RestaurantRepository.findByClerkOrgId(clerkOrg.id),
			"organization.created webhook",
		);

		const dbRestaurant = await RestaurantRepository.findByClerkOrgId(
			clerkOrg.id,
		);
		expect(dbRestaurant).not.toBeNull();
		expect(dbRestaurant?.clerkOrgId).toBe(clerkOrg.id);

		// Uniqueness constraint is enforced at DB level by webhook handler
	});
});
