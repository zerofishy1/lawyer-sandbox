from __future__ import annotations

import datetime as dt
from xml.sax.saxutils import escape

from fastapi import APIRouter, Depends
from fastapi.responses import PlainTextResponse, Response

from app.config import PUBLIC_APP_URL
from app.deps import get_legal_updates_service
from app.schemas import LegalUpdatesResponse
from app.services.legal_updates_service import LegalUpdatesService

router = APIRouter(tags=["public"])


INDEXABLE_ROUTES: list[tuple[str, str, str]] = [
    ("/", "1.0", "daily"),
    ("/features", "0.9", "weekly"),
    ("/about", "0.7", "monthly"),
]


@router.get("/api/v1/public/legal-updates", response_model=LegalUpdatesResponse)
async def legal_updates(service: LegalUpdatesService = Depends(get_legal_updates_service)):
    return await service.list_updates()


@router.get("/robots.txt", response_class=PlainTextResponse)
def robots_txt() -> str:
    sitemap_url = f"{PUBLIC_APP_URL}/sitemap.xml"
    return "\n".join(
        [
            "User-agent: *",
            "Allow: /",
            "Disallow: /login",
            "Disallow: /forbidden",
            "Disallow: /dashboard",
            "Disallow: /projects",
            "Disallow: /upload",
            "Disallow: /sandbox",
            "Disallow: /rules",
            "Disallow: /settings",
            "Disallow: /auth",
            "Disallow: /api",
            f"Sitemap: {sitemap_url}",
        ]
    )


@router.get("/sitemap.xml")
def sitemap_xml() -> Response:
    today = dt.date.today().isoformat()
    parts = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]
    for path, priority, changefreq in INDEXABLE_ROUTES:
        loc = f"{PUBLIC_APP_URL}{path}"
        parts.extend(
            [
                "  <url>",
                f"    <loc>{escape(loc)}</loc>",
                f"    <lastmod>{today}</lastmod>",
                f"    <changefreq>{changefreq}</changefreq>",
                f"    <priority>{priority}</priority>",
                "  </url>",
            ]
        )
    parts.append("</urlset>")
    return Response(content="\n".join(parts), media_type="application/xml")
