import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import {
	canAccessUser,
	requireAdminPermissions,
} from "@/modules/shared/infra/permissions";
import { getUserUseCase } from "../application/get-user.use-case";
import { getUserByClerkIdUseCase } from "../application/get-user-by-clerk-id.use-case";
import { listUsersUseCase } from "../application/list-users.use-case";
import { updateUserProfileUseCase } from "../application/update-user-profile.use-case";
import { UpdateUserProfileDTO } from "../application/user.dto";
import { UserSchema } from "../domain/user.entity";

export const UserController = new Elysia({ prefix: "/users" })
	.use(authPlugin)
	.get(
		"/me",
		async ({ auth }) => {
			const { userId } = auth();

			if (!userId) {
				throw new Error("Authentication required");
			}

			// Buscar usuário pelo clerkUserId
			return await getUserByClerkIdUseCase(userId);
		},
		{
			response: UserSchema,
			detail: {
				tags: ["Users"],
				summary: "Get current user profile",
				description: "Returns authenticated user profile",
			},
		},
	)
	.patch(
		"/me",
		async ({ auth, body }) => {
			const { userId } = auth();

			if (!userId) {
				throw new Error("Authentication required");
			}

			try {
				// Buscar usuário pelo clerkUserId para obter o ID interno
				const user = await getUserByClerkIdUseCase(userId);
				return await updateUserProfileUseCase(user.id, body);
			} catch (updateError) {
				console.error("Error updating user profile:", updateError);
				throw updateError;
			}
		},
		{
			body: UpdateUserProfileDTO,
			response: UserSchema,
			detail: {
				tags: ["Users"],
				summary: "Update current user profile",
				description:
					"Updates user profile. clerkFields sync with Clerk API (Edge Function syncs back to DB), appFields update directly in DB",
			},
		},
	)
	.get(
		"/:id",
		async ({ params, auth }) => {
			const authData = auth();

			if (!authData.userId) {
				throw new Error("Authentication required");
			}

			// Verificar se pode acessar este usuário (admin ou próprios dados)
			const targetUser = await getUserUseCase(params.id);
			if (!canAccessUser(authData, targetUser.clerkUserId)) {
				throw new Error("Access denied: insufficient permissions");
			}

			return targetUser;
		},
		{
			params: t.Object({ id: t.String() }),
			response: UserSchema,
			detail: {
				tags: ["Users"],
				summary: "Get user by ID",
				description: "Admin only",
			},
		},
	)
	.get(
		"/clerk/:clerkUserId",
		async ({ params, auth }) => {
			const authData = auth();

			if (!authData.userId) {
				throw new Error("Authentication required");
			}

			// Verificar se pode acessar este usuário (admin ou próprios dados)
			if (!canAccessUser(authData, params.clerkUserId)) {
				throw new Error("Access denied: insufficient permissions");
			}

			return await getUserByClerkIdUseCase(params.clerkUserId);
		},
		{
			params: t.Object({ clerkUserId: t.String() }),
			response: UserSchema,
			detail: {
				tags: ["Users"],
				summary: "Get user by Clerk User ID",
			},
		},
	)
	.get(
		"/",
		async ({ auth }) => {
			const authData = auth();

			if (!authData.userId) {
				throw new Error("Authentication required");
			}

			// Verificar permissões administrativas
			requireAdminPermissions(authData);

			return await listUsersUseCase();
		},
		{
			response: t.Array(UserSchema),
			detail: {
				tags: ["Users"],
				summary: "List all users",
				description: "Admin only",
			},
		},
	);
