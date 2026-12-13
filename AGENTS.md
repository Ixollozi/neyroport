# Agent notes — Neyroport

## 1:1 clone

1. Read `~/.cursor/skills/pixel-perfect-clone/SKILL.md` + **`CHROME.md`**
2. Browser on origin + `http://localhost:3000`
3. **Never** put a full-page screenshot that includes the site header under live `SiteHeader` (double nav). Strategy A or B only.
4. Audits: `web/scripts/clone/full-site-audit.mjs`, `audit-pages.mjs`, `audit-fx-hero.mjs`
5. Thresholds: top ≥95%, mid ≥90%, frames/fx ≥90%; eye-check single logo first

Rules: `.cursor/rules/pixel-perfect-clone.mdc`, `neyroport-stack.mdc`, `frontend-adaptive.mdc`.

Фронт: адаптив как на neyroport.ru — телефон как их телефон, ПК как их ПК, масштаб браузера как у них. Правило `frontend-adaptive.mdc` всегда включено.

## Backend / admin

**backend/admin ≠ pixel-perfect clone work.** Do not refactor public homepage CSS, `OriginPage`, fx-scrub, or `FitStage` for admin/API tasks.

- Admin UI lives under `/[locale]/admin` with its own `admin.css` — no `SiteHeader` / `FitStage` chrome.
- Public contacts come from DB `SiteSettings` with fallback to `web/src/content/site.ts`.
- Do not CMS-edit `web/src/content/origin/*.json` (absolute layout artifacts).
