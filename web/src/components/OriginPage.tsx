"use client";

import { useEffect, useRef, useState } from "react";
import DOMPurify from "isomorphic-dompurify";
import { useLang } from "@/components/LangProvider";
import { useLead } from "@/components/LeadModal";
import { useSiteSettings } from "@/components/SiteSettingsProvider";
import { CERT_UZ_URL } from "@/content/site";

type OriginNode = {
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  zoom: number;
  op: string;
  color: string;
  bg: string;
  bi: string;
  bsize: string;
  bpos: string;
  br: string;
  border: string;
  shadow: string;
  ff: string;
  fs: string;
  fw: string;
  fst: string;
  lh: string;
  ls: string;
  ta: string;
  tt: string;
  td: string;
  ws: string;
  pad: string;
  disp: string;
  ai: string;
  jc: string;
  of: string;
  blend: string;
  img: string;
  fit: string;
  pos: string;
  video: string;
  poster: string;
  href: string;
  html: string;
};

type OriginSection = {
  top: number;
  h: number;
  w: number;
  bg: string;
  br: string;
  nodes: OriginNode[];
  drag?: boolean;
  scrollW?: number;
  tab?: string;
  overlayTop?: number;
};

export type OriginLayouts = {
  d: { bodyBg: string; h: number; secs: OriginSection[] };
  m: { bodyBg: string; h: number; secs: OriginSection[] };
};

const ROUTES: Record<string, string> = {
  "/": "/",
  "/about": "/about",
  "/about_tlns": "/about-tlns",
  "/reviews": "/reviews",
  "/faq": "/faq",
  "/contacts": "/contacts",
  "/rent": "/rent",
  "/medical_institutions": "/institutions",
  "/news": "/news",
  "/publikacii": "/news",
  "/training_meth": "/useful",
  "/privacy": "/privacy",
  "/privacy-policy": "/privacy",
  "/terms_of_use": "/terms",
  "/account_details": "/requisites",
  "/insult": "/insult",
  "/vestibulyarnie_narusheniya": "/vestibulyarnie-narusheniya",
  "/dtsp-u-detej-vzroslyih": "/dtsp",
  "/demieliniziruyushchie-zabolevaniya": "/demieliniziruyushchie-zabolevaniya",
  "/degenerativnye-zabolevaniya": "/degenerativnye-zabolevaniya",
  "/zaderzka_razvitia": "/rechevye-rasstroystva",
  "/sdvg": "/sdvg",
  "/insomniya": "/insomniya",
  "/insomnia": "/insomniya",
  "/brain_aging": "/demieliniziruyushchie-zabolevaniya",
  "/brain_injury": "/degenerativnye-zabolevaniya",
  "/primenenie_tlns/starenie_mozga": "/demieliniziruyushchie-zabolevaniya",
  "/ivanova": "/reviews",
  "/shevtsova": "/reviews",
  "/serova_anna_aleksandrovna": "/reviews",
  "/novikov-anton-gennadievich": "/reviews",
  "/valiullina_gulnara_vladimirovna": "/reviews",
  "/dzhanieva_toyzhan_seydalievna": "/reviews",
  "/voronov_victor_alexeevich": "/reviews",
  "/tatiyana_peters": "/reviews",
  "/ivanova_marina_mikhailovna": "/reviews",
  "/krasilnikova_oksana_anatolievna": "/reviews",
  "/mitskevich_marina_viktorovna": "/reviews",
  "/suhorutchenko": "/reviews",
};

const LOCAL_ARTICLES = new Set([
  "0mtimakor1-effect-of-electrical-stimulation-of-tong",
  "2ifjtrden1-metodicheskie-rekomendatsii-primenenie-a",
  "33dxkunug1-primenenie-metoda-translingvalnoi-stimul",
  "9ylv10zk91-translingvalnaya-stimulyatsiya-v-komplek",
  "dp7e0juny1-real-world-evidence-of-improved-attentio",
  "m1hdpm5yh1-posobie-neiroport-arhitektura-razuma",
  "mt51jm5v81-translingual-neurostimulation-for-periph",
  "or7rrkp2y1-metodicheskie-rekomendatsii-translingval",
]);

function scalePx(value: string, z: number) {
  if (!value || z === 1) return value;
  return value.replace(/(-?\d*\.?\d+)px/g, (_, n) => {
    const v = Math.round(parseFloat(n) * z * 100) / 100;
    return `${v}px`;
  });
}

const DEALER_TEL = "+998909522999";

function dealerTel(phones: string[]) {
  const uz = phones
    .map((p) => p.replace(/[^\d+]/g, ""))
    .find((p) => /^\+?998/.test(p));
  if (!uz) return DEALER_TEL;
  return uz.startsWith("+") ? uz : `+${uz}`;
}

const BLOCKED_HOSTS =
  /(?:^|\.)(?:medtehnika-moskva\.ru|vk\.com|vk\.ru|ok\.ru|dzen\.ru|rutube\.ru|max\.ru|feeds\.tilda\.cc)$/i;

function mapRussianExternal(href: string, locale: string, phones: string[]): string | null {
  if (/^(?:https?:\/\/)?(?:wa\.me|api\.whatsapp\.com|web\.whatsapp\.com|chat\.whatsapp\.com)|^whatsapp:/i.test(href)) {
    const m = href.match(/wa\.me\/\+?(\d+)/i) || href.match(/[?&]phone=\+?(\d+)/i);
    if (!m) return null;
    return m[1].startsWith("998") ? null : `tel:${dealerTel(phones)}`;
  }
  if (!/^https?:\/\//i.test(href)) return null;
  let host = "";
  let pathname = "";
  try {
    const u = new URL(href);
    host = u.hostname;
    pathname = u.pathname;
  } catch {
    return null;
  }
  if (!BLOCKED_HOSTS.test(host)) return null;
  if (/(?:^|\.)feeds\.tilda\.cc$/i.test(host)) return "";
  if (/(?:^|\.)medtehnika-moskva\.ru$/i.test(host)) return "#lead";
  if (/^\/@/.test(pathname)) return `/${locale}/news`;
  return `/${locale}/contacts`;
}

function mapHref(href: string, locale: string, phones: string[]) {
  if (!href) return "";
  if (/popup/i.test(href)) return "#lead";
  if (/^news#!/i.test(href) || /\/tfeeds\//i.test(href)) return `/${locale}/news`;
  if (href.startsWith("#")) return href;
  if (/^tel:/i.test(href)) {
    const raw = href.slice(4).trim();
    if (/^(\+?7|8)/.test(raw)) {
      return `tel:${dealerTel(phones)}`;
    }
    return href;
  }
  if (/^mailto:/i.test(href)) return href;
  if (/disk\.yandex\.ru\/i\/hRvtqid9A7Us_Q/i.test(href)) return CERT_UZ_URL;
  if (/disk\.yandex\.ru\/i\/PiDzt5tcinCMyQ/i.test(href)) {
    return "http://publication.pravo.gov.ru/Document/View/0001202009250036?index=23&rangeSize=1";
  }
  const external = mapRussianExternal(href, locale, phones);
  if (external !== null) return external;
  let path = href;
  if (/^https?:/.test(href)) {
    try {
      const u = new URL(href);
      if (!u.hostname.endsWith("neyroport.ru") && !u.hostname.endsWith("neyroport.uz")) return href;
      path = u.pathname + u.search + u.hash;
    } catch {
      return href;
    }
  }
  const hash = path.includes("#") ? path.slice(path.indexOf("#")) : "";
  const clean = (path.split("#")[0].split("?")[0].replace(/\/$/, "") || "/");
  const dest = ROUTES[clean];
  if (dest) return `/${locale}${dest}${hash}`;
  if (clean.startsWith("/publikacii/tpost/")) {
    const slug = clean.slice("/publikacii/tpost/".length);
    if (LOCAL_ARTICLES.has(slug)) return `/${locale}/publikacii/tpost/${slug}${hash}`;
    return `/${locale}/news${hash}`;
  }
  if (clean.startsWith("/news/tpost/")) {
    return `/${locale}/news${hash}`;
  }
  if (
    clean.startsWith("/gde-rabotaet-neyroport/") ||
    clean.startsWith("/medical_institutions/") ||
    clean.startsWith("/tpost/")
  ) {
    return `/${locale}/institutions${hash}`;
  }
  if (path.startsWith("/")) return `/${locale}${clean}${hash}`;
  return href;
}

function formatPhonesHtml(phones: string[]) {
  return phones
    .map((p) => `<a href="tel:${p.replace(/[^\d+]/g, "")}">${p}</a>`)
    .join("<br>");
}

function localizeFormUz(html: string) {
  return html
    .replace(/placeholder="Имя"/g, 'placeholder="Ism"')
    .replace(/placeholder="Сообщение"/g, 'placeholder="Xabar"')
    .replace(/Отправить заявку/g, "Soʻrov yuborish")
    .replace(/Я согласен /g, "Men roziman: ")
    .replace(/на обработку персональных данных/g, "shaxsiy maʼlumotlarni qayta ishlashga")
    .replace(/Благодарим за заявку!/g, "Soʻrovingiz uchun rahmat!")
    .replace(/Скоро с вами свяжется наш менеджер\./g, "Menejerimiz tez orada siz bilan bogʻlanadi.");
}

const TAB_LABELS_UZ: Record<string, string> = { "Врачи": "Shifokorlar", "Клиенты": "Mijozlar" };

const FORM_TEXT = {
  ru: {
    success: "Спасибо! Заявка отправлена. Мы свяжемся с вами в ближайшее время.",
    error: "Не удалось отправить заявку. Попробуйте ещё раз или позвоните нам.",
    name: "Укажите имя.",
    phone: "Введите номер телефона: +998 (XX) XXX-XX-XX.",
    email: "Проверьте адрес email.",
    consent: "Подтвердите согласие на обработку персональных данных.",
    limit: "Слишком много заявок. Попробуйте позже или позвоните нам.",
    sending: "Отправляем…",
  },
  uz: {
    success: "Rahmat! Soʻrov yuborildi. Tez orada siz bilan bogʻlanamiz.",
    error: "Soʻrovni yuborib boʻlmadi. Qayta urinib koʻring yoki bizga qoʻngʻiroq qiling.",
    name: "Ismingizni kiriting.",
    phone: "Telefon raqamini kiriting: +998 (XX) XXX-XX-XX.",
    email: "Email manzilini tekshiring.",
    consent: "Shaxsiy maʼlumotlarni qayta ishlashga rozilik bering.",
    limit: "Soʻrovlar juda koʻp. Keyinroq urinib koʻring yoki bizga qoʻngʻiroq qiling.",
    sending: "Yuborilmoqda…",
  },
} as const;

function formStatusEl(form: HTMLFormElement) {
  let el = form.querySelector<HTMLElement>(".np-origin__form-status");
  if (!el) {
    el = document.createElement("div");
    el.className = "np-origin__form-status";
    el.setAttribute("role", "status");
    el.style.cssText =
      "margin:0 0 12px;text-align:center;font-size:13px;line-height:18px;font-family:inherit;";
    const submit = form.querySelector(".tn-form__submit");
    if (submit?.parentElement) submit.parentElement.insertBefore(el, submit);
    else form.appendChild(el);
  }
  return el;
}

function fieldValue(form: HTMLFormElement, selector: string) {
  const el = form.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector);
  return el ? el.value.trim() : "";
}

let pageShownAt = 0;

async function submitTildaForm(form: HTMLFormElement, locale: string) {
  const text = FORM_TEXT[locale === "uz" ? "uz" : "ru"];
  const status = formStatusEl(form);
  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  const setStatus = (msg: string, ok = false) => {
    status.textContent = msg;
    status.style.color = ok ? "#1a7f4b" : "#c0392b";
  };

  const name = fieldValue(form, 'input[name="name"]');
  const email = fieldValue(form, 'input[type="email"]');
  const phoneRaw =
    fieldValue(form, "input.t-input-phonemask") || fieldValue(form, 'input[type="tel"]');
  const message = fieldValue(form, "textarea");
  const consent = !!form.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked;
  const honeypot = fieldValue(form, 'input[name="form-spec-comments"]');
  const formName = fieldValue(form, 'input[name="tildaspec-formname"]');

  let digits = phoneRaw.replace(/\D/g, "");
  if (digits.startsWith("998")) digits = digits.slice(3);
  if (digits.length === 10 && digits.startsWith("8")) digits = digits.slice(1);

  if (!name) return setStatus(text.name);
  if (digits.length !== 9) return setStatus(text.phone);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setStatus(text.email);
  if (!consent) return setStatus(text.consent);

  const source = `[${window.location.pathname}${formName ? ` · ${formName}` : ""}]`;
  if (submit) submit.disabled = true;
  setStatus(text.sending, true);
  try {
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        phone: `+998${digits}`,
        message: message ? `${source} ${message}` : source,
        consent: true,
        website: honeypot,
        elapsedMs: pageShownAt ? Date.now() - pageShownAt : undefined,
      }),
    });
    if (res.status === 429) {
      setStatus(text.limit);
      return;
    }
    if (!res.ok) throw new Error("fail");
    form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input:not([type=hidden]):not([type=checkbox]), textarea").forEach((el) => {
      el.value = "";
    });
    const box = form.querySelector<HTMLInputElement>('input[type="checkbox"]');
    if (box) box.checked = false;
    setStatus(text.success, true);
  } catch {
    setStatus(text.error);
  } finally {
    if (submit) submit.disabled = false;
  }
}

// Only same-site media may be embedded in an iframe; everything else is dropped.
const SAFE_IFRAME_SRC = /^\/media\//;

let sanitizerConfigured = false;
function configureSanitizer() {
  if (sanitizerConfigured) return;
  sanitizerConfigured = true;
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (node.tagName === "IFRAME" && !SAFE_IFRAME_SRC.test(node.getAttribute("src") || "")) {
      node.parentNode?.removeChild(node);
    }
  });
}

/** Allow-list sanitizer for origin HTML: strips scripts, styles, event handlers and unsafe URLs. */
function sanitizeHtml(html: string): string {
  configureSanitizer();
  return DOMPurify.sanitize(html, {
    ADD_TAGS: ["iframe"],
    ADD_ATTR: ["allow", "allowfullscreen", "frameborder", "autocomplete", "aria-hidden"],
    FORBID_TAGS: ["style", "script", "object", "embed", "base", "meta", "link"],
    ALLOW_DATA_ATTR: true,
    KEEP_CONTENT: false,
  });
}

function rewriteHtml(html: string, locale: string, phones: string[]) {
  let clean = html
    .replace(
      /(<input\b[^>]*name="form-spec-comments")/gi,
      '$1 autocomplete="off" aria-hidden="true"',
    )
    .replace(/rgb\(\s*255\s*,\s*133\s*,\s*98\s*\)/gi, "#212429")
    .replace(/#ff8562/gi, "#212429");

  if (phones.length) {
    const phonesHtml = formatPhonesHtml(phones);
    clean = clean.replace(
      /(?:\+7|8)[\s\u00a0-]*\(?(?:800|931)\)?[\s\u00a0-]*\d{3}[\s\u00a0-]*\d{2}[\s\u00a0-]*\d{2}/g,
      phonesHtml,
    );
  }

  // Localize embedded Tilda Russian phone masks (+7) to Uzbekistan (+998)
  if (clean.includes("t-input-phonemask")) {
    clean = clean
      .replace(/data-phonemask-flag="ru"/g, 'data-phonemask-flag="uz"')
      .replace(/data-phonemask-iso="ru"/g, 'data-phonemask-iso="uz"')
      .replace(/data-phonemask-code="\+7"/g, 'data-phonemask-code="+998"')
      .replace(/data-phonemask-mask="\+7\(000\) 000-00-00"/g, 'data-phonemask-mask="+998(00) 000-00-00"')
      .replace(/data-phonemask-without-code="\(000\) 000-00-00"/g, 'data-phonemask-without-code="(00) 000-00-00"')
      .replace(/placeholder="\(000\) 000-00-00"/g, 'placeholder="(00) 000-00-00"')
      .replace(/(class="t-input-phonemask__select-code"[^>]*>)\+7(<\/span>)/g, "$1+998$2");
  }

  if (locale === "uz" && clean.includes("js-form-proccess")) {
    clean = localizeFormUz(clean);
  }

  clean = clean.replace(/\s+action="https?:\/\/forms\.tildacdn\.com\/[^"]*"/gi, ' action="/api/leads"');

  const rewritten = clean
    .replace(/href="([^"]*)"/g, (_, href) => {
      const mapped = mapHref(href, locale, phones);
      return `href="${href && !mapped ? "#" : mapped}"`;
    })
    .replace(/https?:\/\/(?:www\.)?neyroport\.ru(\/[^\s"'<]*)?/gi, (_, p) =>
      p && p !== "/" ? `https://neyroport.uz${p}` : "https://neyroport.uz/",
    );
  return sanitizeHtml(rewritten);
}

function ink(color: string, bg: string) {
  if (!/255\s*,\s*133\s*,\s*98|#ff8562/i.test(color)) return color;
  return /34\s*,\s*36\s*,\s*41|33\s*,\s*36\s*,\s*41|26\s*,\s*29/.test(bg) ? "#fff" : "#212429";
}

function plate(bg: string) {
  return /255\s*,\s*133\s*,\s*98|#ff8562/i.test(bg) ? "#212429" : bg;
}

function plain(html: string) {
  return html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

function NodeView({
  node,
  locale,
  phones,
  onLead,
  tab,
  onTab,
  lazy,
}: {
  node: OriginNode;
  locale: string;
  phones: string[];
  onLead: () => void;
  tab: string;
  onTab: (id: string) => void;
  lazy?: boolean;
}) {
  const z = node.zoom || 1;
  const href = mapHref(node.href, locale, phones);
  const lead = href === "#lead";
  const style: React.CSSProperties = {
    position: "absolute",
    left: node.x,
    top: node.y,
    width: node.w,
    height: node.h,
    zIndex: node.z,
    opacity: Number(node.op) || 1,
    color: ink(node.color, node.bg),
    backgroundColor: plate(node.bg),
    backgroundImage: node.bi || undefined,
    backgroundSize: node.bsize === "auto" ? undefined : scalePx(node.bsize, z),
    backgroundPosition: node.bpos,
    backgroundRepeat: "no-repeat",
    borderRadius: scalePx(node.br, z),
    border: node.border ? scalePx(node.border, z) : undefined,
    boxShadow: node.shadow ? scalePx(node.shadow, z) : undefined,
    fontFamily: /Inter/i.test(node.ff)
      ? "var(--font-inter), Inter, Arial, sans-serif"
      : node.ff,
    fontSize: scalePx(node.fs, z),
    fontWeight: node.fw,
    fontStyle: node.fst,
    lineHeight: node.lh === "normal" ? "normal" : scalePx(node.lh, z),
    letterSpacing: node.ls === "normal" ? "normal" : scalePx(node.ls, z),
    textAlign: node.ta as React.CSSProperties["textAlign"],
    textTransform: node.tt as React.CSSProperties["textTransform"],
    textDecoration: node.td,
    whiteSpace: node.ws as React.CSSProperties["whiteSpace"],
    padding: scalePx(node.pad, z),
    display: node.disp,
    alignItems: node.ai,
    justifyContent: node.jc,
    boxSizing: "border-box",
    overflow: node.of,
    mixBlendMode: node.blend === "normal" ? undefined : (node.blend as React.CSSProperties["mixBlendMode"]),
  };
  const label = plain(node.html || "");
  const tabId =
    label === "Врачи" || label === "Shifokorlar"
      ? "1"
      : label === "Клиенты" || label === "Mijozlar"
        ? "2"
        : "";
  const mediaTabId =
    label === "Видео" || label === "Video"
      ? "tab1"
      : label === "Статьи" || label === "Maqolalar"
        ? "tab2"
        : "";
  const isScrollDown = /^#(?:block\d*|rent)$/i.test(href);
  if (tabId) {
    style.backgroundColor = tab === tabId ? "rgb(190, 191, 179)" : "rgb(246, 246, 245)";
    style.cursor = "pointer";
  }
  let innerHtml = node.html ? rewriteHtml(node.html, locale, phones) : "";
  if (tabId && locale === "uz" && TAB_LABELS_UZ[label]) {
    innerHtml = innerHtml.replace(label, TAB_LABELS_UZ[label]);
  }
  const nestedLink = /<a\b/i.test(innerHtml);
  const hasForm = /<form\b/i.test(innerHtml);
  const onInnerSubmit = hasForm
    ? (e: React.FormEvent<HTMLSpanElement>) => {
        const form = (e.target as HTMLElement).closest("form");
        if (!form) return;
        e.preventDefault();
        void submitTildaForm(form, locale);
      }
    : undefined;
  const onInnerClick = nestedLink
    ? (e: React.MouseEvent<HTMLSpanElement>) => {
        const a = (e.target as HTMLElement).closest("a");
        if (a && a.getAttribute("href") === "#lead") {
          e.preventDefault();
          onLead();
        }
      }
    : undefined;
  const inner = (
    <>
      {node.img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={node.img}
          alt=""
          loading={lazy && !node.img.endsWith(".svg") ? "lazy" : undefined}
          decoding="async"
          style={{ objectFit: (node.fit || "cover") as React.CSSProperties["objectFit"], objectPosition: node.pos || "center" }}
        />
      ) : null}
      {node.video ? (
        <video src={node.video} poster={node.poster || undefined} autoPlay muted loop playsInline preload="metadata" />
      ) : null}
      {innerHtml ? (
        <span
          dangerouslySetInnerHTML={{ __html: innerHtml }}
          onSubmit={onInnerSubmit}
          onClick={onInnerClick}
        />
      ) : null}
    </>
  );
  if (tabId) {
    return (
      <button
        type="button"
        className="np-origin__el"
        style={style}
        onClick={(e) => {
          onTab(tabId);
          const root = e.currentTarget.closest(".np-origin");
          if (root && !root.querySelector('[data-has-tab="1"]')) {
            const secs = root.querySelectorAll("section");
            const target = tabId === "2" ? secs[secs.length - 1] : secs[1];
            target?.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }}
      >
        {inner}
      </button>
    );
  }
  if (mediaTabId) {
    return (
      <button
        type="button"
        className="np-origin__el"
        style={{ ...style, cursor: "pointer" }}
        onClick={(e) => {
          const root = e.currentTarget.closest(".np-origin");
          const target = root?.querySelector(`[data-media-anchor="${mediaTabId}"]`);
          target?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
      >
        {inner}
      </button>
    );
  }
  if (isScrollDown) {
    return (
      <button
        type="button"
        className="np-origin__el"
        aria-label={locale === "uz" ? "Pastga" : "Вниз"}
        style={{ ...style, cursor: "pointer" }}
        onClick={(e) => {
          const root = e.currentTarget.closest(".np-origin");
          const target = root?.querySelectorAll("section")[1];
          target?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
      >
        {inner}
      </button>
    );
  }
  if (href && !lead && !nestedLink) {
    return (
      <a className="np-origin__el" href={href} style={style}>
        {inner}
      </a>
    );
  }
  if (lead) {
    return (
      <button type="button" className="np-origin__el" style={style} onClick={onLead}>
        {inner}
      </button>
    );
  }
  const nonInteractiveBg = !node.video && !node.html && !nestedLink;
  return (
    <div
      className="np-origin__el"
      style={nonInteractiveBg ? { ...style, pointerEvents: "none" } : style}
    >
      {inner}
    </div>
  );
}

function DragTrack({ width, height, children }: { width: number; height: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let active = false;
    let sx = 0;
    let sl = 0;
    let moved = false;
    let shield: HTMLDivElement | null = null;
    const closeHand = () => {
      el.classList.add("is-grabbing");
      document.documentElement.classList.add("np-grabbing");
      if (shield) return;
      shield = document.createElement("div");
      shield.className = "np-grab-shield";
      document.body.appendChild(shield);
    };
    const openHand = () => {
      active = false;
      el.classList.remove("is-grabbing");
      document.documentElement.classList.remove("np-grabbing");
      shield?.remove();
      shield = null;
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      active = true;
      moved = false;
      sx = e.clientX;
      sl = el.scrollLeft;
      closeHand();
    };
    const move = (e: PointerEvent) => {
      if (!active) return;
      const stage = el.closest(".np-stage") as HTMLElement | null;
      const zoom = parseFloat(stage?.style.zoom || "") || 1;
      const dx = (e.clientX - sx) / zoom;
      if (Math.abs(dx) > 4) moved = true;
      el.scrollLeft = sl - dx;
    };
    const up = () => {
      if (!active && !shield) return;
      openHand();
    };
    const click = (e: MouseEvent) => {
      if (!moved) return;
      e.preventDefault();
      e.stopPropagation();
      moved = false;
    };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    el.addEventListener("click", click, true);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.removeEventListener("click", click, true);
      el.classList.remove("is-grabbing");
      document.documentElement.classList.remove("np-grabbing");
      shield?.remove();
    };
  }, []);
  return (
    <div className="np-origin__drag" ref={ref}>
      <div className="np-origin__drag-in" style={{ width, height }}>
        {children}
      </div>
    </div>
  );
}

function Layout({
  layout,
  mode,
  locale,
  phones,
  onLead,
  tab,
  onTab,
}: {
  layout: OriginLayouts["d"];
  mode: "d" | "m";
  locale: string;
  phones: string[];
  onLead: () => void;
  tab: string;
  onTab: (id: string) => void;
}) {
  const devicePrices: Record<string, string> =
    locale === "uz"
      ? {
          "НейроПорт": "14,5 mln soʻm",
          "НейроПорт Плюс": "16,5 mln soʻm",
          "NeyroPort": "14,5 mln soʻm",
          "NeyroPort Plus": "16,5 mln soʻm",
        }
      : { "НейроПорт": "14,5 млн сум", "НейроПорт Плюс": "16,5 млн сум" };

  return (
    <div
      className={`np-origin np-origin--${mode}`}
      style={{ height: layout.h, background: layout.bodyBg }}
    >
      {layout.secs.map((sec, i) => {
        const hidden = !!sec.tab && sec.tab !== tab;
        const isDeviceShowcase = sec.nodes.some(
          (n) => n.href === "#popup:infoblock1" || n.href === "#popup:infoblock",
        );
        const mediaAnchor = sec.nodes.some((n) => /youtubevideo/i.test(n.href))
          ? "tab1"
          : sec.nodes.some((n) => /publikacii\/tpost/i.test(n.href)) && !sec.nodes.some((n) => /youtubevideo/i.test(n.href))
            ? "tab2"
            : undefined;
        const lazySec = !sec.drag && (sec.overlayTop ?? sec.top) > 900;
        const nodes = sec.nodes.map((node, j) => (
          <NodeView key={j} node={node} locale={locale} phones={phones} onLead={onLead} tab={tab} onTab={onTab} lazy={lazySec} />
        ));
        const priceBadges = isDeviceShowcase
          ? sec.nodes
              .map((node, j) => {
                const label = plain(node.html || "");
                const price = devicePrices[label];
                if (!price) return null;
                return (
                  <div
                    key={`price-${j}`}
                    className="np-origin__el np-origin__device-price"
                    style={{
                      position: "absolute",
                      left: node.x,
                      top: node.y + (mode === "d" ? 52 : 46),
                      zIndex: 25,
                      fontSize: mode === "d" ? "16px" : "15px",
                      fontWeight: 500,
                      lineHeight: "20px",
                      color: "#212429",
                      pointerEvents: "none",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {price}
                  </div>
                );
              })
              .filter(Boolean)
          : null;
        const wide = sec.scrollW || Math.max(sec.w, ...sec.nodes.map((n) => n.x + n.w));
        return (
          <section
            key={i}
            data-has-tab={sec.tab ? "1" : undefined}
            data-media-anchor={mediaAnchor}
            className={sec.drag ? "np-origin__sec np-origin__sec--drag" : "np-origin__sec"}
            style={{
              top: sec.overlayTop ?? sec.top,
              height: sec.h,
              width: sec.w,
              background: sec.bg,
              borderRadius: sec.br,
              visibility: hidden ? "hidden" : undefined,
              pointerEvents: hidden ? "none" : undefined,
            }}
          >
            {sec.drag ? (
              <DragTrack width={wide} height={sec.h}>
                {nodes}
              </DragTrack>
            ) : (
              <>
                {nodes}
                {priceBadges}
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}

export function OriginPage({ data, bare = false }: { data: OriginLayouts; bare?: boolean }) {
  const { locale } = useLang();
  const { openLead } = useLead();
  const { phones } = useSiteSettings();
  const mobile = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState("1");

  useEffect(() => {
    pageShownAt = Date.now();
  }, [data]);

  useEffect(() => {
    document.body.classList.toggle("np-article", bare);
    const el = mobile.current;
    if (!el) return;
    const apply = () => {
      const phone = !document.documentElement.classList.contains("np-fit");
      if (!phone) {
        el.style.zoom = "";
        return;
      }
      const w = document.documentElement.clientWidth || window.innerWidth;
      el.style.zoom = String(w / 390);
    };
    apply();
    window.addEventListener("resize", apply);
    const obs = new MutationObserver(apply);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      document.body.classList.remove("np-article");
      window.removeEventListener("resize", apply);
      obs.disconnect();
    };
  }, [bare]);

  return (
    <>
      <Layout layout={data.d} mode="d" locale={locale} phones={phones} onLead={openLead} tab={tab} onTab={setTab} />
      <div className="np-origin-mobile">
        <div ref={mobile}>
          <Layout layout={data.m} mode="m" locale={locale} phones={phones} onLead={openLead} tab={tab} onTab={setTab} />
        </div>
      </div>
    </>
  );
}
