import type { ReactNode } from "react";
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { LogOut, Shield, User } from "lucide-react";

import { me, logout as apiLogout, refresh } from "./api/auth";
import { PERMISSIONS } from "./auth/permissions";
import Seo from "./components/Seo";
import RequireAuth from "./RequireAuth";
import RequirePermission from "./RequirePermission";
import { clearAuth, getAccess, getUser, setAccess, setUser, useAuthStore } from "./store/authStore";
import useAppStore from "./store/useAppStore";

const Home = lazy(() => import("./pages/Home"));
const Features = lazy(() => import("./pages/Features"));
const About = lazy(() => import("./pages/About"));
const Login = lazy(() => import("./pages/Login"));
const Forbidden = lazy(() => import("./pages/Forbidden"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Projects = lazy(() => import("./pages/Projects"));
const Upload = lazy(() => import("./pages/Upload"));
const Sandbox = lazy(() => import("./pages/Sandbox"));
const Rules = lazy(() => import("./pages/Rules"));
const Settings = lazy(() => import("./pages/Settings"));

const PROTECTED_ROUTE_PREFIXES = ["/dashboard", "/projects", "/upload", "/sandbox", "/rules", "/settings"];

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
      <LinkItem to="/dashboard">Дашборд</LinkItem>
      <LinkItem to="/projects">Проекты</LinkItem>
      <LinkItem to="/upload">Загрузка</LinkItem>
      <LinkItem to="/sandbox">Песочница</LinkItem>
      <LinkItem to="/rules">Правила</LinkItem>
      {canManageRoles && <LinkItem to="/settings">Настройки</LinkItem>}
      <div className="mt-auto" />
      <LinkItem to="/about">О системе</LinkItem>
    </aside>
  );
}

function Topbar() {
  const { docs } = useAppStore();
  const nav = useNavigate();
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
          onClick={() => setMenuOpen((open) => !open)}
          aria-label="Пользователь"
        >
          <User className="w-4 h-4" />
        </button>

        {menuOpen && (
          <div className="absolute right-0 top-10 w-52 card p-2 z-50">
            <button
              className="w-full flex items-center gap-2 px-3 py-2 rounded hover:bg-[#1b1c22]"
              onClick={handleLogout}
            >
              <LogOut className="w-4 h-4" />
              Выйти
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

function PublicLayout() {
  const access = useAuthStore((s) => s.access);

  return (
    <div className="min-h-full bg-[radial-gradient(circle_at_top_left,_rgba(91,140,255,0.12),_transparent_30%),radial-gradient(circle_at_bottom_right,_rgba(71,219,180,0.08),_transparent_24%)]">
      <header className="border-b border-border bg-bg/80 backdrop-blur">
        <div className="max-w-[1200px] mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3">
            <img
              src="/favicon.svg"
              alt="Логотип Legal Sandbox"
              className="w-9 h-9"
              loading="lazy"
              decoding="async"
            />
            <div>
              <div className="font-semibold">Legal Sandbox</div>
              <div className="text-xs text-muted">Документы, файлы, роли, SEO</div>
            </div>
          </Link>

          <nav className="flex items-center gap-2 text-sm">
            <LinkItem to="/">Главная</LinkItem>
            <LinkItem to="/features">Возможности</LinkItem>
            <LinkItem to="/about">О системе</LinkItem>
            <Link to={access ? "/dashboard" : "/login"} className="btn btn-primary">
              {access ? "Рабочая область" : "Войти"}
            </Link>
          </nav>
        </div>
      </header>

      <main className="p-4 max-w-[1200px] mx-auto w-full">
        <Outlet />
      </main>

      <footer className="p-4 border-t border-border text-muted text-sm text-center">
        © {new Date().getFullYear()} Legal Sandbox
      </footer>
    </div>
  );
}

function PrivateLayout() {
  const { pathname } = useLocation();
  const titleMap: Record<string, string> = {
    "/dashboard": "Рабочая панель",
    "/projects": "Документы и проекты",
    "/upload": "Загрузка документа",
    "/sandbox": "Песочница анализа",
    "/rules": "Правила анализа",
    "/settings": "Настройки доступа",
  };

  return (
    <div className="min-h-full grid grid-cols-1 md:grid-cols-[16rem_1fr]">
      <Seo
        title={`${titleMap[pathname] ?? "Закрытый раздел"} | Legal Sandbox`}
        description="Закрытый раздел приложения Legal Sandbox. Контент доступен только авторизованным пользователям."
        canonicalPath={pathname}
        noindex
      />
      <Sidebar />
      <div className="min-h-full grid grid-rows-[auto_1fr]">
        <Topbar />
        <main className="p-4 max-w-[1200px] mx-auto w-full">
          <Outlet />
        </main>
        <footer className="p-4 border-t border-border text-muted text-sm">
          © {new Date().getFullYear()} Legal Sandbox
        </footer>
      </div>
    </div>
  );
}

function RouteFallback() {
  return <div className="p-8 text-muted">Загрузка страницы...</div>;
}

export default function App() {
  const { pathname } = useLocation();
  const [bootstrapping, setBootstrapping] = useState(true);
  const isProtectedPath = PROTECTED_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  useEffect(() => {
    let mounted = true;

    const hydrateSession = async () => {
      if (!isProtectedPath && !getAccess() && !getUser()) {
        setBootstrapping(false);
        return;
      }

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
  }, [isProtectedPath]);

  if (bootstrapping && isProtectedPath) {
    return <div className="p-8 text-muted">Проверка сессии...</div>;
  }

  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/features" element={<Features />} />
          <Route path="/about" element={<About />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forbidden" element={<Forbidden />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<PrivateLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/upload" element={<Upload />} />
            <Route path="/sandbox" element={<Sandbox />} />
            <Route path="/rules" element={<Rules />} />
            <Route element={<RequirePermission permission={PERMISSIONS.USER_ROLE_MANAGE} />}>
              <Route path="/settings" element={<Settings />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
