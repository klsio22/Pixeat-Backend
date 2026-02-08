/**
 * Integration Test Seeders
 *
 * Provides reusable functions for seeding test data into the database
 * within transaction-isolated integration tests.
 *
 * All seeders accept a Drizzle database instance (from transaction manager)
 * and return the created entity.
 */

import { faker } from "@faker-js/faker/locale/pt_BR";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { users } from "../../../src/db/schemas/users";
import { restaurants } from "../../../src/db/schemas/restaurants";
import { tables } from "../../../src/db/schemas/tables";
import { reservations } from "../../../src/db/schemas/reservations";
import { menuCategories } from "../../../src/db/schemas/menuCategories";
import { menuItems } from "../../../src/db/schemas/menuItems";
import { orders } from "../../../src/db/schemas/orders";
import { orderItems } from "../../../src/db/schemas/orderItems";
import { qrCodes } from "../../../src/db/schemas/qrCodes";
import { restaurantMembers } from "../../../src/db/schemas/restaurantMembers";

// ============ Type Definitions ============

export type SeedUser = typeof users.$inferSelect;
export type SeedRestaurant = typeof restaurants.$inferSelect;
export type SeedTable = typeof tables.$inferSelect;
export type SeedReservation = typeof reservations.$inferSelect;
export type SeedMenuCategory = typeof menuCategories.$inferSelect;
export type SeedMenuItem = typeof menuItems.$inferSelect;
export type SeedOrder = typeof orders.$inferSelect;
export type SeedOrderItem = typeof orderItems.$inferSelect;
export type SeedQRCode = typeof qrCodes.$inferSelect;
export type SeedRestaurantMember = typeof restaurantMembers.$inferSelect;

// ============ Helper Functions ============

const generateUUID = () => faker.string.uuid();
const generateClerkUserId = () => `user_${faker.string.alphanumeric(24)}`;
const generateClerkOrgId = () => `org_${faker.string.alphanumeric(24)}`;
const generateClerkMembershipId = () => `orgmem_${faker.string.alphanumeric(24)}`;

// ============ User Seeder ============

export interface SeedUserOptions {
	clerkUserId?: string;
	firstName?: string;
	lastName?: string;
	email?: string;
	phone?: string;
	avatarUrl?: string | null;
	metadata?: Record<string, unknown> | null;
}

export async function seedUser(
	db: PostgresJsDatabase,
	options: SeedUserOptions = {}
): Promise<SeedUser> {
	const [user] = await db
		.insert(users)
		.values({
			clerkUserId: options.clerkUserId ?? generateClerkUserId(),
			firstName: options.firstName ?? faker.person.firstName(),
			lastName: options.lastName ?? faker.person.lastName(),
			email: options.email ?? faker.internet.email(),
			phone: options.phone ?? `+55${faker.string.numeric(11)}`,
			avatarUrl: options.avatarUrl ?? faker.image.avatar(),
			metadata: options.metadata ?? {},
		})
		.returning();

	return user;
}

// ============ Restaurant Seeder ============

export interface SeedRestaurantOptions {
	clerkOrgId?: string;
	ownerId: string; // Required - must reference existing user
	name?: string;
	slug?: string;
	email?: string;
	phone?: string;
	avatarUrl?: string | null;
	address?: Record<string, unknown> | null;
	subscriptionStatus?: string;
	subscriptionPlan?: string;
	subscriptionEndsAt?: string | null;
	trialEndsAt?: string | null;
	settings?: Record<string, unknown> | null;
	metadata?: Record<string, unknown> | null;
	isActive?: boolean;
}

export async function seedRestaurant(
	db: PostgresJsDatabase,
	options: SeedRestaurantOptions
): Promise<SeedRestaurant> {
	const name = options.name ?? faker.company.name();

	const [restaurant] = await db
		.insert(restaurants)
		.values({
			clerkOrgId: options.clerkOrgId ?? generateClerkOrgId(),
			ownerId: options.ownerId,
			name,
			slug: options.slug ?? faker.helpers.slugify(name).toLowerCase(),
			email: options.email ?? faker.internet.email(),
			phone: options.phone ?? `+55${faker.string.numeric(11)}`,
			avatarUrl: options.avatarUrl ?? faker.image.url(),
			address: options.address ?? {
				street: faker.location.streetAddress(),
				city: faker.location.city(),
				state: faker.location.state({ abbreviated: true }),
				zipCode: faker.location.zipCode(),
				country: "BR",
			},
			subscriptionStatus: options.subscriptionStatus ?? "active",
			subscriptionPlan: options.subscriptionPlan ?? "free",
			subscriptionEndsAt: options.subscriptionEndsAt ?? null,
			trialEndsAt: options.trialEndsAt ?? null,
			settings: options.settings ?? {},
			metadata: options.metadata ?? {},
			isActive: options.isActive ?? true,
		})
		.returning();

	return restaurant;
}

// ============ Table Seeder ============

export interface SeedTableOptions {
	restaurantId: string; // Required - must reference existing restaurant
	number?: number;
	capacity?: number;
	status?: string;
	location?: Record<string, unknown> | null;
	isActive?: boolean;
}

export async function seedTable(
	db: PostgresJsDatabase,
	options: SeedTableOptions
): Promise<SeedTable> {
	const [table] = await db
		.insert(tables)
		.values({
			restaurantId: options.restaurantId,
			number: options.number ?? faker.number.int({ min: 1, max: 100 }),
			capacity: options.capacity ?? faker.number.int({ min: 2, max: 12 }),
			status: options.status ?? "available",
			location: options.location ?? null,
			isActive: options.isActive ?? true,
		})
		.returning();

	return table;
}

/**
 * Seed multiple tables for a restaurant
 */
export async function seedTables(
	db: PostgresJsDatabase,
	restaurantId: string,
	count: number,
	options: Omit<SeedTableOptions, "restaurantId" | "number"> = {}
): Promise<SeedTable[]> {
	const tableValues = Array.from({ length: count }, (_, i) => ({
		restaurantId,
		number: i + 1,
		capacity: options.capacity ?? faker.number.int({ min: 2, max: 12 }),
		status: options.status ?? "available",
		location: options.location ?? null,
		isActive: options.isActive ?? true,
	}));

	const createdTables = await db.insert(tables).values(tableValues).returning();

	return createdTables;
}

// ============ Reservation Seeder ============

export interface SeedReservationOptions {
	restaurantId: string; // Required
	tableId?: string | null;
	customerId?: string | null;
	customerInfo?: { name: string; email: string; phone: string };
	partySize?: number;
	datetime?: Date;
	status?: "pending" | "confirmed" | "seated" | "completed" | "cancelled";
	specialRequests?: string | null;
	confirmationCode?: string;
	confirmedAt?: Date | null;
	seatedAt?: Date | null;
	completedAt?: Date | null;
	cancelledAt?: Date | null;
	cancellationReason?: string | null;
	reminderSent?: boolean;
}

export async function seedReservation(
	db: PostgresJsDatabase,
	options: SeedReservationOptions
): Promise<SeedReservation> {
	const futureDate = new Date();
	futureDate.setDate(futureDate.getDate() + 7);
	futureDate.setHours(19, 0, 0, 0);

	const [reservation] = await db
		.insert(reservations)
		.values({
			restaurantId: options.restaurantId,
			tableId: options.tableId ?? null,
			customerId: options.customerId ?? null,
			customerInfo: options.customerInfo ?? {
				name: faker.person.fullName(),
				email: faker.internet.email(),
				phone: `+55${faker.string.numeric(11)}`,
			},
			partySize: options.partySize ?? faker.number.int({ min: 1, max: 8 }),
			datetime: options.datetime ?? futureDate,
			status: options.status ?? "pending",
			specialRequests: options.specialRequests ?? null,
			confirmationCode:
				options.confirmationCode ??
				faker.string.alphanumeric(8).toUpperCase(),
			confirmedAt: options.confirmedAt ?? null,
			seatedAt: options.seatedAt ?? null,
			completedAt: options.completedAt ?? null,
			cancelledAt: options.cancelledAt ?? null,
			cancellationReason: options.cancellationReason ?? null,
			reminderSent: options.reminderSent ?? false,
		})
		.returning();

	return reservation;
}

// ============ Menu Category Seeder ============

export interface SeedMenuCategoryOptions {
	restaurantId: string; // Required
	name?: string;
	description?: string | null;
	imageUrl?: string | null;
	displayOrder?: number;
	isActive?: boolean;
}

export async function seedMenuCategory(
	db: PostgresJsDatabase,
	options: SeedMenuCategoryOptions
): Promise<SeedMenuCategory> {
	const [category] = await db
		.insert(menuCategories)
		.values({
			restaurantId: options.restaurantId,
			name:
				options.name ??
				faker.helpers.arrayElement([
					"Entradas",
					"Pratos Principais",
					"Sobremesas",
					"Bebidas",
					"Saladas",
					"Massas",
				]),
			description: options.description ?? faker.commerce.productDescription(),
			imageUrl: options.imageUrl ?? null,
			displayOrder: options.displayOrder ?? faker.number.int({ min: 0, max: 10 }),
			isActive: options.isActive ?? true,
		})
		.returning();

	return category;
}

/**
 * Seed multiple menu categories for a restaurant
 */
export async function seedMenuCategories(
	db: PostgresJsDatabase,
	restaurantId: string,
	categoryNames: string[]
): Promise<SeedMenuCategory[]> {
	const categoryValues = categoryNames.map((name, index) => ({
		restaurantId,
		name,
		description: faker.commerce.productDescription(),
		displayOrder: index,
		isActive: true,
	}));

	const created = await db
		.insert(menuCategories)
		.values(categoryValues)
		.returning();

	return created;
}

// ============ Menu Item Seeder ============

export interface SeedMenuItemOptions {
	restaurantId: string; // Required
	categoryId?: string | null;
	name?: string;
	description?: string | null;
	priceInCents?: number;
	imageUrl?: string | null;
	imageThumbnailUrl?: string | null;
	options?: Record<string, unknown> | null;
	allergens?: string[] | null;
	tags?: string[] | null;
	isAvailable?: boolean;
	isFeatured?: boolean;
	displayOrder?: number;
	isActive?: boolean;
}

export async function seedMenuItem(
	db: PostgresJsDatabase,
	options: SeedMenuItemOptions
): Promise<SeedMenuItem> {
	const [item] = await db
		.insert(menuItems)
		.values({
			restaurantId: options.restaurantId,
			categoryId: options.categoryId ?? null,
			name: options.name ?? faker.commerce.productName(),
			description: options.description ?? faker.commerce.productDescription(),
			priceInCents:
				options.priceInCents ?? faker.number.int({ min: 500, max: 10000 }),
			imageUrl: options.imageUrl ?? null,
			imageThumbnailUrl: options.imageThumbnailUrl ?? null,
			options: options.options ?? null,
			allergens: options.allergens ?? null,
			tags: options.tags ?? null,
			isAvailable: options.isAvailable ?? true,
			isFeatured: options.isFeatured ?? false,
			displayOrder:
				options.displayOrder ?? faker.number.int({ min: 0, max: 100 }),
			isActive: options.isActive ?? true,
		})
		.returning();

	return item;
}

/**
 * Seed multiple menu items for a category
 */
export async function seedMenuItems(
	db: PostgresJsDatabase,
	restaurantId: string,
	categoryId: string | null,
	count: number
): Promise<SeedMenuItem[]> {
	const itemValues = Array.from({ length: count }, (_, i) => ({
		restaurantId,
		categoryId,
		name: faker.commerce.productName(),
		description: faker.commerce.productDescription(),
		priceInCents: faker.number.int({ min: 500, max: 10000 }),
		displayOrder: i,
		isAvailable: true,
		isFeatured: i === 0, // First item is featured
		isActive: true,
	}));

	const created = await db.insert(menuItems).values(itemValues).returning();

	return created;
}

// ============ QR Code Seeder ============

export interface SeedQRCodeOptions {
	restaurantId: string; // Required
	tableId?: string | null;
	code?: string;
	type?: string;
	url?: string;
	imageUrl?: string | null;
	metadata?: Record<string, unknown> | null;
	scanCount?: number;
	lastScannedAt?: string | null;
	isActive?: boolean;
	expiresAt?: string | null;
}

export async function seedQRCode(
	db: PostgresJsDatabase,
	options: SeedQRCodeOptions
): Promise<SeedQRCode> {
	const code = options.code ?? generateUUID();

	const [qrCode] = await db
		.insert(qrCodes)
		.values({
			restaurantId: options.restaurantId,
			tableId: options.tableId ?? null,
			code,
			type: options.type ?? "table",
			url: options.url ?? `https://app.pixeat.com/menu/test?qr=${code}`,
			imageUrl: options.imageUrl ?? null,
			metadata: options.metadata ?? null,
			scanCount: options.scanCount ?? 0,
			lastScannedAt: options.lastScannedAt ?? null,
			isActive: options.isActive ?? true,
			expiresAt: options.expiresAt ?? null,
		})
		.returning();

	return qrCode;
}

// ============ Order Seeder ============

export interface SeedOrderOptions {
	restaurantId: string; // Required
	orderNumber?: string;
	qrCodeId?: string | null;
	tableId?: string | null;
	customerId?: string | null;
	type?: string;
	status?: string;
	totalInCents?: number;
	notes?: string | null;
	specialRequests?: string | null;
	confirmedAt?: string | null;
	preparingAt?: string | null;
	readyAt?: string | null;
	completedAt?: string | null;
	cancelledAt?: string | null;
	cancellationReason?: string | null;
}

export async function seedOrder(
	db: PostgresJsDatabase,
	options: SeedOrderOptions
): Promise<SeedOrder> {
	const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
	const seq = faker.number.int({ min: 1, max: 9999 }).toString().padStart(4, "0");

	const [order] = await db
		.insert(orders)
		.values({
			restaurantId: options.restaurantId,
			orderNumber: options.orderNumber ?? `#ORD-${date}-${seq}`,
			qrCodeId: options.qrCodeId ?? null,
			tableId: options.tableId ?? null,
			customerId: options.customerId ?? null,
			type: options.type ?? "dine_in",
			status: options.status ?? "pending",
			totalInCents:
				options.totalInCents ?? faker.number.int({ min: 1000, max: 50000 }),
			notes: options.notes ?? null,
			specialRequests: options.specialRequests ?? null,
			confirmedAt: options.confirmedAt ?? null,
			preparingAt: options.preparingAt ?? null,
			readyAt: options.readyAt ?? null,
			completedAt: options.completedAt ?? null,
			cancelledAt: options.cancelledAt ?? null,
			cancellationReason: options.cancellationReason ?? null,
		})
		.returning();

	return order;
}

// ============ Order Item Seeder ============

export interface SeedOrderItemOptions {
	orderId: string; // Required
	menuItemId: string; // Required
	restaurantId: string; // Required
	name?: string;
	priceInCents?: number;
	quantity?: number;
	selectedOptions?: Record<string, unknown> | null;
	notes?: string | null;
	status?: string;
}

export async function seedOrderItem(
	db: PostgresJsDatabase,
	options: SeedOrderItemOptions
): Promise<SeedOrderItem> {
	const [orderItem] = await db
		.insert(orderItems)
		.values({
			orderId: options.orderId,
			menuItemId: options.menuItemId,
			restaurantId: options.restaurantId,
			name: options.name ?? faker.commerce.productName(),
			priceInCents:
				options.priceInCents ?? faker.number.int({ min: 500, max: 5000 }),
			quantity: options.quantity ?? faker.number.int({ min: 1, max: 5 }),
			selectedOptions: options.selectedOptions ?? null,
			notes: options.notes ?? null,
			status: options.status ?? "pending",
		})
		.returning();

	return orderItem;
}

// ============ Restaurant Member Seeder ============

export interface SeedRestaurantMemberOptions {
	restaurantId: string; // Required
	userId: string; // Required
	clerkMembershipId?: string;
	role?: string;
	permissions?: Record<string, unknown> | null;
	isActive?: boolean;
}

export async function seedRestaurantMember(
	db: PostgresJsDatabase,
	options: SeedRestaurantMemberOptions
): Promise<SeedRestaurantMember> {
	const [member] = await db
		.insert(restaurantMembers)
		.values({
			restaurantId: options.restaurantId,
			userId: options.userId,
			clerkMembershipId:
				options.clerkMembershipId ?? generateClerkMembershipId(),
			role: options.role ?? "member",
			permissions: options.permissions ?? {
				restaurants: { update: false, delete: false },
				menuCategories: { create: true, update: true, delete: false },
				menuItems: { create: true, update: true, delete: false },
				orders: { create: true, update: true, delete: false },
				tables: { create: true, update: true, delete: false },
				qrCodes: { create: true, update: true, delete: false },
				reservations: { create: true, update: true, delete: false },
				restaurantMembers: { create: false, update: false, delete: false },
				auditLogs: { read: true },
			},
			isActive: options.isActive ?? true,
		})
		.returning();

	return member;
}

// ============ Complete Restaurant Setup ============

export interface CompleteRestaurantSetup {
	user: SeedUser;
	restaurant: SeedRestaurant;
	tables: SeedTable[];
	categories: SeedMenuCategory[];
	menuItems: SeedMenuItem[];
	qrCodes: SeedQRCode[];
}

/**
 * Seed a complete restaurant setup with all related entities
 * Useful for complex integration tests that need full data relationships
 */
export async function seedCompleteRestaurant(
	db: PostgresJsDatabase,
	options: {
		tableCount?: number;
		categoryNames?: string[];
		menuItemsPerCategory?: number;
	} = {}
): Promise<CompleteRestaurantSetup> {
	const {
		tableCount = 5,
		categoryNames = ["Entradas", "Pratos Principais", "Sobremesas", "Bebidas"],
		menuItemsPerCategory = 3,
	} = options;

	// 1. Create user
	const user = await seedUser(db);

	// 2. Create restaurant
	const restaurant = await seedRestaurant(db, { ownerId: user.id });

	// 3. Create tables
	const createdTables = await seedTables(db, restaurant.id, tableCount);

	// 4. Create QR codes for tables
	const qrCodeValues = createdTables.map((table) => ({
		restaurantId: restaurant.id,
		tableId: table.id,
		code: generateUUID(),
		type: "table",
		url: `https://app.pixeat.com/menu/${restaurant.slug}?table=${table.number}`,
		isActive: true,
	}));

	const createdQRCodes = await db.insert(qrCodes).values(qrCodeValues).returning();

	// 5. Create categories
	const createdCategories = await seedMenuCategories(
		db,
		restaurant.id,
		categoryNames
	);

	// 6. Create menu items for each category
	const allMenuItems: SeedMenuItem[] = [];
	for (const category of createdCategories) {
		const items = await seedMenuItems(
			db,
			restaurant.id,
			category.id,
			menuItemsPerCategory
		);
		allMenuItems.push(...items);
	}

	return {
		user,
		restaurant,
		tables: createdTables,
		categories: createdCategories,
		menuItems: allMenuItems,
		qrCodes: createdQRCodes,
	};
}

// ============ Exports ============

export {
	generateUUID,
	generateClerkUserId,
	generateClerkOrgId,
	generateClerkMembershipId,
};
