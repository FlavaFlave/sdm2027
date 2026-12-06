/**
 * Dźwięki japońskiego lata:
 * - audio/semi-lato.mp3: nagranie cykad od organizatorów, odtwarzane w pętli,
 * - fūrin: szklany dzwoneczek wiatrowy, syntezowany.
 * Pętla jest odtwarzana z płynnym przenikaniem, więc nie słychać szwu.
 * Startuje po pierwszym kliknięciu lub dotknięciu strony (przeglądarki blokują dźwięk wcześniej).
 * Wyciszenie zapamiętane w przeglądarce.
 */
const KEY = "sdm2027-dzwiek";
const VOL = 0.55;
const XF = 1.2; // sekundy przenikania pętli
const btn = document.getElementById("amb-toggle");
let ctx = null, master = null, started = false;
let muted = false;
try { muted = localStorage.getItem(KEY) === "off"; } catch (_) {}

const rnd = (a, b) => a + Math.random() * (b - a);

async function load(url) {
  const r = await fetch(url);
  const ab = await r.arrayBuffer();
  return await new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej));
}

// pętla z przenikaniem: każda kolejna kopia startuje XF sekund przed końcem poprzedniej
function loopXfade(buf, out) {
  const play = (t, offset) => {
    const rate = rnd(0.985, 1.015), len = buf.duration / rate;
    offset = offset / rate;
    const s = ctx.createBufferSource(); s.buffer = buf;
    s.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + XF);
    g.gain.setValueAtTime(1, t + (len - offset) - XF);
    g.gain.linearRampToValueAtTime(0, t + (len - offset));
    s.connect(g).connect(out);
    s.start(t, offset * rate);
    s.stop(t + (len - offset) + 0.05);
    const next = t + (len - offset) - XF;
    setTimeout(() => play(next, 0), Math.max(0, (next - ctx.currentTime - 2) * 1000));
  };
  play(ctx.currentTime + 0.05, rnd(0, buf.duration - 4));
}

// fūrin: szklany dzwoneczek, kilka uderzeń języczka
function furin() {
  const strikes = Math.round(rnd(1, 3)), f = rnd(2300, 2700);
  const out = ctx.createGain(); out.gain.value = 0.07; out.connect(master);
  for (let s = 0; s < strikes; s++) {
    const t = ctx.currentTime + 0.1 + s * rnd(0.35, 0.8);
    [[1, 1], [2.76, 0.4], [5.4, 0.18], [8.9, 0.08]].forEach(([m, a]) => {
      const o = ctx.createOscillator(); o.frequency.value = f * m;
      const e = ctx.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a, t + 0.004);
      e.gain.exponentialRampToValueAtTime(0.0008, t + 2.6 / Math.sqrt(m));
      o.connect(e); e.connect(out); o.start(t); o.stop(t + 3);
    });
  }
  setTimeout(furin, rnd(25000, 50000));
}

async function start() {
  if (started) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  started = true;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  apply();
  try {
    const semi = await load("audio/semi-lato.mp3");
    loopXfade(semi, master);
  } catch (_) {}
  setTimeout(furin, 15000);
}

let ducked = false;
// inne odtwarzacze na stronie (np. SoundCloud) mogą wyciszyć tło na czas odtwarzania
window.sdmAmbient = { duck(on) { ducked = !!on; apply(); } };

function apply() {
  if (btn) {
    btn.classList.toggle("is-muted", muted);
    btn.setAttribute("aria-label", muted ? "Dźwięki lata: włącz" : "Dźwięki lata: wyłącz");
    btn.title = muted ? "Włącz dźwięk" : "Wyłącz dźwięk";
  }
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.cancelScheduledValues(t);
  master.gain.setTargetAtTime(muted || ducked ? 0 : VOL, t, muted || ducked ? 0.15 : 1.5);
  if (!muted && ctx.state === "suspended") ctx.resume();
}

if (btn) {
  btn.hidden = false;
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    muted = !muted;
    try { localStorage.setItem(KEY, muted ? "off" : "on"); } catch (_) {}
    if (!started) start(); else apply();
  });
  apply();
}
// pierwsza interakcja ze stroną uruchamia dźwięk (o ile nie był wcześniej wyciszony)
const first = () => {
  ["pointerdown", "keydown", "touchstart"].forEach((ev) => document.removeEventListener(ev, first));
  if (!muted) start();
};
["pointerdown", "keydown", "touchstart"].forEach((ev) => document.addEventListener(ev, first, { passive: true }));
