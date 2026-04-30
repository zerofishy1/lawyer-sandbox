import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PERMISSIONS } from "../auth/permissions";
import { useAuthStore } from "../store/authStore";
import Projects from "./Projects";

const listDocumentsMock = vi.fn();
const listDocumentFilesMock = vi.fn();
const updateDocumentMock = vi.fn();
const deleteDocumentMock = vi.fn();
const uploadDocumentFileMock = vi.fn();
const getDocumentFileDownloadUrlMock = vi.fn();
const deleteDocumentFileMock = vi.fn();

vi.mock("../api/documents", () => ({
  listDocuments: (...args: unknown[]) => listDocumentsMock(...args),
  listDocumentFiles: (...args: unknown[]) => listDocumentFilesMock(...args),
  updateDocument: (...args: unknown[]) => updateDocumentMock(...args),
  deleteDocument: (...args: unknown[]) => deleteDocumentMock(...args),
  uploadDocumentFile: (...args: unknown[]) => uploadDocumentFileMock(...args),
  getDocumentFileDownloadUrl: (...args: unknown[]) => getDocumentFileDownloadUrlMock(...args),
  deleteDocumentFile: (...args: unknown[]) => deleteDocumentFileMock(...args),
}));

function SearchEcho() {
  const location = useLocation();
  return <div data-testid="search-echo">{location.search}</div>;
}

const baseDocument = {
  id: 7,
  name: "Contract Alpha",
  text: "Clause 1\n\nClause 2",
  blocks: ["Clause 1", "Clause 2"],
  owner_id: 1,
  files_count: 1,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

describe("Projects page", () => {
  beforeEach(() => {
    listDocumentsMock.mockReset();
    listDocumentFilesMock.mockReset();
    updateDocumentMock.mockReset();
    deleteDocumentMock.mockReset();
    uploadDocumentFileMock.mockReset();
    getDocumentFileDownloadUrlMock.mockReset();
    deleteDocumentFileMock.mockReset();

    listDocumentsMock.mockResolvedValue({
      items: [baseDocument],
      meta: { page: 2, size: 5, total: 12 },
    });
    listDocumentFilesMock.mockResolvedValue([]);

    useAuthStore.setState({
      access: "token",
      user: {
        id: 1,
        username: "anna",
        role: "user",
        permissions: [
          PERMISSIONS.DOCUMENT_READ,
          PERMISSIONS.DOCUMENT_UPDATE,
          PERMISSIONS.DOCUMENT_DELETE,
          PERMISSIONS.DOCUMENT_DOWNLOAD,
        ],
        created_at: new Date().toISOString(),
      },
    });
  });

  it("reads query params and requests paginated list from backend", async () => {
    render(
      <MemoryRouter
        initialEntries={["/projects?page=2&size=5&q=contract&min_blocks=1&has_files=true&sort_by=name&sort_order=asc"]}
      >
        <Routes>
          <Route
            path="/projects"
            element={
              <>
                <Projects />
                <SearchEcho />
              </>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() =>
      expect(listDocumentsMock).toHaveBeenCalledWith({
        page: 2,
        size: 5,
        q: "contract",
        min_blocks: 1,
        has_files: true,
        sort_by: "name",
        sort_order: "asc",
      }),
    );

    expect(screen.getByText("Contract Alpha")).toBeInTheDocument();
    expect(screen.getByText(/Страница 2 из 3/)).toBeInTheDocument();
    expect(screen.getByTestId("search-echo")).toHaveTextContent("sort_by=name");
  });

  it("updates search params when user applies new search", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/projects"]}>
        <Routes>
          <Route
            path="/projects"
            element={
              <>
                <Projects />
                <SearchEcho />
              </>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByText("Contract Alpha")).toBeInTheDocument());
    await user.clear(screen.getByPlaceholderText("Название или текст"));
    await user.type(screen.getByPlaceholderText("Название или текст"), "lease");
    await user.click(screen.getByRole("button", { name: "Применить" }));

    await waitFor(() => expect(screen.getByTestId("search-echo")).toHaveTextContent("q=lease"));
    expect(screen.getByTestId("search-echo")).toHaveTextContent("page=1");
  });

  it("hides delete action for roles without delete permission", async () => {
    useAuthStore.setState({
      access: "token",
      user: {
        id: 2,
        username: "kate",
        role: "manager",
        permissions: [
          PERMISSIONS.DOCUMENT_READ,
          PERMISSIONS.DOCUMENT_UPDATE,
          PERMISSIONS.DOCUMENT_DOWNLOAD,
        ],
        created_at: new Date().toISOString(),
      },
    });

    render(
      <MemoryRouter initialEntries={["/projects"]}>
        <Routes>
          <Route path="/projects" element={<Projects />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByText("Contract Alpha")).toBeInTheDocument());
    expect(screen.queryByRole("button", { name: "Удалить" })).not.toBeInTheDocument();
  });

  it("shows backend errors without crashing the page", async () => {
    listDocumentsMock.mockRejectedValueOnce(new Error("Backend failed"));

    render(
      <MemoryRouter initialEntries={["/projects"]}>
        <Routes>
          <Route path="/projects" element={<Projects />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByText("Backend failed")).toBeInTheDocument());
  });
});
