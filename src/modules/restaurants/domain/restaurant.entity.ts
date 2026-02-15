import { type Static, t } from "elysia";

/**
 * Restaurant Entity following Domain-Driven Design
 * Represents a restaurant in the system
 *
 * Fields managed by Clerk (via Organization API):
 * - name: Organization name
 * - slug: Unique organization slug
 * - avatarUrl: Image URL (imageUrl in Clerk)
 * - clerkOrgId: Organization ID in Clerk
 * - ownerId: Creator ID (createdBy in Clerk)
 *
 * Fields managed by Application:
 * - email: Restaurant contact email
 * - phone: Contact phone
 * - address: Complete address (JSONB)
 * - subscriptionStatus: Subscription status
 * - subscriptionPlan: Contracted plan
 * - subscriptionEndsAt: Subscription end date
 * - trialEndsAt: Trial end date
 * - settings: Custom settings (JSONB)
 * - metadata: Additional metadata (JSONB)
 * - isActive: Activation flag
 */
export const RestaurantEntity = t.Object({
	id: t.String({
		format: "uuid",
		description: "Unique restaurant ID in the system",
	}),
	clerkOrgId: t.String({
		description: "Organization ID in Clerk",
	}),
	ownerId: t.String({
		format: "uuid",
		description: "User ID of the restaurant owner",
	}),

	// Fields synchronized with Clerk (via Organization API)
	name: t.String({
		description: "Restaurant name",
	}),
	slug: t.Nullable(
		t.String({
			description: "Unique slug for friendly URLs",
		}),
	),
	avatarUrl: t.Nullable(
		t.String({
			format: "uri",
			description: "Restaurant logo URL",
		}),
	),

	// Application-specific fields
	email: t.Nullable(
		t.String({
			format: "email",
			description: "Restaurant contact email",
		}),
	),
	phone: t.Nullable(
		t.String({
			pattern: "^\\+55\\d{10,11}$",
			description: "Contact phone number in Brazilian format (+55XXXXXXXXXXX)",
		}),
	),
	address: t.Nullable(
		t.Record(t.String(), t.Unknown(), {
			description: "Complete restaurant address (JSONB)",
		}),
	),
	subscriptionStatus: t.Nullable(
		t.String({
			description: "Subscription status (active, cancelled, past_due, etc.)",
		}),
	),
	subscriptionPlan: t.Nullable(
		t.String({
			description: "Subscribed plan (free, basic, premium)",
		}),
	),
	subscriptionEndsAt: t.Nullable(
		t.String({
			format: "date-time",
			description: "Subscription end date",
		}),
	),
	trialEndsAt: t.Nullable(
		t.String({
			format: "date-time",
			description: "Trial period end date",
		}),
	),
	settings: t.Nullable(
		t.Record(t.String(), t.Unknown(), {
			description: "Custom restaurant settings (JSONB)",
		}),
	),
	metadata: t.Nullable(
		t.Record(t.String(), t.Unknown(), {
			description: "Additional metadata (JSONB)",
		}),
	),
	isActive: t.Boolean({
		default: true,
		description: "Flag indicating if restaurant is active",
	}),

	createdAt: t.Date({
		description: "Record creation timestamp",
	}),
	updatedAt: t.Nullable(
		t.Date({
			description: "Last update timestamp",
		}),
	),
});

export type Restaurant = Static<typeof RestaurantEntity>;
