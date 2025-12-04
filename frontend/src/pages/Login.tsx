import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { setAccess } from "../store/authStore";


// простой клиент логина
const API = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:4000";
async function login(username: string, password: string) {
  const r = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",                 // ВАЖНО: чтобы сохранилась refresh-кука
    body: JSON.stringify({ username, password })
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.detail || "login failed");
  return data.access.access_token as string;
}
console.log("API =", API);

export default function Login() {
  const [u, setU] = useState(""); const [p, setP] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const nav = useNavigate();
  const loc = useLocation() as any;
  const backTo = loc.state?.from?.pathname || "/";

  return (
    <div className="card p-6 max-w-sm mx-auto">
      <h1 className="text-xl font-semibold mb-4">Вход</h1>
      <form className="grid gap-3" onSubmit={async (e) => {
        e.preventDefault(); setErr(null);
        try {
          const access = await login(u, p);
          setAccess(access);
          nav(backTo, { replace: true });
        } catch (e:any) { setErr(e.message || "Ошибка входа"); }
      }}>
        <input className="input" placeholder="username" value={u} onChange={e=>setU(e.target.value)} />
        <input className="input" type="password" placeholder="password" value={p} onChange={e=>setP(e.target.value)} />
        <button className="btn btn-primary" type="submit">Войти</button>
        {err && <div className="text-danger text-sm">{err}</div>}
      </form>
    </div>
  );
}