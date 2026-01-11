import type { SessionAuthObject } from "elysia-clerk";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { TableRepository } from "@/modules/tables/infra/table.repository";
import type { Table } from "../domain/table.entity";
import type { CreateTableInput } from "./table.dto";

/**
 * Use case para criar uma nova mesa
 *
 * Este use case é responsável por:
 * 1. Validar organização ativa e buscar restaurante (via helper shared)
 * 2. Verificar permissão granular para criar mesas
 * 3. Validar que o número da mesa é único no restaurante
 * 4. Criar a mesa no banco de dados
 *
 * Regras de negócio:
 * - Número da mesa deve ser único por restaurante (constraint no DB)
 * - Capacidade mínima de 1 pessoa
 * - Status padrão é "available"
 * - Mesa é criada como ativa (isActive = true)
 *
 * @param authContext Contexto de autenticação com orgId
 * @param data Dados da mesa a ser criada
 * @returns Promise<Table> Mesa criada
 * @throws OrganizationError se não houver organização ativa
 * @throws NotFoundError se restaurante não for encontrado
 * @throws Error se número da mesa já existir
 */
export const createTableUseCase = async (
	authContext: SessionAuthObject,
	data: CreateTableInput,
): Promise<Table> => {
	// Validar organização ativa e buscar restaurante (helper compartilhado)
	const restaurant = await getActiveRestaurant(authContext);

	// Verificar permissão para criar mesas
	await requirePermission(authContext, restaurant.id, "tables", "create");

	// Verificar se já existe mesa com esse número no restaurante
	const existingTable = await TableRepository.findByRestaurantAndNumber(
		restaurant.id,
		data.number,
	);

	if (existingTable) {
		throw new Error(
			`Table number ${data.number} already exists in this restaurant`,
		);
	}

	// Criar mesa
	const table = await TableRepository.create({
		restaurantId: restaurant.id,
		number: data.number,
		capacity: data.capacity,
		status: data.status ?? "available",
		location: data.location ?? null,
		isActive: true,
	});

	// Registrar auditoria de criação
	await logAuditEvent({
		restaurantId: restaurant.id,
		userId: authContext.userId,
		action: "create",
		entityType: "tables",
		entityId: table.id,
		changes: {
			number: table.number,
			capacity: table.capacity,
			status: table.status,
			location: table.location,
		},
	});

	return table;
};
