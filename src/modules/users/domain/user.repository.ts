import type { User } from './user.entity';

export interface IUserRepository {
  // Leitura
  findById(id: string): Promise<User | null>;
  findByClerkUserId(clerkUserId: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findAll(): Promise<User[]>;

  // Atualização (apenas campos do app)
  update(id: string, data: Partial<User>): Promise<User>;
}