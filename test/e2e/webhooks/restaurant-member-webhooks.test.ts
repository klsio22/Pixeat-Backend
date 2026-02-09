/**
 * Restaurant Member (Organization Membership) Webhook E2E Tests
 *
 * Tests Clerk organizationMembership webhook synchronization with database.
 * These tests verify member role management and permission initialization.
 *
 * Webhooks tested:
 * - organizationMembership.created → DB insert (admin/member role)
 * - organizationMembership.updated → Role change (member ↔ admin)
 * - organizationMembership.deleted → Member removal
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

describe("Restaurant Member (OrganizationMembership) Webhooks - E2E Critical Tests", () => {
	let cleaner: ClerkCleanupManager;
	let testOwnerClerkId: string;
	let testRestaurantId: string;
	let testClerkOrgId: string;

	beforeAll(async () => {
		cleaner = createClerkCleanup();

		// 1. Create test owner user
		const ownerEmail = faker.internet.email();
		const ownerUser = await clerkClient.users.createUser({
			emailAddress: [ownerEmail],
			firstName: "Owner",
			lastName: "Test",
			skipPasswordRequirement: true,
		});

		testOwnerClerkId = ownerUser.id;
		cleaner.trackUser(testOwnerClerkId);

		await waitForRecordCreation(
			() => UserRepository.findByClerkUserId(testOwnerClerkId),
			"test owner user.created webhook",
		);

		// 2. Create test restaurant
		const orgName = faker.company.name();
		const clerkOrg = await clerkClient.organizations.createOrganization({
			name: orgName,
			createdBy: testOwnerClerkId,
		});

		testClerkOrgId = clerkOrg.id;
		cleaner.trackOrganization(testClerkOrgId);

		await waitForRecordCreation(
			() => RestaurantRepository.findByClerkOrgId(testClerkOrgId),
			"test restaurant organization.created webhook",
		);

		const restaurant =
			await RestaurantRepository.findByClerkOrgId(testClerkOrgId);
		testRestaurantId = restaurant!.id;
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
			console.log(`✅ Cleaned ${dbResult.usersDeleted} users and ${dbResult.restaurantsDeleted} restaurants from database`);
		}
	});

	test("organizationMembership.created webhook syncs admin member to database", async () => {
		// Owner membership should already exist from org creation
		// This test validates the initial admin member sync

		const owner = await UserRepository.findByClerkUserId(testOwnerClerkId);
		expect(owner).not.toBeNull();

		// Wait for membership webhook
		await waitForWebhookSync(
			async () => {
				const membership =
					await RestaurantMemberRepository.findByRestaurantAndUser(
						testRestaurantId,
						owner!.id,
					);
				return membership !== null;
			},
			{ operation: "organizationMembership.created webhook (admin)" },
		);

		// Validate membership data
		const member = await RestaurantMemberRepository.findByRestaurantAndUser(
			testRestaurantId,
			owner!.id,
		);

		expect(member).not.toBeNull();
		expect(member?.restaurantId).toBe(testRestaurantId);
		expect(member?.userId).toBe(owner!.id);
		expect(member?.role).toBe("admin");
		expect(member?.isActive).toBe(true);
		expect(member?.id).toBeDefined(); // Internal UUID
		expect(member?.createdAt).toBeDefined();
	});

	test("organizationMembership.created webhook syncs regular member to database", async () => {
		// 1. Create a new user to add as member
		const memberEmail = faker.internet.email();
		const memberUser = await clerkClient.users.createUser({
			emailAddress: [memberEmail],
			firstName: "Member",
			lastName: "Test",
			skipPasswordRequirement: true,
		});

		cleaner.trackUser(memberUser.id);

		await waitForRecordCreation(
			() => UserRepository.findByClerkUserId(memberUser.id),
			"member user.created webhook",
		);

		// 2. Add user to organization as basic_member
		await clerkClient.organizations.createOrganizationMembership({
			organizationId: testClerkOrgId,
			userId: memberUser.id,
			role: "basic_member",
		});

		// 3. Wait for membership webhook to sync
		const dbUser = await UserRepository.findByClerkUserId(memberUser.id);
		await waitForWebhookSync(
			async () => {
				const membership =
					await RestaurantMemberRepository.findByRestaurantAndUser(
						testRestaurantId,
						dbUser!.id,
					);
				return membership !== null;
			},
			{ operation: "organizationMembership.created webhook (member)" },
		);

		// 4. Validate membership data
		const member = await RestaurantMemberRepository.findByRestaurantAndUser(
			testRestaurantId,
			dbUser!.id,
		);

		expect(member).not.toBeNull();
		expect(member?.role).toBe("member"); // Mapped from basic_member
		expect(member?.isActive).toBe(true);
		expect(member?.permissions).toBeDefined(); // Default permissions should be set
	});

	test("organizationMembership.updated webhook syncs role change (member → admin)", async () => {
		// 1. Create user and add as member
		const memberEmail = faker.internet.email();
		const memberUser = await clerkClient.users.createUser({
			emailAddress: [memberEmail],
			firstName: "ToPromote",
			lastName: "User",
			skipPasswordRequirement: true,
		});

		cleaner.trackUser(memberUser.id);

		await waitForRecordCreation(
			() => UserRepository.findByClerkUserId(memberUser.id),
			"user.created webhook",
		);

		const clerkMembership =
			await clerkClient.organizations.createOrganizationMembership({
				organizationId: testClerkOrgId,
				userId: memberUser.id,
				role: "basic_member",
			});

		const dbUser = await UserRepository.findByClerkUserId(memberUser.id);
		await waitForWebhookSync(
			async () => {
				const membership =
					await RestaurantMemberRepository.findByRestaurantAndUser(
						testRestaurantId,
						dbUser!.id,
					);
				return membership !== null && membership.role === "member";
			},
			{ operation: "organizationMembership.created webhook" },
		);

		// 2. Update role to admin via Clerk
		await clerkClient.organizations.updateOrganizationMembership({
			organizationId: testClerkOrgId,
			userId: memberUser.id,
			role: "admin",
		});

		// 3. Wait for role update webhook
		await waitForRecordUpdate(
			() =>
				RestaurantMemberRepository.findByRestaurantAndUser(
					testRestaurantId,
					dbUser!.id,
				),
			(member) => member?.role,
			"admin",
			"organizationMembership.updated webhook (role: member → admin)",
		);

		// 4. Validate role change
		const updatedMember =
			await RestaurantMemberRepository.findByRestaurantAndUser(
				testRestaurantId,
				dbUser!.id,
			);
		expect(updatedMember?.role).toBe("admin");
		expect(updatedMember?.updatedAt).toBeDefined();
	});

	test("organizationMembership.updated webhook syncs role change (admin → member)", async () => {
		// 1. Create user and add as admin
		const memberEmail = faker.internet.email();
		const memberUser = await clerkClient.users.createUser({
			emailAddress: [memberEmail],
			firstName: "ToDemote",
			lastName: "User",
			skipPasswordRequirement: true,
		});

		cleaner.trackUser(memberUser.id);

		await waitForRecordCreation(
			() => UserRepository.findByClerkUserId(memberUser.id),
			"user.created webhook",
		);

		await clerkClient.organizations.createOrganizationMembership({
			organizationId: testClerkOrgId,
			userId: memberUser.id,
			role: "admin",
		});

		const dbUser = await UserRepository.findByClerkUserId(memberUser.id);
		await waitForWebhookSync(
			async () => {
				const membership =
					await RestaurantMemberRepository.findByRestaurantAndUser(
						testRestaurantId,
						dbUser!.id,
					);
				return membership !== null && membership.role === "admin";
			},
			{ operation: "organizationMembership.created webhook" },
		);

		// 2. Downgrade role to basic_member
		await clerkClient.organizations.updateOrganizationMembership({
			organizationId: testClerkOrgId,
			userId: memberUser.id,
			role: "basic_member",
		});

		// 3. Wait for role update webhook
		await waitForRecordUpdate(
			() =>
				RestaurantMemberRepository.findByRestaurantAndUser(
					testRestaurantId,
					dbUser!.id,
				),
			(member) => member?.role,
			"member",
			"organizationMembership.updated webhook (role: admin → member)",
		);

		// 4. Validate role change
		const updatedMember =
			await RestaurantMemberRepository.findByRestaurantAndUser(
				testRestaurantId,
				dbUser!.id,
			);
		expect(updatedMember?.role).toBe("member");
	});

	test("organizationMembership.deleted webhook removes member from database", async () => {
		// 1. Create user and add as member
		const memberEmail = faker.internet.email();
		const memberUser = await clerkClient.users.createUser({
			emailAddress: [memberEmail],
			firstName: "ToRemove",
			lastName: "User",
			skipPasswordRequirement: true,
		});

		cleaner.trackUser(memberUser.id);

		await waitForRecordCreation(
			() => UserRepository.findByClerkUserId(memberUser.id),
			"user.created webhook",
		);

		await clerkClient.organizations.createOrganizationMembership({
			organizationId: testClerkOrgId,
			userId: memberUser.id,
			role: "basic_member",
		});

		const dbUser = await UserRepository.findByClerkUserId(memberUser.id);
		await waitForWebhookSync(
			async () => {
				const membership =
					await RestaurantMemberRepository.findByRestaurantAndUser(
						testRestaurantId,
						dbUser!.id,
					);
				return membership !== null;
			},
			{ operation: "organizationMembership.created webhook" },
		);

		// Verify member exists
		const memberBeforeDelete =
			await RestaurantMemberRepository.findByRestaurantAndUser(
				testRestaurantId,
				dbUser!.id,
			);
		expect(memberBeforeDelete).not.toBeNull();

		// 2. Delete membership via Clerk
		await clerkClient.organizations.deleteOrganizationMembership({
			organizationId: testClerkOrgId,
			userId: memberUser.id,
		});

		// 3. Wait for deletion webhook
		await waitForRecordDeletion(
			() =>
				RestaurantMemberRepository.findByRestaurantAndUser(
					testRestaurantId,
					dbUser!.id,
				),
			"organizationMembership.deleted webhook",
		);

		// 4. Validate hard delete
		const memberAfterDelete =
			await RestaurantMemberRepository.findByRestaurantAndUser(
				testRestaurantId,
				dbUser!.id,
			);
		expect(memberAfterDelete).toBeNull();
	});

	test("organizationMembership.created webhook initializes default permissions for members", async () => {
		// 1. Create user and add as member
		const memberEmail = faker.internet.email();
		const memberUser = await clerkClient.users.createUser({
			emailAddress: [memberEmail],
			firstName: "PermissionsTest",
			lastName: "User",
			skipPasswordRequirement: true,
		});

		cleaner.trackUser(memberUser.id);

		await waitForRecordCreation(
			() => UserRepository.findByClerkUserId(memberUser.id),
			"user.created webhook",
		);

		await clerkClient.organizations.createOrganizationMembership({
			organizationId: testClerkOrgId,
			userId: memberUser.id,
			role: "basic_member",
		});

		const dbUser = await UserRepository.findByClerkUserId(memberUser.id);
		await waitForWebhookSync(
			async () => {
				const membership =
					await RestaurantMemberRepository.findByRestaurantAndUser(
						testRestaurantId,
						dbUser!.id,
					);
				return membership !== null;
			},
			{ operation: "organizationMembership.created webhook" },
		);

		// 2. Validate permissions initialization
		const member = await RestaurantMemberRepository.findByRestaurantAndUser(
			testRestaurantId,
			dbUser!.id,
		);

		expect(member?.permissions).toBeDefined();
		expect(typeof member?.permissions).toBe("object");

		// Members should have limited permissions by default
		// (exact permissions depend on business rules, but field should exist)
	});
});
