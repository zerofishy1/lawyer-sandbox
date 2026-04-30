from __future__ import annotations

import asyncio
import datetime as dt
from typing import Any

from app.config import NEWS_CACHE_TTL_SECONDS

from .news_api_adapter import ExternalNewsError, NewsApiAdapter


FALLBACK_UPDATES: list[dict[str, Any]] = [
    {
        "title": "Команды юридической экспертизы переходят к полуавтоматической проверке договоров",
        "summary": "Когда внешний источник недоступен, раздел продолжает показывать резервные материалы и остается полезным для пользователя.",
        "source": "Резервная подборка",
        "url": None,
        "image_url": None,
        "published_at": None,
    },
    {
        "title": "Юридические команды ожидают безопасной интеграции новостей и аналитики в документооборот",
        "summary": "Резервный набор публикаций поддерживает работу страницы, даже если основной внешний источник временно недоступен.",
        "source": "Резервная подборка",
        "url": None,
        "image_url": None,
        "published_at": None,
    },
]


class LegalUpdatesService:
    _cache_lock = asyncio.Lock()
    _cached_items: list[dict[str, Any]] = []
    _cached_until: dt.datetime | None = None
    _cached_at: dt.datetime | None = None

    def __init__(self, adapter: NewsApiAdapter):
        self.adapter = adapter

    @classmethod
    def _fresh_cache(cls) -> bool:
        return bool(cls._cached_until and cls._cached_until > dt.datetime.utcnow() and cls._cached_items)

    @classmethod
    def _has_cache(cls) -> bool:
        return bool(cls._cached_items and cls._cached_at)

    @classmethod
    def _store_cache(cls, items: list[dict[str, Any]]) -> dt.datetime:
        fetched_at = dt.datetime.utcnow()
        cls._cached_items = items
        cls._cached_at = fetched_at
        cls._cached_until = fetched_at + dt.timedelta(seconds=NEWS_CACHE_TTL_SECONDS)
        return fetched_at

    async def list_updates(self) -> dict[str, Any]:
        async with self._cache_lock:
            if self._fresh_cache():
                return {
                    "items": self._cached_items,
                    "source": "cache",
                    "degraded": False,
                    "message": None,
                    "fetched_at": self._cached_at or dt.datetime.utcnow(),
                }

        try:
            items = await self.adapter.fetch_updates()
            if not items:
                raise ExternalNewsError("External API returned empty result")
            async with self._cache_lock:
                fetched_at = self._store_cache(items)
            return {
                "items": items,
                "source": "live",
                "degraded": False,
                "message": None,
                "fetched_at": fetched_at,
            }
        except ExternalNewsError as exc:
            async with self._cache_lock:
                if self._has_cache():
                    return {
                        "items": self._cached_items,
                        "source": "stale-cache",
                        "degraded": True,
                        "message": "Основной источник временно недоступен. Показаны ранее загруженные публикации.",
                        "fetched_at": self._cached_at or dt.datetime.utcnow(),
                    }

            if str(exc) == "NEWS_API_KEY is not configured":
                message = "Не настроен NEWS_API_KEY. Добавьте ключ в backend/.env и перезапустите сервер."
            else:
                message = "Основной источник временно недоступен. Показаны резервные материалы."

            return {
                "items": FALLBACK_UPDATES,
                "source": "fallback",
                "degraded": True,
                "message": message,
                "fetched_at": dt.datetime.utcnow(),
            }
