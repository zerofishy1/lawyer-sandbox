import { useEffect, useRef, useState } from "react";
import { User, LogIn, LogOut } from "lucide-react";
import { clearAuth, useAuthStore } from "../store/authStore";
import { logout as apiLogout } from "../api/auth";
import AuthDialog from "./AuthDialog";

export default function UserMenu() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const authed = !!useAuthStore((s) => s.access);
  const ref = useRef<HTMLDivElement>(null);

  // закрытие по клику вне
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const doLogout = async () => {
    try { await apiLogout(); } finally {
      clearAuth();
      setMenuOpen(false);
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        className="btn flex items-center gap-2"
        onClick={() => setMenuOpen(o => !o)}
        aria-label="Пользователь"
      >
        <User className="w-4 h-4" />
      </button>

      {menuOpen && (
        <div className="absolute right-0 mt-2 w-48 card p-2 z-50">
          {!authed ? (
            <button
              className="w-full flex items-center gap-2 px-3 py-2 rounded hover:bg-[#1b1c22]"
              onClick={() => { setAuthOpen(true); setMenuOpen(false); }}
            >
              <LogIn className="w-4 h-4" /> Войти
            </button>
          ) : (
            <button
              className="w-full flex items-center gap-2 px-3 py-2 rounded hover:bg-[#1b1c22]"
              onClick={doLogout}
            >
              <LogOut className="w-4 h-4" /> Выйти
            </button>
          )}
        </div>
      )}

      <AuthDialog open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
