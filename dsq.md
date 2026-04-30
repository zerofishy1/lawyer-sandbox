# Лабораторная работа №2: Аутентификация и авторизация (Access + Refresh)

## 1. Точки интеграции в MVP
- Защищённые endpoint’ы: все `"/api/v1/documents/*"` и admin-операции `"/auth/users*"` (через permission-check).
- Публичные endpoint’ы: `"/auth/register"`, `"/auth/login"`, `"/healthz"`.
- Сценарии пользователя: вход, обновление access по refresh, выход с отзывом refresh, доступ к ресурсам по ролям.

## 2. Схема токенов и политика сессий
- Access token:
  - короткоживущий JWT (`typ=access`);
  - используется только в `Authorization: Bearer`.
- Refresh token:
  - долгоживущий JWT (`typ=refresh`);
  - хранится в `HttpOnly` cookie (`/auth/refresh`);
  - содержит `jti`; сессии хранятся в таблице `refresh_sessions`.
- Политики безопасности:
  - ротация refresh при `POST /auth/refresh` (старый `jti` немедленно revoke);
  - logout ревокает текущий refresh;
  - повторный login ревокает все предыдущие refresh-сессии пользователя;
  - невалидный/истёкший refresh блокирует дальнейшее обновление access.

## 3. Архитектура backend (паттерны)

### 3.1 Разделение на слои
- API layer: HTTP-контракты, коды ответа, cookie-операции.
  - `backend/app/auth.py`
  - `backend/app/api_documents.py`
- Service layer: бизнес-правила, токен-политика, оркестрация операций.
  - `backend/app/services/auth_service.py`
  - `backend/app/services/document_service.py`
  - `backend/app/services/ai_service.py`
- Repository layer: доступ к данным/сессиям БД.
  - `backend/app/repositories/auth_repository.py`
  - `backend/app/repositories/document_repository.py`

### 3.2 Dependency Injection
- DI-провайдеры с FastAPI `Depends`:
  - `get_auth_repository`, `get_document_repository`
  - `get_auth_service`, `get_document_service`
  - `get_current_user`, `require_permission`
- Реализация в `backend/app/deps.py`.

## 4. Реализованные backend-требования задания
- `3.1` Auth endpoints: login, refresh, logout, me, register:
  - `POST /auth/login`
  - `POST /auth/refresh`
  - `POST /auth/logout`
  - `GET /auth/me`
  - `POST /auth/register`
- `3.2` Проверка access token на защищённых маршрутах:
  - через `get_current_user` + bearer scheme.
- `3.3` Валидация/ротация refresh:
  - проверка `typ`, `jti`, активности;
  - revoke старого + выпуск нового refresh.
- `3.4` Хранение/отзыв refresh:
  - таблица `refresh_sessions`;
  - revoke по `jti` при logout/refresh;
  - revoke всех старых сессий при повторном login.
- `3.5` Проверка ролей/прав:
  - permission-check в dependency;
  - object-level доступ к документам (own/any) через RBAC.

## 5. Реализованные frontend-требования задания
- `5.1` Вход/выход:
  - `Login` форма + logout в topbar/user-menu.
- `5.2` Централизованное auth-состояние:
  - Zustand store `access + user + permissions`.
- `5.3` Автообновление access:
  - `authFetch` перехватывает `401`, вызывает `refresh`, повторяет запрос.
- `5.4` Защита маршрутов и UI:
  - `RequireAuth`, `RequirePermission`;
  - скрытие/блокировка действий по permissions.
- `5.5` Поведение при невалидной сессии:
  - очистка auth state;
  - переход на login через защищённые роуты.

## 6. Сценарии проверки (6.1–6.5)
- `6.1` Вход:
  - валидные креды -> `200`;
  - невалидные -> `401`.
- `6.2` Доступ к защищённым ресурсам:
  - валидный access -> `200`;
  - битый/просроченный access -> `401` (потом попытка refresh).
- `6.3` Обновление access:
  - валидный refresh cookie -> новый access (`200`).
- `6.4` Logout и отзыв:
  - logout ревокает текущий refresh;
  - последующий refresh -> `401`.
- `6.5` Роли и запреты:
  - user: только own;
  - manager: read/analyze/download any, delete forbidden;
  - admin: full access + role management.

## 7. Проверка целостности MVP
- Бизнес-функции документов сохранены (CRUD, upload, analyze).
- Сессии обрабатываются предсказуемо (rotation + revoke).
- Клиент и сервер используют единые правила доступа (permissions из `/auth/me` и backend guard’ы).
