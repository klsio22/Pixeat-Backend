/**
 * Test Helpers Index
 *
 * Centralized exports for all test utilities.
 *
 * @example Using streamlined test utilities (RECOMMENDED)
 * ```typescript
 * import { setupUseCaseTest, f, auth } from "../../helpers/test-utils";
 *
 * const t = setupUseCaseTest();
 *
 * describe("myUseCase", () => {
 *   beforeEach(() => t.reset());
 *
 *   test("creates entity", async () => {
 *     const restaurant = f.restaurant();
 *     t.mock.restaurant.findById.mockResolvedValue(restaurant);
 *
 *     const { myUseCase } = await import("../../src/modules/.../my.use-case");
 *     const result = await myUseCase(t.auth.admin(), data);
 *
 *     expect(result).toBeDefined();
 *   });
 * });
 * ```
 */

// ============ Streamlined Test Utilities (V2) ============
export {
	setupUseCaseTest,
	f,
	auth,
	createMock,
	expect as expectHelpers,
	type TestMocks,
	type MockFn,
} from "./test-utils";

// ============ Database Transaction ============
export {
	getTestConnection,
	getTestDb,
	closeTestConnection,
	createTestTransaction,
	rollbackTransaction,
	releaseTransaction,
	withTransaction,
	withNestedTransaction,
	createTransactionManager,
	seedTestData,
	createSeeder,
	cleanupTables,
	resetSequences,
	type TestTransaction,
	type TransactionOptions,
	type PostgresJsDatabase,
} from "./db-transaction";

// ============ Auth Helpers ============
export {
	getTestUserId,
	getTestOrgId,
	createMockAuthContext,
} from "./auth.helper";

// ============ Test Client ============
export {
	TestClient,
	FAKE_UUID,
	randomNumber,
	type PaginationMeta,
	type PaginatedResponse,
	type ErrorResponse,
	type DeleteResponse,
} from "./test-client";
