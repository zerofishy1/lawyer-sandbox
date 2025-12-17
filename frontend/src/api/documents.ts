import { authFetch } from "./authFetch";



export type AnalyzeResponse = { doc_id: number; issues: any[] };

export async function analyzeDocument(id: number, rules: any): Promise<AnalyzeResponse> {
  const r = await authFetch(`/api/v1/documents/${id}/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(rules ?? {}),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.detail || "analyze failed");
  return data as AnalyzeResponse;
}

export type DocumentOut = {
  id: number; name: string; text: string; blocks: string[];
  created_at: string; updated_at: string;
};

export async function createDocument(body: { name: string; text: string }): Promise<DocumentOut> {
  const r = await authFetch(`/api/v1/documents`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.message || data?.detail || "create failed");
  return data;
}

export async function listDocuments() {
  const r = await authFetch(`/api/v1/documents`);
  if (!r.ok) throw new Error("list failed");
  return r.json() as Promise<{ items: DocumentOut[]; meta: { page: number; size: number; total: number } }>;
}

export async function getDocument(id: number): Promise<DocumentOut> {
  const r = await authFetch(`/api/v1/documents/${id}`);
  if (!r.ok) throw new Error("not found");
  return r.json();
}