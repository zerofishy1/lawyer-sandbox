import { API } from "./auth";

export type LegalUpdate = {
  title: string;
  summary: string;
  source: string;
  url: string | null;
  image_url: string | null;
  published_at: string | null;
};

export type LegalUpdatesResponse = {
  items: LegalUpdate[];
  source: "live" | "cache" | "stale-cache" | "fallback";
  degraded: boolean;
  message: string | null;
  fetched_at: string;
};

export async function fetchLegalUpdates(): Promise<LegalUpdatesResponse> {
  const response = await fetch(`${API}/api/v1/public/legal-updates`);
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.detail || "Не удалось загрузить внешние данные");
  }
  return data as LegalUpdatesResponse;
}
