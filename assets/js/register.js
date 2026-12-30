/* ویزارد ثبت سوگ — مرحله‌ها از روی مراسم‌های انتخاب‌شده ساخته می‌شوند.
   داده‌ی فرم در قالبی جمع می‌شود که مستقیم به REST وردپرس قابل ارسال است. */
(function () {
  "use strict";
  function faNum(n) { return String(n).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); }
  function el(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  var MONTHS = SogUtil.jMonths;
  var TODAY = SogUtil.todayJalali();
  function pad2(n) { return faNum(n < 10 ? "0" + n : String(n)); }

  /* مراسم‌های قابل انتخاب — هرکدام می‌تواند بیش از یک نوبت داشته باشد */
  var CEREMONIES = [
    { key: "tashi", name: "خاکسپاری", on: true },
    { key: "shame-ghariban", name: "شام غریبان" },
    { key: "sevom", name: "سوم", group: "sevom" },
    { key: "haftom", name: "هفتم", group: "sevom" },
    { key: "sevom-haftom", name: "سوم / هفتم", group: "sevom", note: "برگزاری در یک روز" },
    { key: "khatm", name: "ختم", group: "sevom" },
    { key: "sevom-haftom-khatm", name: "سوم / هفتم / ختم", group: "sevom", note: "برگزاری در یک روز" },
    { key: "bozorgdasht", name: "بزرگداشت", on: true, multi: true },
    { key: "chehelom", name: "چهلم" },
    { key: "salgard", name: "سالگرد" },
    { key: "shabe-sal", name: "شب سال" }
  ];
  var NOTES = ["به صرف ناهار", "به صرف شام", "به صرف پذیرایی", "به صرف افطار"];
  var BURIAL_NOTES = ["وسیله رفت و آمد"];
  var MESSENGERS = ["روبیکا", "اینستاگرام", "بله", "واتساپ", "ایتا", "تلگرام"];
  var READY_THANKS = [
    "از تمامی عزیزانی که در این مصیبت ما را تنها نگذاشتند و با حضور یا پیام خود موجب تسلی خاطر خانواده شدند، صمیمانه سپاسگزاریم.",
    "بدین‌وسیله از همه‌ی سروران گرامی که در مراسم تشییع و ترحیم شرکت فرمودند، کمال تشکر و قدردانی را داریم.",
    "از لطف و محبت شما بزرگواران که در این ایام سخت همراه ما بودید، صمیمانه سپاسگزاریم. اجرکم عندالله."
  ];

  /* متن‌های آماده‌ی سوگ سریع: وقتی هنوز زمان مراسم مشخص نیست */
  var READY_QUICK = [
    "با نهایت تأسف و تأثر، درگذشت این عزیز را اطلاع می‌دهیم. زمان و مکان مراسم خاکسپاری و بزرگداشت متعاقباً اعلام می‌گردد.",
    "انا لله و انا الیه راجعون. خبر درگذشت ایشان را به اطلاع آشنایان می‌رسانیم؛ جزئیات مراسم پس از هماهنگی اعلام خواهد شد.",
    "با قلبی آکنده از اندوه، درگذشت عزیزمان را اعلام می‌داریم. اطلاعات تکمیلی مراسم به‌زودی در همین صفحه منتشر می‌شود.",
    "درگذشت این عزیز را به اطلاع می‌رسانیم. زمان خاکسپاری متعاقباً از همین صفحه اعلام می‌گردد."
  ];

  /* داده‌ی فرم */
  var data = {
    photos: [null, null, null],      /* اولی تصویر اصلی */
    name: "", brief: "",
    birth: null, death: null, age: "", birthplace: "", city: "",
    father: "", father_tayefe: "", father_il: "",
    mother: "", mother_tayefe: "", mother_il: "",
    picked: {},                      /* key → تعداد نوبت */
    events: {},                      /* key#i → {date,time,address,lat,lng,map_link,desc,notes[],photos[]} */
    bio: "", bio_photos: [], bio_layout: "one", bio_instagram: "", music: null,
    phone: "", melli: "", messengers: [], messenger_links: {}, relation: "", thanks: "", thanks_delay: 1,
    past_death: null, burial_place: "",   /* ثبت سوگ سال‌های گذشته: {y, m?, d?} و محل آرامگاه */
    mode: "", quick_note: "",       /* mode: "" تا وقتی نوع ثبت انتخاب نشده */
    martyr: ""                       /* «شهید» | «شهیده» | "" */
  };
  CEREMONIES.forEach(function (c) { if (c.on) data.picked[c.key] = 1; });

  var MELLI_DONE = false;
  /* نام و موبایل ثبت‌کننده از حساب کاربری پر می‌شود (قابل ویرایش) */
  function activeUser() {
    try { return (window.SogStore && SogStore.getUser && SogStore.getUser()) || {}; } catch (e) { return {}; }
  }
  function applyAccount() {
    var u = activeUser();
    data.account_id = u.id || "";
    data.applicant_name = String(u.name || "").trim();
    data.phone = String(u.phone || "");
    /* کاربرِ احراز هویت‌شده دوباره کد ملی نمی‌دهد؛ همان کد ملی حسابش استفاده می‌شود */
    MELLI_DONE = !!(u.verified && u.melli && validMelli(u.melli));
    data.melli = MELLI_DONE ? String(u.melli) : "";
  }
  applyAccount();

  /* نام ثبت‌کننده؛ اگر چند حساب روی دستگاه باشد، کنارش دکمه‌ی «تغییر حساب» می‌آید */
  function applicantField() {
    var inp = textInput("applicant_name", "نام و نام خانوادگی شما");
    var accs = window.SogStore && SogStore.getAccounts ? SogStore.getAccounts() : [];
    if (accs.length < 2) return field("نام ثبت‌کننده", false, inp);
    var wrap = el("div", "applicant-wrap");
    var b = el("button", "applicant-switch", "<span>تغییر حساب</span>" + SogIcon("chevron", 16));
    b.type = "button";
    b.setAttribute("aria-haspopup", "dialog");
    b.addEventListener("click", openAccountSheet);
    wrap.appendChild(inp); wrap.appendChild(b);
    return field("نام ثبت‌کننده", false, wrap);
  }
  function openAccountSheet() {
    var back = el("div", "sheet-backdrop");
    var sheet = el("div", "notify-sheet acc-sheet");
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", "انتخاب حساب ثبت‌کننده");
    function done() {
      document.removeEventListener("keydown", onKey);
      sheet.classList.remove("is-in");
      setTimeout(function () { sheet.remove(); back.remove(); document.body.style.overflow = ""; }, 200);
    }
    function onKey(e) { if (e.key === "Escape") done(); }
    sheet.appendChild(el("div", "sheet-handle"));
    sheet.appendChild(el("h3", "ns-title", "با کدام حساب ثبت می‌کنید؟"));
    var act = activeUser().id;
    SogStore.getAccounts().forEach(function (a) {
      var on = a.id === act, av = "";
      try { av = localStorage.getItem("sog:avatar:" + a.id) || ""; } catch (e) {}
      var r = el("button", "acc-pick" + (on ? " is-active" : ""),
        '<span class="ap-av">' + (av ? "" : SogIcon("user", 22)) + "</span>" +
        '<span class="ap-txt"><b>' + esc(a.name || "کاربر سوگ") + "</b>" +
        (a.phone ? '<small dir="ltr">' + esc(faNum(a.phone)) + "</small>" : "") + "</span>" +
        '<span class="ap-tick">' + (on ? "✓" : "") + "</span>");
      r.type = "button";
      if (on) r.setAttribute("aria-current", "true");
      if (av) r.querySelector(".ap-av").style.backgroundImage = 'url("' + av + '")';
      r.addEventListener("click", function () {
        done();
        if (on || !SogStore.switchAccount(a.id)) return;
        applyAccount();
        /* همین مرحله با اطلاعات حساب تازه دوباره ساخته می‌شود؛ جای صفحه عوض نمی‌شود */
        var y = window.scrollY, node = steps[current].build();
        node.classList.add("is-active");
        panels.innerHTML = ""; panels.appendChild(node);
        window.scrollTo(0, y);
        toast("ثبت با حساب «" + (a.name || faNum(a.phone)) + "»");
      });
      sheet.appendChild(r);
    });
    back.addEventListener("click", done);
    document.addEventListener("keydown", onKey);
    document.body.appendChild(back); document.body.appendChild(sheet);
    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () { sheet.classList.add("is-in"); });
  }

  /* ویرایشگر برش: جابه‌جایی با کشیدن، بزرگ‌نمایی با اسلایدر، نسبت ۴:۵ */
  function openCropper(file, onDone, onClose) {
    openCropperSrc(URL.createObjectURL(file), onDone, true, onClose);
  }

  /* چند فایل را یکی‌یکی به ویرایشگر برش می‌فرستد؛ canAdd اجازه‌ی افزودن بعدی را می‌دهد */
  function cropQueue(files, onEach, canAdd) {
    var list = Array.prototype.slice.call(files || []);
    (function next() {
      if (!list.length || (canAdd && !canAdd())) return;
      openCropper(list.shift(), onEach, next);
    })();
  }

  /* برش تصویر از روی آدرس (برای ویرایش دوباره‌ی تصویرِ ثبت‌شده) */
  function openCropperSrc(url, onDone, revoke, onClose) {
    var img = new Image();
    img.onload = function () {
      var back = el("div", "crop-backdrop");
      var modal = el("div", "crop-modal");
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-label", "برش تصویر");

      modal.appendChild(el("h3", "crop-title", "برش تصویر"));
      var stage = el("div", "crop-stage");
      var canvas = document.createElement("canvas");
      canvas.className = "crop-canvas";
      stage.appendChild(canvas);
      modal.appendChild(stage);

      var zoomWrap = el("div", "crop-zoom");
      zoomWrap.appendChild(el("span", null, "بزرگ‌نمایی"));
      var zoom = document.createElement("input");
      zoom.type = "range"; zoom.min = "100"; zoom.max = "300"; zoom.value = "100";
      zoomWrap.appendChild(zoom);
      modal.appendChild(zoomWrap);
      modal.appendChild(el("p", "crop-hint", "تصویر را با انگشت جابه‌جا کنید تا کادر دلخواه انتخاب شود."));

      var actions = el("div", "crop-actions");
      var cancel = el("button", "btn-ghost", "بی‌خیال"); cancel.type = "button";
      var ok = el("button", "btn-primary", "برش و تأیید"); ok.type = "button";
      actions.appendChild(cancel); actions.appendChild(ok);
      modal.appendChild(actions);

      document.body.appendChild(back); document.body.appendChild(modal);
      document.body.style.overflow = "hidden";

      /* اندازه‌ی کادر برش با نسبت ۴:۵ */
      var VW = Math.min(320, window.innerWidth - 80), VH = Math.round(VW * 5 / 4);
      canvas.width = VW; canvas.height = VH;
      var ctx = canvas.getContext("2d");

      var minScale = Math.max(VW / img.width, VH / img.height);
      var scale = minScale, ox = 0, oy = 0;   /* ox/oy: جابه‌جایی مرکز تصویر */

      function clamp() {
        var w = img.width * scale, h = img.height * scale;
        var maxX = Math.max(0, (w - VW) / 2), maxY = Math.max(0, (h - VH) / 2);
        ox = Math.max(-maxX, Math.min(maxX, ox));
        oy = Math.max(-maxY, Math.min(maxY, oy));
      }
      function draw() {
        clamp();
        var w = img.width * scale, h = img.height * scale;
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, VW, VH);
        ctx.drawImage(img, (VW - w) / 2 + ox, (VH - h) / 2 + oy, w, h);
      }
      draw();

      zoom.addEventListener("input", function () {
        scale = minScale * (parseInt(zoom.value, 10) / 100);
        draw();
      });

      var dragging = false, lastX = 0, lastY = 0;
      canvas.addEventListener("pointerdown", function (e) {
        dragging = true; lastX = e.clientX; lastY = e.clientY;
        canvas.setPointerCapture(e.pointerId);
      });
      canvas.addEventListener("pointermove", function (e) {
        if (!dragging) return;
        ox += e.clientX - lastX; oy += e.clientY - lastY;
        lastX = e.clientX; lastY = e.clientY;
        draw();
      });
      ["pointerup", "pointercancel"].forEach(function (ev) {
        canvas.addEventListener(ev, function () { dragging = false; });
      });

      function close() {
        modal.remove(); back.remove();
        document.body.style.overflow = "";
        if (revoke) URL.revokeObjectURL(url);
        if (onClose) onClose();
      }
      cancel.addEventListener("click", close);
      back.addEventListener("click", close);
      ok.addEventListener("click", function () {
        /* خروجی با کیفیت بالاتر (۸۰۰×۱۰۰۰) ساخته می‌شود */
        var out = document.createElement("canvas");
        out.width = 800; out.height = 1000;
        var k = out.width / VW;
        var octx = out.getContext("2d");
        var w = img.width * scale * k, h = img.height * scale * k;
        octx.fillStyle = "#000"; octx.fillRect(0, 0, out.width, out.height);
        octx.drawImage(img, (out.width - w) / 2 + ox * k, (out.height - h) / 2 + oy * k, w, h);
        onDone(out.toDataURL("image/jpeg", 0.9));
        close();
      });
    };
    img.onerror = function () { if (revoke) URL.revokeObjectURL(url); if (onClose) onClose(); };
    img.src = url;
  }

  /* تصاویر زندگی‌نامه: چند عکس با پیش‌نمایش و امکان حذف */
  function bindBioPhotos() {
    var input = document.getElementById("bioPhotoInput");
    var box = document.getElementById("bioThumbs");
    if (!input || !box) return;
    var photos = [];

    function draw() {
      box.innerHTML = "";
      photos.forEach(function (src, i) {
        var th = el("div", "bio-thumb");
        th.style.backgroundImage = 'url("' + src + '")';
        var rm = el("button", "bio-thumb-x", "×"); rm.type = "button";
        rm.setAttribute("aria-label", "حذف تصویر");
        rm.addEventListener("click", function () { photos.splice(i, 1); draw(); });
        th.appendChild(rm);
        box.appendChild(th);
      });
    }

    input.addEventListener("change", function () {
      var files = Array.prototype.slice.call(input.files || []);
      files.forEach(function (f) {
        var rd = new FileReader();
        rd.onload = function () { photos.push(rd.result); draw(); };
        rd.readAsDataURL(f);
      });
      input.value = "";
    });
  }


  /* ---------- سازنده‌های فیلد ---------- */
  function field(label, req, node, hint) {
    var f = el("div", "field");
    var l = el("div", "field-label");
    l.innerHTML = '<span class="info">ⓘ</span> ' + esc(label) + (req ? ' <span class="req">*</span>' : "");
    f.appendChild(l);
    if (hint) f.appendChild(el("p", "field-hint", esc(hint)));
    f.appendChild(node);
    return f;
  }

  /* ---------- انتخاب موزیک از قطعه‌های آماده (data/music.json) با پیش‌شنود ---------- */
  var MUSIC = null, preview = null, previewBtn = null;
  function stopPreview() {
    if (preview) { preview.pause(); preview = null; }
    if (previewBtn) { previewBtn.classList.remove("is-playing"); previewBtn.innerHTML = SogIcon("play", 18); previewBtn = null; }
  }
  function musicPicker() {
    var box = el("div", "music-list");
    var paint = function () {
      box.innerHTML = "";
      var tracks = MUSIC || [];
      /* داده‌ی قدیمی (نام فایل بارگذاری‌شده) معتبر نیست؛ پیش‌فرض قطعه‌ی اول */
      var known = tracks.some(function (t) { return t.src === data.music; }) || data.music === "none";
      if (!known) data.music = tracks.length ? tracks[0].src : null;
      tracks.concat([{ id: "none", name: "بدون موزیک", mood: "صفحه‌ی آگهی بی‌صدا باز می‌شود", src: "none" }]).forEach(function (t) {
        var row = el("div", "music-row" + (data.music === t.src ? " is-on" : ""));
        var play = el("button", "music-play", t.src === "none" ? SogIcon("soundOff", 18) : SogIcon("play", 18));
        play.type = "button";
        if (t.src === "none") play.disabled = true;
        play.setAttribute("aria-label", "پخش " + t.name);
        play.addEventListener("click", function (e) {
          e.stopPropagation();
          var same = previewBtn === play;
          stopPreview();
          if (same) return;
          preview = new Audio(t.src); preview.volume = 0.8;
          preview.play().catch(function () {});
          preview.addEventListener("ended", stopPreview);
          previewBtn = play; play.classList.add("is-playing"); play.innerHTML = '<span class="sog-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
          play.setAttribute("aria-label", "توقف " + t.name);
        });
        var info = el("div", "music-info", "<b>" + esc(t.name) + "</b><small>" + esc(t.mood) + "</small>");
        var pick = el("span", "music-radio");
        row.appendChild(play); row.appendChild(info); row.appendChild(pick);
        row.addEventListener("click", function () {
          data.music = t.src;
          Array.prototype.forEach.call(box.children, function (n) { n.classList.toggle("is-on", n === row); });
        });
        box.appendChild(row);
      });
    };
    if (MUSIC) paint();
    else {
      box.appendChild(el("p", "field-hint", "در حال بارگذاری…"));
      fetch("data/music.json").then(function (r) { return r.json(); }).then(function (j) { MUSIC = j.tracks || []; paint(); })
        .catch(function () { box.innerHTML = '<p class="field-hint">فهرست موزیک بارگذاری نشد.</p>'; });
    }
    return box;
  }

  /* شهر یا روستا: انتخاب از تقسیمات کشوری (place-picker.js).
     data.city همیشه نام شهر (یا شهرستانِ روستا) است تا فیلتر شهرها در صفحه‌ی اصلی کار کند. */
  /* opts.get/opts.set: برای فیلدهای دیگر مثل زادگاه؛ بدون آن، شهر محل سکونت */
  function placeInput(opts) {
    opts = opts || {};
    var b = el("button", "place-btn"); b.type = "button";
    function paint() {
      var lbl = opts.get ? opts.get()
        : (data.place && window.SogPlacePicker ? SogPlacePicker.label(data.place) : (data.city || ""));
      b.innerHTML = '<span class="pb-ico">' + SogIcon("pin", 18) + "</span>" +
        '<span class="pb-text' + (lbl ? "" : " is-empty") + '">' + esc(lbl || "انتخاب شهر یا روستا") + "</span>" +
        '<span class="pb-chev">' + SogIcon("chevron", 18) + "</span>";
      b.classList.toggle("has-value", !!lbl);
      paintFix();
    }
    /* نام در بانک غلط نوشته شده؟ همین‌جا درست و در فهرست هم ذخیره می‌شود */
    var fix = el("div", "place-fix");
    function current() { return opts.place ? opts.place() : data.place; }
    function assign(pl) {
      if (opts.set) { opts.set(pl); return; }
      data.place = pl;
      data.city = pl.type === "city" ? pl.name : pl.county;
      data.province = pl.province;
    }
    function paintFix() {
      var pl = current(); fix.innerHTML = ""; fix.hidden = !(pl && pl.name && window.SogPlacePicker);
      if (fix.hidden) return;
      var what = pl.type === "village" ? "روستا" : "شهر";
      var ask = el("button", "place-fix-btn", SogIcon("pencil", 15) + "<span>نام " + what + " اشتباه است؟ اصلاح کنید</span>"); ask.type = "button";
      ask.addEventListener("click", function () {
        fix.innerHTML = "";
        var inp = el("input", "pp-own-in"); inp.value = pl.name; inp.maxLength = 60; inp.setAttribute("aria-label", "نام درست " + what);
        var ok = el("button", "pp-own-ok", "ذخیره"), no = el("button", "place-fix-no", "انصراف"); ok.type = no.type = "button";
        function save() {
          var v = inp.value.replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/\s+/g, " ").trim();
          if (v.length < 2 || !/^[\u0600-\u06FF\u200c\s()\-،]+$/.test(v)) { toast("نام " + what + " را درست و فارسی بنویسید."); inp.focus(); return; }
          if (v === pl.name) { paintFix(); return; }
          assign(SogPlacePicker.rename(pl, v)); paint();
          toast("نام " + what + " به «" + v + "» اصلاح و ذخیره شد.");
        }
        ok.addEventListener("click", save); no.addEventListener("click", paintFix);
        inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); save(); } });
        fix.appendChild(inp); fix.appendChild(ok); fix.appendChild(no);
        inp.focus();
      });
      fix.appendChild(ask);
    }
    b.addEventListener("click", function () {
      if (!window.SogPlacePicker) return;
      SogPlacePicker.open({ onPick: function (pl) {
        assign(pl); paint();
      } });
    });
    /* ضربدر داخل فیلد: انتخاب شهر را یک‌جا پاک می‌کند */
    var wrap = el("div", "place-wrap");
    var x = el("button", "fc-x", '<i><svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></i>');
    x.type = "button"; x.setAttribute("aria-label", "پاک کردن شهر");
    x.addEventListener("click", function () {
      if (opts.set) opts.set(null);
      else { data.place = null; data.city = ""; data.province = ""; }
      paint();
    });
    wrap.appendChild(b); wrap.appendChild(x);
    var outer = el("div"); outer.appendChild(wrap); outer.appendChild(fix);
    paint();
    return outer;
  }

  /* دو فیلد کنار هم در یک ردیف */
  function fieldRow(a, b) {
    var row = el("div", "field-row");
    row.appendChild(a); row.appendChild(b);
    return row;
  }

  function textInput(key, placeholder, opts) {
    opts = opts || {};
    var i = document.createElement(opts.tag || "input");
    if (opts.tag !== "textarea") i.type = opts.type || "text";
    i.placeholder = placeholder;
    if (opts.rows) i.rows = opts.rows;
    if (opts.max) i.maxLength = opts.max;
    if (opts.inputmode) i.setAttribute("inputmode", opts.inputmode);
    i.value = opts.get ? (opts.get() || "") : (data[key] || "");
    i.addEventListener("input", function () {
      if (opts.set) opts.set(i.value); else data[key] = i.value;
      if (opts.max && i.parentNode) {
        var c = i.parentNode.querySelector(".char-count");
        if (c) c.textContent = faNum(opts.max - i.value.length);
      }
    });
    /* شمارنده‌ی کاراکتر فقط برای متن‌های بلند معنی دارد، نه فیلدهای کوتاه مثل کد ملی */
    if (!opts.max || opts.tag !== "textarea") return i;
    var wrap = el("div", "ta-wrap");
    wrap.appendChild(i);
    wrap.appendChild(el("span", "char-count", faNum(opts.max - (i.value.length || 0))));
    return wrap;
  }

  /* سن کامل بین دو تاریخ شمسی: «۸۵ سال»، برای کمتر از یک سال «۷ ماه» یا «۱۲ روز».
     null = هنوز قابل محاسبه نیست (تولد همان روز درگذشت/پیش‌فرض)، false = تولد بعد از درگذشت */
  function calcAge(b, d) {
    if (!b || !d || !b.y || !d.y) return null;
    var bn = b.y * 10000 + b.m * 100 + b.d, dn = d.y * 10000 + d.m * 100 + d.d;
    if (bn > dn) return false;
    if (bn === dn) return null;
    var years = d.y - b.y - ((d.m * 100 + d.d) < (b.m * 100 + b.d) ? 1 : 0);
    if (years >= 1) return faNum(years) + " سال";
    var months = (d.y - b.y) * 12 + (d.m - b.m) - (d.d < b.d ? 1 : 0);
    if (months >= 1) return faNum(months) + " ماه";
    var g1 = SogUtil.jalaliToGregorian(b.y, b.m, b.d), g2 = SogUtil.jalaliToGregorian(d.y, d.m, d.d);
    var days = Math.round((Date.UTC(g2.y, g2.m - 1, g2.d) - Date.UTC(g1.y, g1.m - 1, g1.d)) / 86400000);
    return faNum(days) + " روز";
  }

  /* کادر تاریخ شمسی (و در صورت نیاز ساعت) */
  function dateBox(getter, setter, withTime, minuteStep) {
    var box = el("div", "datetime-box");
    var prev = el("p", "dt-preview");
    var row = el("div", "date-row");
    var day = document.createElement("select"), mon = document.createElement("select"), yr = document.createElement("select");
    day.className = "sel-day"; mon.className = "sel-month"; yr.className = "sel-year";
    MONTHS.forEach(function (m, i) { mon.appendChild(new Option(m, i + 1)); });
    for (var y = TODAY.y + 1; y >= TODAY.y - 100; y--) yr.appendChild(new Option(faNum(y), y));
    row.appendChild(day); row.appendChild(mon); row.appendChild(yr);
    box.appendChild(prev); box.appendChild(row);

    var hour, min;
    if (withTime) {
      var trow = el("div", "time-row");
      hour = document.createElement("select"); hour.className = "sel-hour";
      for (var h = 0; h <= 23; h++) hour.appendChild(new Option(pad2(h), h));
      min = document.createElement("select"); min.className = "sel-minute";
      for (var m2 = 0; m2 < 60; m2 += (minuteStep || 5)) min.appendChild(new Option(pad2(m2), m2));
      /* در چیدمان راست‌چین، دقیقه سمت راست و ساعت سمت چپ می‌نشیند */
      trow.appendChild(min); trow.appendChild(el("span", "dt-colon", ":")); trow.appendChild(hour);
      box.appendChild(trow);
    }

    var cur = getter() || { y: TODAY.y, m: TODAY.m, d: TODAY.d, h: 16, i: 0 };
    yr.value = cur.y; mon.value = cur.m;

    function fillDays() {
      var len = SogUtil.jalaliMonthLength(+yr.value, +mon.value);
      var want = Math.min(+day.value || cur.d, len);
      day.innerHTML = "";
      for (var d = 1; d <= len; d++) day.appendChild(new Option(faNum(d), d));
      day.value = want;
    }
    fillDays();
    if (withTime) { hour.value = cur.h == null ? 16 : cur.h; min.value = cur.i || 0; }

    function sync() {
      var v = { y: +yr.value, m: +mon.value, d: +day.value };
      if (withTime) { v.h = +hour.value; v.i = +min.value; }
      var txt = SogUtil.jalaliWeekday(v.y, v.m, v.d) + " " + faNum(v.d) + " " + MONTHS[v.m - 1] + " " + faNum(v.y);
      if (withTime) txt += " ساعت " + pad2(v.h) + ":" + pad2(v.i);
      prev.textContent = txt;
      setter(v);
    }
    [day, mon, yr].concat(withTime ? [hour, min] : []).forEach(function (s) {
      s.addEventListener("change", function () {
        if (s === mon || s === yr) fillDays();
        sync();
      });
    });
    sync();
    return box;
  }

  /* انتخاب تصویر با برش */
  function photoSlot(index, label) {
    var box = el("label", "photo-slot" + (data.photos[index] ? " has-img" : ""));
    function paint() {
      box.innerHTML = "";
      box.className = "photo-slot" + (data.photos[index] ? " has-img" : "");
      if (data.photos[index]) {
        var img = el("img"); img.src = data.photos[index]; img.alt = "";
        box.appendChild(img);
        var rm = el("button", "slot-x", "×"); rm.type = "button";
        rm.addEventListener("click", function (e) {
          e.preventDefault(); e.stopPropagation();
          data.photos[index] = null; paint();
        });
        box.appendChild(rm);
      } else {
        box.appendChild(el("span", "slot-txt",
          '' + SogIcon("camera", 18) + ' ' + esc(label)));
      }
      var inp = document.createElement("input");
      inp.type = "file"; inp.accept = "image/*"; inp.hidden = true;
      inp.addEventListener("change", function () {
        var f = inp.files && inp.files[0]; if (!f) return;
        openCropper(f, function (url) { data.photos[index] = url; paint(); });
        inp.value = "";
      });
      box.appendChild(inp);
    }
    paint();
    return box;
  }

  /* چند تصویر برای هر مراسم */
  function multiPhotos(ev, max, note) {
    var wrap = el("div", "multi-photos");
    if (note) wrap.appendChild(el("p", "field-hint", esc(note)));
    var thumbs = el("div", "bio-thumbs");
    function paint() {
      thumbs.innerHTML = "";
      (ev.photos || []).forEach(function (src, i) {
        var th = el("div", "bio-thumb"); th.style.backgroundImage = 'url("' + src + '")';
        var x = el("button", "bio-thumb-x", "×"); x.type = "button";
        x.setAttribute("aria-label", "حذف تصویر");
        x.addEventListener("click", function () { ev.photos.splice(i, 1); paint(); });
        var ed = el("button", "bio-thumb-edit", SogIcon("pencil", 14));
        ed.type = "button";
        ed.setAttribute("aria-label", "ویرایش تصویر");
        ed.addEventListener("click", function () {
          openCropperSrc(src, function (out) { ev.photos[i] = out; paint(); });
        });
        th.appendChild(x); th.appendChild(ed); thumbs.appendChild(th);
      });
      btn.hidden = (ev.photos || []).length >= max;
    }
    var btn = el("label", "pick-btn", "انتخاب تصاویر مراسم ( " + faNum(max) + " تصویر )");
    var inp = document.createElement("input");
    inp.type = "file"; inp.accept = "image/png,image/jpeg"; inp.multiple = true; inp.hidden = true;
    inp.addEventListener("change", function () {
      cropQueue(inp.files, function (out) {
        ev.photos = ev.photos || []; ev.photos.push(out); paint();
      }, function () { return (ev.photos || []).length < max; });
      inp.value = "";
    });
    btn.appendChild(inp);
    wrap.appendChild(thumbs); wrap.appendChild(btn);
    paint();
    return wrap;
  }

  /* تصاویر زندگی‌نامه — چیدمان ثابت و یکسان برای همه (یک ستونه) */
  function bioPhotosField() {
    var box = el("div", "bio-field");

    /* پیش‌نمایش تصاویر */
    var preview = el("div", "bio-preview");
    function paint() {
      data.bio_layout = "one";
      preview.className = "bio-preview lay-one";
      preview.innerHTML = "";
      data.bio_photos.forEach(function (src, i) {
        var cell = el("div", "bp-cell");
        cell.style.backgroundImage = 'url("' + src + '")';
        var x = el("button", "bio-thumb-x", "×"); x.type = "button";
        x.setAttribute("aria-label", "حذف تصویر");
        x.addEventListener("click", function () { data.bio_photos.splice(i, 1); paint(); });
        var ed = el("button", "bio-thumb-edit", SogIcon("pencil", 14));
        ed.type = "button";
        ed.setAttribute("aria-label", "ویرایش تصویر");
        ed.addEventListener("click", function () {
          openCropperSrc(src, function (out) { data.bio_photos[i] = out; paint(); });
        });
        cell.appendChild(x); cell.appendChild(ed);
        preview.appendChild(cell);
      });
      if (!data.bio_photos.length) preview.appendChild(el("p", "field-hint", "هنوز تصویری اضافه نشده است."));
    }

    var add = el("label", "pick-btn", "افزودن تصویر به زندگی‌نامه");
    var inp = document.createElement("input");
    inp.type = "file"; inp.accept = "image/png,image/jpeg"; inp.multiple = true; inp.hidden = true;
    inp.addEventListener("change", function () {
      cropQueue(inp.files, function (out) { data.bio_photos.push(out); paint(); });
      inp.value = "";
    });
    add.appendChild(inp);

    box.appendChild(preview);
    box.appendChild(add);
    paint();
    return box;
  }

  /* انتخاب موقعیت روی نقشه */
  /* آدرس از روی موقعیت نوشته می‌شود؛ متنی که خود کاربر نوشته بدون اجازه عوض نمی‌شود.
     area: کادر آدرس، say: خط وضعیت، st: { address, addr_auto } */
  function autoAddress(pos, area, say, st) {
    say("موقعیت ثبت شد ✓ در حال نوشتن آدرس…");
    return SogGeo.address(pos.lat, pos.lng).then(function (t) {
      if (!t) throw new Error("empty");
      function put() {
        area.value = t.slice(0, 250); st.addr_auto = area.value;
        area.dispatchEvent(new Event("input", { bubbles: true }));
        say("موقعیت ثبت شد ✓ آدرس نوشته شد؛ اگر لازم است کاملش کنید.");
      }
      var now = area.value.trim();
      if (!now || now === st.addr_auto) { put(); return; }
      say("موقعیت ثبت شد ✓ آدرس نقشه: " + t, "جایگزین آدرس من شود", put);
    }).catch(function () { say("موقعیت ثبت شد ✓ آدرسش پیدا نشد؛ لطفاً خودتان بنویسید."); });
  }
  function statusLine(node) {
    return function (text, action, fn) {
      node.textContent = text;
      if (!action) return;
      var b = el("button", "map-status-act", action); b.type = "button"; b.addEventListener("click", fn);
      node.appendChild(b);
    };
  }
  /* لینک نقشه: اگر مختصات دارد، آدرس از رویش نوشته می‌شود */
  function watchLink(link, area, say, st, onPos) {
    var last = "";
    link.addEventListener("input", function () {
      var v = link.value.trim();
      if (v === last) return; last = v;
      if (!v) { say(""); return; }
      var pos = SogGeo.parse(v);
      if (pos) { if (onPos) onPos(pos); autoAddress(pos, area, say, st); }
      else if (/^https?:|\.\w{2,}\//.test(v)) say("لینک ثبت شد ✓ از لینک کوتاه نمی‌شود آدرس خواند؛ آدرس را خودتان بنویسید.");
    });
  }
  function locationFields(ev, name) {
    var box = el("div");
    var addr = textInput(null, "آدرس مراسم " + name + " را بنویسید", {
      tag: "textarea", rows: 3, max: 250,
      get: function () { return ev.address; }, set: function (v) { ev.address = v; }
    });
    box.appendChild(field("موقعیت مراسم " + name + " در نقشه", false, mapPicker(ev, addr.querySelector("textarea"))));
    box.appendChild(field("آدرس مراسم " + name, true, addr, "با ثبت موقعیت، آدرس خودکار نوشته می‌شود و قابل ویرایش است."));
    return box;
  }
  function mapPicker(ev, area) {
    var box = el("div", "map-pick");
    var map = el("div", "loc-map");
    map.style.backgroundImage = "url('assets/img/map.svg')";
    var status = el("p", "map-status", ev.lat ? "موقعیت ثبت شد" : "موقعیت دقیق آرامگاه را در نقشه انتخاب کنید");
    status.setAttribute("role", "status");
    var say = statusLine(status);
    var btn = el("button", "map-btn", "استفاده از موقعیت فعلی من"); btn.type = "button";
    btn.addEventListener("click", function () {
      if (!navigator.geolocation) { status.textContent = "دستگاه شما موقعیت‌یابی ندارد."; return; }
      status.textContent = "در حال یافتن موقعیت…";
      navigator.geolocation.getCurrentPosition(function (pos) {
        ev.lat = pos.coords.latitude; ev.lng = pos.coords.longitude;
        autoAddress(ev, area, say, ev);
      }, function (err) {
        status.textContent = err && err.code === 1 ? "دسترسی به موقعیت داده نشد؛ می‌توانید لینک نقشه را بگذارید."
          : "موقعیت پیدا نشد؛ GPS گوشی را روشن کنید یا لینک نقشه را بگذارید.";
      }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    });
    var link = textInput(null, "یا لینک موقعیت از گوگل‌مپ / نشان را اینجا بگذارید", {
      get: function () { return ev.map_link; },
      set: function (v) { ev.map_link = v; }
    });
    watchLink(link, area, say, ev, function (p) { ev.lat = p.lat; ev.lng = p.lng; });
    box.appendChild(map); box.appendChild(status); box.appendChild(btn); box.appendChild(link);
    return box;
  }

  /* ---------- ساخت مرحله‌ها ---------- */
  /* مکان جداگانه‌ی آقایان / بانوان: با تیک هرکدام، کادر آدرس و لینک نقشه‌اش باز می‌شود */
  function sepPlaces(ev, name) {
    ev.sep = ev.sep || {};
    var wrap = el("div", "sep-places");
    var grid = el("div", "check-grid");
    var boxes = el("div", "sep-boxes");
    [["men", "آقایان"], ["women", "بانوان"]].forEach(function (g) {
      var st = ev.sep[g[0]] = ev.sep[g[0]] || { on: false, address: "", map_link: "" };
      var chip = el("button", "check-chip" + (st.on ? " is-checked" : ""));
      chip.type = "button";
      chip.innerHTML = '<span class="lbl">مکان ' + g[1] + '</span><span class="box">✓</span>';
      var box = el("div", "sep-box");
      box.hidden = !st.on;
      box.appendChild(el("div", "sep-title", "مکان مراسم " + esc(name) + " — " + g[1]));
      box.appendChild(textInput(null, "آدرس محل " + g[1] + " (مثلاً: حسینیه‌ی …، خیابان …)", {
        tag: "textarea", rows: 2, max: 250,
        get: function () { return st.address; }, set: function (v) { st.address = v; }
      }));
      var link = textInput(null, "لینک موقعیت در نقشه (اختیاری)", {
        get: function () { return st.map_link; }, set: function (v) { st.map_link = v; }
      });
      link.setAttribute("dir", "ltr");
      box.appendChild(link);
      var note = el("p", "map-status sep-status"); note.setAttribute("role", "status");
      box.appendChild(note);
      watchLink(link, box.querySelector("textarea"), statusLine(note), st);
      chip.addEventListener("click", function () {
        st.on = !st.on;
        chip.classList.toggle("is-checked", st.on);
        box.hidden = !st.on;
        if (st.on) { var t = box.querySelector("textarea"); if (t) t.focus(); }
      });
      grid.appendChild(chip);
      boxes.appendChild(box);
    });
    wrap.appendChild(grid); wrap.appendChild(boxes);
    return wrap;
  }

  function ceremonyInstances() {
    var out = [];
    CEREMONIES.forEach(function (c) {
      var n = data.picked[c.key] || 0;
      if (!n) return;
      if (!c.multi) n = 1;
      for (var i = 1; i <= n; i++) {
        var key = c.multi && n > 1 ? c.key + "#" + i : c.key;
        if (!data.events[key]) data.events[key] = { photos: [], notes: [] };
        out.push({ id: key, name: c.name + (c.multi && n > 1 ? " (" + faNum(i) + ")" : "") });
      }
    });
    return out;
  }

  function buildSteps() {
    var steps = [];

    /* ۰) انتخاب نوع ثبت */
    if (!data.mode) {
      steps.push({ title: "نوع ثبت", build: buildModePicker });
      return steps;
    }

    /* مسیر سریع: همه‌چیز در یک مرحله */
    if (data.mode === "quick") {
      steps.push({ title: "ثبت سریع اطلاعیه سوگ", build: buildQuickPanel });
      return steps;
    }

    /* سوگ سال‌های گذشته: دو مرحله‌ی کوتاه که هرکدام بدون اسکرول در صفحه جا می‌شود */
    if (data.mode === "past") {
      steps.push({ title: "مشخصات درگذشته", build: buildPastPanel, check: leadError });
      steps.push({ title: "آرامگاه و ثبت‌کننده", build: buildPastPanel2 });
      return steps;
    }

    /* ۱) تصویر و نام */
    steps.push({ title: "مشخصات درگذشته", build: function () {
      var p = el("section", "reg-panel");
      var slots = el("div", "photo-slots");
      slots.appendChild(photoSlot(0, "انتخاب تصویر ( تصویر اصلی )"));
      slots.appendChild(photoSlot(1, "انتخاب تصویر"));
      slots.appendChild(photoSlot(2, "انتخاب تصویر"));
      p.appendChild(field("تصویر درگذشته", true, slots));
      p.appendChild(field("نام و نام خانوادگی درگذشته", true, textInput("name", "نام و نام خانوادگی درگذشته را وارد کنید")));
      p.appendChild(martyrField());
      p.appendChild(field("شرح کوتاه از درگذشته", false, textInput("brief", "مثال : پدری دلسوز / مادری مهربان / …")));
      return p;
    }});

    /* ۲) تاریخ‌ها و مکان */
    steps.push({ title: "تاریخ‌ها و زادگاه", build: function () {
      var p = el("section", "reg-panel");
      /* سن از روی تاریخ تولد و درگذشت خودکار پر می‌شود (قابل ویرایش دستی) */
      var ageInp = textInput("age", "مثال : ۸۵ سال");
      var ageHint = el("p", "age-hint");
      function autoAge() {
        var r = calcAge(data.birth, data.death);
        ageInp.classList.toggle("is-invalid", r === false);
        if (r === false) { ageHint.textContent = "تاریخ تولد نمی‌تواند بعد از تاریخ درگذشت باشد."; ageHint.className = "age-hint is-err"; return; }
        if (r == null) { ageHint.textContent = ""; return; }
        data.age = r; ageInp.value = r;
        ageHint.textContent = "به‌صورت خودکار از تاریخ تولد و درگذشت محاسبه شد.";
        ageHint.className = "age-hint";
      }
      p.appendChild(field("تاریخ تولد", true, dateBox(function () { return data.birth; }, function (v) { data.birth = v; autoAge(); })));
      p.appendChild(field("تاریخ درگذشت", true, dateBox(function () { return data.death; }, function (v) { data.death = v; autoAge(); })));
      var ageWrap = el("div", "age-wrap");
      ageWrap.appendChild(ageInp); ageWrap.appendChild(ageHint);
      p.appendChild(field("سن درگذشته", true, ageWrap));
      autoAge();
      /* زادگاه هم مثل شهر محل سکونت از فهرست شهر و روستا انتخاب می‌شود */
      p.appendChild(field("زادگاه", false, placeInput({
        get: function () {
          return data.birth_place && window.SogPlacePicker ? SogPlacePicker.label(data.birth_place) : (data.birthplace || "");
        },
        place: function () { return data.birth_place; },
        set: function (pl) {
          data.birth_place = pl;
          data.birthplace = !pl ? "" : window.SogPlacePicker ? SogPlacePicker.label(pl) : pl.name;
        }
      })));
      p.appendChild(field("شهر محل سکونت", false, placeInput()));
      return p;
    }});

    /* ۳) خانواده */
    steps.push({ title: "خانواده و طایفه", build: function () {
      var p = el("section", "reg-panel");
      p.appendChild(field("نام پدر", false, textInput("father", "فقط نام پدر نوشته شود")));
      /* طایفه و ایل کنار هم، در دو ستون */
      p.appendChild(fieldRow(
        field("نام طایفه پدری", true, textInput("father_tayefe", "فقط نام طایفه")),
        field("نام ایل پدری", false, textInput("father_il", "فقط نام ایل"))
      ));
      p.appendChild(field("نام مادر", true, textInput("mother", "نام و نام خانوادگی یا فقط نام خانوادگی نوشته شود")));
      p.appendChild(fieldRow(
        field("نام طایفه مادری", true, textInput("mother_tayefe", "فقط نام طایفه")),
        field("نام ایل مادری", false, textInput("mother_il", "فقط نام ایل"))
      ));
      p.appendChild(el("p", "field-hint", "نام طایفه و ایل را بدون توصیفات اضافه بنویسید."));
      return p;
    }});

    /* ۴) انتخاب مراسم */
    steps.push({ title: "انتخاب مراسم", rebuild: true, build: function () {
      var p = el("section", "reg-panel");
      p.appendChild(el("p", "panel-sub", "مراسمات انتخاب‌شده را در صفحه‌های بعدی تکمیل کنید"));
      var list = el("div", "cer-list");
      /* از گروه سوم/هفتم/ختم فقط یک گزینه انتخاب می‌شود */
      var painters = [];
      CEREMONIES.forEach(function (c) {
        var row = el("div", "cer-row" + (data.picked[c.key] ? " is-on" : ""));
        var chk = el("button", "cer-check"); chk.type = "button";
        chk.setAttribute("aria-pressed", data.picked[c.key] ? "true" : "false");
        chk.innerHTML = '<span class="box">✓</span><span class="lbl">' + esc(c.name) +
          (c.note ? ' <span class="lbl-note">(' + esc(c.note) + ")</span>" : "") + "</span>";
        var count = null, num = null;
        if (c.multi) {
          /* فقط بزرگداشت می‌تواند چند نوبت داشته باشد */
          count = el("div", "cer-count");
          var minus = el("button", "cc-btn", "−"); minus.type = "button";
          num = el("span", "cc-num", faNum(data.picked[c.key] || 1) + " مراسم");
          var plus = el("button", "cc-btn", "+"); plus.type = "button";
          count.appendChild(minus); count.appendChild(num); count.appendChild(plus);
          plus.addEventListener("click", function () {
            data.picked[c.key] = Math.min(5, (data.picked[c.key] || 0) + 1);
            paintRow(); refreshSteps();
          });
          minus.addEventListener("click", function () {
            if (!data.picked[c.key]) return;
            if (data.picked[c.key] <= 1) delete data.picked[c.key];
            else data.picked[c.key]--;
            paintRow(); refreshSteps();
          });
        }

        function paintRow() {
          var on = !!data.picked[c.key];
          row.classList.toggle("is-on", on);
          chk.setAttribute("aria-pressed", on ? "true" : "false");
          if (count) {
            num.textContent = faNum(data.picked[c.key] || 1) + " مراسم";
            count.classList.toggle("is-off", !on);
          }
        }

        chk.addEventListener("click", function () {
          if (data.picked[c.key]) delete data.picked[c.key];
          else {
            if (c.group) CEREMONIES.forEach(function (o) {
              if (o.group === c.group && o.key !== c.key) delete data.picked[o.key];
            });
            data.picked[c.key] = 1;
          }
          painters.forEach(function (fn) { fn(); }); refreshSteps();
        });
        row.appendChild(chk);
        if (count) row.appendChild(count);
        painters.push(paintRow);
        paintRow();
        list.appendChild(row);
      });
      p.appendChild(list);
      return p;
    }});

    /* ۵) دو صفحه برای هر مراسم انتخاب‌شده */
    ceremonyInstances().forEach(function (ins) {
      var ev = data.events[ins.id];

      steps.push({ title: "مراسم " + ins.name, build: function () {
        var p = el("section", "reg-panel");
        p.appendChild(field("تاریخ و ساعت مراسم " + ins.name, true,
          dateBox(function () { return ev.when; }, function (v) { ev.when = v; }, true)));
        /* چهلم و سالگرد معمولاً سر همان آرامگاه است: مکان خاکسپاری خودکار استفاده می‌شود */
        var burial = data.events.tashi;
        var base = String(ins.id).split("#")[0];
        var canReuse = (base === "chehelom" || base === "salgard") && burial && (burial.address || burial.lat || burial.map_link);
        var locFields = locationFields(ev, ins.name);
        if (canReuse) {
          if (ev.same_burial == null) ev.same_burial = true;
          var copyBurial = function () { ev.address = burial.address || ""; ev.lat = burial.lat; ev.lng = burial.lng; ev.map_link = burial.map_link || ""; };
          var card = el("div", "same-burial");
          var paintSame = function () {
            if (ev.same_burial) copyBurial();
            card.innerHTML = ev.same_burial
              ? '<b>مکان مراسم: همان آرامگاه (محل خاکسپاری)</b><span>' + esc(burial.address || "موقعیت ثبت‌شده در نقشه") + "</span>"
              : "<b>مکان مراسم با محل خاکسپاری فرق دارد</b><span>موقعیت و آدرس را پایین وارد کنید.</span>";
            var t = el("button", "same-burial-btn", ev.same_burial ? "مکان دیگری است" : "همان محل خاکسپاری");
            t.type = "button";
            t.addEventListener("click", function () {
              ev.same_burial = !ev.same_burial;
              if (!ev.same_burial) { ev.address = ""; ev.lat = null; ev.lng = null; ev.map_link = ""; }
              var nf = locationFields(ev, ins.name);
              locFields.replaceWith(nf); locFields = nf;
              locFields.hidden = ev.same_burial;
              paintSame();
            });
            card.appendChild(t);
          };
          paintSame();
          locFields.hidden = ev.same_burial;
          p.appendChild(card);
        }
        p.appendChild(locFields);
        p.appendChild(field("مکان جداگانه آقایان و بانوان", false, sepPlaces(ev, ins.name),
          "اگر محل آقایان یا بانوان جداست، تیک بزنید تا آدرس آن را وارد کنید."));
        return p;
      }});

      steps.push({ title: "توضیحات " + ins.name, build: function () {
        var p = el("section", "reg-panel");
        p.appendChild(field("توضیحات مراسم " + ins.name, false, textInput(null,
          "در این قسمت توضیحات تکمیلی درباره‌ی نحوه‌ی برگزاری، امکانات و شرایط مهیاشده‌ی مراسم را بنویسید …", {
            tag: "textarea", rows: 5, max: 500,
            get: function () { return ev.desc; }, set: function (v) { ev.desc = v; }
          })));

        var grid = el("div", "check-grid");
        /* خاکسپاری فقط یک گزینه دارد: «وسیله رفت و آمد» */
        var noteList = /خاکسپاری/.test(ins.name) ? BURIAL_NOTES : NOTES;
        ev.notes = ev.notes.filter(function (n) { return noteList.indexOf(n) !== -1; });
        noteList.forEach(function (n) {
          var chip = el("button", "check-chip" + (ev.notes.indexOf(n) !== -1 ? " is-checked" : ""));
          chip.type = "button";
          chip.innerHTML = '<span class="lbl">' + esc(n) + '</span><span class="box">✓</span>';
          chip.addEventListener("click", function () {
            var i = ev.notes.indexOf(n);
            if (i === -1) ev.notes.push(n); else ev.notes.splice(i, 1);
            chip.classList.toggle("is-checked", i === -1);
          });
          grid.appendChild(chip);
        });
        p.appendChild(field("نکات مراسم", false, grid));
        return p;
      }});
    });

    /* ۶) زندگی‌نامه و موزیک */
    steps.push({ title: "زندگی‌نامه و موزیک", build: function () {
      var p = el("section", "reg-panel");
      p.appendChild(field("زندگی‌نامه", false, textInput("bio", "زندگی‌نامه و شرح زندگی درگذشته…", { tag: "textarea", rows: 7, max: 2000 })));
      p.appendChild(field("تصاویر زندگی‌نامه", false, bioPhotosField()));
      p.appendChild(field("اینستاگرام درگذشته", false,
        textInput("bio_instagram", "نشانی یا شناسه‌ی اینستاگرام (اختیاری)"),
        "اگر صفحه‌ی اینستاگرام داشتند، اینجا بنویسید تا در زندگی‌نامه نمایش داده شود."));
      p.appendChild(field("موزیک صفحه‌ی آگهی", false, musicPicker(),
        "قطعه‌ها را گوش دهید و یکی را انتخاب کنید؛ با باز شدن صفحه‌ی آگهی آرام پخش می‌شود."));
      return p;
    }});

    /* ۷) ارتباط */
    steps.push({ title: "ارتباط با شما", build: function () {
      var p = el("section", "reg-panel");
      p.appendChild(el("p", "panel-sub", "برای ارتباط با شما شماره تلفن و کانال‌های ارتباطی مجازی خود را وارد کنید …"));
      p.appendChild(applicantField());
      p.appendChild(field("موبایل", true, textInput("phone", "۰۹۱۲۳۴۵۶۷۸۹", { type: "tel", inputmode: "tel" })));
      if (!MELLI_DONE) p.appendChild(field("کد ملی ثبت‌کننده", true,
        textInput("melli", "کد ملی ۱۰ رقمی ثبت‌کننده‌ی آگهی", { type: "tel", inputmode: "numeric", max: 10 }),
        "برای جلوگیری از ثبت آگهی جعلی، کد ملی ثبت‌کننده لازم است و در آگهی نمایش داده نمی‌شود."));
      /* برای هر پیام‌رسان انتخاب‌شده، کاربر می‌تواند لینک/شناسه بدهد؛
         اگر خالی بماند، همان شماره‌ی موبایل به‌صورت پیش‌فرض استفاده می‌شود. */
      var wrap = el("div");
      var grid = el("div", "check-grid");
      var links = el("div", "msg-links");

      function paintLinks() {
        links.innerHTML = "";
        if (!data.messengers.length) return;
        data.messengers.forEach(function (m) {
          var row = el("div", "msg-link");
          row.appendChild(el("span", "msg-link-name", esc(m)));
          var ph = m === "واتساپ" || m === "بله" ? "شماره یا لینک " + m : "آیدی یا لینک " + m;
          var inp = textInput(null, ph, {
            get: function () { return data.messenger_links[m]; },
            set: function (v) { data.messenger_links[m] = v; }
          });
          inp.setAttribute("dir", "ltr");
          function setVal(v) {
            inp.value = String(v || "").trim();
            data.messenger_links[m] = inp.value;
          }
          inp.addEventListener("blur", function () { setVal(inp.value.replace(/\s+/g, "")); });
          var box = el("div", "msg-link-box");
          box.appendChild(inp);
          /* دکمه‌های سریع: چسباندن لینکِ کپی‌شده، یا همان شماره‌ی موبایل */
          var quick = el("div", "msg-quick");
          if (navigator.clipboard && navigator.clipboard.readText) {
            var paste = el("button", "msg-q", "چسباندن لینک"); paste.type = "button";
            paste.addEventListener("click", function () {
              navigator.clipboard.readText().then(function (t) {
                if (t && t.trim()) setVal(t.replace(/\s+/g, "")); else toast("چیزی کپی نشده است.");
              }).catch(function () { inp.focus(); toast("لینک را نگه دارید و «چسباندن» را بزنید."); });
            });
            quick.appendChild(paste);
          }
          var mine = el("button", "msg-q", "شماره‌ی موبایل من"); mine.type = "button";
          mine.addEventListener("click", function () {
            if (!data.phone) { toast("اول شماره‌ی موبایل را بنویسید."); return; }
            setVal(data.phone);
          });
          quick.appendChild(mine);
          var clr = el("button", "msg-q is-clear", "پاک کردن"); clr.type = "button";
          clr.addEventListener("click", function () { setVal(""); });
          quick.appendChild(clr);
          box.appendChild(quick);
          row.appendChild(box);
          links.appendChild(row);
        });
        links.appendChild(el("p", "field-hint", "اگر خالی بماند، به‌صورت پیش‌فرض از همان شماره‌ی موبایل شما استفاده می‌شود."));
      }

      MESSENGERS.forEach(function (m) {
        var chip = el("button", "check-chip" + (data.messengers.indexOf(m) !== -1 ? " is-checked" : ""));
        chip.type = "button";
        chip.innerHTML = '<span class="lbl">' + esc(m) + '</span><span class="box">✓</span>';
        chip.addEventListener("click", function () {
          var i = data.messengers.indexOf(m);
          if (i === -1) data.messengers.push(m);
          else { data.messengers.splice(i, 1); delete data.messenger_links[m]; }
          chip.classList.toggle("is-checked", i === -1);
          paintLinks();
        });
        grid.appendChild(chip);
      });
      paintLinks();
      wrap.appendChild(grid); wrap.appendChild(links);
      p.appendChild(field("پیام‌رسان‌ها", false, wrap));

      /* سپاسگزاری: متن انتخاب می‌شود و خودکار چند ساعت پس از مراسم ختم منتشر می‌شود */
      var pair = el("div", "final-pair");
      var thanksBtn = el("button", "pair-btn" + (data.thanks ? " is-on" : ""));
      thanksBtn.type = "button";
      thanksBtn.innerHTML = '<span class="pair-ico">' + SogIcon("thanks", 24) + '</span><span>متن سپاسگزاری</span>';
      pair.appendChild(thanksBtn);

      var thanksBox = el("div", "field thanks-box");   /* همان ظاهر فیلدهای دیگر */
      thanksBox.hidden = !data.thanks;
      var ta = textInput("thanks", "متن سپاسگزاری خود را بنویسید…", { tag: "textarea", rows: 4, max: 600 });
      thanksBox.appendChild(ta);
      thanksBox.appendChild(el("p", "field-hint", "یا یکی از متن‌های آماده را انتخاب کنید:"));
      var track = el("div", "ready-track");
      READY_THANKS.forEach(function (t) {
        var card = el("button", "ready-card", esc(t));
        card.type = "button";
        card.addEventListener("click", function () {
          Array.prototype.forEach.call(track.children, function (n) { n.classList.remove("is-picked"); });
          card.classList.add("is-picked");
          data.thanks = t;
          var input = thanksBox.querySelector("textarea");
          if (input) {
            input.value = t;
            var c = thanksBox.querySelector(".char-count");
            if (c) c.textContent = faNum(600 - t.length);
          }
        });
        track.appendChild(card);
      });
      thanksBox.appendChild(track);

      /* زمان انتشار خودکار متن سپاسگزاری */
      var hasKhatm = !!khatmEvent();
      var when = el("div", "thanks-when");
      when.appendChild(el("p", "field-hint", hasKhatm
        ? "متن سپاسگزاری چند ساعت پس از پایان آخرین مراسم، خودکار در آگهی نمایش داده شود؟"
        : "تاریخ مراسم هنوز مشخص نشده؛ متن سپاسگزاری پس از ثبت تاریخ، بعد از پایان مراسم نمایش داده می‌شود."));
      if (hasKhatm) {
        var dl = el("div", "check-grid");
        [1, 2, 3, 6, 12, 24].forEach(function (h) {
          var b = el("button", "check-chip" + (+data.thanks_delay === h ? " is-checked" : ""), faNum(h) + " ساعت بعد");
          b.type = "button";
          b.addEventListener("click", function () {
            data.thanks_delay = h;
            Array.prototype.forEach.call(dl.children, function (n) { n.classList.toggle("is-checked", n === b); });
          });
          dl.appendChild(b);
        });
        when.appendChild(dl);
      }
      thanksBox.appendChild(when);

      thanksBtn.addEventListener("click", function () {
        thanksBox.hidden = !thanksBox.hidden;
        thanksBtn.classList.toggle("is-on", !thanksBox.hidden);
        /* با باز شدن، صفحه تا متن‌های آماده پایین می‌رود */
        if (!thanksBox.hidden) setTimeout(function () {
          track.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 60);
      });

      p.appendChild(field("سپاسگزاری", false, pair));
      p.appendChild(thanksBox);
      return p;
    }});

    return steps;
  }

  /* ---------- انتخاب نوع ثبت ---------- */
  function buildModePicker() {
    var p = el("section", "reg-panel");

    /* when: این گزینه برای چه موقعیتی است؛ desc: چه چیزی ثبت می‌شود */
    function card(mode, title, time, when, desc, icon) {
      var b = el("button", "mode-card"); b.type = "button";
      b.innerHTML =
        '<span class="mc-top">' +
          '<span class="mc-head">' +
            '<span class="mc-title">' + esc(title) + "</span>" +
            '<span class="mc-time">' + esc(time) + "</span>" +
          "</span>" +
          '<span class="mc-ico">' + icon + "</span>" +
        "</span>" +
        '<span class="mc-when">' + esc(when) + "</span>" +
        '<span class="mc-desc">' + esc(desc) + "</span>";
      b.addEventListener("click", function () {
        data.mode = mode;
        steps = buildSteps();
        show(0);
      });
      return b;
    }

    p.appendChild(card("quick", "ثبت سریع اطلاعیه سوگ", "زمان ثبت ۳۰ ثانیه",
      "تازه درگذشته و زمان مراسم هنوز معلوم نیست",
      "فقط خبر درگذشت را منتشر و استوری کنید؛ مراسم را بعداً اضافه می‌کنید.",
      SogIcon("zap", 26)));

    p.appendChild(card("full", "ثبت کامل سوگ", "زمان ثبت ۶ دقیقه",
      "زمان و مکان مراسم مشخص است",
      "آگهی کامل با زمان و نشانی مراسم‌ها: خاکسپاری، ختم، چهلم، سالگرد و…",
      SogIcon("bookmark", 26)));

    p.appendChild(card("past", "ثبت سوگ سال‌های گذشته", "زمان ثبت ۱ دقیقه",
      "ماه‌ها یا سال‌ها پیش درگذشته است",
      "بدون مراسم؛ فقط عکس، نام، تاریخ درگذشت و شهر، برای ماندن یاد او در سوگ.",
      '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.4"/><path d="M3.5 3.8v4.6h4.6"/><path d="M12 7.6V12l3 1.9"/></svg>'));

    return p;
  }

  /* ---------- سوگ سریع: یک مرحله ---------- */
  /* عنوان «شهید / شهیده» (اختیاری)؛ در آگهی با رنگ قرمز پیش از نام می‌آید */
  function martyrField(noHint) {
    var grid = el("div", "check-grid martyr-grid");
    ["شهید", "شهیده"].forEach(function (t) {
      var b = el("button", "check-chip martyr-chip" + (data.martyr === t ? " is-checked" : ""));
      b.type = "button";
      b.innerHTML = '<span class="lbl">' + t + '</span><span class="box">✓</span>';
      b.addEventListener("click", function () {
        data.martyr = data.martyr === t ? "" : t;
        Array.prototype.forEach.call(grid.children, function (n) {
          n.classList.toggle("is-checked", n.querySelector(".lbl").textContent === data.martyr);
        });
      });
      grid.appendChild(b);
    });
    return field("شهید / شهیده", false, grid, noHint ? "" : "اگر درگذشته شهید است، یکی را انتخاب کنید.");
  }

  function buildQuickPanel() {
    var p = el("section", "reg-panel");

    var slots = el("div", "photo-slots is-lead");
    slots.appendChild(photoSlot(0, "انتخاب تصویر درگذشته"));
    p.appendChild(field("تصویر درگذشته", true, slots));

    p.appendChild(field("نام و نام خانوادگی درگذشته", true,
      textInput("name", "نام و نام خانوادگی درگذشته را وارد کنید")));
    p.appendChild(martyrField());
    p.appendChild(fieldRow(
      field("نام پدر", false, textInput("father", "نام پدر")),
      field("طایفه", false, textInput("father_tayefe", "نام طایفه"))
    ));
    p.appendChild(field("شهر یا روستا", true, placeInput()));
    /* تاریخ و ساعت درگذشت؛ پیش‌فرض: همین لحظه */
    p.appendChild(field("تاریخ و ساعت درگذشت", true, dateBox(function () {
      if (data.death) return data.death;
      var now = new Date();
      return { y: TODAY.y, m: TODAY.m, d: TODAY.d, h: now.getHours(), i: now.getMinutes() };
    }, function (v) { data.death = v; }, true, 1)));

    /* متن اطلاعیه با متن‌های آماده.
       textInput برای textareaِ دارای شمارنده، یک پوشش برمی‌گرداند نه خود فیلد. */
    var noteBox = textInput("quick_note",
      "متن اطلاعیه سوگ را وارد کنید یا از متن‌های آماده استفاده کنید",
      { tag: "textarea", rows: 4, max: 400 });
    var ta = noteBox.querySelector ? (noteBox.querySelector("textarea") || noteBox) : noteBox;
    p.appendChild(field("متن اطلاعیه", true, noteBox,
      "اگر زمان مراسم هنوز معلوم نیست، یکی از متن‌های آماده‌ی زیر را بزنید."));

    var picker = el("div", "ready-picker");
    picker.appendChild(el("p", "ready-title", "متن‌های آماده:"));
    var track = el("div", "ready-track");
    READY_QUICK.forEach(function (t) {
      var card = el("button", "ready-card", esc(t)); card.type = "button";
      if (data.quick_note === t) card.classList.add("is-picked");
      card.addEventListener("click", function () {
        Array.prototype.forEach.call(track.children, function (n) { n.classList.remove("is-picked"); });
        card.classList.add("is-picked");
        data.quick_note = t;
        ta.value = t;
        var c = noteBox.querySelector && noteBox.querySelector(".char-count");
        if (c) c.textContent = faNum(400 - t.length);
      });
      track.appendChild(card);
    });
    picker.appendChild(track);
    p.appendChild(picker);

    p.appendChild(applicantField());
    if (!MELLI_DONE) p.appendChild(field("کد ملی ثبت‌کننده", true,
      textInput("melli", "کد ملی ۱۰ رقمی ثبت‌کننده", { type: "tel", inputmode: "numeric", max: 10 }),
      "برای جلوگیری از ثبت آگهی جعلی لازم است و در آگهی نمایش داده نمی‌شود."));

    return p;
  }

  /* ---------- سوگ سال‌های گذشته: یک مرحله، فقط اطلاعات مهم ---------- */
  /* تاریخ درگذشت: سال لازم است؛ ماه و روز را اگر یادشان نیست خالی می‌گذارند */
  function pastDateBox() {
    var v = data.past_death = data.past_death || { y: 0, m: 0, d: 0 };
    var box = el("div", "datetime-box");
    var row = el("div", "date-row");
    function sel(cls, ph) {
      var s = document.createElement("select"); s.className = cls;
      s.setAttribute("aria-label", ph + " درگذشت");
      s.appendChild(new Option(ph, 0));
      return s;
    }
    var yr = sel("sel-year", "سال"), mon = sel("sel-month", "ماه"), day = sel("sel-day", "روز");
    for (var y = TODAY.y; y >= TODAY.y - 100; y--) yr.appendChild(new Option(faNum(y), y));
    MONTHS.forEach(function (m, i) { mon.appendChild(new Option(m, i + 1)); });
    function sync() {
      v.y = +yr.value; v.m = +mon.value;
      var len = v.m ? SogUtil.jalaliMonthLength(v.y || TODAY.y, v.m) : 0;
      if (!v.m || v.d > len) v.d = 0;
      while (day.options.length > 1) day.remove(1);
      for (var d = 1; d <= len; d++) day.appendChild(new Option(faNum(d), d));
      day.value = v.d; day.disabled = !v.m;
    }
    yr.value = v.y || 0; mon.value = v.m || 0;
    sync();
    yr.addEventListener("change", sync);
    mon.addEventListener("change", sync);
    day.addEventListener("change", function () { v.d = +day.value; });
    row.appendChild(yr); row.appendChild(mon); row.appendChild(day);
    box.appendChild(row);
    return box;
  }
  /* «۱۳۸۲/۰۶/۱۵»، یا «۱۳۸۲/۰۶» و «۱۳۸۲» وقتی روز یا ماه معلوم نیست */
  function pastDateText() {
    var v = data.past_death || {};
    if (!v.y) return "";
    return faNum(v.y) + (v.m ? "/" + pad2(v.m) + (v.d ? "/" + pad2(v.d) : "") : "");
  }
  function pastDateError() {
    var v = data.past_death || {};
    if (!v.y) return "سال درگذشت را انتخاب کنید.";
    if (v.y < TODAY.y) {
      if (v.y < TODAY.y - 1 || !v.m) return "";
    } else if (!v.m) return "برای درگذشت امسال، ماه را هم انتخاب کنید.";
    var g = SogUtil.jalaliToGregorian(v.y, v.m, v.d || 1);
    var days = (Date.now() - new Date(g.y, g.m - 1, g.d).getTime()) / 86400000;
    if (days < 0) return "تاریخ درگذشت نمی‌تواند در آینده باشد.";
    return days < 40 ? "این درگذشت کمتر از چهل روز پیش است؛ «ثبت سریع» یا «ثبت کامل» را انتخاب کنید." : "";
  }

  function buildPastPanel() {
    var p = el("section", "reg-panel past-panel");
    /* عکس کنار نام و شهر، تا همه در یک صفحه جا شود */
    var lead = el("div", "past-lead");
    lead.appendChild(field("تصویر", true, photoSlot(0, "انتخاب تصویر")));
    var side = el("div", "past-side");
    side.appendChild(field("نام و نام خانوادگی", true, textInput("name", "نام درگذشته")));
    side.appendChild(field("شهر یا روستا", true, placeInput()));
    lead.appendChild(side);
    p.appendChild(lead);
    p.appendChild(field("تاریخ درگذشت", true, pastDateBox(), "اگر ماه یا روز را به یاد ندارید، فقط سال کافی است."));
    p.appendChild(fieldRow(
      field("نام پدر", false, textInput("father", "نام پدر")),
      field("طایفه", false, textInput("father_tayefe", "نام طایفه"))
    ));
    return p;
  }
  function buildPastPanel2() {
    var p = el("section", "reg-panel past-panel");
    p.appendChild(field("محل آرامگاه", false, textInput("burial_place", "مثال : بهشت آباد، قطعه ۱۲", { max: 120 })));
    p.appendChild(martyrField(true));
    p.appendChild(applicantField());
    if (!MELLI_DONE) p.appendChild(field("کد ملی ثبت‌کننده", true,
      textInput("melli", "کد ملی ۱۰ رقمی؛ در آگهی نمایش داده نمی‌شود", { type: "tel", inputmode: "numeric", max: 10 })));
    return p;
  }
  /* خطای مشخصات اصلی درگذشته (ثبت سریع و سال‌های گذشته)؛ خالی = درست است */
  function leadError() {
    if (!data.photos[0]) return "تصویر درگذشته را انتخاب کنید.";
    if (String(data.name || "").trim().split(/\s+/).filter(Boolean).length < 2) return "نام و نام خانوادگی درگذشته را کامل وارد کنید.";
    var pe = data.mode === "past" ? pastDateError() : "";
    if (pe) return pe;
    return String(data.city || "").trim() ? "" : "شهر یا روستا را انتخاب کنید.";
  }

  /* ---------- ناوبری ---------- */
  var steps = buildSteps();

  var current = 0;
  var panels = document.getElementById("panels");
  SogUtil.clearable(panels);
  /* هایلایت «متن آماده» فقط وقتی می‌ماند که متن کادر همان باشد */
  panels.addEventListener("input", function (e) {
    if (e.target.tagName !== "TEXTAREA") return;
    Array.prototype.forEach.call(panels.querySelectorAll(".ready-card"), function (c) {
      c.classList.toggle("is-picked", c.textContent === e.target.value);
    });
  });

  function refreshSteps() {
    var stayTitle = steps[current] && steps[current].title;
    steps = buildSteps();
    /* اگر مرحله‌ی فعلی هنوز وجود دارد، همان‌جا بمانیم */
    var idx = -1;
    steps.forEach(function (s, i) { if (s.title === stayTitle) idx = i; });
    current = idx === -1 ? Math.min(current, steps.length - 1) : idx;
    paintProgress();
  }

  var MODE_TITLE = { quick: "ثبت سریع اطلاعیه سوگ", full: "ثبت کامل سوگ", past: "سوگ سال‌های گذشته" };

  function paintProgress() {
    var bar = document.querySelector(".reg-progress");
    var h1 = document.querySelector(".reg-title h1");
    if (h1) h1.textContent = MODE_TITLE[data.mode] || "ثبت آگهی سوگ";

    /* روی صفحه‌ی انتخاب نوع ثبت، شمارنده‌ی مرحله معنی ندارد */
    if (!data.mode) {
      if (bar) { bar.hidden = false; bar.classList.add("is-plain"); }
      document.getElementById("stepTitle").textContent = "نوع ثبت را انتخاب کنید";
      document.getElementById("stepCount").textContent = "";
      document.getElementById("stepBar").style.width = "0%";
      return;
    }
    /* ثبت سریع تک‌مرحله‌ای است و عنوانش در هدر آمده؛ نوار مرحله لازم نیست */
    if (bar) bar.hidden = steps.length < 2;
    if (bar) bar.classList.remove("is-plain");
    document.getElementById("stepTitle").textContent = steps[current].title;
    document.getElementById("stepCount").textContent = steps.length > 1
      ? "مرحله " + faNum(current + 1) + " از " + faNum(steps.length) : "";
    document.getElementById("stepBar").style.width = ((current + 1) / steps.length * 100) + "%";
  }

  function show(i) {
    stopPreview();
    current = Math.max(0, Math.min(steps.length - 1, i));
    panels.innerHTML = "";
    var node = steps[current].build();
    node.classList.add("is-active");
    panels.appendChild(node);
    paintProgress();
    renderActions();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderActions() {
    var bar = document.getElementById("regActions");
    bar.innerHTML = "";
    /* روی صفحه‌ی انتخاب نوع ثبت، دکمه‌ای لازم نیست */
    if (!data.mode) { bar.hidden = true; return; }
    bar.hidden = false;

    var prev = el("button", "btn-prev", current === 0 ? "تغییر نوع ثبت" : "قبلی");
    prev.type = "button";
    prev.addEventListener("click", function () {
      if (current > 0) { show(current - 1); return; }
      data.mode = "";
      steps = buildSteps();
      show(0);
    });
    var isLast = current === steps.length - 1;
    var next = el("button", "btn-next", isLast ? "ثبت آگهی" : "بعدی"); next.type = "button";
    next.addEventListener("click", function () {
      if (isLast) { submit(); return; }
      var err = steps[current].check ? steps[current].check() : "";
      if (err) { toast(err); return; }
      show(current + 1);
    });
    bar.appendChild(prev); bar.appendChild(next);
  }

  /* اعتبارسنجی کد ملی ایران */
  function validMelli(code) {
    code = String(code || "").replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); }).replace(/\D/g, "");
    if (!/^\d{10}$/.test(code) || /^(\d)\1{9}$/.test(code)) return false;
    var sum = 0;
    for (var i = 0; i < 9; i++) sum += parseInt(code[i], 10) * (10 - i);
    var r = sum % 11, c = parseInt(code[9], 10);
    return (r < 2 && c === r) || (r >= 2 && c === 11 - r);
  }

  function toast(msg) {
    var old = document.querySelector(".sog-toast");
    if (old) old.remove();
    var t = el("div", "sog-toast", esc(msg));
    document.body.appendChild(t);
    requestAnimationFrame(function () { t.classList.add("is-in"); });
    setTimeout(function () {
      t.classList.remove("is-in");
      setTimeout(function () { if (t.parentNode) t.remove(); }, 300);
    }, 2600);
  }

  /* اطلاعیه‌ی هم‌نامِ منتظر را تکمیل‌شده اعلام می‌کند.
     ارسال واقعی پیامک کار سرور است؛ اینجا در صف خروجی گذاشته می‌شود. */
  function notifyCompleted(name) {
    var store = window.SogStore;
    if (!store || !store.completeNotice) return 0;
    var pend = [];
    try { pend = JSON.parse(localStorage.getItem("sog:pendingNotices")) || []; } catch (e) {}
    var key = String(name || "").replace(/\s+/g, " ").trim();
    var rest = [], sent = 0;
    pend.forEach(function (n) {
      var same = String(n.name || "").replace(/\s+/g, " ").trim() === key;
      if (same && key) sent += store.completeNotice(n.id, n.name) || 0;
      else rest.push(n);
    });
    try { localStorage.setItem("sog:pendingNotices", JSON.stringify(rest)); } catch (e) {}
    return sent;
  }

  /* داده‌ی فرم را به قالب یک آگهی تبدیل می‌کند تا مثل بقیه‌ی آگهی‌ها
     در فهرست‌ها و صفحه‌ی تکی قابل نمایش باشد. */
  /* مراسم ختم (یا سوم/هفتم/ختم) برای زمان‌بندی متن سپاسگزاری */
  var CEREMONY_HOURS = 2;
  function khatmEvent() {
    var keys = ["khatm", "sevom-haftom-khatm"], best = null;
    keys.forEach(function (k) {
      if (!data.picked[k]) return;
      var e = data.events[k];
      if (e && e.when && e.when.y) {
        var g = SogUtil.jalaliToGregorian(e.when.y, e.when.m, e.when.d);
        var t = new Date(g.y, g.m - 1, g.d, e.when.h || 0, e.when.i || 0).getTime();
        if (!best || t > best) best = t;
      } else if (!best) best = -1;    /* انتخاب شده ولی هنوز تاریخ ندارد */
    });
    if (best) return best;
    /* بدون ختم: آخرین مراسمِ تاریخ‌دار */
    Object.keys(data.events || {}).forEach(function (k) {
      if (!data.picked[String(k).split("#")[0]]) return;
      var e = data.events[k];
      if (e && e.when && e.when.y) {
        var g = SogUtil.jalaliToGregorian(e.when.y, e.when.m, e.when.d);
        var t = new Date(g.y, g.m - 1, g.d, e.when.h || 0, e.when.i || 0).getTime();
        if (!best || t > best) best = t;
      }
    });
    return best;
  }
  function thanksAt() {
    var t = khatmEvent();
    if (!t || t < 0) return "";
    return new Date(t + (CEREMONY_HOURS + (+data.thanks_delay || 1)) * 3600000).toISOString();
  }

  function buildAd(id) {
    var labels = [], firstKey = "";
    CEREMONIES.forEach(function (c) {
      if (!data.picked[c.key]) return;
      if (!firstKey) firstKey = c.key;
      labels.push(c.name);
    });
    var isPast = data.mode === "past";
    if (data.mode === "quick" || isPast) { labels = []; firstKey = ""; }

    var ev = isPast ? pastDateText() : (firstEventDate() || jToday());
    return {
      id: id,
      deceased_name: data.name || "",
      martyr: data.martyr === "شهید" || data.martyr === "شهیده" ? data.martyr : "",
      photo: data.photos[0] || "",
      photos: data.photos.filter(Boolean),
      subtitle: data.brief || "",
      ceremony_type: firstKey || "",
      ceremony_labels: labels,
      is_notice: data.mode === "quick",
      /* سوگ سال‌های گذشته: مستقیم در بخش سال‌های گذشته می‌نشیند و فقط پاپ‌آپ دارد */
      is_past: isPast,
      burial_place: isPast ? String(data.burial_place || "").trim() : "",
      notice_text: isPast ? "" : data.quick_note || "",
      death_year: parseInt(toEnNum(ev).split("/")[0], 10) || null,
      /* تاریخ کامل درگذشت: مبنای دوره‌های همدردی (ختم، چهلم، سالگرد) */
      death_date: isPast ? ev : data.death && data.death.y && data.death.m && data.death.d
        ? faNum(+toEnNum(data.death.y)) + "/" + pad2(+toEnNum(data.death.m)) + "/" + pad2(+toEnNum(data.death.d)) : "",
      death_time: data.mode === "quick" && data.death && data.death.h != null
        ? pad2(+data.death.h) + ":" + pad2(+data.death.i || 0) : "",
      event_date_jalali: ev,
      event_weekday: (function () { var q = toEnNum(ev).split("/"); return q.length === 3 ? SogUtil.jalaliWeekday(+q[0], +q[1], +q[2]) : ""; })(),
      city: data.city || "",
      village: data.place && data.place.type === "village" ? data.place.name : "",
      province: data.province || "",
      city_slug: "",
      location: data.place && window.SogPlacePicker ? SogPlacePicker.label(data.place) : (data.city || ""),
      tayefe: data.father_tayefe || "",
      il: data.father_il || "",
      music: data.music || "",
      thanks: String(data.thanks || "").trim(),
      thanks_at: String(data.thanks || "").trim() ? thanksAt() : "",
      father: data.father || "",
      mother: data.mother || "",
      /* راه‌های ارتباط با خانواده: فقط پیام‌رسان‌های انتخاب‌شده فعال‌اند */
      contact_phone: data.phone || "",
      contact_messengers: (function () {
        var map = { "واتساپ": "whatsapp", "ایتا": "eitaa", "تلگرام": "telegram", "اینستاگرام": "instagram" }, out = {};
        (data.messengers || []).forEach(function (m) { if (map[m]) out[map[m]] = (data.messenger_links || {})[m] || ""; });
        return out;
      })(),
      is_mine: true,
      /* ربات بررسی: آگهی و اطلاعیه‌ی سالم بلافاصله منتشر می‌شود؛ فقط موارد مشکوک منتظر کارشناس می‌مانند */
      pending: botFlags().length > 0,
      created_at: new Date().toISOString().slice(0, 10),
      posted_at: new Date().toISOString()
    };
  }

  /* همان قواعد ربات سمت سرور (supabase/schema.sql)، برای انتشار فوری روی همین دستگاه */
  var BOT_WORDS = ["کثافت", "احمق", "الاغ", "بیشعور", "بی‌شعور", "حرومزاده", "حرامزاده", "جنده", "کونی", "کسکش", "کس کش",
    "مادرجنده", "پدرسگ", "پدر سگ", "گوه", "خفه شو", "گمشو", "لعنت بر", "حقش بود", "خوشحالم که مرد",
    "شرط بندی", "شرط‌بندی", "کازینو", "بت فوروارد", "وام فوری", "خرید فالوور", "فالوور", "کسب درآمد", "درآمد دلاری",
    "ارز دیجیتال", "تخفیف ویژه", "سفارش دهید", "عضو کانال", "کانال تلگرام", "پیج اینستاگرام"];
  function botFlags() {
    var r = [], nm = String(data.name || "").trim();
    if (nm.length < 3 || nm.length > 80) r.push("نام درگذشته نامعتبر");
    if (/[0-9۰-۹@#$%^&*<>{}]/.test(nm)) r.push("نماد یا عدد در نام");
    var text = [nm, data.burial_place, data.brief, data.quick_note, data.father, data.mother, data.applicant_name, JSON.stringify(data.events || {})]
      .join(" ").toLowerCase().replace(/ي/g, "ی").replace(/ك/g, "ک");
    BOT_WORDS.forEach(function (w) { if (text.indexOf(w) !== -1) r.push("واژه‌ی نامناسب: " + w); });
    if (/(https?:\/\/|www\.|t\.me\/|wa\.me\/|instagram\.com|bit\.ly)/.test(text)) r.push("لینک بیرونی");
    if (/(.)\1{7,}/.test(text)) r.push("حروف تکراری");
    var dd = data.mode === "past" ? data.past_death : data.death;
    var dy = dd && parseInt(toEnNum(dd.y), 10);
    if (dy && (dy > TODAY.y || dy < 1300)) r.push("تاریخ درگذشت نامعتبر");
    return r;
  }

  function toEnNum(v) {
    return String(v == null ? "" : v).replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); });
  }
  function jToday() { return faNum(TODAY.y) + "/" + pad2(TODAY.m) + "/" + pad2(TODAY.d); }
  /* نخستین تاریخی که برای مراسم‌ها ثبت شده است */
  function firstEventDate() {
    var keys = Object.keys(data.events || {});
    for (var i = 0; i < keys.length; i++) {
      var e = data.events[keys[i]];
      if (e && e.date && e.date.y) return faNum(e.date.y) + "/" + pad2(e.date.m) + "/" + pad2(e.date.d);
    }
    return "";
  }

  var lastNotified = 0;
  var savedId = "";
  /* ویرایش آگهیِ ثبت‌شده: register.html?edit=<شناسه> */
  var editingId = "";
  (function () {
    var id = new URLSearchParams(location.search).get("edit");
    if (!id || !window.SogStore) return;
    var form = SogStore.getMyAdForm(id);
    if (!form) { setTimeout(function () { toast("اطلاعات این آگهی برای ویرایش روی این دستگاه نیست."); }, 300); return; }
    if (!SogStore.isMyListing(id)) {
      setTimeout(function () { toast("این آگهی با حساب دیگری ثبت شده؛ برای ویرایش به همان حساب بروید."); }, 2700);
      return;
    }
    Object.keys(form).forEach(function (k) { data[k] = form[k]; });
    editingId = savedId = id;
    document.title = "ویرایش آگهی | سوگ";
  })();
  function submit() {
    if (data.mode === "quick" || data.mode === "past") {
      var le = leadError();
      if (le) { if (current > 0) show(0); toast(le); return; }
      if (data.mode === "quick" && !String(data.quick_note || "").trim()) {
        toast("متن اطلاعیه را بنویسید یا یکی از متن‌های آماده را انتخاب کنید."); return;
      }
    }
    if (!validMelli(data.melli)) {
      toast("کد ملی ثبت‌کننده معتبر نیست؛ لطفاً آن را بررسی کنید.");
      return;
    }
    /* نسخه‌ی محلی (برای «آگهی‌های من») فقط یک‌بار ساخته می‌شود؛ اگر ارسال به سرور
       ناموفق بود و کاربر دوباره «ثبت» زد، تکرار نمی‌شود */
    var newId = savedId;
    if (!savedId) try {
      localStorage.setItem("sog:draftListing", JSON.stringify(data));
      /* تا وقتی حساب کاربری واقعی وصل نشده، ثبت‌کننده روی همین دستگاه شناخته می‌شود */
      /* کد ملیِ تأییدشده‌ی ثبت‌کننده روی حساب کاربر ثبت می‌شود تا نشان «تأیید هویت شده» بگیرد */
      /* روی حساب فعالِ کاربر ثبت می‌شود (پشتیبانی از چند حساب) */
      var store = window.SogStore;
      var user = (store && store.getUser && store.getUser()) || {};
      user.melli = data.melli;
      user.verified = true;
      if (!user.name && data.applicant_name) user.name = data.applicant_name;
      if (!user.phone && data.phone) user.phone = data.phone;
      if (store && store.setUser) store.setUser(user);
      else localStorage.setItem("sog:user", JSON.stringify(user));

      var mine = JSON.parse(localStorage.getItem("sog:myListings")) || [];
      newId = savedId = "draft-" + Date.now();
      if (store && store.newOwnerToken) store.newOwnerToken(newId);
      mine.push(newId);
      localStorage.setItem("sog:myListings", JSON.stringify(mine));

      /* آگهی تا وصل شدن سرور روی همین دستگاه نگه داشته می‌شود تا در
         صفحه‌ی اصلی و «آگهی‌های من» دیده شود. */
      if (store && store.addMyAd) store.addMyAd(buildAd(newId));

      if (data.mode === "quick") {
        /* اطلاعیه‌ی منتظرِ تکمیل، تا بعداً بدانیم به چه کسانی خبر بدهیم */
        var pend = JSON.parse(localStorage.getItem("sog:pendingNotices")) || [];
        pend.push({ id: newId, name: data.name || "" });
        localStorage.setItem("sog:pendingNotices", JSON.stringify(pend));
      } else if (data.mode === "full") {
        /* ثبت کامل: اگر اطلاعیه‌ای از همین دستگاه منتظر بود، تکمیل‌شده حساب
           می‌شود و شماره‌های ثبت‌شده به صف پیامک می‌روند. */
        lastNotified = notifyCompleted(data.name);
      }
    } catch (e) {}
    /* فرم کامل برای ویرایش بعدی؛ در حالت ویرایش، نسخه‌ی محلی آگهی جایگزین می‌شود */
    if (window.SogStore && newId) {
      SogStore.saveMyAdForm(newId, data);
      if (editingId) { SogStore.claimListing(newId); SogStore.removeMyAd(newId); SogStore.addMyAd(buildAd(newId)); }
    }

    /* با Supabase: آگهی برای بررسی به پنل مدیریت فرستاده می‌شود و پس از تأیید برای همه منتشر می‌شود */
    if (window.SogDB && SogDB.enabled) {
      var sendBtn = document.querySelector(".btn-next");
      if (sendBtn) sendBtn.disabled = true;
      toast("در حال ارسال آگهی…");
      var ad = buildAd(newId || ("draft-" + Date.now()));
      var ownerToken = window.SogStore && SogStore.ownerToken ? SogStore.ownerToken(ad.id) : "";
      SogDB.uploadAll({ form: data, ad: ad, owner_token: ownerToken }, "listings").then(function (payload) {
        payload.ad.pending = false; payload.ad.is_mine = false;
        return SogDB.insert("submissions", { kind: "listing", payload: payload });
      }).then(function () {
        if (sendBtn) sendBtn.disabled = false;
        showRegSuccess();
      }).catch(function (err) {
        console.error(err);
        if (sendBtn) sendBtn.disabled = false;
        toast("ارسال نشد؛ اتصال اینترنت را بررسی کنید و دوباره «ثبت» را بزنید.");
      });
      return;
    }
    showRegSuccess();
  }

  function showRegSuccess() {
    var sp = document.querySelector("#regSuccess p");
    if (editingId && sp) {
      sp.textContent = window.SogDB && SogDB.enabled
        ? "تغییرات آگهی ثبت شد و پس از بررسی مدیر جایگزین نسخه‌ی قبلی می‌شود."
        : "تغییرات آگهی ذخیره شد.";
    } else if (botFlags().length && sp) {
      sp.textContent = "آگهی ثبت شد و برای بررسی بیشتر به کارشناس سپرده شد؛ پس از تأیید منتشر می‌شود.";
    } else if (data.mode === "quick" && sp) {
      sp.textContent = "خبر درگذشت ثبت و همین حالا منتشر شد. هر وقت زمان خاکسپاری و بزرگداشت مشخص شد، از «آگهی‌های من» به همین آگهی اضافه کنید.";
    } else if (data.mode === "past" && sp) {
      sp.textContent = "در صفحه‌ی اصلی، بخش «سوگ‌های سال‌های گذشته»، زیر سال " + faNum(data.past_death.y) + " دیده می‌شود.";
    } else if (sp && lastNotified > 0) {
      sp.textContent = "آگهی تکمیل شد و به " + faNum(lastNotified) +
        " نفر که منتظر خبر مراسم بودند پیامک اطلاع‌رسانی ارسال می‌شود.";
    } else if (sp) {
      sp.innerHTML = "آگهی سوگ شما ثبت شد و<br>در سایت سوگ منتشر شد";
    }
    document.getElementById("regSuccess").classList.add("show");
  }

  var backBtn = document.getElementById("backBtn");
  if (backBtn) backBtn.addEventListener("click", function () {
    if (current > 0) show(current - 1); else history.back();
  });
  var draftBtn = document.getElementById("draftBtn");
  if (draftBtn) draftBtn.addEventListener("click", function () {
    try { localStorage.setItem("sog:draftListing", JSON.stringify(data)); } catch (e) {}
    draftBtn.classList.add("saved");
    setTimeout(function () { draftBtn.classList.remove("saved"); }, 1200);
  });

  /* ذخیره‌ی خودکار ثبتِ نیمه‌کاره: اگر کاربر صفحه را ببندد یا برگردد،
     دفعه‌ی بعد از همان مرحله و با همان اطلاعات ادامه می‌دهد. */
  var AUTO_KEY = "sog:regAutosave";
  var lastAuto = "", autoDone = false;
  function autoSave() {
    if (editingId || autoDone || !data.mode) return;
    var json;
    try { json = JSON.stringify({ data: data, step: current }); } catch (e) { return; }
    if (json === lastAuto) return;
    lastAuto = json;
    try { localStorage.setItem(AUTO_KEY, json); }
    catch (e) {
      /* اگر جا کم بود (عکس‌ها حجیم‌اند)، بدون عکس ذخیره می‌شود */
      try {
        var lite = JSON.parse(json);
        lite.data.photos = [null, null, null]; lite.data.bio_photos = [];
        Object.keys(lite.data.events || {}).forEach(function (k) { if (lite.data.events[k]) lite.data.events[k].photos = []; });
        localStorage.setItem(AUTO_KEY, JSON.stringify(lite));
      } catch (e2) {}
    }
  }
  function clearAutoSave() { try { localStorage.removeItem(AUTO_KEY); } catch (e) {} lastAuto = ""; }
  var restored = null;
  if (!editingId) {
    try { restored = JSON.parse(localStorage.getItem(AUTO_KEY)); } catch (e) {}
  }
  if (restored && restored.data && restored.data.mode) {
    var nowAcct = data.account_id, nowMelli = data.melli;
    Object.keys(restored.data).forEach(function (k) { data[k] = restored.data[k]; });
    /* اگر بین این دو بازدید حساب عوض شده، مشخصات ثبت‌کننده از حساب فعلی می‌آید */
    if (restored.data.account_id != null && restored.data.account_id !== nowAcct) applyAccount();
    else { data.account_id = nowAcct; if (MELLI_DONE) data.melli = nowMelli; }
    steps = buildSteps();
    show(+restored.step || 0);
    setTimeout(function () { toast("ادامه‌ی ثبت نیمه‌کاره؛ اطلاعات قبلی شما بازگردانی شد."); }, 2700);
  } else {
    /* در حالت ویرایش، مراحل با نوع ثبتِ ذخیره‌شده ساخته می‌شوند */
    if (editingId) steps = buildSteps();
    show(0);
  }
  setInterval(autoSave, 1500);
  document.addEventListener("visibilitychange", function () { if (document.hidden) autoSave(); });
  window.addEventListener("pagehide", autoSave);
  /* پس از ثبت موفق، پیش‌نویس خودکار پاک می‌شود */
  document.getElementById("regSuccess") && new MutationObserver(function () {
    if (document.getElementById("regSuccess").classList.contains("show")) { autoDone = true; clearAutoSave(); }
  }).observe(document.getElementById("regSuccess"), { attributes: true, attributeFilter: ["class"] });
})();
