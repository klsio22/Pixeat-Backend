/**
 * Mock do Clerk para Testes
 *
 * Simula o comportamento do Clerk em testes unitários
 */

import { jest } from "bun:test";

export const mockClerkClient = {
	users: {
		createUser: jest.fn().mockResolvedValue({
			id: "user_mock_id",
			firstName: "Mock",
			lastName: "User",
			emailAddresses: [{ emailAddress: "mock@example.com" }],
		}),

		updateUser: jest.fn().mockResolvedValue({
			id: "user_mock_id",
			firstName: "Updated",
			lastName: "User",
		}),

		deleteUser: jest.fn().mockResolvedValue({ deleted: true }),

		getUser: jest.fn().mockResolvedValue({
			id: "user_mock_id",
			firstName: "Mock",
			lastName: "User",
			emailAddresses: [{ emailAddress: "mock@example.com" }],
		}),
	},

	organizations: {
		createOrganization: jest.fn().mockResolvedValue({
			id: "org_mock_id",
			name: "Mock Organization",
		}),

		updateOrganization: jest.fn().mockResolvedValue({
			id: "org_mock_id",
			name: "Updated Organization",
		}),

		deleteOrganization: jest.fn().mockResolvedValue({ deleted: true }),
	},
};

export const mockClerkWebhook = (type: string, data: any) => {
	return {
		type,
		data,
		object: "event",
		timestamp: Date.now(),
	};
};

export const mockAuthContext = {
	auth: () => ({
		userId: "user_mock_id",
		sessionId: "session_mock_id",
		orgId: "org_mock_id",
	}),
};
