import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { login } from "../api/auth";
import Seo from "../components/Seo";
import { setSession } from "../store/authStore";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const nav = useNavigate();
  const loc = useLocation() as { state?: { from?: { pathname?: string } } };
  const backTo = loc.state?.from?.pathname || "/dashboard";

  return (
    <div className="card p-6 max-w-sm mx-auto">
      <Seo
        title="Вход в Legal Sandbox"
        description="Страница входа в закрытую часть приложения Legal Sandbox."
        canonicalPath="/login"
        noindex
      />
      <h1 className="text-xl font-semibold mb-4">Вход</h1>
      <form
        className="grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setErr(null);
          try {
            const data = await login(username, password);
            setSession(data.access.access_token, data.user);
            nav(backTo, { replace: true });
          } catch (error: unknown) {
            setErr(error instanceof Error ? error.message : "Ошибка входа");
          }
        }}
      >
        <input
          className="input"
          placeholder="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <input
          className="input"
          type="password"
          placeholder="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button className="btn btn-primary" type="submit">
          Войти
        </button>
        {err && <div className="text-danger text-sm">{err}</div>}
      </form>
    </div>
  );
}
