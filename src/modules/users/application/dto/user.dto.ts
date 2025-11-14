import { t, Static } from "elysia";

// Create User DTO
export const CreateUserDTO = t.Object({
  clerkUserId: t.String(),
  firstName: t.String({ minLength: 2, maxLength: 50 }),
  lastName: t.String({ minLength: 2, maxLength: 50 }),
  email: t.Optional(t.String({ format: 'email' })),
  phone: t.Optional(t.String()),
});

export type CreateUserInput = Static<typeof CreateUserDTO>;

// Update User DTO
export const UpdateUserDTO = t.Object({
  firstName: t.Optional(t.String({ minLength: 2, maxLength: 50 })),
  lastName: t.Optional(t.String({ minLength: 2, maxLength: 50 })),
  phone: t.Optional(t.String()),
  avatarUrl: t.Optional(t.String({ format: 'uri' })),
  metadata: t.Optional(t.Record(t.String(), t.Any())),
});

export type UpdateUserInput = Static<typeof UpdateUserDTO>;

// Response DTO
export const UserResponseDTO = t.Object({
  id: t.String(),
  clerkUserId: t.String(),
  firstName: t.String(),
  lastName: t.String(),
  fullName: t.String(),
  email: t.Optional(t.String()),
  phone: t.Optional(t.String()),
  avatarUrl: t.Optional(t.String()),
  createdAt: t.Date(),
  updatedAt: t.Date(),
});

export type UserResponse = Static<typeof UserResponseDTO>;