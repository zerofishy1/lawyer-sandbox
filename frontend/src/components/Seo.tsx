import { useEffect } from "react";

type JsonLdValue = Record<string, unknown> | Array<Record<string, unknown>>;

type SeoProps = {
  title: string;
  description: string;
  canonicalPath?: string;
  imagePath?: string;
  noindex?: boolean;
  ogType?: "website" | "article";
  structuredData?: JsonLdValue;
};

const DEFAULT_IMAGE = "/og-preview.svg";

function siteUrl() {
  return (import.meta.env.VITE_PUBLIC_SITE_URL ?? window.location.origin).replace(/\/$/, "");
}

function upsertMeta(attr: "name" | "property", key: string, content: string) {
  let node = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!node) {
    node = document.createElement("meta");
    node.setAttribute(attr, key);
    document.head.appendChild(node);
  }
  node.content = content;
}

function upsertCanonical(href: string) {
  let node = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!node) {
    node = document.createElement("link");
    node.rel = "canonical";
    document.head.appendChild(node);
  }
  node.href = href;
}

function upsertJsonLd(data?: JsonLdValue) {
  let node = document.head.querySelector('script[data-seo-jsonld="true"]') as HTMLScriptElement | null;
  if (!data) {
    node?.remove();
    return;
  }
  if (!node) {
    node = document.createElement("script");
    node.type = "application/ld+json";
    node.dataset.seoJsonld = "true";
    document.head.appendChild(node);
  }
  node.textContent = JSON.stringify(data);
}

export default function Seo({
  title,
  description,
  canonicalPath,
  imagePath = DEFAULT_IMAGE,
  noindex = false,
  ogType = "website",
  structuredData,
}: SeoProps) {
  useEffect(() => {
    const base = siteUrl();
    const path = canonicalPath ?? window.location.pathname;
    const canonicalUrl = path === "/" ? `${base}/` : `${base}${path}`;
    const imageUrl = `${base}${imagePath.startsWith("/") ? imagePath : `/${imagePath}`}`;
    const robots = noindex ? "noindex, nofollow" : "index, follow";

    document.title = title;
    upsertMeta("name", "description", description);
    upsertMeta("name", "robots", robots);
    upsertMeta("property", "og:title", title);
    upsertMeta("property", "og:description", description);
    upsertMeta("property", "og:type", ogType);
    upsertMeta("property", "og:url", canonicalUrl);
    upsertMeta("property", "og:image", imageUrl);
    upsertMeta("property", "og:locale", "ru_RU");
    upsertMeta("name", "twitter:card", "summary_large_image");
    upsertMeta("name", "twitter:title", title);
    upsertMeta("name", "twitter:description", description);
    upsertMeta("name", "twitter:image", imageUrl);
    upsertCanonical(canonicalUrl);
    upsertJsonLd(structuredData);
  }, [canonicalPath, description, imagePath, noindex, ogType, structuredData, title]);

  return null;
}
