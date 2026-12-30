/* سایت سوگ — منطق صفحه اصلی
   داده‌ها از فایل‌های JSON خوانده می‌شوند (هم‌شکل با خروجی WordPress REST API).
   در نسخه‌ی وردپرس فقط مسیر fetch به REST API تغییر می‌کند. */
(function () {
  "use strict";

  var DATA = { listings: [], cities: [] };
  var state = { adv: null, sel: [], city: "all", query: "", year: null, month: null, ceremony: null, sort: "newest", followOnly: false, savedOnly: false, tayefe: null, il: null };
  var PARAMS = new URLSearchParams(location.search);
  if (PARAMS.get("view") === "saved") state.savedOnly = true;
  // ورود از لینک «طایفه» / «ایل» در صفحه‌ی آگهی
  state.tayefe = PARAMS.get("tayefe") || null;
  state.il = PARAMS.get("il") || null;

  var CARDS_BEFORE_COLLECTION = 10; // بعد از ۱۰ کارت، بخش چهل روز
  var CARDS_BETWEEN_SECTIONS = 0;  // سوگ‌های سال‌های گذشته بلافاصله بعد از بخش چهل روز

  var CEREMONY_TYPES = [
    { type: "khaksepari", label: "خاکسپاری" },
    { type: "salgard", label: "سالگرد" },
    { type: "chehelom", label: "چهلم" },
    { type: "bozorgdasht", label: "بزرگداشت" }
  ];

  /* ---------- کمک‌کارها ---------- */
  var FA_DIGITS = ["۰","۱","۲","۳","۴","۵","۶","۷","۸","۹"];
  function toFa(n) { return String(n).replace(/[0-9]/g, function (d) { return FA_DIGITS[+d]; }); }
  function toEn(s) { return String(s == null ? "" : s).replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); }); }
  // تاریخ شمسی «۱۴۰۵/۱۱/۲۹» → عدد قابل مقایسه ۱۴۰۵۱۱۲۹
  function jalaliNum(item) {
    var p = toEn(item.event_date_jalali || "").split("/");
    /* سوگ سال‌های گذشته ممکن است ماه یا روز نداشته باشد */
    if (p.length !== 3 && !item.is_past) return 0;
    return (parseInt(p[0], 10) || 0) * 10000 + (parseInt(p[1], 10) || 0) * 100 + (parseInt(p[2], 10) || 0);
  }

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  /* یکسان‌سازی حروف عربی/فارسی و نیم‌فاصله تا جستجو به شکل نوشتن حساس نباشد */
  function normalize(v) {
    return String(v == null ? "" : v)
      .replace(/[يﻯﻰ]/g, "ی").replace(/[كﻙ]/g, "ک")
      .replace(/[\u200c\u200f\u200e]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function esc(v) { return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function faNum(n) { return String(n).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); }
  var toastEl;
  function toast(msg) {
    if (!toastEl) { toastEl = el("div", "toast"); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add("show");
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove("show"); }, 2400);
  }

  /* ---------- اسکلتون لودینگ ---------- */
  function renderSkeletons() {
    var bar = document.getElementById("cityBar");
    bar.classList.add("is-loading");
    bar.innerHTML = "";
    for (var i = 0; i < 6; i++) bar.appendChild(el("div", "skeleton sk-chip"));

    var feed = document.getElementById("feed");
    feed.innerHTML = "";
    for (var j = 0; j < 5; j++) {
      var card = el("div", "sk-card");
      card.appendChild(el("div", "skeleton sk-photo"));
      var body = el("div", "sk-body");
      body.appendChild(el("div", "skeleton sk-line tag"));
      body.appendChild(el("div", "skeleton sk-line name"));
      body.appendChild(el("div", "skeleton sk-line meta"));
      card.appendChild(body);
      feed.appendChild(card);
    }
  }

  /* ---------- بارگذاری داده ---------- */
  /* برچسب مراسم‌ها: «تشییع» حذف و فقط «خاکسپاری»؛ هر سالگردی (چهارمین سالگرد و …) فقط «سالگرد» */
  function normLabels(labels) {
    var out = [];
    (labels || []).forEach(function (l) {
      l = String(l || "").trim();
      if (/سالگرد/.test(l)) l = "سالگرد";
      else if (/تشییع/.test(l)) l = /خاکسپاری/.test(l) ? "خاکسپاری" : "";
      if (l && out.indexOf(l) === -1) out.push(l);
    });
    /* آگهیِ فقط «تشییع» بدون برچسب نماند */
    if (!out.length && (labels || []).length) out.push("خاکسپاری");
    return out;
  }
  function load() {
    return Promise.all([
      fetch("data/listings.json").then(function (r) { return r.json(); }),
      fetch("data/cities.json").then(function (r) { return r.json(); })
    ]).then(function (res) {
      /* آگهی‌های ثبت‌شده روی همین دستگاه، بالاتر از بقیه */
      DATA.listings = (SogStore.getMyAds ? SogStore.getMyAds() : []).concat(res[0].listings || []);
      DATA.listings.forEach(function (it) { it.ceremony_labels = normLabels(it.ceremony_labels); });
      DATA.cities = res[1].cities || [];
      /* شهرهایی که کاربر از فهرست استان‌ها انتخاب کرده است */
      (SogStore.getExtraCities() || []).forEach(function (c) {
        if (!DATA.cities.some(function (x) { return x.slug === c.slug; })) DATA.cities.push(c);
      });
    });
  }

  /* چیپ انتخاب‌شده (شهر یا کل استان) با آگهی می‌خواند؟ */
  function chipMatches(sel, item) {
    if (!sel) return false;
    if (sel.isProvince) {
      return (sel.cities || []).some(function (n) { return normalize(n) === normalize(item.city || ""); });
    }
    if (sel.slug && item.city_slug && sel.slug === item.city_slug) return true;
    return normalize(sel.name || "") === normalize(item.city || "");
  }
  /* عنوان «شهید / شهیده» با رنگ قرمز، پیش از نام */
  function martyrTag(item) {
    var t = item && item.martyr;
    return t === "شهید" || t === "شهیده" ? '<span class="martyr-tag">' + t + "</span> " : "";
  }
  /* شمارنده‌ی نشان‌ها: از صد به بالا «+۹۹» */
  function badgeNum(n) { return n > 99 ? '<bdi dir="ltr">+' + toFa(99) + "</bdi>" : toFa(n); }
  /* فقط یک شهر انتخاب شده: نام شهر روی کارت‌ها تکراری است */
  function oneCitySelected() {
    if (state.sel.length) return state.sel.length === 1 && !state.sel[0].isProvince;
    return !!state.city && state.city !== "all";
  }
  function selKey(sel) { return (sel.isProvince ? "p:" : "c:") + normalize(sel.name || sel.slug || ""); }
  function isSelected(sel) {
    return state.sel.some(function (x) { return selKey(x) === selKey(sel); });
  }
  /* تعداد آگهی‌های جاری هر چیپ */
  function countForChip(sel) {
    return DATA.listings.filter(function (it) { return isCurrent(it) && chipMatches(sel, it); }).length;
  }
  function myCities() { return SogStore.getMyCities() || []; }
  function addMyCities(list) {
    var mine = myCities();
    list.forEach(function (c) {
      mine = mine.filter(function (x) { return selKey(x) !== selKey(c); });
      mine.unshift(c);
    });
    SogStore.setMyCities(mine);
  }

  /* ---------- فیلترها ---------- */
  function matchesFilters(item) {
    /* در نمای پیش‌فرض، آگهی‌های تمام‌شده فقط در کالکشن سال‌ها دیده می‌شوند */
    if (state.year == null && !state.query && !state.adv && !state.tayefe && !state.il &&
        !state.followOnly && !state.savedOnly && !isCurrent(item)) return false;
    if (state.sel.length && !state.sel.some(function (sel) { return chipMatches(sel, item); })) return false;
    if (state.year != null && item.death_year !== state.year) return false;
    if (state.ceremony && item.ceremony_type !== state.ceremony) return false;
    if (state.tayefe && item.tayefe !== state.tayefe) return false;
    if (state.il && item.il !== state.il) return false;
    if (state.followOnly && !SogStore.isFollowing(item.id)) return false;
    if (state.savedOnly && !SogStore.isSaved(item.id)) return false;
    /* فیلترهای جستجوی پیشرفته (search.js) */
    if (state.adv) {
      var a = state.adv;
      if (a.martyr && !item.martyr) return false;
      if (a.label && (item.ceremony_labels || []).indexOf(a.label) === -1) return false;
      if (a.from || a.to) {
        var jn = jalaliNum(item);
        if (a.from && jn < a.from) return false;
        if (a.to && jn > a.to) return false;
      }
    }
    if (state.query && window.SogSearch && SogSearch.matchItem) {
      if (!SogSearch.matchItem(state.query, item)) return false;
    } else if (state.query) {
      var q = normalize(state.query);
      var hay = normalize((item.martyr || "") + " " + item.deceased_name + " " + item.city + " " + (item.tayefe || "") + " " + (item.il || "") + " " + (item.ceremony_labels || []).join(" "));
      if (q && hay.indexOf(q) === -1) return false;
    }
    return true;
  }
  function sortItems(items) {
    /* با انتخاب شهر، سوگ‌های فوری (اطلاعیه درگذشت) اول می‌آیند؛ در «کل ایران» ترتیب عادی است */
    var urgentFirst = state.sel.length > 0;
    return items.slice().sort(function (a, b) {
      var ua = urgentFirst && isNotice(a), ub = urgentFirst && isNotice(b);
      if (ua !== ub) return ua ? -1 : 1;
      return state.sort === "soonest" ? jalaliNum(a) - jalaliNum(b) : jalaliNum(b) - jalaliNum(a);
    });
  }

  /* تعداد آگهی‌های مشاهده‌نشده برای هر شهر */
  function unseenCountForCity(slug) {
    return DATA.listings.filter(function (it) {
      if (slug !== "all" && it.city_slug !== slug) return false;
      return !SogStore.isSeen(it.id);
    }).length;
  }

  /* شهرها به ترتیب تعداد آگهی‌های جدید (مشاهده‌نشده) — بیشتر، جلوتر.
     شهر ویژه («کل ایران») همیشه اول می‌ماند و ترتیب اصلی، تساوی‌ها را می‌شکند. */
  /* تازه‌ترین آگهی هر شهر (بر اساس تاریخ ثبت) */
  function newestListingTime(slug) {
    var newest = 0;
    DATA.listings.forEach(function (it) {
      if (it.city_slug !== slug) return;
      var t = it.created_at ? Date.parse(it.created_at) : NaN;
      if (isNaN(t)) {
        /* اگر تاریخ ثبت نبود، از تاریخ مراسم شمسی استفاده می‌شود */
        var d = SogUtil ? SogUtil.toEn(it.event_date_jalali || "").split("/") : [];
        if (d.length === 3) {
          var g = SogUtil.jalaliToGregorian(+d[0], +d[1], +d[2]);
          t = new Date(g.y, g.m - 1, g.d).getTime();
        }
      }
      if (!isNaN(t) && t > newest) newest = t;
    });
    return newest;
  }

  function orderedCities() {
    /* شهرها بر اساس تازه‌ترین آگهی مرتب می‌شوند؛ «کل ایران» همیشه اول می‌ماند */
    var auto = DATA.cities.map(function (c, i) {
      return {
        city: c, idx: i,
        newest: c.featured ? Infinity : newestListingTime(c.slug)
      };
    }).sort(function (a, b) {
      if (a.newest !== b.newest) return b.newest - a.newest;
      return a.idx - b.idx;
    }).map(function (x) { return x.city; });

    /* اگر کاربر خودش ترتیب را جابه‌جا کرده باشد، همان ترتیب مقدم است
       و شهرهای تازه (که در ترتیب ذخیره‌شده نیستند) به ترتیب خودکار در انتها می‌آیند. */
    var saved = SogStore.getCityOrder();
    if (!saved || !saved.length) return auto;
    var out = [];
    saved.forEach(function (slug) {
      var c = auto.filter(function (x) { return x.slug === slug; })[0];
      if (c) out.push(c);
    });
    auto.forEach(function (c) { if (out.indexOf(c) === -1) out.push(c); });
    return out;
  }

  /* ---------- جابه‌جایی دستی چیپ شهرها (نگه‌داشتن + کشیدن) ---------- */
  function saveCityOrder(bar) {
    var slugs = [];
    Array.prototype.forEach.call(bar.querySelectorAll(".city-chip[data-slug]"), function (n) {
      slugs.push(n.dataset.slug);
    });
    SogStore.setCityOrder(slugs);
    /* نوار صفحه اول از فهرست شهرهای کاربر ساخته می‌شود؛ همان فهرست هم هم‌ترتیب شود */
    var mine = myCities();
    mine.sort(function (a, b) {
      var ia = slugs.indexOf(a.slug || ""), ib = slugs.indexOf(b.slug || "");
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });
    SogStore.setMyCities(mine);
  }

  function makeChipDraggable(chip, bar) {
    var timer = null, dragging = false, startX = 0;

    function chipAt(x, y) {
      var node = document.elementFromPoint(x, y);
      while (node && node !== bar) {
        if (node.classList && node.classList.contains("city-chip") && node.dataset.slug) return node;
        node = node.parentNode;
      }
      return null;
    }

    function begin() {
      dragging = true;
      chip.classList.add("is-dragging");
      bar.classList.add("is-reordering");
      document.body.style.overflow = "hidden";
      if (navigator.vibrate) { try { navigator.vibrate(15); } catch (e) {} }
    }

    function end() {
      clearTimeout(timer);
      if (!dragging) return;
      dragging = false;
      chip.classList.remove("is-dragging");
      bar.classList.remove("is-reordering");
      document.body.style.overflow = "";
      saveCityOrder(bar);
    }

    chip.addEventListener("pointerdown", function (e) {
      startX = e.clientX;
      clearTimeout(timer);
      timer = setTimeout(begin, 380);   /* نگه‌داشتن ≈ ۰٫۴ ثانیه تا حالت جابه‌جایی فعال شود */
    });

    chip.addEventListener("pointermove", function (e) {
      if (!dragging) {
        /* اگر کاربر قبل از فعال‌شدن، نوار را اسکرول کند، جابه‌جایی لغو می‌شود */
        if (Math.abs(e.clientX - startX) > 8) clearTimeout(timer);
        return;
      }
      e.preventDefault();
      var over = chipAt(e.clientX, e.clientY);
      if (!over || over === chip) return;
      var nodes = Array.prototype.slice.call(bar.children);
      if (nodes.indexOf(over) < nodes.indexOf(chip)) bar.insertBefore(chip, over);
      else bar.insertBefore(chip, over.nextSibling);
    });

    ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
      chip.addEventListener(ev, end);
    });

    /* در حالت جابه‌جایی، کلیک انتخاب شهر انجام نشود */
    chip.addEventListener("click", function (e) {
      if (chip.classList.contains("is-dragging")) { e.stopPropagation(); e.preventDefault(); }
    }, true);
  }

  /* ---------- انتخاب شهر با جستجو (پاپ‌آپ) ---------- */
  function openCitySheet() {
    var back = el("div", "sheet-backdrop");
    var sheet = el("div", "city-sheet");
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", "انتخاب شهر");

    var head = el("div", "sheet-head");
    head.appendChild(el("span", null, "انتخاب شهر"));
    var close = el("button", "icon-btn", SogIcon("close", 22, 2));
    close.type = "button"; close.setAttribute("aria-label", "بستن");
    head.appendChild(close);

    var search = el("div", "city-search");
    search.innerHTML = SogIcon("search", 20).replace("<svg ", '<svg class="search-icon" ');
    var input = document.createElement("input");
    input.type = "search"; input.placeholder = "جستجوی شهر…"; input.setAttribute("aria-label", "جستجوی شهر");
    search.appendChild(input);

    var options = el("div", "city-options");

    function paint(q) {
      options.innerHTML = "";
      var term = normalize(q || "");
      var list = DATA.cities.filter(function (c) { return !term || normalize(c.name).indexOf(term) !== -1; });
      if (!list.length) { options.appendChild(el("p", "city-empty", "شهری با این نام پیدا نشد.")); return; }
      list.forEach(function (c) {
        var btn = el("button", "city-option" + (c.slug === state.city ? " is-active" : ""));
        btn.type = "button";
        var n = unseenCountForCity(c.slug);
        btn.innerHTML = "<span>" + esc(c.name) + "</span>" + (n > 0 ? '<span class="co-badge">' + toFa(n) + "</span>" : "");
        btn.addEventListener("click", function () {
          state.city = c.slug; state.year = null;
          done();
          renderCities(); renderFeed();
        });
        options.appendChild(btn);
      });
    }

    sheet.appendChild(head); sheet.appendChild(search); sheet.appendChild(options);
    document.body.appendChild(back); document.body.appendChild(sheet);
    document.body.style.overflow = "hidden";
    paint("");
    setTimeout(function () { input.focus(); }, 60);

    function done() {
      sheet.remove(); back.remove();
      document.body.style.overflow = "";
    }
    close.addEventListener("click", done);
    back.addEventListener("click", done);
    input.addEventListener("input", function () { paint(input.value); });
    document.addEventListener("keydown", function esc2(e) {
      if (e.key === "Escape") { done(); document.removeEventListener("keydown", esc2); }
    });
  }

  /* ---------- انتخاب استان و شهر در اولین ورود ---------- */
  function citySlugFor(name) {
    var found = DATA.cities.filter(function (c) { return normalize(c.name) === normalize(name); })[0];
    if (found) return found.slug;
    return "c-" + encodeURIComponent(normalize(name)).replace(/%/g, "");
  }

  function chooseCity(name, province) {
    var slug = citySlugFor(name);
    if (!DATA.cities.some(function (c) { return c.slug === slug; })) {
      var city = { slug: slug, name: name, province: province || "" };
      DATA.cities.push(city);
      SogStore.addExtraCity(city);
    }
    state.city = slug; state.year = null;
    SogStore.setCityPicked();
    renderCities(); renderFeed();
  }

  function openProvincePicker(opts) {
    opts = opts || {};
    var wrap = el("div", "city-onboard");
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-label", "انتخاب استان و شهر");

    var head = el("div", "cob-head");
    head.innerHTML =
      '<h1>' + (opts.multi ? "انتخاب استان و شهر" : "شهر خود را انتخاب کنید") + '</h1>' +
      '<p>می‌توانید چند شهر یا کل یک استان را انتخاب کنید.</p>';

    var search = el("div", "cob-search");
    search.innerHTML = SogIcon("search", 20).replace("<svg ", '<svg class="search-icon" ');
    var input = document.createElement("input");
    input.type = "search"; input.placeholder = "جستجوی شهر یا استان…";
    input.setAttribute("aria-label", "جستجوی شهر یا استان");
    search.appendChild(input);

    /* انتخاب‌شده‌ها بالای فهرست، برای حذف سریع */
    var selBox = el("div", "cob-selected");
    selBox.hidden = true;

    var body = el("div", "cob-body");
    body.appendChild(el("p", "cob-loading", "در حال بارگذاری فهرست شهرها…"));

    /* انتخاب‌های همین صفحه (از انتخاب فعلی کاربر شروع می‌شود) */
    var picked = {};
    myCities().forEach(function (c) { picked[selKey(c)] = c; });

    var confirm = el("button", "cob-confirm", "تأیید");
    confirm.type = "button";
    function refreshConfirm() {
      var n = Object.keys(picked).length;
      confirm.textContent = n ? "تأیید " + toFa(n) + " شهر انتخابی" : "نمایش کل ایران";
    }
    confirm.addEventListener("click", function () {
      var list = Object.keys(picked).map(function (k) { return picked[k]; });
      applyPicked(list);
      close();
    });

    function applyPicked(list) {
      /* همین فهرست، فهرست شهرهای کاربر است؛ تیک‌نخورده‌ها حذف می‌شوند */
      SogStore.setMyCities(list);
      state.sel = list.slice();
      state.city = list.length === 1 ? (list[0].slug || "all") : "all";
      state.year = null;
      SogStore.setCityPicked();
      renderCities(); renderFeed();
      /* نوار شهرها از ابتدا (شهر شماره‌ی ۱) دیده شود */
      var cb = document.getElementById("cityBar");
      if (cb) cb.scrollLeft = 0;
    }

    /* اگر کاربر چیزی انتخاب نکند، پیش‌فرض «کل ایران» می‌ماند */
    function useAllIran() {
      state.sel = []; state.city = "all"; state.year = null;
      SogStore.setCityPicked();
      renderCities(); renderFeed(); close();
    }

    var skip = el("button", "cob-skip", "کل ایران");
    skip.type = "button";
    skip.addEventListener("click", useAllIran);

    var foot = el("div", "cob-foot");
    foot.appendChild(skip); foot.appendChild(confirm);

    var closeBtn = el("button", "cob-close", SogIcon("close", 22, 2));
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "بستن");
    closeBtn.addEventListener("click", function () { if (opts.multi) close(); else useAllIran(); });

    wrap.appendChild(closeBtn);
    wrap.appendChild(head); wrap.appendChild(search); wrap.appendChild(selBox); wrap.appendChild(body); wrap.appendChild(foot);
    document.body.appendChild(wrap);
    document.body.style.overflow = "hidden";
    refreshConfirm();
    paintSelected();

    function close() {
      wrap.classList.remove("is-in");
      document.body.style.overflow = "";
      setTimeout(function () { if (wrap.parentNode) wrap.remove(); }, 220);
    }
    requestAnimationFrame(function () { wrap.classList.add("is-in"); });
    document.addEventListener("keydown", function esc3(e) {
      if (e.key === "Escape" && wrap.parentNode) {
        if (opts.multi) close(); else useAllIran();
        document.removeEventListener("keydown", esc3);
      }
    });

    function toggle(sel, node) {
      var k = selKey(sel);
      if (picked[k]) { delete picked[k]; if (node) node.classList.remove("is-on"); }
      else { picked[k] = sel; if (node) node.classList.add("is-on"); }
      refreshConfirm();
      paintSelected();
    }

    /* چیپ‌های انتخاب‌شده بالای فهرست؛ با زدنِ ×، حذف می‌شوند */
    function paintSelected() {
      var keys = Object.keys(picked);
      selBox.innerHTML = "";
      if (!keys.length) { selBox.hidden = true; return; }
      var titleRow = el("div", "cob-sel-head");
      titleRow.appendChild(el("span", "cob-sel-title", "انتخاب‌شده"));
      if (keys.length > 1) {
        var ordBtn = el("button", "cob-order-btn",
          '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M8 4v16M8 4 4.5 7.5M8 4l3.5 3.5M16 20V4M16 20l-3.5-3.5M16 20l3.5-3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
          "<span>ترتیب نمایش در صفحه اول</span>");
        ordBtn.type = "button";
        ordBtn.addEventListener("click", openOrder);
        titleRow.appendChild(ordBtn);
      }
      selBox.appendChild(titleRow);
      var row = el("div", "cob-sel-row");
      keys.forEach(function (k) {
        var c = picked[k];
        var chip = el("button", "cob-sel-chip");
        chip.type = "button";
        chip.innerHTML = "<span>" + esc(c.name) + (c.isProvince ? " (کل استان)" : "") + "</span><span class=\"cob-sel-x\">×</span>";
        chip.addEventListener("click", function () {
          delete picked[k];
          refreshConfirm();
          paintSelected();
          /* تیک همان شهر در فهرست هم برداشته شود */
          Array.prototype.forEach.call(body.querySelectorAll(".cob-city.is-on, .cob-all.is-on"), function (n) {
            if (n.dataset.key === k) n.classList.remove("is-on");
          });
        });
        row.appendChild(chip);
      });
      selBox.appendChild(row);
      selBox.hidden = false;
    }

    /* صفحه‌ی ساده‌ی ترتیب شهرها: هر شهر یک ردیف با شماره و دکمه‌های بزرگ بالا/پایین */
    function openOrder() {
      var keys = Object.keys(picked);
      var pane = el("div", "cob-order");
      pane.innerHTML =
        '<div class="co-head"><h3>ترتیب شهرها در صفحه اول</h3>' +
        '<p>شهری که بالاتر باشد، در صفحه اول جلوتر نشان داده می‌شود. با دکمه‌های ▲ و ▼ جابه‌جا کنید.</p></div>';
      var list = el("div", "co-list");
      pane.appendChild(list);

      function paintOrder(moved) {
        list.innerHTML = "";
        keys.forEach(function (k, i) {
          var c = picked[k];
          var row = el("div", "co-row" + (k === moved ? " is-moved" : ""));
          row.appendChild(el("span", "co-num", toFa(i + 1)));
          row.appendChild(el("span", "co-name", esc(c.name) + (c.isProvince ? ' <small>(کل استان)</small>' : "")));
          var up = el("button", "co-btn", "▲"); up.type = "button";
          up.setAttribute("aria-label", "بالاتر");
          up.disabled = i === 0;
          var dn = el("button", "co-btn", "▼"); dn.type = "button";
          dn.setAttribute("aria-label", "پایین‌تر");
          dn.disabled = i === keys.length - 1;
          up.addEventListener("click", function () { keys.splice(i, 1); keys.splice(i - 1, 0, k); paintOrder(k); });
          dn.addEventListener("click", function () { keys.splice(i, 1); keys.splice(i + 1, 0, k); paintOrder(k); });
          row.appendChild(up); row.appendChild(dn);
          list.appendChild(row);
        });
      }
      paintOrder();

      var foot = el("div", "cob-foot");
      var back = el("button", "cob-skip", "بازگشت"); back.type = "button";
      back.addEventListener("click", function () { pane.remove(); });
      var save = el("button", "cob-confirm", "ذخیره ترتیب"); save.type = "button";
      save.addEventListener("click", function () {
        var next = {};
        keys.forEach(function (k) { next[k] = picked[k]; });
        picked = next;
        applyPicked(keys.map(function (k) { return picked[k]; }));
        close();
        if (typeof toast === "function") toast("ترتیب شهرها ذخیره شد");
      });
      foot.appendChild(back); foot.appendChild(save);
      pane.appendChild(foot);
      wrap.appendChild(pane);
    }

    fetch("data/provinces.json").then(function (r) { return r.json(); }).then(function (d) {
      var provinces = d.provinces || {};
      var names = Object.keys(provinces);

      function cityChip(name, prov) {
        var sel = { slug: citySlugFor(name), name: name, province: prov || "" };
        var b = el("button", "cob-city" + (picked[selKey(sel)] ? " is-on" : ""));
        b.type = "button";
        b.dataset.key = selKey(sel);
        b.innerHTML = '<span class="cob-tick">' + SogIcon("check", 13, 2.4) + '</span>' +
          "<span class=\"cob-cname\">" + esc(name) + "</span>" +
          (prov && opts.showProv ? '<span class="cob-prov">' + esc(prov) + "</span>" : "");
        b.addEventListener("click", function () { toggle(sel, b); });
        return b;
      }

      function paint(q) {
        body.innerHTML = "";
        var term = normalize(q || "");

        if (term) {
          var hits = [];
          names.forEach(function (p) {
            (provinces[p] || []).forEach(function (c) {
              if (normalize(c).indexOf(term) !== -1 || normalize(p).indexOf(term) !== -1) hits.push({ city: c, prov: p });
            });
          });
          if (!hits.length) { body.appendChild(el("p", "cob-empty", "شهری با این نام پیدا نشد.")); return; }
          var listBox = el("div", "cob-cities");
          hits.slice(0, 80).forEach(function (h) {
            opts.showProv = true;
            listBox.appendChild(cityChip(h.city, h.prov));
          });
          body.appendChild(listBox);
          return;
        }

        opts.showProv = false;
        names.forEach(function (p) {
          var item = el("div", "cob-item");
          var h = el("button", "cob-head-row"); h.type = "button";
          h.setAttribute("aria-expanded", "false");
          h.innerHTML = '<span class="cob-name">' + esc(p) + '</span>' +
            '<span class="cob-count">' + toFa((provinces[p] || []).length) + '</span>' +
            '<span class="cob-chev">' + SogIcon("chevron", 20) + '</span>';

          var provSel = { slug: "p-" + citySlugFor(p), name: p, isProvince: true, cities: provinces[p] || [] };
          var all = el("span", "cob-all" + (picked[selKey(provSel)] ? " is-on" : ""), "کل استان");
          all.dataset.key = selKey(provSel);
          all.setAttribute("role", "button");
          all.addEventListener("click", function (e) {
            e.preventDefault(); e.stopPropagation();
            toggle(provSel, all);
          });
          h.insertBefore(all, h.querySelector(".cob-chev"));

          var sub = el("div", "cob-sub");
          (provinces[p] || []).forEach(function (c) { sub.appendChild(cityChip(c, p)); });

          h.addEventListener("click", function () {
            var open = item.classList.toggle("is-open");
            h.setAttribute("aria-expanded", open ? "true" : "false");
          });
          item.appendChild(h); item.appendChild(sub);
          body.appendChild(item);
        });
      }

      paint("");
      input.addEventListener("input", function () { paint(input.value); });
    }).catch(function () {
      body.innerHTML = "";
      body.appendChild(el("p", "cob-empty", "فهرست شهرها بارگذاری نشد؛ بعداً دوباره تلاش کنید."));
    });
  }

  /* برچسب دکمه‌ی شهر در هدر: نام شهر یا «n شهر» */
  function paintCityBtn() {
    var lbl = document.getElementById("cityBtnLabel");
    if (!lbl) return;
    var sel = state.sel.length ? state.sel : [];
    if (!sel.length) lbl.textContent = "کل ایران";
    else if (sel.length === 1) lbl.textContent = sel[0].name;
    else lbl.textContent = toFa(sel.length) + " شهر";
  }

  /* ---------- رندر نوار شهرها ---------- */
  function renderCities() {
    var bar = document.getElementById("cityBar");
    bar.innerHTML = "";
    SogStore.setSelCities(state.sel);   /* انتخاب کاربر بین بازدیدها می‌ماند */
    paintCityBtn();

    var list = orderedCities();

    /* «کل ایران» ثابت و بیرون از نوارِ اسکرول‌شونده است */
    var all = null;
    list = list.filter(function (c) {
      if (c.featured && c.total_label) { all = c; return false; }
      return true;
    });
    var allBtn = document.getElementById("allIran");
    if (allBtn && all) {
      allBtn.classList.toggle("is-active", !state.sel.length);
      var totalNode = document.getElementById("allIranTotal");
      /* شمار «کل ایران»: درگذشتگان ثبت‌شده‌ی امسال (سال شمسی جاری) */
      var yearTotal = yearDeathsLabel();
      if (totalNode && !allBtn.dataset.bound) { countUp(totalNode, yearTotal); stretchAllName(allBtn, yearTotal); }
      if (!allBtn.dataset.bound) {
        allBtn.dataset.bound = "1";
        allBtn.addEventListener("click", function () {
          state.sel = []; state.city = "all"; state.year = null; renderCities(); renderFeed();
        });
      }
    }

    /* فقط شهرهای انتخابی کاربر در نوار نشان داده می‌شوند */
    var mine = myCities();

    mine.forEach(function (c) {
      var chip = el("button", "city-chip is-mine");
      chip.type = "button";
      chip.dataset.slug = c.slug || "";
      if (isSelected(c)) chip.classList.add("is-active");
      chip.appendChild(el("span", "chip-label", c.name));

      /* تعداد آگهی‌های همان شهر/استان */
      var n = countForChip(c);
      if (n > 0) chip.appendChild(el("span", "chip-badge" + (n > 99 ? " is-max" : ""), badgeNum(n)));

      chip.addEventListener("click", function () {
        if (isSelected(c)) state.sel = state.sel.filter(function (x) { return selKey(x) !== selKey(c); });
        else state.sel = state.sel.concat([c]);
        state.year = null;
        renderCities(); renderFeed();
      });

      bar.appendChild(chip);
      chip.style.touchAction = "pan-x";
      makeChipDraggable(chip, bar);
    });

    /* «نزدیک من» بعد از شهرهای کاربر */
    var gps = el("button", "city-chip is-gps",
      '<span class="chip-label">نزدیک من</span>' + SogIcon("pin", 15));
    gps.type = "button";
    gps.addEventListener("click", useNearMe);
    bar.appendChild(gps);

    /* «انتخاب شهر +» همیشه انتهای ردیف؛ همان صفحه‌ی استان و شهر */
    var add = el("button", "city-chip is-add");
    add.type = "button";
    add.innerHTML = '<span class="chip-label">انتخاب شهر</span><span class="add-plus">+</span>';
    add.addEventListener("click", function () { openProvincePicker({ multi: true }); });
    bar.appendChild(add);
  }

  /* «کل ایران» به عرض عددِ زیرش کشیده می‌شود تا دو سطر هم‌اندازه دیده شوند */
  function stretchAllName(btn, label) {
    var name = btn.querySelector(".ai-name"), total = btn.querySelector(".ai-total");
    if (!name || !total) return;
    function apply() {
      name.style.transform = "none";
      /* عرض نهایی عدد با یک نمونه‌ی پنهان اندازه گرفته می‌شود (نه مقدار در حال شمارش) */
      var probe = total.cloneNode(false);
      probe.textContent = label;
      probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap";
      btn.appendChild(probe);
      var tw = probe.getBoundingClientRect().width;
      probe.remove();
      var nw = name.getBoundingClientRect().width;
      if (!tw || !nw) return;
      var k = Math.max(0.75, Math.min(1.6, tw / nw));
      name.style.transform = "scaleX(" + k.toFixed(3) + ")";
    }
    apply();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(apply);
  }

  /* ---------- انیمیشن شمارش عدد آگهی‌ها ---------- */
  var countedOnce = false;
  function yearDeathsLabel() {
    var y = thisJYear();
    var n = DATA.listings.filter(function (it) { return +toEn(String(it.death_year || "")) === y; }).length;
    /* جداکننده‌ی هزارگان «/» مثل قبل */
    return toFa(String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "/"));
  }
  function countUp(node, label) {
    if (countedOnce) { node.textContent = label; return; }
    var target = parseInt(toEn(label).replace(/[^0-9]/g, ""), 10);
    if (!target || !isFinite(target)) { node.textContent = label; return; }
    countedOnce = true;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { node.textContent = label; return; }
    /* جداکننده‌ی هزارگان مطابق برچسب اصلی («/» یا «,») */
    var sepMatch = toEn(label).match(/[^0-9۰-۹]/);
    var sep = sepMatch ? sepMatch[0] : "";
    function fmt(n) {
      var s = String(n), out = "";
      for (var i = 0; i < s.length; i++) {
        if (i > 0 && (s.length - i) % 3 === 0 && sep) out += sep;
        out += s[i];
      }
      return toFa(out);
    }
    var dur = 1200, t0 = 0;
    node.classList.add("is-counting");
    function step(ts) {
      if (!t0) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur);
      var e = 1 - Math.pow(1 - p, 3);          /* نرم‌شدن در انتها */
      node.textContent = fmt(Math.round(target * e));
      if (p < 1) requestAnimationFrame(step);
      else { node.textContent = label; node.classList.remove("is-counting"); }
    }
    requestAnimationFrame(step);
  }

  /* ---------- نوار ابزار (نزدیک‌من، فیلتر نوع مراسم، مرتب‌سازی) ---------- */
  function renderToolbar() {
    var bar = document.getElementById("toolbar");
    if (!bar) return;
    bar.innerHTML = "";

    // نزدیک من (GPS)
    var gps = el("button", "tool-chip tool-gps",
      SogIcon("pin", 15) + ' نزدیک من');
    gps.type = "button";
    gps.addEventListener("click", useNearMe);
    bar.appendChild(gps);

    bar.appendChild(el("span", "tool-sep"));

    // فیلتر نوع مراسم
    CEREMONY_TYPES.forEach(function (c) {
      var chip = el("button", "tool-chip" + (state.ceremony === c.type ? " is-active" : ""), c.label);
      chip.type = "button";
      chip.addEventListener("click", function () {
        state.ceremony = (state.ceremony === c.type ? null : c.type);
        state.year = null; renderToolbar(); renderFeed();
      });
      bar.appendChild(chip);
    });

    bar.appendChild(el("span", "tool-sep"));

    // مرتب‌سازی
    var sortLabel = state.sort === "soonest" ? "نزدیک‌ترین مراسم" : "جدیدترین";
    var sort = el("button", "tool-chip",
      SogIcon("sort", 14) + ' ' + sortLabel);
    sort.type = "button";
    sort.addEventListener("click", function () { state.sort = state.sort === "newest" ? "soonest" : "newest"; renderToolbar(); renderFeed(); });
    bar.appendChild(sort);
  }

  /* «نزدیک من»: نزدیک‌ترین شهر بر اساس GPS */
  function useNearMe() {
    if (!navigator.geolocation) { alert("موقعیت‌یابی در این مرورگر پشتیبانی نمی‌شود."); return; }
    var chip = document.querySelector(".is-gps .chip-label");
    if (chip) chip.textContent = "در حال یافتن…";
    navigator.geolocation.getCurrentPosition(function (pos) {
      var la = pos.coords.latitude, lo = pos.coords.longitude, best = null, bestD = Infinity;
      DATA.cities.forEach(function (c) {
        if (c.lat == null) return;
        var d = Math.pow(c.lat - la, 2) + Math.pow(c.lng - lo, 2);
        if (d < bestD) { bestD = d; best = c; }
      });
      if (best) {
        addMyCities([{ slug: best.slug, name: best.name }]);
        state.sel = [{ slug: best.slug, name: best.name }];
        state.year = null; state.sort = "soonest";
        renderCities(); renderToolbar(); renderFeed();
      }
    }, function () {
      alert("دسترسی به موقعیت داده نشد. لطفاً شهر را دستی انتخاب کنید.");
      renderToolbar();
    }, { timeout: 8000 });
  }

  /* جستجوی صوتی فارسی (Web Speech API) */
  function bindVoice() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var mic = document.getElementById("micBtn");
    if (!SR || !mic) return;
    mic.hidden = false;
    var rec = new SR();
    rec.lang = "fa-IR"; rec.interimResults = false; rec.maxAlternatives = 1;
    /* شمارش معکوس پنج‌ثانیه‌ای کنار میکروفون هنگام شنیدن */
    var timer = el("span", "mic-timer");
    timer.hidden = true;
    /* کنار خود میکروفون می‌نشیند تا همیشه دیده شود */
    if (mic.parentNode) mic.parentNode.insertBefore(timer, mic);
    else mic.appendChild(timer);
    var tick;

    function startCountdown() {
      var left = 5;
      timer.hidden = false;
      timer.textContent = faNum(left);
      clearInterval(tick);
      tick = setInterval(function () {
        left--;
        if (left <= 0) {
          clearInterval(tick);
          timer.textContent = faNum(0);
          setTimeout(function () { timer.hidden = true; }, 300);
          try { rec.stop(); } catch (e) {}
          return;
        }
        timer.textContent = faNum(left);
      }, 1000);
    }
    function stopCountdown() { clearInterval(tick); timer.hidden = true; }

    if (window.SogSearch) {
      mic.hidden = false;
      mic.addEventListener("click", function () { SogSearch.open({ voice: true }); });
      return;
    }
    mic.addEventListener("click", function () {
      try { rec.start(); mic.classList.add("is-listening"); startCountdown(); } catch (e) {}
    });
    rec.onresult = function (e) {
      var text = e.results[0][0].transcript;
      var input = document.getElementById("searchInput");
      input.value = text; state.query = text; state.year = null; renderFeed();
    };
    rec.onend = function () { mic.classList.remove("is-listening"); stopCountdown(); };
    rec.onerror = function () { mic.classList.remove("is-listening"); stopCountdown(); };
  }

  /* متن‌های طولانی کارت: همیشه تک‌خطی؛ اگر جا نشد، آرام رفت‌وبرگشت حرکت می‌کنند. */
  function marquee(node) {
    node.classList.add("mq");
    requestAnimationFrame(function () {
      var inner = node.querySelector(".mq-inner");
      if (!inner) return;
      var over = inner.scrollWidth - node.clientWidth;
      if (over <= 4) return;
      node.classList.add("is-marquee");
      node.style.setProperty("--mq-shift", over + "px");
      node.style.setProperty("--mq-dur", Math.max(5, over / 16).toFixed(1) + "s");
    });
  }

  /* روز هفته: اگر ذخیره نشده (مثل اطلاعیه‌ی فوری)، از خود تاریخ حساب می‌شود */
  function weekdayOf(item) {
    if (item.event_weekday) return item.event_weekday;
    var p = toEn(item.event_date_jalali || "").split("/");
    if (p.length !== 3 || !window.SogUtil || !SogUtil.jalaliWeekday) return "";
    return SogUtil.jalaliWeekday(+p[0], +p[1], +p[2]) || "";
  }

  function zoomPhoto(node, item) {
    node.classList.add("zoomable");
    node.setAttribute("data-full", item.photo);
    node.setAttribute("role", "button");
    node.setAttribute("aria-label", "نمایش بزرگ تصویر " + (item.deceased_name || ""));
  }

  /* ---------- کارت آگهی ---------- */
  function listingCard(item) {
    var card = el("article", "listing-card");
    card.dataset.id = item.id;

    var photo = el("div", "listing-photo");
    if (item.photo) { photo.style.backgroundImage = 'url("' + item.photo + '")'; zoomPhoto(photo, item); }

    var body = el("div", "listing-body");

    // بالای کارت: برچسب‌ها + بوکمارک
    var notice = isNotice(item);
    if (notice) card.classList.add("is-notice");

    var top = el("div", "listing-top");
    var tags = el("div", "tags");
    if (item.pending) tags.appendChild(el("span", "tag is-review", "در انتظار تأیید"));
    /* اطلاعیه‌ی سوگ سریع: چیپ ردیف خودش را می‌گیرد تا یک‌خطی جا شود */
    var noticeTag = notice
      ? el("div", "notice-line", '<span class="tag is-pending">' +
          '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">' +
          '<path d="M12 2c.6 5.2 4.8 9.4 10 10-5.2.6-9.4 4.8-10 10-.6-5.2-4.8-9.4-10-10 5.2-.6 9.4-4.8 10-10z" fill="currentColor"/></svg>' +
          '<span class="notice-shine">اطلاعیه درگذشت</span></span>')
      : null;
    if (item.is_past) tags.appendChild(el("span", "tag", "سال‌های گذشته"));
    if (!notice) {
      (item.ceremony_labels || []).forEach(function (lbl) {
        var t = el("span", "tag", lbl);
        t.dataset.type = item.ceremony_type;
        tags.appendChild(t);
      });
    }

    var actions = el("div", "card-actions");
    actions.style.cssText = "display:flex;align-items:flex-start;order:2";
    /* سوگ فوری زنگوله ندارد؛ «اطلاع دهید» در نمای بازشده‌ی آن است */
    if (!notice) {
      var saved = SogStore.isSaved(item.id);
      var bm = el("button", "bookmark-btn" + (saved ? " is-saved" : ""));
      bm.type = "button";
      bm.setAttribute("aria-label", "ذخیره");
      bm.innerHTML = bookmarkSvg(saved);
      bm.addEventListener("click", function (e) {
        e.stopPropagation();
        var now = SogStore.toggleSaved(item.id);
        bm.classList.toggle("is-saved", now);
        bm.innerHTML = bookmarkSvg(now);
      });
      actions.appendChild(bm);
    }
    top.appendChild(tags);
    top.appendChild(actions);

    var name = el("h3", "listing-name", '<span class="mq-inner">' + martyrTag(item) + esc(item.deceased_name) + '</span>');

    var meta = el("div", "listing-meta");
    meta.innerHTML = '<span class="mq-inner">' +
      '<span class="meta-date">' +
      (weekdayOf(item) ? weekdayOf(item) + " " : "") + item.event_date_jalali + '</span>' +
      (oneCitySelected() || !item.city ? "" : '<span class="sep"></span>' +
      '<span class="meta-city">' + esc(item.city) + '</span>') + '</span>';
    marquee(name); marquee(meta);

    if (!notice || item.pending) body.appendChild(top);   /* سوگ فوری ردیف بالای خالی ندارد */
    if (noticeTag) body.appendChild(noticeTag);
    body.appendChild(name);
    body.appendChild(meta);

    card.appendChild(photo);
    card.appendChild(body);

    card.addEventListener("click", function () {
      SogStore.markSeen(item.id);
      /* اطلاعیه هنوز صفحه‌ی کاملی ندارد؛ همان چیزی که ثبت شده را نشان می‌دهیم */
      if (notice) { openNoticeSheet(item); return; }
      openListingSheet(item);
    });

    return card;
  }

  /* اطلاعیه‌ی سوگ سریع: مراسمی ثبت نشده است */
  function isNotice(item) {
    if (item.is_past) return false;
    return !!item.is_notice || !(item.ceremony_labels && item.ceremony_labels.length);
  }
  /* آیا روی همین دستگاه شماره ثبت کرده‌ایم؟ */
  function noticeMine(id) {
    try { return (JSON.parse(localStorage.getItem("sog:notifyMine")) || []).indexOf(String(id)) !== -1; }
    catch (e) { return false; }
  }
  function markNoticeMine(id) {
    try {
      var a = JSON.parse(localStorage.getItem("sog:notifyMine")) || [];
      if (a.indexOf(String(id)) === -1) a.push(String(id));
      localStorage.setItem("sog:notifyMine", JSON.stringify(a));
    } catch (e) {}
  }

  function unmarkNoticeMine(id) {
    try {
      var a = (JSON.parse(localStorage.getItem("sog:notifyMine")) || []).filter(function (x) { return x !== String(id); });
      localStorage.setItem("sog:notifyMine", JSON.stringify(a));
    } catch (e) {}
  }

  function bellSvg(filled) {
    var svg = SogIcon("bell", 20);
    return filled ? svg.replace('fill="none"', 'fill="currentColor"') : svg;
  }

  /* لینک اشتراکِ سوگ فوری: صفحه‌ی اصلی با همین پاپ‌آپ باز */
  function noticeUrl(id) {
    return location.origin + location.pathname.replace(/[^/]*$/, "") + "index.html?notice=" + encodeURIComponent(id);
  }

  /* ---------- کادر اطلاعیه‌ی سوگ ----------
     کلیک روی کارتِ ثبت سریع، به‌جای صفحه‌ی تکی، همین کادر را باز می‌کند و
     دقیقاً همان چیزی را نشان می‌دهد که هنگام ثبت پر شده است. */
  /* ---------- نمایش سریع آگهی عادی (پاپ‌آپ پایین) ----------
     اطلاعات مهم: مراسم پیش رو، زمان و مکان، خانواده؛ «جزئیات کامل» به صفحه‌ی تکی می‌رود.
     جزئیات تکمیلی (اگر در data/details.json باشد) یک‌بار و تنبل بارگذاری می‌شود. */
  var DETAILS = null;
  function loadDetails() {
    if (DETAILS) return Promise.resolve(DETAILS);
    return fetch("data/details.json").then(function (r) { return r.json(); })
      .then(function (d) { DETAILS = d || {}; return DETAILS; })
      .catch(function () { DETAILS = {}; return DETAILS; });
  }
  /* ---------- سبک مشترک پاپ‌آپ‌ها ----------
     پنل شناور با گوشه‌های گرد؛ کارت تیره‌ی اطلاعات (عکس، نام، فهرست «عنوان : مقدار»
     با خط طلایی)، ردیف دکمه‌های دایره‌ای و دکمه‌ی جدای «بستن» زیر پنل. */
  function popFacts(list) {
    var li = list.filter(function (f) { return f[1]; }).map(function (f) {
      return "<li>" + (f[0] ? '<span class="pf-k">' + esc(f[0]) + "</span> : " : "") + esc(f[1]) + "</li>";
    }).join("");
    return li ? '<ul class="pop-facts">' + li + "</ul>" : "";
  }
  /* زمان نسبی: کمتر از ۱۵ دقیقه «دقایقی پیش»، ۱۵–۲۹ «یک ربع پیش»، ۳۰–۵۹ «۳۰ دقیقه پیش»،
     بعد ساعت‌ها، دیروز، n روز پیش، هفته پیش، ماه پیش، سال پیش */
  function agoText(d) {
    var now = new Date(), min = Math.floor((now - d) / 60000);
    if (min < 15) return "دقایقی پیش";
    if (min < 30) return "یک ربع پیش";
    if (min < 60) return "۳۰ دقیقه پیش";
    var h = Math.floor(min / 60);
    if (h < 24) return h === 1 ? "یک ساعت پیش" : h === 2 ? "دو ساعت پیش" : faNum(h) + " ساعت پیش";
    var a = new Date(now.getFullYear(), now.getMonth(), now.getDate()), b = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var days = Math.max(1, Math.round((a - b) / 86400000));
    if (days === 1) return "دیروز";
    if (days === 2) return "پریروز";
    if (days < 7) return faNum(days) + " روز پیش";
    if (days < 30) { var w = Math.floor(days / 7); return w === 1 ? "هفته پیش" : faNum(w) + " هفته پیش"; }
    if (days < 365) { var m = Math.floor(days / 30); return m === 1 ? "ماه پیش" : faNum(m) + " ماه پیش"; }
    var y = Math.floor(days / 365); return y === 1 ? "سال پیش" : faNum(y) + " سال پیش";
  }
  /* زمان ثبت آگهی؛ اگر ثبت ساعت نداشت، خالی */
  function postedTime(item) {
    var v = item.posted_at || (/T\d/.test(item.created_at || "") ? item.created_at : "");
    /* آگهی‌های قدیمیِ ثبت‌شده روی همین دستگاه: شناسه‌شان (draft-زمان) ساعت ثبت را دارد */
    var m = !v && /^draft-(\d{12,})$/.exec(String(item.id || ""));
    if (m) v = +m[1];
    if (!v) return "";
    var d = new Date(v);
    if (isNaN(d.getTime())) return "";
    return agoText(d);
  }
  /* سربرگ پاپ‌آپ‌ها: ضربدر سمت راست و دستگیره‌ی کشیدن در وسط */
  var POP_BAR = '<div class="pop-bar"><button type="button" class="pop-x" aria-label="بستن">' + SogIcon("close", 22) +
    '</button><i class="pop-handle" aria-hidden="true"></i></div>';
  function bindPopX(sheet, done) {
    sheet.querySelector(".pop-x").addEventListener("click", function () { done(); });
  }
  /* نوار زمان پایین کارت: آیکون + تاریخ، و وضعیت در سمت چپ */
  function popStrip(icon, main, side, sideCls) {
    if (!main && !side) return "";
    return '<div class="pop-strip">' + SogIcon(icon, 18) + '<span class="ps-main">' + main + "</span>" +
      (side ? '<span class="ps-side ' + (sideCls || "") + '">' + esc(side) + "</span>" : "") + "</div>";
  }
  /* وضعیت مراسم نسبت به امروز؛ مراسمِ امروز که ساعت پایانش گذشته باشد، برگزارشده است */
  function eventStatus(item, timeTo) {
    if (!eventDateOf(item)) return { done: false, text: "", cls: "" };
    var d = daysPast(item);
    if (d === 0) {
      var t = /(\d{1,2}):(\d{2})/.exec(toEn(timeTo || "")), n = new Date();
      if (t && n.getHours() * 60 + n.getMinutes() > +t[1] * 60 + +t[2]) d = 1;
    }
    if (d > 0) return { done: true, text: "برگزار شد", cls: "is-done" };
    if (d === 0) return { done: false, text: "امروز", cls: "is-soon" };
    return { done: false, text: d === -1 ? "فردا" : faNum(-d) + " روز دیگر", cls: "is-soon" };
  }

  /* ---------- یادآوری از داخل پاپ‌آپ ----------
     مراسم پیش رو: خود مراسم؛ برگزارشده یا سال‌های گذشته: سالگرد بعدی.
     در «حساب من ← اعلان» ثبت می‌شود و فایل تقویم هم به گوشی داده می‌شود. */
  function reminderFor(item, done, time) {
    if (!done && !item.is_past) {
      if (!eventDateOf(item)) return null;
      return { key: item.id + "|" + (item.ceremony_type || "event"), jd: toEn(item.event_date_jalali), time: time,
               title: (item.ceremony_labels || []).join(" / ") || "مراسم" };
    }
    var q = [item.death_date, item.event_date_jalali].map(function (x) { return toEn(x || "").split("/").map(Number); })
      .filter(function (x) { return x.length === 3 && x[0] && x[1] && x[2]; })[0];
    if (!q || !window.SogUtil) return null;
    var t = SogUtil.todayJalali();
    var y = Math.max(q[0] + 1, q[1] * 100 + q[2] > t.m * 100 + t.d ? t.y : t.y + 1);
    var day = Math.min(q[2], SogUtil.jalaliMonthLength(y, q[1]));
    return { key: item.id + "|salgard-next", jd: y + "/" + q[1] + "/" + day, time: "", title: "سالگرد" };
  }
  function saveIcs(item, rem) {
    var q = rem.jd.split("/").map(Number), g = SogUtil.jalaliToGregorian(q[0], q[1], q[2]);
    var t = /(\d{1,2}):(\d{2})/.exec(toEn(rem.time || "")), h = t ? +t[1] : 9, m = t ? +t[2] : 0;
    function p2(n) { return (n < 10 ? "0" : "") + n; }
    var day = g.y + p2(g.m) + p2(g.d) + "T", title = rem.title + " — " + item.deceased_name;
    var ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Sog//fa", "BEGIN:VEVENT",
      "UID:sog-" + rem.key.replace("|", "-") + "@sog",
      "DTSTART:" + day + p2(h) + p2(m) + "00", "DTEND:" + day + (h < 22 ? p2(h + 2) + p2(m) : "2359") + "00",
      "SUMMARY:" + title, "LOCATION:" + placeText(item),
      "BEGIN:VALARM", "TRIGGER:-PT3H", "ACTION:DISPLAY", "DESCRIPTION:" + title, "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    a.download = "sog-yadavari.ics"; a.click();
  }
  function popRemind(item, rem) {
    if (!rem) return null;
    var b = popAct("", "");
    function paint(on) {
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      var svg = SogIcon("bell", 24);
      b.querySelector(".pa-ic").innerHTML = on ? svg.replace('fill="none"', 'fill="currentColor"') : svg;
      b.querySelector(".pa-lbl").textContent = on ? "یادآوری روشن" : "یادآوری";
    }
    function isOn() { var r = SogStore.getReminders()[rem.key]; return !!(r && r.on); }
    paint(isOn());
    b.addEventListener("click", function () {
      if (isOn()) { SogStore.removeReminder(rem.key); paint(false); toast("یادآوری خاموش شد."); return; }
      var words = pastDateWords(rem.jd);
      SogStore.addReminder({ key: rem.key, id: item.id, name: item.deceased_name, photo: item.photo || "", title: rem.title, date: words });
      paint(true);
      toast("یادآوری " + rem.title + " (" + words + ") ثبت شد.");
      saveIcs(item, rem);
    });
    return b;
  }
  function popPhoto(item) {
    return '<span class="nt-photo pop-photo' + (item.photo ? ' zoomable" role="button" aria-label="نمایش بزرگ تصویر" data-full="' +
      esc(item.photo).replace(/"/g, "&quot;") + '" style="background-image:url(\'' + item.photo + '\')"' : '"') + "></span>";
  }
  function popAct(icon, label, cls) {
    var b = el("button", "pop-act" + (cls ? " " + cls : ""),
      '<span class="pa-ic">' + icon + '</span><span class="pa-lbl">' + label + "</span>");
    b.type = "button";
    return b;
  }
  var POP_ICON = {
    share: '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M13.5 4.5 21 11.6l-7.5 7.1v-4.2c-5.1 0-8.4 1.6-10.5 5 .8-5.5 3.7-9.6 10.5-10.4V4.5z" fill="currentColor"/></svg>',
    profile: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="3"/><circle cx="12" cy="10.5" r="2.6"/><path d="M8 17c.7-1.9 2.2-2.9 4-2.9s3.3 1 4 2.9"/><path d="M10 3.5h4"/></svg>'
  };
  function popBookmark(filled) {
    var svg = SogIcon("bookmark", 24);
    return filled ? svg.replace('fill="none"', 'fill="currentColor"') : svg;
  }

  /* متن سپاسگزاریِ قابل نمایش: نسخه‌ی ویرایش‌شده‌ی خانواده، متن آگهی یا جزئیات؛ پیش از موعد انتشار پنهان */
  function thanksTextOf(item, det) {
    if (item.thanks_at && Date.now() < new Date(item.thanks_at).getTime()) return "";
    var edited = window.SogStore && SogStore.getAckText ? SogStore.getAckText(item.id) : "";
    return String(edited || item.thanks || (det && det.acknowledgment && det.acknowledgment.text) || "").trim();
  }

  /* opts.past: مراسم برگزار شده (چهل روز گذشته) → اطلاعات اولیه + سپاسگزاری + پروفایل کامل */
  function openListingSheet(item, opts) {
    if (item.is_past) { openPastSheet(item); return; }
    var past = !!(opts && opts.past);
    var url = "listing.html?id=" + encodeURIComponent(item.id);
    var back = el("div", "sheet-backdrop");
    var sheet = el("div", "notify-sheet pop-sheet ls-sheet");
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", item.deceased_name);
    var closed = false;

    function done(viaPop) {
      if (closed) return; closed = true;
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onPop);
      if (!viaPop && (history.state || {}).ls) history.back();
      sheet.classList.remove("is-in"); back.classList.remove("is-in");
      setTimeout(function () { sheet.remove(); back.remove(); document.body.style.overflow = ""; }, 200);
    }
    function onPop() { done(true); }
    function onKey(e) { if (e.key === "Escape") done(); }

    function paint(det) {
      det = det || {};
      var fam = det.family || {};
      var father = (fam.father && fam.father.name) || item.father || "";
      var tayefe = (fam.father && fam.father.tayefe) || item.tayefe || "";
      var deathDate = item.death_date || (det.death && det.death.date) || "";
      var facts = popFacts([["پدر", father], ["طایفه", tayefe], ["درگذشت", deathDate], ["شهر", placeText(item)]]);

      /* تاریخ همیشه از خود آگهی؛ ساعت و مکان از مراسمِ هم‌نوع در جزئیات */
      var cer = (det.ceremonies || []).filter(function (c) { return c.type === item.ceremony_type; })[0] || null;
      var when = (weekdayOf(item) ? weekdayOf(item) + " " : "") + item.event_date_jalali;
      var status = eventStatus(item, cer && cer.time_to);
      var time = cer && cer.time_from ? "ساعت " + cer.time_from + (cer.time_to ? " تا " + cer.time_to : "") : "";
      var labels = item.ceremony_labels || [];
      var cerName = labels.join(" / ") || (cer && cer.title) || "مراسم";

      var thanks = past ? thanksTextOf(item, det) : "";
      var section = past
        ? (thanks ? '<div class="pop-sec">' +
            '<div class="pop-sec-head">' + SogIcon("thanks", 16) + "<span>سپاسگزاری خانواده</span></div>" +
            '<p class="pop-thanks">' + esc(thanks) + "</p>" +
            '<div class="pop-sign">خانواده‌ی سوگوار</div>' +
          "</div>" : "")
        : "";

      sheet.innerHTML =
        POP_BAR +
        '<div class="pop-panel">' +
          '<div class="pop-card">' +
            '<div class="pop-top">' +
              '<div class="pop-head">' +
                '<span class="pop-badge">' + esc(cerName) + "</span>" +
                '<h3 class="pop-name">' + martyrTag(item) + esc(item.deceased_name) + "</h3>" +
                (det.subtitle ? '<p class="pop-sub">' + esc(det.subtitle) + "</p>" : "") +
                facts +
              "</div>" +
              popPhoto(item) +
            "</div>" +
            popStrip("calendar", "<span>" + esc(when) + "</span>" + (time ? "<span>" + esc(time) + "</span>" : ""), status.text, status.cls) +
            section +
          "</div>" +
          '<div class="pop-acts"></div>' +
        "</div>";

      var acts = sheet.querySelector(".pop-acts");
      var sh = popAct(POP_ICON.share, "اشتراک / استوری", "is-share");
      sh.addEventListener("click", function () {
        var full = new URL(url, location.href).href;
        if (window.SogStoryMaker) {
          done();
          SogStoryMaker.open({
            deceased_name: item.deceased_name, photo: item.photo,
            family: { father: { name: father, tayefe: tayefe } }
          }, { label: labels.join(" / ") || "آگهی سوگ", shareLabel: "استوری / اشتراک",
               text: "آگهی سوگ " + item.deceased_name + " — سایت سوگ", url: full });
        } else if (navigator.share) navigator.share({ title: item.deceased_name, url: full }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(full).then(function () { toast("پیوند آگهی کپی شد."); });
      });
      acts.appendChild(sh);
      var saved = SogStore.isSaved(item.id);
      var bm = popAct(popBookmark(saved), saved ? "ذخیره شد" : "ذخیره", saved ? "is-on" : "");
      bm.addEventListener("click", function () {
        var now = SogStore.toggleSaved(item.id);
        bm.classList.toggle("is-on", now);
        bm.innerHTML = '<span class="pa-ic">' + popBookmark(now) + '</span><span class="pa-lbl">' + (now ? "ذخیره شد" : "ذخیره") + "</span>";
        renderFeed();
      });
      acts.appendChild(bm);
      var rem = popRemind(item, reminderFor(item, status.done, cer && cer.time_from));
      if (rem) acts.appendChild(rem);

      /* دکمه‌ی اصلی: پیش از مراسم به زمان و نشانی می‌برد، بعد از آن صفحه‌ی یادبود است */
      var more = el("a", "pop-main",
        "<span>" + (status.done ? "صفحه یادبود" : "زمان و نشانی مراسم") + "</span>" + SogIcon("chevLeft", 18));
      more.href = url;
      sheet.querySelector(".pop-panel").appendChild(more);
      bindPopX(sheet, done);
    }

    paint(null);
    loadDetails().then(function (d) { if (!closed && d[item.id]) paint(d[item.id]); });

    back.addEventListener("click", function () { done(); });
    var y0 = null;
    sheet.addEventListener("touchstart", function (e) { y0 = sheet.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
    sheet.addEventListener("touchmove", function (e) {
      if (y0 == null) return;
      var dy = e.touches[0].clientY - y0;
      if (dy > 0) sheet.style.transform = "translateY(" + dy + "px)";
    }, { passive: true });
    sheet.addEventListener("touchend", function (e) {
      if (y0 == null) return;
      var dy = e.changedTouches[0].clientY - y0; y0 = null;
      sheet.style.transform = "";
      if (dy > 90) done();
    });
    document.addEventListener("keydown", onKey);
    /* دکمه‌ی برگشت گوشی پاپ‌آپ را می‌بندد، نه صفحه را */
    history.pushState({ ls: 1 }, "");
    window.addEventListener("popstate", onPop);
    document.body.appendChild(back); document.body.appendChild(sheet);
    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () { sheet.classList.add("is-in"); back.classList.add("is-in"); });
  }

  /* ---------- سوگ سال‌های گذشته (ثبت‌شده از فرم کوتاه) ----------
     صفحه‌ی تکی ندارد؛ همه‌ی اطلاعاتش در همین پاپ‌آپ پایین است. */
  function pastDateWords(s) {
    var q = toEn(s || "").split("/").map(Number);
    if (!q[0]) return "";
    return (q[2] ? toFa(q[2]) + " " : "") + (q[1] ? MONTHS[q[1] - 1] + " " : "") + (q[1] ? "" : "سال ") + toFa(q[0]);
  }
  function openPastSheet(item) {
    var back = el("div", "sheet-backdrop");
    var sheet = el("div", "notify-sheet pop-sheet ls-sheet past-sheet");
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", item.deceased_name);
    var closed = false;
    function done(viaPop) {
      if (closed) return; closed = true;
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onPop);
      if (!viaPop && (history.state || {}).ls) history.back();
      sheet.classList.remove("is-in"); back.classList.remove("is-in");
      setTimeout(function () { sheet.remove(); back.remove(); document.body.style.overflow = ""; }, 200);
    }
    function onPop() { done(true); }
    function onKey(e) { if (e.key === "Escape") done(); }

    var dText = pastDateWords(item.death_date || item.event_date_jalali);
    var ago = thisJYear() - (+item.death_year || 0);
    var agoT = item.death_year && ago > 0 ? (ago === 1 ? "پارسال" : toFa(ago) + " سال پیش") : "";
    sheet.innerHTML =
      POP_BAR +
      '<div class="pop-panel">' +
        '<div class="pop-card">' +
          '<div class="pop-top">' +
            '<div class="pop-head">' +
              '<span class="pop-badge">به یاد درگذشته</span>' +
              '<h3 class="pop-name">' + martyrTag(item) + esc(item.deceased_name) + "</h3>" +
              popFacts([["پدر", item.father], ["طایفه", item.tayefe], ["شهر", placeText(item)]]) +
            "</div>" +
            popPhoto(item) +
          "</div>" +
          popStrip("calendar", "<span>درگذشت : " + esc(dText) + "</span>", agoT, "is-ago") +
          (item.burial_place ? '<div class="pop-sec"><div class="pop-sec-head">' + SogIcon("pin", 16) + "<span>آرامگاه</span></div>" +
            '<p class="pop-thanks">' + esc(item.burial_place) + "</p></div>" : "") +
        "</div>" +
        '<div class="pop-acts"></div>' +
      "</div>";

    var acts = sheet.querySelector(".pop-acts");
    var story = popAct(POP_ICON.share, "اشتراک / استوری", "is-share");
    story.addEventListener("click", function () {
      done();
      SogStoryMaker.open({
        deceased_name: item.deceased_name, photo: item.photo,
        family: { father: { name: item.father || "", tayefe: item.tayefe || "" } }
      }, {
        label: "به یاد درگذشته", shareLabel: "استوری / اشتراک",
        text: "به یاد " + item.deceased_name + " — سایت سوگ",
        url: noticeUrl(item.id)
      });
    });
    acts.appendChild(story);
    var bm = popAct("", "");
    function paintBm(on) {
      bm.classList.toggle("is-on", on);
      bm.querySelector(".pa-ic").innerHTML = popBookmark(on);
      bm.querySelector(".pa-lbl").textContent = on ? "ذخیره شد" : "ذخیره";
    }
    paintBm(SogStore.isSaved(item.id));
    bm.addEventListener("click", function () { paintBm(SogStore.toggleSaved(item.id)); renderFeed(); });
    acts.appendChild(bm);

    var rem = popRemind(item, reminderFor(item, true));
    if (rem) acts.appendChild(rem);
    bindPopX(sheet, done);

    back.addEventListener("click", function () { done(); });
    var y0 = null;
    sheet.addEventListener("touchstart", function (e) { y0 = sheet.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
    sheet.addEventListener("touchmove", function (e) {
      if (y0 == null) return;
      var dy = e.touches[0].clientY - y0;
      if (dy > 0) sheet.style.transform = "translateY(" + dy + "px)";
    }, { passive: true });
    sheet.addEventListener("touchend", function (e) {
      if (y0 == null) return;
      var dy = e.changedTouches[0].clientY - y0; y0 = null;
      sheet.style.transform = "";
      if (dy > 90) done();
    });
    document.addEventListener("keydown", onKey);
    history.pushState({ ls: 1 }, "");
    window.addEventListener("popstate", onPop);
    document.body.appendChild(back); document.body.appendChild(sheet);
    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () { sheet.classList.add("is-in"); back.classList.add("is-in"); });
  }

  function openNoticeSheet(item) {
    if (item.is_past) { openPastSheet(item); return; }
    var back = el("div", "sheet-backdrop");
    var sheet = el("div", "notify-sheet notice-sheet");
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");

    var needRender = false;
    function done() {
      document.removeEventListener("keydown", onKey);
      sheet.classList.remove("is-in"); back.classList.remove("is-in");
      setTimeout(function () { sheet.remove(); back.remove(); document.body.style.overflow = ""; }, 200);
      if (needRender) renderFeed();
    }

    function paintInfo() {
      sheet.classList.add("pop-sheet");
      var facts = popFacts([["پدر", item.father], ["طایفه", item.tayefe], ["شهر", placeText(item)]]);
      /* درگذشت: روز هفته + تاریخ + ساعت، در یک ردیف تمام‌عرض زیر عکس */
      var dDate = item.death_date || item.event_date_jalali || "";
      var dq = toEn(dDate).split("/");
      var dWeek = dq.length === 3 && window.SogUtil ? SogUtil.jalaliWeekday(+dq[0], +dq[1], +dq[2]) : (item.event_weekday || "");
      var dText = dDate ? (dWeek ? dWeek + " " : "") + dDate : "";
      /* زمان ثبت آگهی (نسبی: دقایقی پیش، یک ربع پیش، دیروز…)، روبروی درگذشت */
      var postedAt = postedTime(item);
      var deathRow = popStrip("clock", dText ? "<span>درگذشت : " + esc(dText) + "</span>" +
        (item.death_time ? "<span>ساعت " + esc(faNum(item.death_time)) + "</span>" : "") : "", postedAt, "is-ago");
      sheet.innerHTML =
        POP_BAR +
        '<div class="pop-panel">' +
          '<div class="pop-card">' +
            '<div class="pop-top">' +
              '<div class="pop-head">' +
                '<span class="pop-badge">اطلاعیه درگذشت</span>' +
                '<h3 class="pop-name">' + martyrTag(item) + esc(item.deceased_name) + "</h3>" +
                facts +
              "</div>" +
              popPhoto(item) +
            "</div>" +
            deathRow +
            '<div class="pop-sec"><p class="pop-thanks pop-clamp">' + esc(String(item.notice_text || "جزئیات مراسم متعاقباً اعلام خواهد شد").trim().replace(/\n\s*\n+/g, "\n")) + "</p></div>" +
          "</div>" +
          '<div class="pop-acts"></div>' +
        "</div>";

      /* متن بلند اطلاعیه فقط چند خط نمایش داده می‌شود؛ «ادامه‌ی متن» بقیه را باز می‌کند */
      var clampP = sheet.querySelector(".pop-clamp");
      if (clampP) requestAnimationFrame(function () {
        if (clampP.scrollHeight - clampP.clientHeight < 4) { clampP.classList.remove("pop-clamp"); return; }
        var more = el("button", "pop-more", "ادامه‌ی متن"); more.type = "button";
        more.addEventListener("click", function () {
          var open = clampP.classList.toggle("pop-clamp");
          more.textContent = open ? "ادامه‌ی متن" : "بستن متن";
        });
        clampP.parentNode.appendChild(more);
      });
      var acts = sheet.querySelector(".pop-acts");
      /* استوری / اشتراک: تصویر استوری همین‌جا ساخته می‌شود (سوگ فوری صفحه‌ی تکی ندارد) */
      var story = popAct(POP_ICON.share, "اشتراک / استوری", "is-share");
      story.addEventListener("click", function () {
        done();
        SogStoryMaker.open({
          deceased_name: item.deceased_name, photo: item.photo,
          family: { father: { name: item.father || "", tayefe: item.tayefe || "" } }
        }, {
          label: "اطلاعیه درگذشت", shareLabel: "استوری / اشتراک",
          text: "اطلاعیه درگذشت " + item.deceased_name + " — سایت سوگ",
          url: noticeUrl(item.id)
        });
      });
      acts.appendChild(story);
      var bell = popAct(SogIcon("bell", 24), "یادآوری");
      function paintBell(on) {
        bell.classList.toggle("is-on", on);
        bell.querySelector(".pa-ic").innerHTML = on ? SogIcon("bell", 24).replace('fill="none"', 'fill="currentColor"') : SogIcon("bell", 24);
        bell.querySelector(".pa-lbl").textContent = on ? "یادآوری روشن" : "یادآوری";
      }
      if (alreadyNotified(item)) paintBell(true);
      bell.addEventListener("click", function () {
        /* با حساب کاربری: همین‌جا روشن/خاموش می‌شود و پاپ‌آپ باز می‌ماند */
        var res = notifyWithAccount(item);
        if (res) { paintBell(res === "on"); needRender = true; return; }
        paintPhone();
      });
      acts.appendChild(bell);

      bindPopX(sheet, done);
    }

    function paintPhone() {
      /* حساب کاربری دارد: همان شماره‌ی حساب ثبت می‌شود و دوباره شماره نمی‌خواهیم */
      if (notifyWithAccount(item)) { done(); renderFeed(); return; }
      sheet.classList.remove("pop-sheet");
      sheet.innerHTML = '<div class="sheet-handle"></div>' + notifyInviteHtml(item);
      sheet.querySelector(".ns-cancel").addEventListener("click", paintInfo);
      sheet.querySelector(".ns-ok").addEventListener("click", goMakeAccount);
    }

    paintInfo();
    back.addEventListener("click", done);
    /* بستن: لمس بیرون، کشیدن به پایین یا Esc یا دکمه‌ی «بستن» */
    var y0 = null;
    sheet.addEventListener("touchstart", function (e) { y0 = sheet.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
    sheet.addEventListener("touchmove", function (e) {
      if (y0 == null) return;
      var dy = e.touches[0].clientY - y0;
      if (dy > 0) sheet.style.transform = "translateY(" + dy + "px)";
    }, { passive: true });
    sheet.addEventListener("touchend", function (e) {
      if (y0 == null) return;
      var dy = e.changedTouches[0].clientY - y0; y0 = null;
      sheet.style.transform = "";
      if (dy > 90) done();
    });
    function onKey(e) { if (e.key === "Escape") done(); }
    document.addEventListener("keydown", onKey);
    document.body.appendChild(back); document.body.appendChild(sheet);
    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () { sheet.classList.add("is-in"); back.classList.add("is-in"); });
  }

  function alreadyNotified(item) {
    var user = (window.SogStore && SogStore.getUser && SogStore.getUser()) || null;
    var k = user && user.phone ? SogStore.phoneKey(user.phone) : "";
    return /^09\d{9}$/.test(k) && SogStore.hasNotified(item.id, k);
  }

  /* «خبرم کنید»: با شماره‌ی حساب کاربری ثبت می‌شود؛ بدون حساب، دعوت به ساخت حساب */
  function notifyWithAccount(item) {
    var user = (window.SogStore && SogStore.getUser && SogStore.getUser()) || null;
    var k = user && user.phone ? SogStore.phoneKey(user.phone) : "";
    if (!/^09\d{9}$/.test(k)) return false;
    /* زدن دوباره: یادآوری خاموش می‌شود */
    if (SogStore.hasNotified(item.id, k)) {
      if (SogStore.removeNotify) SogStore.removeNotify(item.id, k);
      unmarkNoticeMine(item.id);
      toast("یادآوری غیرفعال شد.");
      return "off";
    }
    SogStore.addNotify(item.id, k);
    markNoticeMine(item.id);
    toast("ثبت شد؛ به‌محض مشخص شدن مراسم خبرتان می‌کنیم.");
    return "on";
  }
  function notifyInviteHtml(item) {
    return '<h3 class="ns-title">خبرم کنید</h3>' +
      '<p class="ns-sub">به‌محض اینکه زمان و مکان مراسم‌های ' + esc(item.deceased_name) +
        ' مشخص شد، به شما اطلاع می‌دهیم.</p>' +
      '<p class="ns-invite">برای دریافت خبر، ابتدا حساب کاربری خود را در سوگ بسازید.</p>' +
      '<div class="ns-actions">' +
        '<button type="button" class="ns-cancel">بازگشت</button>' +
        '<button type="button" class="ns-ok">ساخت حساب کاربری</button>' +
      "</div>";
  }
  function goMakeAccount() { location.href = "account.html"; }

  function openNotifySheet(item, bell) {
    var res = notifyWithAccount(item);
    if (res) {
      bell.classList.toggle("is-saved", res === "on");
      bell.innerHTML = bellSvg(res === "on");
      return;
    }
    var back = el("div", "sheet-backdrop");
    var sheet = el("div", "notify-sheet");
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.innerHTML = '<div class="sheet-handle"></div>' + notifyInviteHtml(item);
    function done() {
      sheet.remove(); back.remove();
      document.body.style.overflow = "";
    }
    back.addEventListener("click", done);
    sheet.querySelector(".ns-cancel").addEventListener("click", done);
    sheet.querySelector(".ns-ok").addEventListener("click", goMakeAccount);
    document.body.appendChild(back); document.body.appendChild(sheet);
    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () { sheet.classList.add("is-in"); back.classList.add("is-in"); });
  }

  function bookmarkSvg(filled) {
    var svg = SogIcon("bookmark", 20);
    return filled ? svg.replace('fill="none"', 'fill="currentColor"') : svg;
  }

  /* ---------- ماندگاری آگهی در صفحه‌ی اول ----------
     آگهی معمولی تا پایان روز چهلم (ساعت ۱۲ شبِ چهلم) در صفحه‌ی اول می‌ماند؛
     آگهی سالگرد تا پایان روزِ خود مراسم. پس از آن به کالکشن سال‌ها می‌رود. */
  function eventDateOf(item) {
    if (!window.SogUtil) return null;
    var d = SogUtil.toEn(item.event_date_jalali || "").split("/");
    if (d.length !== 3) return null;
    var g = SogUtil.jalaliToGregorian(+d[0], +d[1], +d[2]);
    return new Date(g.y, g.m - 1, g.d, 0, 0, 0, 0);
  }

  function isAnniversary(item) {
    var t = item.ceremony_type || "";
    if (t === "salgard" || t === "shabe-sal") return true;
    return (item.ceremony_labels || []).some(function (l) {
      return l.indexOf("سالگرد") !== -1 || l.indexOf("شب سال") !== -1;
    });
  }

  /* سه مرحله بر اساس روزهای گذشته از مراسم:
     ۰ تا ۱۰ روز → کارت افقی صفحه‌ی اول
     ۱۰ تا ۴۰ روز → «مراسمات برگزار شده چهل روز گذشته»
     بیش از ۴۰ روز → «سوگ‌های سال‌های گذشته» */
  var RECENT_DAYS = 10, FORTY_DAYS = 40;
  function daysPast(item) {
    var ev = eventDateOf(item);
    if (!ev) return -1;
    var today = new Date(); today.setHours(0, 0, 0, 0);
    return Math.floor((today.getTime() - ev.getTime()) / 86400000);
  }
  function stageOf(item) {
    if (item.is_past) return "past";
    var d = daysPast(item);
    if (d < RECENT_DAYS) return "recent";
    if (d < FORTY_DAYS) return "forty";
    return "past";
  }
  function isCurrent(item) { return stageOf(item) === "recent"; }

  /* ---------- مراسمات چهل روز گذشته (اسکرولی + تب) ---------- */
  var fortyTab = null;
  var fortyExpanded = false;   /* نمای فهرستی: فقط ۵ مورد اول، بقیه با «نمایش بیشتر» */
  var FORTY_PREVIEW = 5;
  /* همیشه نمای فهرستی (دکمه‌های تغییر نما حذف شد) */
  var fortyView = "list";

  /* مکان برای ردیف‌ها: «روستای سلطان‌آباد، رامهرمز» یا فقط «رامهرمز» */
  function placeText(item) {
    var city = String(item.city || "").replace(/^\s*شهرستان\s+/, "").trim();
    var loc = String(item.location || "");
    var vil = String(item.village || ((loc.match(/روستای\s+([^،,]+)/) || [])[1]) || "").replace(/^\s*روستای\s+/, "").trim();
    if (!city && vil) city = loc.split(/[،,]/)[0].replace(/^\s*شهرستان\s+/, "").trim();
    if (vil && vil !== city) return "روستای " + vil + (city ? "، " + city : "");
    return city;
  }

  /* ردیف فهرستی: نام، زیر آن آخرین مراسم | طایفه | شهر و روستا */
  function fortyRow(item, opts) {
    opts = opts || {};
    var c = el("article", "forty-row");
    var ph = el("div", "forty-row-photo");
    if (item.photo) { ph.style.backgroundImage = 'url("' + item.photo + '")'; zoomPhoto(ph, item); }
    var labels = item.ceremony_labels || [];
    var last = opts.noCer ? "" : (labels[labels.length - 1] || "");
    var body = el("div", "forty-row-body");
    var top = el("div", "forty-row-top");
    var nm = el("h3", "forty-row-name", '<span class="mq-inner">' + martyrTag(item) + esc(item.deceased_name) + '</span>');
    top.appendChild(nm);
    body.appendChild(top);
    var place = placeText(item);
    /* زیر نام (همه طوسی): مراسم | طایفه | روستا، شهر — در سال‌های گذشته بدون مراسم */
    var meta = [esc(last), esc(item.tayefe || ""), esc(place)]
      .filter(Boolean).join('<span class="forty-row-dot" aria-hidden="true"></span>');
    if (meta) body.appendChild(el("p", "forty-row-meta", meta));
    var saved = SogStore.isSaved(item.id);
    var bm = el("button", "bookmark-btn forty-row-bm" + (saved ? " is-saved" : ""));
    bm.type = "button";
    bm.setAttribute("aria-label", "ذخیره");
    bm.innerHTML = bookmarkSvg(saved);
    bm.addEventListener("click", function (e) {
      e.stopPropagation();
      var now = SogStore.toggleSaved(item.id);
      bm.classList.toggle("is-saved", now);
      bm.innerHTML = bookmarkSvg(now);
    });
    c.appendChild(ph); c.appendChild(body); c.appendChild(bm);
    marquee(nm);
    c.addEventListener("click", function () {
      SogStore.markSeen(item.id);
      openListingSheet(item, { past: true });
    });
    return c;
  }

  function fortyCard(item) {
    var c = el("article", "forty-card");
    var ph = el("div", "forty-photo");
    if (item.photo) { ph.style.backgroundImage = 'url("' + item.photo + '")'; zoomPhoto(ph, item); }
    var lbl = (item.ceremony_labels || []).join("/");
    var t = el("span", "forty-tag", esc(lbl));
    t.dataset.type = item.ceremony_type;
    var nm = el("h3", "forty-name", '<span class="mq-inner">' + martyrTag(item) + esc(item.deceased_name) + '</span>');
    var b = el("div", "forty-body");
    b.appendChild(t); b.appendChild(nm);
    c.appendChild(ph); c.appendChild(b);
    marquee(nm);
    c.addEventListener("click", function () {
      SogStore.markSeen(item.id);
      openListingSheet(item, { past: true });
    });
    return c;
  }
  function buildFortySection() {
    var items = DATA.listings.filter(function (it) {
      if (stageOf(it) !== "forty") return false;
      if (state.sel.length && !state.sel.some(function (sel) { return chipMatches(sel, it); })) return false;
      return true;
    }).sort(function (a, b) { return jalaliNum(b) - jalaliNum(a); });
    if (!items.length) return null;

    var tabs = [];
    items.forEach(function (it) {
      /* تب «خاکسپاری» در این بخش نمایش داده نمی‌شود */
      (it.ceremony_labels || []).forEach(function (l) { if (l !== "خاکسپاری" && tabs.indexOf(l) === -1) tabs.push(l); });
    });
    if (fortyTab && tabs.indexOf(fortyTab) === -1) fortyTab = null;

    var wrap = el("section", "forty-section");
    ensureSecSticky(); setTimeout(syncSecSticky, 0);
    var head = el("div", "forty-head");
    head.appendChild(el("h2", "collection-title", "مراسمات برگزار شده چهل روز گذشته"));
    wrap.appendChild(head);
    /* زیر عنوان: تب مراسم‌ها با شمار هرکدام */
    var tabBar = el("div", "forty-tabs");
    wrap.appendChild(tabBar);
    var track = el("div", "forty-track");
    wrap.appendChild(track);

    function countOf(l) {
      return items.filter(function (it) { return (it.ceremony_labels || []).indexOf(l) !== -1; }).length;
    }
    function paint() {
      tabBar.innerHTML = ""; track.innerHTML = "";
      track.className = "forty-track" + (fortyView === "list" ? " is-list" : "");
      /* «همه» اول و پیش‌فرض */
      var all = el("button", "forty-tab" + (!fortyTab ? " is-on" : ""),
        'همه<span class="forty-count">' + badgeNum(items.length) + "</span>");
      all.type = "button";
      all.addEventListener("click", function () { fortyTab = null; fortyExpanded = false; paint(); });
      tabBar.appendChild(all);
      tabs.forEach(function (l) {
        var b = el("button", "forty-tab" + (fortyTab === l ? " is-on" : ""),
          esc(l) + '<span class="forty-count">' + badgeNum(countOf(l)) + "</span>");
        b.type = "button";
        b.addEventListener("click", function () { fortyTab = fortyTab === l ? null : l; fortyExpanded = false; paint(); });
        tabBar.appendChild(b);
      });
      var shown = items.filter(function (it) {
        return !fortyTab || (it.ceremony_labels || []).indexOf(fortyTab) !== -1;
      });
      if (fortyView !== "list") {
        shown.forEach(function (it) { track.appendChild(fortyCard(it)); });
        return;
      }
      var cut = !fortyExpanded && shown.length > FORTY_PREVIEW;
      (cut ? shown.slice(0, FORTY_PREVIEW + 1) : shown).forEach(function (it, i) {
        var row = fortyRow(it);
        /* ردیف ششم محو می‌شود تا معلوم باشد ادامه دارد */
        if (cut && i === FORTY_PREVIEW) row.classList.add("is-faded");
        track.appendChild(row);
      });
      if (cut) {
        var more = el("button", "forty-more",
          "<span>نمایش بیشتر (" + toFa(shown.length - FORTY_PREVIEW) + ")</span>" +
          '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>');
        more.type = "button";
        more.addEventListener("click", function () { fortyExpanded = true; paint(); });
        track.appendChild(more);
      }
    }
    paint();
    return wrap;
  }

  /* ---------- کالکشن سال‌های گذشته (خودکار) ----------
     مثل «مراسمات برگزار شده چهل روز گذشته»: تب سال‌ها با شمار هرکدام، زیرش فهرست با «نمایش بیشتر» */
  var yearTab = null, yearExpanded = false;
  function buildYearCollection() {
    /* فقط آگهی‌هایی که دوره‌شان تمام شده؛ با شهرهای انتخاب‌شده */
    var items = DATA.listings.filter(function (it) {
      if (it.death_year == null || stageOf(it) !== "past") return false;
      if (state.sel.length && !state.sel.some(function (sel) { return chipMatches(sel, it); })) return false;
      return true;
    }).sort(function (a, b) { return jalaliNum(b) - jalaliNum(a); });
    if (!items.length) return null;
    var counts = {};
    items.forEach(function (it) { counts[it.death_year] = (counts[it.death_year] || 0) + 1; });
    var years = Object.keys(counts).map(Number).sort(function (a, b) { return b - a; });
    /* پیش‌فرض: جدیدترین سال */
    if (yearTab == null || years.indexOf(yearTab) === -1) yearTab = years[0];

    var wrap = el("section", "forty-section year-collection");
    ensureSecSticky(); setTimeout(syncSecSticky, 0);
    var head = el("div", "forty-head");
    head.appendChild(el("h2", "collection-title", "سوگ‌های سال‌های گذشته"));
    wrap.appendChild(head);
    var tabBar = el("div", "forty-tabs");
    wrap.appendChild(tabBar);
    var track = el("div", "forty-track is-list");
    wrap.appendChild(track);

    function paint() {
      tabBar.innerHTML = ""; track.innerHTML = "";
      years.forEach(function (y) {
        var b = el("button", "forty-tab" + (yearTab === y ? " is-on" : ""),
          toFa(y) + '<span class="forty-count">' + badgeNum(counts[y]) + "</span>");
        b.type = "button";
        b.addEventListener("click", function () { yearTab = y; yearExpanded = false; paint(); });
        tabBar.appendChild(b);
      });
      var shown = items.filter(function (it) { return it.death_year === yearTab; });
      var cut = !yearExpanded && shown.length > FORTY_PREVIEW;
      (cut ? shown.slice(0, FORTY_PREVIEW + 1) : shown).forEach(function (it, i) {
        var row = fortyRow(it, { noCer: true });
        if (cut && i === FORTY_PREVIEW) row.classList.add("is-faded");
        track.appendChild(row);
      });
      if (cut) {
        var more = el("button", "forty-more",
          "<span>نمایش بیشتر (" + toFa(shown.length - FORTY_PREVIEW) + ")</span>" +
          '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>');
        more.type = "button";
        more.addEventListener("click", function () { yearExpanded = true; paint(); });
        track.appendChild(more);
      }
    }
    paint();
    return wrap;
  }

  /* ---------- بنر فیلتر فعال ---------- */
  function filterBanner() {
    if (state.year == null && !state.sel.length && !state.query && !state.adv && !state.ceremony && !state.followOnly && !state.savedOnly && !state.tayefe && !state.il) return null;
    var label = [];
    if (state.savedOnly) label.push("ذخیره‌شده‌ها");
    if (state.followOnly) label.push("دنبال‌شده‌ها");
    if (state.tayefe) label.push("طایفه: " + state.tayefe);
    if (state.il) label.push("ایل: " + state.il);
    if (state.sel.length) {
      label.push((state.sel.length > 1 ? "شهرها: " : "شهر: ") +
        state.sel.map(function (c) { return c.name; }).join("، "));
    }
    if (state.ceremony) {
      var ct = CEREMONY_TYPES.filter(function (x) { return x.type === state.ceremony; })[0];
      if (ct) label.push(ct.label);
    }
    if (state.year != null) label.push("سال فوت: " + toFa(state.year));
    if (state.query) label.push("جستجو: «" + state.query + "»");
    if (state.adv && state.adv.title) label.push(state.adv.title);
    var b = el("div", "filter-banner");
    b.appendChild(el("span", null, label.join(" • ")));
    var btn = el("button", null, "حذف فیلتر");
    btn.type = "button";
    btn.addEventListener("click", function () {
      state.sel = []; state.city = "all"; state.year = null; state.query = ""; state.ceremony = null; state.followOnly = false; state.savedOnly = false;
      state.tayefe = null; state.il = null; state.adv = null;
      // پارامترهای فیلتر را از URL هم پاک کن تا رفرش دوباره فیلتر نکند
      if (history.replaceState) history.replaceState(null, "", location.pathname);
      var s = document.getElementById("searchInput"); if (s) s.value = "";
      renderCities(); renderToolbar(); renderFeed();
    });
    b.appendChild(btn);
    return b;
  }

  /* ---------- آرشیو سوگ‌های سال‌های گذشته ---------- */
  var MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  /* ماه از تاریخ مراسم آگهی (۱ تا ۱۲) */
  function monthOf(item) {
    var p = toEn(item.event_date_jalali || "").split("/");
    var m = parseInt(p[1], 10);
    return m >= 1 && m <= 12 ? m : null;
  }
  /* ماه درگذشت: از تاریخ کامل درگذشت، وگرنه ماه مراسم */
  function deathMonthOf(it) {
    var dm = parseInt(toEn(it.death_date || "").split("/")[1], 10);
    return dm >= 1 && dm <= 12 ? dm : monthOf(it);
  }
  function archiveItems() {
    return DATA.listings.filter(function (it) { return it.death_year != null && !isCurrent(it); });
  }
  function stripButton(label, cls, on, disabled, onClick) {
    var b = el("button", cls + (on ? " is-on" : ""), label);
    b.type = "button";
    if (disabled) { b.disabled = true; b.classList.add("is-empty"); }
    else b.addEventListener("click", onClick);
    return b;
  }
  /* سال جاری شمسی (برای سقف نوار سال‌ها) */
  function thisJYear() {
    var n = new Date(), y = n.getFullYear();
    return (n.getMonth() > 2 || (n.getMonth() === 2 && n.getDate() >= 21)) ? y - 621 : y - 622;
  }
  function setArchiveMode(on) {
    document.body.classList.toggle("is-archive", !!on);
    var t = document.getElementById("arcPageTitle");
    if (t) t.hidden = !on;
    if (!on) { arcPickerEl = null; syncArcSticky(); }
  }

  /* نوار ثابت بالای صفحه در آرشیو: وقتی نوار زمان از دید خارج شد، نشان می‌دهد
     کاربر در «سوگ‌های سال‌های گذشته» است و آگهی‌های کدام سال (و ماه) را می‌بیند */
  var arcSticky = null, arcPickerEl = null;
  function ensureArcSticky() {
    if (arcSticky) return arcSticky;
    arcSticky = el("button", "arc-sticky");
    arcSticky.type = "button";
    arcSticky.setAttribute("aria-label", "بازگشت به نوار انتخاب سال");
    arcSticky.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });
    document.body.appendChild(arcSticky);
    window.addEventListener("scroll", syncArcSticky, { passive: true });
    window.addEventListener("resize", syncArcSticky);
    return arcSticky;
  }
  function paintArcSticky() {
    var bar = ensureArcSticky();
    var when = state.month ? MONTHS[state.month - 1] + " " + toFa(state.year) : "سال " + toFa(state.year);
    var cityEl = document.getElementById("cityBtnLabel");
    var city = state.city !== "all" && cityEl ? cityEl.textContent.trim() : "";
    bar.innerHTML =
      '<span class="as-ico" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M12 3c1.6 2 2.4 3.4 2.4 4.6A2.4 2.4 0 0 1 12 10a2.4 2.4 0 0 1-2.4-2.4C9.6 6.4 10.4 5 12 3z"/><rect x="8.5" y="12" width="7" height="9" rx="1.2"/></svg>' +
      "</span>" +
      '<span class="as-text"><b>سوگ‌های سال‌های گذشته</b>' +
        '<small><span class="as-when">' + esc(when) + "</span>" + (city ? '<i aria-hidden="true"></i>' + esc(city) : "") + "</small></span>" +
      '<span class="as-up" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg></span>';
    syncArcSticky();
  }
  function syncArcSticky() {
    if (!arcSticky) return;
    var head = document.querySelector(".app-header");
    var hb = head ? head.getBoundingClientRect().bottom : 62;
    var show = !!(arcPickerEl && document.body.contains(arcPickerEl) &&
      arcPickerEl.getBoundingClientRect().bottom < hb);

    arcSticky.classList.toggle("is-in", show);
  }
  /* نوار ثابت بخش‌های صفحه اول («چهل روز گذشته» و «سال‌های گذشته»):
     وقتی عنوان بخش از بالای صفحه رد شد و هنوز داخل همان بخش هستیم،
     عنوان بخش و تب انتخاب‌شده بالای صفحه می‌آید؛ با زدنش به ابتدای بخش برمی‌گردد */
  var secSticky = null, secStickyFor = null;
  function ensureSecSticky() {
    if (secSticky) return secSticky;
    secSticky = el("button", "arc-sticky sec-sticky");
    secSticky.type = "button";
    secSticky.setAttribute("aria-label", "بازگشت به ابتدای بخش");
    secSticky.addEventListener("click", function () {
      if (!secStickyFor) return;
      var head = document.querySelector(".app-header");
      var hb = head ? head.getBoundingClientRect().height : 62;
      var y = secStickyFor.getBoundingClientRect().top + window.pageYOffset - hb - 8;
      window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    });
    document.body.appendChild(secSticky);
    window.addEventListener("scroll", syncSecSticky, { passive: true });
    window.addEventListener("resize", syncSecSticky);
    /* با عوض شدن تب، متن نوار هم به‌روز شود */
    document.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest(".forty-tab")) setTimeout(syncSecSticky, 0);
    });
    return secSticky;
  }
  var SEC_ICON = {
    forty: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
    year: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c1.6 2 2.4 3.4 2.4 4.6A2.4 2.4 0 0 1 12 10a2.4 2.4 0 0 1-2.4-2.4C9.6 6.4 10.4 5 12 3z"/><rect x="8.5" y="12" width="7" height="9" rx="1.2"/></svg>'
  };
  function syncSecSticky() {
    if (!secSticky) return;
    var head = document.querySelector(".app-header");
    var hb = head ? head.getBoundingClientRect().bottom : 62;
    var found = null;
    if (!document.body.classList.contains("is-archive")) {
      Array.prototype.forEach.call(document.querySelectorAll(".forty-section"), function (sec) {
        if (found || !sec.offsetParent) return;
        var t = sec.querySelector(".forty-head");
        var r = sec.getBoundingClientRect();
        if (t && t.getBoundingClientRect().bottom < hb && r.bottom > hb + 90) found = sec;
      });
    }
    if (found) {
      var isYear = found.classList.contains("year-collection");
      var title = (found.querySelector(".collection-title") || {}).textContent || "";
      var on = found.querySelector(".forty-tab.is-on");
      var tab = "";
      if (on) {
        var c = on.cloneNode(true), cnt = c.querySelector(".forty-count");
        if (cnt) cnt.remove();
        tab = c.textContent.trim();
        if (isYear && tab) tab = "سال " + tab;
      }
      var key = title + "|" + tab;
      if (secSticky.dataset.key !== key) {
        secSticky.dataset.key = key;
        secSticky.innerHTML =
          '<span class="as-ico" aria-hidden="true">' + SEC_ICON[isYear ? "year" : "forty"] + "</span>" +
          '<span class="as-text"><b>' + esc(title) + "</b>" +
            (tab ? '<small><span class="as-when">' + esc(tab) + "</span></small>" : "") + "</span>" +
          '<span class="as-up" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg></span>';
      }

    }
    secStickyFor = found;
    secSticky.classList.toggle("is-in", !!found);
  }

  /* آخرین ماهِ دارای آگهی در یک سال (برای انتخاب پیش‌فرض) */
  function latestMonth(all, y) {
    var best = null;
    all.forEach(function (it) { if (it.death_year === y) { var m = monthOf(it); if (m && (best == null || m > best)) best = m; } });
    return best || 12;
  }
  function renderArchive(feed) {
    var all = archiveItems();
    var top = thisJYear();
    state.month = 0;   /* فقط سال؛ انتخاب ماه حذف شد */
    /* آگهی‌های یک سال (همه‌ی ماه‌ها) */
    function inMonth(it, y, m) { return it.death_year === y && (m === 0 || monthOf(it) === m); }
    setArchiveMode(true);

    /* نوار زمان: فقط سال‌ها؛ سال انتخاب‌شده وسط در کادر؛ فلش‌ها سال به سال جابه‌جا می‌کنند */
    var pick = el("div", "arc-picker");
    var grid = el("div", "arc-grid");
    function step(delta) {
      var y = state.year + delta;
      if (y > top) return;
      state.year = y; renderFeed();
    }
    for (var off = 2; off >= -2; off--) (function (o) {
      var col = el("div", "arc-col" + (o === 0 ? " is-on" : "") + " d" + Math.abs(o));
      var yy = state.year + o;
      var yb = el("button", "arc-y", toFa(yy)); yb.type = "button";
      if (yy > top) { yb.disabled = true; yb.classList.add("is-hidden"); }
      else yb.addEventListener("click", function () { state.year = yy; renderFeed(); });
      col.appendChild(yb);
      grid.appendChild(col);
    })(off);
    var newer = el("button", "arc-arrow is-newer", '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'); newer.type = "button";
    newer.setAttribute("aria-label", "سال بعد");
    newer.addEventListener("click", function () { step(1); });
    var older = el("button", "arc-arrow is-older", '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'); older.type = "button";
    older.setAttribute("aria-label", "سال قبل");
    older.addEventListener("click", function () { step(-1); });
    if (state.year >= top) newer.disabled = true;
    pick.appendChild(newer); pick.appendChild(grid); pick.appendChild(older);
    feed.appendChild(pick);
    arcPickerEl = pick;
    paintArcSticky();
    bindArchiveSwipe(grid, all, top, inMonth);

    var list = sortItems(all.filter(function (it) { return inMonth(it, state.year, state.month); }));
    if (!list.length) {
      feed.appendChild(el("p", "arc-empty", "در " + (state.month === 0 ? "سال" : MONTHS[state.month - 1]) + " " + toFa(state.year) + " آگهی‌ای ثبت نشده است."));
      return;
    }
    /* گروه‌بندی بر اساس ماه درگذشت؛ عنوان ماه و سال بالای هر گروه */
    var box = el("div", "arc-list"), lastKey = null;
    list.forEach(function (it) {
      var m = deathMonthOf(it), y = it.death_year;
      var key = y + "-" + (m || 0);
      if (key !== lastKey) {
        lastKey = key;
        if (m) box.appendChild(el("h4", "arc-month-head", MONTHS[m - 1] + " " + toFa(y)));
      }
      box.appendChild(archiveCard(it));
    });
    feed.appendChild(box);
  }
  /* کشیدن افقی با لمس/ماوس: ردیف بالا سال را، ردیف پایین ماه را جابه‌جا می‌کند.
     در راست‌چین، کشیدن به راست موارد قدیمی‌تر (سمت چپ) را به وسط می‌آورد. */
  function bindArchiveSwipe(grid, all, top, inMonth) {
    var start = null, row = null, dx = 0, moved = false;
    function cells() { return grid.querySelectorAll(row === "y" ? ".arc-y" : ".arc-m"); }
    function shift(px) {
      Array.prototype.forEach.call(cells(), function (n) { n.style.transform = px ? "translateX(" + px + "px)" : ""; });
    }
    grid.addEventListener("pointerdown", function (e) {
      var r = grid.getBoundingClientRect();
      start = e.clientX; dx = 0; moved = false;
      row = "y";   /* فقط ردیف سال‌ها */
    });
    grid.addEventListener("pointermove", function (e) {
      if (start == null) return;
      dx = e.clientX - start;
      if (!moved && Math.abs(dx) > 8) { moved = true; try { grid.setPointerCapture(e.pointerId); } catch (x) {} }
      if (moved) shift(dx);
    });
    function end() {
      if (start == null) return;
      var colW = grid.getBoundingClientRect().width / 5;
      var n = Math.round(dx / colW);
      start = null;
      if (!moved || !n) { shift(0); return; }
      if (row === "y") {
        var y = Math.min(top, state.year - n);
        state.year = y;
        if (!all.some(function (it) { return inMonth(it, y, state.month); })) state.month = 0;
      } else {
        var idx = state.year * 13 + state.month - n;
        idx = Math.min(idx, top * 13 + 12);
        state.year = Math.floor(idx / 13); state.month = idx % 13;
      }
      renderFeed();
    }
    grid.addEventListener("pointerup", end);
    grid.addEventListener("pointercancel", function () { start = null; shift(0); });
    /* بعد از کشیدن، کلیک روی سال/ماه زیر انگشت اجرا نشود */
    grid.addEventListener("click", function (e) { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  }

  /* کارت فشرده‌ی آرشیو: عکس سمت راست، نام و نام خانوادگی/طایفه، نشانک سمت چپ */
  function archiveCard(it) {
    var a = el("div", "arc-card");
    a.setAttribute("role", "link"); a.tabIndex = 0;
    var go = function () { SogStore.markSeen(it.id); if (it.is_past) { openPastSheet(it); return; } location.href = "listing.html?id=" + encodeURIComponent(it.id); };
    a.addEventListener("click", go);
    a.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
    var ph = el("span", "arc-photo");
    if (it.photo) { ph.style.backgroundImage = 'url("' + it.photo + '")'; zoomPhoto(ph, it); }
    a.appendChild(ph);
    var body = el("span", "arc-body");
    body.appendChild(el("span", "arc-name", martyrTag(it) + esc(it.deceased_name || "")));
    /* زیر نام (همه طوسی): طایفه | روستا، شهر */
    var parts = [esc(it.tayefe || ""), esc(placeText(it))]
      .filter(Boolean);
    if (parts.length) body.appendChild(el("span", "arc-sub", parts.join('<i class="arc-sep" aria-hidden="true"></i>')));
    a.appendChild(body);
    var saved = SogStore.isSaved(it.id);
    var bm = el("button", "arc-bm" + (saved ? " is-saved" : ""), bookmarkSvg(saved));
    bm.type = "button"; bm.setAttribute("aria-label", "ذخیره");
    bm.addEventListener("click", function (e) {
      e.stopPropagation();
      var now = SogStore.toggleSaved(it.id);
      bm.classList.toggle("is-saved", now); bm.innerHTML = bookmarkSvg(now);
    });
    a.appendChild(bm);
    return a;
  }

  /* ---------- رندر فید ---------- */
  function renderFeed() {
    var feed = document.getElementById("feed");
    var empty = document.getElementById("emptyState");
    feed.innerHTML = "";
    setArchiveMode(false);

    /* نمای آرشیو وقتی سالی از «سوگ‌های سال‌های گذشته» انتخاب شده و فیلتر دیگری فعال نیست */
    if (state.year != null && !state.query && !state.adv && !state.sel.length && !state.ceremony && !state.followOnly && !state.savedOnly && !state.tayefe && !state.il) {
      empty.hidden = true;
      renderArchive(feed);
      return;
    }

    var banner = filterBanner();
    if (banner) feed.appendChild(banner);

    var items = sortItems(DATA.listings.filter(matchesFilters));


    // بخش‌های چهل روز و سال‌ها فقط در نمای پیش‌فرض (بعد از اولین کارت، طبق طرح)
    var showCollection = (state.year == null && !state.query && !state.adv && !state.ceremony && !state.followOnly && !state.savedOnly && !state.tayefe && !state.il);
    /* ترتیب: ۱۰ کارت ← چهل روز گذشته ← سوگ‌های سال‌های گذشته ← بقیه */
    var forty = showCollection ? buildFortySection() : null;
    var years = showCollection ? buildYearCollection() : null;
    if (!items.length && !forty && !years) { empty.hidden = false; return; }
    empty.hidden = true;
    var yearsAt = forty ? CARDS_BEFORE_COLLECTION + CARDS_BETWEEN_SECTIONS : CARDS_BEFORE_COLLECTION;

    items.forEach(function (item, i) {
      if (i === CARDS_BEFORE_COLLECTION && forty) { feed.appendChild(forty); forty = null; }
      if (i === yearsAt && years) { feed.appendChild(years); years = null; }
      feed.appendChild(listingCard(item));
    });
    if (forty) feed.appendChild(forty);
    if (years) feed.appendChild(years);
    fitAllTags();
  }

  /* برچسب‌های مراسم کارت باید در یک ردیف کامل دیده شوند؛
     اگر در صفحه‌ی باریک جا نشوند، اول فشرده‌تر و بعد بدون فاصله‌ی دور «/» نوشته می‌شوند */
  function tagsOverflow(t) {
    var box = t.getBoundingClientRect();
    return Array.prototype.some.call(t.children, function (c) {
      var r = c.getBoundingClientRect();
      return r.left < box.left - 0.5 || r.right > box.right + 0.5;
    });
  }
  function fitTags(t) {
    t.classList.remove("is-tight", "is-tighter", "is-wrap");
    Array.prototype.forEach.call(t.children, function (c) {
      if (c.dataset.full) c.textContent = c.dataset.full;
    });
    if (!tagsOverflow(t)) return;
    t.classList.add("is-tight");
    if (!tagsOverflow(t)) return;
    Array.prototype.forEach.call(t.children, function (c) {
      if (/\s\/\s/.test(c.textContent)) { c.dataset.full = c.textContent; c.textContent = c.textContent.replace(/\s*\/\s*/g, "/"); }
    });
    if (!tagsOverflow(t)) return;
    t.classList.add("is-tighter");
    /* صفحه‌ی خیلی باریک: به‌جای بریده شدن، به خط بعد برود */
    if (tagsOverflow(t)) t.classList.add("is-wrap");
  }
  function fitAllTags() {
    requestAnimationFrame(function () {
      Array.prototype.forEach.call(document.querySelectorAll(".listing-card .tags"), function (t) {
        if (t.children.length > 1) fitTags(t);
      });
    });
  }
  window.addEventListener("resize", fitAllTags);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAllTags);

  /* رابط برای ماژول جستجو (search.js) */
  window.SogApp = {
    state: state, data: DATA, normalize: normalize, esc: esc, toFa: toFa,
    jalaliNum: jalaliNum, isNotice: isNotice, isCurrent: isCurrent, chipMatches: chipMatches,
    placeText: placeText, martyrTag: martyrTag, citySlugFor: citySlugFor, addMyCities: addMyCities,
    open: function (item) {
      SogStore.markSeen(item.id);
      if (item.is_past) openPastSheet(item);
      else if (isNotice(item)) openNoticeSheet(item);
      else if (isCurrent(item)) openListingSheet(item);
      else location.href = "listing.html?id=" + encodeURIComponent(item.id);
    },
    apply: function () {
      var s = document.getElementById("searchInput"); if (s) s.value = state.query || "";
      renderCities(); renderToolbar(); renderFeed();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  /* ---------- جستجو ---------- */
  function bindSearch() {
    var input = document.getElementById("searchInput");
    if (!input) return;
    /* جستجوی تمام‌صفحه (search.js) */
    if (window.SogSearch) {
      input.readOnly = true;
      input.setAttribute("inputmode", "none");
      var openS = function (e) { if (e) e.preventDefault(); input.blur(); SogSearch.open(); };
      input.addEventListener("click", openS);
      input.addEventListener("focus", openS);
      return;
    }
    var t, saveT;

    /* پنل تاریخچه‌ی جستجو زیر کادر جستجو */
    var panel = el("div", "search-history");
    panel.hidden = true;
    (input.closest(".search-box") || input.parentNode).appendChild(panel);

    function renderHistory() {
      var list = SogStore.getSearches();
      panel.innerHTML = "";
      if (!list.length) { panel.hidden = true; return; }

      var head = el("div", "sh-head");
      head.appendChild(el("span", null, "جستجوهای اخیر"));
      var clear = el("button", "sh-clear", "پاک کردن همه"); clear.type = "button";
      clear.addEventListener("mousedown", function (e) { e.preventDefault(); });
      clear.addEventListener("click", function () { SogStore.clearSearches(); renderHistory(); });
      head.appendChild(clear);
      panel.appendChild(head);

      list.forEach(function (q) {
        var row = el("div", "sh-item");
        var go = el("button", "sh-go", SogIcon("clock", 15) + '<span>' + esc(q) + '</span>');
        go.type = "button";
        go.addEventListener("mousedown", function (e) { e.preventDefault(); });
        go.addEventListener("click", function () {
          input.value = q;
          state.query = q; state.year = null;
          SogStore.addSearch(q);
          renderFeed(); renderHistory();
          panel.hidden = true;
          input.blur();
        });
        var rm = el("button", "sh-x", "×"); rm.type = "button";
        rm.setAttribute("aria-label", "حذف از تاریخچه");
        rm.addEventListener("mousedown", function (e) { e.preventDefault(); });
        rm.addEventListener("click", function () { SogStore.removeSearch(q); renderHistory(); });
        row.appendChild(go); row.appendChild(rm);
        panel.appendChild(row);
      });
      panel.hidden = false;
    }

    function maybeShowHistory() { if (!input.value) renderHistory(); }
    input.addEventListener("focus", maybeShowHistory);
    input.addEventListener("click", maybeShowHistory);
    input.addEventListener("blur", function () { setTimeout(function () { panel.hidden = true; }, 120); });

    /* پیشنهاد طایفه و ایل با تعداد آگهی‌ها */
    function clanSuggestions(q) {
      var term = normalize(q || "");
      panel.innerHTML = "";
      if (!term) { panel.hidden = true; return; }

      var groups = [
        { key: "tayefe", label: "طایفه", map: {} },
        { key: "il", label: "ایل", map: {} }
      ];
      DATA.listings.forEach(function (it) {
        groups.forEach(function (g) {
          var v = String(it[g.key] || "").trim();
          if (v && normalize(v).indexOf(term) !== -1) g.map[v] = (g.map[v] || 0) + 1;
        });
      });

      var rows = [];
      groups.forEach(function (g) {
        Object.keys(g.map).forEach(function (v) { rows.push({ key: g.key, label: g.label, value: v, n: g.map[v] }); });
      });
      if (!rows.length) { panel.hidden = true; return; }
      rows.sort(function (a, b) { return b.n - a.n; });

      panel.appendChild(el("div", "sh-head", "<span>طایفه و ایل</span>"));
      rows.slice(0, 8).forEach(function (r) {
        var go = el("button", "sh-go clan-go",
          '<span class="clan-kind">' + r.label + "</span><span>" + esc(r.value) + "</span>" +
          '<span class="clan-n">' + toFa(r.n) + " آگهی</span>");
        go.type = "button";
        go.addEventListener("mousedown", function (e) { e.preventDefault(); });
        go.addEventListener("click", function () {
          /* فقط آگهی‌های همان طایفه یا ایل */
          state.tayefe = r.key === "tayefe" ? r.value : null;
          state.il = r.key === "il" ? r.value : null;
          state.query = ""; state.year = null;
          input.value = "";
          SogStore.addSearch(r.value);
          panel.hidden = true; input.blur();
          renderFeed();
          window.scrollTo({ top: 0, behavior: "smooth" });
        });
        panel.appendChild(go);
      });
      panel.hidden = false;
    }

    input.addEventListener("input", function () {
      clearTimeout(saveT);
      panel.hidden = true;
      /* نتیجه‌ها با هر حرف و بدون تأخیر به‌روز می‌شوند */
      state.query = input.value;
      state.tayefe = null; state.il = null;
      state.year = null;
      renderFeed();
      clanSuggestions(input.value);
      /* عبارت پس از مکث ذخیره می‌شود تا هر حرف یک ردیف تاریخچه نسازد */
      saveT = setTimeout(function () { SogStore.addSearch(input.value); }, 1400);
    });

    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { SogStore.addSearch(input.value); panel.hidden = true; input.blur(); }
    });
  }

  /* ---------- راه‌اندازی ---------- */
  renderSkeletons();
  var minDelay = new Promise(function (r) { setTimeout(r, 550); }); // حداقل نمایش اسکلتون
  Promise.all([load(), minDelay]).then(function () {
    document.getElementById("cityBar").classList.remove("is-loading");
    /* انتخاب شهرِ بازدید قبلی */
    state.sel = SogStore.getSelCities() || [];
    renderCities();
    renderToolbar();
    /* اولین ورود: صفحه‌ی انتخاب استان و شهر */
    /* لینک اشتراکِ سوگ فوری (index.html?notice=…): مستقیم پاپ‌آپ همان اطلاعیه */
    var nid = PARAMS.get("notice");
    var nItem = nid && DATA.listings.filter(function (x) { return String(x.id) === String(nid); })[0];
    if (nid) history.replaceState(null, "", location.pathname);
    if (nItem) setTimeout(function () { SogStore.markSeen(nItem.id); openNoticeSheet(nItem); }, 200);
    else if (!SogStore.isCityPicked()) setTimeout(function () { openProvincePicker(); }, 300);
    renderFeed();
    bindSearch();
    bindVoice();
    /* دکمه‌ی انتخاب شهر در هدر */
    var cityBtn = document.getElementById("cityBtn");
    if (cityBtn) cityBtn.addEventListener("click", function () { openProvincePicker({ multi: true }); });
  }).catch(function (err) {
    document.getElementById("cityBar").classList.remove("is-loading");
    document.getElementById("feed").innerHTML =
      '<p style="color:#c66;text-align:center;padding:30px">خطا در بارگذاری داده‌ها.</p>';
    console.error(err);
  });

  /* ---------- ثبت service worker (PWA) ---------- */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("service-worker.js", { updateViaCache: "none" })
        .then(function (r) {
          r.update();
          document.addEventListener("visibilitychange", function () {
            if (!document.hidden) r.update();
          });
        }).catch(function () {});
    });
  }
  /* تصویر درگذشته در کارت‌ها و پاپ‌آپ‌ها: لمس آن، تصویر را بزرگ نشان می‌دهد؛
     لمس بقیه‌ی کارت مثل قبل پاپ‌آپ آگهی را باز می‌کند */
  document.addEventListener("click", function (e) {
    var ph = e.target.closest && e.target.closest("[data-full]");
    if (!ph || !window.SogLightbox) return;
    e.preventDefault(); e.stopPropagation();
    SogLightbox([ph.getAttribute("data-full")], 0, { back: !ph.classList.contains("nt-photo") });
  }, true);
})();
