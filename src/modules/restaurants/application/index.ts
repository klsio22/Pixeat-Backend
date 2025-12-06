/**
 * Exports para Restaurants Use Cases
 *
 * Use cases organizados por responsabilidade:
 * - Read: Operações de leitura permitidas no backend
 * - Update: Operações de atualização permitidas no backend
 * - Clerk Sync: Operações usadas APENAS para testes (produção usa webhooks)
 */

// ========== CLERK SYNC (Apenas Testes) ==========
export { createRestaurantFromClerkUseCase } from "./create-restaurant-from-clerk.use-case";
export {
	type DeleteRestaurantFromClerkInput,
	deleteRestaurantFromClerkUseCase,
} from "./delete-restaurant-from-clerk.use-case";

// ========== READ OPERATIONS (Produção) ==========
export { getRestaurantByClerkOrgIdUseCase } from "./get-restaurant-by-clerk-org-id.use-case";
// ========== DTOs ==========
export * from "./restaurant.dto";
// ========== UPDATE OPERATIONS (Produção) ==========
export { updateRestaurantUseCase } from "./update-restaurant.use-case";
