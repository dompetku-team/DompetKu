# Stage 1: build frontend
FROM node:20-alpine AS frontend-build
WORKDIR /frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: dependency produksi backend
FROM node:20-alpine AS backend-deps
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci --omit=dev

# Stage 3: test (Jenkins: docker build --target test)
FROM node:20-alpine AS test
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci
COPY backend/ ./
COPY --from=frontend-build /frontend/dist ./public
RUN npm test

# Stage 4: runtime
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=backend-deps /app/node_modules ./node_modules
COPY backend/ ./
COPY --from=frontend-build /frontend/dist ./public
USER node
EXPOSE 8000
CMD ["npm", "start"]
