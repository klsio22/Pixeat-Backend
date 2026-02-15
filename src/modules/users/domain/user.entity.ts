import { type Static, t } from "elysia";

/**
 * User Entity
 *
 * Represents a user in the system.
 *
 * Clerk-managed fields (via User API):
 * - firstName, lastName: User's full name
 * - email: User's primary email
 * - avatarUrl: Profile picture URL
 * - clerkUserId: Unique user ID in Clerk
 *
 * Application-managed fields:
 * - phone: Contact phone (Brazilian format)
 * - metadata: Custom metadata
 */
export const UserSchema = t.Object({
	id: t.String({
		format: "uuid",
		description: "Unique user ID in the system",
	}),
	clerkUserId: t.String({
		description: "User ID in Clerk (authentication)",
	}),

	// Fields synchronized with Clerk
	firstName: t.String({
		description: "User's first name",
	}),
	lastName: t.String({
		description: "User's last name",
	}),
	email: t.Nullable(
		t.String({
			format: "email",
			description: "User's primary email address",
		}),
	),
	avatarUrl: t.Nullable(
		t.String({
			format: "uri",
			description: "User's profile picture URL",
		}),
	),

	// Application-specific fields
	phone: t.Nullable(
		t.String({
			pattern: "^\\+55\\d{10,11}$",
			description: "Contact phone number in Brazilian format (+55XXXXXXXXXXX)",
		}),
	),
	metadata: t.Nullable(
		t.Record(t.String(), t.Any(), {
			description: "Additional user metadata",
		}),
	),

	createdAt: t.Date({
		description: "Record creation timestamp",
	}),
	updatedAt: t.Nullable(
		t.Date({
			description: "Last update timestamp",
		}),
	),
});

export type User = Static<typeof UserSchema>;
