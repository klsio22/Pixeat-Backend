import { type Static, t } from "elysia";

// Update User Profile (endpoint público)
export const UpdateUserProfileDTO = t.Object({
	// Campos do Clerk (sync via Clerk API)
	clerkFields: t.Optional(
		t.Object({
			firstName: t.Optional(t.String({ minLength: 2, maxLength: 50 })),
			lastName: t.Optional(t.String({ minLength: 2, maxLength: 50 })),
			email: t.Optional(t.String({ format: "email" })),
			avatarUrl: t.Optional(t.String({ format: "uri" })),
		}),
	),

	// Campos do app (update direto no DB)
	appFields: t.Optional(
		t.Object({
			phone: t.Optional(t.String({ pattern: "^\\+55\\d{10,11}$" })),
			metadata: t.Optional(t.Record(t.String(), t.Any())),
		}),
	),
});

export type UpdateUserProfileInput = Static<typeof UpdateUserProfileDTO>;
