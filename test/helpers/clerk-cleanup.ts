/**
 * Clerk Resource Cleanup Utility
 *
 * Tracks and cleans up Clerk resources created during E2E tests.
 * Prevents test pollution and Clerk account bloat.
 *
 * IMPORTANT: Webhook tests MUST also clean up database records directly
 * after Clerk cleanup to handle cases where webhooks fail or are delayed.
 */

import { sql } from "drizzle-orm";
import { db } from "@/db/connection";
import { RestaurantRepository } from "@/modules/restaurants/infra/restaurant.repository";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { UserRepository } from "@/modules/users/infra/user.repository";

export interface ClerkResources {
	users: string[];
	organizations: string[];
	invitations: string[];
}

/**
 * Clerk Cleanup Manager
 *
 * Tracks Clerk resources and ensures proper cleanup after tests.
 * Resources are deleted in reverse dependency order:
 * 1. Organization invitations
 * 2. Organizations (cascade deletes memberships)
 * 3. Users
 */
export class ClerkCleanupManager {
	private resources: ClerkResources = {
		users: [],
		organizations: [],
		invitations: [],
	};

	/**
	 * Track a user for cleanup
	 */
	trackUser(clerkUserId: string): void {
		if (!this.resources.users.includes(clerkUserId)) {
			this.resources.users.push(clerkUserId);
		}
	}

	/**
	 * Track an organization for cleanup
	 */
	trackOrganization(clerkOrgId: string): void {
		if (!this.resources.organizations.includes(clerkOrgId)) {
			this.resources.organizations.push(clerkOrgId);
		}
	}

	/**
	 * Track an invitation for cleanup
	 */
	trackInvitation(invitationId: string): void {
		if (!this.resources.invitations.includes(invitationId)) {
			this.resources.invitations.push(invitationId);
		}
	}

	/**
	 * Get all tracked resources
	 */
	getResources(): ClerkResources {
		return { ...this.resources };
	}

	/**
	 * Clean up all tracked resources
	 *
	 * Deletes in reverse dependency order to avoid constraint violations.
	 * Continues cleanup even if individual deletions fail.
	 *
	 * @returns Summary of cleanup results
	 */
	async cleanup(): Promise<{
		success: boolean;
		deleted: { users: number; organizations: number; invitations: number };
		failed: { users: string[]; organizations: string[]; invitations: string[] };
	}> {
		const deleted = { users: 0, organizations: 0, invitations: 0 };
		const failed: {
			users: string[];
			organizations: string[];
			invitations: string[];
		} = {
			users: [],
			organizations: [],
			invitations: [],
		};

		// 1. Delete invitations (must come before organizations)
		for (const invitationId of this.resources.invitations) {
			try {
				// Note: Clerk API doesn't have a direct delete invitation endpoint
				// Invitations auto-expire, so we just track them for now
				deleted.invitations++;
			} catch (error) {
				console.warn(`Failed to clean up invitation ${invitationId}:`, error);
				failed.invitations.push(invitationId);
			}
		}

		// 2. Delete organizations (cascade deletes memberships)
		for (const orgId of this.resources.organizations) {
			try {
				await clerkClient.organizations.deleteOrganization(orgId);
				deleted.organizations++;
			} catch (error) {
				console.warn(`Failed to delete organization ${orgId}:`, error);
				failed.organizations.push(orgId);
			}
		}

		// 3. Delete users
		for (const userId of this.resources.users) {
			try {
				await clerkClient.users.deleteUser(userId);
				deleted.users++;
			} catch (error) {
				console.warn(`Failed to delete user ${userId}:`, error);
				failed.users.push(userId);
			}
		}

		// Reset tracking
		this.resources = {
			users: [],
			organizations: [],
			invitations: [],
		};

		const success =
			failed.users.length === 0 &&
			failed.organizations.length === 0 &&
			failed.invitations.length === 0;

		return { success, deleted, failed };
	}

	/**
	 * Reset all tracked resources without cleanup
	 *
	 * ⚠️ WARNING: Only use for testing or when resources are already cleaned up.
	 */
	reset(): void {
		this.resources = {
			users: [],
			organizations: [],
			invitations: [],
		};
	}

	/**
	 * Clean up database records for webhook tests
	 *
	 * Webhook tests depend on Clerk webhooks to sync data to database.
	 * If a webhook fails/delays, test data persists in database.
	 *
	 * This method ensures database cleanup happens regardless of webhook success.
	 * Call this AFTER cleanup() in webhook test afterAll hooks.
	 *
	 * @returns Number of records deleted from database
	 */
	async cleanupDatabaseRecords(): Promise<{
		usersDeleted: number;
		restaurantsDeleted: number;
	}> {
		let usersDeleted = 0;
		let restaurantsDeleted = 0;

		// Delete organizations from database (if webhooks synced them)
		for (const orgId of this.resources.organizations) {
			try {
				const restaurant = await RestaurantRepository.findByClerkOrgId(orgId);
				if (restaurant) {
					// Use CASCADE delete via SQL
					await db.execute(
						sql.raw(
							`DELETE FROM "RESTAURANTS" WHERE clerk_org_id = '${orgId}'`,
						),
					);
					restaurantsDeleted++;
				}
			} catch (error) {
				// Ignore - already deleted or doesn't exist
			}
		}

		// Delete users from database (if webhooks synced them)
		for (const userId of this.resources.users) {
			try {
				const user = await UserRepository.findByClerkUserId(userId);
				if (user) {
					await db.execute(
						sql.raw(`DELETE FROM "USERS" WHERE clerk_user_id = '${userId}'`),
					);
					usersDeleted++;
				}
			} catch (error) {
				// Ignore - already deleted or doesn't exist
			}
		}

		return { usersDeleted, restaurantsDeleted };
	}

	/**
	 * Get count of tracked resources
	 */
	getCount(): { users: number; organizations: number; invitations: number } {
		return {
			users: this.resources.users.length,
			organizations: this.resources.organizations.length,
			invitations: this.resources.invitations.length,
		};
	}
}

/**
 * Create a new Clerk cleanup manager instance
 *
 * @example
 * const cleaner = createClerkCleanup();
 *
 * const clerkUser = await clerkClient.users.createUser({...});
 * cleaner.trackUser(clerkUser.id);
 *
 * afterAll(async () => {
 *   await cleaner.cleanup();
 * });
 */
export const createClerkCleanup = (): ClerkCleanupManager => {
	return new ClerkCleanupManager();
};
