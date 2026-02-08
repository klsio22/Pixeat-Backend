/**
 * Unit Tests: Restaurant Use Cases
 *
 * Tests REAL use cases with mocked dependencies using Bun's mock.module().
 */

import { beforeEach, describe, expect, test } from "bun:test";
import { f, setupUseCaseTest } from "../../helpers/test-utils";

// Setup mocks BEFORE importing use cases
const t = setupUseCaseTest();

describe("Restaurant Use Cases", () => {
  beforeEach(() => {
    t.reset();
  });

  describe("getRestaurantByClerkOrgIdUseCase", () => {
    test("returns restaurant by clerk org id", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.findByClerkOrgId.mockResolvedValue(restaurant);

      const { getRestaurantByClerkOrgIdUseCase } = await import(
        "../../../src/modules/restaurants/application/get-restaurant-by-clerk-org-id.use-case"
      );

      const result = await getRestaurantByClerkOrgIdUseCase(
        restaurant.clerkOrgId,
      );

      expect(result?.id).toBe(restaurant.id);
      expect(result?.clerkOrgId).toBe(restaurant.clerkOrgId);
      expect(result?.name).toBe(restaurant.name);
    });

    test("returns null when restaurant not found", async () => {
      t.mock.restaurant.findByClerkOrgId.mockResolvedValue(null);

      const { getRestaurantByClerkOrgIdUseCase } = await import(
        "../../../src/modules/restaurants/application/get-restaurant-by-clerk-org-id.use-case"
      );

      const result = await getRestaurantByClerkOrgIdUseCase("org_nonexistent");

      expect(result).toBeNull();
    });
  });

  describe("updateRestaurantUseCase", () => {
    test("updates app fields only", async () => {
      const restaurant = f.restaurant();
      const updatedRestaurant = {
        ...restaurant,
        email: "updated@example.com",
        phone: "+5511999999999",
      };

      t.mock.restaurant.findByClerkOrgId.mockResolvedValue(restaurant);
      t.mock.restaurant.update.mockResolvedValue(updatedRestaurant);
      t.mock.restaurant.findById.mockResolvedValue(updatedRestaurant);

      const { updateRestaurantUseCase } = await import(
        "../../../src/modules/restaurants/application/update-restaurant.use-case"
      );

      const result = await updateRestaurantUseCase(t.auth.admin(), {
        appFields: { email: "updated@example.com", phone: "+5511999999999" },
      });

      expect(result.email).toBe("updated@example.com");
      expect(result.phone).toBe("+5511999999999");
      expect(t.mock.restaurant.update.calls.length).toBe(1);
      expect(t.mock.clerk.organizations.updateOrganization.calls.length).toBe(
        0,
      );
    });

    test("updates clerk fields only", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.findByClerkOrgId.mockResolvedValue(restaurant);
      t.mock.restaurant.findById.mockResolvedValue({
        ...restaurant,
        name: "New Name",
      });

      const { updateRestaurantUseCase } = await import(
        "../../../src/modules/restaurants/application/update-restaurant.use-case"
      );

      await updateRestaurantUseCase(t.auth.admin(), {
        clerkFields: { name: "New Name" },
      });

      expect(t.mock.clerk.organizations.updateOrganization.calls.length).toBe(
        1,
      );
      expect(t.mock.restaurant.update.calls.length).toBe(0);
    });

    test("updates both clerk and app fields", async () => {
      const restaurant = f.restaurant();
      const updatedRestaurant = {
        ...restaurant,
        name: "New Name",
        email: "new@example.com",
      };

      t.mock.restaurant.findByClerkOrgId.mockResolvedValue(restaurant);
      t.mock.restaurant.update.mockResolvedValue(updatedRestaurant);
      t.mock.restaurant.findById.mockResolvedValue(updatedRestaurant);

      const { updateRestaurantUseCase } = await import(
        "../../../src/modules/restaurants/application/update-restaurant.use-case"
      );

      await updateRestaurantUseCase(t.auth.admin(), {
        clerkFields: { name: "New Name" },
        appFields: { email: "new@example.com" },
      });

      expect(t.mock.clerk.organizations.updateOrganization.calls.length).toBe(
        1,
      );
      expect(t.mock.restaurant.update.calls.length).toBe(1);
    });

    test("throws when restaurant not found", async () => {
      t.mock.restaurant.findByClerkOrgId.mockResolvedValue(null);

      const { updateRestaurantUseCase } = await import(
        "../../../src/modules/restaurants/application/update-restaurant.use-case"
      );

      expect(
        updateRestaurantUseCase(t.auth.admin(), {
          appFields: { email: "test@example.com" },
        })
      ).rejects.toThrow(/restaurant/i);
    });

    test("throws when no active organization", async () => {
      t.mock.permissions.ensureActiveOrganization.mockImplementation(() => {
        throw new Error("No active organization");
      });

      const { updateRestaurantUseCase } = await import(
        "../../../src/modules/restaurants/application/update-restaurant.use-case"
      );

      await expect(
        updateRestaurantUseCase(t.auth.noOrg(), {
          appFields: { email: "test@example.com" },
        })
      ).rejects.toThrow(/organization/i);
    });

    test("logs audit event after update", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.findByClerkOrgId.mockResolvedValue(restaurant);
      t.mock.restaurant.update.mockResolvedValue(restaurant);
      t.mock.restaurant.findById.mockResolvedValue(restaurant);

      const { updateRestaurantUseCase } = await import(
        "../../../src/modules/restaurants/application/update-restaurant.use-case"
      );

      await updateRestaurantUseCase(t.auth.admin(), {
        appFields: { email: "audited@example.com" },
      });

      expect(t.mock.audit.log.calls.length).toBe(1);
    });

    test("does nothing when no fields provided", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.findByClerkOrgId.mockResolvedValue(restaurant);
      t.mock.restaurant.findById.mockResolvedValue(restaurant);

      const { updateRestaurantUseCase } = await import(
        "../../../src/modules/restaurants/application/update-restaurant.use-case"
      );

      const result = await updateRestaurantUseCase(t.auth.admin(), {});

      expect(result.id).toBe(restaurant.id);
      expect(t.mock.clerk.organizations.updateOrganization.calls.length).toBe(
        0,
      );
      expect(t.mock.restaurant.update.calls.length).toBe(0);
    });

    test("member with permission can update", async () => {
      const restaurant = f.restaurant();
      const updatedRestaurant = {
        ...restaurant,
        email: "member-update@example.com",
      };

      t.mock.restaurant.findByClerkOrgId.mockResolvedValue(restaurant);
      t.mock.restaurant.update.mockResolvedValue(updatedRestaurant);
      t.mock.restaurant.findById.mockResolvedValue(updatedRestaurant);

      const { updateRestaurantUseCase } = await import(
        "../../../src/modules/restaurants/application/update-restaurant.use-case"
      );

      const result = await updateRestaurantUseCase(t.auth.member(), {
        appFields: { email: "member-update@example.com" },
      });

      expect(result.email).toBe("member-update@example.com");
    });
  });

  describe("createRestaurantFromClerkUseCase", () => {
    test("creates restaurant via clerk sdk", async () => {
      const clerkOrgId = "org_test123";
      const clerkResponse = {
        id: clerkOrgId,
        name: "Test Restaurant",
        slug: "test-restaurant",
        imageUrl: "https://example.com/avatar.jpg",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      t.mock.clerk.organizations.createOrganization.mockResolvedValue(
        clerkResponse,
      );

      const { createRestaurantFromClerkUseCase } = await import(
        "../../../src/modules/restaurants/application/create-restaurant-from-clerk.use-case"
      );

      const result = await createRestaurantFromClerkUseCase(t.auth.admin(), {
        name: "Test Restaurant",
        slug: "test-restaurant",
        email: "restaurant@example.com",
        phone: "+5511999999999",
      });

      expect(result.clerkOrgId).toBe(clerkOrgId);
      expect(result.name).toBe("Test Restaurant");
      expect(result.slug).toBe("test-restaurant");
      expect(result.email).toBe("restaurant@example.com");
      expect(t.mock.clerk.organizations.createOrganization.calls.length).toBe(
        1,
      );
    });

    test("passes correct data to clerk sdk", async () => {
      const clerkResponse = {
        id: "org_test456",
        name: "My Restaurant",
        slug: "my-restaurant",
        imageUrl: null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      t.mock.clerk.organizations.createOrganization.mockResolvedValue(
        clerkResponse,
      );

      const { createRestaurantFromClerkUseCase } = await import(
        "../../../src/modules/restaurants/application/create-restaurant-from-clerk.use-case"
      );

      await createRestaurantFromClerkUseCase(t.auth.admin(), {
        name: "My Restaurant",
        slug: "my-restaurant",
      });

      const clerkCall = t.mock.clerk.organizations.createOrganization.calls[0];
      expect(clerkCall[0]).toMatchObject({
        name: "My Restaurant",
        slug: "my-restaurant",
      });
    });

    test("returns partial restaurant with all provided fields", async () => {
      const clerkResponse = {
        id: "org_full",
        name: "Full Restaurant",
        slug: "full-restaurant",
        imageUrl: "https://example.com/img.jpg",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      t.mock.clerk.organizations.createOrganization.mockResolvedValue(
        clerkResponse,
      );

      const { createRestaurantFromClerkUseCase } = await import(
        "../../../src/modules/restaurants/application/create-restaurant-from-clerk.use-case"
      );

      const inputData = {
        name: "Full Restaurant",
        slug: "full-restaurant",
        email: "full@example.com",
        phone: "+5511888888888",
        address: {
          street: "Rua Test",
          city: "São Paulo",
          state: "SP",
          zipCode: "01234-567",
          country: "Brazil",
        },
        subscriptionStatus: "trialing" as const,
        subscriptionPlan: "free" as const,
        settings: { theme: "dark" },
        metadata: { source: "test" },
      };

      const result = await createRestaurantFromClerkUseCase(
        t.auth.admin(),
        inputData,
      );

      expect(result.email).toBe("full@example.com");
      expect(result.phone).toBe("+5511888888888");
      expect(result.address).toEqual(inputData.address);
      expect(result.subscriptionStatus).toBe("trialing");
      expect(result.subscriptionPlan).toBe("free");
      expect(result.settings).toEqual({ theme: "dark" });
      expect(result.metadata).toEqual({ source: "test" });
      expect(result.isActive).toBe(true);
    });
  });

  describe("deleteRestaurantFromClerkUseCase", () => {
    test("deletes restaurant via clerk sdk when admin", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);

      const { deleteRestaurantFromClerkUseCase } = await import(
        "../../../src/modules/restaurants/application/delete-restaurant-from-clerk.use-case"
      );

      const result = await deleteRestaurantFromClerkUseCase(t.auth.admin());

      expect(result).toBe(true);
      expect(t.mock.clerk.organizations.deleteOrganization.calls.length).toBe(
        1,
      );
    });

    test("logs audit event before deletion", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);

      const { deleteRestaurantFromClerkUseCase } = await import(
        "../../../src/modules/restaurants/application/delete-restaurant-from-clerk.use-case"
      );

      await deleteRestaurantFromClerkUseCase(t.auth.admin());

      expect(t.mock.audit.log.calls.length).toBe(1);
    });

    test("throws when no active organization", async () => {
      t.mock.restaurant.getActive.mockImplementation(() => {
        throw new Error("No active organization");
      });

      const { deleteRestaurantFromClerkUseCase } = await import(
        "../../../src/modules/restaurants/application/delete-restaurant-from-clerk.use-case"
      );

      await expect(
        deleteRestaurantFromClerkUseCase(t.auth.noOrg())
      ).rejects.toThrow(/organization/i);
    });

    test("throws when member tries to delete (not admin)", async () => {
      t.mock.permissions.ensureAdmin.mockImplementation(() => {
        throw new Error("Only admins can perform this action");
      });

      const { deleteRestaurantFromClerkUseCase } = await import(
        "../../../src/modules/restaurants/application/delete-restaurant-from-clerk.use-case"
      );

      expect(
        deleteRestaurantFromClerkUseCase(t.auth.member())
      ).rejects.toThrow(/admin/i);
    });

    test("calls clerk with correct org id", async () => {
      const restaurant = f.restaurant();
      const authContext = t.auth.admin();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      // ensureActiveOrganization is sync, so it should return the orgId directly
      t.mock.permissions.ensureActiveOrganization.mockImplementation(
        (orgId: any) => orgId
      );

      const { deleteRestaurantFromClerkUseCase } = await import(
        "../../../src/modules/restaurants/application/delete-restaurant-from-clerk.use-case"
      );

      await deleteRestaurantFromClerkUseCase(authContext);

      const deleteCall = t.mock.clerk.organizations.deleteOrganization.calls[0];
      expect(deleteCall[0]).toBe(authContext.orgId);
    });
  });
});
