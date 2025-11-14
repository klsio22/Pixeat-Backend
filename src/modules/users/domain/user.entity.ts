import { Static, t } from "elysia";

export const UserSchema = t.Object({
  id: t.String({ format: 'uuid' }),
  clerkUserId: t.String(),
  firstName: t.String(),
  lastName: t.String(),
  email: t.Optional(t.String({ format: 'email' })),
  phone: t.Optional(t.String()),
  avatarUrl: t.Optional(t.String()),
  metadata: t.Optional(t.Any()),
  createdAt: t.Date(),
  updatedAt: t.Date(),
});

export type User = Static<typeof UserSchema>;