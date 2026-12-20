// NOVE scroll film: one journey backwards, from the cup to the bean.
// A pinned stage: a frame canvas for the two clips, the 4K stills at the five holds, an iris (c2 → c3) and a dark cut (c3 → c4).
// Timeline: hold1, k1, hold2, iris, hold3, dim, rise, hold4, k2, hold5. One rAF loop; the canvas redraws only when its frame changes.
(function () {
  const F = window.FILM, I = window.I18N, html = document.documentElement;

  // reduced motion: the play button on the hero's first frame turns motion on, and the hero film plays
  const heroPlay = document.querySelector(".hero-play"), motionBtn = document.getElementById("motionBtn");
  if (heroPlay && motionBtn) heroPlay.addEventListener("click", () => { if (html.dataset.motion === "off") motionBtn.click(); });
  const root = document.getElementById("film"), stage = document.getElementById("stage"), cam = document.getElementById("cam");
  const cv = document.getElementById("frames"), ctx = cv.getContext("2d", { alpha: false });
  const stills = [...root.querySelectorAll(".still")], texts = [...root.querySelectorAll(".stxt")], words = [...root.querySelectorAll(".word")];
  const ring = document.getElementById("ring"), dark = document.getElementById("dark"), scrim = document.getElementById("scrim"), stats = document.getElementById("stats");
  const edgeL = document.getElementById("edgeL"), edgeR = document.getElementById("edgeR");
  const N = F.frames, dir = I.rtl ? -1 : 1;
  const portrait = matchMedia("(max-aspect-ratio: 1/1)");
  let kind = portrait.matches ? "m" : "d";
  // frames live in sprite atlases: 8 frames per webp (4 x 2), so a clip is 16 requests (GitHub Pages 503s on bursts of tiny files).
  // The atlases are fetched as compressed blobs and decoded off the main thread (createImageBitmap) only near the playhead,
  // so scrubbing never waits on a 16-megapixel decode and memory stays bounded.
  const PER = 8, COLS = 4, NA = Math.ceil(N / PER), FW = { d: 1920, m: 608 }, FH = 1080, WIN = 3;
  const blobs = { d: { k1: [], k2: [] }, m: { k1: [], k2: [] } };   // compressed atlas files
  const bmps = { d: { k1: [], k2: [] }, m: { k1: [], k2: [] } };    // decoded atlases (ImageBitmap), or "busy"
  const pad = (n) => String(n).padStart(3, "0");
  const url = (k, c, a) => `film/${k}/${c}_a${String(a).padStart(2, "0")}.webp`;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---------- loading: the stills and k1 first (with the 0-100 loader), then k2 ----------
  const ldN = document.getElementById("ldN"), ldBar = document.getElementById("ldBar"), loader = document.getElementById("loader");
  let queue = [], active = 0, gen = 0, k1Done = 0, p2kind = "";
  async function fetchAtlas(k, c, a) {
    for (let t = 0; t < 4; t++) {
      try { const r = await fetch(url(k, c, a), { cache: "force-cache" }); if (r.ok) return await r.blob(); } catch (e) {}
      await new Promise((r) => setTimeout(r, 600 * (t + 1))); // a transient error gets retried
    }
    return null;
  }
  function pump() {
    const g = gen;
    while (active < 3 && queue.length) {
      const q = queue.shift();
      if (blobs[q.k][q.c][q.a]) continue;
      active++;
      fetchAtlas(q.k, q.c, q.a).then((bl) => {
        active--; if (g !== gen && q.k !== kind) return;
        if (bl) blobs[q.k][q.c][q.a] = bl;
        if (q.c === "k1" && q.k === kind) { k1Done++; progress(); }
        want(); pump();
      });
    }
  }
  function progress() {
    const p = Math.min(100, Math.round((k1Done / NA) * 100));
    ldN.textContent = pad(p); ldBar.style.width = p + "%";
    if (p >= 100 && p2kind !== kind) { p2kind = kind; loader.classList.add("done"); phase2(); }
  }
  function phase1() {
    gen++; queue = []; k1Done = 0;
    loadStills();
    for (let a = 0; a < NA; a++) { if (blobs[kind].k1[a]) k1Done++; else queue.push({ k: kind, c: "k1", a }); }
    progress(); pump();
  }
  function phase2() {
    for (let a = 0; a < NA; a++) if (!blobs[kind].k2[a]) queue.push({ k: kind, c: "k2", a });
    pump();
  }
  // decode the atlases around the playhead (at most ~6 at a time); release the rest
  let head = { c: "k1", f: 1 };
  function want() {
    const keep = new Set(), ac = (head.f - 1) / PER | 0;
    for (let a = ac - WIN; a <= ac + WIN; a++) if (a >= 0 && a < NA) keep.add(head.c + a);
    if (head.c === "k1" && ac >= NA - 3) keep.add("k2" + 0); // the roast is next after the dark cut
    for (const c of ["k1", "k2"]) for (let a = 0; a < NA; a++) {
      const B = bmps[kind][c];
      if (keep.has(c + a)) {
        if (!B[a] && blobs[kind][c][a]) {
          B[a] = "busy"; const k = kind;
          createImageBitmap(blobs[k][c][a]).then((bm) => { if (bmps[k][c][a] === "busy") { bmps[k][c][a] = bm; lastKey = ""; } else bm.close(); }, () => (bmps[k][c][a] = null));
        }
      } else if (B[a]) { if (B[a] !== "busy") B[a].close(); B[a] = null; }
    }
  }

  // ---------- the 4K stills (c1 is in the HTML for LCP; c2-c5 are set once k1 has loaded) ----------
  let stillsSet = false;
  function loadStills() {
    stillsSet = true;
    stills.forEach((p, i) => {
      if (i === 0) return;
      const n = i + 1, im = p.querySelector("img");
      im.srcset = kind === "m" ? `img/c${n}-m720.webp 720w, img/c${n}-m1215.webp 1215w` : `img/c${n}-1920.webp 1920w, img/c${n}-3840.webp 3840w`;
      im.src = kind === "m" ? `img/c${n}-m1215.webp` : `img/c${n}-1920.webp`;
      // decode now, not on first paint (an invisible image is otherwise decoded only when the iris or the hold reveals it)
      p.dataset.ready = "0"; (im.decode ? im.decode() : Promise.resolve()).then(() => (p.dataset.ready = "1"), () => {});
    });
    placeBox();
  }

  // ---------- living loops: every hold keeps moving while the visitor rests ----------
  // L1-L5 are AI video loops of each hold's 4K still (each starts and ends on its still, so the fade in never jumps).
  const LOOPS = [1, 2, 3, 4, 5], loops = {};
  LOOPS.forEach((k) => {
    const v = document.createElement("video");
    v.className = "loop"; v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true;
    v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true"); v.tabIndex = -1;
    v.preload = k === 1 ? "auto" : "none"; v.dataset.k = k; v.live = false;
    v.addEventListener("playing", () => { v.live = true; if (holdNow === k) v.classList.add("on"); });
    stills[k - 1].after(v); loops[k] = v;
  });
  let holdNow = 0, loopKind = "";
  function loopSrc(all) {
    LOOPS.forEach((k) => {
      // hold 1 is the hero: the whole coffee film (k1 + k2 + the roaster), plays by itself from load, no scroll needed
      const v = loops[k], u = k === 1 ? `film/loop/hero-${kind}.mp4?v=1` : `film/loop/${kind}/L${k}.mp4?v=3`;
      if (k === 1) v.poster = `film/loop/hero-${kind}.jpg`;
      if (loopKind !== kind) { v.live = false; v.classList.remove("on"); v.removeAttribute("src"); v.dataset.src = u; }
      if ((k === 1 || all) && !v.getAttribute("src")) { v.preload = "auto"; v.src = v.dataset.src; v.load(); }
    });
    loopKind = kind;
  }
  // autoplay refused (data saver, low-power mode): the hero film starts on the first touch, click or key
  const kick = () => { const v = loops[1]; if (holdNow === 1 && running && v && v.paused) { const pr = v.play(); if (pr) pr.catch(() => {}); } };
  ["pointerdown", "touchstart", "keydown"].forEach((ev) => window.addEventListener(ev, kick, { passive: true }));
  function setHold(k) {
    holdNow = k;
    LOOPS.forEach((j) => {
      const v = loops[j];
      if (j === k && running) {
        if (!v.getAttribute("src")) { v.preload = "auto"; v.src = v.dataset.src; }
        const pr = v.play(); if (pr) pr.catch(() => {});
        if (v.live && !v.paused) v.classList.add("on");
      } else {
        v.classList.remove("on");
        clearTimeout(v.pt); v.pt = setTimeout(() => { if (holdNow !== j || !running) v.pause(); }, 600);
      }
    });
  }

  // ---------- the picture box: 16:9 cover (desktop) or 9:16 cover (phone); stills and frames share it ----------
  let vw = 0, vh = 0, dpr = 1, box = { x: 0, y: 0, w: 1, h: 1 }, lastKey = "";
  function placeBox() {
    const ar = kind === "m" ? 9 / 16 : 16 / 9;
    const w = Math.max(vw, vh * ar), h = w / ar;
    box = { x: (vw - w) / 2, y: (vh - h) / 2, w, h };
    LOOPS.forEach((k) => Object.assign(loops[k].style, { left: box.x + "px", top: box.y + "px", width: box.w + "px", height: box.h + "px" }));
    stills.forEach((p) => {
      Object.assign(p.style, { left: box.x + "px", top: box.y + "px", width: box.w + "px", height: box.h + "px" });
      p.querySelector("img").sizes = Math.round(box.w) + "px";
      p.querySelectorAll("source").forEach((s) => (s.sizes = Math.round(box.w) + "px"));
    });
    // c2 lines up with k1's last frame (see FILM.k1end)
    const e = F.k1end, s2 = stills[1];
    const tx = kind === "m" ? (e.tx + (e.s - 1) * e.x0m) / e.zwm : e.tx;
    s2.style.transformOrigin = "0 0";
    s2.style.transform = `matrix(${e.s},0,0,${e.s},${(tx * box.w).toFixed(2)},${(e.ty * box.h).toFixed(2)})`;
    edgeL.style.left = box.x + "px"; edgeR.style.left = box.x + box.w - edgeR.offsetWidth + "px";
  }
  function size() {
    vw = stage.clientWidth; vh = stage.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, kind === "m" ? 3 : 2);
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#0D0906"; ctx.fillRect(0, 0, cv.width, cv.height);
    lastKey = ""; placeBox(); layout();
  }
  // the frame itself if its atlas is decoded, else the nearest frame whose atlas is
  const ready = (c, a) => { const b = bmps[kind][c][a]; return b && b !== "busy"; };
  function nearest(c, f) {
    for (let d = 0; d < N; d++) { if (f - d >= 1 && ready(c, (f - d - 1) / PER | 0)) return f - d; if (f + d <= N && ready(c, (f + d - 1) / PER | 0)) return f + d; }
    return 0;
  }
  function draw(c, f) {
    if (head.c !== c || ((head.f - 1) / PER | 0) !== ((f - 1) / PER | 0)) { head = { c, f }; want(); } else head.f = f;
    const ff = nearest(c, f); if (!ff) return;
    const key = kind + c + ff + "_" + vw + "x" + vh;
    if (key === lastKey) return;
    lastKey = key; drawn = c + ":" + ff;
    const im = bmps[kind][c][(ff - 1) / PER | 0], j = (ff - 1) % PER, fw = FW[kind];
    ctx.fillStyle = "#0D0906"; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(im, (j % COLS) * fw, (j / COLS | 0) * FH, fw, FH, box.x * dpr, box.y * dpr, box.w * dpr, box.h * dpr);
  }
  let drawn = "";

  // ---------- timeline ----------
  let segs = [], total = 1, top0 = 0;
  const holdIdx = {};
  function layout() {
    top0 = root.getBoundingClientRect().top + window.scrollY;
    total = Math.max(1, root.offsetHeight - vh);
    const u = vh / 100, H = F.hold[kind] * u, fixed = 5 * H + (F.iris + F.dim + F.rise) * u, CL = Math.max(20 * u, (total - fixed) / 2);
    segs = [
      { t: "hold", k: 1, len: H }, { t: "clip", c: "k1", len: CL }, { t: "hold", k: 2, len: H }, { t: "iris", len: F.iris * u },
      { t: "hold", k: 3, len: H }, { t: "dim", len: F.dim * u }, { t: "rise", len: F.rise * u }, { t: "hold", k: 4, len: H },
      { t: "clip", c: "k2", len: CL }, { t: "hold", k: 5, len: H },
    ];
    let s = 0; segs.forEach((g, i) => { g.s = s; s += g.len; if (g.t === "hold") holdIdx[g.k] = i; });
    segs[segs.length - 1].len = Math.max(H, total - segs[segs.length - 1].s);
  }
  function locate(y) {
    const t = clamp(y, 0, total);
    for (let i = 0; i < segs.length; i++) { const g = segs[i]; if (t < g.s + g.len || i === segs.length - 1) return { i, p: clamp((t - g.s) / g.len) }; }
  }

  // ---------- chapter dots (a real sequence: they jump to each hold) ----------
  const dotsOl = root.querySelector(".dots ol");
  dotsOl.innerHTML = [1, 2, 3, 4, 5].map((k) => `<li><button type="button" data-k="${k}" aria-label="${I.t("stageN", { n: k, t: I.t("s" + k) + " " + I.t("s" + k + "i") }).replace(/"/g, "&quot;")}"></button></li>`).join("");
  const dotBtns = [...dotsOl.querySelectorAll("button")];
  dotsOl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const g = segs[holdIdx[+b.dataset.k]];
    window.scrollTo({ top: top0 + g.s + Math.min(g.len, vh * 0.6) / 2, behavior: html.dataset.motion === "off" ? "auto" : "smooth" });
  });

  // ---------- word sizing: about 24vw, shrunk so the longest word fits the stage ----------
  function sizeWords() {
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
    // phones: the outline word always sits fully above its own headline (short screens pushed ROAST onto the text)
    words.forEach((w) => {
      w.style.top = "";
      if (!portrait.matches) return;
      const p = root.querySelector(`.stxt[data-k="${w.dataset.k}"]`); if (!p) return;
      const box = w.parentElement.getBoundingClientRect(), wh = w.offsetHeight;
      const ceil = p.getBoundingClientRect().top - box.top - 8 - wh * 0.5 - 18;   // word centre must stay above this
      if (parseFloat(getComputedStyle(w).top) > ceil) w.style.top = Math.max(wh * 0.5 + 64, ceil).toFixed(1) + "px";
    });
  }

  // ---------- render one scroll position ----------
  let cur = null, sy = -1, running = false, shown = "";
  function setOn(list, set) { list.forEach((el, i) => el.classList.toggle("on", set.has(i + 1))); }
  function render(pos) {
    const g = segs[pos.i], p = pos.p;
    // stills on, texts on, the dark overlay, the iris
    let on = new Set(), txt = 0, d = 0, iris = -1, c = "k1", f = 1, light = false;
    if (g.t === "hold") { on.add(g.k); txt = g.k; c = g.k <= 3 ? "k1" : "k2"; f = g.k === 1 || g.k === 4 ? 1 : N; light = g.k === 3; }
    else if (g.t === "clip") { c = g.c; f = 1 + Math.round(ss(p) * (N - 1)); }
    else if (g.t === "iris") { on.add(2); on.add(3); iris = p; f = N; light = p > 0.5; }
    else if (g.t === "dim") { on.add(3); d = ss(p); f = N; light = p < 0.5; }
    else if (g.t === "rise") { on.add(4); d = 1 - ss(p); c = "k2"; f = 1; }
    const key = [...on].join() + "|" + txt;
    if (key !== shown) {
      shown = key;
      setOn(stills, on); setOn(texts, new Set([txt]));
      stats.classList.toggle("on", txt === 1);
      stage.classList.toggle("moving", !txt);
      stage.dataset.hold = txt;
      setHold(txt);
    }
    html.classList.toggle("chrome-light", light);
    dark.style.opacity = d.toFixed(3);
    draw(c, f);

    // iris: a circle from the crema spiral reveals c3 (c2 stays underneath, so the page never shows through)
    const s3 = stills[2];
    if (iris >= 0 && iris < 1) {
      const [sx, syy] = F.spiral[kind], cx = box.w * sx, cy = box.h * syy;
      const R = Math.max(...[[0, 0], [vw, 0], [0, vh], [vw, vh]].map(([x, y]) => Math.hypot(x - (box.x + cx), y - (box.y + cy)))) + 4;
      const r = ss(iris) * R;
      s3.style.clipPath = `circle(${r.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`;
      Object.assign(ring.style, { left: box.x + cx + "px", top: box.y + cy + "px", width: 2 * r + "px", height: 2 * r + "px", opacity: (1 - ss(iris * 1.15)).toFixed(3) });
      s3.classList.add("instant");
    } else {
      s3.style.clipPath = ""; ring.style.opacity = "0";
      if (g.t !== "iris") s3.classList.remove("instant");
    }

    // camera: desktop shift per hold; the k1 dive scales the canvas 1 → 1.35 → 1 around the cup
    const camAt = (k) => (kind === "m" ? [1, 0] : F.cam[k]);
    let z = 1, ox = 0;
    if (g.t === "hold") [z, ox] = camAt(g.k);
    else if (g.t === "clip" && g.c === "k1") {
      const a = camAt(1), b = camAt(2);
      ox = lerp(a[1], b[1], ss(p / 0.5));
      z = 1 + (F.dive - 1) * (p < 0.7 ? ss(p / 0.7) : 1 - ss((p - 0.7) / 0.3));
    } else if (g.t === "clip") { const a = camAt(4), b = camAt(5); ox = lerp(a[1], b[1], ss(p)); }
    else { const kA = g.t === "iris" ? 2 : 3, kB = g.t === "iris" ? 3 : 4, a = camAt(kA), b = camAt(kB); ox = lerp(a[1], b[1], g.t === "rise" ? 1 : g.t === "dim" ? 0 : ss(p)); }
    const tx = ox * vw * dir;
    cam.style.transform = `translate3d(${tx.toFixed(1)}px,0,0) scale(${z.toFixed(4)})`;
    edgeL.style.opacity = clamp(tx / (vw * 0.03)).toFixed(3);
    edgeR.style.opacity = clamp(-tx / (vw * 0.03)).toFixed(3);

    // outline words (holds 2-5): arrive from 8vh below, leave 8vh up
    words.forEach((w) => {
      const k = +w.dataset.k, hi = holdIdx[k];
      let o = 0, ty = 0;
      if (pos.i === hi) o = 1;
      else if (pos.i === hi - 1 && p > 0.5) { o = ss((p - 0.5) / 0.5); ty = (1 - o) * 8; }
      else if (pos.i === hi + 1 && p < 0.5) { o = 1 - ss(p / 0.5); ty = -(1 - o) * 8; }
      w.style.opacity = o.toFixed(3);
      w.style.transform = `translate(-50%, calc(-50% + ${ty.toFixed(2)}vh))`;
    });

    // active dot: the hold you are in, or the nearer one in a transition
    let act = g.t === "hold" ? g.k : 0;
    if (!act) { for (let k = 5; k >= 1; k--) if (holdIdx[k] < pos.i) { act = k; break; } if (p > 0.5) act = Math.min(5, act + 1); }
    dotBtns.forEach((b, i) => (i + 1 === act ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
  }

  let tPrev = 0;
  function frame(now) {
    if (!running) return;
    const target = window.scrollY - top0, dt = Math.min(0.1, tPrev ? (now - tPrev) / 1000 : 1 / 60); tPrev = now;
    if (sy < 0 || Math.abs(target - sy) > vh * 1.5) sy = target; // a jump (dot, anchor, End key) lands at once instead of replaying the film
    sy += (target - sy) * (1 - Math.exp(-dt / 0.12)); // time-based glide: a wheel notch becomes a short ease, at any frame rate
    if (Math.abs(target - sy) < 0.5) sy = target;
    render(locate(sy));
    requestAnimationFrame(frame);
  }
  function start() { if (running || html.dataset.motion === "off") return; running = true; sy = -1; tPrev = 0; shown = ""; requestAnimationFrame(frame); }
  function stop() { running = false; LOOPS.forEach((k) => { loops[k].pause(); loops[k].classList.remove("on"); }); }
  new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? start() : stop())), { rootMargin: "200px 0px" }).observe(root);

  function init() {
    if (html.dataset.motion === "off") return;
    loopSrc(false); size(); sizeWords(); phase1();
    render(locate(window.scrollY - top0));
  }
  let rt;
  window.addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (html.dataset.motion === "off") return;
      const k = portrait.matches ? "m" : "d";
      if (k !== kind) { kind = k; lastKey = ""; loopSrc(document.readyState === "complete"); phase1(); }
      size(); sizeWords(); shown = ""; render(locate(window.scrollY - top0));
    }, 120);
  });
  window.addEventListener("load", () => { if (html.dataset.motion !== "off") { layout(); setTimeout(() => loopSrc(true), 300); } });
  if (document.fonts) document.fonts.ready.then(() => { if (html.dataset.motion !== "off") sizeWords(); });
  document.addEventListener("motionchange", () => { if (html.dataset.motion === "off") stop(); else { init(); start(); } });
  // test hook (read-only): where each hold sits, for screenshots
  window.NOVE_FILM = { segs: () => segs.map((g) => ({ t: g.t, k: g.k, c: g.c, s: g.s + top0, len: g.len })), drawn: () => drawn, loop: (k) => { const v = loops[k]; return v ? { on: v.classList.contains("on"), t: v.currentTime, paused: v.paused, live: v.live } : null; }, stillReady: (k) => stills[k - 1].dataset.ready !== "0" && stills[k - 1].querySelector("img").complete, atlases: () => [blobs[kind].k1.filter(Boolean).length, blobs[kind].k2.filter(Boolean).length] };
  init();
})();
