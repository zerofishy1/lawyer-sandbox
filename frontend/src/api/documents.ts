import { authFetch } from "./authFetch";

export type AnalyzeResponse = { doc_id: number; issues: any[] };

export type DocumentSortBy = "created_at" | "updated_at" | "name" | "blocks";
export type SortOrder = "asc" | "desc";

export type DocumentOut = {
  id: number;
  name: string;
  text: string;
  blocks: string[];
  owner_id: number;
  files_count: number;
  created_at: string;
  updated_at: string;
};

export type DocumentFileOut = {
  id: number;
  document_id: number;
  filename: string;
  content_type: string;
  size_bytes: number;
  created_at: string;
};

export type ListDocumentsParams = {
  page?: number;
  size?: number;
  q?: string;
  min_blocks?: number;
  max_blocks?: number;
  has_files?: boolean;
  created_from?: string;
  created_to?: string;
  sort_by?: DocumentSortBy;
  sort_order?: SortOrder;
};

type ListDocumentsResponse = {
  items: DocumentOut[];
  meta: { page: number; size: number; total: number };
};

function normalizeErrorPayload(data: any): string | null {
  if (!data) return null;
  if (typeof data === "string") return data;
  if (typeof data.detail === "string") return data.detail;
  if (data.detail?.message) return data.detail.message;
  if (data.message) return data.message;
  if (data.code === "validation_error" && Array.isArray(data.errors)) {
    return data.errors.map((e: any) => String(e.msg || "Validation error")).join("; ");
  }
  return null;
}

async function ensureOk(response: Response, fallback: string): Promise<void> {
  if (response.ok) return;
  const data = await response.json().catch(() => null);
  throw new Error(normalizeErrorPayload(data) || fallback);
}

export async function analyzeDocument(id: number, rules: any): Promise<AnalyzeResponse> {
  const r = await authFetch(`/api/v1/documents/${id}/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(rules ?? {}),
  });
  await ensureOk(r, "analyze failed");
  return (await r.json()) as AnalyzeResponse;
}

export async function createDocument(body: { name: string; text: string }): Promise<DocumentOut> {
  const r = await authFetch(`/api/v1/documents`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  await ensureOk(r, "create failed");
  return (await r.json()) as DocumentOut;
}

export async function updateDocument(id: number, body: { name: string; text: string }): Promise<DocumentOut> {
  const r = await authFetch(`/api/v1/documents/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  await ensureOk(r, "update failed");
  return (await r.json()) as DocumentOut;
}

export async function deleteDocument(id: number): Promise<void> {
  const r = await authFetch(`/api/v1/documents/${id}`, { method: "DELETE" });
  await ensureOk(r, "delete failed");
}

export async function listDocuments(params: ListDocumentsParams = {}): Promise<ListDocumentsResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.size) qs.set("size", String(params.size));
  if (params.q) qs.set("q", params.q);
  if (typeof params.min_blocks === "number") qs.set("min_blocks", String(params.min_blocks));
  if (typeof params.max_blocks === "number") qs.set("max_blocks", String(params.max_blocks));
  if (typeof params.has_files === "boolean") qs.set("has_files", String(params.has_files));
  if (params.created_from) qs.set("created_from", params.created_from);
  if (params.created_to) qs.set("created_to", params.created_to);
  if (params.sort_by) qs.set("sort_by", params.sort_by);
  if (params.sort_order) qs.set("sort_order", params.sort_order);

  const suffix = qs.toString() ? `?${qs}` : "";
  const r = await authFetch(`/api/v1/documents${suffix}`);
  await ensureOk(r, "list failed");
  return (await r.json()) as ListDocumentsResponse;
}

export async function getDocument(id: number): Promise<DocumentOut> {
  const r = await authFetch(`/api/v1/documents/${id}`);
  await ensureOk(r, "not found");
  return (await r.json()) as DocumentOut;
}

export async function listDocumentFiles(docId: number): Promise<DocumentFileOut[]> {
  const r = await authFetch(`/api/v1/documents/${docId}/files`);
  await ensureOk(r, "list files failed");
  return (await r.json()) as DocumentFileOut[];
}

export async function uploadDocumentFile(docId: number, file: File): Promise<DocumentFileOut> {
  const form = new FormData();
  form.append("file", file);
  const r = await authFetch(`/api/v1/documents/${docId}/files`, {
    method: "POST",
    body: form,
  });
  await ensureOk(r, "upload failed");
  return (await r.json()) as DocumentFileOut;
}

export async function getDocumentFileDownloadUrl(docId: number, fileId: number): Promise<string> {
  const r = await authFetch(`/api/v1/documents/${docId}/files/${fileId}/download`);
  await ensureOk(r, "download link failed");
  const data = (await r.json()) as { url: string };
  return data.url;
}

export async function deleteDocumentFile(docId: number, fileId: number): Promise<void> {
  const r = await authFetch(`/api/v1/documents/${docId}/files/${fileId}`, { method: "DELETE" });
  await ensureOk(r, "delete file failed");
}
