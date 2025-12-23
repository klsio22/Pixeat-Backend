import type { Table } from "./table.entity";

/**
 * Interface do repositório de Tables seguindo Domain-Driven Design
 * Define o contrato para persistência de mesas
 *
 * Operações essenciais para o MVP:
 * - Listar mesas de um restaurante (com filtros)
 * - Buscar mesa específica por ID
 * - Criar nova mesa
 * - Atualizar mesa existente
 * - Deletar mesa (soft delete)
 * - Buscar mesa por número (único por restaurante)
 * - Atualizar status da mesa
 */
export interface TableRepository {
	/**
	 * Lista mesas de um restaurante com paginação (apenas ativas)
	 * @param restaurantId ID do restaurante
	 * @param limit Quantidade de registros por página
	 * @param offset Deslocamento (página * limit)
	 * @param filters Filtros opcionais (status, zone)
	 * @returns Promise<Table[]>
	 */
	findByRestaurantIdPaginated(
		restaurantId: string,
		limit: number,
		offset: number,
		filters?: {
			status?: Table["status"];
			zone?: string;
		},
	): Promise<Table[]>;

	/**
	 * Busca mesa por ID (apenas se ativa)
	 * @param id ID da mesa
	 * @returns Promise<Table | null>
	 */
	findById(id: string): Promise<Table | null>;

	/**
	 * Busca mesa por ID e restaurantId (validação de propriedade)
	 * @param id ID da mesa
	 * @param restaurantId ID do restaurante
	 * @returns Promise<Table | null>
	 */
	findByIdAndRestaurantId(
		id: string,
		restaurantId: string,
	): Promise<Table | null>;

	/**
	 * Busca mesa por número dentro de um restaurante
	 * @param restaurantId ID do restaurante
	 * @param number Número da mesa
	 * @returns Promise<Table | null>
	 */
	findByRestaurantAndNumber(
		restaurantId: string,
		number: number,
	): Promise<Table | null>;

	/**
	 * Cria nova mesa
	 * @param data Dados da mesa
	 * @returns Promise<Table>
	 */
	create(data: Omit<Table, "id" | "createdAt" | "updatedAt">): Promise<Table>;

	/**
	 * Atualiza mesa existente
	 * @param id ID da mesa
	 * @param data Dados para atualização (parcial)
	 * @returns Promise<Table>
	 */
	update(
		id: string,
		data: Partial<Omit<Table, "id" | "restaurantId" | "createdAt">>,
	): Promise<Table>;

	/**
	 * Deleta mesa (soft delete - marca isActive como false)
	 * @param id ID da mesa
	 * @returns Promise<boolean>
	 */
	delete(id: string): Promise<boolean>;

	/**
	 * Atualiza apenas o status da mesa
	 * @param id ID da mesa
	 * @param status Novo status
	 * @returns Promise<Table>
	 */
	updateStatus(id: string, status: Table["status"]): Promise<Table>;

	/**
	 * Conta total de mesas ativas de um restaurante
	 * @param restaurantId ID do restaurante
	 * @param filters Filtros opcionais
	 * @returns Promise<number>
	 */
	countByRestaurantId(
		restaurantId: string,
		filters?: {
			status?: Table["status"];
		},
	): Promise<number>;
}
