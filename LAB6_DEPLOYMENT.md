# Лабораторная работа №6 — Контейнеризация и автоматизация развертывания

## 1. Архитектура контейнеризации

| Сервис      | Образ                       | Назначение                                | Внутренний порт | Внешний порт |
|-------------|-----------------------------|-------------------------------------------|-----------------|--------------|
| `frontend`  | `legal-frontend` (nginx)    | SPA + reverse-proxy `/api` → backend      | 80              | **8080**     |
| `backend`   | `legal-backend` (FastAPI)   | REST API, бизнес-логика, авторизация      | 8000            | —            |
| `minio`     | `minio/minio`               | S3-совместимое объектное хранилище        | 9000 / 9001     | 9000 / 9001  |

БД на текущий момент — SQLite, файл хранится на томе `backend-data`,
смонтированном в `/app/data`. При переезде на PostgreSQL достаточно
добавить ещё один сервис в `docker-compose.yml` (раздел подготовлен).

### Сетевая схема

```
            ┌──────────────────────────────────────────────────────┐
host :8080  │                     legal-net (bridge)               │
    │       │                                                      │
    ▼       │   ┌────────────┐    /api    ┌────────────┐           │
 ┌──────┐   │   │  frontend  │──────────▶ │  backend   │──┐        │
 │ user │──▶│   │  (nginx)   │            │ (FastAPI)  │  │        │
 └──────┘   │   └────────────┘            └────────────┘  │        │
            │                                    │        │        │
            │                                    ▼        ▼        │
            │                              ┌──────────────────┐    │
            │                              │      minio       │    │
            │                              │ (object storage) │    │
            │                              └──────────────────┘    │
            └──────────────────────────────────────────────────────┘
```

Только `frontend` (и при необходимости консоль MinIO) пробрасывают
порты на хост — `backend` доступен исключительно изнутри сети.

## 2. Контейнеризация компонентов

| Файл                              | Что делает                                                 |
|-----------------------------------|------------------------------------------------------------|
| `backend/Dockerfile`              | Multi-stage сборка Python-зависимостей, non-root runtime, healthcheck `/healthz` |
| `backend/.dockerignore`           | Исключает `.venv`, кеши pytest/coverage, локальную SQLite, `.env` |
| `frontend/Dockerfile`             | Multi-stage: `node:20-alpine` → `npm run build` → `nginx:1.27-alpine` |
| `frontend/.dockerignore`          | Исключает `node_modules`, `dist`, `coverage`, тесты         |
| `frontend/nginx.conf`             | SPA-fallback, gzip, кеш `/assets`, прокси `/api`, `/sitemap.xml`, `/robots.txt` |

## 3. Оркестрация (`docker-compose.yml`)

* единый запуск `docker compose up --build`;
* проброс портов, изолированная bridge-сеть `legal-net`;
* именованные тома `backend-data`, `minio-data`;
* `healthcheck` для каждого сервиса;
* `depends_on` с `condition: service_healthy` — backend стартует
  после готового MinIO, frontend — после готового backend;
* конфигурация полностью через переменные окружения из `.env`.

## 4. Безопасная конфигурация

* `.env.example` фиксирует список нужных переменных, реальный `.env`
  игнорируется git (см. корневой `.gitignore`);
* секреты (`NEWS_API_KEY`, креды MinIO) пробрасываются через
  `environment` секцию compose, в репозиторий не попадают;
* backend выполняется под non-root пользователем `app`;
* CORS/cookies/тонкости HTTPS управляются через переменные окружения
  и могут быть изменены без пересборки образа.

## 5. CI/CD (`.github/workflows/ci.yml`)

Pipeline из четырёх стадий:

1. **backend** — `pip install`, `ruff check`, `pytest`.
2. **frontend** — `npm ci`, `tsc --noEmit`, `vitest run`, `npm run build`.
3. **docker-build** — собирает оба образа через `docker/build-push-action`
   с GHA cache (быстрая инкрементальная сборка).
4. **deploy** — выполняется только на `push` в `main` после всех проверок;
   placeholder, куда подключается `docker push` в registry или
   `ssh + docker compose pull && up -d`.

## 6. Итоговая проверка

| Проверка                                                            | Где смотреть                              |
|---------------------------------------------------------------------|-------------------------------------------|
| 6.1 Воспроизводимый локальный запуск                                | `docker compose up --build` → http://localhost:8080 |
| 6.2 Все сервисы поднимаются и проходят healthcheck                  | `docker compose ps` → `Status: healthy`   |
| 6.3 Функциональность MVP сохранена (вход, документы, фильтры, AI)   | UI на :8080, API через `/api/*`           |
| 6.4 Устойчивость к сбоям (`restart: unless-stopped`)                | `docker kill legal-backend` → перезапуск автоматически |

### Команды для ручной проверки

```bash
# первый запуск
cp .env.example .env
docker compose up --build -d

# здоровье
docker compose ps
curl -fsS http://localhost:8080/healthz
curl -fsS http://localhost:8080/api/healthz

# логи
docker compose logs -f backend
docker compose logs -f frontend

# полная очистка (включая данные)
docker compose down -v
```
