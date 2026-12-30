/* ثبت و ویرایش کسب‌وکار.
   نوع رسانه‌ها به دسته بستگی دارد: قاری، مداح و خواننده «صدا و تصویر»،
   بقیه (آشپز، پذیرایی، سنگ قبر و…) فقط «تصویر».
   بدون بک‌اند: اطلاعات در localStorage و فایل‌ها در IndexedDB نگه داشته می‌شوند. */
(function () {
  "use strict";

  /* دسته‌هایی که نمونه‌ی صدا هم دارند */
  var AUDIO_CATS = ["qari", "maddah"];
  var MAX_GALLERY = 8, MAX_AUDIO = 3, MAX_AUDIO_MB = 15;

  var form = document.getElementById("brForm");
  var editId = new URLSearchParams(location.search).get("edit");
  var editing = editId ? SogBizStore.get(editId) : null;

  /* وضعیت رسانه‌ها: هر مورد یا «idb:کلید» ذخیره‌شده است یا فایل تازه */
  var media = { logo: null, cover: null, gallery: [], audio: [] };
  var removed = [];   /* فایل‌هایی که هنگام ویرایش حذف شدند */

  function el(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function faNum(n) { return String(n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }); }
  function toEn(s) { return String(s || "").replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); }).replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }); }

  function toast(msg) {
    var old = document.querySelector(".sog-toast"); if (old) old.remove();
    var t = el("div", "sog-toast", esc(msg)); document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2200);
  }

  document.getElementById("backBtn").innerHTML = SogIcon("back", 22);
  document.getElementById("backBtn").addEventListener("click", function () {
    if (history.length > 1) history.back(); else location.href = "business.html";
  });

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
  function section(title, sub) {
    var s = el("section", "br-sec");
    s.appendChild(el("h2", "br-sec-title", esc(title)));
    if (sub) s.appendChild(el("p", "br-sec-sub", esc(sub)));
    form.appendChild(s);
    return s;
  }

  var CATS = [], CITIES = [];

  function build() {
    if (!editing) {
      form.appendChild(el("p", "br-free-note", "ثبت <b>مسجد</b> رایگان است. بقیه‌ی کسب‌وکارها با اشتراک ۳ ماهه، ۶ ماهه یا ۱ ساله نمایش داده می‌شوند."));
    }
    var s1 = section("اطلاعات اصلی");
    s1.appendChild(field("نام کسب‌وکار", input("name", "مثال: تشریفات آرامش"), { req: true }));
    var cat = el("select"); cat.name = "category";
    cat.innerHTML = '<option value="">انتخاب دسته…</option>' + CATS.map(function (c) {
      return '<option value="' + esc(c.slug) + '">' + esc(c.name) + "</option>";
    }).join("");
    s1.appendChild(field("دسته‌ی خدمات", cat, { req: true }));
    s1.appendChild(field("شهرهای فعالیت", cityInput(), { req: true }));
    s1.appendChild(field("نام مدیر", input("manager", "مثال: مهندس سیروس رزمجو")));

    /* مبلغ اشتراک: تا وقتی پرداخت نشده، مدت و شهرها قابل تغییر است */
    var sp = section("اشتراک");
    sp.id = "brPlanSec";
    planBox = makePlanBox({ months: editing && editing.order ? editing.order.months : 3 });
    sp.appendChild(planBox.node);
    sp.appendChild(el("p", "br-plan-foot", "پس از ثبت، مبلغ را با پشتیبانی هماهنگ می‌کنید؛ با تأیید پرداخت، کسب‌وکار برای همه نمایش داده می‌شود."));
    syncPlan = function () {
      var free = isFreeCat(), list = pickedCities();
      if (free && list.length > 1) { setCities(list.slice(0, 1)); toast("مسجد فقط در یک شهر ثبت می‌شود."); }
      var paid = editing && !SogBizStore.plan(editing).unpaid && !SogBizStore.isFree(editing);
      sp.hidden = free || !!paid;
      planBox.set({ n: Math.max(1, pickedCities().length) });
      var b = form.querySelector(".btn-next");
      if (b && !editing) b.textContent = free ? "ثبت رایگان مسجد" : "ثبت کسب‌وکار";
    };
    cat.addEventListener("change", syncPlan);

    var s2 = section("تماس", "شماره‌ی تماس برای مشتری‌ها نمایش داده می‌شود.");
    s2.appendChild(field("شماره تماس", input("phone", "۰۹۱۲۳۴۵۶۷۸۹", "tel"), { req: true }));
    var row = el("div", "field-row");
    row.appendChild(field("واتساپ", input("whatsapp", "۰۹…", "tel")));
    row.appendChild(field("ایتا", input("eitaa", "۰۹… یا آیدی")));
    s2.appendChild(row);
    var row2 = el("div", "field-row");
    row2.appendChild(field("تلگرام", input("telegram", "آیدی بدون @")));
    row2.appendChild(field("روبیکا", input("rubika", "۰۹… یا آیدی")));
    s2.appendChild(row2);
    s2.appendChild(field("اینستاگرام", input("instagram", "آیدی بدون @")));

    var s3 = section("آدرس و ساعات کاری");
    var addr = el("textarea"); addr.name = "address"; addr.rows = 2; addr.placeholder = "شهر - خیابان - پلاک";
    s3.appendChild(field("آدرس", addr));
    s3.appendChild(field("ساعات کاری", input("hours", "مثال: همه‌روزه ۸ تا ۲۲")));

    var s4 = section("معرفی و خدمات");
    var desc = el("textarea"); desc.name = "description"; desc.rows = 5; desc.maxLength = 1200;
    desc.placeholder = "کسب‌وکار خود را معرفی کنید: سابقه، کیفیت کار، شرایط…";
    s4.appendChild(field("درباره‌ی کسب‌وکار", desc, { req: true, hint: "حداقل ۲۰ حرف" }));
    s4.appendChild(servicesField());
    s4.appendChild(priceField());

    var s5 = section("تصاویر");
    s5.appendChild(singleImage("logo", "لوگو", "مربعی، حداقل ۲۰۰×۲۰۰"));
    s5.appendChild(singleImage("cover", "تصویر کاور", "تصویر بالای صفحه، افقی"));
    s5.appendChild(galleryField());

    /* بخش صدا فقط برای دسته‌های صدادار */
    var s6 = section("نمونه نوا", "برای قاری و مداح: نمونه‌ی اجرای خود را بارگذاری کنید.");
    s6.id = "brAudioSec";
    s6.appendChild(audioField());
    function syncAudio() {
      var on = AUDIO_CATS.indexOf(cat.value) !== -1;
      s6.hidden = !on;
    }
    cat.addEventListener("change", syncAudio);

    var actions = el("div", "reg-actions");
    var submit = el("button", "btn-next", editing ? "ذخیره‌ی تغییرات" : "ثبت کسب‌وکار");
    submit.type = "submit";
    actions.appendChild(submit);
    form.appendChild(actions);

    if (editing) fill(editing);
    else bizAutoRestore();
    syncAudio(); paintCities(); syncPlan();
  }

  /* ---------- شهرهای فعالیت (اولی شهر اصلی است) ---------- */
  var planBox = null, syncPlan = function () {}, cityBtn = null;
  function isFreeCat() { return SogBizStore.isFree({ category_slug: form.elements.category.value }); }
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
    cityBtn.addEventListener("click", function () {
      var max = cityLimit();
      SogCity.open({
        form: true, multi: true, slugFor: slugOf, initial: pickedCities(), max: max,
        title: max === 1 ? "انتخاب شهر" : "شهرهای فعالیت",
        sub: max === 1 ? "یک شهر را انتخاب کنید." : max ? "تا " + faNum(max) + " شهر در اشتراک شماست." : "مبلغ اشتراک به تعداد شهر بستگی دارد.",
        full: function () { toast("اشتراک شما برای " + faNum(max) + " شهر است؛ برای شهر بیشتر، تمدید کنید."); },
        onChange: function (list) { setCities(list); setErr("city", ""); syncPlan(); bizAutoSave(); }
      });
    });
    w.appendChild(h); w.appendChild(cityBtn);
    return w;
  }

  /* ---------- کادر مدت و مبلغ اشتراک (فرم ثبت و پنجره‌ی تمدید) ----------
     o: { months, n, step: دکمه‌های کم و زیاد کردن شهر، min } */
  function makePlanBox(o) {
    var P = SogBizStore, st = { months: o.months || 3, n: o.n || 1 }, node = el("div", "br-terms");
    node.innerHTML = '<div class="br-term-row" role="radiogroup" aria-label="مدت اشتراک">' + P.TERMS.map(function (t) {
        return '<button type="button" role="radio" class="br-term" data-m="' + t.months + '"><b>' + t.label + "</b><span></span><small>تومان</small></button>";
      }).join("") + "</div>" +
      (o.step ? '<div class="br-step"><span>تعداد شهر</span><button type="button" data-d="1" aria-label="یک شهر بیشتر">+</button><output></output><button type="button" data-d="-1" aria-label="یک شهر کمتر">−</button></div>' : "") +
      '<p class="br-sum"><span></span><b></b></p><p class="br-more"></p>';
    function paint() {
      [].forEach.call(node.querySelectorAll(".br-term"), function (b) {
        var on = +b.dataset.m === st.months;
        b.classList.toggle("is-on", on); b.setAttribute("aria-checked", on ? "true" : "false");
        b.querySelector("span").textContent = P.toman(P.price(b.dataset.m, st.n)).replace(" تومان", "");
      });
      if (o.step) { node.querySelector("output").textContent = faNum(st.n); node.querySelector('[data-d="-1"]').disabled = st.n <= (o.min || 1); }
      node.querySelector(".br-sum span").textContent = P.term(st.months).label + " · " + faNum(st.n) + " شهر";
      node.querySelector(".br-sum b").textContent = P.toman(P.price(st.months, st.n));
      node.querySelector(".br-more").textContent = "با یک شهر بیشتر: " + P.toman(P.price(st.months, st.n + 1) - P.price(st.months, st.n)) + " اضافه می‌شود.";
      if (o.onChange) o.onChange(st);
    }
    node.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.m) st.months = +b.dataset.m;
      else st.n = Math.max(o.min || 1, Math.min(500, st.n + +b.dataset.d));
      paint();
    });
    paint();
    return { node: node, get: function () { return { months: st.months, n: st.n, price: P.price(st.months, st.n) }; },
      set: function (v) { Object.assign(st, v); paint(); } };
  }
  /* پیام آماده برای پشتیبانی؛ کاربر خودش می‌فرستد */
  function askPay(b, o) {
    var t = "سلام، برای پرداخت اشتراک کسب‌وکار «" + b.name + "» پیام می‌دهم: " + SogBizStore.term(o.months).label + "، " + faNum(o.n) + " شهر، مبلغ " + SogBizStore.toman(o.price) + ".";
    try { sessionStorage.setItem("sog:supportDraft", t); } catch (e) {}
    location.href = "support.html";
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
    var i = input("svc", "مثال: تاج گل");
    var add = el("button", "br-svc-add", "افزودن"); add.type = "button";
    line.appendChild(i); line.appendChild(add);
    var chips = el("div", "br-chips");
    wrap.appendChild(el("p", "br-hint br-svc-hint",
      "کارهایی را که انجام می‌دهید یکی‌یکی بنویسید و «افزودن» را بزنید؛ مثلاً: تاج گل، دسته گل، گل‌آرایی مزار. " +
      "این‌ها در صفحه‌ی کسب‌وکار شما نشان داده می‌شوند و مشتری هنگام سفارش، یکی را انتخاب می‌کند."));
    wrap.appendChild(line); wrap.appendChild(chips);
    function paint() {
      chips.innerHTML = "";
      services.forEach(function (sv, k) {
        var c = el("span", "br-chip", esc(sv) + ' <button type="button" aria-label="حذف">×</button>');
        c.querySelector("button").addEventListener("click", function () { services.splice(k, 1); paint(); });
        chips.appendChild(c);
      });
    }
    function push() {
      var v = i.value.trim();
      if (v && services.indexOf(v) === -1 && services.length < 12) services.push(v);
      i.value = ""; paint(); i.focus();
    }
    add.addEventListener("click", push);
    i.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); push(); } });
    wrap.paint = paint;
    servicesField.paint = paint;
    /* اگر چیزی نوشته شده ولی «افزودن» زده نشده، هنگام ثبت از دست نرود */
    servicesField.flush = function () {
      var v = i.value.trim();
      if (v && services.indexOf(v) === -1 && services.length < 12) services.push(v);
      i.value = ""; paint();
    };
    return wrap;
  }

  function singleImage(key, label, hint) {
    var f = el("div", "field");
    f.appendChild(el("label", "field-label", esc(label)));
    var box = el("label", "upload-box br-up br-up-" + key);
    var file = el("input"); file.type = "file"; file.accept = "image/*"; file.hidden = true;
    box.appendChild(file);
    var inner = el("span", "up-inner", SogIcon("camera", 22) + "<span>انتخاب تصویر</span>");
    box.appendChild(inner);
    var rm = el("button", "br-rm", "×"); rm.type = "button"; rm.setAttribute("aria-label", "حذف"); rm.hidden = true;
    f.appendChild(box); f.appendChild(rm);
    f.appendChild(el("p", "br-hint", esc(hint)));
    function paint() {
      var it = media[key];
      var old = box.querySelector("img"); if (old) old.remove();
      box.classList.toggle("has-img", !!it); inner.hidden = !!it; rm.hidden = !it;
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
    f.appendChild(el("label", "field-label", "فایل صوتی (تا " + faNum(MAX_AUDIO) + " فایل، هر کدام حداکثر " + faNum(MAX_AUDIO_MB) + " مگابایت)"));
    var list = el("div", "br-audios");
    var add = el("label", "br-add br-add-audio", SogIcon("reciter", 22) + "<span>افزودن فایل صوتی (mp3، m4a، ogg)</span>");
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
      add.hidden = media.audio.length >= MAX_AUDIO;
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
    if (!editing) SogBizStore.putMedia(it.blob).then(function (ref) {
      it.ref = ref;
      if (it.gone) { SogBizStore.delMedia(ref); return; }
      delete it.blob; bizAutoSave();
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
    if (editing || bizAutoDone || !form.elements.name) return;
    var o = { services: services.slice(), media: mediaRefs(), months: planBox ? planBox.get().months : 3 };
    var any = services.length > 0 || !!(o.media.logo || o.media.cover || o.media.gallery.length || o.media.audio.length);
    BIZ_FIELDS.forEach(function (k) { var e = form.elements[k]; if (e) { o[k] = e.value; if (String(e.value).trim()) any = true; } });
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
      setTimeout(function () { toast("ادامه‌ی ثبت نیمه‌کاره؛ اطلاعات قبلی شما بازگردانی شد."); }, 2700);
    }
    form.addEventListener("input", bizAutoSave);
    form.addEventListener("change", bizAutoSave);
    setInterval(bizAutoSave, 1500);
    document.addEventListener("visibilitychange", function () { if (document.hidden) bizAutoSave(); });
    window.addEventListener("pagehide", bizAutoSave);
  }

  /* ---------- پر کردن فرم هنگام ویرایش ---------- */
  function fill(b) {
    document.getElementById("brTitle").textContent = "ویرایش کسب‌وکار";
    ["name", "manager", "phone", "whatsapp", "eitaa", "telegram", "rubika", "instagram", "address", "hours", "description", "price_from"].forEach(function (k) {
      if (form.elements[k]) form.elements[k].value = b[k] || "";
    });
    form.elements.category.value = (b.category_slug === "khanande" ? "maddah" : b.category_slug) || "";   /* «خواننده» با «مداح» یکی شد */
    setCities(SogBizStore.cities(b));
    services = (b.services || []).slice(); servicesField.paint();
    media.logo = b.logo ? { ref: b.logo } : null;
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

  function validate() {
    var ok = true, first = null;
    function need(name, cond, msg) {
      setErr(name, cond ? "" : msg);
      if (!cond) { ok = false; if (!first) first = form.elements[name]; }
    }
    var v = function (n) { return (form.elements[n].value || "").trim(); };
    need("name", v("name").length >= 2, "نام کسب‌وکار را بنویسید.");
    need("category", !!v("category"), "دسته را انتخاب کنید.");
    need("city", pickedCities().length > 0, "شهر را انتخاب کنید.");
    need("phone", /^09\d{9}$/.test(toEn(v("phone")).replace(/\D/g, "")), "شماره موبایل ۱۱ رقمی و با ۰۹ شروع شود.");
    var wa = toEn(v("whatsapp")).replace(/\D/g, "");
    need("whatsapp", !wa || /^09\d{9}$/.test(wa), "شماره واتساپ درست نیست.");
    need("description", v("description").length >= 20, "حداقل ۲۰ حرف درباره‌ی کسب‌وکار بنویسید.");
    if (first) (first.closest(".field") || first).scrollIntoView({ behavior: "smooth", block: "center" });
    return ok;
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

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!validate()) { toast("لطفاً موارد مشخص‌شده را کامل کنید."); return; }
    var btn = form.querySelector(".btn-next"); btn.disabled = true; btn.textContent = "در حال ذخیره…";
    var v = function (n) { return (form.elements[n].value || "").trim(); };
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
        document.getElementById("brView").href = "business-detail.html?id=" + encodeURIComponent(biz.id);
        var pay = document.getElementById("brPay"), due = !free && fresh;
        document.getElementById("brOkText").textContent = due
          ? "بعد از پرداخت اشتراک و تأیید سوگ، برای همه نمایش داده می‌شود. تا آن زمان فقط شما آن را می‌بینید."
          : "پس از تأیید سوگ برای همه نمایش داده می‌شود. تا آن زمان فقط شما آن را می‌بینید.";
        document.getElementById("brPlanNote").textContent = due
          ? "اشتراک " + SogBizStore.term(order.months).label + " · " + faNum(order.n) + " شهر · " + SogBizStore.toman(order.price)
          : free ? "ثبت مسجد رایگان است." : "";
        pay.hidden = !due;
        pay.onclick = function () { askPay(biz, order); };
        bizAutoDone = true; try { localStorage.removeItem(BIZ_AUTO); } catch (e) {}
        document.getElementById("brSuccess").classList.add("show");
      }, function (err) {
        console.error(err);
        btn.disabled = false; btn.textContent = editing ? "ذخیره‌ی تغییرات" : "ثبت کسب‌وکار";
        toast("روی این دستگاه ذخیره شد ولی برای بررسی ارسال نشد؛ اتصال اینترنت را بررسی کنید و دوباره بزنید.");
        throw null;
      });
    }).catch(function (err) {
      if (err === null) return;
      console.error(err);
      btn.disabled = false; btn.textContent = editing ? "ذخیره‌ی تغییرات" : "ثبت کسب‌وکار";
      toast("ذخیره نشد؛ حافظه‌ی مرورگر پر است. تعداد یا حجم فایل‌ها را کم کنید.");
    });
  });

  /* ---------- کسب‌وکارهای من ---------- */
  function paintMine() {
    var box = document.getElementById("brMine");
    adminEdits();
    var list = SogBizStore.all();
    box.hidden = !list.length || !!editing;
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
      var ed = el("a", "br-mine-btn", "ویرایش"); ed.href = "biz-register.html?edit=" + encodeURIComponent(b.id);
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
    box.appendChild(el("p", "br-sec-sub br-new", "یا یک کسب‌وکار جدید ثبت کنید:"));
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
      '<p class="br-renew-note">پرداخت آنلاین هنوز فعال نیست. به پشتیبانی پیام بدهید؛ پس از پرداخت، اشتراک فعال می‌شود.</p>' +
      '<div class="br-renew-acts"><button type="button" class="br-renew-x">بستن</button><button type="button" class="br-renew-go">پیام به پشتیبانی برای پرداخت</button></div></div>';
    var next = ov.querySelector(".br-renew-next");
    /* پرداخت‌نشده: شهرها از «ویرایش» عوض می‌شوند تا با مبلغ یکی بمانند */
    var bx = makePlanBox({ months: o.months, n: info.unpaid ? n : Math.max(n, o.n || 1), min: n, step: !info.unpaid,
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

  Promise.all([
    fetch("data/businesses.json").then(function (r) { return r.json(); }),
    fetch("data/cities.json").then(function (r) { return r.json(); })
  ]).then(function (res) {
    CATS = res[0].categories || []; CITIES = res[1].cities || [];
    if (editId && !editing) toast("این کسب‌وکار پیدا نشد؛ فرم خالی است.");
    form.innerHTML = "";
    build(); SogUtil.clearable(form); paintMine();
  }).catch(function () { form.innerHTML = '<p class="br-sec-sub">خطا در بارگذاری فرم.</p>'; });
})();
