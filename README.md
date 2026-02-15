# Pixeat Backend

A modern B2B SaaS backend for restaurant management built with Clean Architecture principles, featuring multi-tenant support, role-based access control (RBAC), granular permissions, and production-ready Docker deployment.

## 🚀 Tech Stack

- **Runtime**: [Bun](https://bun.sh) v1.3.2
- **Framework**: [Elysia](https://elysiajs.com) (TypeScript-first web framework)
- **Authentication**: [Clerk](https://clerk.com) (@clerk/backend ^2.29.0)
- **Database**: PostgreSQL via [Supabase](https://supabase.com)
- **ORM**: [Drizzle ORM](https://orm.drizzle.team)
- **Validation**: [TypeBox](https://github.com/sinclairzx81/typebox)
- **Architecture**: Clean Architecture with DDD principles
- **Containerization**: Docker with multi-stage builds
- **Deployment**: Production-ready with health checks

## 📋 Features

### Core Modules (Implemented ✅)

- ✅ **Users Management** - User profiles with Clerk authentication
- ✅ **Restaurants Management** - Multi-tenant organizations
- ✅ **Members Management** - Team collaboration with invitations
- ✅ **Role-Based Access Control** - Admin and Member roles
- ✅ **Granular Permissions** - Fine-grained permission system per entity/operation
- ✅ **Webhook Synchronization** - Automatic sync with Clerk events
- ✅ **Menu Categories** - Category management with public/staff endpoints
- ✅ **Menu Items** - Product catalog with images and customization options
- ✅ **Tables Management** - Table registration with QR code generation
- ✅ **QR Codes** - Dynamic QR code generation (8-character human-readable codes) and tracking
- ✅ **Orders** - Self-service ordering via QR code (public + staff)
- ✅ **Reservations** - Table reservation system (public + staff)
- ✅ **Usage Tracking** - Quota enforcement (200 orders/month free tier)
- ✅ **Audit Logs** - Immutable audit trail for compliance

### Infrastructure (Production-Ready 🚀)

- ✅ **Docker Support** - Multi-stage builds optimized for production
- ✅ **Docker Compose** - Local development environment
- ✅ **Health Checks** - Container health monitoring (pending endpoint implementation)
- ⏳ **Rate Limiting** - DDoS protection (Step 3)
- ⏳ **CORS Configuration** - Security headers (Step 3)
- ⏳ **Structured Logging** - Winston logger (Step 4)
- ⏳ **CI/CD Pipeline** - GitHub Actions (Step 6)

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
git clone <https://github.com/GabrielMesquitaOliveira/Pixeat-Backend.git>

### Local Development (Without Docker)

1. Clone and install:

```bash
git clone https://github.com/GabrielMesquitaOliveira/Pixeat-Backend.git
cd Pixeat-Backend
bun install
```

1. Set up environment variables:

```bash
cp .env.example .env
```

Configure the following variables in `.env` (without quotes):

```env
# Clerk Authentication
CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
CLERK_WEBHOOK_SECRET=whsec_...

# Database (Supabase)
DATABASE_URL=postgresql://user:password@host.pooler.supabase.com:6543/postgres

# Supabase (for edge functions)
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# Testing
CLERK_TEST_TOKEN=eyJ...
```

1. Run database migrations:

```bash
bun run db:push
```

1. Start the development server:

```bash
bun run dev
```

The API will be available at `http://localhost:3000`

## 🔄 Webhook Setup (Critical)

The application uses Clerk webhooks to synchronize data automatically. You need to deploy the webhook function to Supabase Edge Functions:

## 🐚 Scripts

```bash
bun run dev          # Start development server
bun run test         # Run tests
bun run db:push      # Push database schema changes
bun run db:studio    # Open Drizzle Studio
```

## 🧪 Testing

The test suite includes **unit tests**, **integration tests**, and **E2E webhook tests** for comprehensive coverage.

### Test Pyramid

```
                    ╱╲
                   ╱  ╲
                  ╱E2E ╲         (~10% - Webhook sync validation)
                 ╱──────╲        - 20 tests, ~84s
                ╱        ╲       
               ╱Integration╲     (~30% - DB operations)
              ╱────────────╲     - 6 test suites, 1-5s each
             ╱              ╲    
            ╱   Unit Tests   ╲   (~60% - Business logic)
           ╱──────────────────╲  - 231 tests, ~243ms total
          ╱______________________╲
```

### Quick Start

```bash
# Run all tests (validate → webhooks → unit → integration)
bun run test:all

# Run only fast unit tests (recommended for development)
bun run test:unit

# Run integration tests (requires database)
bun run test:integration

# Run CRITICAL webhook tests (must pass before any dev work)
bun run test:webhooks:critical
```

### Critical Webhook Tests ⚠️

**IMPORTANT**: Webhook tests validate that Clerk synchronization with the database is working. If these fail, **all business logic breaks**.

```bash
# Run webhook sync validation (20 tests, ~84s)
bun run test:webhooks:critical
```

These tests validate:
- ✅ User creation/update/deletion webhooks (`user.*`)
- ✅ Restaurant (organization) webhooks with cascade deletes (`organization.*`)
- ✅ Restaurant member webhooks with role management (`organizationMembership.*`)

**Why this matters**: The application uses internal UUIDs for foreign keys, not Clerk IDs. Webhooks convert Clerk IDs → internal UUIDs. If sync fails:
- Foreign key violations occur
- Authorization checks fail (missing user/restaurant records)
- Audit logs break (can't convert Clerk IDs to internal UUIDs)

See [test/webhooks/README.md](test/webhooks/README.md) for detailed documentation.

### Test Coverage

| Module | Tests | Coverage |
|--------|-------|----------|
| Tables | 29 | ✅ Complete |
| Reservations | 34 | ✅ Complete |
| QR Codes | 20 | ✅ Complete |
| Orders | 18 | ✅ Complete |
| Menu Categories | 17 | ✅ Complete |
| Menu Items | 31 | ✅ Complete |
| Restaurant Members | 20 | ✅ Complete |
| Restaurants | 18 | ✅ Complete |
| Users | 11 | ✅ Complete |
| Audit Logs | 14 | ✅ Complete |
| Usage Tracking | 19 | ✅ Complete |
| **Webhook E2E** | 20 | ✅ Complete |
| **Total** | **251** | **100%** |

### Performance Targets

- **Unit tests**: <100ms each (231 tests in ~243ms total)
- **Integration tests**: 1-5s each
- **Webhook E2E tests**: 3-5s each (~84s total for 20 tests)
- **Full suite**: <2 minutes

### CI/CD Testing

```bash
# CI mode: fail-fast on first failure
bun run test:ci

# Run with coverage
bun run test:coverage
```

For detailed testing documentation, see:
- [test/TEST_STRATEGY.md](test/TEST_STRATEGY.md) - Overall testing strategy
- [test/webhooks/README.md](test/webhooks/README.md) - Webhook E2E tests
- [test/helpers/README.md](test/helpers/README.md) - Test utilities

## 📚 API Documentation

The API is automatically documented with OpenAPI. When running the development server, visit:

```
http://localhost:3000/openapi
```

## 🗂️ Database Schema

The database includes 12 entities (all implemented):

- ✅ `users` - User profiles and authentication
- ✅ `restaurants` - Organizations/restaurants (multi-tenant)
- ✅ `restaurant_members` - Team memberships with granular permissions
- ✅ `menu_categories` - Menu category organization
- ✅ `menu_items` - Product catalog with pricing and images
- ✅ `orders` - Customer orders (self-service + staff)
- ✅ `order_items` - Order line items with snapshots
- ✅ `tables` - Restaurant tables and floor plans
- ✅ `qr_codes` - Dynamic QR codes for tables/order slips
- ✅ `reservations` - Table reservation system
- ✅ `audit_log` - Immutable audit trail
- ✅ `usage_tracking` - Monthly usage metrics and quota enforcement

**Key Features:**

- Hard deletes (no soft deletes to save storage costs)
- JSONB fields for flexible metadata and permissions
- Optimized indexes for query performance
- Automatic timestamp management
- Foreign key cascades configured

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

## 🐳 Docker Deployment

The application is containerized with multi-stage Docker builds:

### Image Details

- **Base Image**: `oven/bun:1.3.2` (development), `oven/bun:1.3.2-slim` (production)
- **Image Size**: ~76.8MB (compressed)
- **Build Time**: ~12 seconds
- **Multi-stage**: Optimized for production with minimal footprint

### Deployment Guides

Deploy to popular cloud providers:

- **Render.com**: Automatic deployment from Dockerfile
- **Fly.io**: `fly launch` → `fly deploy`
- **Railway**: GitHub integration with auto-deploy
- **AWS ECS**: ECR + Task Definition
- **Google Cloud Run**: One-command deployment

See detailed deployment guides in the documentation.

### Health Checks

The Docker image includes health check configuration:

```dockerfile
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3
```

Health check endpoint: `GET /health` (implementation in progress)

---

## 🚦 Production Roadiness

### ✅ Completed (Step 1)

- Docker containerization with multi-stage builds
- Docker Compose for local development
- Optimized production image (~76.8MB)
- Environment variable configuration
- Remote Supabase database support

### 🔄 In Progress

- **Step 2**: Health check endpoint implementation
- **Step 3**: Security (CORS + Rate limiting)
- **Step 4**: Structured logging (Winston)
- **Step 5**: Database migrations setup
- **Step 6**: CI/CD pipeline (GitHub Actions)
- **Step 7**: Complete environment variables documentation

### 📊 Project Status

**Completion**: 🟢 ~85% Complete

**Core Backend**: ✅ 100% (All 12 modules implemented)  
**Infrastructure**: 🟡 20% (Docker ✅, Security ⏳, Monitoring ⏳)  
**Documentation**: 🟡 60% (API docs ✅, Deployment guides ⏳)  
**Testing**: 🟡 40% (Integration tests for 6/12 modules)

**Next Milestone**: Complete production infrastructure (Steps 2-7)
