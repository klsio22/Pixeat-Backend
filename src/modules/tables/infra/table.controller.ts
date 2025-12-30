import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import {
	AuthenticationError,
	NotFoundError,
	OrganizationError,
} from "@/modules/shared/infra/errors";
import {
	CreateTableDTO,
	createTableUseCase,
	deleteTableUseCase,
	getTableByIdUseCase,
	listTablesUseCase,
	UpdateTableDTO,
	updateTableUseCase,
} from "../application";
import { TableEntity } from "../domain/table.entity";

/**
 * Table Controller - MVP Version
 *
 * Rotas essenciais para o MVP:
 * - GET /tables - Listar mesas do restaurante ativo (com paginação e filtros)
 * - GET /tables/:id - Obter detalhes de uma mesa específica
 * - POST /tables - Criar nova mesa
 * - PATCH /tables/:id - Atualizar mesa
 * - DELETE /tables/:id - Deletar mesa (soft delete)
 */
export const TableController = new Elysia({ prefix: "/tables" })
	.use(authPlugin)
	// ✅ MVP - Rota essencial: Listar mesas do restaurante ativo (com paginação e filtros)
	.get(
		"/",
		async ({ auth, set, query }) => {
			try {
				const page = query.page ?? 1;
				const limit = query.limit ?? 10;

				// Extrair filtros
				const filters: {
					status?: "available" | "occupied" | "reserved" | "maintenance";
					zone?: string;
				} = {};

				if (query.status) filters.status = query.status;
				if (query.zone) filters.zone = query.zone;

				// Listar mesas com paginação e filtros
				return await listTablesUseCase(
					auth(),
					{ page, limit },
					Object.keys(filters).length > 0 ? filters : undefined,
				);
			} catch (error) {
				if (error instanceof AuthenticationError) {
					set.status = 401;
					return { message: error.message };
				}
				if (error instanceof OrganizationError) {
					set.status = 400;
					return { message: error.message };
				}
				if (error instanceof NotFoundError) {
					set.status = 404;
					return { message: error.message };
				}
				console.error("Error listing tables:", error);
				throw error;
			}
		},
		{
			query: t.Object({
				page: t.Optional(t.Number({ minimum: 1, default: 1 })),
				limit: t.Optional(t.Number({ minimum: 1, maximum: 100, default: 10 })),
				status: t.Optional(
					t.Union([
						t.Literal("available"),
						t.Literal("occupied"),
						t.Literal("reserved"),
						t.Literal("maintenance"),
					]),
				),
				zone: t.Optional(t.String()),
			}),
			response: {
				200: t.Object({
					data: t.Array(TableEntity),
					meta: t.Object({
						total: t.Number(),
						page: t.Number(),
						limit: t.Number(),
						totalPages: t.Number(),
					}),
				}),
				400: t.Object({ message: t.String() }),
				401: t.Object({ message: t.String() }),
				404: t.Object({ message: t.String() }),
			},
			detail: {
				tags: ["Tables"],
				summary: "List restaurant tables (paginated with filters)",
				description:
					"Returns paginated tables of the currently active restaurant. Query parameters: 'page' (default: 1), 'limit' (default: 10, max: 100). Optional filters: 'status' (available/occupied/reserved/maintenance), 'zone' (location zone).",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Rota essencial: Obter detalhes de uma mesa específica
	.get(
		"/:id",
		async ({ auth, params, set }) => {
			try {
				return await getTableByIdUseCase(auth(), params.id);
			} catch (error) {
				if (error instanceof AuthenticationError) {
					set.status = 401;
					return { message: error.message };
				}
				if (error instanceof OrganizationError) {
					set.status = 400;
					return { message: error.message };
				}
				if (error instanceof NotFoundError) {
					set.status = 404;
					return { message: error.message };
				}
				console.error("Error fetching table:", error);
				throw error;
			}
		},
		{
			params: t.Object({
				id: t.String({ format: "uuid" }),
			}),
			response: {
				200: TableEntity,
				400: t.Object({ message: t.String() }),
				401: t.Object({ message: t.String() }),
				404: t.Object({ message: t.String() }),
			},
			detail: {
				tags: ["Tables"],
				summary: "Get table details",
				description: "Returns details of a specific table from the restaurant.",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Rota essencial: Criar nova mesa
	.post(
		"/",
		async ({ auth, body, set }) => {
			try {
				const table = await createTableUseCase(auth(), body);
				return table;
			} catch (error) {
				if (error instanceof AuthenticationError) {
					set.status = 401;
					return { message: error.message };
				}
				if (error instanceof OrganizationError) {
					set.status = 400;
					return { message: error.message };
				}
				if (error instanceof NotFoundError) {
					set.status = 404;
					return { message: error.message };
				}
				if (
					error instanceof Error &&
					error.message.includes("already exists")
				) {
					set.status = 409;
					return { message: error.message };
				}
				console.error("Error creating table:", error);
				throw error;
			}
		},
		{
			body: CreateTableDTO,
			response: {
				200: TableEntity,
				400: t.Object({ message: t.String() }),
				401: t.Object({ message: t.String() }),
				404: t.Object({ message: t.String() }),
				409: t.Object({ message: t.String() }),
			},
			detail: {
				tags: ["Tables"],
				summary: "Create new table",
				description:
					"Creates a new table in the restaurant. Table number must be unique within the restaurant.",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Rota essencial: Atualizar mesa
	.patch(
		"/:id",
		async ({ auth, params, body, set }) => {
			try {
				const table = await updateTableUseCase(auth(), params.id, body);
				return table;
			} catch (error) {
				if (error instanceof AuthenticationError) {
					set.status = 401;
					return { message: error.message };
				}
				if (error instanceof OrganizationError) {
					set.status = 400;
					return { message: error.message };
				}
				if (error instanceof NotFoundError) {
					set.status = 404;
					return { message: error.message };
				}
				if (
					error instanceof Error &&
					error.message.includes("already exists")
				) {
					set.status = 409;
					return { message: error.message };
				}
				console.error("Error updating table:", error);
				throw error;
			}
		},
		{
			params: t.Object({
				id: t.String({ format: "uuid" }),
			}),
			body: UpdateTableDTO,
			response: {
				200: TableEntity,
				400: t.Object({ message: t.String() }),
				401: t.Object({ message: t.String() }),
				404: t.Object({ message: t.String() }),
				409: t.Object({ message: t.String() }),
			},
			detail: {
				tags: ["Tables"],
				summary: "Update table",
				description: "Updates a table's information.",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Rota essencial: Deletar mesa (soft delete)
	.delete(
		"/:id",
		async ({ auth, params, set }) => {
			try {
				await deleteTableUseCase(auth(), params.id);
				return { message: "Table deleted successfully" };
			} catch (error) {
				if (error instanceof AuthenticationError) {
					set.status = 401;
					return { message: error.message };
				}
				if (error instanceof OrganizationError) {
					set.status = 400;
					return { message: error.message };
				}
				if (error instanceof NotFoundError) {
					set.status = 404;
					return { message: error.message };
				}
				console.error("Error deleting table:", error);
				throw error;
			}
		},
		{
			params: t.Object({
				id: t.String({ format: "uuid" }),
			}),
			response: {
				200: t.Object({ message: t.String() }),
				400: t.Object({ message: t.String() }),
				401: t.Object({ message: t.String() }),
				404: t.Object({ message: t.String() }),
			},
			detail: {
				tags: ["Tables"],
				summary: "Delete table",
				description:
					"Soft deletes a table (sets isActive to false). The table data is preserved in the database.",
				security: [{ bearerAuth: [] }],
			},
		},
	);
