import { relations } from "drizzle-orm/relations";
import { restaurants, usageTracking, tables, qrCodes, menuCategories, menuItems, users, restaurantMembers, reservations, orderItems, orders, auditLog } from "./schema";

export const usageTrackingRelations = relations(usageTracking, ({one}) => ({
	restaurant: one(restaurants, {
		fields: [usageTracking.restaurantId],
		references: [restaurants.id]
	}),
}));

export const restaurantsRelations = relations(restaurants, ({one, many}) => ({
	usageTrackings: many(usageTracking),
	tables: many(tables),
	qrCodes: many(qrCodes),
	menuItems: many(menuItems),
	user: one(users, {
		fields: [restaurants.ownerId],
		references: [users.id]
	}),
	restaurantMembers: many(restaurantMembers),
	reservations: many(reservations),
	orderItems: many(orderItems),
	auditLogs: many(auditLog),
	menuCategories: many(menuCategories),
	orders: many(orders),
}));

export const tablesRelations = relations(tables, ({one, many}) => ({
	restaurant: one(restaurants, {
		fields: [tables.restaurantId],
		references: [restaurants.id]
	}),
	qrCodes: many(qrCodes),
	reservations: many(reservations),
	orders: many(orders),
}));

export const qrCodesRelations = relations(qrCodes, ({one}) => ({
	restaurant: one(restaurants, {
		fields: [qrCodes.restaurantId],
		references: [restaurants.id]
	}),
	table: one(tables, {
		fields: [qrCodes.tableId],
		references: [tables.id]
	}),
}));

export const menuItemsRelations = relations(menuItems, ({one, many}) => ({
	menuCategory: one(menuCategories, {
		fields: [menuItems.categoryId],
		references: [menuCategories.id]
	}),
	restaurant: one(restaurants, {
		fields: [menuItems.restaurantId],
		references: [restaurants.id]
	}),
	orderItems: many(orderItems),
}));

export const menuCategoriesRelations = relations(menuCategories, ({one, many}) => ({
	menuItems: many(menuItems),
	restaurant: one(restaurants, {
		fields: [menuCategories.restaurantId],
		references: [restaurants.id]
	}),
}));

export const usersRelations = relations(users, ({many}) => ({
	restaurants: many(restaurants),
	restaurantMembers: many(restaurantMembers),
	reservations: many(reservations),
	auditLogs: many(auditLog),
	orders: many(orders),
}));

export const restaurantMembersRelations = relations(restaurantMembers, ({one}) => ({
	restaurant: one(restaurants, {
		fields: [restaurantMembers.restaurantId],
		references: [restaurants.id]
	}),
	user: one(users, {
		fields: [restaurantMembers.userId],
		references: [users.id]
	}),
}));

export const reservationsRelations = relations(reservations, ({one}) => ({
	user: one(users, {
		fields: [reservations.customerId],
		references: [users.id]
	}),
	restaurant: one(restaurants, {
		fields: [reservations.restaurantId],
		references: [restaurants.id]
	}),
	table: one(tables, {
		fields: [reservations.tableId],
		references: [tables.id]
	}),
}));

export const orderItemsRelations = relations(orderItems, ({one}) => ({
	menuItem: one(menuItems, {
		fields: [orderItems.menuItemId],
		references: [menuItems.id]
	}),
	order: one(orders, {
		fields: [orderItems.orderId],
		references: [orders.id]
	}),
	restaurant: one(restaurants, {
		fields: [orderItems.restaurantId],
		references: [restaurants.id]
	}),
}));

export const ordersRelations = relations(orders, ({one, many}) => ({
	orderItems: many(orderItems),
	user: one(users, {
		fields: [orders.customerId],
		references: [users.id]
	}),
	restaurant: one(restaurants, {
		fields: [orders.restaurantId],
		references: [restaurants.id]
	}),
	table: one(tables, {
		fields: [orders.tableId],
		references: [tables.id]
	}),
}));

export const auditLogRelations = relations(auditLog, ({one}) => ({
	restaurant: one(restaurants, {
		fields: [auditLog.restaurantId],
		references: [restaurants.id]
	}),
	user: one(users, {
		fields: [auditLog.userId],
		references: [users.id]
	}),
}));