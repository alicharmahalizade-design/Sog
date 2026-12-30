/* ثبت و ویرایش کسب‌وکار: پاپ‌آپ مرحله‌ای.
   SogBizReg.open({ edit: شناسه, onSaved, onClose }) روی هر صفحه‌ای باز می‌شود (صفحه‌ها آن را با
   SogBizStore.openForm صدا می‌زنند تا فایل‌ها فقط وقت نیاز بارگذاری شوند)؛ biz-register.html فهرست
   «کسب‌وکارهای من» است و همین پاپ‌آپ را باز می‌کند.
   نوع رسانه‌ها به دسته بستگی دارد: قاری و مداح «صدا و تصویر»، بقیه فقط «تصویر».
   بدون بک‌اند: اطلاعات در localStorage و فایل‌ها در IndexedDB نگه داشته می‌شوند. */
(function () {
  "use strict";

  /* دسته‌هایی که نمونه‌ی صدا هم دارند */
  var AUDIO_CATS = ["qari", "maddah"];
  var MAX_GALLERY = 8, MAX_AUDIO = 3, MAX_AUDIO_MB = 15;

  /* وضعیت همین بار باز شدن؛ open همه را از نو می‌سازد */
  var form = null, editing = null, W = null, media = null, removed = [];

  function el(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function faNum(n) { return String(n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }); }
  function toEn(s) { return String(s || "").replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); }).replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }); }

  function toast(msg) {
    var old = document.querySelector(".sog-toast"); if (old) old.remove();
    var t = el("div", "sog-toast", esc(msg)); document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2200);
  }

  /* تصویر را کوچک می‌کند تا حافظه پر نشود */
  function shrink(file, maxW) {
    return new Promise(function (res) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(1, maxW / img.width), c = document.createElement("canvas");
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { res(b || file); }, "image/jpeg", 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); res(file); };
      img.src = url;
    });
  }

  /* ویرایشگر برش: جابه‌جایی با انگشت + بزرگ‌نمایی؛ ratio = عرض/ارتفاع، outW = عرض خروجی */
  function cropImage(file, ratio, outW, title) {
    return new Promise(function (res) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var back = el("div", "crop-backdrop");
        var modal = el("div", "crop-modal");
        modal.setAttribute("role", "dialog"); modal.setAttribute("aria-modal", "true");
        modal.appendChild(el("h3", "crop-title", esc(title || "برش تصویر")));
        var stage = el("div", "crop-stage");
        var canvas = document.createElement("canvas"); canvas.className = "crop-canvas";
        canvas.style.touchAction = "none";
        stage.appendChild(canvas); modal.appendChild(stage);
        var zoomWrap = el("div", "crop-zoom");
        zoomWrap.appendChild(el("span", null, "بزرگ‌نمایی"));
        var zoom = document.createElement("input");
        zoom.type = "range"; zoom.min = "100"; zoom.max = "300"; zoom.value = "100";
        zoomWrap.appendChild(zoom); modal.appendChild(zoomWrap);
        modal.appendChild(el("p", "crop-hint", "تصویر را با انگشت جابه‌جا کنید تا قسمت دلخواه داخل کادر قرار بگیرد."));
        var actions = el("div", "crop-actions");
        var cancel = el("button", "btn-ghost", "بی‌خیال"); cancel.type = "button";
        var ok = el("button", "btn-primary", "برش و تأیید"); ok.type = "button";
        actions.appendChild(cancel); actions.appendChild(ok); modal.appendChild(actions);
        document.body.appendChild(back); document.body.appendChild(modal);
        document.body.style.overflow = "hidden";

        var VW = Math.min(320, window.innerWidth - 80), VH = Math.round(VW / ratio);
        canvas.width = VW; canvas.height = VH;
        var ctx = canvas.getContext("2d");
        var minScale = Math.max(VW / img.width, VH / img.height);
        var scale = minScale, ox = 0, oy = 0;
        function draw() {
          var w = img.width * scale, h = img.height * scale;
          var mx = Math.max(0, (w - VW) / 2), my = Math.max(0, (h - VH) / 2);
          ox = Math.max(-mx, Math.min(mx, ox)); oy = Math.max(-my, Math.min(my, oy));
          ctx.fillStyle = "#000"; ctx.fillRect(0, 0, VW, VH);
          ctx.drawImage(img, (VW - w) / 2 + ox, (VH - h) / 2 + oy, w, h);
        }
        draw();
        zoom.addEventListener("input", function () { scale = minScale * (+zoom.value / 100); draw(); });
        var drag = false, lx = 0, ly = 0;
        canvas.addEventListener("pointerdown", function (e) { drag = true; lx = e.clientX; ly = e.clientY; canvas.setPointerCapture(e.pointerId); });
        canvas.addEventListener("pointermove", function (e) {
          if (!drag) return;
          ox += e.clientX - lx; oy += e.clientY - ly; lx = e.clientX; ly = e.clientY; draw();
        });
        ["pointerup", "pointercancel"].forEach(function (ev) { canvas.addEventListener(ev, function () { drag = false; }); });

        function close(val) {
          modal.remove(); back.remove(); document.body.style.overflow = "";
          URL.revokeObjectURL(url); res(val || null);
        }
        cancel.addEventListener("click", function () { close(null); });
        back.addEventListener("click", function () { close(null); });
        ok.addEventListener("click", function () {
          var out = document.createElement("canvas");
          out.width = outW; out.height = Math.round(outW / ratio);
          var k = out.width / VW, o = out.getContext("2d");
          var w = img.width * scale * k, h = img.height * scale * k;
          o.fillStyle = "#000"; o.fillRect(0, 0, out.width, out.height);
          o.drawImage(img, (out.width - w) / 2 + ox * k, (out.height - h) / 2 + oy * k, w, h);
          out.toBlob(function (b) { close(b); }, "image/jpeg", 0.86);
        });
      };
      img.onerror = function () { URL.revokeObjectURL(url); res(file); };
      img.src = url;
    });
  }

  /* پیش‌نمایش هر مورد: فایل تازه یا ذخیره‌شده */
  function previewURL(item) {
    if (!item) return Promise.resolve("");
    if (item.blob) return Promise.resolve(item.url || (item.url = URL.createObjectURL(item.blob)));
    return SogBizStore.mediaURL(item.ref);
  }

  /* ---------- ساخت فرم ---------- */
  function field(label, input, opts) {
    opts = opts || {};
    var f = el("div", "field");
    f.appendChild(el("label", "field-label", esc(label) + (opts.req ? ' <span class="req">*</span>' : "")));
    f.appendChild(input);
    if (opts.hint) f.appendChild(el("p", "br-hint", esc(opts.hint)));
    var err = el("p", "br-err"); f.appendChild(err);
    return f;
  }
  function input(name, ph, type) {
    var i = el("input"); i.name = name; i.type = type || "text"; i.placeholder = ph || "";
    if (type === "tel") i.inputMode = "tel";
    return i;
  }

  var CATS = [], CITIES = [], SUGS = {};
  var MOSQUE = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4V2"/><path d="M5 13c0-4.5 4.2-5.8 7-9 2.8 3.2 7 4.5 7 9"/><path d="M3 13h18"/><path d="M5 13v9"/><path d="M19 13v9"/><path d="M3 22h18"/><path d="M10 22v-4a2 2 0 0 1 4 0v4"/></svg>';
  function catIcon(c) {
    if (c.slug === "masjed") return MOSQUE;
    var n = c.slug === "talar" ? "home" : c.icon === "mic" ? "reciter" : c.icon;
    return SogIcon(SogIcon.has(n) ? n : "biz", 26);
  }
  function val(n) { var e = form.elements[n]; return e ? (e.value || "").trim() : ""; }
  function catNow() { return CATS.filter(function (c) { return c.slug === val("category"); })[0] || {}; }

  /* ---------- مرحله‌ها ---------- */
  var STEPS = [
    { t: "کسب‌وکار شما چیست؟", fields: ["category"] },
    { t: "نام، شهر و تماس", fields: ["name", "city", "phone"] },
    { t: "خدمات و معرفی", fields: ["description"] },
    { t: "لوگو و تصاویر", fields: [], opt: true, filled: function () { return !!(media.logo || media.cover || media.gallery.length || media.audio.length); } },
    { t: "راه‌های ارتباطی و آدرس", fields: ["whatsapp"], opt: true, filled: function () { return CONTACT.some(val); } },
    { t: "انتخاب اشتراک", fields: [] },
    { t: "بررسی و ثبت", fields: [] }
  ];
  var CONTACT = ["whatsapp", "eitaa", "telegram", "rubika", "instagram", "address", "hours", "manager"], LAST = STEPS.length - 1, PLAN = LAST - 1;
  /* مرحله‌ی اشتراک برای مسجد و اشتراکِ در جریان لازم نیست */
  function noPlan() { return isFreeCat() || !!(editing && !SogBizStore.plan(editing).unpaid && !SogBizStore.isFree(editing)); }

  function stepBox() { var s = el("div", "bw-step"); s.hidden = true; form.appendChild(s); return s; }

  function build() {
    /* ۱) نوع کار: یک لمس = انتخاب و رفتن به مرحله‌ی بعد */
    var s0 = stepBox();
    s0.appendChild(el("p", "bw-lead", "ثبت <b>مسجد</b> رایگان است؛ بقیه با اشتراک، از " + SogBizStore.toman(SogBizStore.price(3, 1)) + "."));
    var catF = el("div", "field"), cat = el("input"); cat.type = "hidden"; cat.name = "category";
    var tiles = el("div", "bw-cats");
    CATS.forEach(function (c) {
      var b = el("button", "bw-cat", catIcon(c) + "<span>" + esc(c.name) + "</span>"); b.type = "button"; b.dataset.c = c.slug;
      b.addEventListener("click", function () {
        var first = !cat.value;
        cat.value = c.slug; setErr("category", ""); syncCat(); bizAutoSave();
        if (first || W.back) setTimeout(function () { if (W && W.step === 0) next(); }, 170);
      });
      tiles.appendChild(b);
    });
    catF.appendChild(cat); catF.appendChild(tiles); catF.appendChild(el("p", "br-err"));
    s0.appendChild(catF);

    /* ۲) ضروری‌ها */
    var s1 = stepBox();
    var nameF = field("نام کسب‌وکار", input("name", ""), { req: true });
    s1.appendChild(nameF);
    s1.appendChild(field("شهرهای فعالیت", cityInput(), { req: true }));
    s1.appendChild(field("شماره موبایل", input("phone", "۰۹۱۲۳۴۵۶۷۸۹", "tel"), { req: true, hint: "مشتری‌ها با همین شماره تماس می‌گیرند." }));

    /* ۳) خدمات و معرفی */
    var s2 = stepBox();
    s2.appendChild(servicesField());
    var desc = el("textarea"); desc.name = "description"; desc.rows = 4; desc.maxLength = 1200;
    desc.placeholder = "سابقه، کیفیت کار، شرایط…";
    var descF = field("معرفی کوتاه", desc, { req: true });
    var auto = el("button", "bw-auto", SogIcon("edit", 14) + "متن آماده"); auto.type = "button";
    auto.addEventListener("click", function () { desc.value = readyText(); desc.dispatchEvent(new Event("input", { bubbles: true })); });
    descF.querySelector(".field-label").appendChild(auto);
    function syncAuto() { auto.hidden = !!desc.value.trim(); }
    desc.addEventListener("input", syncAuto);
    s2.appendChild(descF);
    var priceF = priceField(); s2.appendChild(priceF);

    /* ۴) تصاویر؛ نمونه‌ی صدا فقط برای دسته‌های صدادار */
    var s3 = stepBox();
    var pair = el("div", "bw-pair");
    pair.appendChild(singleImage("logo", "لوگو"));
    pair.appendChild(singleImage("cover", "تصویر بالای صفحه"));
    s3.appendChild(pair);
    s3.appendChild(galleryField());
    var audioF = audioField(); s3.appendChild(audioF);

    /* ۵) تماس و آدرس */
    var s4 = stepBox(); s4.classList.add("is-dense");
    [[["واتساپ", "whatsapp", "همان شماره موبایل", "tel"], ["ایتا", "eitaa", "شماره یا آیدی"]],
     [["تلگرام", "telegram", "آیدی بدون @"], ["روبیکا", "rubika", "شماره یا آیدی"]],
     [["اینستاگرام", "instagram", "آیدی بدون @"], ["نام مدیر", "manager", "اختیاری"]]].forEach(function (p) {
      var row = el("div", "field-row");
      p.forEach(function (f) { row.appendChild(field(f[0], input(f[1], f[2], f[3]))); });
      s4.appendChild(row);
    });
    s4.appendChild(field("آدرس", input("address", "خیابان، کوچه، پلاک")));
    var hours = input("hours", "مثال: همه‌روزه ۸ تا ۲۲"), hoursF = field("ساعات کاری", hours), quick = el("div", "bw-quick");
    ["همه‌روزه ۸ تا ۲۲", "شبانه‌روزی"].forEach(function (t) {
      var b = el("button", "bw-sug", t); b.type = "button";
      b.addEventListener("click", function () { hours.value = t; hours.dispatchEvent(new Event("input", { bubbles: true })); });
      quick.appendChild(b);
    });
    hoursF.appendChild(quick); s4.appendChild(hoursF);

    /* ۶) اشتراک: مدت، تعداد شهر و سهم هر شهر از مبلغ */
    var s5 = stepBox();
    planBox = makePlanBox({
      months: editing && editing.order ? editing.order.months : 3, step: true, min: 1,
      names: function () { return pickedCities().map(function (c) { return c.name; }); },
      onPick: pickCities, rows: 8,
      onDrop: function (i) { var l = pickedCities(); l.splice(i, 1); setCities(l); bizAutoSave(); },
      /* کم کردن: اول جای خالی، بعد آخرین شهر */
      onLess: function (n) {
        var l = pickedCities(); if (n >= l.length) return;
        toast("«" + l[l.length - 1].name + "» حذف شد."); setCities(l.slice(0, n)); bizAutoSave();
      }
    });
    s5.id = "brPlanSec"; s5.appendChild(planBox.node);

    /* ۷) بررسی */
    var s6 = stepBox(), review = el("div", "bw-review"); s6.appendChild(review);
    W.review = review;

    /* آنچه به دسته و شهر بستگی دارد */
    var nm = nameF.querySelector(".field-label").firstChild, nmIn = nameF.querySelector("input");
    syncPlan = function () {
      var free = isFreeCat(), list = pickedCities();
      if (free && list.length > 1) { setCities(list.slice(0, 1)); toast("مسجد فقط در یک شهر ثبت می‌شود."); }
      planBox.set({ n: Math.max(1, pickedCities().length) });
    };
    syncCat = function () {
      var c = cat.value, person = AUDIO_CATS.indexOf(c) !== -1;
      [].forEach.call(tiles.children, function (b) { var on = b.dataset.c === c; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
      nm.textContent = c === "masjed" ? "نام مسجد" : person ? "نام و نام خانوادگی" : "نام کسب‌وکار";
      nmIn.placeholder = c === "masjed" ? "مثال: مسجد جامع" : person ? "مثال: حاج رضا احمدی" : "مثال: تشریفات آرامش";
      cityLabel(c === "masjed" ? "شهر" : "شهرهای فعالیت");
      audioF.hidden = !person; priceF.hidden = c === "masjed";
      servicesField.paint(); syncPlan(); paintFoot();
    };

    if (editing) fill(editing); else W.resumed = bizAutoRestore();
    if (!editing && !val("phone")) { var u = SogStore.getUser(); if (u && u.phone) form.elements.phone.value = W.prePhone = faNum(toEn(u.phone)); }
    paintCities(); syncCat(); syncAuto();
  }
  /* متنی ساده از چیزهایی که کاربر تا اینجا گفته؛ خودش می‌تواند تغییرش دهد */
  function readyText() {
    var c = catNow(), where = " در " + pickedCities().map(function (x) { return x.name; }).join("، ");
    if (servicesField.flush) servicesField.flush();
    return (c.slug === "masjed" ? val("name") + where + "، برای برگزاری مراسم ختم و یادبود." : val("name") + "، " + c.name + where + ".") +
      (services.length ? " خدمات: " + services.join("، ") + "." : "") + " برای هماهنگی تماس بگیرید.";
  }

  /* ---------- پاپ‌آپ ---------- */
  var syncCat = function () {};
  function open(o) {
    if (W) return;
    o = o || {};
    editing = o.edit ? SogBizStore.get(o.edit) : null;
    if (o.edit && !editing) { toast("این کسب‌وکار پیدا نشد."); return; }
    media = { logo: null, cover: null, gallery: [], audio: [] }; removed = []; services = []; bizAutoDone = false; bizLast = "";
    W = { o: o, step: 0, max: 0, back: false };
    var root = el("div", "bw-root br"); W.root = root;
    root.innerHTML = '<div class="bw-back"></div><section class="bw" role="dialog" aria-modal="true" aria-labelledby="bwTitle">' +
      '<header class="bw-head"><span class="bw-grab"></span><div class="bw-ttl"><h2 id="bwTitle" tabindex="-1"></h2><p></p></div>' +
      '<button type="button" class="bw-x" aria-label="بستن">' + SogIcon("close", 20, 2) + "</button></header>" +
      '<div class="bw-bar" aria-hidden="true">' + STEPS.map(function () { return "<i></i>"; }).join("") + "</div>" +
      '<form id="brForm" class="bw-form" novalidate autocomplete="off"></form>' +
      '<footer class="bw-foot"><button type="button" class="bw-prev">قبلی</button><button type="button" class="bw-next"></button></footer></section>';
    form = root.querySelector("form");
    document.body.appendChild(root);
    document.documentElement.classList.add("bw-lock");
    history.pushState(Object.assign({}, history.state, { bw: 1 }), "");
    window.addEventListener("popstate", onPop, true);
    document.addEventListener("keydown", onKey);
    root.querySelector(".bw-back").addEventListener("click", function () { close(); });
    root.querySelector(".bw-x").addEventListener("click", function () { close(); });
    root.querySelector(".bw-prev").addEventListener("click", prev);
    root.querySelector(".bw-next").addEventListener("click", next);
    form.addEventListener("submit", function (e) { e.preventDefault(); });
    form.addEventListener("input", function (e) { if (e.target.name) setErr(e.target.name, ""); paintFoot(); });
    bindGrab(root.querySelector(".bw-head"), root.querySelector(".bw"));
    if (window.visualViewport) { visualViewport.addEventListener("resize", fitKeyboard); visualViewport.addEventListener("scroll", fitKeyboard); fitKeyboard(); }
    void root.offsetWidth;   /* اول پایین صفحه چیده شود تا بالا آمدنش دیده شود */
    root.classList.add("is-in");
    var me = W;
    load().then(function () {
      if (W !== me) return;
      build(); SogUtil.clearable(form);
      [].forEach.call(form.querySelectorAll("input:not([type=hidden])"), function (i) { i.setAttribute("enterkeyhint", "next"); });
      if (editing) { W.max = LAST; show(LAST); W.snap = snap(); if (o.at === "plan" && !noPlan()) goEdit(PLAN); }
      else {
        W.max = Math.min(W.resumed || 0, LAST); if (W.max === PLAN && noPlan()) W.max = LAST;
        show(W.max);
        if (W.max > 0) resumeBar();
      }
    }).catch(function (e) { console.error(e); if (W === me) form.innerHTML = '<p class="bw-lead">فرم بارگذاری نشد؛ اینترنت را بررسی کنید و دوباره باز کنید.</p>'; });
  }
  var loaded = null;
  function load() {
    return loaded || (loaded = Promise.all([
      fetch("data/businesses.json").then(function (r) { return r.json(); }),
      fetch("data/cities.json").then(function (r) { return r.json(); })
    ]).then(function (res) {
      CATS = res[0].categories || []; CITIES = res[1].cities || [];
      SUGS = { masjed: ["مجلس ختم", "مراسم هفتم و چهلم", "سیستم صوتی"], talar: ["سالن پذیرایی", "ناهار مراسم", "شام مراسم"] };
      (res[0].businesses || []).forEach(function (b) {
        var l = SUGS[b.category_slug] = SUGS[b.category_slug] || [];
        (b.services || []).forEach(function (s) { if (l.indexOf(s) === -1 && l.length < 6) l.push(s); });
      });
    }).catch(function (e) { loaded = null; throw e; }));
  }
  function resumeBar() {
    var b = el("p", "bw-resume", "<span>ادامه‌ی ثبت قبلی شما</span>"), x = el("button", null, "شروع از نو"); x.type = "button";
    x.addEventListener("click", function () {
      if (!confirm("اطلاعات ثبت نیمه‌کاره پاک شود و از اول شروع کنید؟")) return;
      [media.logo, media.cover].concat(media.gallery, media.audio).forEach(drop);
      try { localStorage.removeItem(BIZ_AUTO); } catch (e) {}
      var o = W.o; bizAutoDone = true;
      teardown(true, function () { open(o); });
    });
    b.appendChild(x); W.root.querySelector(".bw-bar").after(b); W.resume = b;
  }

  function show(i) {
    var fwd = i >= W.step; W.step = i; W.max = Math.max(W.max, i);
    if (W.resume && W.seen) { W.resume.remove(); W.resume = null; }
    W.seen = true;
    var s = STEPS[i];
    [].forEach.call(form.children, function (n, k) { n.hidden = k !== i; n.classList.remove("is-fwd", "is-bwd"); if (k === i) n.classList.add(fwd ? "is-fwd" : "is-bwd"); });
    W.root.querySelector("#bwTitle").textContent = i === LAST && editing ? "ویرایش کسب‌وکار" : s.t;
    W.root.querySelector(".bw-ttl p").textContent = W.back || (editing && i === LAST) ? (i === LAST ? "هر بخش را بزنید تا تغییرش دهید" : "ویرایش") : "مرحله " + faNum(i === LAST && noPlan() ? i : i + 1) + " از " + faNum(STEPS.length - (noPlan() ? 1 : 0)) + (s.opt ? " · اختیاری" : "");
    var bar = W.root.querySelector(".bw-bar"); bar.hidden = !!editing;
    [].forEach.call(bar.children, function (n, k) { n.className = k < i ? "is-done" : k === i ? "is-on" : ""; n.hidden = k === PLAN && noPlan(); });
    if (i === LAST) paintReview();
    form.scrollTop = 0;
    paintFoot(); bizAutoSave();
    W.root.querySelector("#bwTitle").focus({ preventScroll: true });
  }
  function paintFoot() {
    if (!W || W.saving || !form.children.length) return;
    var i = W.step, s = STEPS[i], n = W.root.querySelector(".bw-next"), p = W.root.querySelector(".bw-prev");
    p.hidden = i === 0 || W.back || (!!editing && i === LAST);
    n.parentNode.hidden = i === 0 && !val("category");
    n.textContent = i === LAST ? (editing ? "ذخیره‌ی تغییرات" : isFreeCat() ? "ثبت رایگان مسجد" : "ثبت کسب‌وکار")
      : W.back ? "تأیید" : s.opt && !s.filled() ? "فعلاً رد می‌شوم" : "بعدی";
    n.classList.toggle("is-skip", i !== LAST && !W.back && !!s.opt && !s.filled());
  }
  function next() {
    if (!W || W.saving) return;
    if (W.step === LAST) { save(); return; }
    if (W.step === 2) servicesField.flush();
    if (!validate(STEPS[W.step].fields)) return;
    if (W.step === PLAN && planBox.get().n > pickedCities().length) {
      planBox.need(); toast("نام شهر تازه را انتخاب کنید، یا با − کمش کنید."); return;
    }
    if (W.back) { W.back = false; show(LAST); } else show(W.step + 1 === PLAN && noPlan() ? LAST : W.step + 1);
  }
  function prev() { if (W.back) { next(); return; } if (W.step > 0) show(W.step - 1 === PLAN && noPlan() ? PLAN - 1 : W.step - 1); }
  function goEdit(i) { W.back = true; show(i); }

  function paintReview() {
    var c = catNow(), box = W.review; box.innerHTML = "";
    var pics = (media.logo ? 1 : 0) + (media.cover ? 1 : 0) + media.gallery.length;
    var links = [["whatsapp", "واتساپ"], ["eitaa", "ایتا"], ["telegram", "تلگرام"], ["rubika", "روبیکا"], ["instagram", "اینستاگرام"], ["address", "آدرس"], ["hours", "ساعت کاری"], ["manager", "نام مدیر"]]
      .filter(function (x) { return val(x[0]); }).map(function (x) { return x[1]; });
    [["نوع", c.name, 0], ["نام", val("name"), 1], ["شهر", pickedCities().map(function (x) { return x.name; }).join("، "), 1], ["موبایل", val("phone"), 1],
     ["معرفی", val("description"), 2],
     ["تصاویر", [pics ? faNum(pics) + " تصویر" : "", media.audio.length && AUDIO_CATS.indexOf(c.slug) !== -1 ? faNum(media.audio.length) + " نوا" : ""].filter(Boolean).join("، "), 3],
     ["ارتباط", links.join("، "), 4]].forEach(function (r) {
      var b = el("button", "bw-row" + (r[1] ? "" : " is-none"), "<span>" + r[0] + "</span><b>" + esc(r[1] || "افزودن") + "</b>" + SogIcon("chevLeft", 16)); b.type = "button";
      b.addEventListener("click", function () { goEdit(r[2]); });
      box.appendChild(b);
    });
    if (!noPlan()) {
      var o = planBox.get(), pr = el("button", "bw-row is-price", "<span>اشتراک</span><b>" + SogBizStore.term(o.months).label + " · " + faNum(o.n) + " شهر</b><em>" + SogBizStore.toman(o.price) + "</em>" + SogIcon("chevLeft", 16)); pr.type = "button";
      pr.addEventListener("click", function () { goEdit(PLAN); });
      box.appendChild(pr);
    } else if (editing) {
      var pl = SogBizStore.plan(editing);
      if (!pl.unpaid && !pl.free && pl.until) box.appendChild(el("p", "bw-row is-text", "<span>اشتراک</span><b>" + (pl.active ? "تا " + SogBizStore.faDate(pl.until) : "تمام شده") + "</b>"));
    }
  }

  /* ---------- بستن، برگشت گوشی، کیبورد ---------- */
  function snap() {
    var o = { s: services, m: mediaRefs(), n: planBox.get().months, b: [media.logo, media.cover].concat(media.gallery, media.audio).map(function (x) { return x ? x.ref || (x.blob && x.blob.size) : 0; }), a: media.audio.map(function (x) { return x.title; }) };
    BIZ_FIELDS.forEach(function (k) { o[k] = val(k); });
    return JSON.stringify(o);
  }
  function mayClose() {
    if (W.saving) return false;
    if (W.done || !W.snap || snap() === W.snap) return true;
    return confirm("تغییرات ذخیره نشده است. بسته شود؟");
  }
  function close() { if (W && mayClose()) teardown(true); }
  /* پس از بسته شدن: keepHistory نبود یعنی خود مرورگر برگشته */
  function teardown(viaBtn, after) {
    var w = W; if (!w) return;
    if (!editing && !w.done) {
      bizAutoSave();
      var has = false; try { has = !!localStorage.getItem(BIZ_AUTO); } catch (e) {}
      if (has && !after) toast("نیمه‌کاره ذخیره شد؛ هر وقت خواستید ادامه دهید.");
    }
    window.removeEventListener("popstate", onPop, true);
    document.removeEventListener("keydown", onKey);
    if (window.visualViewport) { visualViewport.removeEventListener("resize", fitKeyboard); visualViewport.removeEventListener("scroll", fitKeyboard); }
    clearInterval(w.timer);
    W = null;
    document.documentElement.classList.remove("bw-lock");
    w.root.classList.remove("is-in"); w.root.classList.add("is-out");
    setTimeout(function () { w.root.remove(); }, 420);
    function fin() {
      if (after) { after(); return; }
      if (w.done && w.o.onSaved) w.o.onSaved(); else if (w.o.onClose) w.o.onClose();
    }
    if (viaBtn && (history.state || {}).bw) {
      window.addEventListener("popstate", function once(e) { window.removeEventListener("popstate", once, true); e.stopImmediatePropagation(); fin(); }, true);
      history.back();
    } else fin();
  }
  function onPop(e) {
    e.stopImmediatePropagation();
    function stay() { history.pushState(Object.assign({}, history.state, { bw: 1 }), ""); }
    var top = document.querySelector(".city-onboard .cob-close, .crop-actions .btn-ghost");
    if (top) { top.click(); stay(); return; }
    if (!W.done && !W.saving && form.children.length && (W.back || (W.step > 0 && !editing))) {
      stay();
      prev();
      return;
    }
    if (!mayClose()) { stay(); return; }
    teardown(false);
  }
  function onKey(e) {
    if (document.querySelector(".city-onboard, .crop-modal")) return;
    if (e.key === "Escape") { close(); return; }
    var t = e.target;
    if (e.key !== "Enter" || e.defaultPrevented || t.tagName !== "INPUT" || t.type === "file" || !form.contains(t)) return;
    e.preventDefault();
    var l = [].filter.call(form.children[W.step].querySelectorAll("input:not([type=hidden]):not([type=file]), textarea"), function (i) { return i.offsetParent; });
    var n = l[l.indexOf(t) + 1];
    if (n && !n.value) n.focus(); else { t.blur(); next(); }
  }
  /* کیبورد که باز می‌شود، پاپ‌آپ بالای آن می‌ماند تا دکمه‌ها دیده شوند */
  function fitKeyboard() {
    if (!W) return;
    var v = visualViewport, gap = Math.max(0, window.innerHeight - v.height - v.offsetTop), kb = gap > 80;
    W.root.style.setProperty("--kb", (kb ? gap : 0) + "px");
    W.root.style.setProperty("--vh", (kb ? v.height : window.innerHeight) + "px");
    W.root.classList.toggle("is-kb", kb || window.innerHeight < 480);
    if (kb && form.contains(document.activeElement)) document.activeElement.scrollIntoView({ block: "nearest" });
  }
  function bindGrab(head, sheet) {
    var y0 = null, dy = 0;
    head.addEventListener("touchstart", function (e) { if (!e.target.closest("button")) { y0 = e.touches[0].clientY; dy = 0; sheet.style.transition = "none"; } }, { passive: true });
    head.addEventListener("touchmove", function (e) { if (y0 != null) { dy = Math.max(0, e.touches[0].clientY - y0); sheet.style.transform = "translateY(" + dy + "px)"; } }, { passive: true });
    ["touchend", "touchcancel"].forEach(function (n) { head.addEventListener(n, function () { if (y0 == null) return; y0 = null; sheet.style.transition = ""; sheet.style.transform = ""; if (dy > 110) close(); }); });
  }

  /* ---------- شهرهای فعالیت (اولی شهر اصلی است) ---------- */
  var planBox = null, syncPlan = function () {}, cityBtn = null;
  function cityLabel(t) { cityBtn.closest(".field").querySelector(".field-label").firstChild.textContent = t; }
  function isFreeCat() { return SogBizStore.isFree({ category_slug: val("category") }); }
  function slugOf(name) {
    var c = CITIES.filter(function (x) { return x.name === name; })[0];
    return c ? c.slug : "c-" + encodeURIComponent(name.replace(/\u200c/g, " ").replace(/\s+/g, " ").trim()).replace(/%/g, "");
  }
  function pickedCities() {
    var v = form.elements.city ? form.elements.city.value : "";
    if (!v) return [];
    try { return JSON.parse(v) || []; } catch (e) {}
    return CITIES.filter(function (c) { return c.slug === v; }).map(function (c) { return { name: c.name, slug: c.slug }; });   /* پیش‌نویس‌های قدیمی */
  }
  function setCities(list) {
    form.elements.city.value = list.length ? JSON.stringify(list.map(function (c) { return { name: c.name, slug: c.slug }; })) : "";
    paintCities();
  }
  function paintCities() {
    var t = pickedCities().map(function (c) { return c.name; }).join("، ");
    cityBtn.classList.toggle("is-empty", !t);
    cityBtn.firstChild.textContent = t || "انتخاب شهر…";
  }
  /* تا پایان اشتراک فعلی، تعداد شهر همان است که مبلغش پرداخت شده */
  function cityLimit() {
    if (isFreeCat()) return 1;
    if (!editing || SogBizStore.isFree(editing) || SogBizStore.plan(editing).unpaid) return 0;
    return Math.max((editing.plan && editing.plan.n) || 1, SogBizStore.cities(editing).length);
  }
  function cityInput() {
    var w = el("div"), h = el("input");
    h.type = "hidden"; h.name = "city";
    cityBtn = el("button", "br-city is-empty", "<span>انتخاب شهر…</span>" + SogIcon("chevLeft", 16)); cityBtn.type = "button";
    cityBtn.addEventListener("click", pickCities);
    w.appendChild(h); w.appendChild(cityBtn);
    return w;
  }
  function pickCities() {
    var max = cityLimit();
    SogCity.open({
      form: true, multi: true, slugFor: slugOf, initial: pickedCities(), max: max,
      title: max === 1 ? "انتخاب شهر" : "شهرهای فعالیت",
      sub: max === 1 ? "یک شهر را انتخاب کنید." : max ? "تا " + faNum(max) + " شهر در اشتراک شماست." : "مبلغ اشتراک به تعداد شهر بستگی دارد.",
      full: function () { toast("اشتراک شما برای " + faNum(max) + " شهر است؛ برای شهر بیشتر، تمدید کنید."); },
      onChange: function (list) { setCities(list); setErr("city", ""); syncPlan(); bizAutoSave(); }
    });
  }

  /* ---------- کادر مدت و مبلغ اشتراک (مرحله‌ی اشتراک و پنجره‌ی تمدید) ----------
     سهم هر شهر جدا نوشته می‌شود تا اختلاف قیمت روشن باشد.
     o: { months, n, step: کم و زیاد کردن شهر، min, names: نام شهرها، onPick: لمس شهر، onLess(n), onDrop(i): ضربدر کنار نام،
     onMin, spare: متن شهر بی‌نام، rows: بیشترین ردیف } */
  function makePlanBox(o) {
    var P = SogBizStore, st = { months: o.months || 3, n: o.n || 1 }, node = el("div", "br-terms"), was = st.n;
    function bare(n) { return P.toman(n).replace(" تومان", ""); }
    node.innerHTML = '<div class="br-term-row" role="radiogroup" aria-label="مدت اشتراک">' + P.TERMS.map(function (t) {
        return '<button type="button" role="radio" class="br-term" data-m="' + t.months + '"><b>' + t.label + "</b><span></span><small></small></button>";
      }).join("") + "</div>" +
      (o.step ? '<div class="br-step"><span>تعداد شهر<small></small></span><button type="button" data-d="1" aria-label="یک شهر بیشتر">+</button><output aria-live="polite"></output><button type="button" data-d="-1" aria-label="یک شهر کمتر">−</button></div>' : "") +
      '<div class="br-lines"></div><p class="br-sum"><span></span><b></b></p>';
    function paint() {
      [].forEach.call(node.querySelectorAll(".br-term"), function (b) {
        var m = +b.dataset.m, on = m === st.months, sum = P.price(m, st.n);
        b.classList.toggle("is-on", on); b.setAttribute("aria-checked", on ? "true" : "false");
        b.querySelector("span").textContent = bare(sum);
        b.querySelector("small").textContent = "ماهی " + faNum(Math.round(sum / m / 1000)) + " هزار";
      });
      function part(k) { return P.price(st.months, k) - (k > 1 ? P.price(st.months, k - 1) : 0); }
      if (o.step) {
        node.querySelector("output").textContent = faNum(st.n);
        node.querySelector('[data-d="-1"]').disabled = st.n <= 1;
        node.querySelector(".br-step small").textContent = "یک شهر بیشتر: +" + bare(part(st.n + 1));
      }
      var names = o.names ? o.names() : [], box = node.querySelector(".br-lines"), R = o.rows || 5, top = st.n > R ? R - 1 : st.n;
      box.innerHTML = "";
      function line(txt, sum, k, spare) {
        var l = el("div", "br-line" + (spare ? " is-spare" : "") + (k > was ? " is-new" : "")), t = el(o.onPick ? "button" : "span", "br-line-nm", esc(txt));
        if (o.onPick) { t.type = "button"; t.addEventListener("click", o.onPick); }
        l.appendChild(t);
        /* ضربدر حذف؛ آخرین شهر حذف نمی‌شود. در تمدید فقط شهر تازه را می‌شود برداشت */
        if (k <= top && st.n > 1 && (o.onDrop || (spare && !o.onPick && k > (o.min || 1)))) {
          var x = el("button", "br-line-x", SogIcon("close", 13, 2.6)); x.type = "button"; x.setAttribute("aria-label", "حذف " + txt);
          x.addEventListener("click", function () { st.n--; if (!spare && o.onDrop) o.onDrop(k - 1); paint(); });
          l.appendChild(x);
        }
        l.appendChild(el("b", null, (k > 1 ? "+" : "") + bare(sum)));
        box.appendChild(l);
      }
      for (var k = 1; k <= top; k++) line(names[k - 1] || (o.onPick ? "انتخاب شهر " + faNum(k) : o.spare || "شهر " + faNum(k)), part(k), k, !names[k - 1]);
      if (st.n > top) line(faNum(st.n - top) + " شهر دیگر" + (o.onPick && names.length < st.n ? " (" + faNum(st.n - names.length) + " انتخاب‌نشده)" : ""), P.price(st.months, st.n) - P.price(st.months, top), st.n, !!o.onPick && names.length < st.n);
      was = st.n;
      node.querySelector(".br-sum span").textContent = "جمع " + P.term(st.months).label + " · " + faNum(st.n) + " شهر";
      node.querySelector(".br-sum b").textContent = P.toman(P.price(st.months, st.n));
      if (o.onChange) o.onChange(st);
    }
    node.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.m) st.months = +b.dataset.m;
      else if (b.dataset.d) {
        var n = Math.min(500, st.n + +b.dataset.d);
        if (n < (o.min || 1)) { if (o.onMin) o.onMin(); return; }
        st.n = n;
        if (b.dataset.d < 0 && o.onLess) o.onLess(n);
      } else return;
      paint();
    });
    paint();
    return { node: node, get: function () { return { months: st.months, n: st.n, price: P.price(st.months, st.n) }; },
      set: function (v) { Object.assign(st, v); paint(); },
      need: function () { [].forEach.call(node.querySelectorAll(".is-spare"), function (l) { l.classList.remove("is-need"); void l.offsetWidth; l.classList.add("is-need"); }); } };
  }
  /* پیام آماده برای پشتیبانی؛ کاربر خودش می‌فرستد */
  function askPay(b, o) {
    var t = "سلام، برای پرداخت اشتراک کسب‌وکار «" + b.name + "» پیام می‌دهم: " + SogBizStore.term(o.months).label + "، " + faNum(o.n) + " شهر، مبلغ " + SogBizStore.toman(o.price) + ".";
    try { sessionStorage.setItem("sog:supportDraft", t); } catch (e) {}
    if (W) teardown(true, function () { location.href = "support.html"; }); else location.href = "support.html";
  }

  /* شروع قیمت: با تایپ عدد، چند مبلغ پیشنهادی (هزار، میلیون…) زیر کادر می‌آید */
  function priceWords(n) {
    var units = [[1e9, "میلیارد"], [1e6, "میلیون"], [1e3, "هزار"]];
    for (var k = 0; k < units.length; k++) {
      if (n >= units[k][0]) {
        var q = n / units[k][0];
        var t = Math.round(q * 10) / 10;
        return faNum(String(t).replace(".", "٫")) + " " + units[k][1] + " تومان";
      }
    }
    return faNum(n) + " تومان";
  }
  function priceGroup(n) { return faNum(String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "٬")); }
  function priceField() {
    var i = input("price_from", "مثال: ۲۰۰ یا ۲ (عدد بنویسید)");
    i.inputMode = "numeric";
    i.autocomplete = "off";
    var box = el("div", "br-price-sugs");
    box.hidden = true;
    function paint() {
      var digits = toEn(i.value).replace(/[^0-9]/g, "");
      box.innerHTML = "";
      /* اگر قبلاً یکی انتخاب شده («از … تومان»)، پیشنهادی لازم نیست */
      if (!digits || /تومان/.test(i.value) || digits.length > 10) { box.hidden = true; return; }
      var base = +digits, seen = {}, out = [];
      [1, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9].forEach(function (m) {
        var n = base * m;
        if (n < 10000 || n > 1e11 || seen[n]) return;
        seen[n] = 1; out.push(n);
      });
      out.slice(0, 5).forEach(function (n) {
        var b = el("button", "br-price-sug",
          '<b>' + priceWords(n) + '</b><span>' + priceGroup(n) + ' تومان</span>');
        b.type = "button";
        /* mousedown: قبل از blur ورودی، تا کیبورد بسته نشود و کلیک گم نشود */
        b.addEventListener("mousedown", function (e) { e.preventDefault(); });
        b.addEventListener("click", function () {
          i.value = "از " + priceGroup(n) + " تومان";
          box.hidden = true;
          i.dispatchEvent(new Event("change", { bubbles: true }));
        });
        box.appendChild(b);
      });
      box.hidden = !out.length;
      if (out.length) box.scrollIntoView({ block: "nearest" });
    }
    i.addEventListener("input", paint);
    i.addEventListener("focus", paint);
    var wrap = el("div", "br-price");
    wrap.appendChild(i); wrap.appendChild(box);
    return field("شروع قیمت", wrap);
  }

  /* خدمات: تایپ و Enter یا دکمه‌ی افزودن */
  var services = [];
  function servicesField() {
    var wrap = el("div", "field");
    wrap.appendChild(el("label", "field-label", "خدمات"));
    var line = el("div", "br-svc-line");
    var i = input("svc", "یک خدمت بنویسید یا از پایین انتخاب کنید");
    var add = el("button", "br-svc-add", "افزودن"); add.type = "button";
    line.appendChild(i); line.appendChild(add);
    var chips = el("div", "br-chips");
    var sugs = el("div", "bw-sugs");
    wrap.appendChild(line); wrap.appendChild(chips); wrap.appendChild(sugs);
    function add1(v) { if (v && services.indexOf(v) === -1 && services.length < 12) services.push(v); }
    /* انتخاب‌شده‌ها با ضربدر؛ پیشنهادهای همان دسته با یک لمس اضافه می‌شوند */
    function paint() {
      chips.innerHTML = ""; sugs.innerHTML = "";
      services.forEach(function (sv, k) {
        var c = el("span", "br-chip", esc(sv) + ' <button type="button" aria-label="حذف">×</button>');
        c.querySelector("button").addEventListener("click", function () { services.splice(k, 1); paint(); bizAutoSave(); });
        chips.appendChild(c);
      });
      (SUGS[val("category")] || []).filter(function (s) { return services.indexOf(s) === -1; }).forEach(function (s) {
        var b = el("button", "bw-sug", "+ " + esc(s)); b.type = "button";
        b.addEventListener("click", function () { add1(s); paint(); bizAutoSave(); });
        sugs.appendChild(b);
      });
      chips.hidden = !services.length; sugs.hidden = !sugs.children.length;
    }
    function push() {
      add1(i.value.trim());
      i.value = ""; paint(); i.focus();
    }
    add.addEventListener("click", push);
    i.addEventListener("keydown", function (e) { if (e.key === "Enter" && i.value.trim()) { e.preventDefault(); push(); } });
    wrap.paint = paint;
    servicesField.paint = paint;
    /* اگر چیزی نوشته شده ولی «افزودن» زده نشده، هنگام ثبت از دست نرود */
    servicesField.flush = function () {
      add1(i.value.trim());
      i.value = ""; paint();
    };
    return wrap;
  }

  function singleImage(key, label) {
    var f = el("div", "field");
    f.appendChild(el("label", "field-label", esc(label)));
    var box = el("label", "upload-box br-up br-up-" + key);
    var file = el("input"); file.type = "file"; file.accept = "image/*"; file.hidden = true;
    box.appendChild(file);
    var inner = el("span", "up-inner", SogIcon("camera", 22) + "<span>انتخاب تصویر</span>");
    box.appendChild(inner);
    var rm = el("button", "br-rm", "×"); rm.type = "button"; rm.setAttribute("aria-label", "حذف"); rm.hidden = true;
    f.appendChild(box); f.appendChild(rm);
    function paint() {
      var it = media[key];
      var old = box.querySelector("img"); if (old) old.remove();
      box.classList.toggle("has-img", !!it); inner.hidden = !!it; rm.hidden = !it; paintFoot();
      if (it) previewURL(it).then(function (u) { var im = el("img"); im.src = u; im.alt = ""; box.appendChild(im); });
    }
    file.addEventListener("change", function () {
      var fl = file.files && file.files[0]; if (!fl) return;
      /* لوگو مربعی، کاور افقی ۱۶:۹ — قبل از ذخیره برش داده می‌شود */
      var crop = key === "logo" ? cropImage(fl, 1, 400, "برش لوگو (مربعی)") : cropImage(fl, 16 / 9, 1200, "برش تصویر کاور");
      crop.then(function (b) {
        if (!b) return;   /* «بی‌خیال» */
        drop(media[key]);
        media[key] = keep({ blob: b }); paint();
      });
      file.value = "";
    });
    rm.addEventListener("click", function () { drop(media[key]); media[key] = null; paint(); });
    singleImage[key] = paint;
    return f;
  }

  function galleryField() {
    var f = el("div", "field");
    f.appendChild(el("label", "field-label", "نمونه‌کارها (تا " + faNum(MAX_GALLERY) + " تصویر)"));
    var grid = el("div", "br-grid");
    var add = el("label", "br-add", SogIcon("plus", 22) + "<span>افزودن</span>");
    var file = el("input"); file.type = "file"; file.accept = "image/*"; file.multiple = true; file.hidden = true;
    add.appendChild(file);
    f.appendChild(grid);
    function paint() {
      grid.innerHTML = "";
      media.gallery.forEach(function (it, k) {
        var t = el("div", "br-thumb");
        previewURL(it).then(function (u) { t.style.backgroundImage = 'url("' + u + '")'; });
        var rm = el("button", "br-rm", "×"); rm.type = "button"; rm.setAttribute("aria-label", "حذف");
        rm.addEventListener("click", function () { drop(it); media.gallery.splice(k, 1); paint(); });
        t.appendChild(rm); grid.appendChild(t);
      });
      if (media.gallery.length < MAX_GALLERY) grid.appendChild(add);
      paintFoot();
    }
    file.addEventListener("change", function () {
      var files = Array.prototype.slice.call(file.files || [], 0, MAX_GALLERY - media.gallery.length);
      Promise.all(files.map(function (fl) { return shrink(fl, 1200); })).then(function (bs) {
        bs.forEach(function (b) { media.gallery.push(keep({ blob: b })); }); paint();
      });
      file.value = "";
    });
    galleryField.paint = paint;
    paint();
    return f;
  }

  function audioField() {
    var f = el("div", "field");
    f.appendChild(el("label", "field-label", "نمونه نوا (تا " + faNum(MAX_AUDIO) + " فایل)"));
    var list = el("div", "br-audios");
    var add = el("label", "br-add br-add-audio", SogIcon("reciter", 22) + "<span>افزودن فایل صوتی</span>");
    var file = el("input"); file.type = "file"; file.accept = "audio/*"; file.hidden = true;
    add.appendChild(file);
    f.appendChild(list); f.appendChild(add);
    function paint() {
      list.innerHTML = "";
      media.audio.forEach(function (it, k) {
        var row = el("div", "br-audio");
        var t = input("", "عنوان (مثال: سوره‌ی الرحمن)"); t.value = it.title || "";
        t.addEventListener("input", function () { it.title = t.value; });
        var au = SogPlayer("", it.title);
        previewURL(it).then(function (u) { au.setSrc(u); });
        var rm = el("button", "br-rm", "×"); rm.type = "button"; rm.setAttribute("aria-label", "حذف");
        rm.addEventListener("click", function () { drop(it); media.audio.splice(k, 1); paint(); });
        row.appendChild(t); row.appendChild(au); row.appendChild(rm);
        list.appendChild(row);
      });
      add.hidden = media.audio.length >= MAX_AUDIO; paintFoot();
    }
    file.addEventListener("change", function () {
      var fl = file.files && file.files[0]; file.value = "";
      if (!fl) return;
      if (fl.size > MAX_AUDIO_MB * 1024 * 1024) { toast("حجم فایل صوتی بیش از " + faNum(MAX_AUDIO_MB) + " مگابایت است."); return; }
      media.audio.push(keep({ blob: fl, title: fl.name.replace(/\.[^.]+$/, "") })); paint();
    });
    audioField.paint = paint;
    return f;
  }

  /* ---------- ذخیره‌ی خودکار ثبتِ نیمه‌کاره (فقط ثبت جدید، نه ویرایش) ---------- */
  var BIZ_AUTO = "sog:bizAutosave", BIZ_FIELDS = ["name", "category", "city", "manager", "phone", "whatsapp", "eitaa", "telegram", "rubika", "instagram", "address", "hours", "description", "price_from"];
  var bizAutoDone = false, bizLast = "";
  /* فایل تازه همان لحظه در حافظه‌ی مرورگر می‌نشیند تا با بستن صفحه از دست نرود (هنگام ویرایش، فقط با «ذخیره») */
  function keep(it) {
    var ed = editing, w = W;
    if (!ed) SogBizStore.putMedia(it.blob).then(function (ref) {
      it.ref = ref;
      if (it.gone) { SogBizStore.delMedia(ref); return; }
      if (W === w) { delete it.blob; bizAutoSave(); }
    }).catch(function () {});
    return it;
  }
  function drop(it) {
    if (!it) return;
    it.gone = true;
    if (!it.ref) return;
    if (editing) removed.push(it.ref); else SogBizStore.delMedia(it.ref);
  }
  function mediaRefs() {
    function r(it) { return it && it.ref ? { ref: it.ref, title: it.title } : null; }
    return { logo: r(media.logo), cover: r(media.cover), gallery: media.gallery.map(r).filter(Boolean), audio: media.audio.map(r).filter(Boolean) };
  }
  function bizAutoSave() {
    if (!W || editing || bizAutoDone || !form.elements.name) return;
    var o = { services: services.slice(), media: mediaRefs(), months: planBox ? planBox.get().months : 3, step: W.max };
    var any = services.length > 0 || !!(o.media.logo || o.media.cover || o.media.gallery.length || o.media.audio.length);
    BIZ_FIELDS.forEach(function (k) { var e = form.elements[k]; if (e) { o[k] = e.value; if (String(e.value).trim() && !(k === "phone" && e.value === W.prePhone)) any = true; } });
    var json = JSON.stringify(o);
    if (json === bizLast) return;
    bizLast = json;
    try { if (any) localStorage.setItem(BIZ_AUTO, json); else localStorage.removeItem(BIZ_AUTO); } catch (e) {}
  }
  function bizAutoRestore() {
    var o = null; try { o = JSON.parse(localStorage.getItem(BIZ_AUTO)); } catch (e) {}
    if (o) {
      if (o.category === "khanande") o.category = "maddah";
      if (o.media) {
        media.logo = o.media.logo; media.cover = o.media.cover;
        media.gallery = o.media.gallery || []; media.audio = o.media.audio || [];
        singleImage.logo(); singleImage.cover(); galleryField.paint(); audioField.paint();
      }
      BIZ_FIELDS.forEach(function (k) { var e = form.elements[k]; if (e && o[k] != null) e.value = o[k]; });
      if (o.months && planBox) planBox.set({ months: o.months });
      if (o.services && o.services.length) { services = o.services.slice(); servicesField.paint(); }
      bizLast = JSON.stringify(o);
    }
    form.addEventListener("input", bizAutoSave);
    form.addEventListener("change", bizAutoSave);
    W.timer = setInterval(bizAutoSave, 1500);
    /* پیش‌نویس‌های قدیمی مرحله ندارند: اولین مرحله‌ی ناقص */
    if (!o) return 0;
    if (o.step != null) return o.category ? o.step : 0;
    for (var i = 0; i < 3; i++) if (!validate(STEPS[i].fields, true)) return i;
    return LAST;
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden) bizAutoSave(); });
  window.addEventListener("pagehide", bizAutoSave);

  /* ---------- پر کردن فرم هنگام ویرایش ---------- */
  function fill(b) {
    ["name", "manager", "phone", "whatsapp", "eitaa", "telegram", "rubika", "instagram", "address", "hours", "description", "price_from"].forEach(function (k) {
      if (form.elements[k]) form.elements[k].value = b[k] || "";
    });
    form.elements.category.value = (b.category_slug === "khanande" ? "maddah" : b.category_slug) || "";   /* «خواننده» با «مداح» یکی شد */
    setCities(SogBizStore.cities(b));
    services = (b.services || []).slice(); servicesField.paint();
    media.logo = b.logo && b.logo !== "assets/img/logo.png" ? { ref: b.logo } : null;
    media.cover = b.cover ? { ref: b.cover } : null;
    media.gallery = (b.gallery || []).map(function (r) { return { ref: r }; });
    media.audio = (b.audio || []).map(function (a) { return { ref: a.src, title: a.title }; });
    singleImage.logo(); singleImage.cover(); galleryField.paint(); audioField.paint();
  }

  /* ---------- اعتبارسنجی و ذخیره ---------- */
  function setErr(name, msg) {
    var inp = form.elements[name]; if (!inp) return;
    var f = inp.closest(".field"), e = f && f.querySelector(".br-err");
    if (e) e.textContent = msg || "";
    if (f) f.classList.toggle("has-err", !!msg);
  }

  /* only: نام فیلدهایی که بررسی شوند؛ quiet: بدون نمایش خطا */
  function validate(only, quiet) {
    var first = null;
    function need(name, cond, msg) {
      if (only && only.indexOf(name) === -1) return;
      if (!quiet) setErr(name, cond ? "" : msg);
      if (!cond && !first) first = name;
    }
    need("category", !!val("category"), "یکی را انتخاب کنید.");
    need("name", val("name").length >= 2, "نام را بنویسید.");
    need("city", pickedCities().length > 0, "شهر را انتخاب کنید.");
    need("phone", /^09\d{9}$/.test(toEn(val("phone")).replace(/\D/g, "")), "شماره موبایل ۱۱ رقمی و با ۰۹ شروع شود.");
    need("description", val("description").length >= 20, "حداقل ۲۰ حرف بنویسید، یا «متن آماده» را بزنید.");
    var wa = toEn(val("whatsapp")).replace(/\D/g, "");
    need("whatsapp", !wa || /^09\d{9}$/.test(wa), "شماره واتساپ درست نیست.");
    validate.first = first;
    if (first && !quiet) form.elements[first].closest(".field").scrollIntoView({ behavior: "smooth", block: "nearest" });
    return !first;
  }

  /* ارسال به Supabase برای بررسی؛ فایل‌های IndexedDB بارگذاری و با آدرس عمومی جایگزین می‌شوند */
  function sendForReview(biz) {
    if (!(window.SogDB && SogDB.enabled)) return Promise.resolve();
    function pub(ref) {
      if (typeof ref !== "string" || ref.indexOf("idb:") !== 0) return Promise.resolve(ref);
      return SogBizStore.mediaURL(ref).then(function (u) {
        if (!u) return "";
        return fetch(u).then(function (r) { return r.blob(); }).then(function (bl) { return SogDB.upload(bl, "businesses"); });
      });
    }
    var copy = JSON.parse(JSON.stringify(biz));
    return Promise.all([
      pub(copy.logo), pub(copy.cover),
      Promise.all((copy.gallery || []).map(pub)),
      Promise.all((copy.audio || []).map(function (a) { return pub(a.src).then(function (u) { return { title: a.title, src: u }; }); }))
    ]).then(function (r) {
      copy.logo = r[0] || "assets/img/logo.png"; copy.cover = r[1] || "";
      copy.gallery = r[2].filter(Boolean); copy.audio = r[3].filter(function (a) { return a.src; });
      copy.mine = false; copy.pending = false;
      return SogDB.insert("submissions", { kind: "business", payload: { biz: copy } });
    });
  }

  /* فایل تازه را ذخیره و ارجاعش را برمی‌گرداند */
  function store(it) { return it.blob ? SogBizStore.putMedia(it.blob) : Promise.resolve(it.ref); }

  function save() {
    if (!validate(null, true)) {
      var bad = validate.first;
      STEPS.forEach(function (s, i) { if (s.fields.indexOf(bad) !== -1) goEdit(i); });
      validate(STEPS[W.step].fields); return;
    }
    var w = W, btn = W.root.querySelector(".bw-next"), v = val;
    W.saving = true; btn.disabled = true; btn.textContent = "در حال ذخیره…";
    function again() { w.saving = false; btn.disabled = false; paintFoot(); }
    var cat = CATS.filter(function (c) { return c.slug === v("category"); })[0] || {};
    var towns = pickedCities(), city = towns[0], free = SogBizStore.isFree({ category_slug: cat.slug });
    /* تازه یا پرداخت‌نشده: سفارش اشتراک همراهش می‌رود؛ اشتراک فعال دست نمی‌خورد */
    var fresh = !editing || SogBizStore.isFree(editing) || SogBizStore.plan(editing).unpaid;
    var order = free ? null : fresh ? Object.assign(planBox.get(), { n: towns.length, price: SogBizStore.price(planBox.get().months, towns.length), at: Date.now() }) : editing.order || null;
    var hasAudio = AUDIO_CATS.indexOf(cat.slug) !== -1;
    if (!hasAudio) media.audio.forEach(function (a) { if (a.ref) removed.push(a.ref); });

    Promise.all([
      media.logo ? store(media.logo) : null,
      media.cover ? store(media.cover) : null,
      Promise.all(media.gallery.map(store)),
      Promise.all((hasAudio ? media.audio : []).map(function (a) {
        return store(a).then(function (r) { return { title: (a.title || "").trim(), src: r }; });
      }))
    ]).then(function (r) {
      var phone = faNum(toEn(v("phone")).replace(/\D/g, ""));
      var wa = toEn(v("whatsapp")).replace(/\D/g, "");
      var biz = {
        id: editing ? editing.id : "u" + Date.now().toString(36),
        mine: true, pending: true, created_at: editing ? editing.created_at : Date.now(),
        paid_until: free ? null : fresh ? 0 : editing.paid_until,
        order: order, plan: editing ? editing.plan || null : null,
        renewed_at: editing ? editing.renewed_at || null : null,
        name: v("name"), manager: v("manager"),
        category_slug: cat.slug, category_name: cat.name,
        city: city.name, city_slug: city.slug, cities: towns,
        phone: phone, whatsapp: wa ? faNum(wa) : phone,
        eitaa: v("eitaa"), telegram: v("telegram").replace(/^@/, ""), rubika: v("rubika"), instagram: v("instagram").replace(/^@/, ""),
        address: v("address"), hours: v("hours"),
        description: v("description"), services: (servicesField.flush && servicesField.flush(), services.slice()), price_from: v("price_from"),
        logo: r[0] || "assets/img/logo.png", cover: r[1] || "",
        gallery: r[2], audio: r[3],
        rating: editing ? editing.rating : "—", reviews: editing ? editing.reviews : "۰",
        reviews_list: editing ? editing.reviews_list || [] : [],
        verified: false, featured: false, partner: false, tier: "basic"
      };
      if (biz.logo === "assets/img/logo.png" && editing && editing.logo && !media.logo) removed.push(editing.logo);
      if (!SogBizStore.upsert(biz)) throw new Error("quota");
      removed.forEach(SogBizStore.delMedia);
      /* با Supabase: نسخه‌ای با فایل‌های بارگذاری‌شده برای بررسی مدیر فرستاده می‌شود */
      return sendForReview(biz).then(function () {
        bizAutoDone = true; try { localStorage.removeItem(BIZ_AUTO); } catch (e) {}
        w.saving = false; w.done = true;
        success(biz, !free && fresh ? order : null, free);
      }, function (err) {
        console.error(err);
        again();
        toast("روی این دستگاه ذخیره شد ولی برای بررسی ارسال نشد؛ اتصال اینترنت را بررسی کنید و دوباره بزنید.");
        throw null;
      });
    }).catch(function (err) {
      if (err === null) return;
      console.error(err);
      again();
      toast("ذخیره نشد؛ حافظه‌ی مرورگر پر است. تعداد یا حجم فایل‌ها را کم کنید.");
    });
  }

  /* پایان: همان پاپ‌آپ، با یک قدم بعدی روشن */
  function success(biz, due, free) {
    var sh = W.root.querySelector(".bw"), href = "business-detail.html?id=" + encodeURIComponent(biz.id);
    W.root.classList.add("is-done");
    [].slice.call(sh.children).forEach(function (n) { if (!n.classList.contains("bw-head")) n.remove(); });
    sh.querySelector(".bw-ttl").innerHTML = "";
    var d = el("div", "bw-ok", '<span class="bw-ok-ic">' + SogIcon("check", 38, 2.6) + "</span><h2 tabindex=\"-1\">" + (editing ? "تغییرات ذخیره شد" : "«" + esc(biz.name) + "» ثبت شد") + "</h2>" +
      "<p>" + (due ? "برای نمایش به همه، یک قدم مانده: پرداخت اشتراک." : "پس از تأیید سوگ برای همه نمایش داده می‌شود.") + "</p>" +
      (due ? '<p class="bw-ok-sum"><span>اشتراک ' + SogBizStore.term(due.months).label + " · " + faNum(due.n) + " شهر</span><b>" + SogBizStore.toman(due.price) + "</b></p>" : free ? '<p class="bw-ok-free">ثبت مسجد رایگان است.</p>' : ""));
    var acts = el("div", "bw-ok-acts");
    if (due) {
      var pay = el("button", "bw-next", "پیام به پشتیبانی برای پرداخت"); pay.type = "button"; pay.id = "brPay";
      pay.addEventListener("click", function () { askPay(biz, due); });
      acts.appendChild(pay);
    }
    var view = el("button", due ? "bw-prev" : "bw-next", "مشاهده‌ی صفحه"); view.type = "button";
    view.addEventListener("click", function () { teardown(true, function () { if (/business-detail/.test(location.pathname)) location.reload(); else location.href = href; }); });
    acts.appendChild(view); d.appendChild(acts); sh.appendChild(d);
    d.querySelector("h2").focus({ preventScroll: true });
  }

  /* ---------- کسب‌وکارهای من ---------- */
  function paintMine() {
    var box = document.getElementById("brMine"), go = document.getElementById("brStart");
    adminEdits();
    var list = SogBizStore.all(), draft = false;
    try { draft = !!localStorage.getItem(BIZ_AUTO); } catch (e) {}
    box.hidden = !list.length;
    document.getElementById("brIntro").hidden = !!list.length;
    go.textContent = draft ? "ادامه‌ی ثبت نیمه‌کاره" : list.length ? "ثبت کسب‌وکار جدید" : "شروع ثبت";
    if (box.hidden) return;
    box.innerHTML = "";
    box.appendChild(el("h2", "br-sec-title", "کسب‌وکارهای من"));
    list.forEach(function (b) {
      var item = el("div", "br-mine-item");
      var row = el("div", "br-mine-row");
      var lg = el("span", "br-mine-logo");
      SogBizStore.mediaURL(b.logo).then(function (u) { lg.style.backgroundImage = 'url("' + u + '")'; });
      var info = el("a", "br-mine-info", '<b>' + esc(b.name) + '</b><span>' + esc(b.category_name) + " • " + esc(SogBizStore.cityText(b)) + ' • <i>در انتظار تأیید</i></span>');
      info.href = "business-detail.html?id=" + encodeURIComponent(b.id);
      var ed = el("button", "br-mine-btn", "ویرایش"); ed.type = "button";
      ed.addEventListener("click", function () { open({ edit: b.id, onSaved: paintMine }); });
      var del = el("button", "br-mine-btn danger", "حذف"); del.type = "button";
      del.addEventListener("click", function () {
        if (!confirm("«" + b.name + "» حذف شود؟")) return;
        SogBizStore.remove(b.id); paintMine(); toast("کسب‌وکار حذف شد.");
      });
      /* استوری: انتخاب عکس همین‌جا، انتشار در صفحه‌ی کسب‌وکارها */
      var st = el("label", "br-mine-btn story", "استوری");
      var sf = el("input"); sf.type = "file"; sf.accept = "image/*"; sf.hidden = true;
      sf.addEventListener("change", function () {
        var f = sf.files && sf.files[0]; if (!f) return;
        SogBizStore.storyImage(f).then(function (data) {
          try { sessionStorage.setItem("sog:storyDraft", data); } catch (e) { toast("تصویر خیلی بزرگ است."); return; }
          location.href = "business.html?story=" + encodeURIComponent(b.id);
        }).catch(function () { toast("این تصویر خوانده نشد."); });
      });
      st.appendChild(sf);
      row.appendChild(lg); row.appendChild(info); row.appendChild(st); row.appendChild(ed); row.appendChild(del);
      item.appendChild(row);
      item.appendChild(planStrip(b));
      box.appendChild(item);
    });
    syncPlans(list);
  }
  /* با Supabase: تمدیدی که مدیر روی نسخه‌ی منتشرشده ثبت کرده به همین دستگاه هم می‌رسد */
  var synced = false;
  function syncPlans(list) {
    if (synced || !(window.SogDB && SogDB.enabled) || !list.length) return;
    synced = true;
    var ids = list.map(function (b) { return '"' + String(b.id).replace(/"/g, "") + '"'; }).join(",");
    SogDB.select("businesses", "select=id,data&id=in.(" + ids + ")").then(function (rows) {
      var changed = false;
      (rows || []).forEach(function (r) {
        var b = SogBizStore.get(r.id), u = r.data && Number(r.data.paid_until);
        if (b && u && u > (b.paid_until || 0)) {
          b.paid_until = u; b.renewed_at = r.data.renewed_at || Date.now(); b.plan = r.data.plan || b.plan; b.order = null;
          SogBizStore.upsert(b); changed = true;
        }
      });
      if (changed) paintMine();
    }).catch(function () {});
  }

  /* فعال‌سازی و تمدیدهایی که مدیر ثبت کرده (پنل مدیریت ← کسب‌وکارها) روی نسخه‌ی همین دستگاه می‌نشیند */
  function adminEdits() {
    ["sog:admin", "sog:adminCache"].forEach(function (k) {
      var st = null; try { st = JSON.parse(localStorage.getItem(k)); } catch (e) {}
      var bz = (st && st.businesses) || {};
      Object.keys(bz).forEach(function (id) {
        var x = bz[id] && bz[id].edits, b = x && x.paid_until && SogBizStore.get(id);
        if (!b || !(x.paid_until > (b.paid_until || 0))) return;
        b.paid_until = x.paid_until; b.renewed_at = x.renewed_at || Date.now(); b.plan = x.plan || b.plan; b.order = null;
        SogBizStore.upsert(b);
      });
    });
  }
  /* نوار وضعیت اشتراک زیر هر کسب‌وکار */
  function planStrip(b) {
    var info = SogBizStore.plan(b), o = b.order;
    if (info.free) return el("div", "br-plan-strip is-free", '<div class="br-plan-txt"><span>مسجد · ثبت رایگان</span></div>');
    var strip = el("div", "br-plan-strip" + (info.unpaid ? " is-soon" : info.active ? info.daysLeft <= 5 ? " is-soon" : "" : " is-off"));
    var total = b.plan ? b.plan.months * 30 : 30;
    var pct = info.active ? Math.min(100, Math.round(info.daysLeft / total * 100)) : 0;
    var label = info.unpaid ? "در انتظار پرداخت" + (o ? " · " + SogBizStore.term(o.months).label + " · " + SogBizStore.toman(o.price) : "")
      : !info.active ? "اشتراک تمام شده · برای دیگران پنهان است"
      : (b.plan ? "اشتراک " + SogBizStore.term(b.plan.months).label : info.trial ? "ماه اول رایگان" : "اشتراک") + " · " + faNum(info.daysLeft) + " روز مانده (تا " + SogBizStore.faDate(info.until) + ")";
    strip.innerHTML = '<div class="br-plan-txt"><span>' + esc(label) + "</span>" + (info.unpaid ? "" : '<i style="--p:' + pct + '%"></i>') + "</div>";
    var rn = el("button", "br-plan-renew", info.unpaid ? "پرداخت" : "تمدید"); rn.type = "button";
    rn.addEventListener("click", function () { renewSheet(b, info); });
    strip.appendChild(rn);
    return strip;
  }
  function renewSheet(b, info) {
    var P = SogBizStore, n = P.cities(b).length || 1, o = b.order || b.plan || {}, ov = el("div", "br-renew");
    ov.innerHTML = '<div class="br-renew-card" role="dialog" aria-modal="true" aria-label="اشتراک">' +
      '<span class="br-renew-handle"></span>' +
      "<h3>" + (info.unpaid ? "اشتراک «" : "تمدید «") + esc(b.name) + "»</h3>" +
      '<div class="br-renew-box"></div>' +
      (info.unpaid ? "" : '<p class="br-renew-row"><span>اعتبار فعلی</span><b>' + (info.active ? "تا " + P.faDate(info.until) : "تمام شده") + "</b></p>" +
        '<p class="br-renew-row"><span>بعد از تمدید</span><b class="br-renew-next"></b></p>') +
      '<p class="br-renew-note">پرداخت آنلاین هنوز فعال نیست. به پشتیبانی پیام بدهید؛ پس از پرداخت، اشتراک فعال می‌شود' + (info.unpaid ? "." : " و شهر تازه را از «ویرایش» انتخاب می‌کنید.") + '</p>' +
      '<div class="br-renew-acts"><button type="button" class="br-renew-x">بستن</button><button type="button" class="br-renew-go">پیام به پشتیبانی برای پرداخت</button></div></div>';
    var next = ov.querySelector(".br-renew-next");
    /* پرداخت‌نشده: شهرها در خود ثبت عوض می‌شوند تا با مبلغ یکی بمانند */
    var bx = makePlanBox({ months: o.months, n: info.unpaid ? n : Math.max(n, o.n || 1), min: n, step: !info.unpaid,
      names: function () { return P.cities(b).map(function (c) { return c.name; }); }, spare: "شهر تازه",
      onPick: info.unpaid ? function () { done(); open({ edit: b.id, at: "plan", onSaved: paintMine }); } : null,
      onMin: function () { toast("برای کم کردن، اول شهر را از «ویرایش» حذف کنید."); },
      onChange: function (st) { if (next) next.textContent = "تا " + P.faDate(P.extend(info.until, st.months)); } });
    ov.querySelector(".br-renew-box").appendChild(bx.node);
    document.body.appendChild(ov);
    requestAnimationFrame(function () { ov.classList.add("is-in"); });
    function done() { ov.classList.remove("is-in"); setTimeout(function () { ov.remove(); }, 220); }
    ov.addEventListener("click", function (e) { if (e.target === ov) done(); });
    ov.querySelector(".br-renew-x").addEventListener("click", done);
    ov.querySelector(".br-renew-go").addEventListener("click", function () {
      var v = bx.get(); b.order = Object.assign(v, { at: Date.now() });
      SogBizStore.upsert(b); askPay(b, v);
    });
  }

  window.SogBizReg = { open: open };

  /* ---------- صفحه‌ی biz-register.html ---------- */
  if (document.getElementById("brPage")) {
    var backBtn = document.getElementById("backBtn");
    backBtn.innerHTML = SogIcon("back", 22);
    backBtn.addEventListener("click", function () { if (history.length > 1) history.back(); else location.href = "business.html"; });
    var after = { onSaved: paintMine, onClose: paintMine };
    document.getElementById("brStart").addEventListener("click", function () { open(Object.assign({}, after)); });
    paintMine();
    var editId = new URLSearchParams(location.search).get("edit");
    if (editId) { history.replaceState(history.state, "", "biz-register.html"); open(Object.assign({ edit: editId }, after)); }
    else if (!SogBizStore.all().length && !(history.state || {}).seen) { history.replaceState({ seen: 1 }, ""); open(Object.assign({}, after)); }
  }
})();
