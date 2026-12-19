// „Poznaj jadących” (#jadacy): kafelki ze zdjęciem, imieniem, nazwiskiem i parafią; klik otwiera kartę osoby.
// Dane wydaje Portal.gs (akcje jadacy i jadacyFoto) tylko osobom ze statusem „jedzie”, po sprawdzeniu tokenu.
// Widać wyłącznie osoby, które same (a za niepełnoletnich rodzic) zgodziły się na to w Moich sprawach.
// Nic z tej listy nie trafia do pamięci przeglądarki: zdjęcia i dane żyją tylko w otwartej karcie.
import { escapeHtml } from "./util.js";

const ICON = (id) => `<svg class="sdm-icon" aria-hidden="true"><use href="img/ikony.svg#${id}"></use></svg>`;
const SITES = [[/instagram\.com/i, "Instagram"], [/facebook\.com|fb\.com/i, "Facebook"], [/spotify\.com/i, "Spotify"], [/tiktok\.com/i, "TikTok"], [/youtube\.com|youtu\.be/i, "YouTube"], [/bandcamp|soundcloud/i, "Muzyka"]];
const siteOf = (u) => (SITES.find(([re]) => re.test(u)) || [0, ""])[1];
const initials = (p) => ((p.imie || "").charAt(0) + (p.nazwisko || "").charAt(0)).toUpperCase();

export function mountJadacy(root, call, t) {
  const S = { o: null, q: "", foto: {}, open: null };
  const card = (inner) => `<section class="ja-head"><p class="sdm-kicker">Tylko dla jadących</p><h1 class="sdm-title">Poznaj jadących</h1>${inner}</section>`;

  function me(o) {
    const ja = o.ja || {};
    if (ja.widoczny) return `<p class="ja-me ok">${ICON("sdm-check")}<span><b>Inni jadący widzą Twoją kartę.</b> ${ja.zdjecie ? "" : "Nie masz jeszcze zdjęcia: dodaj je w Moich sprawach, w sekcji „Pliki”. "}Zmienisz to w <a href="portal.html#ludzie">Moich sprawach</a>.</span></p>`;
    if (ja.minor) return `<p class="ja-me">${ICON("sdm-people")}<span><b>Ciebie jeszcze nie widać.</b> Za osobę niepełnoletnią zgodę zaznacza rodzic w swoim linku z maila. W <a href="portal.html#ludzie">Moich sprawach</a>, w sekcji „Poznaj jadących”, możesz wysłać mu link jeszcze raz i dopisać kilka słów o sobie.</span></p>`;
    return `<p class="ja-me">${ICON("sdm-people")}<span><b>Ciebie jeszcze nie widać.</b> Jeśli chcesz, zaznacz zgodę w <a href="portal.html#ludzie">Moich sprawach</a>, w sekcji „Poznaj jadących”, i dopisz kilka słów o sobie.</span></p>`;
  }

  function html() {
    if (!t) return card(`<p class="sdm-text">Tu zobaczysz innych jadących: zdjęcia, imiona, parafie i kilka słów od każdego, kto zechce się pokazać. Ta część otwiera się tylko osobom, które jadą. Wejdź raz na stronę <b>swoim osobistym linkiem z maila</b> (tym od Moich spraw), a potem wystarczy kliknąć „Kto jedzie”.</p>`);
    const o = S.o;
    if (!o) return card(`<p class="sdm-help">Wczytuję…</p>`);
    if (!o.ok && /nieznany link/.test(o.error || "")) return card(`<p class="sdm-text"><b>Ta przeglądarka ma zapisany Twój stary link, który już nie działa.</b> Otwórz <a href="portal.html">Moje sprawy</a> i poproś o nowy link e-mailem albo otwórz najnowszy link z maila.</p>`);
    if (!o.ok) return card(`<p class="sdm-text">${escapeHtml(o.error || "Nie udało się wczytać. Spróbuj za chwilę.")}</p>`);
    if (o.off) return card(`<p class="sdm-text"><b>Wkrótce.</b> Zakładka ruszy, gdy duszpasterz zatwierdzi treść zgód. Już teraz możesz w <a href="portal.html#ludzie">Moich sprawach</a>, w sekcji „Poznaj jadących”, zdecydować, czy chcesz być widoczny, i dopisać kilka słów o sobie.</p>${me(o)}`);
    const q = S.q.trim().toLowerCase();
    const list = o.list.filter((p) => !q || `${p.imie} ${p.nazwisko} ${p.parafia} ${p.rola}`.toLowerCase().includes(q));
    const demo = o.pokaz ? `<p class="ja-me"><span><b>Tryb pokazu.</b> Zakładka nie jest jeszcze włączona dla wszystkich: widzą ją tylko organizatorzy i osoby testujące.</span></p>` : "";
    return card(`${demo}<p class="sdm-text">${o.list.length} ${o.list.length === 1 ? "osoba pokazała" : "osób pokazało"} się innym jadącym. Kliknij kafelek, żeby zobaczyć więcej.</p>${me(o)}
      <label class="ja-search"><span class="sdm-help">Szukaj po imieniu, nazwisku albo parafii</span><input type="search" id="ja-q" value="${escapeHtml(S.q)}" autocomplete="off"></label>`)
      + `<div class="ja-grid">${list.map(tile).join("") || `<p class="sdm-help">Nikogo nie znaleziono.</p>`}</div>`;
  }

  function face(p, big) {
    const f = S.foto[p.id];
    return f && f !== "-" ? `<img class="ja-ph${big ? " big" : ""}" src="${f}" alt="">` : `<span class="ja-ph ja-ini${big ? " big" : ""}" aria-hidden="true">${escapeHtml(initials(p))}</span>`;
  }
  const tile = (p) => `<button type="button" class="ja-tile" data-id="${escapeHtml(p.id)}">${face(p)}<b>${escapeHtml(p.imie)} ${escapeHtml(p.nazwisko)}</b><span class="sdm-help">${escapeHtml(p.parafia || "")}</span>${p.rola ? `<span class="ja-rola">${escapeHtml(p.rola)}</span>` : ""}</button>`;

  function sheet(p) {
    const links = (p.linki || []).map((u) => /^@/.test(u)
      ? `<li>${escapeHtml(u)}</li>`
      : `<li><a href="${escapeHtml(u)}" target="_blank" rel="noopener noreferrer nofollow">${escapeHtml(siteOf(u) || u.replace(/^https?:\/\/(www\.)?/, "").slice(0, 40))}</a></li>`).join("");
    return `<div class="ja-sheet" role="dialog" aria-modal="true" aria-label="${escapeHtml(p.imie + " " + p.nazwisko)}"><div class="ja-sheet-in">
      <button type="button" class="sdm-icon-btn ja-close" data-close aria-label="Zamknij">${ICON("sdm-close")}</button>
      ${face(p, true)}
      <h2 class="sdm-title">${escapeHtml(p.imie)} ${escapeHtml(p.nazwisko)}</h2>
      <p class="sdm-help">${escapeHtml(p.parafia || "")}${p.rola ? ` · ${escapeHtml(p.rola)}` : ""}</p>
      ${p.o ? `<p class="sdm-text ja-o">${escapeHtml(p.o)}</p>` : ""}
      ${links ? `<ul class="ja-links">${links}</ul>` : ""}
    </div></div>`;
  }

  function draw() {
    const pos = document.activeElement && document.activeElement.id === "ja-q" ? document.activeElement.selectionStart : null;
    root.innerHTML = html() + (S.open ? sheet(S.open) : "");
    const qi = root.querySelector("#ja-q");
    if (qi) {
      qi.addEventListener("input", () => { S.q = qi.value; draw(); });
      if (pos != null) { qi.focus(); qi.setSelectionRange(pos, pos); }
    }
    root.querySelectorAll(".ja-tile").forEach((b) => b.addEventListener("click", () => { S.open = S.o.list.find((p) => p.id === b.dataset.id); draw(); const c = root.querySelector("[data-close]"); if (c) c.focus(); }));
    const sh = root.querySelector(".ja-sheet");
    if (sh) {
      const close = () => { const id = S.open && S.open.id; S.open = null; draw(); const tb = id && root.querySelector(`.ja-tile[data-id="${CSS.escape(id)}"]`); if (tb) tb.focus(); };
      sh.addEventListener("click", (e) => { if (e.target === sh || e.target.closest("[data-close]")) close(); });
      sh.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    }
    fotos();
  }

  // Zdjęcia doczytujemy po kolei (po 3 naraz), tylko dla widocznych kafelków.
  let busy = 0;
  const queue = [];
  function fotos() {
    if (!S.o || !S.o.ok || S.o.off) return;
    S.o.list.filter((p) => p.foto && !(p.id in S.foto) && !queue.includes(p.id)).forEach((p) => queue.push(p.id));
    pump();
  }
  function pump() {
    while (busy < 3 && queue.length) {
      const id = queue.shift(); busy++;
      S.foto[id] = S.foto[id] || "";
      call("jadacyFoto", { t, id }).then((r) => { S.foto[id] = r && r.ok && r.data ? `data:${r.mime || "image/jpeg"};base64,${r.data}` : "-"; })
        .catch(() => { S.foto[id] = "-"; })
        .finally(() => { busy--; paint(id); pump(); });
    }
  }
  function paint(id) {
    const f = S.foto[id];
    if (!f || f === "-") return;
    root.querySelectorAll(`.ja-tile[data-id="${CSS.escape(id)}"] .ja-ph, .ja-sheet .ja-ph`).forEach((el) => {
      if (el.closest(".ja-sheet") && !(S.open && S.open.id === id)) return;
      const img = document.createElement("img"); img.className = el.className.replace("ja-ini", "").trim(); img.src = f; img.alt = ""; el.replaceWith(img);
    });
  }

  draw();
  if (!t) return;
  call("jadacy", { t }).then((o) => { S.o = o; draw(); }).catch(() => { S.o = { ok: false, error: "Nie udało się połączyć. Spróbuj za chwilę." }; draw(); });
}
