// Wspólna rama wszystkich stron jadących: nagłówek (telefon), górna nawigacja (komputer), dolny pasek i menu (pomoc, ustawienia).
// Jedna lista pozycji, ta sama kolejność dla każdej roli. Uprawnień tu nie ma: dane chroni serwer,
// a pozycje Organizacji tylko się pokazują, gdy przeglądarka zna link osoby z rolą.
const isIndex = !!document.getElementById("pg-view-home");
const P = isIndex ? "" : "./";
const SPRITE = "img/ikony.svg";
const AUG = (() => { const t = new Date(); return t.getFullYear() * 10000 + (t.getMonth() + 1) * 100 + t.getDate() >= 20270725; })();
const ls = (k) => { try { return localStorage.getItem(k) || ""; } catch (_) { return ""; } };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ico = (id, cls = "sdm-icon") => `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="${SPRITE}#${id}"></use></svg>`;

// Pięć miejsc dla wszystkich + Organizacja dla osób z rolą. Każde miejsce ma w środku własne zakładki.
const NAV = [
  { k: "start", label: "Start", href: P + "#top", icon: "sdm-start" },
  { k: "plan", label: "Plan", href: P + "#plan", icon: "sdm-plan" },
  { k: "prep", label: "Przygotowanie", href: P + "#przygotowanie", icon: "sdm-file" },
  AUG ? { k: "pomoc", label: "Pomoc", href: P + "#awaryjna", icon: "sdm-help" } : { k: "spiew", label: "Śpiewanki", href: P + "#spiewanki", icon: "sdm-music" },
  { k: "moje", label: "Moje sprawy", href: "portal.html", icon: "sdm-user" },
];
const ORG = { k: "org", label: "Organizacja", href: P + "#organizacja", icon: "sdm-lock" };
const isOrg = () => !!ls("sdm2027-portal-t") && ls("sdm2027-org") === "1";

function current() {
  const p = location.pathname;
  if (/portal\.html$/.test(p)) return "moje";
  if (/(kolbe|swieci|tarcza)\.html$/.test(p)) return "plan";
  if (/admin\.html$/.test(p) || /\/org-[\w-]+\.html$/.test(p)) return "org";
  if (!isIndex) return "";
  const tab = document.body.dataset.tab;
  if (tab) return tab === "spiew" && AUG ? "" : tab === "prep" && AUG && location.hash === "#awaryjna" ? "pomoc" : tab;
  return "start";
}

const link = (n) => `<a href="${n.href}" data-k="${n.k}">${ico(n.icon)}<span>${n.label}</span></a>`;
const menuBtn = (cls) => `<button type="button" class="${cls}" data-more aria-expanded="false" aria-controls="sdm-more" aria-label="Menu: pomoc i ustawienia">${ico("sdm-menu")}</button>`;

function build() {
  const b = document.body;
  b.classList.add("sdm-ui");
  const mast = document.createElement("header");
  mast.className = "sdm-mast";
  mast.innerHTML = `<a class="sdm-brand-m" href="${P}#top"><img src="img/tarcza-192.png" alt="" width="27" height="36"><span>ŚDM 2027</span></a><span class="sdm-help sdm-mast-sub">Japonia i Korea</span>${isOrg() ? `<a class="sdm-mast-org" href="${ORG.href}" data-k="org">${ico(ORG.icon)}<span>Organizacja</span></a>` : ""}`;
  const top = document.createElement("nav");
  top.className = "sdm-topnav";
  top.setAttribute("aria-label", "Nawigacja główna");
  top.innerHTML = `<a class="sdm-brand" href="${P}#top" data-k="start" title="Start"><img src="img/tarcza-192.png" alt="" width="36" height="48"><span>ŚDM Seul 2027</span></a>` + NAV.filter((n) => n.k !== "start").map(link).join("") + (isOrg() ? link(ORG).replace("<a ", '<a class="sdm-top-org" ') : "");
  const dock = document.createElement("nav");
  dock.className = "sdm-dock";
  dock.setAttribute("aria-label", "Nawigacja główna");
  dock.innerHTML = NAV.map(link).join("");
  const more = document.createElement("div");
  more.className = "sdm-more"; more.id = "sdm-more"; more.hidden = true;
  more.setAttribute("role", "dialog"); more.setAttribute("aria-modal", "true"); more.setAttribute("aria-labelledby", "sdm-more-t");
  b.prepend(top); b.prepend(mast);
  // Organizacja jako jedno miejsce: na stronie Administracji i samodzielnej stronie organizatorów te same zakładki co w #organizacja.
  if (/admin\.html$|\/org-[\w-]+\.html$/.test(location.pathname)) {
    const isAdm = /admin\.html$/.test(location.pathname);
    const t = document.createElement("nav");
    t.className = "st-tabs"; t.setAttribute("aria-label", "Zakładki");
    const tl = [[P + "#organizacja", "Przegląd", !isAdm], [P + "#organizacja-trasa", "Trasa", false], [P + "#organizacja-miejsce", "Na miejscu", false], [P + "#organizacja-decyzje", "Decyzje", false], [P + "#organizacja-zadania", "Zadania", false], [P + "#organizacja-zbiorka", "Zbiórka", false], [P + "#koordynacja", "Stan grupy", false], ["admin.html", "Administracja", isAdm]];
    t.innerHTML = `<div class="sdm-wrap sdm-tabs">${tl.map(([h, l, on]) => `<a href="${h}"${on ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</div>`;
    top.after(t);
  }
  // Przycisk dźwięku: w nagłówku, w górnej nawigacji i w rogu tarczy na Starcie (nie pływa nad treścią).
  if (document.getElementById("amb-toggle")) {
    const snd = () => `<button type="button" class="sdm-sound" data-sound-t aria-pressed="false">${SOUND_SVG}<span class="sdm-sound-l">Dźwięk</span></button>`;
    mast.insertAdjacentHTML("beforeend", snd());
    top.insertAdjacentHTML("beforeend", snd());
    const poster = document.querySelector(".pg-poster");
    if (poster) poster.insertAdjacentHTML("afterbegin", snd().replace('class="sdm-sound"', 'class="sdm-sound sdm-sound--poster"'));
    document.querySelectorAll("[data-sound-t]").forEach((x) => x.addEventListener("click", (e) => { e.stopPropagation(); document.getElementById("amb-toggle").click(); setTimeout(soundState, 60); }));
    soundState();
  }
  mast.insertAdjacentHTML("beforeend", menuBtn("sdm-icon-btn sdm-menu-btn"));
  top.insertAdjacentHTML("beforeend", menuBtn("sdm-icon-btn sdm-menu-btn"));
  b.append(more, dock);
  mark();
  window.addEventListener("hashchange", mark);
  document.addEventListener("sdm:view", mark);
  document.querySelectorAll("[data-more]").forEach((x) => x.addEventListener("click", () => (more.hidden ? openMore(x) : closeMore())));
}

const SOUND_SVG = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path class="amb-on" d="M16 8.5c1.2 1 1.8 2.2 1.8 3.5s-.6 2.5-1.8 3.5M18.5 6c2 1.6 3 3.6 3 6s-1 4.4-3 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path class="amb-off" d="M16.5 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
function soundState() {
  const on = ls("sdm2027-dzwiek") !== "off";
  document.querySelectorAll("[data-sound-t]").forEach((x) => {
    x.classList.toggle("is-muted", !on);
    x.setAttribute("aria-pressed", String(on));
    x.setAttribute("aria-label", on ? "Dźwięki Japonii: wyłącz" : "Dźwięki Japonii: włącz");
    x.title = on ? "Wyłącz dźwięk" : "Włącz dźwięk";
  });
}

function mark() {
  const k = current();
  document.querySelectorAll(".sdm-dock [data-k], .sdm-topnav [data-k], .sdm-mast [data-k]").forEach((a) => {
    if (a.dataset.k === k) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  document.body.classList.toggle("sdm-home", isIndex && k === "start" && !document.body.classList.contains("st-member"));
}

function moreHtml() {
  const T = ls("sdm2027-portal-t");
  const amb = document.getElementById("amb-toggle");
  const row = (href, label, icon, sub, cls = "") => `<a class="sdm-row ${cls}" href="${esc(href)}">${icon ? ico(icon) : ""}<span>${label}${sub ? `<span class="sdm-help">${sub}</span>` : ""}</span>${ico("sdm-more")}</a>`;
  const g = (t, rows) => rows.filter(Boolean).length ? `<p class="sdm-kicker">${t}</p>${rows.filter(Boolean).join("")}` : "";
  const soundOn = ls("sdm2027-dzwiek") !== "off";
  return `<div class="sdm-more-in">
    <div class="sdm-more-head"><h2 class="sdm-title" id="sdm-more-t">Menu</h2><button type="button" class="sdm-icon-btn" data-close aria-label="Zamknij">${ico("sdm-close")}</button></div>
    ${row(P + "#awaryjna", "Pomoc w nagłej sytuacji", "sdm-help", "Numery alarmowe, karta uczestnika", "sdm-row--alert")}
    ${g("Ustawienia", [
      amb ? `<button type="button" class="sdm-row" data-sound>${ico("sdm-audio")}<span>Dźwięki w tle</span><span class="sdm-val">${soundOn ? "Włączone" : "Wyłączone"}</span></button>` : "",
      T ? `<button type="button" class="sdm-row" data-out>${ico("sdm-logout")}<span>Wyloguj / To nie ja<span class="sdm-help">Usuwa Twój link z tego urządzenia</span></span></button>` : "",
    ])}
    ${T ? "" : `<p class="sdm-help" style="margin-top:24px">Masz osobisty link z maila? Otwórz go raz, a strona zapamięta Twoje sprawy na tym urządzeniu.</p>`}
  </div>`;
}

let opener = null, pushed = false;
function openMore(from) {
  const m = document.getElementById("sdm-more");
  opener = from || null;
  m.innerHTML = moreHtml();
  m.hidden = false;
  document.body.classList.add("sdm-more-open");
  document.querySelectorAll("[data-more]").forEach((x) => { x.setAttribute("aria-expanded", "true"); x.removeAttribute("aria-current"); });
  try { history.pushState({ sdmMore: 1 }, ""); pushed = true; } catch (_) { pushed = false; }
  m.querySelector("[data-close]").addEventListener("click", () => closeMore());
  m.querySelectorAll("a.sdm-row").forEach((a) => a.addEventListener("click", () => closeMore(true)));
  const s = m.querySelector("[data-sound]");
  if (s) s.addEventListener("click", () => {
    const amb = document.getElementById("amb-toggle"); if (amb) amb.click();
    setTimeout(() => { s.querySelector(".sdm-val").textContent = ls("sdm2027-dzwiek") !== "off" ? "Włączone" : "Wyłączone"; soundState(); }, 60);
  });
  const o = m.querySelector("[data-out]");
  if (o) o.addEventListener("click", () => {
    ["sdm2027-portal-t", "sdm2027-org", "sdm2027-org-url", "sdm2027-imie", "sdm2027-portal-b"].forEach((k) => { try { localStorage.removeItem(k); } catch (_) {} });
    location.href = isIndex ? location.pathname : "./";
  });
  m.querySelector("[data-close]").focus();
}
function closeMore(byLink) {
  const m = document.getElementById("sdm-more");
  if (m.hidden) return;
  m.hidden = true; m.innerHTML = "";
  document.body.classList.remove("sdm-more-open");
  document.querySelectorAll("[data-more]").forEach((x) => x.setAttribute("aria-expanded", "false"));
  if (pushed) { pushed = false; if (byLink) { try { history.replaceState(null, ""); } catch (_) {} } else history.back(); }
  mark();
  if (!byLink && opener) opener.focus();
}
window.addEventListener("popstate", () => { const m = document.getElementById("sdm-more"); if (m && !m.hidden) { pushed = false; closeMore(); } });
document.addEventListener("keydown", (e) => {
  const m = document.getElementById("sdm-more");
  if (!m || m.hidden) return;
  if (e.key === "Escape") closeMore();
  if (e.key === "Tab") {
    const f = [...m.querySelectorAll("a,button")]; if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
    else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
  }
});

// Osadzona strona organizatorów (widok #organizacja): bez własnej ramy, linki do innych stron otwierają się w całym oknie.
if (window.top !== window) {
  document.documentElement.classList.add("sdm-embed");
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a || a.target || a.getAttribute("href").startsWith("#")) return;
    e.preventDefault(); window.top.location.href = a.href;
  });
} else build();
