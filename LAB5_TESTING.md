# Лабораторная работа №5 — тестовая модель и инфраструктура

## 1. Критические пользовательские сценарии
- вход, выход и восстановление сессии через `refresh`
- создание, просмотр, редактирование и удаление документов
- фильтрация, поиск, сортировка и пагинация списка документов
- загрузка, скачивание и удаление вложенных файлов
- ролевое поведение интерфейса и ограничение прав доступа
- получение внешних данных на публичной странице и graceful degradation при отказе API

## 2. Ключевые бизнес-правила и ограничения
- первый зарегистрированный пользователь получает роль `admin`
- обычный пользователь работает только со своими документами
- менеджер может читать, анализировать и скачивать любые документы, но не удалять их
- запрещены пустые поля документа, неподдерживаемые расширения файлов и превышение лимита размера
- закрытые маршруты требуют действующую сессию и корректные permissions
- при отказе внешнего API страница должна показывать ошибку или резервный контент без падения UI

## 3. Области повышенного риска
- аутентификация и ротация refresh-сессий
- разграничение доступа по ролям и владельцу документа
- файловые операции и выдача pre-signed URL
- состояние фильтров в query params и навигация по страницам
- обработка ошибок backend на фронтенде
- интеграция со сторонним API и деградация при недоступности источника

## 4. Структура тестов
- `backend/tests/unit` — быстрые unit-тесты сервисного слоя
- `backend/tests/integration` — интеграционные тесты FastAPI endpoint'ов
- `frontend/src/**/*.test.ts(x)` — быстрые unit/scenario тесты React + TypeScript
- `frontend/e2e/*.spec.ts` — сквозные Playwright-сценарии

## 5. Изоляция окружения
- backend использует отдельную SQLite БД на каждый тест через `backend/tests/conftest.py`
- MinIO и pre-signed URL замоканы на уровне storage-функций
- внешний news API в backend и frontend тестах мокируется
- frontend e2e использует реальный браузер и реальный Vite-приложение, но API подменяется через `page.route`

## 6. Метрики и разделение тестов
- backend: `pytest` с маркерами `unit` и `integration`, контроль покрытия `>= 70%` по выбранным критичным модулям
- frontend: `vitest` c coverage threshold `lines/statements >= 70`, `branches >= 60`, `functions >= 40`
- e2e вынесены в отдельный запуск `playwright test`

## 7. Команды запуска
### Backend
```bash
cd /Users/hamidmusaev/Documents/lawyer/backend
./.venv/bin/python -m pip install -r requirements-dev.txt
./.venv/bin/python -m pytest -q
```

### Frontend unit/scenario
```bash
cd /Users/hamidmusaev/Documents/lawyer/frontend
npm install
npm run test
npm run test:coverage
```

### Frontend E2E
```bash
cd /Users/hamidmusaev/Documents/lawyer/frontend
npx playwright install chromium
npm run test:e2e
```
