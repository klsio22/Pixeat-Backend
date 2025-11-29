/**
 * Exports para Users Use Cases
 *
 * Use cases organizados por responsabilidade:
 * - Create: Criação de usuários via Clerk SDK
 * - Read: Operações de leitura
 * - Update: Atualização de perfil
 * - Delete: Remoção de usuários via Clerk SDK
 */

// ========== CREATE OPERATIONS (Clerk SDK) ==========
export { createUserFromClerkUseCase } from "./create-user-from-clerk.use-case";
// ========== DELETE OPERATIONS (Clerk SDK) ==========
export type { DeleteUserFromClerkInput } from "./delete-user-from-clerk.use-case";
export { deleteUserFromClerkUseCase } from "./delete-user-from-clerk.use-case";
// ========== READ OPERATIONS ==========
export { getUserUseCase } from "./get-user.use-case";
export { getUserByClerkIdUseCase } from "./get-user-by-clerk-id.use-case";
export { getUserByEmailUseCase } from "./get-user-by-email.use-case";
export { listUsersUseCase } from "./list-users.use-case";

// ========== UPDATE OPERATIONS ==========
export { updateUserProfileUseCase } from "./update-user-profile.use-case";

// ========== DTOs ==========
export type { UpdateUserProfileInput } from "./user.dto";
export { UpdateUserProfileDTO } from "./user.dto";
