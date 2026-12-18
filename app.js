// NOVE page behaviour: wording, header, motion switch, menu, beans, order form.
(function () {
  const I = window.I18N, t = I.t, html = document.documentElement, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const txt = (o) => { const r = I.pick(o); return r.l === I.lang ? esc(r.v) : `<span lang="${r.l}" dir="ltr">${esc(r.v)}</span>`; };
  I.apply(); I.selects();
  document.title = t("title");
  document.querySelector('meta[name="description"]').content = t("desc");

  // ---------- header: transparent over the film, roast black after it; phone menu ----------
  const hdr = $("hdr"), film = $("film"), burger = $("burger"), nav = $("nav");
  function hdrState() { hdr.classList.toggle("solid", html.dataset.motion === "off" ? window.scrollY > 40 : film.getBoundingClientRect().bottom <= 72); }
  window.addEventListener("scroll", hdrState, { passive: true }); hdrState();
  function menu(open) { burger.setAttribute("aria-expanded", String(open)); nav.classList.toggle("open", open); hdr.classList.toggle("menu-open", open); burger.setAttribute("aria-label", t(open ? "close" : "menu")); }
  burger.onclick = () => menu(burger.getAttribute("aria-expanded") !== "true");
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) menu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("open")) { menu(false); burger.focus(); } });

  // ---------- motion switch (persisted; defaults to off under prefers-reduced-motion) ----------
  const mb = $("motionBtn");
  const mLabel = () => (mb.textContent = t(html.dataset.motion === "off" ? "motionOn" : "motionOff"));
  mb.onclick = () => {
    html.dataset.motion = html.dataset.motion === "off" ? "on" : "off";
    try { localStorage.setItem("siteMotion", html.dataset.motion); } catch (e) {}
    mLabel(); hdrState(); document.dispatchEvent(new Event("motionchange"));
  };
  mLabel();

  // ---------- prices ----------
  const money = new Intl.NumberFormat(I.locale, { style: "currency", currency: "ILS", maximumFractionDigits: 0 });
  const num = new Intl.NumberFormat(I.locale);
  const DB = window.DB, H = { apikey: DB.key, Authorization: "Bearer " + DB.key, "Accept-Profile": DB.schema };
  const get = (path) => fetch(`${DB.url}/rest/v1/${path}`, { headers: H }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

  // ---------- the menu (nove.menu, fallback data.js) ----------
  function renderMenu(rows) {
    const li = (m) => `<li><span class="d-name">${txt(m.name)}</span><span class="d-price"><bdi>${esc(money.format(m.price))}</bdi></span><span class="d-note">${txt(m.note)}</span></li>`;
    const ok = rows.filter((m) => m.available !== false).sort((a, b) => a.sort - b.sort);
    $("mCoffee").innerHTML = ok.filter((m) => m.category === "coffee").map(li).join("");
    $("mOther").innerHTML = ok.filter((m) => m.category !== "coffee").map(li).join("");
  }
  renderMenu(window.MENU);
  get("menu?select=*&available=eq.true&order=sort").then((rows) => { if (Array.isArray(rows) && rows.length) renderMenu(rows); });

  // ---------- the beans (nove.beans, fallback data.js) ----------
  let beans = window.BEANS.slice();
  function renderBeans() {
    const ok = beans.filter((b) => b.available !== false).sort((a, b) => a.sort - b.sort);
    $("bags").innerHTML = ok.map((b) => `<li class="bag">
      <h3>${txt(b.origin)}</h3>
      <p class="farm">${txt(b.farm)}</p>
      <dl>
        <div><dt>${esc(t("altitude"))}</dt><dd><bdi>${esc(t("altM", { n: num.format(b.altitude) }))}</bdi></dd></div>
        <div><dt>${esc(t("notesL"))}</dt><dd>${txt(b.notes)}</dd></div>
      </dl>
      <div class="bag-foot">
        <p class="bag-price"><bdi>${esc(money.format(b.price))}</bdi> <span>${esc(t("bag"))}</span></p>
        <button class="btn btn-line" type="button" data-bag="${esc(b.slug)}">${esc(t("order"))}<span class="sr-only"> ${esc(I.pick(b.origin).v)}</span></button>
      </div>
    </li>`).join("");
    fillBags();
  }
  function fillBags() {
    const v = $("fBag").value;
    $("fBag").innerHTML = beans.filter((b) => b.available !== false).map((b) => `<option value="${esc(b.slug)}">${esc(I.pick(b.origin).v)}, ${esc(I.pick(b.farm).v)} (${esc(money.format(b.price))})</option>`).join("") +
      `<option value="">${esc(t("fBagNone"))}</option>`;
    if (v && [...$("fBag").options].some((o) => o.value === v)) $("fBag").value = v;
  }
  // "Order" on a card: preselect that bag and take the visitor to the form (keyboard: focus lands on the bag select)
  $("bags").addEventListener("click", (e) => {
    const b = e.target.closest("[data-bag]"); if (!b) return;
    $("fBag").value = b.dataset.bag;
    const sec = $("order");
    sec.scrollIntoView({ behavior: html.dataset.motion === "off" ? "auto" : "smooth", block: "start" });
    $("fBag").focus({ preventScroll: true });
  });
  renderBeans();
  get("beans?select=*&available=eq.true&order=sort").then((rows) => { if (Array.isArray(rows) && rows.length) { beans = rows; renderBeans(); } });

  // ---------- order form → nove.orders (anon insert only) ----------
  $("consentLabel").innerHTML = esc(t("fConsent")).replace("{privacy}", `<a href="privacy.html">${esc(t("privacyLink"))}</a>`);
  const form = $("form"), st = $("fStatus");
  function fieldErr(input, errId, msg) { input.setAttribute("aria-invalid", msg ? "true" : "false"); $(errId).textContent = msg || ""; return !msg; }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    st.textContent = ""; st.className = "status";
    const nameV = $("fName").value.trim(), email = $("fEmail").value.trim();
    const ok = [
      fieldErr($("fName"), "eName", nameV ? "" : t("fReq")),
      fieldErr($("fEmail"), "eEmail", !email ? t("fReq") : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? "" : t("fBadEmail")),
      fieldErr($("fConsent"), "eConsent", $("fConsent").checked ? "" : t("fNeedConsent")),
    ];
    if (ok.includes(false)) { form.querySelector('[aria-invalid="true"]').focus(); return; }
    const bag = $("fBag").value || null, btn = $("fSend");
    btn.disabled = true; btn.textContent = t("fSending");
    try {
      const r = await fetch(`${DB.url}/rest/v1/orders`, {
        method: "POST",
        headers: { apikey: DB.key, Authorization: "Bearer " + DB.key, "Content-Profile": DB.schema, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ name: nameV, email, bag, quantity: +$("fQty").value || 1, grind: bag ? $("fGrind").value : null, note: $("fNote").value.trim() || null, consent: true, lang: I.lang }),
      });
      if (!r.ok) throw new Error(r.status);
      form.reset(); fillBags(); st.textContent = t(bag ? "fOk" : "fOkHello"); st.classList.add("ok");
    } catch (err) {
      st.textContent = t("fErr"); st.classList.add("bad");
    } finally { btn.disabled = false; btn.textContent = t("fSend"); }
  });
})();
