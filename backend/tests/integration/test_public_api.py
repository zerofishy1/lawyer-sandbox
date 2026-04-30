from __future__ import annotations

import datetime as dt

import pytest

from app.deps import get_legal_updates_service


class StubLegalUpdatesService:
    async def list_updates(self):
        return {
            "items": [
                {
                    "title": "External signal",
                    "summary": "Normalized summary",
                    "source": "API",
                    "url": "https://example.com/item",
                    "image_url": None,
                    "published_at": None,
                }
            ],
            "source": "live",
            "degraded": False,
            "message": None,
            "fetched_at": dt.datetime.utcnow(),
        }


@pytest.mark.integration
def test_robots_and_sitemap_are_public(client) -> None:
    robots = client.get("/robots.txt")
    assert robots.status_code == 200
    assert "Disallow: /dashboard" in robots.text
    assert "Sitemap:" in robots.text

    sitemap = client.get("/sitemap.xml")
    assert sitemap.status_code == 200
    assert "<loc>http://127.0.0.1:5173/</loc>" in sitemap.text
    assert "<loc>http://127.0.0.1:5173/features</loc>" in sitemap.text


@pytest.mark.integration
def test_legal_updates_endpoint_returns_normalized_payload(client) -> None:
    import app.main as main

    main.app.dependency_overrides[get_legal_updates_service] = lambda: StubLegalUpdatesService()
    try:
        response = client.get("/api/v1/public/legal-updates")
    finally:
        main.app.dependency_overrides.pop(get_legal_updates_service, None)

    assert response.status_code == 200
    payload = response.json()
    assert payload["source"] == "live"
    assert payload["degraded"] is False
    assert payload["items"][0]["title"] == "External signal"
    assert payload["items"][0]["url"] == "https://example.com/item"
