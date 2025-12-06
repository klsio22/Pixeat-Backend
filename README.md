# Pixeat Backend

A modern B2B SaaS backend for restaurant management built with Clean Architecture principles, featuring multi-tenant support, role-based access control (RBAC), and granular permissions.

## 🚀 Tech Stack

- **Runtime**: [Bun](https://bun.sh) v1.3.2
- **Framework**: [Elysia](https://elysiajs.com) (TypeScript-first web framework)
- **Authentication**: [Clerk](https://clerk.com) (@clerk/backend ^2.18.3)
- **Database**: PostgreSQL via [Supabase](https://supabase.com)
- **ORM**: [Drizzle ORM](https://orm.drizzle.team)
- **Validation**: [TypeBox](https://github.com/sinclairzx81/typebox)
- **Architecture**: Clean Architecture with DDD principles

## 📋 Features

### Core Modules (Implemented)
- ✅ **Users Management** - User profiles with Clerk authentication
- ✅ **Restaurants Management** - Multi-tenant organizations
- ✅ **Members Management** - Team collaboration with invitations
- ✅ **Role-Based Access Control** - Admin and Member roles
- ✅ **Granular Permissions** - Fine-grained permission system per entity/operation
- ✅ **Webhook Synchronization** - Automatic sync with Clerk events

### Upcoming Modules (Database Schema Ready)
- ⏳ Menu Categories & Items
- ⏳ Orders & Order Items
- ⏳ Tables & QR Codes
- ⏳ Reservations
- ⏳ Audit Logging
- ⏳ Usage Tracking

## 🏗️ Architecture

The project follows **Clean Architecture** with clear separation of concerns:

\`\`\`
src/modules/{entity}/
  ├── domain/          # Entities, interfaces, business rules
  ├── application/     # Use cases, DTOs, business logic
  └── infra/           # Controllers, repositories, external integrations
\`\`\`

### Key Design Patterns
- **Domain-Driven Design (DDD)**
- **Dependency Inversion Principle**
- **Repository Pattern**
- **Custom Error Handling**
- **Middleware-based Validation**

## 🔐 Authentication & Authorization

### Authentication
- JWT-based authentication via Clerk
- Session management with \`userId\`, \`orgId\`, \`orgRole\`
- Automatic token validation through \`authPlugin\`

### Authorization (Two-Level System)

#### 1. Role-Based Access Control (RBAC)
- **Admin**: Full access to all resources
- **Member**: Controlled access via granular permissions

#### 2. Granular Permissions (JSONB)
Members can have specific permissions per entity:
\`\`\`json
{
  "restaurants": { "update": true, "delete": false },
  "menuCategories": { "create": true, "update": true, "delete": false },
  "menuItems": { "create": true, "update": true, "delete": false },
  "orders": { "create": true, "update": true, "delete": true },
  "tables": { "create": false, "update": false, "delete": false },
  "qrCodes": { "create": false, "update": false, "delete": false },
  "reservations": { "create": true, "update": true, "delete": false }
}
\`\`\`

## 🛣️ API Routes

### Users
- \`GET /api/v1/users/me\` - Get current user profile
- \`PATCH /api/v1/users/me\` - Update user profile
- \`DELETE /api/v1/users/me\` - Delete user account

### Restaurants
- \`GET /api/v1/restaurants/me\` - Get active restaurant
- \`PATCH /api/v1/restaurants/me\` - Update restaurant (admin or authorized)
- \`DELETE /api/v1/restaurants/me\` - Delete restaurant (admin only)

### Members
- \`GET /api/v1/members\` - List restaurant members
- \`GET /api/v1/members/:id\` - Get member details
- \`POST /api/v1/members/invite\` - Invite new member (admin or authorized)
- \`DELETE /api/v1/members/:id\` - Remove member (admin or authorized)
- \`PATCH /api/v1/members/:id/permissions\` - Update member permissions (admin or authorized)

## 🚀 Getting Started

### Prerequisites
- [Bun](https://bun.sh) v1.3.2 or higher
- PostgreSQL database (via Supabase)
- Clerk account for authentication

### Installation

1. Clone the repository:
\`\`\`bash
git clone https://github.com/GabrielMesquitaOliveira/Pixeat-Backend.git
cd Pixeat-Backend
\`\`\`

2. Install dependencies:
\`\`\`bash
bun install
\`\`\`

3. Set up environment variables:
\`\`\`bash
cp .env.example .env
\`\`\`

Configure the following variables in \`.env\`:
\`\`\`env
# Clerk Authentication
CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
CLERK_WEBHOOK_SECRET=whsec_...

# Database
DATABASE_URL=postgresql://user:password@host:port/database

# Supabase (for webhooks)
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...
\`\`\`

4. Run database migrations:
\`\`\`bash
bun run db:push
\`\`\`

5. Start the development server:
\`\`\`bash
bun run dev
\`\`\`

The API will be available at \`http://localhost:3000\`

## 🔄 Webhook Setup (Critical)

The application uses Clerk webhooks to synchronize data automatically. You need to deploy the webhook function to Supabase Edge Functions:

## �� Scripts

\`\`\`bash
bun run dev          # Start development server
bun run test         # Run tests
bun run db:push      # Push database schema changes
bun run db:studio    # Open Drizzle Studio
\`\`\`

## 🧪 Testing

Run the test suite:
\`\`\`bash
bun test
\`\`\`

Run integration tests:
\`\`\`bash
bun test:integration
\`\`\`

## 📚 API Documentation

The API is automatically documented with OpenAPI. When running the development server, visit:

\`\`\`
http://localhost:3000/openapi
\`\`\`

## 🗂️ Database Schema

The database includes 12 entities:

**Implemented:**
- \`users\` - User profiles
- \`restaurants\` - Organizations/restaurants
- \`restaurant_members\` - Team memberships with permissions

**Ready to Implement:**
- \`menu_categories\` - Menu category organization
- \`menu_items\` - Menu items
- \`orders\` - Customer orders
- \`order_items\` - Order line items
- \`tables\` - Restaurant tables
- \`qr_codes\` - Table QR codes
- \`reservations\` - Table reservations
- \`audit_log\` - Audit trail
- \`usage_tracking\` - Usage analytics

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (\`git checkout -b feature/amazing-feature\`)
3. Commit your changes (\`git commit -m 'Add amazing feature'\`)
4. Push to the branch (\`git push origin feature/amazing-feature\`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 👥 Authors

- **Gabriel Mesquita Oliveira** - [@GabrielMesquitaOliveira](https://github.com/GabrielMesquitaOliveira)

## 🙏 Acknowledgments

- [Elysia](https://elysiajs.com) - Modern TypeScript framework
- [Clerk](https://clerk.com) - Authentication and user management
- [Supabase](https://supabase.com) - Database and backend services
- [Drizzle ORM](https://orm.drizzle.team) - TypeScript ORM

---

**Status**: 🟢 Active Development | 75% Complete

**Next Milestone**: Implement menu management and order processing modules
