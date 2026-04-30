import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

import { useAuthStore } from "../store/authStore";
import useAppStore from "../store/useAppStore";

const appStoreInitial = useAppStore.getState();

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  document.head.innerHTML = "";
  useAuthStore.setState({ access: null, user: null });
  useAppStore.setState({
    docs: [],
    issues: {},
    rules: appStoreInitial.rules,
    currentDocId: null,
  });
  vi.restoreAllMocks();
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("open", vi.fn());
  vi.stubGlobal("confirm", vi.fn(() => true));
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
  class ResizeObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal("ResizeObserver", ResizeObserverMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
