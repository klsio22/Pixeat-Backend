import type { SQL } from "drizzle-orm";
import { eq } from "drizzle-orm";
import { db } from "@/db/connection";
import { users } from "@/schemas/users";
import type { User } from "../domain/user.entity";
import type { IUserRepository } from "../domain/user.repository";

class UserRepositoryImpl implements IUserRepository {
	private async findOneBy(whereClause: SQL): Promise<User | null> {
		const result = (await db
			.select()
			.from(users)
			.where(whereClause)
			.limit(1)) as User[];
		return result?.[0] ?? null;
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
}

export const UserRepository = new UserRepositoryImpl();
