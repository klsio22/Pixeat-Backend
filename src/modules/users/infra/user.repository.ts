import { eq } from "drizzle-orm";
import { db } from "@/db/connection";
import { users } from "@/schemas/users";
import type { User } from "../domain/user.entity";
import type { IUserRepository } from "../domain/user.repository";

class UserRepositoryImpl implements IUserRepository {
  async findById(id: string): Promise<User | null> {
    const result = await db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    return result[0] ? this.toDomain(result[0]) : null;
  }

  async findByClerkUserId(clerkUserId: string): Promise<User | null> {
    const result = await db
      .select()
      .from(users)
      .where(eq(users.clerkUserId, clerkUserId))
      .limit(1);

    return result[0] ? this.toDomain(result[0]) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const result = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    return result[0] ? this.toDomain(result[0]) : null;
  }

  async findAll(): Promise<User[]> {
    const result = await db.select().from(users);
    return result.map(this.toDomain);
  }

  async update(id: string, data: Partial<User>): Promise<User> {
    const payload: Record<string, any> = {
      ...data,
      updatedAt: new Date().toISOString(),
    };

    if (payload.createdAt instanceof Date) {
      payload.createdAt = payload.createdAt.toISOString();
    }

    const result = await db
      .update(users)
      .set(payload)
      .where(eq(users.id, id))
      .returning();

    if (!result[0]) {
      throw new Error("User not found");
    }

    return this.toDomain(result[0]);
  }

  private toDomain(raw: any): User {
    return {
      id: raw.id,
      clerkUserId: raw.clerkUserId,
      firstName: raw.firstName,
      lastName: raw.lastName,
      email: raw.email,
      avatarUrl: raw.avatarUrl,
      phone: raw.phone,
      metadata: raw.metadata || {},
      createdAt: new Date(raw.createdAt),
      updatedAt: new Date(raw.updatedAt),
    };
  }
}

export const UserRepository = new UserRepositoryImpl();
