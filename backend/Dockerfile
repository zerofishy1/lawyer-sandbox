# =====================================================================
# Backend Dockerfile — FastAPI (Python 3.11)
# Multi-stage build:
#   1) "builder" — installs Python deps into an isolated prefix.
#   2) "runtime" — slim final image, copies installed deps, runs uvicorn.
# =====================================================================

# ---------- Stage 1: builder ----------
FROM python:3.11-slim AS builder

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /build

# System packages required to build wheels (cryptography, bcrypt, torch, etc.)
RUN apt-get update && apt-get install -y --no-install-recommends \
        build-essential \
        gcc \
        libffi-dev \
        libssl-dev \
        curl \
    && rm -rf /var/lib/apt/lists/*

# Copy only requirements first to leverage Docker layer caching.
# We use the slimmed-down requirements-docker.txt (no torch / transformers /
# sentence-transformers) — those would pull multi-GB of CUDA wheels that
# are useless on CPU/ARM and frequently break the build over flaky networks.
# The app falls back to AI_PROVIDER=heuristic when the heavy stack is absent.
COPY requirements-docker.txt ./requirements.txt
RUN python -m pip install --upgrade pip \
 && python -m pip install --prefix=/install --default-timeout=120 -r requirements.txt

# ---------- Stage 2: runtime ----------
FROM python:3.11-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app \
    APP_HOME=/app \
    PORT=8000

# Minimal runtime libraries (no compilers).
RUN apt-get update && apt-get install -y --no-install-recommends \
        libssl3 \
        libffi8 \
        curl \
    && rm -rf /var/lib/apt/lists/*

# Create non-root user for runtime safety.
RUN groupadd --system app && useradd --system --gid app --home /app app

WORKDIR ${APP_HOME}

# Copy installed Python packages from the builder stage.
COPY --from=builder /install /usr/local

# Copy application source.
COPY --chown=app:app ./app ./app

# Writable data directory for SQLite + uploads (mounted as a volume in compose).
RUN mkdir -p /app/data && chown -R app:app /app

USER app

EXPOSE 8000

# Healthcheck hits the /healthz endpoint defined in app/main.py.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -fsS http://localhost:8000/healthz || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]
