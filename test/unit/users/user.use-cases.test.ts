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
