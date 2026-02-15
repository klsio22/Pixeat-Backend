# Pixeat Backend - Multi-stage Docker build
# Uses Bun runtime for optimal performance

# Stage 1: Dependencies
FROM oven/bun:1.3.2 AS dependencies
WORKDIR /app

# Copy package files
COPY package.json bun.lock ./

# Install dependencies with frozen lockfile (reproducible builds)
RUN bun install --frozen-lockfile --production

# Stage 2: Development (optional, for local dev)
FROM oven/bun:1.3.2 AS development
WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .

EXPOSE 3000

CMD ["bun", "run", "--watch", "src/app.ts"]

# Stage 3: Production
FROM oven/bun:1.3.2-slim AS production
WORKDIR /app

# Copy dependencies from stage 1
COPY --from=dependencies /app/node_modules ./node_modules

# Copy application code
COPY . .

# Set production environment
ENV NODE_ENV=production
ENV PORT=3000

# Expose port
EXPOSE 3000

# Health check (will implement endpoint in Step 2)
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD bun run -e "fetch('http://localhost:3000/health').then(r => r.ok ? process.exit(0) : process.exit(1)).catch(() => process.exit(1))"

# Start server
CMD ["bun", "run", "src/app.ts"]
