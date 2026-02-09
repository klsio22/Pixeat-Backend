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

// ============ Auth Helpers ============
export {
	createMockAuthContext,
	getTestOrgId,
	getTestUserId,
} from "./auth.helper";

// ============ Database Transaction ============
export { runInTestTransaction } from "./db-transaction";
// ============ Streamlined Test Utilities (V2) ============
export {
	auth,
	createMock,
	expect as expectHelpers,
	f,
	type MockFn,
	setupUseCaseTest,
	type TestMocks,
} from "./test-utils";
