import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { PERMISSIONS } from "../auth/permissions";
import {
  deleteDocument,
  deleteDocumentFile,
  type DocumentFileOut,
  type DocumentOut,
  type DocumentSortBy,
  getDocumentFileDownloadUrl,
  listDocumentFiles,
  listDocuments,
  type SortOrder,
  updateDocument,
  uploadDocumentFile,
} from "../api/documents";
import { useAuthStore } from "../store/authStore";
import useAppStore from "../store/useAppStore";

function toPositiveInt(raw: string | null, fallback: number): number {
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function formatDateTime(value: string): string {
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return value;
  return dt.toLocaleString();
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

type DocumentFilesPanelProps = {
  docId: number;
  canUpdate: boolean;
  canDownload: boolean;
  onChanged: () => void;
};

function DocumentFilesPanel({ docId, canUpdate, canDownload, onChanged }: DocumentFilesPanelProps) {
  const [files, setFiles] = useState<DocumentFileOut[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const next = await listDocumentFiles(docId);
      setFiles(next);
    } catch (e: any) {
      setError(e?.message || "Не удалось получить список файлов");
    } finally {
      setLoading(false);
    }
  }, [docId]);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  const onUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !canUpdate) return;

    setUploading(true);
    setError("");
    try {
      await uploadDocumentFile(docId, file);
      await loadFiles();
      onChanged();
    } catch (e: any) {
      setError(e?.message || "Ошибка загрузки файла");
    } finally {
      setUploading(false);
    }
  };

  const onDownload = async (fileId: number) => {
    if (!canDownload) return;
    try {
      const url = await getDocumentFileDownloadUrl(docId, fileId);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e: any) {
      setError(e?.message || "Не удалось получить ссылку на скачивание");
    }
  };

  const onDelete = async (fileId: number) => {
    if (!canUpdate) return;
    const approved = window.confirm("Удалить файл?");
    if (!approved) return;
    try {
      await deleteDocumentFile(docId, fileId);
      await loadFiles();
      onChanged();
    } catch (e: any) {
      setError(e?.message || "Не удалось удалить файл");
    }
  };

  return (
    <div className="mt-4 card p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="font-semibold">Вложения</div>
        {canUpdate && (
          <label className={`btn ${uploading ? "opacity-60" : ""}`}>
            {uploading ? "Загрузка..." : "Добавить файл"}
            <input type="file" className="hidden" disabled={uploading} onChange={onUpload} />
          </label>
        )}
      </div>

      {loading && <div className="text-xs text-muted mt-2">Загрузка списка файлов...</div>}
      {error && <div className="text-xs text-danger mt-2">{error}</div>}
      {!loading && files.length === 0 && (
        <div className="text-xs text-muted mt-2">Файлы не прикреплены.</div>
      )}

      <div className="mt-2 grid gap-2">
        {files.map((file) => (
          <div key={file.id} className="border border-border rounded-xl p-2">
            <div className="text-sm font-medium">{file.filename}</div>
            <div className="text-xs text-muted">
              {formatSize(file.size_bytes)} • {file.content_type} • {formatDateTime(file.created_at)}
            </div>
            <div className="mt-2 flex gap-2">
              <button className="btn" disabled={!canDownload} onClick={() => onDownload(file.id)}>
                Скачать
              </button>
              {canUpdate && (
                <button className="btn" onClick={() => onDelete(file.id)}>
                  Удалить
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Projects() {
  const [searchParams, setSearchParams] = useSearchParams();
  const nav = useNavigate();
  const upsertServerDoc = useAppStore((s) => s.upsertServerDoc);
  const setCurrentDoc = useAppStore((s) => s.setCurrentDoc);

  const canRead = useAuthStore((s) => !!s.user?.permissions.includes(PERMISSIONS.DOCUMENT_READ));
  const canUpdate = useAuthStore((s) => !!s.user?.permissions.includes(PERMISSIONS.DOCUMENT_UPDATE));
  const canDelete = useAuthStore((s) => !!s.user?.permissions.includes(PERMISSIONS.DOCUMENT_DELETE));
  const canDownload = useAuthStore((s) => !!s.user?.permissions.includes(PERMISSIONS.DOCUMENT_DOWNLOAD));

  const page = toPositiveInt(searchParams.get("page"), 1);
  const size = toPositiveInt(searchParams.get("size"), 10);
  const q = (searchParams.get("q") || "").trim();
  const minBlocks = searchParams.get("min_blocks") || "";
  const hasFilesRaw = searchParams.get("has_files");
  const hasFiles: "any" | "true" | "false" =
    hasFilesRaw === "true" || hasFilesRaw === "false" ? hasFilesRaw : "any";

  const sortByRaw = searchParams.get("sort_by");
  const sortBy: DocumentSortBy =
    sortByRaw === "updated_at" || sortByRaw === "name" || sortByRaw === "blocks"
      ? sortByRaw
      : "created_at";
  const sortOrderRaw = searchParams.get("sort_order");
  const sortOrder: SortOrder = sortOrderRaw === "asc" ? "asc" : "desc";

  const [searchDraft, setSearchDraft] = useState(q);
  const [docs, setDocs] = useState<DocumentOut[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editText, setEditText] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setSearchDraft(q);
  }, [q]);

  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / size)), [total, size]);

  const patchParams = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") next.delete(key);
        else next.set(key, value);
      }
      setSearchParams(next);
    },
    [searchParams, setSearchParams],
  );

  useEffect(() => {
    if (!canRead) return;
    let alive = true;

    const fetchDocuments = async () => {
      setLoading(true);
      setError("");
      try {
        const parsedMinBlocks = minBlocks === "" ? undefined : Number(minBlocks);
        if (parsedMinBlocks !== undefined && (!Number.isFinite(parsedMinBlocks) || parsedMinBlocks < 0)) {
          throw new Error("Поле 'Мин. блоков' должно быть неотрицательным числом");
        }
        const response = await listDocuments({
          page,
          size,
          q: q || undefined,
          min_blocks: parsedMinBlocks,
          has_files: hasFiles === "any" ? undefined : hasFiles === "true",
          sort_by: sortBy,
          sort_order: sortOrder,
        });
        if (!alive) return;
        setDocs(response.items);
        setTotal(response.meta.total);

        const maxPage = Math.max(1, Math.ceil(response.meta.total / response.meta.size));
        if (page > maxPage) patchParams({ page: String(maxPage) });
      } catch (e: any) {
        if (!alive) return;
        setError(e?.message || "Не удалось загрузить список документов");
      } finally {
        if (alive) setLoading(false);
      }
    };

    void fetchDocuments();
    return () => {
      alive = false;
    };
  }, [canRead, hasFiles, minBlocks, page, patchParams, q, reloadKey, size, sortBy, sortOrder]);

  if (!canRead) {
    return <div className="card p-6 text-danger">Нет права на просмотр документов.</div>;
  }

  const openInSandbox = (doc: DocumentOut) => {
    const localId = upsertServerDoc({
      id: doc.id,
      name: doc.name,
      blocks: doc.blocks,
    });
    setCurrentDoc(localId);
    nav("/sandbox");
  };

  const onSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    patchParams({
      q: searchDraft || null,
      page: "1",
    });
  };

  const onResetFilters = () => {
    setSearchDraft("");
    setEditingId(null);
    setActionError("");
    setSearchParams({});
  };

  const onEditStart = (doc: DocumentOut) => {
    setActionError("");
    setEditingId(doc.id);
    setEditName(doc.name);
    setEditText(doc.text);
  };

  const onEditSave = async (docId: number) => {
    const name = editName.trim();
    const text = editText.trim();
    if (!name || !text) {
      setActionError("Название и текст документа обязательны.");
      return;
    }

    setSaving(true);
    setActionError("");
    try {
      await updateDocument(docId, { name, text });
      setEditingId(null);
      setReloadKey((v) => v + 1);
    } catch (e: any) {
      setActionError(e?.message || "Не удалось обновить документ");
    } finally {
      setSaving(false);
    }
  };

  const onDeleteDoc = async (docId: number) => {
    if (!canDelete) return;
    const approved = window.confirm("Удалить документ и все его вложения?");
    if (!approved) return;

    setActionError("");
    try {
      await deleteDocument(docId);
      if (editingId === docId) setEditingId(null);
      setReloadKey((v) => v + 1);
    } catch (e: any) {
      setActionError(e?.message || "Не удалось удалить документ");
    }
  };

  return (
    <div className="grid gap-4">
      <div className="section-title">Проекты / Документы</div>

      <form className="card p-4 grid grid-cols-1 md:grid-cols-6 gap-3" onSubmit={onSearchSubmit}>
        <div className="md:col-span-2">
          <label className="text-xs text-muted">Поиск</label>
          <input
            className="input"
            placeholder="Название или текст"
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
          />
        </div>

        <div>
          <label className="text-xs text-muted">Мин. блоков</label>
          <input
            type="number"
            min={0}
            className="input"
            value={minBlocks}
            onChange={(e) => patchParams({ min_blocks: e.target.value || null, page: "1" })}
          />
        </div>

        <div>
          <label className="text-xs text-muted">Вложения</label>
          <select
            className="input"
            value={hasFiles}
            onChange={(e) => patchParams({ has_files: e.target.value === "any" ? null : e.target.value, page: "1" })}
          >
            <option value="any">Все</option>
            <option value="true">С файлами</option>
            <option value="false">Без файлов</option>
          </select>
        </div>

        <div>
          <label className="text-xs text-muted">Сортировка</label>
          <select
            className="input"
            value={sortBy}
            onChange={(e) => patchParams({ sort_by: e.target.value, page: "1" })}
          >
            <option value="created_at">По созданию</option>
            <option value="updated_at">По обновлению</option>
            <option value="name">По названию</option>
            <option value="blocks">По числу блоков</option>
          </select>
        </div>

        <div>
          <label className="text-xs text-muted">Порядок</label>
          <select
            className="input"
            value={sortOrder}
            onChange={(e) => patchParams({ sort_order: e.target.value, page: "1" })}
          >
            <option value="desc">По убыванию</option>
            <option value="asc">По возрастанию</option>
          </select>
        </div>

        <div className="md:col-span-6 flex gap-2">
          <button className="btn btn-primary" type="submit">
            Применить
          </button>
          <button className="btn" type="button" onClick={onResetFilters}>
            Сбросить
          </button>
        </div>
      </form>

      <div className="flex items-center justify-between">
        <div className="text-sm text-muted">
          Всего: {total}. Страница {page} из {totalPages}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted">На странице</span>
          <select
            className="input w-24"
            value={size}
            onChange={(e) => patchParams({ size: e.target.value, page: "1" })}
          >
            <option value="5">5</option>
            <option value="10">10</option>
            <option value="20">20</option>
            <option value="50">50</option>
          </select>
        </div>
      </div>

      {loading && <div className="card p-6 text-muted">Загрузка документов...</div>}
      {error && <div className="card p-6 text-danger">{error}</div>}
      {actionError && <div className="card p-4 text-danger text-sm">{actionError}</div>}

      {!loading && !error && docs.length === 0 && (
        <div className="card p-6 text-muted">Ничего не найдено по текущим фильтрам.</div>
      )}

      <div className="grid gap-3">
        {docs.map((doc) => (
          <div key={doc.id} className="card p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-semibold">{doc.name}</div>
                <div className="text-xs text-muted">
                  Блоков: {doc.blocks.length} • Вложений: {doc.files_count} • Создан: {formatDateTime(doc.created_at)}
                </div>
              </div>
              <div className="flex gap-2">
                <button className="btn btn-primary" onClick={() => openInSandbox(doc)}>
                  Открыть
                </button>
                {canUpdate && (
                  <button className="btn" onClick={() => onEditStart(doc)}>
                    Редактировать
                  </button>
                )}
                {canDelete && (
                  <button className="btn" onClick={() => onDeleteDoc(doc.id)}>
                    Удалить
                  </button>
                )}
              </div>
            </div>

            {editingId === doc.id ? (
              <div className="mt-3 grid gap-2">
                <input
                  className="input"
                  value={editName}
                  maxLength={100}
                  onChange={(e) => setEditName(e.target.value)}
                />
                <textarea
                  className="input min-h-[140px]"
                  value={editText}
                  maxLength={100000}
                  onChange={(e) => setEditText(e.target.value)}
                />
                <div className="flex gap-2">
                  <button className="btn btn-primary" disabled={saving} onClick={() => onEditSave(doc.id)}>
                    {saving ? "Сохранение..." : "Сохранить"}
                  </button>
                  <button className="btn" onClick={() => setEditingId(null)}>
                    Отмена
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 text-sm text-muted whitespace-pre-wrap">
                {doc.text.slice(0, 260)}
                {doc.text.length > 260 ? "..." : ""}
              </div>
            )}

            <DocumentFilesPanel
              docId={doc.id}
              canUpdate={canUpdate}
              canDownload={canDownload}
              onChanged={() => setReloadKey((v) => v + 1)}
            />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <button
          className="btn"
          disabled={page <= 1}
          onClick={() => patchParams({ page: String(page - 1) })}
        >
          Назад
        </button>
        <button
          className="btn"
          disabled={page >= totalPages}
          onClick={() => patchParams({ page: String(page + 1) })}
        >
          Вперед
        </button>
      </div>
    </div>
  );
}
