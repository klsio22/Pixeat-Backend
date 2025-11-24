import type { SQL } from "drizzle-orm";
import { eq } from "drizzle-orm";
import { db } from "@/db/connection";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { users } from "@/schemas/users";
import type { User } from "../domain/user.entity";
import type {
	CreateUserInput,
	IUserRepository,
} from "../domain/user.repository";

class UserRepositoryImpl implements IUserRepository {
	private async findOneBy(whereClause: SQL): Promise<User | null> {
		const result = (await db
			.select()
			.from(users)
			.where(whereClause)
			.limit(1)) as User[];
		return result?.[0] ?? null;
	}

	async create(data: CreateUserInput): Promise<User> {
		// Cria usuário via Clerk SDK - o webhook sincronizará no DB assincronamente
		try {
			const clerkUserData: Record<string, unknown> = {
				emailAddress: [data.email],
				firstName: data.firstName,
				lastName: data.lastName,
			};

			// Add password or skip requirement based on input
			if (data.skipPasswordRequirement) {
				clerkUserData.skipPasswordRequirement = true;
			} else if (data.password) {
				clerkUserData.password = data.password;
			} else {
				throw new Error(
					"Either password or skipPasswordRequirement must be provided",
				);
			}

			const clerkUser = await clerkClient.users.createUser(clerkUserData);

			// Retorna um User parcial com os dados do Clerk
			// O webhook irá inserir/atualizar o registro completo no DB
			return {
				id: clerkUser.id, // temporariamente usando clerkId como id
				clerkUserId: clerkUser.id,
				firstName: clerkUser.firstName ?? data.firstName,
				lastName: clerkUser.lastName ?? data.lastName,
				email: clerkUser.emailAddresses[0]?.emailAddress ?? data.email,
				avatarUrl: clerkUser.imageUrl,
				phone: clerkUser.phoneNumbers[0]?.phoneNumber,
				metadata: {},
				createdAt: new Date(clerkUser.createdAt),
				updatedAt: new Date(clerkUser.updatedAt),
			} as User;
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			throw new Error(`Failed to create user via Clerk: ${message}`);
		}
	}

	async findById(id: string): Promise<User | null> {
		return this.findOneBy(eq(users.id, id));
	}

	async findByClerkUserId(clerkUserId: string): Promise<User | null> {
		return this.findOneBy(eq(users.clerkUserId, clerkUserId));
	}

	async findByEmail(email: string): Promise<User | null> {
		return this.findOneBy(eq(users.email, email));
	}

	async findAll(limit?: number, offset?: number): Promise<User[]> {
		let result: User[];
		if (typeof limit === "number" && typeof offset === "number") {
			result = (await db
				.select()
				.from(users)
				.limit(limit)
				.offset(offset)) as User[];
		} else if (typeof limit === "number") {
			result = (await db.select().from(users).limit(limit)) as User[];
		} else if (typeof offset === "number") {
			result = (await db.select().from(users).offset(offset)) as User[];
		} else {
			result = (await db.select().from(users)) as User[];
		}

		return result;
	}

	async update(id: string, data: Partial<User>): Promise<User> {
		// prepare DB payload converting Date -> ISO string where driver expects string
		const dbPayload: Record<string, unknown> = { ...data };
		if (data.updatedAt instanceof Date)
			dbPayload.updated_at = data.updatedAt.toISOString();
		else dbPayload.updated_at = new Date().toISOString();

		// if createdAt provided as Date, convert to ISO as well
		if (data.createdAt instanceof Date)
			dbPayload.created_at = data.createdAt.toISOString();

		const result = await db
			.update(users)
			.set(dbPayload)
			.where(eq(users.id, id))
			.returning();

		if (!result || !result[0]) {
			throw new Error("User not found");
		}

		return result[0] as User;
	}

	async findByPhone(phone: string): Promise<User | null> {
		return this.findOneBy(eq(users.phone, phone));
	}

	async delete(id: string): Promise<boolean> {
		// Busca usuário pelo ID para obter clerkUserId
		const user = await this.findById(id);
		if (!user) return false;

		// Deleta via Clerk SDK - o webhook removerá do DB assincronamente
		try {
			await clerkClient.users.deleteUser(user.clerkUserId);
			return true;
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			throw new Error(`Failed to delete user via Clerk: ${message}`);
		}
	}

	async deleteByClerkUserId(clerkUserId: string): Promise<boolean> {
		// Deleta via Clerk SDK - o webhook removerá do DB assincronamente
		try {
			await clerkClient.users.deleteUser(clerkUserId);
			return true;
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			throw new Error(`Failed to delete user via Clerk: ${message}`);
		}
	}
}

export const UserRepository = new UserRepositoryImpl();
