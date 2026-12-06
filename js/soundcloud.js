/**
 * Odtwarzacz SoundCloud w sekcji „Posłuchaj Japonii”.
 * Gdy nagranie gra, cykady w tle (js/ambient.js) się wyciszają; po pauzie wracają.
 */
const frame = document.getElementById("sc-player");
if (frame) {
  const s = document.createElement("script");
  s.src = "https://w.soundcloud.com/player/api.js";
  s.async = true;
  s.onload = () => {
    if (!window.SC || !window.SC.Widget) return;
    const w = window.SC.Widget(frame);
    const E = window.SC.Widget.Events;
    const duck = (on) => window.sdmAmbient && window.sdmAmbient.duck(on);
    w.bind(E.PLAY, () => duck(true));
    w.bind(E.PAUSE, () => duck(false));
    w.bind(E.FINISH, () => duck(false));
  };
  document.head.appendChild(s);
}
