import type { User } from "./user.entity";

export interface IUserRepository {
	// Create
	create(user: User): Promise<User>;

	// Read
	findById(id: string): Promise<User | null>;
	findByClerkUserId(clerkUserId: string): Promise<User | null>;
	findByEmail(email: string): Promise<User | null>;
	findByPhone(phone: string): Promise<User | null>;
	findAll(limit?: number, offset?: number): Promise<User[]>;

	// Update
	update(id: string, user: User): Promise<User>;

	// Delete
	delete(id: string): Promise<boolean>;
	deleteByClerkUserId(clerkUserId: string): Promise<boolean>;
}
