import { type Static, t } from "elysia";

export const UserSchema = t.Object({
	id: t.String(),
	clerkUserId: t.String(),

	// Campos sincronizados com Clerk
	firstName: t.String(),
	lastName: t.String(),
	email: t.Nullable(t.String()),
	avatarUrl: t.Nullable(t.String()),

	// Campos exclusivos do app
	phone: t.Nullable(t.String({ pattern: "^\\+55\\d{10,11}$" })),
	metadata: t.Nullable(t.Record(t.String(), t.Any())),

	createdAt: t.Date(),
	updatedAt: t.Nullable(t.Date()),
});

export type User = Static<typeof UserSchema>;
