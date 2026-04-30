from __future__ import annotations

import asyncio
import time
from collections import deque
from typing import Any

import httpx

from app.config import (
    NEWS_API_BASE_URL,
    NEWS_API_KEY,
    NEWS_API_PAGE_SIZE,
    NEWS_API_QUERY,
    NEWS_API_RATE_LIMIT_PER_MINUTE,
    NEWS_API_RETRIES,
    NEWS_API_TIMEOUT_SECONDS,
)


class ExternalNewsError(Exception):
    pass


class NewsApiAdapter:
    _rate_window: deque[float] = deque()
    _rate_lock = asyncio.Lock()

    async def _check_rate_limit(self) -> None:
        async with self._rate_lock:
            now = time.monotonic()
            while self._rate_window and now - self._rate_window[0] > 60:
                self._rate_window.popleft()

            if len(self._rate_window) >= NEWS_API_RATE_LIMIT_PER_MINUTE:
                raise ExternalNewsError("External API rate limit reached")

            self._rate_window.append(now)

    @staticmethod
    def _normalize_article(article: dict[str, Any]) -> dict[str, Any] | None:
        title = str(article.get("title") or "").strip()
        url = str(article.get("url") or "").strip() or None
        if not title:
            return None

        source_name = str((article.get("source") or {}).get("name") or "External source").strip()
        summary = str(article.get("description") or "").strip()
        image_url = str(article.get("urlToImage") or "").strip() or None
        published_at = article.get("publishedAt")

        return {
            "title": title,
            "summary": summary or "External API returned article metadata without description.",
            "source": source_name,
            "url": url,
            "image_url": image_url,
            "published_at": published_at,
        }

    async def _fetch_from_news_api(self, client: httpx.AsyncClient) -> list[dict[str, Any]]:
        headers = {"X-Api-Key": NEWS_API_KEY}
        params = {
            "q": NEWS_API_QUERY,
            "language": "en",
            "sortBy": "publishedAt",
            "pageSize": NEWS_API_PAGE_SIZE,
        }
        response = await client.get(NEWS_API_BASE_URL, params=params, headers=headers)
        response.raise_for_status()
        payload = response.json()
        articles = payload.get("articles")
        if not isinstance(articles, list):
            raise ExternalNewsError("External API returned invalid payload")

        normalized = [
            item for article in articles
            if isinstance(article, dict)
            for item in [self._normalize_article(article)]
            if item is not None
        ]
        if not normalized:
            raise ExternalNewsError("External API returned empty result")
        return normalized

    async def fetch_updates(self) -> list[dict[str, Any]]:
        if not NEWS_API_KEY:
            raise ExternalNewsError("NEWS_API_KEY is not configured")

        await self._check_rate_limit()

        timeout = httpx.Timeout(NEWS_API_TIMEOUT_SECONDS)

        async with httpx.AsyncClient(timeout=timeout) as client:
            for attempt in range(NEWS_API_RETRIES + 1):
                try:
                    return await self._fetch_from_news_api(client)
                except (httpx.HTTPError, ValueError, ExternalNewsError) as exc:
                    if attempt >= NEWS_API_RETRIES:
                        raise ExternalNewsError("Failed to fetch updates from external API") from exc
                    await asyncio.sleep(0.35 * (2 ** attempt))

        raise ExternalNewsError("Unexpected adapter state")
