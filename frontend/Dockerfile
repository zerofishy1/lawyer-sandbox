# =====================================================================
# Frontend Dockerfile — React + TypeScript (Vite)
# Multi-stage build:
#   1) "builder" — installs deps and builds the static bundle.
#   2) "runtime" — nginx serving /dist + reverse-proxying /api → backend.
# =====================================================================

# ---------- Stage 1: builder ----------
FROM node:20-alpine AS builder

WORKDIR /app

# Build-time API base URL. Empty = same-origin (requests go through nginx).
# Override at build time via:  --build-arg VITE_API_URL=https://api.example.com
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL \
    CI=1

# Install ALL dependencies (incl. devDeps — vite/typescript live there).
COPY package.json package-lock.json ./
RUN npm ci

# Copy sources and produce the production bundle.
COPY . .
RUN NODE_ENV=production npm run build

# ---------- Stage 2: runtime ----------
FROM nginx:1.27-alpine AS runtime

# Replace default nginx site config with our SPA + proxy config.
RUN rm /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Static assets from the build stage.
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -qO- http://localhost/healthz >/dev/null 2>&1 || exit 1

CMD ["nginx", "-g", "daemon off;"]
