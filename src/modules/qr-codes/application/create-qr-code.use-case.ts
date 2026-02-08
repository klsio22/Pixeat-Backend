import type { SessionAuthObject } from "elysia-clerk";
import { nanoid } from "nanoid";
import {
	getInternalUserId,
	logAuditEvent,
} from "@/modules/shared/infra/audit-logger";
import { ValidationError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { validateTableOwnershipUseCase } from "@/modules/tables/application";
import type { QRCode } from "../domain/qr-code.entity";
import { QRCodeRepository } from "../infra/qr-code.repository";
import type { CreateQRCodeInput } from "./qr-code.dto";

/**
 * Create QR Code Use Case
 *
 * Responsibilities:
 * 1. Validate authentication and permissions
 * 2. Fetch active restaurant
 * 3. Validate tableId ownership (if provided)
 * 4. Validate business rules (table must have tableId)
 * 5. Generate unique human-readable code (8 characters)
 * 6. Generate QR code URL
 * 7. Create QR code in database
 *
 * Business rules:
 * - Requires authentication and qrCodes.create permission
 * - type='table' must have tableId defined
 * - tableId must belong to restaurant
 * - code is 8-character alphanumeric uppercase (e.g., "A2B5C7D9", "X1Y2Z3W4")
 * - code is generated using nanoid for uniqueness and human-readability
 * - URL follows pattern: /menu/{slug}?qr={code}
 *
 * @param authContext Authentication context
 * @param data QR code data to be created
 * @returns Created QR code
 * @throws Error if validations fail
 */
export const createQRCodeUseCase = async (
	authContext: SessionAuthObject,
	data: CreateQRCodeInput,
): Promise<QRCode> => {
	// 1. Validar restaurante ativo
	const restaurant = await getActiveRestaurant(authContext);

	// 2. Validar permissões
	await requirePermission(authContext, restaurant.id, "qrCodes", "create");

	// 3. Validate business rules by type
	if (data.type === "table") {
		if (!data.tableId) {
			throw new ValidationError(
				"tableId é obrigatório para QR codes do tipo 'table'",
			);
		}

		// Validate that table belongs to restaurant
		await validateTableOwnershipUseCase(data.tableId, restaurant.id);

		// Check if active QR code already exists for this table
		const existingQRCode = await QRCodeRepository.findByTableId(data.tableId);
		if (existingQRCode?.isActive) {
			throw new Error(
				"An active QR code already exists for this table. Deactivate it before creating a new one.",
			);
		}
	}

	// 4. Generate human-readable unique code (8 characters, uppercase)
	const code = nanoid(8).toUpperCase();

	// 5. Gerar URL do QR code
	const url = `https://app.pixeat.com/menu/${restaurant.slug}?qr=${code}`;

	// 6. Criar QR code
	const qrCode = await QRCodeRepository.create({
		restaurantId: restaurant.id,
		tableId: data.tableId || null,
		code,
		type: data.type,
		url,
		imageUrl: null, // Geração de imagem pode ser implementada futuramente
		metadata: data.metadata || null,
		scanCount: 0,
		lastScannedAt: null,
		isActive: true,
		expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
	});

	// 7. Register creation audit log
	const internalUserId = await getInternalUserId(authContext);
	await logAuditEvent({
		restaurantId: restaurant.id,
		userId: internalUserId,
		action: "create",
		entityType: "qrCodes",
		entityId: qrCode.id,
		changes: {
			type: qrCode.type,
			tableId: qrCode.tableId,
			code: qrCode.code,
			url: qrCode.url,
			isActive: qrCode.isActive,
			expiresAt: qrCode.expiresAt,
			metadata: qrCode.metadata,
		},
	});

	return qrCode;
};
