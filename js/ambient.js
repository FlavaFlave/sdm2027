/**
 * Dźwięki japońskiego i koreańskiego lata, syntezowane w przeglądarce (bez plików audio):
 * - aburazemi: stałe „skwierczenie” w tle,
 * - minminzemi / 참매미: frazy „miin-miin-miin” co kilkanaście sekund,
 * - higurashi: wieczorne „kana-kana” od czasu do czasu,
 * - fūrin: szklany dzwoneczek wiatrowy.
 * Startuje po pierwszym kliknięciu lub dotknięciu strony (przeglądarki blokują dźwięk wcześniej).
 * Wyciszenie zapamiętane w przeglądarce.
 */
const KEY = "sdm2027-dzwiek";
const btn = document.getElementById("amb-toggle");
let ctx = null, master = null, started = false;
let muted = false;
try { muted = localStorage.getItem(KEY) === "off"; } catch (_) {}

const rnd = (a, b) => a + Math.random() * (b - a);

function noiseBuffer(sec = 2) {
  const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
function panner(x) {
  const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
  if (p.pan) p.pan.value = x;
  return p;
}

// aburazemi: szum pasmowy z powolnymi falami głośności
function abura() {
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(3); src.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 4600; bp.Q.value = 1.4;
  const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 2500;
  const g = ctx.createGain(); g.gain.value = 0.16;
  // szybkie drżenie (skwierczenie)
  const trem = ctx.createOscillator(); trem.frequency.value = 38; const tg = ctx.createGain(); tg.gain.value = 0.05;
  trem.connect(tg); tg.connect(g.gain);
  src.connect(bp); bp.connect(hp); hp.connect(g); g.connect(panner(-0.3)).connect(master);
  src.start(); trem.start();
  // powolne fale: raz głośniej, raz ciszej
  const swell = () => {
    const t = ctx.currentTime, v = rnd(0.06, 0.2);
    g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v, t, rnd(2, 5));
    setTimeout(swell, rnd(6000, 14000));
  };
  swell();
}

// minminzemi: seria „miin” o rosnącej wysokości, z szybką modulacją
function minmin() {
  const t0 = ctx.currentTime + 0.1, n = Math.round(rnd(6, 11)), pan = panner(rnd(-0.7, 0.7));
  const out = ctx.createGain(); out.gain.value = rnd(0.10, 0.18); out.connect(pan).connect(master);
  for (let i = 0; i < n; i++) {
    const t = t0 + i * rnd(0.42, 0.5), dur = 0.34;
    const o = ctx.createOscillator(); o.type = "sawtooth";
    const f = 3200 + i * 22;
    o.frequency.setValueAtTime(f * 0.92, t); o.frequency.linearRampToValueAtTime(f, t + 0.12);
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f; bp.Q.value = 6;
    const am = ctx.createOscillator(); am.frequency.value = 95; const amg = ctx.createGain(); amg.gain.value = 0.5;
    const env = ctx.createGain(); env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(1, t + 0.06); env.gain.setValueAtTime(1, t + dur - 0.1); env.gain.linearRampToValueAtTime(0, t + dur);
    am.connect(amg); amg.connect(env.gain);
    o.connect(bp); bp.connect(env); env.connect(out);
    o.start(t); am.start(t); o.stop(t + dur + 0.05); am.stop(t + dur + 0.05);
  }
  setTimeout(minmin, rnd(14000, 30000));
}

// higurashi: opadające „kana-kana-kana”
function higurashi() {
  const t0 = ctx.currentTime + 0.1, n = Math.round(rnd(8, 14)), pan = panner(rnd(-0.8, 0.8));
  const out = ctx.createGain(); out.gain.value = rnd(0.05, 0.09); out.connect(pan).connect(master);
  for (let i = 0; i < n; i++) {
    const t = t0 + i * 0.16, f = 4300 - i * 60;
    const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.8, t + 0.12);
    const env = ctx.createGain(); env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(1 - i / (n + 2), t + 0.02); env.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(env); env.connect(out); o.start(t); o.stop(t + 0.16);
  }
  setTimeout(higurashi, rnd(40000, 80000));
}

// fūrin: szklany dzwoneczek, kilka uderzeń języczka
function furin() {
  const strikes = Math.round(rnd(1, 3)), f = rnd(2300, 2700), pan = panner(rnd(-0.4, 0.4));
  const out = ctx.createGain(); out.gain.value = 0.10; out.connect(pan).connect(master);
  for (let s = 0; s < strikes; s++) {
    const t = ctx.currentTime + 0.1 + s * rnd(0.35, 0.8);
    [[1, 1], [2.76, 0.4], [5.4, 0.18], [8.9, 0.08]].forEach(([m, a]) => {
      const o = ctx.createOscillator(); o.frequency.value = f * m;
      const e = ctx.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a, t + 0.004);
      e.gain.exponentialRampToValueAtTime(0.0008, t + 2.6 / Math.sqrt(m));
      o.connect(e); e.connect(out); o.start(t); o.stop(t + 3);
    });
  }
  setTimeout(furin, rnd(18000, 40000));
}

function start() {
  if (started) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  started = true;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  abura(); setTimeout(minmin, 3000); setTimeout(furin, 9000); setTimeout(higurashi, 25000);
  apply();
}
function apply() {
  if (btn) {
    btn.classList.toggle("is-muted", muted);
    btn.setAttribute("aria-label", muted ? "Dźwięki lata: włącz" : "Dźwięki lata: wyłącz");
    btn.title = muted ? "Włącz dźwięk" : "Wyłącz dźwięk";
  }
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.cancelScheduledValues(t);
  master.gain.setTargetAtTime(muted ? 0 : 0.35, t, muted ? 0.15 : 1.2);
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
