/**
 * Test Factory - Simplified Integration Test Helpers
 *
 * Uses the ACTUAL infra layer repositories directly for creating test data.
 * This approach is simpler, tests real code paths, and avoids duplication.
 *
 * Pattern:
 * - Repositories with create() methods: use them directly
 * - Repositories without create() methods (User, Restaurant): use db.insert()
 *
 * Usage:
 * ```typescript
 * import { TestFactory, TestDataTracker } from "./helpers/test-factory";
 *
 * describe("MyRepository", () => {
 *   const tracker = new TestDataTracker();
 *
 *   beforeEach(() => tracker.reset());
 *   afterEach(() => tracker.cleanup());
 *
 *   test("creates entity", async () => {
 *     const { restaurant } = await TestFactory.createRestaurantWithOwner(tracker);
 *     const table = await TestFactory.createTable(tracker, restaurant.id);
 *     // ... test using actual repositories
 *   });
 * });
 * ```
 */

import { nanoid } from "nanoid";
import { db } from "../../../src/db/connection";
// Import schemas for entities without create methods
import { restaurantMembers } from "../../../src/db/schemas/restaurantMembers";
import { restaurants } from "../../../src/db/schemas/restaurants";
import { users } from "../../../src/db/schemas/users";
// Import types
import type { MenuCategory } from "../../../src/modules/menu-categories/domain/menu-category.entity";

// Import actual repositories from infra layer
import { MenuCategoryRepository } from "../../../src/modules/menu-categories/infra/menu-category.repository";
import type { MenuItem } from "../../../src/modules/menu-items/domain/menu-item.entity";
import { MenuItemRepository } from "../../../src/modules/menu-items/infra/menu-item.repository";
import type { Order } from "../../../src/modules/orders/domain/order.entity";
import { OrderRepository } from "../../../src/modules/orders/infra/order.repository";
import type { QRCode } from "../../../src/modules/qr-codes/domain/qr-code.entity";
import { QRCodeRepository } from "../../../src/modules/qr-codes/infra/qr-code.repository";
import type { Reservation } from "../../../src/modules/reservations/domain/reservation.entity";
import { ReservationRepository } from "../../../src/modules/reservations/infra/reservation.repository";
import type { Table } from "../../../src/modules/tables/domain/table.entity";
import { TableRepository } from "../../../src/modules/tables/infra/table.repository";
import { TestDataTracker } from "../../helpers/db-transaction";

// Re-export for convenience
export { db, TestDataTracker };

// ============ Test Context (for backward compatibility) ============

export interface TestContext {
	tracker: TestDataTracker;
	cleanup: () => Promise<void>;
	close: () => Promise<void>;
}

/**
 * Creates a test context with tracker and lifecycle methods.
 * Each test should create its own context for isolation.
 */
export function createTestContext(): TestContext {
	const tracker = new TestDataTracker();

	return {
		tracker,
		cleanup: async () => {
			await tracker.cleanup();
		},
		close: async () => {
			// No-op: connection is managed by the application
		},
	};
}

// ============ ID Generators ============

const generateId = () =>
	Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
const generateClerkUserId = () => `user_${generateId()}`;
const generateClerkOrgId = () => `org_${generateId()}`;
const generateClerkMembershipId = () => `orgmem_${generateId()}`;

// ============ Test Factory ============

export const TestFactory = {
	// ============ User (no create method - uses db.insert) ============

	async createUser(
		tracker: TestDataTracker,
		overrides: Partial<{
			clerkUserId: string;
			firstName: string;
			lastName: string;
			email: string;
			phone: string | null;
			avatarUrl: string | null;
			metadata: Record<string, unknown> | null;
		}> = {},
	) {
		const id = generateId();
		const [user] = await db
			.insert(users)
			.values({
				clerkUserId: overrides.clerkUserId ?? generateClerkUserId(),
				firstName: overrides.firstName ?? "Test",
				lastName: overrides.lastName ?? "User",
				email: overrides.email ?? `test-${id}@example.com`,
				phone: overrides.phone ?? null,
				avatarUrl: overrides.avatarUrl ?? null,
				metadata: overrides.metadata ?? null,
			})
			.returning();

		tracker.track("USERS", user.id);
		return user;
	},

	// ============ Restaurant (no create method - uses db.insert) ============

	async createRestaurant(
		tracker: TestDataTracker,
		ownerId: string,
		overrides: Partial<{
			clerkOrgId: string;
			name: string;
			slug: string;
			email: string;
			phone: string | null;
			avatarUrl: string | null;
			address: Record<string, unknown> | null;
			subscriptionStatus: "active" | "past_due" | "canceled" | "trialing";
			subscriptionPlan: "free" | "basic" | "premium" | "enterprise";
			isActive: boolean;
		}> = {},
	) {
		const id = generateId();
		const [restaurant] = await db
			.insert(restaurants)
			.values({
				ownerId,
				clerkOrgId: overrides.clerkOrgId ?? generateClerkOrgId(),
				name: overrides.name ?? `Test Restaurant ${id}`,
				slug: overrides.slug ?? `test-restaurant-${id}`,
				email: overrides.email ?? `restaurant-${id}@example.com`,
				phone: overrides.phone ?? null,
				avatarUrl: overrides.avatarUrl ?? null,
				address: overrides.address ?? null,
				subscriptionStatus: overrides.subscriptionStatus ?? "active",
				subscriptionPlan: overrides.subscriptionPlan ?? "free",
				isActive: overrides.isActive ?? true,
			})
			.returning();

		tracker.track("RESTAURANTS", restaurant.id);
		return restaurant;
	},

	// ============ Helper: Create Restaurant with Owner ============

	async createRestaurantWithOwner(
		tracker: TestDataTracker,
		userOverrides: Parameters<typeof TestFactory.createUser>[1] = {},
		restaurantOverrides: Parameters<
			typeof TestFactory.createRestaurant
		>[2] = {},
	) {
		const user = await TestFactory.createUser(tracker, userOverrides);
		const restaurant = await TestFactory.createRestaurant(
			tracker,
			user.id,
			restaurantOverrides,
		);
		return { user, restaurant };
	},

	// ============ Restaurant Member ============

	async createRestaurantMember(
		tracker: TestDataTracker,
		restaurantId: string,
		userId: string,
		overrides: Partial<{
			clerkMembershipId: string;
			role: "admin" | "member";
			permissions: Record<string, unknown>;
			isActive: boolean;
		}> = {},
	) {
		const [member] = await db
			.insert(restaurantMembers)
			.values({
				restaurantId,
				userId,
				clerkMembershipId:
					overrides.clerkMembershipId ?? generateClerkMembershipId(),
				role: overrides.role ?? "member",
				permissions: overrides.permissions ?? {
					restaurants: { update: false, delete: false },
					menuCategories: { create: true, update: true, delete: false },
					menuItems: { create: true, update: true, delete: false },
					orders: { create: true, update: true, delete: false },
					tables: { create: true, update: true, delete: false },
					qrCodes: { create: true, update: true, delete: false },
					reservations: { create: true, update: true, delete: false },
					restaurantMembers: { create: false, update: false, delete: false },
					auditLogs: { read: false },
				},
				isActive: overrides.isActive ?? true,
			})
			.returning();

		tracker.track("RESTAURANT_MEMBERS", member.id);
		return member;
	},

	// ============ Table (uses repository) ============

	async createTable(
		tracker: TestDataTracker,
		restaurantId: string,
		overrides: Partial<{
			number: number;
			capacity: number;
			status: Table["status"];
			location: Record<string, unknown> | null;
			isActive: boolean;
		}> = {},
	) {
		const table = await TableRepository.create({
			restaurantId,
			number: overrides.number ?? Math.floor(Math.random() * 1000) + 100,
			capacity: overrides.capacity ?? 4,
			status: overrides.status ?? "available",
			location: overrides.location ?? null,
			isActive: overrides.isActive ?? true,
		});

		tracker.track("TABLES", table.id);
		return table;
	},

	async createTables(
		tracker: TestDataTracker,
		restaurantId: string,
		count: number,
		overrides: Partial<{
			capacity: number;
			status: Table["status"];
			location: Record<string, unknown> | null;
			isActive: boolean;
		}> = {},
	) {
		const tables: Table[] = [];
		for (let i = 0; i < count; i++) {
			const table = await TestFactory.createTable(tracker, restaurantId, {
				number: (overrides as { startNumber?: number }).startNumber ?? i + 1,
				...overrides,
			});
			tables.push(table);
		}
		return tables;
	},

	// ============ Reservation (uses repository) ============

	async createReservation(
		tracker: TestDataTracker,
		restaurantId: string,
		overrides: Partial<{
			tableId: string | null;
			customerId: string | null;
			customerInfo: { name: string; email: string; phone: string } | null;
			partySize: number;
			datetime: Date;
			status: Reservation["status"];
			specialRequests: string | null;
			confirmationCode: string;
			confirmedAt: Date | null;
			seatedAt: Date | null;
			completedAt: Date | null;
			cancelledAt: Date | null;
			cancellationReason: string | null;
			reminderSent: boolean;
		}> = {},
	) {
		const id = generateId();
		const futureDate = new Date();
		futureDate.setFullYear(futureDate.getFullYear() + 1);

		const reservation = await ReservationRepository.create({
			restaurantId,
			tableId: overrides.tableId ?? null,
			customerId: overrides.customerId ?? null,
			customerInfo: overrides.customerInfo ?? {
				name: "Test Customer",
				email: `customer-${id}@example.com`,
				phone: "+5511999999999",
			},
			partySize: overrides.partySize ?? 2,
			datetime: overrides.datetime ?? futureDate,
			status: overrides.status ?? "pending",
			specialRequests: overrides.specialRequests ?? null,
			confirmationCode:
				overrides.confirmationCode ?? id.toUpperCase().slice(0, 8),
			confirmedAt: overrides.confirmedAt ?? null,
			seatedAt: overrides.seatedAt ?? null,
			completedAt: overrides.completedAt ?? null,
			cancelledAt: overrides.cancelledAt ?? null,
			cancellationReason: overrides.cancellationReason ?? null,
			reminderSent: overrides.reminderSent ?? false,
		});

		tracker.track("RESERVATIONS", reservation.id);
		return reservation;
	},

	// ============ Menu Category (uses repository) ============

	async createMenuCategory(
		tracker: TestDataTracker,
		restaurantId: string,
		overrides: Partial<{
			name: string;
			description: string | null;
			imageUrl: string | null;
			displayOrder: number;
			isActive: boolean;
		}> = {},
	) {
		const id = generateId();
		const category = await MenuCategoryRepository.create({
			restaurantId,
			name: overrides.name ?? `Category ${id}`,
			description: overrides.description ?? null,
			imageUrl: overrides.imageUrl ?? null,
			displayOrder: overrides.displayOrder ?? 0,
			isActive: overrides.isActive ?? true,
		});

		tracker.track("MENU_CATEGORIES", category.id);
		return category;
	},

	async createMenuCategories(
		tracker: TestDataTracker,
		restaurantId: string,
		count: number,
	) {
		const categories: MenuCategory[] = [];
		for (let i = 0; i < count; i++) {
			const category = await TestFactory.createMenuCategory(
				tracker,
				restaurantId,
				{
					name: `Category ${i + 1}`,
					displayOrder: i,
				},
			);
			categories.push(category);
		}
		return categories;
	},

	// ============ Menu Item (uses repository) ============

	async createMenuItem(
		tracker: TestDataTracker,
		restaurantId: string,
		categoryId: string | null,
		overrides: Partial<{
			name: string;
			description: string | null;
			priceInCents: number;
			imageUrl: string | null;
			imageThumbnailUrl: string | null;
			options: Record<string, unknown> | null;
			allergens: string[] | null;
			tags: string[] | null;
			isAvailable: boolean;
			isFeatured: boolean;
			displayOrder: number;
			isActive: boolean;
		}> = {},
	) {
		const id = generateId();
		const item = await MenuItemRepository.create({
			restaurantId,
			categoryId,
			name: overrides.name ?? `Item ${id}`,
			description: overrides.description ?? null,
			priceInCents: overrides.priceInCents ?? 1000,
			imageUrl: overrides.imageUrl ?? null,
			imageThumbnailUrl: overrides.imageThumbnailUrl ?? null,
			options: overrides.options ?? null,
			allergens: overrides.allergens ?? null,
			tags: overrides.tags ?? null,
			isAvailable: overrides.isAvailable ?? true,
			isFeatured: overrides.isFeatured ?? false,
			displayOrder: overrides.displayOrder ?? 0,
			isActive: overrides.isActive ?? true,
		});

		tracker.track("MENU_ITEMS", item.id);
		return item;
	},

	// ============ QR Code (uses repository) ============

	async createQRCode(
		tracker: TestDataTracker,
		restaurantId: string,
		overrides: Partial<{
			tableId: string | null;
			type: QRCode["type"];
			code: string;
			url: string;
			imageUrl: string | null;
			metadata: Record<string, unknown> | null;
			scanCount: number;
			lastScannedAt: Date | null;
			isActive: boolean;
			expiresAt: Date | null;
		}> = {},
	) {
		// Generate human-readable unique code (8 characters, uppercase)
		const code = overrides.code ?? nanoid(8).toUpperCase();
		const type = overrides.type ?? "table";

		const qrCode = await QRCodeRepository.create({
			restaurantId,
			tableId: overrides.tableId ?? null,
			type,
			code,
			url: overrides.url ?? `https://example.com/qr/${code}`,
			imageUrl: overrides.imageUrl ?? null,
			metadata: overrides.metadata ?? null,
			scanCount: overrides.scanCount ?? 0,
			lastScannedAt: overrides.lastScannedAt ?? null,
			isActive: overrides.isActive ?? true,
			expiresAt: overrides.expiresAt ?? null,
		});

		tracker.track("QR_CODES", qrCode.id);
		return qrCode;
	},

	// ============ Order (uses repository) ============

	async createOrder(
		tracker: TestDataTracker,
		restaurantId: string,
		overrides: Partial<{
			orderNumber: string;
			qrCodeId: string | null;
			tableId: string | null;
			customerId: string | null;
			type: Order["type"];
			status: Order["status"];
			totalInCents: number;
			notes: string | null;
			specialRequests: string | null;
			confirmedAt: Date | null;
			preparingAt: Date | null;
			readyAt: Date | null;
			completedAt: Date | null;
			cancelledAt: Date | null;
			cancellationReason: string | null;
		}> = {},
	) {
		const id = generateId();
		const order = await OrderRepository.create({
			restaurantId,
			orderNumber:
				overrides.orderNumber ?? `ORD-${id.slice(0, 8).toUpperCase()}`,
			qrCodeId: overrides.qrCodeId ?? null,
			tableId: overrides.tableId ?? null,
			customerId: overrides.customerId ?? null,
			type: overrides.type ?? "dine_in",
			status: overrides.status ?? "pending",
			totalInCents: overrides.totalInCents ?? 0,
			notes: overrides.notes ?? null,
			specialRequests: overrides.specialRequests ?? null,
			confirmedAt: overrides.confirmedAt ?? null,
			preparingAt: overrides.preparingAt ?? null,
			readyAt: overrides.readyAt ?? null,
			completedAt: overrides.completedAt ?? null,
			cancelledAt: overrides.cancelledAt ?? null,
		});

		tracker.track("ORDERS", order.id);
		return order;
	},

	// ============ Complete Restaurant Setup ============

	async createCompleteRestaurant(
		tracker: TestDataTracker,
		options: {
			tableCount?: number;
			categoryCount?: number;
			itemsPerCategory?: number;
		} = {},
	) {
		const { tableCount = 5, categoryCount = 3, itemsPerCategory = 5 } = options;

		const { user, restaurant } =
			await TestFactory.createRestaurantWithOwner(tracker);
		const tables = await TestFactory.createTables(
			tracker,
			restaurant.id,
			tableCount,
		);
		const categories = await TestFactory.createMenuCategories(
			tracker,
			restaurant.id,
			categoryCount,
		);

		const menuItems: MenuItem[] = [];
		for (const category of categories) {
			for (let i = 0; i < itemsPerCategory; i++) {
				const item = await TestFactory.createMenuItem(
					tracker,
					restaurant.id,
					category.id,
					{
						name: `${category.name} Item ${i + 1}`,
						displayOrder: i,
					},
				);
				menuItems.push(item);
			}
		}

		return { user, restaurant, tables, categories, menuItems };
	},
};
