"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { AdminField, AdminFlash } from "@/components/admin/AdminUi";

function safeNext(raw: string | null, locale: string): string {
  const fallback = `/${locale}/admin`;
  if (!raw || !/^\/(?:ru|uz)\/admin(?:[/?#]|$)/.test(raw) || raw.includes("\\")) {
    return fallback;
  }
  return raw;
}

export default function AdminLoginPage() {
  const router = useRouter();
  const params = useParams<{ locale: string }>();
  const search = useSearchParams();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [step, setStep] = useState<"password" | "totp">("password");

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/admin/me?probe=1");
      const data = (await res.json().catch(() => null)) as { authenticated?: boolean } | null;
      if (!res.ok || !data?.authenticated) return;
      router.replace(safeNext(search.get("next"), params.locale));
    })();
  }, [params.locale, router, search]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError("");
    const fd = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: fd.get("email"),
          password: fd.get("password"),
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { message?: string } | null;
        setError(
          res.status === 429 || res.status === 503
            ? data?.message || "Слишком много попыток. Попробуйте позже"
            : "Неверный email или пароль",
        );
        return;
      }
      const data = (await res.json().catch(() => null)) as { step?: string } | null;
      if (data?.step === "totp") {
        setStep("totp");
        return;
      }
      router.push(safeNext(search.get("next"), params.locale));
      router.refresh();
    } catch {
      setError("Сервер недоступен. Попробуйте через минуту");
    } finally {
      setPending(false);
    }
  }

  async function onTotp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError("");
    const fd = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/admin/login/totp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: String(fd.get("code") ?? "").trim() }),
      });
      if (!res.ok) {
        setError(
          res.status === 401
            ? "Неверный код или сессия истекла. Войдите заново"
            : "Не удалось проверить код. Попробуйте позже",
        );
        if (res.status === 401) setStep("password");
        return;
      }
      router.push(safeNext(search.get("next"), params.locale));
      router.refresh();
    } catch {
      setError("Сервер недоступен. Попробуйте через минуту");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="np-admin__login">
      <div className="np-admin__login-card">
        <div className="np-admin__login-brand">
          <div className="np-admin__brand-mark">NP</div>
          <div>
            <strong>NeyroPort</strong>
            <span>Панель управления</span>
          </div>
        </div>
        <h1>Вход</h1>
        <p>Заявки, настройки сайта и контент</p>
        {step === "totp" ? (
        <form onSubmit={onTotp}>
          <AdminField label="Код из приложения" hint="6 цифр из Google Authenticator или аналога">
            <input
              name="code"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              required
              autoFocus
              autoComplete="one-time-code"
            />
          </AdminField>
          {error ? <AdminFlash tone="err">{error}</AdminFlash> : null}
          <button type="submit" className="np-admin__btn np-admin__btn--block" disabled={pending}>
            {pending ? "Проверяем…" : "Подтвердить"}
          </button>
        </form>
        ) : (
        <form onSubmit={onSubmit}>
          <AdminField label="Email">
            <input
              name="email"
              type="email"
              required
              autoComplete="username"
              autoFocus
              placeholder="office@neyroport.uz"
            />
          </AdminField>
          <AdminField label="Пароль">
            <input
              name="password"
              type="password"
              required
              autoComplete="current-password"
            />
          </AdminField>
          {error ? <AdminFlash tone="err">{error}</AdminFlash> : null}
          <button type="submit" className="np-admin__btn np-admin__btn--block" disabled={pending}>
            {pending ? "Входим…" : "Войти"}
          </button>
        </form>
        )}
      </div>
    </div>
  );
}
