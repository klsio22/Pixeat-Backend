/**
 * Fixtures de Usuários para Testes
 *
 * Dados de teste reutilizáveis para diferentes cenários
 */

export const userFixtures = {
	validUser: {
		firstName: "Test",
		lastName: "User",
		email: "test@example.com",
		phone: "+5511999999999",
		metadata: { role: "user" },
	},

	adminUser: {
		firstName: "Admin",
		lastName: "Test",
		email: "admin@example.com",
		phone: "+5511988888888",
		metadata: { role: "admin" },
	},

	managerUser: {
		firstName: "Manager",
		lastName: "Test",
		email: "manager@example.com",
		phone: "+5511977777777",
		metadata: { role: "manager" },
	},

	updateData: {
		appFields: {
			phone: "+5511987654321",
			metadata: { role: "manager" },
		},
		clerkFields: {
			firstName: "Johnny",
			lastName: "Doe Jr",
		},
	},
};

export const invalidUserData = {
	missingEmail: {
		firstName: "Test",
		lastName: "User",
	},
	invalidEmail: {
		firstName: "Test",
		lastName: "User",
		email: "invalid-email",
	},
};
