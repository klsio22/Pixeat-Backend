/**
 * Unit Tests: Restaurant Member Use Cases
 *
 * Tests REAL use cases with mocked dependencies using Bun's mock.module().
 */

import { beforeEach, describe, expect, test } from "bun:test";
import { f, setupUseCaseTest } from "../../helpers/test-utils";

// Setup mocks BEFORE importing use cases
const t = setupUseCaseTest();

describe("Restaurant Member Use Cases", () => {
  beforeEach(() => {
    t.reset();
  });

  describe("listRestaurantMembersUseCase", () => {
    test("returns all members of a restaurant", async () => {
      const restaurant = f.restaurant();
      const members = f.many(f.restaurantMember, 3, {
        restaurantId: restaurant.id,
      });

      t.mock.restaurantMember.findByRestaurantId.mockResolvedValue(members);

      const { listRestaurantMembersUseCase } = await import(
        "../../../src/modules/restaurant-members/application/list-restaurant-members.use-case"
      );

      const result = await listRestaurantMembersUseCase(restaurant.id);

      expect(result.length).toBe(3);
      expect(t.mock.restaurantMember.findByRestaurantId.calls.length).toBe(1);
    });

    test("returns empty array when no members", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurantMember.findByRestaurantId.mockResolvedValue([]);

      const { listRestaurantMembersUseCase } = await import(
        "../../../src/modules/restaurant-members/application/list-restaurant-members.use-case"
      );

      const result = await listRestaurantMembersUseCase(restaurant.id);

      expect(result.length).toBe(0);
    });
  });

  describe("listRestaurantMembersPaginatedUseCase", () => {
    test("returns paginated members", async () => {
      const restaurant = f.restaurant();
      const members = f.many(f.restaurantMember, 3, {
        restaurantId: restaurant.id,
      });

      t.mock.restaurantMember.findByRestaurantIdPaginated.mockResolvedValue(
        members,
      );
      t.mock.restaurantMember.countByRestaurantId.mockResolvedValue(3);

      const { listRestaurantMembersPaginatedUseCase } = await import(
        "../../../src/modules/restaurant-members/application/list-restaurant-members.use-case"
      );

      const result = await listRestaurantMembersPaginatedUseCase(
        restaurant.id,
        1,
        10,
      );

      expect(result.data.length).toBe(3);
      expect(result.meta.total).toBe(3);
      expect(result.meta.page).toBe(1);
      expect(result.meta.limit).toBe(10);
    });

    test("calculates pagination metadata correctly", async () => {
      const restaurant = f.restaurant();
      const members = f.many(f.restaurantMember, 5, {
        restaurantId: restaurant.id,
      });

      t.mock.restaurantMember.findByRestaurantIdPaginated.mockResolvedValue(
        members.slice(0, 2),
      );
      t.mock.restaurantMember.countByRestaurantId.mockResolvedValue(5);

      const { listRestaurantMembersPaginatedUseCase } = await import(
        "../../../src/modules/restaurant-members/application/list-restaurant-members.use-case"
      );

      const result = await listRestaurantMembersPaginatedUseCase(
        restaurant.id,
        1,
        2,
      );

      expect(result.meta.total).toBe(5);
      expect(result.meta.totalPages).toBe(3);
    });
  });

  describe("listRestaurantMembersByRoleUseCase", () => {
    test("returns members filtered by role", async () => {
      const restaurant = f.restaurant();
      const adminMembers = f.many(f.restaurantMember, 2, {
        restaurantId: restaurant.id,
        role: "admin",
      });

      t.mock.restaurantMember.findByRestaurantIdAndRole.mockResolvedValue(
        adminMembers,
      );

      const { listRestaurantMembersByRoleUseCase } = await import(
        "../../../src/modules/restaurant-members/application/list-restaurant-members.use-case"
      );

      const result = await listRestaurantMembersByRoleUseCase(
        restaurant.id,
        "admin",
      );

      expect(result.length).toBe(2);
      expect(
        t.mock.restaurantMember.findByRestaurantIdAndRole.calls[0],
      ).toEqual([restaurant.id, "admin"]);
    });
  });

  describe("getMemberByIdUseCase", () => {
    test("returns member by id", async () => {
      const restaurant = f.restaurant();
      const member = f.restaurantMember({ restaurantId: restaurant.id });

      t.mock.restaurantMember.findByIdAndRestaurantId.mockResolvedValue(member);

      const { getMemberByIdUseCase } = await import(
        "../../../src/modules/restaurant-members/application/list-restaurant-members.use-case"
      );

      const result = await getMemberByIdUseCase(member.id, restaurant.id);

      expect(result.id).toBe(member.id);
    });

    test("throws when member not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurantMember.findByIdAndRestaurantId.mockResolvedValue(null);

      const { getMemberByIdUseCase } = await import(
        "../../../src/modules/restaurant-members/application/list-restaurant-members.use-case"
      );

      expect(getMemberByIdUseCase(f.id(), restaurant.id)).rejects.toThrow(
        /member/i,
      );
    });
  });

  describe("updateMemberPermissionsUseCase", () => {
    test("updates member permissions", async () => {
      const restaurant = f.restaurant();
      const member = f.restaurantMember({ restaurantId: restaurant.id });
      const newPermissions = {
        restaurants: { update: true, delete: false },
        menuCategories: { create: true, update: true, delete: false },
        menuItems: { create: true, update: true, delete: false },
        orders: { create: true, update: true, delete: true },
        tables: { create: false, update: false, delete: false },
        qrCodes: { create: false, update: false, delete: false },
        reservations: { create: true, update: true, delete: false },
        restaurantMembers: { create: false, update: false, delete: false },
        auditLogs: { read: true },
      };
      const updatedMember = { ...member, permissions: newPermissions };

      t.mock.restaurantMember.findByIdAndRestaurantId.mockResolvedValue(member);
      t.mock.restaurantMember.update.mockResolvedValue(updatedMember);

      const { updateMemberPermissionsUseCase } = await import(
        "../../../src/modules/restaurant-members/application/update-member-permissions.use-case"
      );

      const result = await updateMemberPermissionsUseCase(
        member.id,
        restaurant.id,
        newPermissions,
        t.auth.admin(),
      );

      expect(result.permissions).toEqual(newPermissions);
      expect(t.mock.restaurantMember.update.calls.length).toBe(1);
    });

    test("throws when member not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurantMember.findByIdAndRestaurantId.mockResolvedValue(null);

      const { updateMemberPermissionsUseCase } = await import(
        "../../../src/modules/restaurant-members/application/update-member-permissions.use-case"
      );

      expect(
        updateMemberPermissionsUseCase(
          f.id(),
          restaurant.id,
          {},
          t.auth.admin(),
        ),
      ).rejects.toThrow(/member/i);
    });

    test("checks permissions before updating", async () => {
      const restaurant = f.restaurant();
      t.mock.permissions.require.mockRejectedValue(
        new Error("Permission denied"),
      );

      const { updateMemberPermissionsUseCase } = await import(
        "../../../src/modules/restaurant-members/application/update-member-permissions.use-case"
      );

      expect(
        updateMemberPermissionsUseCase(
          f.id(),
          restaurant.id,
          {},
          t.auth.member(),
        ),
      ).rejects.toThrow(/permission/i);
    });

    test("logs audit event after update", async () => {
      const restaurant = f.restaurant();
      const member = f.restaurantMember({ restaurantId: restaurant.id });

      t.mock.restaurantMember.findByIdAndRestaurantId.mockResolvedValue(member);
      t.mock.restaurantMember.update.mockResolvedValue(member);

      const { updateMemberPermissionsUseCase } = await import(
        "../../../src/modules/restaurant-members/application/update-member-permissions.use-case"
      );

      await updateMemberPermissionsUseCase(
        member.id,
        restaurant.id,
        {},
        t.auth.admin(),
      );

      expect(t.mock.audit.log.calls.length).toBeGreaterThan(0);
    });
  });

  describe("inviteMemberUseCase", () => {
    test("creates invitation via clerk", async () => {
      const restaurant = f.restaurant();
      const invitationResponse = {
        id: "inv_123",
        emailAddress: "newmember@example.com",
        role: "member",
        status: "pending",
        createdAt: Date.now(),
      };

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.clerk.organizations.createOrganizationInvitation.mockResolvedValue(
        invitationResponse,
      );

      const { inviteMemberUseCase } = await import(
        "../../../src/modules/restaurant-members/application/invite-member.use-case"
      );

      const result = await inviteMemberUseCase(t.auth.admin(), {
        emailAddress: "newmember@example.com",
        role: "member",
      });

      expect(result.invitationId).toBe("inv_123");
      expect(result.emailAddress).toBe("newmember@example.com");
      expect(result.role).toBe("member");
      expect(
        t.mock.clerk.organizations.createOrganizationInvitation.calls.length,
      ).toBe(1);
    });

    test("checks permissions before inviting", async () => {
      const restaurant = f.restaurant();
      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.permissions.require.mockRejectedValue(
        new Error("Permission denied"),
      );

      const { inviteMemberUseCase } = await import(
        "../../../src/modules/restaurant-members/application/invite-member.use-case"
      );

      expect(
        inviteMemberUseCase(t.auth.member(), {
          emailAddress: "test@example.com",
          role: "member",
        }),
      ).rejects.toThrow(/permission/i);
    });

    test("logs audit event after invitation", async () => {
      const restaurant = f.restaurant();
      const invitationResponse = {
        id: "inv_456",
        emailAddress: "another@example.com",
        role: "member",
        status: "pending",
        createdAt: Date.now(),
      };

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.clerk.organizations.createOrganizationInvitation.mockResolvedValue(
        invitationResponse,
      );

      const { inviteMemberUseCase } = await import(
        "../../../src/modules/restaurant-members/application/invite-member.use-case"
      );

      await inviteMemberUseCase(t.auth.admin(), {
        emailAddress: "another@example.com",
        role: "member",
      });

      expect(t.mock.audit.log.calls.length).toBeGreaterThan(0);
    });
  });

  describe("deleteMemberUseCase", () => {
    test("deletes member via clerk", async () => {
      const restaurant = f.restaurant();
      const member = f.restaurantMember({
        restaurantId: restaurant.id,
        role: "member",
        clerkMembershipId: "orgmem_test123",
      });
      const adminMember = f.restaurantMember({
        restaurantId: restaurant.id,
        role: "admin",
      });

      t.mock.restaurantMember.findById.mockResolvedValue(member);
      t.mock.restaurantMember.findByRestaurantId.mockResolvedValue([
        adminMember,
        member,
      ]);

      const { deleteMemberUseCase } = await import(
        "../../../src/modules/restaurant-members/application/delete-member.use-case"
      );

      await deleteMemberUseCase(member.id, t.auth.admin());

      expect(
        t.mock.clerk.organizations.deleteOrganizationMembership.calls.length,
      ).toBe(1);
    });

    test("throws when member not found", async () => {
      t.mock.restaurantMember.findById.mockResolvedValue(null);

      const { deleteMemberUseCase } = await import(
        "../../../src/modules/restaurant-members/application/delete-member.use-case"
      );

      expect(deleteMemberUseCase(f.id(), t.auth.admin())).rejects.toThrow(
        /member/i,
      );
    });

    test("throws when member has no clerk membership id", async () => {
      const member = f.restaurantMember({ clerkMembershipId: null });

      t.mock.restaurantMember.findById.mockResolvedValue(member);

      const { deleteMemberUseCase } = await import(
        "../../../src/modules/restaurant-members/application/delete-member.use-case"
      );

      expect(deleteMemberUseCase(member.id, t.auth.admin())).rejects.toThrow(
        /clerk/i,
      );
    });

    test("prevents deletion of last admin", async () => {
      const restaurant = f.restaurant();
      const onlyAdmin = f.restaurantMember({
        restaurantId: restaurant.id,
        role: "admin",
        clerkMembershipId: "orgmem_admin",
      });

      t.mock.restaurantMember.findById.mockResolvedValue(onlyAdmin);
      t.mock.restaurantMember.findByRestaurantId.mockResolvedValue([onlyAdmin]);

      const { deleteMemberUseCase } = await import(
        "../../../src/modules/restaurant-members/application/delete-member.use-case"
      );

      expect(deleteMemberUseCase(onlyAdmin.id, t.auth.admin())).rejects.toThrow(
        /last admin/i,
      );
    });

    test("allows deletion when multiple admins exist", async () => {
      const restaurant = f.restaurant();
      const admin1 = f.restaurantMember({
        restaurantId: restaurant.id,
        role: "admin",
        clerkMembershipId: "orgmem_admin1",
      });
      const admin2 = f.restaurantMember({
        restaurantId: restaurant.id,
        role: "admin",
        clerkMembershipId: "orgmem_admin2",
      });

      t.mock.restaurantMember.findById.mockResolvedValue(admin1);
      t.mock.restaurantMember.findByRestaurantId.mockResolvedValue([
        admin1,
        admin2,
      ]);

      const { deleteMemberUseCase } = await import(
        "../../../src/modules/restaurant-members/application/delete-member.use-case"
      );

      await deleteMemberUseCase(admin1.id, t.auth.admin());

      expect(
        t.mock.clerk.organizations.deleteOrganizationMembership.calls.length,
      ).toBe(1);
    });

    test("logs audit event after deletion", async () => {
      const restaurant = f.restaurant();
      const member = f.restaurantMember({
        restaurantId: restaurant.id,
        role: "member",
        clerkMembershipId: "orgmem_test",
      });
      const admin = f.restaurantMember({
        restaurantId: restaurant.id,
        role: "admin",
      });

      t.mock.restaurantMember.findById.mockResolvedValue(member);
      t.mock.restaurantMember.findByRestaurantId.mockResolvedValue([
        admin,
        member,
      ]);

      const { deleteMemberUseCase } = await import(
        "../../../src/modules/restaurant-members/application/delete-member.use-case"
      );

      await deleteMemberUseCase(member.id, t.auth.admin());

      expect(t.mock.audit.log.calls.length).toBeGreaterThan(0);
    });
  });
});
