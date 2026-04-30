import { useEffect, useState } from "react";

import { fetchLegalUpdates, type LegalUpdatesResponse } from "../api/public";

function formatSource(source: LegalUpdatesResponse["source"]) {
  switch (source) {
    case "live":
      return "онлайн";
    case "cache":
      return "кеш";
    case "stale-cache":
      return "кеш";
    case "fallback":
      return "резерв";
    default:
      return source;
  }
}

function formatDate(value: string | null) {
  if (!value) return "Без даты";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Без даты";
  return date.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}

export default function LegalUpdatesFeed() {
  const [data, setData] = useState<LegalUpdatesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    fetchLegalUpdates()
      .then((result) => {
        if (active) {
          setData(result);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Внешний API недоступен");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="card p-6 min-h-[320px]">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold">Внешние обновления рынка</h2>
          <p className="text-sm text-muted mt-1">
            Подборка отраслевых публикаций и новостей, связанных с юридическими документами и compliance-процессами.
          </p>
        </div>
        {data && <div className="tag">{formatSource(data.source)}</div>}
      </div>

      {loading && (
        <div className="grid gap-3 mt-5">
          {[0, 1, 2].map((item) => (
            <div key={item} className="rounded-2xl border border-border p-4 animate-pulse">
              <div className="h-4 w-2/3 bg-[#242631] rounded" />
              <div className="h-3 w-full bg-[#1a1c24] rounded mt-3" />
              <div className="h-3 w-5/6 bg-[#1a1c24] rounded mt-2" />
            </div>
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="mt-5 rounded-2xl border border-border p-5">
          <h3 className="font-semibold">Источник временно недоступен</h3>
          <p className="text-sm text-muted mt-2">{error}</p>
        </div>
      )}

      {!loading && !error && data && data.items.length === 0 && (
        <div className="mt-5 rounded-2xl border border-border p-5">
          <h3 className="font-semibold">Пустой результат</h3>
          <p className="text-sm text-muted mt-2">Сторонний API ответил успешно, но не вернул новостей по текущему запросу.</p>
        </div>
      )}

      {!loading && !error && data && data.items.length > 0 && (
        <div className="grid gap-3 mt-5">
          {data.message && (
            <div className="rounded-2xl border border-border p-4 text-sm text-muted">
              {data.message}
            </div>
          )}
          {data.items.map((item) => (
            <article key={`${item.title}-${item.published_at}`} className="rounded-2xl border border-border p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-semibold text-lg">{item.title}</h3>
                  <p className="text-sm text-muted mt-1">
                    {item.source} • {formatDate(item.published_at)}
                  </p>
                </div>
                {item.url && (
                  <a className="btn" href={item.url} target="_blank" rel="noreferrer">
                    Открыть
                  </a>
                )}
              </div>
              <p className="text-sm mt-3 leading-relaxed">{item.summary}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
