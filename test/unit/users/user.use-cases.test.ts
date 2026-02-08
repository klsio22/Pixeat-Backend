/**
 * Unit Tests: User Use Cases
 *
 * Tests REAL use cases with mocked dependencies using Bun's mock.module().
 */

import { beforeEach, describe, expect, test } from "bun:test";
import { f, setupUseCaseTest } from "../../helpers/test-utils";

// Setup mocks BEFORE importing use cases
const t = setupUseCaseTest();

describe("User Use Cases", () => {
  beforeEach(() => {
    t.reset();
  });

  describe("getActiveUserUseCase", () => {
    test("returns user by clerk id", async () => {
      const user = f.user();

      t.mock.user.findByClerkUserId.mockResolvedValue(user);

      const { getActiveUserUseCase } = await import(
        "../../../src/modules/users/application/get-active-user.use-case"
      );

      const result = await getActiveUserUseCase(t.auth.admin());

      expect(result.id).toBe(user.id);
      expect(result.email).toBe(user.email);
    });

    test("throws when user not found", async () => {
      t.mock.user.findByClerkUserId.mockResolvedValue(null);

      const { getActiveUserUseCase } = await import(
        "../../../src/modules/users/application/get-active-user.use-case"
      );

      expect(getActiveUserUseCase(t.auth.admin())).rejects.toThrow(
        /user/i
      );
    });
  });

  describe("getUserByEmailUseCase", () => {
    test("returns user by email", async () => {
      const user = f.user({ email: "test@example.com" });

      t.mock.user.findByEmail.mockResolvedValue(user);

      const { getUserByEmailUseCase } = await import(
        "../../../src/modules/users/application/get-user-by-email.use-case"
      );

      const result = await getUserByEmailUseCase("test@example.com");

      expect(result?.id).toBe(user.id);
      expect(result?.email).toBe("test@example.com");
    });

    test("returns null when user not found", async () => {
      t.mock.user.findByEmail.mockResolvedValue(null);

      const { getUserByEmailUseCase } = await import(
        "../../../src/modules/users/application/get-user-by-email.use-case"
      );

      const result = await getUserByEmailUseCase("nonexistent@example.com");

      expect(result).toBeNull();
    });

    test("throws when email is empty", async () => {
      const { getUserByEmailUseCase } = await import(
        "../../../src/modules/users/application/get-user-by-email.use-case"
      );

      expect(getUserByEmailUseCase("")).rejects.toThrow(/email/i);
    });

    test("throws when email is whitespace only", async () => {
      const { getUserByEmailUseCase } = await import(
        "../../../src/modules/users/application/get-user-by-email.use-case"
      );

      expect(getUserByEmailUseCase("   ")).rejects.toThrow(/email/i);
    });
  });

  describe("createUserFromClerkUseCase", () => {
    test("creates user via Clerk SDK successfully", async () => {
      const clerkUser = {
        id: "user_123",
        firstName: "John",
        lastName: "Doe",
        emailAddresses: [{ emailAddress: "john@example.com" }],
        phoneNumbers: [],
        imageUrl: "https://example.com/avatar.jpg",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      t.mock.clerk.users.createUser.mockResolvedValue(clerkUser);

      const { createUserFromClerkUseCase } = await import(
        "../../../src/modules/users/application/create-user-from-clerk.use-case"
      );

      const result = await createUserFromClerkUseCase({
        email: "john@example.com",
        firstName: "John",
        lastName: "Doe",
        password: "SecurePass123",
      });

      expect(result.email).toBe("john@example.com");
      expect(result.firstName).toBe("John");
      expect(result.clerkUserId).toBe("user_123");
      expect(t.mock.clerk.users.createUser.calls.length).toBe(1);
    });

    test("throws when email is missing", async () => {
      const { createUserFromClerkUseCase } = await import(
        "../../../src/modules/users/application/create-user-from-clerk.use-case"
      );

      expect(
        createUserFromClerkUseCase({
          email: "",
          firstName: "John",
          lastName: "Doe",
          password: "SecurePass123",
        })
      ).rejects.toThrow();
    });

    test("throws when password and skipPasswordRequirement both missing", async () => {
      const { createUserFromClerkUseCase } = await import(
        "../../../src/modules/users/application/create-user-from-clerk.use-case"
      );

      expect(
        createUserFromClerkUseCase({
          email: "john@example.com",
          firstName: "John",
          lastName: "Doe",
        })
      ).rejects.toThrow(/password or skipPasswordRequirement/i);
    });

    test("works with skipPasswordRequirement flag", async () => {
      const clerkUser = {
        id: "user_456",
        firstName: "Jane",
        lastName: "Smith",
        emailAddresses: [{ emailAddress: "jane@example.com" }],
        phoneNumbers: [],
        imageUrl: null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      t.mock.clerk.users.createUser.mockResolvedValue(clerkUser);

      const { createUserFromClerkUseCase } = await import(
        "../../../src/modules/users/application/create-user-from-clerk.use-case"
      );

      const result = await createUserFromClerkUseCase({
        email: "jane@example.com",
        firstName: "Jane",
        lastName: "Smith",
        skipPasswordRequirement: true,
      });

      expect(result.email).toBe("jane@example.com");
      expect(t.mock.clerk.users.createUser.calls.length).toBe(1);
    });
  });

  describe("deleteUserFromClerkUseCase", () => {
    test("deletes user from Clerk successfully", async () => {
      t.mock.clerk.users.deleteUser.mockResolvedValue(undefined);

      const { deleteUserFromClerkUseCase } = await import(
        "../../../src/modules/users/application/delete-user-from-clerk.use-case"
      );

      const result = await deleteUserFromClerkUseCase(t.auth.admin());

      expect(result).toBe(true);
      expect(t.mock.clerk.users.deleteUser.calls.length).toBe(1);
    });

    test("throws AuthenticationError when not authenticated", async () => {
      t.mock.permissions.ensureAuthenticated.mockImplementation(() => {
        throw new Error("Not authenticated");
      });

      const { deleteUserFromClerkUseCase } = await import(
        "../../../src/modules/users/application/delete-user-from-clerk.use-case"
      );

      await expect(
        deleteUserFromClerkUseCase({ userId: null } as any)
      ).rejects.toThrow();
    });
  });

  describe("updateUserProfileUseCase", () => {
    test("updates app fields only", async () => {
      const user = f.user();
      const updatedUser = { ...user, phone: "+5511999999999" };

      t.mock.user.findByClerkUserId.mockResolvedValue(user);
      t.mock.user.update.mockResolvedValue(updatedUser);
      t.mock.user.findById.mockResolvedValue(updatedUser);

      const { updateUserProfileUseCase } = await import(
        "../../../src/modules/users/application/update-user-profile.use-case"
      );

      const result = await updateUserProfileUseCase(t.auth.admin(), {
        appFields: { phone: "+5511999999999" },
      });

      expect(result.phone).toBe("+5511999999999");
      expect(t.mock.user.update.calls.length).toBe(1);
      expect(t.mock.clerk.users.updateUser.calls.length).toBe(0);
    });

    test("updates clerk fields only", async () => {
      const user = f.user();

      t.mock.user.findByClerkUserId.mockResolvedValue(user);
      t.mock.user.findById.mockResolvedValue(user);

      const { updateUserProfileUseCase } = await import(
        "../../../src/modules/users/application/update-user-profile.use-case"
      );

      await updateUserProfileUseCase(t.auth.admin(), {
        clerkFields: { firstName: "NewName" },
      });

      expect(t.mock.clerk.users.updateUser.calls.length).toBe(1);
      expect(t.mock.user.update.calls.length).toBe(0);
    });

    test("updates both clerk and app fields", async () => {
      const user = f.user();
      const updatedUser = { ...user, phone: "+5511888888888" };

      t.mock.user.findByClerkUserId.mockResolvedValue(user);
      t.mock.user.update.mockResolvedValue(updatedUser);
      t.mock.user.findById.mockResolvedValue(updatedUser);

      const { updateUserProfileUseCase } = await import(
        "../../../src/modules/users/application/update-user-profile.use-case"
      );

      await updateUserProfileUseCase(t.auth.admin(), {
        clerkFields: { firstName: "NewName" },
        appFields: { phone: "+5511888888888" },
      });

      expect(t.mock.clerk.users.updateUser.calls.length).toBe(1);
      expect(t.mock.user.update.calls.length).toBe(1);
    });

    test("throws when user not found", async () => {
      t.mock.user.findByClerkUserId.mockResolvedValue(null);

      const { updateUserProfileUseCase } = await import(
        "../../../src/modules/users/application/update-user-profile.use-case"
      );

      expect(
        updateUserProfileUseCase(t.auth.admin(), {
          appFields: { phone: "+5511999999999" },
        })
      ).rejects.toThrow(/user/i);
    });

    test("does nothing when no fields provided", async () => {
      const user = f.user();

      t.mock.user.findByClerkUserId.mockResolvedValue(user);
      t.mock.user.findById.mockResolvedValue(user);

      const { updateUserProfileUseCase } = await import(
        "../../../src/modules/users/application/update-user-profile.use-case"
      );

      const result = await updateUserProfileUseCase(t.auth.admin(), {});

      expect(result.id).toBe(user.id);
      expect(t.mock.clerk.users.updateUser.calls.length).toBe(0);
      expect(t.mock.user.update.calls.length).toBe(0);
    });
  });
});
