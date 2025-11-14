import { eq } from 'drizzle-orm';
import * as schema from '@/db/schema';
import type { User } from '../domain/user.entity';
import { IUserRepository } from '../domain/user.repository';
import { db } from '@/db/connection';

class UserRepositoryImpl implements IUserRepository {
  async findById(id: string): Promise<User | null> {
    const result = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, id))
      .limit(1);

    return result[0] ? this.toDomain(result[0]) : null;
  }

  async findByClerkUserId(clerkUserId: string): Promise<User | null> {
    const result = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.clerkUserId, clerkUserId))
      .limit(1);

    return result[0] ? this.toDomain(result[0]) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const result = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .limit(1);

    return result[0] ? this.toDomain(result[0]) : null;
  }

  async findAll(): Promise<User[]> {
    const result = await db.select().from(schema.users);
    return result.map(this.toDomain);
  }

  async create(data: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): Promise<User> {
    const result = await db
      .insert(schema.users)
      .values({
        clerkUserId: data.clerkUserId,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
        avatarUrl: data.avatarUrl,
        metadata: data.metadata || {},
      })
      .returning();

    return this.toDomain(result[0]);
  }

  async update(id: string, data: Partial<User>): Promise<User> {
    const { id: _id, createdAt, ...updatable } = data as any;
    const dbPayload = {
      ...updatable,
      updatedAt: new Date().toISOString(),
    };

    const result = await db
      .update(schema.users)
      .set(dbPayload)
      .where(eq(schema.users.id, id))
      .returning();

    if (!result[0]) {
      throw new Error('User not found');
    }

    return this.toDomain(result[0]);
  }

  async delete(id: string): Promise<void> {
    await db.delete(schema.users).where(eq(schema.users.id, id));
  }

  private toDomain(raw: any): User {
    return {
      id: raw.id,
      clerkUserId: raw.clerkUserId,
      firstName: raw.firstName,
      lastName: raw.lastName,
      email: raw.email,
      phone: raw.phone,
      avatarUrl: raw.avatarUrl,
      metadata: raw.metadata || {},
      createdAt: new Date(raw.createdAt),
      updatedAt: new Date(raw.updatedAt),
    };
  }
}

// Exporta instância singleton
export const UserRepository = new UserRepositoryImpl();