import { useState } from "react";
import { login } from "../api/auth";
import { setSession } from "../store/authStore";

type Props = { open: boolean; onClose: () => void };

export default function AuthDialog({ open, onClose }: Props) {
  const [u, setU] = useState(""), [p, setP] = useState("");
  const [err, setErr] = useState<string | null>(null);
  if (!open) return null;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(null);
    try {
      const data = await login(u, p);
      setSession(data.access.access_token, data.user);
      onClose();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Ошибка входа");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="card p-6 w-[360px]">
        <div className="text-lg font-semibold mb-4">Вход</div>
        <form className="grid gap-3" onSubmit={onSubmit}>
          <input className="input" placeholder="username" value={u} onChange={e=>setU(e.target.value)} />
          <input className="input" type="password" placeholder="password" value={p} onChange={e=>setP(e.target.value)} />
          {err && <div className="text-danger text-sm">{err}</div>}
          <div className="flex gap-2 justify-end">
            <button type="button" className="btn" onClick={onClose}>Отмена</button>
            <button type="submit" className="btn btn-primary">Войти</button>
          </div>
        </form>
      </div>
    </div>
  );
}
