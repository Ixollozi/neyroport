import { chromium } from "playwright";
import crypto from "crypto";
import fs from "fs";
import path from "path";

const outDir = path.resolve("src/content/origin");
const mediaDir = path.resolve("public/media/origin");
const only = process.argv[2];

const PAGES = [
  ["about", "/about"],
  ["method", "/about_tlns"],
  ["reviews", "/reviews"],
  ["faq", "/faq"],
  ["contacts", "/contacts"],
  ["rent", "/rent"],
  ["institutions", "/medical_institutions"],
  ["news", "/news"],
  ["training", "/training_meth"],
  ["insult", "/insult/"],
  ["vestibular", "/vestibulyarnie_narusheniya/"],
  ["dtsp", "/dtsp-u-detej-vzroslyih/"],
  ["demyel", "/demieliniziruyushchie-zabolevaniya/"],
  ["degen", "/degenerativnye-zabolevaniya/"],
  ["speech", "/zaderzka_razvitia/"],
  ["sdvg", "/sdvg/"],
  ["insomniya", "/insomniya/"],
  ["privacy", "/privacy"],
  ["terms", "/terms_of_use"],
  ["requisites", "/account_details"],
];

function fullCdn(url) {
  if (!url) return "";
  return url
    .replace("thb.tildacdn.com", "static.tildacdn.com")
    .replace(/\/-\/(?:resizeb?|empty|format)\/[^/]+\//g, "/")
    .split("?")[0];
}

const fileMap = new Map();
async function localize(url) {
  const abs = fullCdn(url);
  if (!abs || !/^https?:/.test(abs)) return url || "";
  if (fileMap.has(abs)) return fileMap.get(abs);
  const rawName = (abs.split("/").pop() || "file").replace(/[^a-zA-Z0-9._-]/g, "_");
  const ext = (rawName.match(/\.[a-z0-9]+$/i) || [".bin"])[0];
  const base = rawName.replace(/\.[a-z0-9]+$/i, "").slice(0, 40);
  const hash = crypto.createHash("sha1").update(abs).digest("hex").slice(0, 10);
  const name = `${base}-${hash}${ext}`;
  const dest = path.join(mediaDir, name);
  const pub = "/media/origin/" + name;
  fileMap.set(abs, pub);
  if (!fs.existsSync(dest)) {
    try {
      const res = await fetch(abs);
      if (!res.ok) throw new Error(String(res.status));
      fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
    } catch (e) {
      console.log("  asset fail", abs, e.message);
      fileMap.set(abs, abs);
      return abs;
    }
  }
  return pub;
}

async function walk(node) {
  if (node.img) node.img = await localize(node.img);
  if (node.video) node.video = await localize(node.video);
  if (node.poster) node.poster = await localize(node.poster);
  if (node.bi && node.bi.includes("url(")) {
    const urls = [...node.bi.matchAll(/url\(["']?([^"')]+)/g)].map((m) => m[1]);
    let next = node.bi;
    for (const u of urls) next = next.replace(u, await localize(u));
    node.bi = next;
  }
}

async function prep(page) {
  await page.evaluate(() => {
    document.querySelectorAll(".loader, #loader, .t-zoomer").forEach((n) => n.remove());
  });
  const height = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < height + 400; y += 900) {
    await page.evaluate((yy) => window.scrollTo({ top: yy, behavior: "instant" }), y);
    await page.waitForTimeout(40);
  }
  await page.evaluate(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    document.querySelectorAll(".t-animate").forEach((el) => {
      el.classList.add("t-animate_started", "t-animate_complete");
    });
  });
  await page.waitForTimeout(250);
}

async function liveSecs(page) {
  return page.evaluate(() => {
    const isFooter = (rec) => {
      const t = (rec.innerText || "").replace(/\s+/g, " ");
      return /Задать вопрос специалисту/.test(t) && /Telegram/.test(t);
    };
    const isChrome = (rec) => {
      const c = rec.className || "";
      return /uc-header|uc-menu|uc-popup|t-popup|uc-footer/.test(c);
    };
    const out = [];
    for (const rec of document.querySelectorAll(".t-rec")) {
      if (isChrome(rec) || isFooter(rec)) continue;
      const art = rec.querySelector(".t396__artboard");
      if (!art) continue;
      const ar = art.getBoundingClientRect();
      if (ar.width < 40) continue;
      const recSt = getComputedStyle(rec);
      const artSt = getComputedStyle(art);
      const hidden = /visuallyhidden|r_hidden/.test(rec.className) || parseFloat(recSt.opacity) === 0;
      if (ar.height < 8 && !hidden) continue;
      const tab = (rec.className.match(/uc-tab(\d+)/) || [])[1] || "";
      const nodes = [];
      for (const el of rec.querySelectorAll(".tn-elem")) {
        const est = getComputedStyle(el);
        if (est.display === "none" || est.visibility === "hidden") continue;
        if (parseFloat(est.opacity) === 0) continue;
        const atom = el.querySelector(".tn-atom") || el;
        const ast = getComputedStyle(atom);
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        if (r.bottom < ar.top - 2 || r.top > ar.bottom + 2) continue;
        if (r.right < ar.left - 2) continue;
        const zoom = parseFloat(el.style.zoom) || 1;
        const img = atom.querySelector("img");
        const video = atom.querySelector("video");
        const bg = ast.backgroundImage && ast.backgroundImage !== "none" ? ast.backgroundImage : "";
        let html = "";
        if (!img && !video) {
          html = atom.innerHTML.replace(/<script[\s\S]*?<\/script>/gi, "").trim();
          if (html === "&nbsp;" || html === " ") html = "";
        }
        const link = el.closest("a") || el.querySelector("a");
        const z = parseInt(est.zIndex, 10);
        nodes.push({
          x: Math.round((r.left - ar.left) * 100) / 100,
          y: Math.round((r.top - ar.top) * 100) / 100,
          w: Math.round(r.width * 100) / 100,
          h: Math.round(r.height * 100) / 100,
          z: Number.isFinite(z) ? z : 0,
          zoom,
          op: String(parseFloat(est.opacity) * parseFloat(ast.opacity)),
          color: ast.color,
          bg: ast.backgroundColor,
          bi: bg,
          bsize: ast.backgroundSize,
          bpos: ast.backgroundPosition,
          br: ast.borderRadius,
          border: ast.borderWidth === "0px" ? "" : `${ast.borderWidth} ${ast.borderStyle} ${ast.borderColor}`,
          shadow: ast.boxShadow === "none" ? "" : ast.boxShadow,
          ff: ast.fontFamily,
          fs: ast.fontSize,
          fw: ast.fontWeight,
          fst: ast.fontStyle,
          lh: ast.lineHeight,
          ls: ast.letterSpacing,
          ta: ast.textAlign,
          tt: ast.textTransform,
          td: ast.textDecorationLine,
          ws: ast.whiteSpace,
          pad: ast.padding,
          disp: ast.display,
          ai: ast.alignItems,
          jc: ast.justifyContent,
          va: ast.verticalAlign,
          of: ast.overflow,
          blend: ast.mixBlendMode,
          img: img ? img.currentSrc || img.src || img.getAttribute("data-original") || "" : "",
          fit: img ? ast.objectFit || getComputedStyle(img).objectFit : "",
          pos: img ? getComputedStyle(img).objectPosition : "",
          video: video ? video.currentSrc || video.src || "" : "",
          poster: video ? video.poster || "" : "",
          href: link ? link.getAttribute("href") || "" : "",
          html,
        });
      }
      out.push({
        top: Math.round(ar.top + window.scrollY),
        h: Math.round(ar.height),
        w: Math.round(ar.width),
        ox: artSt.overflowX,
        scrollW: art.scrollWidth,
        tab,
        hidden,
        nodes,
      });
    }
    return out;
  });
}

function dist(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.w - b.w) + Math.abs(a.h - b.h);
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const targets = only ? PAGES.filter((p) => p[0].includes(only) || p[1].includes(only)) : PAGES;

for (const [name, urlPath] of targets) {
  const file = path.join(outDir, `${name}.json`);
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  console.log(">>", name);
  for (const [key, vw, vh] of [
    ["d", 1440, 900],
    ["m", 390, 844],
  ]) {
    if (!data[key]?.secs) continue;
    await page.setViewportSize({ width: vw, height: vh });
    await page.goto("https://neyroport.ru" + urlPath, { waitUntil: "domcontentloaded", timeout: 90000 });
    await page.waitForTimeout(900);
    await prep(page);
    const live = await liveSecs(page);
    const used = new Set();
    let zUpdates = 0;
    let added = 0;
    let drags = 0;
    for (const sec of data[key].secs) {
      let best = null;
      let bestD = 90;
      let bestI = -1;
      live.forEach((rec, i) => {
        if (used.has(i)) return;
        const d = Math.abs(rec.top - sec.top);
        if (d < bestD) {
          bestD = d;
          best = rec;
          bestI = i;
        }
      });
      if (!best) continue;
      used.add(bestI);
      const taken = new Set();
      for (const node of sec.nodes) {
        let bi = -1;
        let score = 16;
        best.nodes.forEach((el, i) => {
          if (taken.has(i)) return;
          const s = dist(el, node);
          if (s < score) {
            score = s;
            bi = i;
          }
        });
        if (bi >= 0) {
          if (sec.nodes[sec.nodes.indexOf(node)].z !== best.nodes[bi].z) zUpdates += 1;
          node.z = best.nodes[bi].z;
          taken.add(bi);
        }
      }
      const slider = best.ox === "auto" || best.ox === "scroll";
      if (slider && best.scrollW > best.w + 8) {
        sec.drag = true;
        sec.scrollW = best.scrollW;
        drags += 1;
        for (let i = 0; i < best.nodes.length; i++) {
          if (taken.has(i)) continue;
          const el = best.nodes[i];
          if (el.x + el.w <= best.w + 2 && el.x >= -2) continue;
          sec.nodes.push(el);
          await walk(el);
          added += 1;
        }
      }
      if (best.tab) {
        sec.tab = best.tab;
        if (best.tab !== "1") {
          let host = null;
          for (const prev of data[key].secs) {
            if (prev === sec) break;
            if (prev.tab === "1") host = prev;
          }
          if (host) sec.overlayTop = host.top;
        }
      }
    }
    console.log("  ", key, "z", zUpdates, "added", added, "drag", drags, "live", live.length);
  }
  fs.writeFileSync(file, JSON.stringify(data));
}

await browser.close();
console.log("done", fileMap.size);
