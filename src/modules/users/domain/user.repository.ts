import type { User } from "./user.entity";

export interface CreateUserInput {
	firstName: string;
	lastName: string;
	email: string;
	password?: string;
	skipPasswordRequirement?: boolean;
}

export interface IUserRepository {
	// Read
	findById(id: string): Promise<User | null>;
	findByClerkUserId(clerkUserId: string): Promise<User | null>;
	findByEmail(email: string): Promise<User | null>;
	findByPhone(phone: string): Promise<User | null>;
	findAll(limit?: number, offset?: number): Promise<User[]>;

	// Update
	update(id: string, user: Partial<User>): Promise<User>;
}
