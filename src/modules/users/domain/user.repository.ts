import { User } from "./user.entity";

export interface IUserRepository {
  findById(id: string): Promise<User | null>;
  findByClerkUserId(clerkUserId: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findAll(): Promise<User[]>;
  create(data: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): Promise<User>;
  update(id: string, data: Partial<User>): Promise<User>;
  delete(id: string): Promise<void>;
}