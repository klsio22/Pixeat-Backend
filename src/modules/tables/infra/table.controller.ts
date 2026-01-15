import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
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
 * Essential routes for MVP:
 * - GET /tables - List active restaurant tables
 * - GET /tables/:id - Get specific table details
 * - POST /tables - Create new table
 * - PATCH /tables/:id - Update table
 * - DELETE /tables/:id - Delete table (hard delete)
 */
export const TableController = new Elysia({ prefix: "/tables" })
	.use(authPlugin)
	// ✅ MVP - Essential route: List active restaurant tables (with pagination and filters)
	.get(
		"/",
		async ({ auth, query }) => {
			const page = query.page ?? 1;
			const limit = query.limit ?? 10;

			// Extract filters
			const filters: {
				status?: "available" | "occupied" | "reserved" | "maintenance";
				zone?: string;
			} = {};

			if (query.status) filters.status = query.status;
			if (query.zone) filters.zone = query.zone;

			// List tables with pagination and filters
			return await listTablesUseCase(
				auth(),
				{ page, limit },
				Object.keys(filters).length > 0 ? filters : undefined,
			);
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
				tags: ["Table"],
				summary: "List restaurant tables (paginated with filters)",
				description:
					"Returns paginated tables of the currently active restaurant. Query parameters: 'page' (default: 1), 'limit' (default: 10, max: 100). Optional filters: 'status' (available/occupied/reserved/maintenance), 'zone' (location zone).",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Essential route: Get specific table details
	.get(
		"/:id",
		async ({ auth, params }) => {
			return await getTableByIdUseCase(auth(), params.id);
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
				tags: ["Table"],
				summary: "Get table details",
				description: "Returns details of a specific table from the restaurant.",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Essential route: Create new table
	.post(
		"/",
		async ({ auth, body }) => {
			return await createTableUseCase(auth(), body);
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
				tags: ["Table"],
				summary: "Create new table",
				description:
					"Creates a new table in the restaurant. Table number must be unique within the restaurant.",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Essential route: Update table
	.patch(
		"/:id",
		async ({ auth, params, body }) => {
			return await updateTableUseCase(auth(), params.id, body);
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
				tags: ["Table"],
				summary: "Update table",
				description: "Updates a table's information.",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Essential route: Delete table
	.delete(
		"/:id",
		async ({ auth, params }) => {
			await deleteTableUseCase(auth(), params.id);
			return { message: "Table deleted successfully" };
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
				tags: ["Table"],
				summary: "Delete table",
				description:
					"Permanently deletes a table from the database.",
				security: [{ bearerAuth: [] }],
			},
		},
	);
