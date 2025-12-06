import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import {
	AuthenticationError,
	NotFoundError,
} from "@/modules/shared/infra/errors";
import { requireAuth } from "@/modules/shared/infra/validation.middleware";
import { getUserByClerkIdUseCase } from "../application/get-user-by-clerk-id.use-case";
import { updateUserProfileUseCase } from "../application/update-user-profile.use-case";
import { UpdateUserProfileDTO } from "../application/user.dto";
import { UserSchema } from "../domain/user.entity";

/**
 * User Controller - MVP Version
 *
 * Rotas essenciais para o MVP:
 * - GET /users/me - Perfil do usuário autenticado
 * - PATCH /users/me - Atualizar perfil do usuário autenticado
 *
 * Rotas desabilitadas temporariamente que serão usadas para um dashboard administrativo para devs futuramente:
 * - GET /users/:id - Buscar usuário por ID interno
 * - GET /users/clerk/:clerkUserId - Buscar usuário por Clerk ID
 * - GET /users - Listar todos os usuários (admin)
 */
export const UserController = new Elysia({ prefix: "/users" })
	.use(authPlugin)
	// ✅ MVP - Rota essencial: Obter perfil do usuário autenticado
	.get(
		"/me",
		async ({ auth, set }) => {
			try {
				// Validar autenticação
				const { userId } = requireAuth({ auth, set });

				// Buscar usuário pelo clerkUserId
				const user = await getUserByClerkIdUseCase(userId);

				if (!user) {
					throw new NotFoundError("User");
				}

				return user;
			} catch (error) {
				if (error instanceof AuthenticationError) {
					set.status = 401;
					return { message: error.message };
				}
				if (error instanceof NotFoundError) {
					set.status = 404;
					return { message: error.message };
				}
				throw error;
			}
		},
		{
			response: {
				200: UserSchema,
				401: t.Object({
					message: t.String({ example: "Authentication required" }),
				}),
				404: t.Object({
					message: t.String({ example: "User not found" }),
				}),
			},
			detail: {
				tags: ["Users"],
				summary: "Get current user profile",
				description: "Returns authenticated user profile",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Rota essencial: Atualizar perfil do usuário autenticado
	.patch(
		"/me",
		async ({ auth, body, set }) => {
			try {
				// Validar autenticação
				const { userId } = requireAuth({ auth, set });

				// Buscar usuário pelo clerkUserId para obter o ID interno
				const user = await getUserByClerkIdUseCase(userId);

				if (!user) {
					throw new NotFoundError("User");
				}

				// Atualizar perfil
				return await updateUserProfileUseCase(user.id, body);
			} catch (error) {
				if (error instanceof AuthenticationError) {
					set.status = 401;
					return { message: error.message };
				}
				if (error instanceof NotFoundError) {
					set.status = 404;
					return { message: error.message };
				}
				console.error("Error updating user profile:", error);
				throw error;
			}
		},
		{
			body: UpdateUserProfileDTO,
			response: {
				200: UserSchema,
				400: t.Object({
					message: t.String({ example: "Invalid phone number format" }),
				}),
				401: t.Object({
					message: t.String({ example: "Authentication required" }),
				}),
				404: t.Object({
					message: t.String({ example: "User not found" }),
				}),
			},
			detail: {
				tags: ["Users"],
				summary: "Update current user profile",
				description:
					"Updates the authenticated user's profile information. Supports updating both Clerk fields (synchronized via Clerk API and webhook) and application-specific fields (updated directly in database). Phone numbers must be in valid Brazilian format.",
				security: [{ bearerAuth: [] }],
				responses: {
					200: {
						description: "Profile updated successfully",
					},
					400: {
						description:
							"Bad request - Invalid data format or validation error",
					},
					401: {
						description:
							"Unauthorized - Invalid or missing authentication token",
					},
					404: {
						description: "User not found in database",
					},
				},
			},
		},
	);
