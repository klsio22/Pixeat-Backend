/**
 * Streamlined Test Utilities (V2)
 *
 * Uses Bun's mock.module() to mock dependencies while testing REAL use cases.
 * This approach is much cleaner than re-implementing use case logic in tests.
 *
 * ## Why This Approach?
 *
 * The legacy approach re-implements use case logic in test files, which:
 * - Tests mock logic, NOT production code
 * - Is extremely verbose (~680 lines vs ~320 lines)
 * - Doesn't catch real bugs in production code
 *
 * This V2 approach:
 * - Tests REAL use cases with mocked dependencies
 * - Is 70% less verbose
 * - Catches actual bugs in production code
 * - Uses Bun's native mock.module() for dependency injection
 *
 * ## Quick Start
 *
 * ```typescript
 * import { describe, test, expect, beforeEach } from "bun:test";
 * import { setupUseCaseTest, f } from "../../helpers/test-utils";
 *
 * // 1. Setup mocks BEFORE importing use cases
 * const t = setupUseCaseTest();
 *
 * describe("myUseCase", () => {
 *   // 2. Reset mocks before each test
 *   beforeEach(() => t.reset());
 *
 *   test("does something", async () => {
 *     // 3. Create test data with factories
 *     const restaurant = f.restaurant();
 *     const table = f.table({ restaurantId: restaurant.id });
 *
 *     // 4. Setup mock return values
 *     t.mock.restaurant.getActive.mockResolvedValue(restaurant);
 *     t.mock.table.create.mockResolvedValue(table);
 *
 *     // 5. Import and call REAL use case
 *     const { createTableUseCase } = await import(
 *       "../../../src/modules/tables/application/create-table.use-case"
 *     );
 *     const result = await createTableUseCase(t.auth.admin(), { number: 1, capacity: 4 });
 *
 *     // 6. Assert results
 *     expect(result.id).toBe(table.id);
 *     expect(t.mock.table.create.calls.length).toBeGreaterThan(0);
 *   });
 * });
 * ```
 *
 * ## Available Mocks
 *
 * - `t.mock.table` - TableRepository methods
 * - `t.mock.reservation` - ReservationRepository methods
 * - `t.mock.restaurant` - RestaurantRepository methods + getActive
 * - `t.mock.user` - UserRepository methods
 * - `t.mock.menuCategory` - MenuCategoryRepository methods
 * - `t.mock.permissions` - Permission helpers (require, has, ensureAdmin, isAdmin)
 * - `t.mock.audit` - Audit logger (log, getInternalUserId)
 *
 * ## Available Factories
 *
 * - `f.restaurant()` - Create restaurant
 * - `f.table()` - Create table
 * - `f.reservation()` - Create reservation
 * - `f.user()` - Create user
 * - `f.menuCategory()` - Create menu category
 * - `f.customerInfo()` - Create customer info object
 * - `f.many(factory, count, overrides?)` - Create multiple entities
 * - `f.id()` - Generate UUID
 *
 * ## Auth Context Helpers
 *
 * - `t.auth.admin(orgId?)` - Admin auth context
 * - `t.auth.member(orgId?)` - Member auth context
 * - `t.auth.noOrg()` - Auth context without organization
 */

import { mock } from "bun:test";
import { faker } from "@faker-js/faker/locale/pt_BR";
import type { SessionAuthObject } from "elysia-clerk";
import type { AuditLog } from "../../src/modules/audit-logs/domain/audit-log.entity";
import type { MenuCategory } from "../../src/modules/menu-categories/domain/menu-category.entity";
import type { MenuItem } from "../../src/modules/menu-items/domain/menu-item.entity";
import type {
  Order,
  OrderItem,
} from "../../src/modules/orders/domain/order.entity";
import type { QRCode } from "../../src/modules/qr-codes/domain/qr-code.entity";
import type { Reservation } from "../../src/modules/reservations/domain/reservation.entity";
import type { RestaurantMember } from "../../src/modules/restaurant-members/domain/restaurant-member.entity";
import type { Restaurant } from "../../src/modules/restaurants/domain/restaurant.entity";
import type { Table } from "../../src/modules/tables/domain/table.entity";
import type { UsageTracking } from "../../src/modules/usage-tracking/domain/usage-tracking.entity";
import type { User } from "../../src/modules/users/domain/user.entity";

// ============ Quick Factories (f) ============

const id = () => faker.string.uuid();
const clerkUserId = () => `user_${faker.string.alphanumeric(24)}`;
const clerkOrgId = () => `org_${faker.string.alphanumeric(24)}`;

export const f = {
  id,
  clerkUserId,
  clerkOrgId,

  restaurant: (overrides: Partial<Restaurant> = {}): Restaurant => ({
    id: id(),
    clerkOrgId: clerkOrgId(),
    ownerId: id(),
    name: faker.company.name(),
    slug: faker.helpers.slugify(faker.company.name()).toLowerCase(),
    email: faker.internet.email(),
    phone: `+55${faker.string.numeric(11)}`,
    avatarUrl: faker.image.url(),
    address: {
      street: faker.location.streetAddress(),
      city: faker.location.city(),
      state: faker.location.state({ abbreviated: true }),
      zipCode: faker.location.zipCode(),
      country: "BR",
    },
    subscriptionStatus: "active",
    subscriptionPlan: "free",
    subscriptionEndsAt: null,
    trialEndsAt: null,
    settings: {},
    metadata: {},
    isActive: true,
    createdAt: new Date(),
    updatedAt: null,
    ...overrides,
  }),

  table: (overrides: Partial<Table> = {}): Table => ({
    id: id(),
    restaurantId: overrides.restaurantId ?? id(),
    number: faker.number.int({ min: 1, max: 100 }),
    capacity: faker.number.int({ min: 2, max: 12 }),
    status: "available",
    isActive: true,
    location: null,
    createdAt: new Date(),
    updatedAt: null,
    ...overrides,
  }),

  reservation: (overrides: Partial<Reservation> = {}): Reservation => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 7);
    return {
      id: id(),
      restaurantId: overrides.restaurantId ?? id(),
      tableId: overrides.tableId ?? null,
      customerId: overrides.customerId ?? null,
      customerInfo: overrides.customerInfo ?? {
        name: faker.person.fullName(),
        email: faker.internet.email(),
        phone: `+55${faker.string.numeric(11)}`,
      },
      partySize: faker.number.int({ min: 1, max: 10 }),
      datetime: futureDate,
      status: "pending",
      specialRequests: null,
      confirmedAt: null,
      seatedAt: null,
      completedAt: null,
      cancelledAt: null,
      cancellationReason: null,
      reminderSent: false,
      confirmationCode: faker.string.alphanumeric(8).toUpperCase(),
      createdAt: new Date(),
      updatedAt: null,
      ...overrides,
    };
  },

  user: (overrides: Partial<User> = {}): User => ({
    id: id(),
    clerkUserId: clerkUserId(),
    email: faker.internet.email(),
    firstName: faker.person.firstName(),
    lastName: faker.person.lastName(),
    avatarUrl: faker.image.avatar(),
    phone: `+55${faker.string.numeric(11)}`,
    metadata: {},
    createdAt: new Date(),
    updatedAt: null,
    ...overrides,
  }),

  menuCategory: (overrides: Partial<MenuCategory> = {}): MenuCategory => ({
    id: id(),
    restaurantId: overrides.restaurantId ?? id(),
    name: faker.helpers.arrayElement([
      "Entradas",
      "Pratos Principais",
      "Sobremesas",
      "Bebidas",
    ]),
    description: faker.commerce.productDescription(),
    imageUrl: null,
    displayOrder: faker.number.int({ min: 0, max: 10 }),
    isActive: true,
    createdAt: new Date(),
    updatedAt: null,
    ...overrides,
  }),

  customerInfo: (
    overrides: Partial<{ name: string; email: string; phone: string }> = {},
  ) => ({
    name: faker.person.fullName(),
    email: faker.internet.email(),
    phone: `+55${faker.string.numeric(11)}`,
    ...overrides,
  }),

  menuItem: (overrides: Partial<MenuItem> = {}): MenuItem => ({
    id: id(),
    restaurantId: overrides.restaurantId ?? id(),
    categoryId: overrides.categoryId ?? null,
    name: faker.commerce.productName(),
    description: faker.commerce.productDescription(),
    priceInCents: faker.number.int({ min: 500, max: 10000 }),
    imageUrl: null,
    imageThumbnailUrl: null,
    options: null,
    allergens: null,
    tags: null,
    isAvailable: true,
    isFeatured: false,
    displayOrder: faker.number.int({ min: 0, max: 100 }),
    isActive: true,
    createdAt: new Date(),
    updatedAt: null,
    ...overrides,
  }),

  qrCode: (overrides: Partial<QRCode> = {}): QRCode => ({
    id: id(),
    restaurantId: overrides.restaurantId ?? id(),
    tableId: overrides.tableId ?? null,
    code: faker.string.uuid(),
    type: "table",
    url: `https://app.pixeat.com/menu/test?qr=${faker.string.uuid()}`,
    imageUrl: null,
    metadata: null,
    scanCount: 0,
    lastScannedAt: null,
    isActive: true,
    expiresAt: null,
    createdAt: new Date(),
    updatedAt: null,
    ...overrides,
  }),

  order: (overrides: Partial<Order> = {}): Order => ({
    id: id(),
    orderNumber: `#ORD-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${faker.number.int({ min: 1, max: 9999 }).toString().padStart(4, "0")}`,
    restaurantId: overrides.restaurantId ?? id(),
    qrCodeId: overrides.qrCodeId ?? null,
    tableId: overrides.tableId ?? null,
    customerId: overrides.customerId ?? null,
    type: "dine_in",
    status: "pending",
    totalInCents: faker.number.int({ min: 1000, max: 50000 }),
    notes: null,
    specialRequests: null,
    confirmedAt: null,
    preparingAt: null,
    readyAt: null,
    completedAt: null,
    cancelledAt: null,
    createdAt: new Date(),
    updatedAt: null,
    ...overrides,
  }),

  orderItem: (overrides: Partial<OrderItem> = {}): OrderItem => ({
    id: id(),
    orderId: overrides.orderId ?? id(),
    menuItemId: overrides.menuItemId ?? id(),
    restaurantId: overrides.restaurantId ?? id(),
    name: faker.commerce.productName(),
    priceInCents: faker.number.int({ min: 500, max: 5000 }),
    quantity: faker.number.int({ min: 1, max: 5 }),
    selectedOptions: null,
    notes: null,
    status: "pending",
    createdAt: new Date(),
    updatedAt: null,
    ...overrides,
  }),

  restaurantMember: (
    overrides?: Partial<RestaurantMember>,
  ): RestaurantMember => ({
    id: id(),
    restaurantId: id(),
    userId: id(),
    clerkMembershipId: `orgmem_${faker.string.alphanumeric(24)}`,
    role: "member",
    permissions: {
      restaurants: { update: false, delete: false },
      menuCategories: { create: true, update: true, delete: false },
      menuItems: { create: true, update: true, delete: false },
      orders: { create: true, update: true, delete: false },
      tables: { create: true, update: true, delete: false },
      qrCodes: { create: true, update: true, delete: false },
      reservations: { create: true, update: true, delete: false },
      restaurantMembers: { create: false, update: false, delete: false },
      auditLogs: { read: true },
    },
    isActive: true,
    createdAt: new Date(),
    updatedAt: null,
    ...overrides,
  }),

  auditLog: (overrides?: Partial<AuditLog>): AuditLog => ({
    id: id(),
    restaurantId: id(),
    userId: id(),
    action: faker.helpers.arrayElement(["create", "update", "delete"]),
    entityType: faker.helpers.arrayElement([
      "menuItems",
      "orders",
      "tables",
      "reservations",
    ]),
    entityId: id(),
    changes: {
      before: { name: faker.commerce.productName() },
      after: { name: faker.commerce.productName() },
    },
    metadata: null,
    createdAt: new Date(),
    ...overrides,
  }),

  usageTracking: (overrides?: Partial<UsageTracking>): UsageTracking => {
    const now = new Date();
    const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    return {
      id: id(),
      restaurantId: id(),
      period,
      ordersCount: faker.number.int({ min: 0, max: 200 }),
      tablesCount: faker.number.int({ min: 0, max: 50 }),
      menuItemsCount: faker.number.int({ min: 0, max: 100 }),
      reservationsCount: faker.number.int({ min: 0, max: 100 }),
      storageUsedBytes: faker.number.int({ min: 0, max: 1000000 }),
      apiCallsCount: faker.number.int({ min: 0, max: 10000 }),
      revenue: faker.number.int({ min: 0, max: 100000 }).toString(),
      metadata: null,
      createdAt: new Date(),
      updatedAt: null,
      ...overrides,
    };
  },

  /** Create multiple entities */
  many: <T>(
    factory: (o?: Partial<T>) => T,
    count: number,
    overrides?: Partial<T> | ((i: number) => Partial<T>),
  ): T[] =>
    Array.from({ length: count }, (_, i) =>
      factory(typeof overrides === "function" ? overrides(i) : overrides),
    ),
};

// ============ Auth Context Helpers ============

export const auth = {
  admin: (orgId = `org_${faker.string.alphanumeric(24)}`): SessionAuthObject =>
    ({
      userId: `user_${faker.string.alphanumeric(24)}`,
      orgId,
      orgRole: "admin",
      sessionId: "sess_test",
      sessionClaims: {
        __raw: "",
        azp: "",
        exp: Math.floor(Date.now() / 1000) + 3600,
        iat: Math.floor(Date.now() / 1000),
        iss: "https://test.clerk.dev",
        jti: "test",
        nbf: Math.floor(Date.now() / 1000),
        sid: "sess_test",
        sub: "user_test",
      },
      sessionStatus: "active",
      actor: undefined,
      orgSlug: "test-org",
      orgPermissions: undefined,
      has: () => false,
      factorVerificationAge: [0, 0],
      tokenType: "session_token",
      getToken: async () => null,
      debug: () => ({}),
      isAuthenticated: true,
    }) as SessionAuthObject,

  member: (orgId = `org_${faker.string.alphanumeric(24)}`): SessionAuthObject =>
    ({
      ...auth.admin(orgId),
      orgRole: "member",
    }) as SessionAuthObject,

  noOrg: (): SessionAuthObject =>
    ({
      ...auth.admin(),
      orgId: undefined,
      orgRole: undefined,
    }) as SessionAuthObject,
};

// ============ Mock Function Creator ============

type MockFn<T = unknown> = {
  (...args: unknown[]): Promise<T>;
  mockResolvedValue: (v: T) => void;
  mockRejectedValue: (e: Error) => void;
  mockImplementation: (fn: (...args: unknown[]) => Promise<T>) => void;
  mockClear: () => void;
  calls: unknown[][];
};

function createMock<T = unknown>(defaultValue?: T): MockFn<T> {
  let impl: (...args: unknown[]) => Promise<T> = () =>
    Promise.resolve(defaultValue as T);
  const calls: unknown[][] = [];

  const fn = ((...args: unknown[]) => {
    calls.push(args);
    return impl(...args);
  }) as MockFn<T>;

  fn.mockResolvedValue = (v: T) => {
    impl = () => Promise.resolve(v);
  };
  fn.mockRejectedValue = (e: Error) => {
    impl = () => Promise.reject(e);
  };
  fn.mockImplementation = (f) => {
    impl = f;
  };
  fn.mockClear = () => {
    calls.length = 0;
    impl = () => Promise.resolve(defaultValue as T);
  };
  fn.calls = calls;

  return fn;
}

// ============ Repository Mock Types ============

interface TableRepoMock {
  findById: MockFn<Table | null>;
  findByIdAndRestaurantId: MockFn<Table | null>;
  findByRestaurantAndNumber: MockFn<Table | null>;
  findByRestaurantIdPaginated: MockFn<Table[]>;
  countByRestaurantId: MockFn<number>;
  create: MockFn<Table>;
  update: MockFn<Table>;
  delete: MockFn<boolean>;
  updateStatus: MockFn<Table>;
}

interface ReservationRepoMock {
  findById: MockFn<Reservation | null>;
  findByConfirmationCode: MockFn<Reservation | null>;
  findByIdAndRestaurantId: MockFn<Reservation | null>;
  listByRestaurant: MockFn<Reservation[]>;
  countByRestaurant: MockFn<number>;
  checkAvailability: MockFn<boolean>;
  create: MockFn<Reservation>;
  update: MockFn<Reservation>;
  delete: MockFn<boolean>;
}

interface RestaurantRepoMock {
  findById: MockFn<Restaurant | null>;
  findByClerkOrgId: MockFn<Restaurant | null>;
  findBySlug: MockFn<Restaurant | null>;
  update: MockFn<Restaurant | null>;
}

interface UserRepoMock {
  findById: MockFn<User | null>;
  findByClerkUserId: MockFn<User | null>;
  findByEmail: MockFn<User | null>;
  update: MockFn<User>;
}

interface MenuCategoryRepoMock {
  findById: MockFn<MenuCategory | null>;
  findByIdAndRestaurantId: MockFn<MenuCategory | null>;
  findByRestaurantId: MockFn<MenuCategory[]>;
  findByName: MockFn<MenuCategory | null>;
  count: MockFn<number>;
  countByRestaurantId: MockFn<number>;
  create: MockFn<MenuCategory>;
  update: MockFn<MenuCategory>;
  delete: MockFn<boolean>;
}

interface MenuItemRepoMock {
  findById: MockFn<MenuItem | null>;
  findByIdAndRestaurantId: MockFn<MenuItem | null>;
  findByRestaurantId: MockFn<{
    data: MenuItem[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }>;
  findByCategoryId: MockFn<MenuItem[]>;
  findByIds: MockFn<MenuItem[]>;
  countByRestaurantId: MockFn<number>;
  create: MockFn<MenuItem>;
  update: MockFn<MenuItem>;
  delete: MockFn<boolean>;
}

interface RestaurantMemberRepoMock {
  findById: MockFn<RestaurantMember | null>;
  findByIdAndRestaurantId: MockFn<RestaurantMember | null>;
  findByRestaurantId: MockFn<RestaurantMember[]>;
  findByRestaurantIdPaginated: MockFn<RestaurantMember[]>;
  findByRestaurantIdAndRole: MockFn<RestaurantMember[]>;
  findByRestaurantAndUser: MockFn<RestaurantMember | null>;
  findByUserId: MockFn<RestaurantMember[]>;
  countByRestaurantId: MockFn<number>;
  isUserMember: MockFn<boolean>;
  getUserRole: MockFn<string | null>;
  create: MockFn<RestaurantMember>;
  update: MockFn<RestaurantMember>;
  delete: MockFn<boolean>;
}

interface QRCodeRepoMock {
  findById: MockFn<QRCode | null>;
  findByIdAndRestaurantId: MockFn<QRCode | null>;
  findByCode: MockFn<QRCode | null>;
  findByCodeWithRestaurant: MockFn<
    | (QRCode & {
      restaurant: { slug: string; name: string };
      table: { number: string } | null;
    })
    | null
  >;
  findByTableId: MockFn<QRCode | null>;
  findByRestaurantId: MockFn<QRCode[]>;
  findByRestaurantIdPaginated: MockFn<QRCode[]>;
  count: MockFn<number>;
  countByRestaurantId: MockFn<number>;
  create: MockFn<QRCode>;
  update: MockFn<QRCode>;
  delete: MockFn<boolean>;
  incrementScanCount: MockFn<QRCode>;
}

interface OrderRepoMock {
  findById: MockFn<Order | null>;
  findByIdAndRestaurantId: MockFn<Order | null>;
  findByOrderNumber: MockFn<Order | null>;
  findByRestaurantId: MockFn<{
    data: Order[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }>;
  count: MockFn<number>;
  generateOrderNumber: MockFn<string>;
  create: MockFn<Order>;
  createWithItems: MockFn<Order & { items: OrderItem[] }>;
  update: MockFn<Order>;
  delete: MockFn<boolean>;
}

interface OrderItemRepoMock {
  findById: MockFn<OrderItem | null>;
  findByOrderId: MockFn<OrderItem[]>;
  create: MockFn<OrderItem>;
  createMany: MockFn<OrderItem[]>;
  update: MockFn<OrderItem>;
  delete: MockFn<boolean>;
}

interface AuditLogRepoMock {
  findById: MockFn<AuditLog | null>;
  findByRestaurantId: MockFn<{
    data: AuditLog[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }>;
  create: MockFn<AuditLog>;
}

interface UsageTrackingRepoMock {
  findByRestaurantAndPeriod: MockFn<UsageTracking | null>;
  getCurrentUsage: MockFn<UsageTracking | null>;
  getHistoricalUsage: MockFn<UsageTracking[]>;
  countHistoricalRecords: MockFn<number>;
  upsert: MockFn<UsageTracking>;
  incrementOrderCount: MockFn<void>;
  decrementOrdersCount: MockFn<UsageTracking>;
}

// ============ All Mocks Interface ============

export interface TestMocks {
  table: TableRepoMock;
  reservation: ReservationRepoMock;
  restaurant: RestaurantRepoMock & { getActive: MockFn<Restaurant> };
  user: UserRepoMock;
  menuCategory: MenuCategoryRepoMock;
  menuItem: MenuItemRepoMock;
  restaurantMember: RestaurantMemberRepoMock;
  qrCode: QRCodeRepoMock;
  order: OrderRepoMock;
  orderItem: OrderItemRepoMock;
  auditLog: AuditLogRepoMock;
  usageTrackingRepo: UsageTrackingRepoMock;
  usageTracking: {
    checkQuota: MockFn<void>;
    incrementOrdersCount: MockFn<number>;
    decrementOrdersCount: MockFn<number>;
    getCurrentUsage: MockFn<{ ordersCount: number } | null>;
  };
  permissions: {
    require: MockFn<void>;
    has: MockFn<boolean>;
    ensureAdmin: MockFn<void>;
    isAdmin: MockFn<boolean>;
    ensureAuthenticated: MockFn<string>;
    ensureActiveOrganization: MockFn<string>;
  };
  audit: {
    log: MockFn<void>;
    getInternalUserId: MockFn<string | null>;
  };
  clerk: {
    users: {
      createUser: MockFn<unknown>;
      updateUser: MockFn<unknown>;
      deleteUser: MockFn<unknown>;
    };
    organizations: {
      createOrganization: MockFn<unknown>;
      updateOrganization: MockFn<unknown>;
      deleteOrganization: MockFn<unknown>;
      createOrganizationInvitation: MockFn<unknown>;
      deleteOrganizationMembership: MockFn<unknown>;
    };
  };
}

// ============ Create All Mocks ============

function createAllMocks(): TestMocks {
  return {
    table: {
      findById: createMock<Table | null>(null),
      findByIdAndRestaurantId: createMock<Table | null>(null),
      findByRestaurantAndNumber: createMock<Table | null>(null),
      findByRestaurantIdPaginated: createMock<Table[]>([]),
      countByRestaurantId: createMock<number>(0),
      create: createMock<Table>(),
      update: createMock<Table>(),
      delete: createMock<boolean>(true),
      updateStatus: createMock<Table>(),
    },
    reservation: {
      findById: createMock<Reservation | null>(null),
      findByConfirmationCode: createMock<Reservation | null>(null),
      findByIdAndRestaurantId: createMock<Reservation | null>(null),
      listByRestaurant: createMock<Reservation[]>([]),
      countByRestaurant: createMock<number>(0),
      checkAvailability: createMock<boolean>(true),
      create: createMock<Reservation>(),
      update: createMock<Reservation>(),
      delete: createMock<boolean>(true),
    },
    restaurant: {
      findById: createMock<Restaurant | null>(null),
      findByClerkOrgId: createMock<Restaurant | null>(null),
      findBySlug: createMock<Restaurant | null>(null),
      update: createMock<Restaurant | null>(null),
      getActive: createMock<Restaurant>(),
    },
    user: {
      findById: createMock<User | null>(null),
      findByClerkUserId: createMock<User | null>(null),
      findByEmail: createMock<User | null>(null),
      update: createMock<User>(),
    },
    menuCategory: {
      findById: createMock<MenuCategory | null>(null),
      findByIdAndRestaurantId: createMock<MenuCategory | null>(null),
      findByRestaurantId: createMock<MenuCategory[]>([]),
      findByName: createMock<MenuCategory | null>(null),
      count: createMock<number>(0),
      countByRestaurantId: createMock<number>(0),
      create: createMock<MenuCategory>(),
      update: createMock<MenuCategory>(),
      delete: createMock<boolean>(true),
    },
    menuItem: {
      findById: createMock<MenuItem | null>(null),
      findByIdAndRestaurantId: createMock<MenuItem | null>(null),
      findByRestaurantId: createMock<{
        data: MenuItem[];
        meta: {
          total: number;
          page: number;
          limit: number;
          totalPages: number;
        };
      }>({ data: [], meta: { total: 0, page: 1, limit: 10, totalPages: 0 } }),
      findByCategoryId: createMock<MenuItem[]>([]),
      findByIds: createMock<MenuItem[]>([]),
      countByRestaurantId: createMock<number>(0),
      create: createMock<MenuItem>(),
      update: createMock<MenuItem>(),
      delete: createMock<boolean>(true),
    },
    restaurantMember: {
      findById: createMock<RestaurantMember | null>(null),
      findByIdAndRestaurantId: createMock<RestaurantMember | null>(null),
      findByRestaurantId: createMock<RestaurantMember[]>([]),
      findByRestaurantIdPaginated: createMock<RestaurantMember[]>([]),
      findByRestaurantIdAndRole: createMock<RestaurantMember[]>([]),
      findByRestaurantAndUser: createMock<RestaurantMember | null>(null),
      findByUserId: createMock<RestaurantMember[]>([]),
      countByRestaurantId: createMock<number>(0),
      isUserMember: createMock<boolean>(false),
      getUserRole: createMock<string | null>(null),
      create: createMock<RestaurantMember>(),
      update: createMock<RestaurantMember>(),
      delete: createMock<boolean>(true),
    },
    qrCode: {
      findById: createMock<QRCode | null>(null),
      findByIdAndRestaurantId: createMock<QRCode | null>(null),
      findByCode: createMock<QRCode | null>(null),
      findByCodeWithRestaurant: createMock<
        | (QRCode & {
          restaurant: { slug: string; name: string };
          table: { number: string } | null;
        })
        | null
      >(null),
      findByTableId: createMock<QRCode | null>(null),
      findByRestaurantId: createMock<QRCode[]>([]),
      findByRestaurantIdPaginated: createMock<QRCode[]>([]),
      count: createMock<number>(0),
      countByRestaurantId: createMock<number>(0),
      create: createMock<QRCode>(),
      update: createMock<QRCode>(),
      delete: createMock<boolean>(true),
      incrementScanCount: createMock<QRCode>(),
    },
    order: {
      findById: createMock<Order | null>(null),
      findByIdAndRestaurantId: createMock<Order | null>(null),
      findByOrderNumber: createMock<Order | null>(null),
      findByRestaurantId: createMock<{
        data: Order[];
        meta: {
          total: number;
          page: number;
          limit: number;
          totalPages: number;
        };
      }>({ data: [], meta: { total: 0, page: 1, limit: 10, totalPages: 0 } }),
      count: createMock<number>(0),
      generateOrderNumber: createMock<string>("#ORD-20240101-0001"),
      create: createMock<Order>(),
      createWithItems: createMock<Order & { items: OrderItem[] }>(),
      update: createMock<Order>(),
      delete: createMock<boolean>(true),
    },
    orderItem: {
      findById: createMock<OrderItem | null>(null),
      findByOrderId: createMock<OrderItem[]>([]),
      create: createMock<OrderItem>(),
      createMany: createMock<OrderItem[]>([]),
      update: createMock<OrderItem>(),
      delete: createMock<boolean>(true),
    },
    auditLog: {
      findById: createMock<AuditLog | null>(null),
      findByRestaurantId: createMock<{
        data: AuditLog[];
        meta: {
          total: number;
          page: number;
          limit: number;
          totalPages: number;
        };
      }>({ data: [], meta: { total: 0, page: 1, limit: 10, totalPages: 0 } }),
      create: createMock<AuditLog>(),
    },
    usageTrackingRepo: {
      findByRestaurantAndPeriod: createMock<UsageTracking | null>(null),
      getCurrentUsage: createMock<UsageTracking | null>(null),
      getHistoricalUsage: createMock<UsageTracking[]>([]),
      countHistoricalRecords: createMock<number>(0),
      upsert: createMock<UsageTracking>(),
      incrementOrderCount: createMock<void>(undefined),
      decrementOrdersCount: createMock<UsageTracking>(),
    },
    usageTracking: {
      checkQuota: createMock<void>(undefined),
      incrementOrdersCount: createMock<number>(1),
      decrementOrdersCount: createMock<number>(0),
      getCurrentUsage: createMock<{ ordersCount: number } | null>(null),
    },
    permissions: {
      require: createMock<void>(undefined),
      has: createMock<boolean>(true),
      ensureAdmin: createMock<void>(undefined),
      isAdmin: createMock<boolean>(false),
      ensureAuthenticated: createMock<string>("user_test"),
      ensureActiveOrganization: createMock<string>("org_test"),
    },
    audit: {
      log: createMock<void>(undefined),
      getInternalUserId: createMock<string | null>(null),
    },
    clerk: {
      users: {
        createUser: createMock<unknown>({}),
        updateUser: createMock<unknown>({}),
        deleteUser: createMock<unknown>({}),
      },
      organizations: {
        createOrganization: createMock<unknown>({}),
        updateOrganization: createMock<unknown>({}),
        deleteOrganization: createMock<unknown>({}),
        createOrganizationInvitation: createMock<unknown>({}),
        deleteOrganizationMembership: createMock<unknown>({}),
      },
    },
  };
}

// ============ Module Mocking Setup ============

let _mocks: TestMocks | null = null;

/**
 * Setup use case tests with module mocking.
 * Call this once at the top of your test file.
 *
 * @example
 * ```typescript
 * const t = setupUseCaseTest();
 *
 * test("my test", async () => {
 *   t.mock.restaurant.getActive.mockResolvedValue(restaurant);
 *   const { myUseCase } = await import("../../src/modules/...");
 *   await myUseCase(t.auth.admin(), data);
 * });
 * ```
 */
export function setupUseCaseTest() {
  // Create fresh mocks
  _mocks = createAllMocks();

  // Mock all modules
  mock.module("@/modules/tables/infra/table.repository", () => ({
    TableRepository: _mocks!.table,
  }));

  mock.module("@/modules/reservations/infra/reservation.repository", () => ({
    ReservationRepository: _mocks!.reservation,
  }));

  mock.module("@/modules/restaurants/infra/restaurant.repository", () => ({
    RestaurantRepository: _mocks!.restaurant,
  }));

  mock.module("@/modules/users/infra/user.repository", () => ({
    UserRepository: _mocks!.user,
  }));

  mock.module(
    "@/modules/menu-categories/infra/menu-category.repository",
    () => ({
      MenuCategoryRepository: _mocks!.menuCategory,
    }),
  );

  mock.module("@/modules/menu-items/infra/menu-item.repository", () => ({
    MenuItemRepository: _mocks!.menuItem,
  }));

  mock.module(
    "@/modules/restaurant-members/infra/restaurant-member.repository",
    () => ({
      RestaurantMemberRepository: _mocks!.restaurantMember,
    }),
  );

  mock.module("@/modules/qr-codes/infra/qr-code.repository", () => ({
    QRCodeRepository: _mocks!.qrCode,
  }));

  mock.module("@/modules/orders/infra/order.repository", () => ({
    OrderRepository: _mocks!.order,
  }));

  mock.module("@/modules/orders/infra/order-item.repository", () => ({
    OrderItemRepository: _mocks!.orderItem,
  }));

  mock.module("@/modules/audit-logs/infra/audit-log.repository", () => ({
    AuditLogRepository: _mocks!.auditLog,
  }));

  mock.module(
    "@/modules/usage-tracking/infra/usage-tracking.repository",
    () => ({
      UsageTrackingRepository: _mocks!.usageTrackingRepo,
    }),
  );

  mock.module("@/modules/usage-tracking/application", () => ({
    checkQuotaUseCase: _mocks!.usageTracking.checkQuota,
  }));

  mock.module("@/modules/shared/infra/usage-tracking.helper", () => ({
    incrementOrdersCount: _mocks!.usageTracking.incrementOrdersCount,
    decrementOrdersCount: _mocks!.usageTracking.decrementOrdersCount,
    getCurrentUsage: _mocks!.usageTracking.getCurrentUsage,
    getCurrentPeriod: () => {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, "0");
      return `${year}-${month}`;
    },
  }));

  mock.module("@/modules/menu-items/application", () => ({
    validateMenuItemsForOrderUseCase: async (
      restaurantId: string,
      items: { menuItemId: string; quantity: number }[],
    ) => {
      const menuItems = await _mocks!.menuItem.findByIds(
        items.map((i) => i.menuItemId),
      );
      const validatedItems = items.map((item, idx) => ({
        id: item.menuItemId,
        restaurantId,
        name: menuItems[idx]?.name ?? "Test Item",
        priceInCents: menuItems[idx]?.priceInCents ?? 1000,
        quantity: item.quantity,
        selectedOptions: null,
        notes: null,
      }));
      const totalInCents = validatedItems.reduce(
        (sum, i) => sum + i.priceInCents * i.quantity,
        0,
      );
      return { validatedItems, totalInCents };
    },
  }));

  mock.module("@/modules/shared/infra/restaurant.helper", () => ({
    getActiveRestaurant: _mocks!.restaurant.getActive,
  }));

  mock.module("@/modules/shared/infra/transaction.helper", () => ({
    executeInTransaction: async <T>(
      callback: (tx: any) => Promise<T>,
    ): Promise<T> => {
      // Execute callback directly without real transaction in tests
      // This simulates successful transaction behavior
      return await callback(null as any);
    },
  }));

  mock.module("@/modules/shared/infra/permissions", () => ({
    requirePermission: _mocks!.permissions.require,
    hasPermission: _mocks!.permissions.has,
    ensureAdmin: _mocks!.permissions.ensureAdmin,
    isAdmin: _mocks!.permissions.isAdmin,
    ensureAuthenticated: _mocks!.permissions.ensureAuthenticated,
    ensureActiveOrganization: _mocks!.permissions.ensureActiveOrganization,
  }));

  mock.module("@/modules/shared/infra/audit-logger", () => ({
    logAuditEvent: _mocks!.audit.log,
    getInternalUserId: _mocks!.audit.getInternalUserId,
  }));

  mock.module("@/modules/shared/infra/clerkClient", () => ({
    clerkClient: _mocks!.clerk,
  }));

  // Mock cross-module use case calls
  mock.module("@/modules/tables/application", () => ({
    validateTableOwnershipUseCase: async (
      tableId: string,
      restaurantId: string,
    ) => {
      const table = await _mocks!.table.findById(tableId);
      if (!table) throw new Error("Table not found");
      if (table.restaurantId !== restaurantId)
        throw new Error("Table does not belong to this restaurant");
      return table;
    },
    checkTableCapacityUseCase: async (
      tableId: string,
      _restaurantId: string,
      partySize: number,
    ) => {
      const table = await _mocks!.table.findById(tableId);
      if (!table) return false;
      return table.capacity >= partySize;
    },
    findAvailableTablesUseCase: async (
      restaurantId: string,
      partySize: number,
    ) => {
      const tables = await _mocks!.table.findByRestaurantIdPaginated(
        restaurantId,
        100,
        0,
      );
      return tables.filter(
        (t) => t.capacity >= partySize && t.status === "available",
      );
    },
  }));

  mock.module("@/modules/menu-categories/application", () => ({
    validateCategoryOwnershipUseCase: async (
      categoryId: string,
      restaurantId: string,
    ) => {
      const category = await _mocks!.menuCategory.findById(categoryId);
      if (!category) throw new Error("Menu category not found");
      if (category.restaurantId !== restaurantId)
        throw new Error("Menu category does not belong to this restaurant");
      return category;
    },
  }));

  mock.module(
    "@/modules/reservations/application/validate-reservation-ownership.use-case",
    () => ({
      validateReservationOwnershipUseCase: async (
        reservationId: string,
        restaurantId: string,
      ) => {
        const reservation = await _mocks!.reservation.findById(reservationId);
        if (!reservation) throw new Error("Reservation not found");
        if (reservation.restaurantId !== restaurantId)
          throw new Error("Reservation does not belong to this restaurant");
        return reservation;
      },
    }),
  );

  // Reset function
  const reset = () => {
    if (!_mocks) return;
    const clearRepo = (repo: Record<string, MockFn>) => {
      Object.values(repo).forEach((fn) => fn.mockClear?.());
    };
    clearRepo(_mocks.table as unknown as Record<string, MockFn>);
    clearRepo(_mocks.reservation as unknown as Record<string, MockFn>);
    clearRepo(_mocks.restaurant as unknown as Record<string, MockFn>);
    clearRepo(_mocks.user as unknown as Record<string, MockFn>);
    clearRepo(_mocks.menuCategory as unknown as Record<string, MockFn>);
    clearRepo(_mocks.menuItem as unknown as Record<string, MockFn>);
    clearRepo(_mocks.restaurantMember as unknown as Record<string, MockFn>);
    clearRepo(_mocks.qrCode as unknown as Record<string, MockFn>);
    clearRepo(_mocks.order as unknown as Record<string, MockFn>);
    clearRepo(_mocks.orderItem as unknown as Record<string, MockFn>);
    clearRepo(_mocks.auditLog as unknown as Record<string, MockFn>);
    clearRepo(_mocks.usageTrackingRepo as unknown as Record<string, MockFn>);
    clearRepo(_mocks.usageTracking as unknown as Record<string, MockFn>);
    clearRepo(_mocks.permissions as unknown as Record<string, MockFn>);
    clearRepo(_mocks.audit as unknown as Record<string, MockFn>);
    clearRepo(_mocks.clerk.users as unknown as Record<string, MockFn>);
    clearRepo(_mocks.clerk.organizations as unknown as Record<string, MockFn>);
  };

  return {
    mock: _mocks,
    auth,
    reset,
  };
}

// ============ Assertion Helpers ============

export const expect = {
  /** Check if mock was called */
  called: (fn: MockFn): boolean => fn.calls.length > 0,

  /** Check if mock was called N times */
  calledTimes: (fn: MockFn, n: number): boolean => fn.calls.length === n,

  /** Get last call arguments */
  lastCall: (fn: MockFn): unknown[] | undefined =>
    fn.calls[fn.calls.length - 1],

  /** Check if last call had specific argument at index */
  lastCallArg: <T>(fn: MockFn, index: number): T | undefined =>
    fn.calls[fn.calls.length - 1]?.[index] as T | undefined,
};

// ============ Export shortcuts ============

export { createMock };
export type { MockFn };
