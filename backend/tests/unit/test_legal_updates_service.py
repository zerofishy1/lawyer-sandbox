from __future__ import annotations

import pytest

from app.services.legal_updates_service import LegalUpdatesService
from app.services.news_api_adapter import ExternalNewsError


class FakeAdapter:
    def __init__(self, responses):
        self.responses = list(responses)
        self.calls = 0

    async def fetch_updates(self):
        self.calls += 1
        response = self.responses.pop(0)
        if isinstance(response, Exception):
            raise response
        return response


@pytest.fixture(autouse=True)
def reset_cache():
    LegalUpdatesService._cached_items = []
    LegalUpdatesService._cached_at = None
    LegalUpdatesService._cached_until = None


@pytest.mark.unit
async def test_returns_live_result_and_then_cache() -> None:
    adapter = FakeAdapter(
        [[{"title": "News", "summary": "Summary", "source": "API", "url": None, "image_url": None, "published_at": None}]]
    )
    service = LegalUpdatesService(adapter)

    first = await service.list_updates()
    second = await service.list_updates()

    assert first["source"] == "live"
    assert second["source"] == "cache"
    assert adapter.calls == 1
    assert first["items"][0]["title"] == "News"


@pytest.mark.unit
async def test_returns_stale_cache_when_provider_fails_after_success() -> None:
    adapter = FakeAdapter(
        [
            [{"title": "Cached", "summary": "Summary", "source": "API", "url": None, "image_url": None, "published_at": None}],
            ExternalNewsError("boom"),
        ]
    )
    service = LegalUpdatesService(adapter)

    live = await service.list_updates()
    LegalUpdatesService._cached_until = None
    stale = await service.list_updates()

    assert live["source"] == "live"
    assert stale["source"] == "stale-cache"
    assert stale["degraded"] is True
    assert stale["items"][0]["title"] == "Cached"


@pytest.mark.unit
async def test_returns_fallback_when_api_key_is_missing() -> None:
    adapter = FakeAdapter([ExternalNewsError("NEWS_API_KEY is not configured")])
    service = LegalUpdatesService(adapter)

    result = await service.list_updates()

    assert result["source"] == "fallback"
    assert result["degraded"] is True
    assert "NEWS_API_KEY" in (result["message"] or "")
    assert len(result["items"]) >= 1
