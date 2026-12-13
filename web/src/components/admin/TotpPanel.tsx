"use client";

import { FormEvent, useEffect, useState } from "react";
import { AdminField, AdminFlash, AdminPanel } from "@/components/admin/AdminUi";

type Stage = "loading" | "off" | "setup" | "on";

export function TotpPanel() {
  const [stage, setStage] = useState<Stage>("loading");
  const [secret, setSecret] = useState("");
  const [uri, setUri] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const res = await fetch("/api/admin/me");
      if (!res.ok || !active) return;
      const data = (await res.json()) as { totpEnabled?: boolean };
      setStage(data.totpEnabled ? "on" : "off");
    })();
    return () => {
      active = false;
    };
  }, []);

  async function startSetup() {
    setErr("");
    setMsg("");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/2fa/setup", { method: "POST" });
      const data = (await res.json().catch(() => null)) as { secret?: string; uri?: string } | null;
      if (!res.ok || !data?.secret || !data.uri) {
        setErr("Не удалось начать настройку. Обновите страницу");
        return;
      }
      setSecret(data.secret);
      setUri(data.uri);
      setStage("setup");
    } finally {
      setBusy(false);
    }
  }

  async function onEnable(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const fd = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/admin/2fa/enable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: String(fd.get("code") ?? "").trim() }),
      });
      if (!res.ok) {
        setErr("Код не подошёл. Проверьте время на телефоне и попробуйте снова");
        return;
      }
      setSecret("");
      setUri("");
      setMsg("Двухфакторная защита включена");
      setStage("on");
    } finally {
      setBusy(false);
    }
  }

  async function onDisable(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const fd = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/admin/2fa/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: String(fd.get("password") ?? ""),
          code: String(fd.get("code") ?? "").trim(),
        }),
      });
      if (!res.ok) {
        setErr("Пароль или код неверны");
        return;
      }
      setMsg("Двухфакторная защита отключена");
      setStage("off");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminPanel title="Двухфакторная защита" meta={stage === "on" ? "включена" : stage === "off" ? "выключена" : undefined}>
      <div className="np-admin__form">
        {stage === "off" ? (
          <>
            <p>Код из приложения-аутентификатора будет запрашиваться при каждом входе.</p>
            <button type="button" className="np-admin__btn" onClick={startSetup} disabled={busy}>
              Включить
            </button>
          </>
        ) : null}

        {stage === "setup" ? (
          <form className="np-admin__form" onSubmit={onEnable}>
            <p>Добавьте аккаунт в Google Authenticator или аналог: введите ключ вручную или откройте ссылку на телефоне.</p>
            <AdminField label="Ключ">
              <input readOnly value={secret} onFocus={(e) => e.currentTarget.select()} />
            </AdminField>
            <p><a href={uri}>Открыть в приложении-аутентификаторе</a></p>
            <AdminField label="Код из приложения" hint="6 цифр">
              <input name="code" inputMode="numeric" pattern="\d{6}" maxLength={6} required autoComplete="one-time-code" />
            </AdminField>
            <button type="submit" className="np-admin__btn" disabled={busy}>
              Подтвердить и включить
            </button>
          </form>
        ) : null}

        {stage === "on" ? (
          <form className="np-admin__form" onSubmit={onDisable}>
            <p>Чтобы отключить защиту, введите текущий пароль и код из приложения.</p>
            <AdminField label="Текущий пароль">
              <input name="password" type="password" required autoComplete="current-password" />
            </AdminField>
            <AdminField label="Код из приложения">
              <input name="code" inputMode="numeric" pattern="\d{6}" maxLength={6} required autoComplete="one-time-code" />
            </AdminField>
            <button type="submit" className="np-admin__btn np-admin__btn--ghost" disabled={busy}>
              Отключить
            </button>
          </form>
        ) : null}

        {err ? <AdminFlash tone="err">{err}</AdminFlash> : null}
        {msg ? <AdminFlash tone="ok">{msg}</AdminFlash> : null}
      </div>
    </AdminPanel>
  );
}
