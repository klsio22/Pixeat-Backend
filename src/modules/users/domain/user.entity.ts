import { type Static, t } from "elysia";

export const UserSchema = t.Object({
	id: t.String(),
	clerkUserId: t.String(),

	// Campos sincronizados com Clerk
	firstName: t.String(),
	lastName: t.String(),
	email: t.Optional(t.String()),
	avatarUrl: t.Optional(t.String()),

	// Campos exclusivos do app
	phone: t.Optional(t.Nullable(t.String())),
	metadata: t.Optional(t.Record(t.String(), t.Any())),

	createdAt: t.Date(),
	updatedAt: t.Optional(t.Date()),
});

export type User = Static<typeof UserSchema>;
