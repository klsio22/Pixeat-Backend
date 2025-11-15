import Elysia, { t } from "elysia";
import { getUserByClerkIdUseCase } from "../application/get-user-by-clerk-id.use-case";
import { getUserUseCase } from "../application/get-user.use-case";
import { listUsersUseCase } from "../application/list-users.use-case";
import { updateUserProfileUseCase } from "../application/update-user-profile.use-case";
import { UpdateUserProfileDTO } from "../application/user.dto";
import { UserSchema } from "../domain/user.entity";

export const UserController = new Elysia({ prefix: '/users' })
    .get(
        '/me',
        async ({ user }: any) => {
            return await getUserUseCase(user.id);
        },
        {
            response: UserSchema,
            detail: {
                tags: ['Users'],
                summary: 'Get current user profile',
                description: 'Returns authenticated user profile',
            },
        }
    )
    .patch(
        '/me',
        async ({ user, body }: any) => {
            return await updateUserProfileUseCase(user.id, body);
        },
        {
            body: UpdateUserProfileDTO,
            response: UserSchema,
            detail: {
                tags: ['Users'],
                summary: 'Update current user profile',
                description: 'Updates user profile. clerkFields sync with Clerk API (Edge Function syncs back to DB), appFields update directly in DB',
            },
        }
    )
    .get(
        '/:id',
        async ({ params }: { params: { id: string } }) => {
            return await getUserUseCase(params.id);
        },
        {
            params: t.Object({ id: t.String() }),
            response: UserSchema,
            detail: {
                tags: ['Users'],
                summary: 'Get user by ID',
                description: 'Admin only',
            },
        }
    )
    .get(
        '/clerk/:clerkUserId',
        async ({ params }: { params: { clerkUserId: string } }) => {
            return await getUserByClerkIdUseCase(params.clerkUserId);
        },
        {
            params: t.Object({ clerkUserId: t.String() }),
            response: UserSchema,
            detail: {
                tags: ['Users'],
                summary: 'Get user by Clerk User ID',
            },
        }
    )
    .get(
        '/',
        async () => {
            return await listUsersUseCase();
        },
        {
            response: t.Array(UserSchema),
            detail: {
                tags: ['Users'],
                summary: 'List all users',
                description: 'Admin only',
            },
        }
    );