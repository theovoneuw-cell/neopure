/* Petits plus communs à toutes les pages du site Neopure :
   1. lien « Aller au contenu » (accessibilité clavier)
   2. provenance du visiteur (UTM / site d'origine), jointe aux formulaires via window.npSrc()
   3. bouton retour en haut (pages longues, pas sur l'accueil)
   4. boutons copier sur le WhatsApp et l'e-mail du contact (accueil)
   Aucun cookie : la provenance vit dans le sessionStorage de l'onglet et disparaît à sa fermeture. */
(function () {
  var d = document, body = d.body;
  var css = d.createElement("style");
  css.id = "np-plus-css";
  css.textContent =
    ".np-skip{position:fixed;left:12px;top:-80px;z-index:1000;padding:12px 18px;border-radius:12px;background:#f3eef6;color:#0e0a12;font:600 14px G,system-ui,sans-serif;text-decoration:none;transition:top .2s}" +
    ".np-skip:focus{top:12px;outline:2px solid #a98bff;outline-offset:2px}" +
    ".np-top{position:fixed;right:20px;bottom:24px;z-index:29;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;cursor:pointer;color:var(--tx,#f3eef6);background:rgba(21,16,25,.86);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border:1px solid var(--ln,rgba(243,238,246,.14));opacity:0;transform:translateY(12px);pointer-events:none;transition:opacity .3s,transform .3s,background .2s}" +
    ".np-top.on{opacity:1;transform:none;pointer-events:auto}" +
    ".np-top:hover{background:rgba(243,238,246,.14)}" +
    ".np-top:focus-visible{outline:2px solid #a98bff;outline-offset:3px}" +
    ".np-top svg{width:18px;height:18px}" +
    "@media (max-width:760px){.np-top{right:14px;bottom:calc(84px + env(safe-area-inset-bottom))}}" +
    ".alt .np-cpw{position:relative;display:block}" +
    ".alt .np-cpw>a{padding-right:56px}" +
    /* l'emballage fait de chaque lien un :first-child : on annule le style réservé au 1er bouton du bloc */
    "body.mob .p7 .alt .np-cpw>a:first-child{background:rgba(243,238,246,.06);color:var(--tx)}" +
    "body.mob .p7 .alt .np-cpw>a:first-child small{color:var(--mu)}" +
    ".np-cp{position:absolute;right:8px;top:50%;transform:translateY(-50%);width:38px;height:38px;border-radius:10px;display:grid;place-items:center;border:0;cursor:pointer;color:var(--mu,#b9adc2);background:transparent;transition:background .2s,color .2s}" +
    ".np-cp:hover{background:rgba(243,238,246,.1);color:var(--tx,#f3eef6)}" +
    ".np-cp:focus-visible{outline:2px solid #a98bff;outline-offset:2px}" +
    ".np-cp.ok{color:#8ee6b4}" +
    ".np-cp svg{width:17px;height:17px}" +
    ".np-cp .np-tip{position:absolute;right:0;bottom:calc(100% + 6px);padding:5px 9px;border-radius:8px;background:#f3eef6;color:#0e0a12;font:600 12px G,system-ui,sans-serif;white-space:nowrap;opacity:0;transform:translateY(4px);transition:opacity .2s,transform .2s;pointer-events:none}" +
    ".np-cp.ok .np-tip{opacity:1;transform:none}" +
    "@media (prefers-reduced-motion:reduce){.np-top,.np-skip,.np-cp .np-tip{transition:none}}" +
    "@media print{.np-top,.np-cp,.np-skip{display:none!important}}";
  d.head.appendChild(css);

  /* 1. Aller au contenu */
  var main = d.querySelector("main");
  if (main) {
    if (!main.id) main.id = "contenu";
    if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
    main.style.outline = "none";
    var sk = d.createElement("a");
    sk.className = "np-skip";
    sk.href = "#" + main.id;
    sk.textContent = "Aller au contenu";
    sk.addEventListener("click", function (e) {
      e.preventDefault();
      main.focus({ preventScroll: true });
      main.scrollIntoView({ block: "start" });
    });
    body.insertBefore(sk, body.firstChild);
  }

  /* 2. Provenance : on garde la première arrivée de la session */
  var KEY = "npSrc";
  try {
    if (!sessionStorage.getItem(KEY)) {
      var q = new URLSearchParams(location.search), src = {};
      ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach(function (k) {
        var v = q.get(k);
        if (v) src[k.slice(4)] = v.slice(0, 80);
      });
      if (q.get("gclid")) src.pub = "Google Ads";
      else if (q.get("fbclid")) src.pub = src.pub || "Meta (lien partagé ou pub)";
      var ref = "";
      try { if (d.referrer) { var h = new URL(d.referrer).hostname.replace(/^www\./, ""); if (h !== location.hostname.replace(/^www\./, "")) ref = h; } } catch (e) {}
      if (ref) src.ref = ref;
      src.page = location.pathname.replace(/^\/+/, "") || "accueil";
      sessionStorage.setItem(KEY, JSON.stringify(src));
    }
  } catch (e) {}
  /* Texte lisible ajouté au mail du formulaire, ex. « instagram / bio · campagne noel · arrivé sur seminaire-entreprise-montpellier.html » */
  window.npSrc = function () {
    var s;
    try { s = JSON.parse(sessionStorage.getItem(KEY) || "{}"); } catch (e) { s = {}; }
    var out = [];
    if (s.source) out.push(s.source + (s.medium ? " / " + s.medium : ""));
    if (s.campaign) out.push("campagne " + s.campaign);
    if (s.content) out.push("contenu " + s.content);
    if (s.term) out.push("mot-clé " + s.term);
    if (s.pub) out.push(s.pub);
    if (!s.source && s.ref) out.push("venu de " + s.ref);
    if (!out.length) out.push("accès direct");
    if (s.page) out.push("arrivé sur " + s.page);
    return out.join(" · ");
  };

  /* 3. Retour en haut (pages longues uniquement) */
  var path = location.pathname.replace(/^\/+/, "");
  var isHome = path === "" || path === "index.html";
  if (!isHome) {
    var top = d.createElement("button");
    top.type = "button";
    top.className = "np-top";
    top.setAttribute("aria-label", "Revenir en haut de la page");
    top.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
    top.tabIndex = -1;
    body.appendChild(top);
    var calm = matchMedia("(prefers-reduced-motion: reduce)");
    top.addEventListener("click", function () {
      scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" });
      var nav = d.querySelector("header a, .logo");
      if (nav) nav.focus({ preventScroll: true });
    });
    var shown = false;
    var tick = function () {
      var on = scrollY > innerHeight * 1.2 && d.documentElement.scrollHeight > innerHeight * 2.5;
      if (on !== shown) { shown = on; top.classList.toggle("on", on); top.tabIndex = on ? 0 : -1; }
    };
    addEventListener("scroll", tick, { passive: true });
    addEventListener("resize", tick, { passive: true });
    tick();
  }

  /* 4. Boutons copier (bloc contact de l'accueil) */
  var ICO_CP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
  var ICO_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  function copy(txt) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(txt).catch(function () { return legacy(txt); });
    return legacy(txt);
  }
  function legacy(txt) {
    return new Promise(function (ok, ko) {
      var t = d.createElement("textarea");
      t.value = txt; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;opacity:0";
      body.appendChild(t); t.select();
      try { d.execCommand("copy") ? ok() : ko(); } catch (e) { ko(e); }
      t.remove();
    });
  }
  [].forEach.call(d.querySelectorAll('.alt a[href^="mailto:"], .alt a[href*="wa.me"]'), function (a) {
    var mail = /^mailto:/.test(a.getAttribute("href"));
    var val = mail ? a.getAttribute("href").replace(/^mailto:/, "").split("?")[0] : (a.textContent.match(/0\d(?:\s?\d{2}){4}/) || [""])[0];
    if (!val || getComputedStyle(a).display === "none") return; /* l'e-mail est masqué sur l'accueil */
    var w = d.createElement("div");
    w.className = "np-cpw";
    a.parentNode.insertBefore(w, a);
    w.appendChild(a);
    var b = d.createElement("button");
    b.type = "button";
    b.className = "np-cp";
    var lab = mail ? "Copier l'adresse e-mail" : "Copier le numéro";
    b.setAttribute("aria-label", lab);
    b.title = lab;
    b.innerHTML = ICO_CP + '<span class="np-tip" aria-live="polite"></span>';
    var tip = b.querySelector(".np-tip"), tm;
    b.addEventListener("click", function () {
      copy(val).then(function () {
        b.classList.add("ok");
        b.firstChild.outerHTML = ICO_OK;
        tip.textContent = mail ? "Adresse copiée" : "Numéro copié";
        clearTimeout(tm);
        tm = setTimeout(function () {
          b.classList.remove("ok");
          b.firstChild.outerHTML = ICO_CP;
          tip.textContent = "";
        }, 1800);
      }, function () {});
    });
    w.appendChild(b);
  });
})();
