import { useEffect, useMemo, useState } from "react";

import type { AccountRole, AuthUser } from "../auth/types";
import { listUsers, updateUserRole } from "../api/auth";
import { PERMISSIONS } from "../auth/permissions";
import { setUser, useAuthStore } from "../store/authStore";

const ROLE_OPTIONS: AccountRole[] = ["user", "manager", "admin"];

export default function Settings() {
  const canManageRoles = useAuthStore((s) =>
    !!s.user?.permissions.includes(PERMISSIONS.USER_ROLE_MANAGE),
  );
  const currentUserId = useAuthStore((s) => s.user?.id ?? null);

  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingUserId, setSavingUserId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sortedUsers = useMemo(
    () => [...users].sort((a, b) => a.id - b.id),
    [users],
  );

  useEffect(() => {
    if (!canManageRoles) return;

    let mounted = true;
    setLoading(true);
    setError(null);

    listUsers()
      .then((items) => {
        if (mounted) setUsers(items);
      })
      .catch((e: unknown) => {
        if (mounted) setError(e instanceof Error ? e.message : "Не удалось загрузить пользователей");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [canManageRoles]);

  const onRoleChange = async (userId: number, nextRole: AccountRole) => {
    setSavingUserId(userId);
    setError(null);
    try {
      const updated = await updateUserRole(userId, nextRole);
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      if (currentUserId === userId) setUser(updated);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Не удалось обновить роль");
    } finally {
      setSavingUserId(null);
    }
  };

  if (!canManageRoles) {
    return (
      <div className="grid gap-4 max-w-xl">
        <div className="section-title">Настройки</div>
        <div className="card p-4 text-danger">Недостаточно прав для управления ролями пользователей.</div>
      </div>
    );
  }

  return (
    <div className="grid gap-4 max-w-4xl">
      <div className="section-title">Настройки доступа (RBAC)</div>
      <div className="card p-4 overflow-x-auto">
        {loading && <div className="text-muted text-sm">Загрузка пользователей...</div>}
        {!loading && (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted border-b border-border">
                <th className="py-2 pr-3">ID</th>
                <th className="py-2 pr-3">Пользователь</th>
                <th className="py-2 pr-3">Роль</th>
                <th className="py-2">Права</th>
              </tr>
            </thead>
            <tbody>
              {sortedUsers.map((u) => (
                <tr key={u.id} className="border-b border-border/60">
                  <td className="py-2 pr-3">{u.id}</td>
                  <td className="py-2 pr-3">{u.username}</td>
                  <td className="py-2 pr-3">
                    <select
                      className="input h-9"
                      value={u.role}
                      disabled={savingUserId === u.id}
                      onChange={(e) => onRoleChange(u.id, e.target.value as AccountRole)}
                    >
                      {ROLE_OPTIONS.map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2">{u.permissions.join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!loading && sortedUsers.length === 0 && (
          <div className="text-muted text-sm">Пользователи не найдены.</div>
        )}
      </div>
      {error && <div className="text-danger text-sm">{error}</div>}
    </div>
  );
}
