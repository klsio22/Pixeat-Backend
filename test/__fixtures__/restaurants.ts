/**
 * Fixtures de Restaurantes para Testes
 *
 * Dados de teste reutilizáveis para restaurantes
 */

export const restaurantFixtures = {
	validRestaurant: {
		name: "Test Restaurant",
		description: "A test restaurant",
		address: "123 Test Street",
		phone: "+5511999999999",
	},

	premiumRestaurant: {
		name: "Premium Restaurant",
		description: "A premium test restaurant",
		address: "456 Premium Avenue",
		phone: "+5511988888888",
		isPremium: true,
	},

	minimalRestaurant: {
		name: "Minimal Restaurant",
	},
};

export const invalidRestaurantData = {
	missingName: {
		description: "Restaurant without name",
	},
	emptyName: {
		name: "",
		description: "Restaurant with empty name",
	},
};
