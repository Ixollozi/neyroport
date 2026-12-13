"use client";

import { FormEvent, useEffect, useState } from "react";
import { TotpPanel } from "@/components/admin/TotpPanel";
import {
  AdminBadge,
  AdminEmpty,
  AdminField,
  AdminFlash,
  AdminPageHeader,
  AdminPanel,
} from "@/components/admin/AdminUi";

type AdminRow = { id: string; email: string; createdAt: string };

export default function AdminAccountPage() {
  const [users, setUsers] = useState<AdminRow[]>([]);
  const [me, setMe] = useState("");
  const [pwdMsg, setPwdMsg] = useState("");
  const [pwdErr, setPwdErr] = useState("");
  const [userMsg, setUserMsg] = useState("");
  const [userErr, setUserErr] = useState("");
  const [pwdSaving, setPwdSaving] = useState(false);
  const [userSaving, setUserSaving] = useState(false);

  async function loadUsers() {
    const res = await fetch("/api/admin/users");
    if (!res.ok) return;
    const data = await res.json();
    setUsers(data.users || []);
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      const usersRes = await fetch("/api/admin/users");
      if (usersRes.ok && active) {
        const data = await usersRes.json();
        setUsers(data.users || []);
      }
      const meRes = await fetch("/api/admin/me");
      if (!meRes.ok || !active) return;
      const data = await meRes.json();
      setMe(data.email || "");
    })();
    return () => {
      active = false;
    };
  }, []);

  async function onPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pwdSaving) return;
    setPwdMsg("");
    setPwdErr("");
    setPwdSaving(true);
    const formEl = e.currentTarget;
    const fd = new FormData(formEl);
    try {
      const res = await fetch("/api/admin/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: fd.get("currentPassword"),
          newPassword: fd.get("newPassword"),
        }),
      });
      if (!res.ok) {
        setPwdErr("Неверный текущий пароль или новый не соответствует требованиям");
        return;
      }
      setPwdMsg("Пароль обновлён");
      window.setTimeout(() => setPwdMsg(""), 2800);
      formEl.reset();
    } finally {
      setPwdSaving(false);
    }
  }

  async function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (userSaving) return;
    setUserMsg("");
    setUserErr("");
    setUserSaving(true);
    const formEl = e.currentTarget;
    const fd = new FormData(formEl);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: fd.get("email"),
          password: fd.get("password"),
        }),
      });
      if (res.status === 409) {
        setUserErr("Такой email уже есть");
        return;
      }
      if (!res.ok) {
        setUserErr("Не удалось создать менеджера");
        return;
      }
      setUserMsg("Менеджер создан — передайте временный пароль лично");
      window.setTimeout(() => setUserMsg(""), 4000);
      formEl.reset();
      void loadUsers();
    } finally {
      setUserSaving(false);
    }
  }

  return (
    <div>
      <AdminPageHeader
        title="Аккаунт"
        description="Пароль и доступ менеджеров"
      />

      <div className="np-admin__stack">
        <div className="np-admin__two-col">
          <AdminPanel
            title="Сменить пароль"
            footer={
              <button type="submit" form="pwd-form" className="np-admin__btn" disabled={pwdSaving}>
                {pwdSaving ? "Сохраняю…" : "Обновить пароль"}
              </button>
            }
          >
            <form id="pwd-form" className="np-admin__form" onSubmit={onPassword}>
              <AdminField label="Текущий пароль">
                <input name="currentPassword" type="password" required minLength={12} autoComplete="current-password" />
              </AdminField>
              <AdminField label="Новый пароль" hint="Минимум 12 символов, буквы и цифры">
                <input name="newPassword" type="password" required minLength={12} autoComplete="new-password" />
              </AdminField>
              {pwdErr ? <AdminFlash tone="err">{pwdErr}</AdminFlash> : null}
              {pwdMsg ? <AdminFlash tone="ok">{pwdMsg}</AdminFlash> : null}
            </form>
          </AdminPanel>

          <AdminPanel
            title="Новый менеджер"
            footer={
              <button type="submit" form="user-form" className="np-admin__btn" disabled={userSaving}>
                {userSaving ? "Создаю…" : "Создать доступ"}
              </button>
            }
          >
            <form id="user-form" className="np-admin__form" onSubmit={onCreate}>
              <AdminField label="Email">
                <input name="email" type="email" required autoComplete="off" />
              </AdminField>
              <AdminField label="Временный пароль" hint="Минимум 12 символов, буквы и цифры">
                <input name="password" type="password" required minLength={12} autoComplete="new-password" />
              </AdminField>
              {userErr ? <AdminFlash tone="err">{userErr}</AdminFlash> : null}
              {userMsg ? <AdminFlash tone="ok">{userMsg}</AdminFlash> : null}
            </form>
          </AdminPanel>
        </div>

        <TotpPanel />

        <AdminPanel title="Кто имеет доступ" meta={`${users.length}`} body={false}>
          <div className="np-admin__table-wrap">
            <table className="np-admin__table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Создан</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="np-admin__inline">
                        <span className="np-admin__cell-title">{u.email}</span>
                        {me && u.email === me ? (
                          <AdminBadge tone="new">это вы</AdminBadge>
                        ) : null}
                      </div>
                    </td>
                    <td>
                      <span className="np-admin__cell-sub">
                        {new Date(u.createdAt).toLocaleString("ru-RU", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!users.length ? (
              <AdminEmpty title="Пока никого нет" hint="Создайте первого менеджера справа выше" />
            ) : null}
          </div>
        </AdminPanel>
      </div>
    </div>
  );
}
