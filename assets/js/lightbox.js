/* سوگ — نمایشگر تمام‌صفحه‌ی تصویر (مشترک بین صفحه‌ها)
   SogLightbox(images, start): تصویر بزرگ؛ برای چند تصویر با نوار بندانگشتی و پیمایش. */
(function () {
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function faNum(n) { return String(n).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); }
  function toast(msg) {
    var old = document.querySelector(".sog-toast");
    if (old) old.remove();
    var t = el("div", "sog-toast"); t.textContent = msg;
    document.body.appendChild(t);
    requestAnimationFrame(function () { t.classList.add("is-in"); });
    setTimeout(function () { t.remove(); }, 2200);
  }

  /* ---------- نمایشگر تمام‌صفحه ----------
     تصویر بزرگ با نوار بندانگشتی پایین؛ کلیک روی هر بندانگشتی آن را بالا می‌آورد. */
  function openLightbox(images, start, opts) {
    images = (images || []).filter(Boolean);
    if (!images.length) return;
    var single = images.length === 1;
    var i = start || 0;
    var lb = el("div", "lb");
    lb.setAttribute("role", "dialog");
    lb.setAttribute("aria-modal", "true");

    var bar = el("div", "lb-bar");
    var close = el("button", "lb-btn", SogIcon("close", 22));
    close.type = "button"; close.setAttribute("aria-label", "بستن");
    var share = el("button", "lb-btn", SogIcon("upload", 22));
    share.type = "button"; share.setAttribute("aria-label", "هم‌رسانی");
    bar.appendChild(close); bar.appendChild(share);

    var stage = el("div", "lb-stage");
    var img = el("img", "lb-img"); img.alt = "";
    var prev = el("button", "lb-nav lb-prev", SogIcon("chevLeft", 24));
    var next = el("button", "lb-nav lb-next", SogIcon("chevRight", 24));
    prev.type = next.type = "button";
    prev.setAttribute("aria-label", "تصویر قبلی"); next.setAttribute("aria-label", "تصویر بعدی");
    var count = el("span", "lb-count");
    /* واترمارک سوگ، روی خود تصویر */
    var mark = el("span", "lb-mark",
      '<img src="assets/img/logo.png" alt="سوگ">');   /* فقط لوگو */
    /* شمارنده و واترمارک داخل قابِ خودِ تصویر می‌نشینند، نه گوشه‌ی صفحه */
    var frame = el("div", "lb-frame");
    frame.appendChild(img); frame.appendChild(count); frame.appendChild(mark);
    stage.appendChild(frame); stage.appendChild(prev); stage.appendChild(next);

    var strip = el("div", "lb-strip");
    images.forEach(function (src, n) {
      var t = el("button", "lb-thumb"); t.type = "button";
      t.style.backgroundImage = 'url("' + src + '")';
      t.setAttribute("aria-label", "تصویر " + faNum(n + 1));
      t.addEventListener("click", function () { show(n); });
      strip.appendChild(t);
    });

    lb.appendChild(bar); lb.appendChild(stage);
    if (!single) lb.appendChild(strip);
    else { lb.classList.add("lb-single"); prev.remove(); next.remove(); count.remove(); }
    /* لمس فضای خالی دور تصویر، نمایشگر را می‌بندد */
    stage.addEventListener("click", function (e) { if (e.target === stage) done(); });

    function show(n) {
      i = (n + images.length) % images.length;
      img.src = images[i];
      count.textContent = faNum(i + 1) + " از " + faNum(images.length);
      Array.prototype.forEach.call(strip.children, function (t, k) {
        t.classList.toggle("is-on", k === i);
      });
      var on = strip.children[i];
      if (on && on.scrollIntoView) on.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
    }
    prev.addEventListener("click", function () { show(i - 1); });
    next.addEventListener("click", function () { show(i + 1); });

    /* کشیدن انگشت چپ و راست */
    var x0 = null;
    stage.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener("touchend", function (e) {
      if (x0 == null) return;
      var dx = e.changedTouches[0].clientX - x0;
      if (!single && Math.abs(dx) > 45) show(dx > 0 ? i - 1 : i + 1);   /* RTL: کشیدن به راست = قبلی */
      x0 = null;
    });

    /* opts.back: دکمه‌ی برگشت گوشی نمایشگر را می‌بندد، نه صفحه را */
    var closed = false, useBack = !!(opts && opts.back);
    function onPop() { done(true); }
    function done(viaPop) {
      if (closed) return; closed = true;
      if (useBack) {
        window.removeEventListener("popstate", onPop);
        if (viaPop !== true && (history.state || {}).lb) history.back();
      }
      lb.remove();
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    }
    function onKey(e) {
      if (e.key === "Escape") done();
      else if (e.key === "ArrowLeft") show(i + 1);
      else if (e.key === "ArrowRight") show(i - 1);
    }
    close.addEventListener("click", done);
    document.addEventListener("keydown", onKey);
    share.addEventListener("click", function () {
      var url = location.href;
      if (navigator.share) navigator.share({ title: document.title, url: url }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast("نشانی کپی شد."); });
    });

    if (useBack) { history.pushState({ lb: 1 }, ""); window.addEventListener("popstate", onPop); }
    document.body.appendChild(lb);
    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () { lb.classList.add("is-in"); });
    show(i);
  }

  /* ---------- بزرگ‌نمایی درجا ----------
     عکس از جای خودش و با همان شکل باز می‌شود (مربع گوشه‌گرد؛ آواتار گرد، گرد)؛ لمس یا کشیدن هر جای صفحه، Esc و برگشت گوشی می‌بندد.
     o: { size, x, y } مرکز عکس؛ بدون آن، روی خود عکس می‌نشیند.
     o.card: کادر صاحب عکس؛ عکس بالای آن می‌نشیند و کادر روشن می‌ماند تا نام معلوم باشد، بقیه‌ی صفحه مات می‌شود. */
  function photoPop(node, src, o) {
    if (!src || document.querySelector(".av-pop")) return;
    o = o || {};
    var r = node.getBoundingClientRect(), S = o.size || 156, W = window.innerWidth, H = window.innerHeight;
    var x = o.x != null ? o.x : r.left + r.width / 2, y = o.y != null ? o.y : r.top + r.height / 2;
    /* نسخه‌ای از کادر روی پرده می‌آید؛ اگر بالایش جا نباشد، همان نسخه پایین‌تر می‌لغزد */
    var card = o.card, lift = null, cr, dy = 0, GAP = 12, TOP = 16;
    if (card) {
      cr = card.getBoundingClientRect();
      S = Math.max(120, Math.min(S, H - cr.height - GAP - TOP * 2));
      if (S + cr.height + GAP + TOP * 2 <= H + 1) {
        dy = Math.min(Math.max(cr.top, TOP + S + GAP), H - TOP - cr.height) - cr.top;
        y = cr.top + dy - GAP - S / 2; x = cr.left + cr.width / 2;
        lift = card.cloneNode(true);
        lift.classList.add("av-card"); lift.setAttribute("aria-hidden", "true"); lift.removeAttribute("id");
        lift.style.cssText = "left:" + cr.left + "px;top:" + cr.top + "px;width:" + cr.width + "px;height:" + cr.height + "px";
      }
    }
    var left = Math.min(Math.max(12, x - S / 2), W - S - 12), top = Math.min(Math.max(12, y - S / 2), H - S - 12);
    var back = el("div", "av-back"), pop = el("div", "av-pop"), k = r.width / S, cs = getComputedStyle(node);
    pop.style.cssText = "left:" + left + "px;top:" + top + "px;width:" + S + "px;height:" + S + "px";
    pop.style.backgroundImage = 'url("' + src.replace(/"/g, "%22") + '")';
    if (node.tagName !== "IMG") pop.style.backgroundPosition = cs.backgroundPosition;
    /* شروع: همان جا، اندازه و گردی گوشه‌ی عکس کوچک */
    var from = "translate(" + (r.left + r.width / 2 - left - S / 2) + "px," + (r.top + r.height / 2 - top - S / 2) + "px) scale(" + k + ")";
    pop.style.transform = from;
    var round = /%/.test(cs.borderTopLeftRadius);
    var r0 = round ? "50%" : (parseFloat(cs.borderTopLeftRadius) || 0) / k + "px";
    pop.style.borderRadius = r0;
    document.body.appendChild(back);
    if (lift) { document.body.appendChild(lift); card.style.visibility = "hidden"; }
    document.body.appendChild(pop);
    history.pushState(Object.assign({}, history.state, { av: 1 }), "");
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      back.classList.add("is-in"); pop.classList.add("is-in"); pop.style.transform = "none"; pop.style.borderRadius = round ? "50%" : "28px";
      if (lift) lift.style.transform = "translateY(" + dy + "px)";
    }); });
    var closed = false;
    function close(viaPop) {
      if (closed) return; closed = true;
      window.removeEventListener("popstate", onPop, true);
      document.removeEventListener("keydown", onKey, true);
      if (viaPop !== true && (history.state || {}).av) history.back();
      back.classList.remove("is-in"); pop.classList.remove("is-in"); pop.style.transform = from; pop.style.borderRadius = r0;
      if (lift) lift.style.transform = "none";
      setTimeout(function () { back.remove(); pop.remove(); if (lift) { card.style.visibility = ""; lift.remove(); } }, 250);
    }
    function onPop() { close(true); }
    function onKey(e) { if (e.key === "Escape") { e.stopPropagation(); close(); } }
    window.addEventListener("popstate", onPop, true);
    document.addEventListener("keydown", onKey, true);
    back.addEventListener("click", function (e) { e.stopPropagation(); close(); });
    back.addEventListener("touchmove", close, { passive: true });
    back.addEventListener("wheel", close, { passive: true });
  }
  window.SogPhotoPop = photoPop;
  window.SogLightbox = openLightbox;
})();
