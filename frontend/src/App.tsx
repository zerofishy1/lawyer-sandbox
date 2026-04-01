import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { LogIn, LogOut, Shield, User } from "lucide-react";

import { me, logout as apiLogout, refresh } from "./api/auth";
import { PERMISSIONS } from "./auth/permissions";
import AuthDialog from "./components/AuthDialog";
import RequireAuth from "./RequireAuth";
import RequirePermission from "./RequirePermission";
import About from "./pages/About";
import Dashboard from "./pages/Dashboard";
import Forbidden from "./pages/Forbidden";
import Login from "./pages/Login";
import NotFound from "./pages/NotFound";
import Projects from "./pages/Projects";
import Rules from "./pages/Rules";
import Sandbox from "./pages/Sandbox";
import Settings from "./pages/Settings";
import Upload from "./pages/Upload";
import { clearAuth, getAccess, getUser, setAccess, setUser, useAuthStore } from "./store/authStore";
import useAppStore from "./store/useAppStore";

const LinkItem = ({ to, children }: { to: string; children: ReactNode }) => (
  <NavLink
    to={to}
    end
    className={({ isActive }) =>
      "px-3 py-2 rounded-xl hover:bg-[#1b1c22] transition " +
      (isActive ? "bg-[#1b1c22] text-white" : "text-muted")
    }
  >
    {children}
  </NavLink>
);

function Sidebar() {
  const canManageRoles = useAuthStore((s) =>
    !!s.user?.permissions.includes(PERMISSIONS.USER_ROLE_MANAGE),
  );

  return (
    <aside className="hidden md:flex flex-col gap-1 p-3 w-64 border-r border-border">
      <div className="flex items-center gap-2 mb-2 p-2">
        <span className="text-2xl">⚖️</span>
        <div>
          <div className="font-bold leading-tight">Legal Sandbox</div>
          <div className="text-xs text-muted">Песочница правок</div>
        </div>
      </div>
      <LinkItem to="/">Дашборд</LinkItem>
      <LinkItem to="/projects">Проекты</LinkItem>
      <LinkItem to="/upload">Загрузка</LinkItem>
      <LinkItem to="/sandbox">Песочница</LinkItem>
      <LinkItem to="/rules">Правила</LinkItem>
      {canManageRoles && <LinkItem to="/settings">Настройки</LinkItem>}
      <div className="mt-auto"></div>
      <LinkItem to="/about">О системе</LinkItem>
    </aside>
  );
}

function Topbar({ onLoginClick }: { onLoginClick: () => void }) {
  const { docs } = useAppStore();
  const nav = useNavigate();
  const access = useAuthStore((s) => s.access);
  const user = useAuthStore((s) => s.user);

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const handleLogout = async () => {
    try {
      await apiLogout();
    } finally {
      clearAuth();
      setMenuOpen(false);
      nav("/login");
    }
  };

  return (
    <header className="flex items-center justify-between p-3 border-b border-border sticky top-0 bg-bg/80 backdrop-blur z-10">
      <div className="md:hidden">
        <span className="font-bold">Legal Sandbox</span>
      </div>

      <div className="relative flex items-center gap-3" ref={menuRef}>
        <div className="text-sm text-muted">Документов: {docs.length}</div>
        {user && (
          <div className="hidden md:flex items-center gap-2 text-xs text-muted">
            <Shield className="w-3 h-3" />
            <span>{user.username}</span>
            <span className="uppercase">{user.role}</span>
          </div>
        )}

        <button
          className="btn flex items-center gap-2"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="Пользователь"
        >
          <User className="w-4 h-4" />
        </button>

        {menuOpen && (
          <div className="absolute right-0 top-10 w-52 card p-2 z-50">
            {!access ? (
              <button
                className="w-full flex items-center gap-2 px-3 py-2 rounded hover:bg-[#1b1c22]"
                onClick={() => {
                  setMenuOpen(false);
                  onLoginClick();
                }}
              >
                <LogIn className="w-4 h-4" />
                Войти
              </button>
            ) : (
              <button
                className="w-full flex items-center gap-2 px-3 py-2 rounded hover:bg-[#1b1c22]"
                onClick={handleLogout}
              >
                <LogOut className="w-4 h-4" />
                Выйти
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const isLoginRoute = pathname === "/login";
  const [authOpen, setAuthOpen] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(true);

  useEffect(() => {
    let mounted = true;

    const hydrateSession = async () => {
      if (getAccess() && getUser()) {
        setBootstrapping(false);
        return;
      }

      try {
        const refreshed = await refresh();
        if (!mounted) return;
        setAccess(refreshed.access_token);
        const current = await me();
        if (!mounted) return;
        setUser(current);
      } catch {
        if (mounted) clearAuth();
      } finally {
        if (mounted) setBootstrapping(false);
      }
    };

    hydrateSession();
    return () => {
      mounted = false;
    };
  }, []);

  if (bootstrapping && !isLoginRoute) {
    return <div className="p-8 text-muted">Проверка сессии...</div>;
  }

  return (
    <div className="min-h-full grid grid-cols-1 md:grid-cols-[16rem_1fr]">
      {!isLoginRoute && <Sidebar />}
      <div className="min-h-full grid grid-rows-[auto_1fr]">
        {!isLoginRoute && <Topbar onLoginClick={() => setAuthOpen(true)} />}
        <main className="p-4 max-w-[1200px] mx-auto w-full">
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/forbidden" element={<Forbidden />} />

            <Route element={<RequireAuth />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/projects" element={<Projects />} />
              <Route path="/upload" element={<Upload />} />
              <Route path="/sandbox" element={<Sandbox />} />
              <Route path="/rules" element={<Rules />} />
              <Route path="/about" element={<About />} />

              <Route element={<RequirePermission permission={PERMISSIONS.USER_ROLE_MANAGE} />}>
                <Route path="/settings" element={<Settings />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>

        {!isLoginRoute && (
          <footer className="p-4 border-t border-border text-muted text-sm">
            © {new Date().getFullYear()} Legal Sandbox
          </footer>
        )}
      </div>

      {!isLoginRoute && <AuthDialog open={authOpen} onClose={() => setAuthOpen(false)} />}
    </div>
  );
}
