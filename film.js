// NOVE film: one journey backwards, from the cup to the bean, as five chapters in normal page flow.
// Each chapter is a plain looping <video> (the hero autoplays; the rest preload a screen ahead and play only while on screen).
// Nothing is tied to the scroll position: headlines and the giant outline words arrive once, when their chapter comes into view.
(function () {
  const I = window.I18N, html = document.documentElement;
  const motionOK = () => html.dataset.motion !== "off";
  const root = document.getElementById("film");
  const chs = [...root.querySelectorAll(".ch")], vids = chs.map((c) => c.querySelector("video"));
  const words = [...root.querySelectorAll(".word")], texts = [...root.querySelectorAll(".stxt")];
  const portrait = matchMedia("(max-aspect-ratio: 1/1)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  // reduced motion / motion switch off: no autoplay, the poster shows; the hero's play button turns motion on
  const heroPlay = root.querySelector(".hero-play"), motionBtn = document.getElementById("motionBtn");
  if (heroPlay && motionBtn) heroPlay.addEventListener("click", () => { if (!motionOK()) motionBtn.click(); });
  // a video starts only once it can play on (until then its poster shows), so it never starts and then stalls
  const play = (v) => {
    if (v.readyState >= 3) { const p = v.play(); if (p && p.catch) p.catch(() => {}); return; }
    if (v.dataset.wait) return;
    v.dataset.wait = "1";
    v.addEventListener("canplay", () => { delete v.dataset.wait; if (seen.has(v) && motionOK()) play(v); }, { once: true });
  };
  if (!motionOK()) vids.forEach((v) => { v.autoplay = false; v.pause(); });

  // ---------- playback: one shared observer preloads a screen ahead, a second plays on entry and pauses on exit ----------
  // preload once (load() would abort a play() already asked for, so play always comes after it)
  const prep = (v) => { if (v.preload !== "auto") { v.preload = "auto"; v.load(); } };
  const near = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting || !motionOK()) return;
    prep(e.target); near.unobserve(e.target);
  }), { rootMargin: "100% 0px" });
  const seen = new Set();
  const vis = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting) { seen.add(v); if (motionOK()) { prep(v); play(v); } } else { seen.delete(v); v.pause(); }
  }), { threshold: 0.01 });
  vids.forEach((v, i) => { if (i) near.observe(v); vis.observe(v); });
  // the poster follows the screen shape when a phone turns
  portrait.addEventListener("change", () => vids.forEach((v) => (v.poster = v.dataset[portrait.matches ? "pm" : "pd"])));
  // autoplay refused (data saver, low-power mode): the hero starts on the first touch, click or key
  const kick = () => { if (motionOK() && seen.has(vids[0]) && vids[0].paused) play(vids[0]); };
  ["pointerdown", "touchstart", "keydown"].forEach((ev) => window.addEventListener(ev, kick, { passive: true }));
  document.addEventListener("motionchange", () => {
    if (motionOK()) seen.forEach((v) => { prep(v); play(v); }); else vids.forEach((v) => v.pause());
    reveal();
  });

  // loader: the 0-100 counter shows how much of the hero film is buffered, until it plays
  const ldN = document.getElementById("ldN"), ldBar = document.getElementById("ldBar"), loader = document.getElementById("loader");
  const hv = vids[0];
  function ld() {
    let p = 0;
    try { if (hv.duration && hv.buffered.length) p = Math.round(clamp(hv.buffered.end(hv.buffered.length - 1) / hv.duration) * 100); } catch (e) {}
    ldN.textContent = String(p).padStart(3, "0"); ldBar.style.width = p + "%";
  }
  ["progress", "loadedmetadata"].forEach((ev) => hv.addEventListener(ev, ld));
  const ldDone = () => loader.classList.add("done");
  hv.addEventListener("playing", ldDone);
  if (!motionOK() || hv.readyState >= 3) ldDone();

  // ---------- reveal: the headline and the outline word arrive once their chapter is in view ----------
  const inView = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); inView.unobserve(e.target); } }), { threshold: 0.3 });
  function reveal() { if (!motionOK()) chs.forEach((c) => c.classList.add("in")); }
  chs.forEach((c) => inView.observe(c));
  reveal();

  // ---------- the bright mountain chapter turns the header ink while it sits under it ----------
  const light = new IntersectionObserver((es) => es.forEach((e) => html.classList.toggle("chrome-light", e.isIntersecting)), { rootMargin: "0px 0px -92% 0px" });
  light.observe(chs[2]);

  // ---------- chapter dots: jump to a chapter; the current one is marked; shown while the film is on screen ----------
  const dotsNav = document.getElementById("dots"), dotsOl = dotsNav.querySelector("ol");
  dotsOl.innerHTML = [1, 2, 3, 4, 5].map((k) => `<li><button type="button" data-k="${k}" aria-label="${I.t("stageN", { n: k, t: I.t("s" + k) + " " + I.t("s" + k + "i") }).replace(/"/g, "&quot;")}"></button></li>`).join("");
  const dotBtns = [...dotsOl.querySelectorAll("button")];
  dotsOl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    chs[b.dataset.k - 1].scrollIntoView({ behavior: motionOK() ? "smooth" : "auto" });
  });
  const cur = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    const k = +e.target.dataset.k;
    dotBtns.forEach((b, i) => (i + 1 === k ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
  }), { rootMargin: "-50% 0px -50% 0px" });
  chs.forEach((c) => cur.observe(c));
  new IntersectionObserver((es) => es.forEach((e) => dotsNav.classList.toggle("show", e.isIntersecting)), { rootMargin: "-40% 0px -40% 0px" }).observe(root);

  // ---------- word sizing: about 24vw, shrunk so the longest word fits the stage ----------
  function sizeWords() {
    const vw = chs[0].clientWidth;
    words.forEach((w) => {
      w.style.fontSize = "24vw";
      const r = w.scrollWidth / (vw * 0.94);
      w.style.fontSize = r > 1 ? (24 / r).toFixed(2) + "vw" : "24vw";
    });
    // a long word (ПОНЕДЕЛЬНИК, on a phone) never runs out of its column: the whole headline shrinks together
    texts.forEach((p) => {
      const els = [...p.querySelectorAll(".hl, .it")];
      els.forEach((el) => (el.style.fontSize = ""));
      const k = Math.min(1, ...els.map((el) => el.clientWidth / Math.max(1, el.scrollWidth)));
      if (k < 1) els.forEach((el) => (el.style.fontSize = (parseFloat(getComputedStyle(el).fontSize) * k * 0.97).toFixed(1) + "px"));
    });
    // phones: the outline word always sits fully above its own headline
    words.forEach((w) => {
      w.style.top = "";
      if (!portrait.matches) return;
      const ch = w.closest(".ch"), p = ch.querySelector(".stxt"); if (!p) return;
      const box = w.parentElement.getBoundingClientRect(), wh = w.offsetHeight;
      const ceil = p.getBoundingClientRect().top - box.top - 8 - wh * 0.5 - 18;
      if (parseFloat(getComputedStyle(w).top) > ceil) w.style.top = Math.max(wh * 0.5 + 64, ceil).toFixed(1) + "px";
    });
  }
  let rt;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(sizeWords, 120); });
  if (document.fonts) document.fonts.ready.then(sizeWords);
  sizeWords();
  // test hook (read-only)
  window.NOVE_FILM = { vids: () => vids.map((v) => ({ src: v.currentSrc, t: +v.currentTime.toFixed(2), paused: v.paused, rs: v.readyState })) };
})();
