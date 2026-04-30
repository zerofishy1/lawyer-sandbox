import { expect, test, type Page } from "@playwright/test";

function buildDocument(id: number, name: string, text: string, ownerId = 1) {
  const blocks = text
    .split(/\n\s*\n/)
    .map((item) => item.trim())
    .filter(Boolean);
  return {
    id,
    name,
    text,
    blocks,
    owner_id: ownerId,
    files_count: 0,
    created_at: `2026-04-${String(id).padStart(2, "0")}T10:00:00Z`,
    updated_at: `2026-04-${String(id).padStart(2, "0")}T10:00:00Z`,
  };
}

async function installWindowOverrides(page: Page) {
  await page.addInitScript(() => {
    window.confirm = () => true;
    (window as any).__openedUrls = [];
    window.open = ((url?: string | URL | undefined) => {
      (window as any).__openedUrls.push(String(url ?? ""));
      return null;
    }) as typeof window.open;
  });
}

async function installAppMocks(page: Page, role: "user" | "manager" = "user") {
  await installWindowOverrides(page);

  const permissions =
    role === "manager"
      ? [
          "documents:create",
          "documents:read",
          "documents:update",
          "documents:analyze",
          "documents:download",
        ]
      : [
          "documents:create",
          "documents:read",
          "documents:update",
          "documents:delete",
          "documents:analyze",
          "documents:download",
        ];

  const currentUser = {
    id: 1,
    username: role === "manager" ? "kate" : "anna",
    role,
    permissions,
    created_at: "2026-04-15T10:00:00Z",
  };

  const docs = [
    buildDocument(1, "Alpha memo", "A1"),
    buildDocument(2, "Beta contract", "B1\n\nB2"),
    buildDocument(3, "Delta lease", "D1\n\nD2"),
    buildDocument(4, "Echo note", "E1"),
    buildDocument(5, "Foxtrot annex", "F1"),
  ];
  const attachments = new Map<number, Array<{ id: number; document_id: number; filename: string; content_type: string; size_bytes: number; created_at: string }>>();
  let nextDocId = 6;
  let nextFileId = 1;
  let downloadHits = 0;

  const withFileCount = (doc: (typeof docs)[number]) => ({
    ...doc,
    files_count: attachments.get(doc.id)?.length ?? 0,
  });

  await page.route("**/auth/login", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        access: { access_token: `token-${role}`, token_type: "bearer" },
        user: currentUser,
      }),
    });
  });

  await page.route("**/auth/logout", async (route) => {
    await route.fulfill({ status: 204, body: "" });
  });

  await page.route("**/auth/refresh", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ access_token: `restored-${role}`, token_type: "bearer" }),
    });
  });

  await page.route("**/auth/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(currentUser),
    });
  });

  await page.route("**/api/v1/documents**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();
    const parts = path.split("/").filter(Boolean);

    if (path === "/api/v1/documents" && method === "POST") {
      const body = JSON.parse(request.postData() || "{}");
      const doc = buildDocument(nextDocId++, body.name, body.text);
      docs.unshift(doc);
      await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify(withFileCount(doc)) });
      return;
    }

    if (path === "/api/v1/documents" && method === "GET") {
      let items = docs.map(withFileCount);
      const q = url.searchParams.get("q")?.trim().toLowerCase();
      const minBlocks = Number(url.searchParams.get("min_blocks") || "");
      const hasFiles = url.searchParams.get("has_files");
      const sortBy = url.searchParams.get("sort_by") || "created_at";
      const sortOrder = url.searchParams.get("sort_order") || "desc";
      const pageValue = Number(url.searchParams.get("page") || "1");
      const size = Number(url.searchParams.get("size") || "10");

      if (q) {
        items = items.filter((doc) => doc.name.toLowerCase().includes(q) || doc.text.toLowerCase().includes(q));
      }
      if (Number.isFinite(minBlocks)) {
        items = items.filter((doc) => doc.blocks.length >= minBlocks);
      }
      if (hasFiles === "true") {
        items = items.filter((doc) => doc.files_count > 0);
      }
      if (hasFiles === "false") {
        items = items.filter((doc) => doc.files_count === 0);
      }

      items.sort((left, right) => {
        const direction = sortOrder === "asc" ? 1 : -1;
        if (sortBy === "name") return left.name.localeCompare(right.name) * direction;
        if (sortBy === "blocks") return (left.blocks.length - right.blocks.length) * direction;
        return left.created_at.localeCompare(right.created_at) * direction;
      });

      const total = items.length;
      const offset = (pageValue - 1) * size;
      const paged = items.slice(offset, offset + size);

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items: paged,
          meta: { page: pageValue, size, total },
        }),
      });
      return;
    }

    if (parts[0] === "api" && parts[1] === "v1" && parts[2] === "documents" && parts[4] === "files") {
      const docId = Number(parts[3]);
      const docFiles = attachments.get(docId) ?? [];

      if (parts.length === 5 && method === "GET") {
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(docFiles) });
        return;
      }

      if (parts.length === 5 && method === "POST") {
        const body = request.postDataBuffer()?.toString("utf-8") || "";
        const filename = body.match(/filename="([^"]+)"/)?.[1] || "attachment.txt";
        const file = {
          id: nextFileId++,
          document_id: docId,
          filename,
          content_type: filename.endsWith(".txt") ? "text/plain" : "application/octet-stream",
          size_bytes: body.length,
          created_at: "2026-04-15T11:00:00Z",
        };
        attachments.set(docId, [file, ...docFiles]);
        await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify(file) });
        return;
      }

      if (parts.length === 7 && parts[6] === "download" && method === "GET") {
        const fileId = Number(parts[5]);
        downloadHits += 1;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ url: `https://storage.test/doc-${docId}/file-${fileId}` }),
        });
        return;
      }

      if (parts.length === 6 && method === "DELETE") {
        const fileId = Number(parts[5]);
        attachments.set(
          docId,
          docFiles.filter((file) => file.id !== fileId),
        );
        await route.fulfill({ status: 204, body: "" });
        return;
      }
    }

    if (parts[0] === "api" && parts[1] === "v1" && parts[2] === "documents" && parts.length >= 4) {
      const docId = Number(parts[3]);
      const doc = docs.find((item) => item.id === docId);

      if (!doc) {
        await route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ detail: "Document not found" }) });
        return;
      }

      if (parts.length === 4 && method === "PUT") {
        const body = JSON.parse(request.postData() || "{}");
        doc.name = body.name;
        doc.text = body.text;
        doc.blocks = body.text.split(/\n\s*\n/).map((item: string) => item.trim()).filter(Boolean);
        doc.updated_at = "2026-04-15T12:00:00Z";
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(withFileCount(doc)) });
        return;
      }

      if (parts.length === 4 && method === "DELETE") {
        const index = docs.findIndex((item) => item.id === docId);
        if (index !== -1) docs.splice(index, 1);
        attachments.delete(docId);
        await route.fulfill({ status: 204, body: "" });
        return;
      }
    }

    await route.fulfill({ status: 404, body: "Unhandled mock route" });
  });

  return {
    getDownloadHits: () => downloadHits,
  };
}

test("user can create, filter, paginate, edit and delete documents with attachments", async ({ page }) => {
  const mocks = await installAppMocks(page, "user");

  await page.goto("/login");
  await page.getByPlaceholder("username").fill("anna");
  await page.getByPlaceholder("password").fill("password123");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto("/upload");
  await page.locator("#file").setInputFiles({
    name: "client.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Clause 1\n\nClause 2"),
  });
  await expect(page).toHaveURL(/\/sandbox$/);
  await expect(page.getByText("client.txt")).toBeVisible();

  await page.goto("/projects");
  await expect(page.getByText("Проекты / Документы")).toBeVisible();

  await page.locator("select").nth(3).selectOption("5");
  await page.getByRole("button", { name: "Вперед" }).click();
  await expect(page.getByText(/Страница 2 из 2/)).toBeVisible();
  await page.getByRole("button", { name: "Назад" }).click();

  await page.getByPlaceholder("Название или текст").fill("client");
  await page.getByRole("button", { name: "Применить" }).click();
  await expect(page.getByText("client.txt")).toBeVisible();

  const clientCard = page.locator(".card", { has: page.getByText("client.txt") }).first();
  await clientCard.locator('input[type="file"]').setInputFiles({
    name: "evidence.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("attachment body"),
  });
  await expect(page.getByText("evidence.txt")).toBeVisible();

  await page.getByRole("button", { name: "Сбросить" }).click();
  await page.locator("select").nth(0).selectOption("true");
  await expect(page.getByText("client.txt")).toBeVisible();
  await expect(page.getByText(/Всего: 1\./)).toBeVisible();

  await page.getByRole("button", { name: "Скачать" }).click();
  await expect.poll(() => mocks.getDownloadHits()).toBe(1);

  await page.getByRole("button", { name: "Редактировать" }).click();
  await page.locator('input[maxlength="100"]').fill("client-updated.txt");
  await page.locator('textarea[maxlength="100000"]').fill("Clause 1\n\nClause 2\n\nClause 3");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByText("client-updated.txt")).toBeVisible();

  const updatedCard = page.locator(".card", { has: page.getByText("client-updated.txt") }).first();
  await updatedCard.getByRole("button", { name: "Удалить" }).first().click();
  await expect(page.getByText("Ничего не найдено по текущим фильтрам.")).toBeVisible();
});

test("manager sees documents but cannot delete them in UI", async ({ page }) => {
  await installAppMocks(page, "manager");

  await page.goto("/login");
  await page.getByPlaceholder("username").fill("kate");
  await page.getByPlaceholder("password").fill("password123");
  await page.getByRole("button", { name: "Войти" }).click();

  await page.goto("/projects");
  await expect(page.getByText("Alpha memo")).toBeVisible();
  await expect(page.getByRole("button", { name: "Редактировать" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Удалить" })).toHaveCount(0);
});
