/* صفحه کسب‌وکارها و خدمات مراسم سوگ — داده‌محور.
   data/businesses.json و data/cities.json. آماده‌ی CPT «کسب‌وکار» در وردپرس. */
(function () {
  "use strict";

  var DATA = { businesses: [], categories: [], cities: [] };
  /* sel: همان شهرهای انتخابی صفحه‌ی آگهی‌ها، category: دسته‌ی انتخابی (null = خانه)، sub: زیرشاخه، sort: ترتیب نتایج */
  var state = { sel: SogStore.getSelCities() || [], category: null, query: null, sub: null, sort: "smart" };

  /* آیکون‌های دسته */
  var CAT_ICON = {
    quran: SogIcon("quran", 26),
    stone: SogIcon("stone", 26),
    print: SogIcon("print", 26),
    flower: SogIcon("flower", 26),
    chair: SogIcon("chair", 26),
    dates: SogIcon("dates", 26),
    food: SogIcon("food", 26),
    car: SogIcon("car", 26),
    candle: SogIcon("candle", 26),
    mic: SogIcon("reciter", 26),
    grid: SogIcon("grid", 26),
    mosque: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4V2"/><path d="M5 13c0-4.5 4.2-5.8 7-9 2.8 3.2 7 4.5 7 9"/><path d="M3 13h18"/><path d="M5 13v9"/><path d="M19 13v9"/><path d="M3 22h18"/><path d="M10 22v-4a2 2 0 0 1 4 0v4"/></svg>',
    all: SogIcon("biz", 26)
  };
  var STAR = SogIcon("star", 14);


  function el(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  /* یکسان‌سازی حروف عربی/فارسی و نیم‌فاصله تا جستجو به شکل نوشتن حساس نباشد */
  function normalize(v) {
    return String(v == null ? "" : v)
      .replace(/[يﻯﻰ]/g, "ی").replace(/[كﻙ]/g, "ک")
      .replace(/[\u200c\u200f\u200e]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  /* ---------- بارگذاری ---------- */
  function load() {
    return Promise.all([
      fetch("data/businesses.json").then(function (r) { return r.json(); }),
      fetch("data/cities.json").then(function (r) { return r.json(); }),
      new Promise(function (r) { setTimeout(r, 400); }),
      fetch("data/stories.json").then(function (r) { return r.json(); }).catch(function () { return { stories: [] }; })
    ]).then(function (res) {
      DATA.storyData = res[3].stories || [];
      DATA.siteBusinesses = res[0].businesses || [];
      DATA.categories = res[0].categories || [];
      DATA.cities = (res[1].cities || []).filter(function (c) { return c.slug !== "all" ? true : true; });
      /* کسب‌وکارهای ثبت‌شده توسط خود کاربر هم در فهرست می‌آیند */
      return SogBizStore.resolveAll(SogBizStore.all()).then(function (mine) {
        DATA.businesses = mine.concat(DATA.siteBusinesses);
      });
    });
  }

  /* ---------- رتبه‌بندی: همکارها بالا، سپس تأییدشده‌ها، سپس امتیاز ---------- */
  function rank(a, b) {
    var pa = a.partner ? 2 : (a.verified ? 1 : 0), pb = b.partner ? 2 : (b.verified ? 1 : 0);
    if (pa !== pb) return pb - pa;
    return parseFloat(SogUtil.toEn(b.rating)) - parseFloat(SogUtil.toEn(a.rating));
  }

  /* ---------- فیلتر ---------- */
  function matches(b) {
    if (!inCity(b)) return false;
    if (state.category && b.category_slug !== state.category) return false;
    if (state.query) {
      var hay = normalize(b.name + " " + b.category_name + " " + SogBizStore.cityText(b) + " " + (b.services || []).join(" "));
      var q = normalize(state.query);
      if (q && hay.indexOf(q) === -1) return false;
    }
    return true;
  }

  /* ---------- شهر: همان انتخاب صفحه‌ی آگهی‌ها ---------- */
  function cityNames() {
    return state.sel.map(function (c) { return SogCity.nameOf(c, true); }).join("، ");
  }
  function citySlugFor(name) {
    var n = normalize(name), c = DATA.cities.concat(SogStore.getExtraCities() || []).filter(function (x) { return normalize(x.name) === n; })[0];
    return c ? c.slug : "c-" + encodeURIComponent(n).replace(/%/g, "");
  }
  function bindCityPicker() {
    var btn = document.getElementById("cityBtn");
    if (btn) btn.addEventListener("click", function () {
      SogCity.open({ multi: true, slugFor: citySlugFor, toast: toast, onChange: function (list) { state.sel = list; render(); } });
    });
    window.addEventListener("pageshow", function (e) {
      var now = SogStore.getSelCities() || [];
      if (e.persisted && JSON.stringify(now) !== JSON.stringify(state.sel)) { state.sel = now; render(); }
    });
  }

  /* پیام کوتاه */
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


  /* ================= نمای صفحه‌ی خدمات (طراحی تازه) =================
     خانه: معرفی + استوری + نوار دسته‌ی چسبان + «منتخب سوگ» + یک ردیف افقی برای هر دسته.
     با انتخاب دسته یا جستجو: فهرست نتایج با زیرشاخه، مرتب‌سازی و کارت‌های فشرده. */
  function toEn(s) { return String(s == null ? "" : s).replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); }); }
  function faNum(n) { return String(n).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".charAt(+d); }); }
  function rateNum(b) { return parseFloat(toEn(b.rating)) || 0; }
  function reviewsNum(b) { return parseInt(toEn(b.reviews).replace(/\D/g, ""), 10) || 0; }
  function priceNum(b) { var d = toEn(b.price_from).replace(/\D/g, ""); return d ? +d : Infinity; }
  function goBiz(b) { location.href = "business-detail.html?id=" + encodeURIComponent(b.id); }
  function catOf(slug) { return DATA.categories.filter(function (c) { return c.slug === slug; })[0] || null; }
  function cover(b) {
    var g = b.gallery || [];
    return b.cover || (g.length ? g[(parseInt(b.id, 10) || 0) % g.length] : "") || b.logo;
  }
  function bg(url) { return url ? "background-image:url('" + String(url).replace(/'/g, "%27") + "')" : ""; }

  var SORTS = [["smart", "پیشنهادی"], ["rate", "بیشترین امتیاز"], ["reviews", "پرنظرترین"], ["price", "ارزان‌ترین"]];
  function sorter(a, b) {
    if (state.sort === "rate") return rateNum(b) - rateNum(a);
    if (state.sort === "reviews") return reviewsNum(b) - reviewsNum(a);
    if (state.sort === "price") return priceNum(a) - priceNum(b);
    return rank(a, b);
  }
  function inCity(b) { return !state.sel.length || state.sel.some(function (c) { return SogCity.serves(c, b); }); }
  function inQuery(b) {
    if (!state.query) return true;
    var q = normalize(state.query);
    return !q || normalize(b.name + " " + b.category_name + " " + SogBizStore.cityText(b) + " " + (b.services || []).join(" ")).indexOf(q) !== -1;
  }
  function pool() { return DATA.businesses.filter(function (b) { return inCity(b) && inQuery(b); }); }
  function subsOf(slug) {
    var out = [];
    DATA.businesses.forEach(function (b) {
      if (b.category_slug === slug && inCity(b)) (b.services || []).forEach(function (s) { if (out.indexOf(s) === -1) out.push(s); });
    });
    return out;
  }

  function setCategory(slug) {
    state.category = slug; state.sub = null; state.sort = "smart";
    render();
    var rail = document.getElementById("bhCats");
    if (rail) {
      var top = rail.getBoundingClientRect().top + window.scrollY - 64;
      if (window.scrollY > top) window.scrollTo({ top: top, behavior: "smooth" });
    }
  }

  function render() {
    syncCityLabel();
    renderStories();
    renderRail();
    var main = document.getElementById("bzMain");
    if (!main) return;
    main.innerHTML = "";
    var home = !(state.category || state.query);
    var rail = document.getElementById("bhCats"), sb = document.getElementById("storyBar");
    if (rail) rail.hidden = home;
    if (home && sb) sb.hidden = true;
    if (home) renderHome(main); else renderResults(main);
  }

  /* انتخاب شهر فقط در هدر است (چسبان و هم‌جا با صفحه‌ی آگهی‌ها) */
  function syncCityLabel() {
    var lbl = document.getElementById("cityBtnLabel");
    if (lbl) lbl.textContent = SogCity.label(state.sel);
    var btn = document.getElementById("cityBtn");
    if (btn) btn.classList.toggle("is-set", state.sel.length > 0);
  }

  /* ---------- نوار دسته‌ها (چسبان) ---------- */
  function renderRail() {
    var rail = document.getElementById("bhCats");
    if (!rail) return;
    var keep = rail.querySelector(".bh-cats-track");
    var x = keep ? keep.scrollLeft : 0;
    rail.innerHTML = "";
    var track = el("div", "bh-cats-track");
    var counts = {};
    DATA.businesses.filter(inCity).forEach(function (b) { counts[b.category_slug] = (counts[b.category_slug] || 0) + 1; });
    [{ slug: null, name: "همه", icon: "all" }].concat(DATA.categories).forEach(function (c) {
      var on = state.category === c.slug;
      var n = c.slug ? counts[c.slug] || 0 : 0;
      var b = el("button", "bh-cat" + (on ? " is-on" : "") + (c.slug && !n ? " is-empty" : ""));
      b.type = "button";
      b.innerHTML = '<span class="bh-cat-ic">' + (CAT_ICON[c.icon] || CAT_ICON.candle) + "</span>" +
        '<span class="bh-cat-tx">' + esc(c.name) + "</span>";
      b.addEventListener("click", function () { setCategory(on && c.slug ? null : c.slug); });
      track.appendChild(b);
    });
    rail.appendChild(track);
    track.scrollLeft = x;
    var cur = track.querySelector(".is-on");
    if (cur && !keep) cur.scrollIntoView({ inline: "center", block: "nearest" });
  }

  /* ---------- خانه ---------- */
  function secHead(title, sub, onAll, icon) {
    var h = el("div", "bh-sec-head");
    h.innerHTML = (icon ? '<span class="bh-sec-ic">' + icon + "</span>" : "") +
      '<span class="bh-sec-tx"><b>' + esc(title) + "</b>" + (sub ? "<small>" + esc(sub) + "</small>" : "") + "</span>";
    if (onAll) {
      var a = el("button", "bh-sec-all", "همه" + SogIcon("chevLeft", 14));
      a.type = "button"; a.addEventListener("click", onAll);
      h.appendChild(a);
    }
    return h;
  }

  /* ---------- خانه: فهرست بازشونده‌ی گروه‌های خدمات (طبق طرح) ---------- */
  function svg(d) {
    return '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>";
  }
  /* عنوان‌ها کوتاه بمانند: در فهرست همیشه یک خط‌اند. آیکون‌ها: Lucide (ISC)، جز مسجد و سنگ مزار */
  var GROUPS = [
    { key: "music", title: "مداح ، قاری و مجری مراسم", sub: "مداح ، قاری قرآن ، مجری ، خواندن نماز میت", cats: ["qari", "maddah", "khanande"],
      icon: svg('<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>') },
    { key: "food", title: "پک پذیرایی ، شیرینی ، غذا", sub: "پک میوه ، حلوا ، خرما ، شیرینی ، چای قهوه نسکافه", cats: ["halva", "catering"],
      icon: svg('<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2zm0 0v7"/>') },
    { key: "print", title: "چاپ بنر ، قاب عکس فوری", sub: "استند ، تراکت کاغذی ، کارت دعوت", cats: ["chap"],
      icon: svg('<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>') },
    { key: "rent", title: "اجاره تجهیزات مراسم", sub: "میز ، صندلی ، سیستم صوتی ، بخاری ، کولر ، پنکه مه پاش", cats: ["tashrifat"],
      icon: svg('<path d="M19 9V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v3"/><path d="M3 16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v1.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V11a2 2 0 0 0-4 0z"/><path d="M5 18v2"/><path d="M19 18v2"/>') },
    { key: "hall", title: "رزرو مسجد ، تالار پذیرایی ، رستوران", sub: "سالن پذیرایی ( با مهماندار )", cats: ["masjed", "talar"],
      icon: svg('<path d="M12 4V2"/><path d="M5 13c0-4.5 4.2-5.8 7-9 2.8 3.2 7 4.5 7 9"/><path d="M3 13h18"/><path d="M5 13v9"/><path d="M19 13v9"/><path d="M3 22h18"/><path d="M10 22v-4a2 2 0 0 1 4 0v4"/>') },
    { key: "transport", title: "آمبولانس و سرویس میهمانان", sub: "رفت و برگشت میهمانان ، ون تشریفات ، اتوبوس ، مینی بوس", cats: ["taxi"],
      icon: svg('<path d="M10 10H6"/><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.28a1 1 0 0 0-.684-.948l-1.923-.641a1 1 0 0 1-.578-.502l-1.539-3.076A1 1 0 0 0 16.382 8H14"/><path d="M8 8v4"/><path d="M9 18h6"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>') },
    { key: "photo", title: "فیلمبرداری ، عکسبرداری", sub: "فیلمبرداری با هلی شات", cats: [],
      icon: svg('<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>') },
    { key: "flower", title: "تاج گل", sub: "گل آرایی مزار ، میز یادبود", cats: ["gol", "hejle"],
      icon: svg('<path d="M12 5a3 3 0 1 1 3 3m-3-3a3 3 0 1 0-3 3m3-3v1M9 8a3 3 0 1 0 3 3M9 8h1m5 0a3 3 0 1 1-3 3m3-3h-1m-2 3v-1"/><circle cx="12" cy="8" r="2"/><path d="M12 10v12"/><path d="M12 22c4.2 0 7-1.667 7-5-4.2 0-7 1.667-7 5"/><path d="M12 22c-4.2 0-7-1.667-7-5 4.2 0 7 1.667 7 5"/>') },
    { key: "all", title: "برگزاری کلیه خدمات مراسم ( یکجا )", sub: "", cats: [],
      icon: svg('<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>') },
    { key: "law", title: "وکیل ، مشاور حقوقی ، خدمات نیابتی", sub: "ترخیص از فرودگاه ، مجوز های اداره آرامستان ، دفترخانه", cats: [],
      icon: svg('<path d="M12 3v18"/><path d="m19 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1"/><path d="m5 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M7 21h10"/>') },
    { key: "stone", title: "سنگ مزار", sub: "طراحی و اجرا با حکاکی لیزری ، ساخت سایبان", cats: ["sang"],
      icon: svg('<path d="M5 22V9a7 7 0 0 1 14 0v13"/><path d="M3 22h18"/><path d="M9 10h6"/><path d="M10 14h4"/>') },
    { key: "other", title: "سایر خدمات مراسم", sub: "خودرو یخ", cats: ["misc"],
      icon: svg('<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>') }
  ];
  var CHEV = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  /* وضعیت آکاردئون در sessionStorage می‌ماند تا برگشت از صفحه‌ی کسب‌وکار همان‌جا باز شود */
  var SV_KEY = "sog_sv_state";
  var sv = (function () { try { return JSON.parse(sessionStorage.getItem(SV_KEY)) || {}; } catch (e) { return {}; } })();
  sv.chip = sv.chip || {};
  function saveSv() { try { sessionStorage.setItem(SV_KEY, JSON.stringify(sv)); } catch (e) {} }
  var reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function groupItems(g) {
    return pool().filter(function (b) { return g.cats.indexOf(b.category_slug) !== -1; }).sort(rank);
  }
  function chipMatch(b, c) {
    if (!c) return true;
    var hay = normalize((b.services || []).join(" ") + " " + b.name + " " + (b.description || ""));
    return hay.indexOf(normalize(c)) !== -1;
  }

  /* فاصله‌ی اضافه‌ی دور ویرگول و پرانتز فقط در نمایش برداشته می‌شود */
  function tidy(t) { return String(t || "").replace(/\s+،/g, "،").replace(/\(\s+/g, "(").replace(/\s+\)/g, ")"); }

  function renderHome(main) {
    /* هر ردیف فقط آیکون و عنوان؛ زیرشاخه‌ها داخل پاپ‌آپ نوشته می‌شوند.
       حوزه‌های بدون کسب‌وکار جدا و پایین‌تر می‌آیند تا با بقیه قاطی نشوند. */
    function list(groups, soon) {
      if (!groups.length) return;
      if (soon) main.appendChild(el("h2", "sv-soon-title", "به‌زودی"));
      var wrap = el("div", "sv-list" + (soon ? " is-soon" : ""));
      groups.forEach(function (g) {
        var head = el("button", "sv-head");
        head.type = "button";
        head.setAttribute("aria-haspopup", "dialog");
        head.innerHTML = '<span class="sv-ic" aria-hidden="true">' + g.icon + '</span><span class="sv-title">' + esc(tidy(g.title)) + "</span>" +
          (soon ? "" : SogIcon("chevLeft", 16));
        head.addEventListener("click", function () { openGroupSheet(g); });
        wrap.appendChild(head);
      });
      main.appendChild(wrap);
    }
    /* چند شهر: در هدر فقط «۲ شهر» جا می‌شود، نام‌ها این‌جا. شهرِ بدون کسب‌وکار هم همین‌جا گفته می‌شود */
    var none = state.sel.length && !pool().length;
    if (none || state.sel.length > 1 || (state.sel[0] && state.sel[0].village)) {
      main.appendChild(el("p", "sv-where", !none && state.sel.length === 1 ? "کسب‌وکارهای شهرستان " + esc(state.sel[0].county) : none ? "هنوز کسب‌وکاری در " + esc(cityNames()) + " ثبت نشده است." : esc(cityNames())));
    }
    list(GROUPS.filter(function (g) { return groupItems(g).length; }));
    list(GROUPS.filter(function (g) { return !groupItems(g).length; }), true);
    main.appendChild(joinBanner());

    /* برگشت از صفحه‌ی کسب‌وکار: همان دسته (و همان کسب‌وکار) دوباره باز شود */
    if (sv.open && !GS.el) {
      var g0 = GROUPS.filter(function (g) { return g.key === sv.open; })[0];
      if (g0) {
        var bid = sv.biz; sv.biz = null; saveSv();
        openGroupSheet(g0, true);
        var b0 = bid != null && DATA.businesses.filter(function (x) { return String(x.id) === String(bid); })[0];
        if (b0) showQuick(b0, true);
      }
    }
  }

  /* ================= پاپ‌آپ پایین‌صفحه (Bottom Sheet) =================
     دو نما دارد: «فهرست دسته» و «نمایش سریع کسب‌وکار».
     با دکمه‌ی برگشت گوشی، Esc، لمس پس‌زمینه یا کشیدن دستگیره به پایین بسته می‌شود. */
  var GS = { el: null, group: null, view: "list", biz: null, chip: null, lastFocus: null };

  function ensureSheet() {
    if (GS.el) return GS.el;
    var back = el("div", "gs-backdrop");
    var sh = el("div", "gs-sheet");
    sh.setAttribute("role", "dialog");
    sh.setAttribute("aria-modal", "true");
    sh.innerHTML = '<div class="gs-grab"><span class="gs-handle"></span></div><div class="gs-body"></div>';
    document.body.appendChild(back);
    document.body.appendChild(sh);
    back.addEventListener("click", function () { closeSheet(); });
    document.addEventListener("keydown", function (e) {
      if (!GS.el || !sh.classList.contains("is-in")) return;
      if (e.key === "Escape") { if (GS.view === "quick") backToList(); else closeSheet(); }
    });
    window.addEventListener("popstate", function () {
      if (!GS.el || !sh.classList.contains("is-in")) return;
      var st = history.state || {};
      if (st.gs === "quick") return;
      if (st.gs === "list" && GS.view === "quick") { paintList(true); return; }
      if (!st.gs) hideSheet();
    });
    bindDrag(sh);
    GS.el = sh; GS.back = back;
    return sh;
  }

  /* کشیدن دستگیره/سرِ پاپ‌آپ به پایین برای بستن */
  function bindDrag(sh) {
    var y0 = null, dy = 0, t0 = 0;
    sh.addEventListener("touchstart", function (e) {
      var body = sh.querySelector(".gs-scroll");
      var onTop = !body || body.scrollTop <= 0;
      if (!e.target.closest(".gs-grab, .gs-head") && !onTop) return;
      if (e.target.closest(".gs-chips, .gs-gallery")) return;
      y0 = e.touches[0].clientY; dy = 0; t0 = Date.now();
    }, { passive: true });
    sh.addEventListener("touchmove", function (e) {
      if (y0 == null) return;
      dy = e.touches[0].clientY - y0;
      if (dy > 0) { sh.style.transition = "none"; sh.style.transform = "translate(-50%," + dy + "px)"; }
    }, { passive: true });
    sh.addEventListener("touchend", function () {
      if (y0 == null) return;
      sh.style.transition = ""; sh.style.transform = "";
      var fast = dy > 40 && Date.now() - t0 < 250;
      if (dy > 120 || fast) closeSheet();
      y0 = null;
    });
  }

  function openGroupSheet(g, restoring) {
    var sh = ensureSheet();
    GS.group = g; GS.chip = sv.chip[g.key] || null; GS.view = "list";
    GS.lastFocus = document.activeElement;
    sh.setAttribute("aria-label", g.title);
    paintList(false);
    GS.back.hidden = false; sh.hidden = false;
    document.body.classList.add("gs-lock");
    requestAnimationFrame(function () { GS.back.classList.add("is-in"); sh.classList.add("is-in"); });
    history.pushState({ gs: "list" }, "");
    sv.open = g.key; saveSv();
    if (!restoring) setTimeout(function () { var c = sh.querySelector(".gs-close"); if (c) c.focus({ preventScroll: true }); }, 280);
  }
  function closeSheet() {
    if (!GS.el) return;
    var st = history.state || {};
    if (st.gs === "quick") history.go(-2); else if (st.gs === "list") history.back(); else hideSheet();
  }
  function hideSheet() {
    var sh = GS.el; if (!sh) return;
    sh.classList.remove("is-in"); GS.back.classList.remove("is-in");
    document.body.classList.remove("gs-lock");
    sv.open = null; saveSv();
    setTimeout(function () { if (!sh.classList.contains("is-in")) { sh.hidden = true; GS.back.hidden = true; } }, 300);
    if (GS.lastFocus && GS.lastFocus.focus) GS.lastFocus.focus({ preventScroll: true });
  }
  function backToList() { if ((history.state || {}).gs === "quick") history.back(); else paintList(true); }

  function sheetHead(title, sub, icon, onBack) {
    var h = el("div", "gs-head");
    if (onBack) {
      var bk = el("button", "gs-iconbtn gs-back", SogIcon("chevLeft", 20));
      bk.type = "button"; bk.setAttribute("aria-label", "برگشت به فهرست");
      bk.style.transform = "scaleX(-1)";
      bk.addEventListener("click", onBack);
      h.appendChild(bk);
    } else if (icon) h.appendChild(el("span", "gs-ic", icon));
    var tx = el("div", "gs-title");
    tx.innerHTML = "<b>" + esc(title) + "</b>" + (sub ? "<small>" + sub + "</small>" : "");
    h.appendChild(tx);
    var x = el("button", "gs-iconbtn gs-close", SogIcon("close", 18));
    x.type = "button"; x.setAttribute("aria-label", "بستن");
    x.addEventListener("click", closeSheet);
    h.appendChild(x);
    return h;
  }

  /* نمای ۱: فهرست کسب‌وکارهای دسته با تب فیلتر یک‌ردیفه */
  function paintList(back) {
    var g = GS.group, sh = GS.el, body = sh.querySelector(".gs-body");
    var items = groupItems(g);
    GS.view = "list";
    body.innerHTML = "";
    body.className = "gs-body" + (back ? " is-back" : "");
    body.appendChild(sheetHead(tidy(g.title), esc(tidy(g.sub)), g.icon));

    var chipsList = g.sub ? g.sub.split("،").map(function (x) { return x.trim(); }).filter(Boolean) : [];
    items.forEach(function (b) { (b.services || []).forEach(function (x) { if (chipsList.indexOf(x) === -1) chipsList.push(x); }); });
    /* زیرشاخه‌های دارای کسب‌وکار اول، بعد بقیه */
    var withN = chipsList.map(function (c) { return { c: c, n: items.filter(function (b) { return chipMatch(b, c); }).length }; })
      .sort(function (a, b) { return (b.n > 0) - (a.n > 0); });
    if (GS.chip && !items.some(function (b) { return chipMatch(b, GS.chip); })) GS.chip = null;

    var list = el("div", "gs-list");
    withN = withN.filter(function (o) { return o.n; });
    var filters = items.length > 3 && withN.length > 1;   /* برای دو سه کسب‌وکار، فیلتر فقط شلوغی است */
    if (!filters) GS.chip = null;                         /* فیلتر مانده از قبل، بی‌خبر چیزی را پنهان نکند */
    if (filters) {
      var chips = el("div", "gs-chips");
      chips.setAttribute("role", "tablist");
      [{ c: null, n: items.length }].concat(withN).forEach(function (o) {
        var ch = el("button", "gs-chip" + (GS.chip === o.c ? " is-on" : ""),
          esc(o.c || "همه"));
        ch.type = "button";
        ch.setAttribute("role", "tab");
        ch.setAttribute("aria-selected", GS.chip === o.c ? "true" : "false");
        ch.addEventListener("click", function () {
          GS.chip = o.c; sv.chip[g.key] = o.c; saveSv();
          Array.prototype.forEach.call(chips.children, function (x) {
            var on = x === ch; x.classList.toggle("is-on", on); x.setAttribute("aria-selected", on ? "true" : "false");
          });
          ch.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
          fill();
        });
        chips.appendChild(ch);
      });
      body.appendChild(chips);
      requestAnimationFrame(function () { var on = chips.querySelector(".is-on"); if (on) on.scrollIntoView({ inline: "center", block: "nearest" }); });
    }
    var scroll = el("div", "gs-scroll");
    scroll.appendChild(list);
    body.appendChild(scroll);

    function fill() {
      list.innerHTML = "";
      var shown = items.filter(function (b) { return chipMatch(b, GS.chip); });
      if (!shown.length) {
        var e = el("div", "sv-empty");
        e.innerHTML = '<span class="sv-empty-ic">' + SogIcon("biz", 22) + "</span><p>" +
          (items.length ? "برای این زیرشاخه کسب‌وکاری پیدا نشد." :
            "هنوز کسب‌وکاری در این بخش" + (state.sel.length ? " در " + esc(cityNames()) : "") + " ثبت نشده است.") + "</p>";
        var reg = el("a", "sv-empty-cta", g.key === "hall" ? "مسجد، تالار یا رستوران دارید؟ ثبت کنید (مسجد رایگان)" : "کسب‌وکار این حوزه را دارید؟ ثبت کنید");
        reg.href = "biz-register.html";
        reg.addEventListener("click", regBiz);
        e.appendChild(reg);
        list.appendChild(e);
        return;
      }
      shown.forEach(function (b, i) { var r = svItem(b); r.style.setProperty("--i", Math.min(i, 8)); list.appendChild(r); });
    }
    fill();
  }

  /* ردیف کسب‌وکار در فهرست: لمس ← نمایش سریع؛ دکمه‌ی تماس مستقیم */
  function svItem(b) {
    var row = el("div", "sv-item");
    var go = el("button", "sv-go");
    go.type = "button";
    go.innerHTML = '<span class="sv-av" style="' + bg(b.logo) + '"></span>' +
      '<span class="sv-tx"><b><span class="sv-nm">' + esc(b.name) + "</span>" + SogUtil.badge(b) + "</b>" +
      '<span class="sv-meta">' + (b.mine ? SogBizStore.tag(b) : b.rating ? '<span class="sv-rate">' + STAR + esc(b.rating) + "</span>" : "") +
        '<span class="sv-dot"></span><span>' + esc(SogBizStore.cityText(b)) + "</span>" +
        (b.price_from ? '<span class="sv-dot"></span><span class="sv-price">' + esc(b.price_from) + "</span>" : "") + "</span></span>";
    go.addEventListener("click", function () { showQuick(b); });
    row.appendChild(go);
    if (b.phone) {
      var call = el("a", "sv-call", SogIcon("call", 18));
      call.href = "tel:" + toEn(b.phone);
      call.setAttribute("aria-label", "تماس با " + b.name);
      row.appendChild(call);
    }
    return row;
  }

  /* نمای ۲: نمایش سریع مشخصات کسب‌وکار */
  function showQuick(b, restoring) {
    var sh = GS.el, body = sh.querySelector(".gs-body");
    GS.view = "quick"; GS.biz = b;
    if (!restoring || (history.state || {}).gs !== "quick") history.pushState({ gs: "quick" }, "");
    body.innerHTML = "";
    body.className = "gs-body is-fwd";
    body.appendChild(sheetHead(tidy(GS.group.title), "", null, backToList));

    var scroll = el("div", "gs-scroll gs-quick");
    var gal = (b.gallery || []).slice(0, 6);
    if (!gal.length) gal = [cover(b)];
    var hero = el("div", "gs-gallery");
    gal.forEach(function (u) { hero.appendChild(el("span", "gs-shot", "")).setAttribute("style", bg(u)); });
    scroll.appendChild(hero);

    var id = el("div", "gs-id");
    id.innerHTML = '<span class="sv-av is-lg" style="' + bg(b.logo) + '"></span>' +
      '<span class="gs-id-tx"><b>' + esc(b.name) + " " + SogUtil.badge(b) + "</b>" +
      '<span class="sv-meta">' + (b.mine ? SogBizStore.tag(b) : b.rating ? '<span class="sv-rate">' + STAR + esc(b.rating) + "</span>" : "") +
      (b.reviews && !b.mine ? '<span class="sv-rev">' + esc(b.reviews) + " نظر</span>" : "") + "</span></span>" +
      (b.price_from ? '<span class="gs-price"><small>شروع قیمت</small><b>' + esc(String(b.price_from).replace(/^از\s*/, "")) + "</b></span>" : "");
    scroll.appendChild(id);

    if (b.description) scroll.appendChild(el("p", "gs-desc", esc(b.description)));

    if ((b.services || []).length) {
      scroll.appendChild(el("p", "gs-svcs", esc(b.services.join("، "))));
    }
    var facts = el("div", "gs-facts");
    if (b.address || b.city) facts.innerHTML += '<div class="gs-fact">' + SogIcon("pin", 16) + "<span>" + esc(b.address || SogBizStore.cityText(b)) + "</span></div>";
    if (b.hours) facts.innerHTML += '<div class="gs-fact">' + SogIcon("clock", 16) + "<span>" + esc(b.hours) + "</span></div>";
    if (facts.innerHTML) scroll.appendChild(facts);

    var more = el("a", "gs-more", "<span>مشاهده‌ی صفحه‌ی کامل، نمونه‌کارها و نظرات</span>" + SogIcon("chevLeft", 16));
    more.href = "business-detail.html?id=" + encodeURIComponent(b.id);
    more.addEventListener("click", function () { sv.open = GS.group.key; sv.biz = b.id; saveSv(); });
    scroll.appendChild(more);
    body.appendChild(scroll);

    /* نوار اقدام ثابت پایین */
    var bar = el("div", "gs-actions");
    if (b.phone) {
      var call = el("a", "gs-act", SogIcon("call", 18) + "<span>تماس</span>");
      call.href = "tel:" + toEn(b.phone); bar.appendChild(call);
    }
    if (b.whatsapp || b.phone) {
      var wa = el("a", "gs-act is-wa", SogIcon("whatsapp", 18) + "<span>واتساپ</span>");
      wa.href = SogUtil.waLink(b.whatsapp || b.phone, "سلام، از طریق سوگ با شما تماس می‌گیرم.");
      wa.target = "_blank"; wa.rel = "noopener"; bar.appendChild(wa);
    }
    var order = el("button", "gs-act is-main", SogIcon("cart", 18) + "<span>سفارش سریع</span>");
    order.type = "button";
    order.addEventListener("click", function () { openOrder(b); });
    bar.appendChild(order);
    if (navigator.share) {
      var share = el("button", "gs-act is-icon", SogIcon("share", 18));
      share.type = "button"; share.setAttribute("aria-label", "اشتراک‌گذاری");
      share.addEventListener("click", function () {
        navigator.share({ title: b.name, url: new URL("business-detail.html?id=" + b.id, location.href).href }).catch(function () {});
      });
      bar.appendChild(share);
    }
    body.appendChild(bar);
    scroll.scrollTop = 0;
  }

  /* کارت بزرگ «منتخب»: کاور با اطلاعات روی تصویر و دکمه‌های تماس زیرش */
  function spotCard(b) {
    var card = el("article", "bh-spot");
    var story = hasStory(b.id);
    card.innerHTML =
      '<div class="bh-spot-cover" style="' + bg(cover(b)) + '">' +
        (b.partner ? '<span class="bh-flag is-gold">همکار رسمی سوگ</span>' : '<span class="bh-flag">ویژه</span>') +
        '<div class="bh-spot-id">' +
          '<span class="bh-logo' + (story ? " has-story" : "") + '" style="' + bg(b.logo) + '"></span>' +
          '<span class="bh-spot-name"><b>' + esc(b.name) + "</b>" +
          "<small>" + esc(b.category_name) + " · " + esc(SogBizStore.cityText(b)) + "</small></span>" +
          '<span class="bh-rate">' + STAR + esc(b.rating || "—") + "</span>" +
        "</div>" +
      "</div>" +
      '<div class="bh-spot-foot">' +
        '<span class="bh-price">' + esc(b.price_from || "") + "</span>" +
      "</div>";
    card.querySelector(".bh-spot-foot").appendChild(actions(b, true));
    card.querySelector(".bh-spot-cover").addEventListener("click", function (e) {
      if (story && e.target.classList.contains("bh-logo")) return openStoriesFor(b.id);
      goBiz(b);
    });
    return card;
  }

  /* کارت کوچک ردیف‌های دسته */
  function tileCard(b) {
    var t = el("article", "bh-tile");
    var story = hasStory(b.id);
    t.innerHTML =
      '<div class="bh-tile-cover" style="' + bg(cover(b)) + '">' +
        '<span class="bh-logo is-sm' + (story ? " has-story" : "") + '" style="' + bg(b.logo) + '"></span>' +
      "</div>" +
      '<div class="bh-tile-body">' +
        '<b class="bh-tile-name"><span>' + esc(b.name) + "</span>" + SogUtil.badge(b) + "</b>" +
        '<span class="bh-tile-meta"><span class="bh-rate">' + STAR + esc(b.rating || "—") + "</span>" +
        '<span class="bh-dot"></span><span>' + esc(SogBizStore.cityText(b)) + "</span></span>" +
        '<span class="bh-tile-price">' + esc(b.price_from || "تماس بگیرید") + "</span>" +
      "</div>";
    t.addEventListener("click", function (e) {
      if (story && e.target.classList.contains("bh-logo")) return openStoriesFor(b.id);
      goBiz(b);
    });
    return t;
  }

  /* دکمه‌های تماس، واتساپ و سفارش */
  function actions(b, compact) {
    var row = el("div", "bh-acts" + (compact ? " is-compact" : ""));
    var call = el("a", "bh-act", SogIcon("call", 18)); call.href = "tel:" + toEn(b.phone); call.setAttribute("aria-label", "تماس با " + b.name);
    var wa = el("a", "bh-act is-wa", SogIcon("whatsapp", 18)); wa.href = SogUtil.waLink(b.whatsapp || b.phone, "");
    wa.target = "_blank"; wa.rel = "noopener"; wa.setAttribute("aria-label", "واتساپ " + b.name);
    var order = el("button", "bh-order", SogIcon("cart", 16) + "<span>سفارش سریع</span>"); order.type = "button";
    order.addEventListener("click", function (e) { e.stopPropagation(); openOrder(b); });
    [call, wa].forEach(function (a) { a.addEventListener("click", function (e) { e.stopPropagation(); }); });
    row.appendChild(call); row.appendChild(wa); row.appendChild(order);
    return row;
  }

  /* ثبت کسب‌وکار همین‌جا در پاپ‌آپ؛ پس از ثبت، فهرست تازه می‌شود */
  function regBiz(e) {
    if (e) e.preventDefault();
    SogBizStore.openForm({ onSaved: function () { location.reload(); }, onClose: paintJoin });
  }
  function paintJoin() {
    var n = document.querySelector(".bh-join-go"), d = false; if (!n) return;
    try { d = !!localStorage.getItem("sog:bizAutosave"); } catch (e) {}
    n.textContent = d ? "ادامه" : "ثبت";
  }
  function joinBanner() {
    var a = el("a", "bh-join");
    a.href = "biz-register.html";
    a.innerHTML = '<span class="bh-join-ic">' + SogIcon("biz", 24) + "</span>" +
      '<span class="bh-join-tx"><b>کسب‌وکار مراسم دارید؟</b><small>اشتراک از ' + SogBizStore.toman(SogBizStore.price(3, 1)) + '؛ ثبت مسجد رایگان</small></span>' +
      '<span class="bh-join-go">ثبت</span>';
    a.addEventListener("click", regBiz);
    setTimeout(paintJoin, 0);
    return a;
  }

  /* ---------- نتایج دسته یا جستجو ---------- */
  function renderResults(main) {
    var cat = state.category ? catOf(state.category) : null;
    var items = pool().filter(function (b) {
      if (state.category && b.category_slug !== state.category) return false;
      if (state.sub && (b.services || []).indexOf(state.sub) === -1) return false;
      return true;
    }).sort(sorter);

    var head = el("div", "bh-res-head");
    head.innerHTML = '<span class="bh-res-tx"><b>' + esc(cat ? cat.name : "نتایج جستجو") + "</b><small>" +
      faNum(items.length) + " کسب‌وکار" + (state.query ? " برای «" + esc(state.query) + "»" : "") +
      (state.sel.length ? " در " + esc(cityNames()) : "") + "</small></span>";
    var clear = el("button", "bh-res-clear", SogIcon("close", 16) + "<span>همه‌ی خدمات</span>");
    clear.type = "button";
    clear.addEventListener("click", function () {
      state.query = null; var s = document.getElementById("searchInput"); if (s) s.value = "";
      setCategory(null);
    });
    head.appendChild(clear);
    main.appendChild(head);

    /* زیرشاخه‌ها */
    if (cat) {
      var subs = subsOf(cat.slug);
      if (subs.length > 1) {
        var chips = el("div", "bh-subs");
        [null].concat(subs).forEach(function (sv) {
          var c = el("button", "bh-sub" + (state.sub === sv ? " is-on" : ""), esc(sv || "همه"));
          c.type = "button";
          c.addEventListener("click", function () { state.sub = sv; render(); });
          chips.appendChild(c);
        });
        main.appendChild(chips);
      }
    }

    /* مرتب‌سازی */
    var sort = el("div", "bh-sort");
    sort.appendChild(el("span", "bh-sort-lb", SogIcon("sort", 16) + "<span>ترتیب</span>"));
    SORTS.forEach(function (s) {
      var b = el("button", "bh-sort-op" + (state.sort === s[0] ? " is-on" : ""), s[1]);
      b.type = "button";
      b.addEventListener("click", function () { state.sort = s[0]; render(); });
      sort.appendChild(b);
    });
    main.appendChild(sort);

    if (!items.length) return emptyState(main, "موردی با این فیلترها پیدا نشد.");
    var list = el("div", "bh-list");
    items.forEach(function (b) { list.appendChild(itemCard(b)); });
    main.appendChild(list);
    main.appendChild(joinBanner());
  }

  /* کارت فهرست نتایج: تصویر مربعی + اطلاعات + دکمه‌ها */
  function itemCard(b) {
    var card = el("article", "bh-item");
    var story = hasStory(b.id);
    var svc = (b.services || []).slice(0, 2).map(function (s) { return "<span>" + esc(s) + "</span>"; }).join("") +
      ((b.services || []).length > 2 ? '<span class="is-more">+' + faNum(b.services.length - 2) + "</span>" : "");
    card.innerHTML =
      '<div class="bh-item-top">' +
        '<span class="bh-item-img" style="' + bg(cover(b)) + '">' +
          '<span class="bh-logo is-xs' + (story ? " has-story" : "") + '" style="' + bg(b.logo) + '"></span>' +
        "</span>" +
        '<div class="bh-item-info">' +
          '<b class="bh-item-name"><span>' + esc(b.name) + "</span>" + SogUtil.badge(b) + "</b>" +
          '<span class="bh-item-meta">' + esc(b.category_name) + '<span class="bh-dot"></span>' + esc(SogBizStore.cityText(b)) + "</span>" +
          '<span class="bh-item-meta"><span class="bh-rate">' + STAR + esc(b.rating || "—") + "</span>" +
            '<i class="bh-rev">(' + esc(b.reviews || "۰") + " نظر)</i>" +
            (b.price_from ? '<span class="bh-dot"></span><span class="bh-price">' + esc(b.price_from) + "</span>" : "") + "</span>" +
          (svc ? '<span class="bh-item-svcs">' + svc + "</span>" : "") +
        "</div>" +
      "</div>";
    card.appendChild(actions(b));
    card.querySelector(".bh-item-top").addEventListener("click", function (e) {
      if (story && e.target.classList.contains("bh-logo")) return openStoriesFor(b.id);
      goBiz(b);
    });
    return card;
  }

  function emptyState(main, msg) {
    var box = el("div", "bh-empty");
    box.innerHTML = '<span class="bh-empty-ic">' + SogIcon("search", 28) + "</span><p>" + esc(msg) + "</p>";
    if (state.sel.length || state.query || state.category) {
      var b = el("button", "bh-empty-btn", "نمایش همه‌ی خدمات در کل ایران"); b.type = "button";
      b.addEventListener("click", function () {
        state.sel = []; SogStore.setSelCities([]); state.query = null; state.category = null; state.sub = null;
        var s = document.getElementById("searchInput"); if (s) s.value = "";
        render();
      });
      box.appendChild(b);
    }
    main.appendChild(box);
    main.appendChild(joinBanner());
  }

  /* ---------- استوری کسب‌وکارها (مثل اینستاگرام) ---------- */
  var SEEN_KEY = "sog:storySeen", DAY = 86400000;
  function seenMap() { try { return JSON.parse(localStorage.getItem(SEEN_KEY)) || {}; } catch (e) { return {}; } }
  function markSeen(sid) { var m = seenMap(); m[sid] = Date.now(); try { localStorage.setItem(SEEN_KEY, JSON.stringify(m)); } catch (e) {} }
  /* استوری‌های فعال (۲۴ ساعت اخیر): نمونه‌ها + استوری‌هایی که کسب‌وکارهای همین دستگاه گذاشته‌اند */
  function storyGroups() {
    var now = Date.now(), groups = {};
    (DATA.storyData || []).forEach(function (g) {
      (g.items || []).forEach(function (it, i) {
        var at = it.at || (now - (it.hours || 0) * 3600000);
        (groups[g.biz] = groups[g.biz] || []).push({ id: "s" + g.biz + "-" + i, img: it.img, text: it.text, at: at });
      });
    });
    var mine = {};
    try { mine = JSON.parse(localStorage.getItem("sog:bizStories")) || {}; } catch (e) {}
    Object.keys(mine).forEach(function (bid) {
      (mine[bid] || []).forEach(function (it) { (groups[bid] = groups[bid] || []).push({ id: it.id, img: it.img, text: it.text, at: it.at, mine: true }); });
    });
    var seen = seenMap();
    return Object.keys(groups).map(function (bid) {
      var biz = DATA.businesses.filter(function (b) { return String(b.id) === String(bid); })[0];
      var items = groups[bid].filter(function (it) { return now - it.at < DAY; }).sort(function (a, b) { return a.at - b.at; });
      if (!biz || !items.length) return null;
      if (!inCity(biz)) return null;
      var unseen = items.some(function (it) { return !seen[it.id]; });
      return { biz: biz, items: items, unseen: unseen, last: items[items.length - 1].at };
    }).filter(Boolean).sort(function (a, b) { return (b.unseen - a.unseen) || (b.last - a.last); });
  }
  function hasStory(bid) { return storyGroups().some(function (g) { return String(g.biz.id) === String(bid); }); }
  function ago(at) {
    var m = Math.max(1, Math.round((Date.now() - at) / 60000));
    return m < 60 ? faNum(m) + " دقیقه پیش" : faNum(Math.round(m / 60)) + " ساعت پیش";
  }

  function renderStories() {
    var bar = document.getElementById("storyBar");
    if (!bar) return;
    var groups = storyGroups();
    bar.hidden = false;
    bar.innerHTML = "";
    var track = el("div", "st-track");
    /* اول نوار: «استوری شما» برای صاحبان کسب‌وکار */
    var add = el("button", "st-item st-add");
    add.type = "button";
    add.innerHTML = '<span class="st-ring"><span class="st-logo"></span><span class="st-plus">' + SogIcon("plus", 16) + "</span></span>" +
      '<span class="st-name">استوری شما</span>';
    var myBiz = DATA.businesses.filter(function (b) { return SogBizStore.get(b.id); });
    if (myBiz[0] && myBiz[0].logo) add.querySelector(".st-logo").style.backgroundImage = 'url("' + myBiz[0].logo + '")';
    add.addEventListener("click", function () { composeStory(myBiz); });
    track.appendChild(add);
    groups.forEach(function (g, i) {
      var b = el("button", "st-item" + (g.unseen ? " is-new" : ""));
      b.type = "button";
      b.innerHTML = '<span class="st-ring"><span class="st-logo" style="background-image:url(\'' + esc(g.biz.logo) + '\')"></span></span>' +
        '<span class="st-name">' + esc(g.biz.name) + "</span>";
      b.addEventListener("click", function () { openStories(groups, i); });
      track.appendChild(b);
    });
    bar.appendChild(track);
  }
  function openStoriesFor(bid) {
    var groups = storyGroups();
    for (var i = 0; i < groups.length; i++) if (String(groups[i].biz.id) === String(bid)) return openStories(groups, i);
  }

  /* نمایشگر تمام‌صفحه: نوار پیشرفت، ۵ ثانیه برای هر استوری، لمس چپ = بعدی، لمس راست = قبلی،
     نگه داشتن = توقف، کشیدن به پایین = بستن */
  function openStories(groups, gi) {
    var DUR = 5000, ii = 0, t0 = 0, elapsed = 0, paused = false, raf = 0;
    var g = groups[gi];
    var first = g.items.findIndex ? g.items.findIndex(function (it) { return !seenMap()[it.id]; }) : -1;
    ii = first > 0 ? first : 0;
    var ov = el("div", "st-viewer");
    ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
    ov.innerHTML = '<div class="st-stage"><div class="st-img"></div><div class="st-shade"></div>' +
      '<div class="st-bars"></div>' +
      '<div class="st-top"><span class="st-av"></span><span class="st-who"><b></b><small></small></span>' +
      '<button type="button" class="st-del" hidden>حذف</button>' +
      '<button type="button" class="st-x" aria-label="بستن">' + SogIcon("close", 24) + "</button></div>" +
      '<p class="st-text"></p>' +
      '<div class="st-cta"><a class="st-go">مشاهده‌ی کسب‌وکار</a><a class="st-call" aria-label="تماس">' + SogIcon("call", 20) + "</a></div>" +
      '<button type="button" class="st-zone is-prev" aria-label="قبلی"></button><button type="button" class="st-zone is-next" aria-label="بعدی"></button></div>';
    document.body.appendChild(ov);
    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () { ov.classList.add("is-in"); });
    var q = function (s) { return ov.querySelector(s); };

    function paint() {
      g = groups[gi];
      var it = g.items[ii];
      q(".st-img").style.backgroundImage = 'url("' + it.img + '")';
      q(".st-av").style.backgroundImage = 'url("' + g.biz.logo + '")';
      q(".st-who b").textContent = g.biz.name;
      q(".st-who small").textContent = ago(it.at);
      q(".st-text").textContent = it.text || "";
      q(".st-text").hidden = !it.text;
      q(".st-del").hidden = !it.mine;
      q(".st-go").href = "business-detail.html?id=" + g.biz.id;
      q(".st-call").href = "tel:" + toEn(g.biz.phone || "");
      var bars = q(".st-bars"); bars.innerHTML = "";
      g.items.forEach(function (x, k) {
        var bb = el("span", "st-bar", "<i></i>");
        if (k < ii) bb.firstChild.style.width = "100%";
        bars.appendChild(bb);
      });
      markSeen(it.id);
      t0 = performance.now(); elapsed = 0;
    }
    function tick(now) {
      if (!paused) {
        var p = Math.min(1, (elapsed + now - t0) / DUR);
        var cur = q(".st-bars").children[ii];
        if (cur) cur.firstChild.style.width = (p * 100) + "%";
        if (p >= 1) { next(); }
      }
      raf = requestAnimationFrame(tick);
    }
    function next() {
      if (ii < groups[gi].items.length - 1) ii++;
      else if (gi < groups.length - 1) { gi++; ii = 0; }
      else return close();
      paint();
    }
    function prev() {
      if (ii > 0) ii--;
      else if (gi > 0) { gi--; ii = groups[gi].items.length - 1; }
      paint();
    }
    function pause(on) {
      if (on && !paused) { elapsed += performance.now() - t0; paused = true; ov.classList.add("is-paused"); }
      else if (!on && paused) { t0 = performance.now(); paused = false; ov.classList.remove("is-paused"); }
    }
    function close() {
      cancelAnimationFrame(raf);
      ov.classList.remove("is-in");
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
      setTimeout(function () { ov.remove(); }, 220);
      render();
    }
    function onKey(e) {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") next();
      else if (e.key === "ArrowRight") prev();
    }
    document.addEventListener("keydown", onKey);
    q(".st-x").addEventListener("click", close);
    q(".st-del").addEventListener("click", function () {
      var it = groups[gi].items[ii];
      if (!confirm("این استوری حذف شود؟")) return;
      removeMyStory(groups[gi].biz.id, it.id);
      groups[gi].items.splice(ii, 1);
      if (!groups[gi].items.length) { groups.splice(gi, 1); ii = 0; if (gi >= groups.length) return close(); }
      else if (ii >= groups[gi].items.length) ii = groups[gi].items.length - 1;
      paint();
    });
    /* لمس کوتاه = جابه‌جایی؛ نگه‌داشتن = توقف؛ کشیدن به پایین = بستن */
    var downAt = 0, downY = 0, held = false, holdT;
    ["is-prev", "is-next"].forEach(function (cls) {
      var z = q(".st-zone." + cls);
      z.addEventListener("pointerdown", function (e) {
        downAt = Date.now(); downY = e.clientY; held = false;
        holdT = setTimeout(function () { held = true; pause(true); }, 220);
      });
      z.addEventListener("pointerup", function (e) {
        clearTimeout(holdT);
        if (e.clientY - downY > 80) return close();
        if (held) { pause(false); return; }
        if (cls === "is-next") next(); else prev();
      });
      z.addEventListener("pointercancel", function () { clearTimeout(holdT); pause(false); });
    });
    paint();
    raf = requestAnimationFrame(tick);
  }

  /* ---------- گذاشتن استوری (فعلاً روی همین دستگاه؛ با اتصال پایگاه داده برای همه) ---------- */
  var MY_KEY = "sog:bizStories";
  function myStories() { try { return JSON.parse(localStorage.getItem(MY_KEY)) || {}; } catch (e) { return {}; } }
  function saveMyStories(m) {
    var now = Date.now();
    Object.keys(m).forEach(function (k) {
      m[k] = (m[k] || []).filter(function (it) { return now - it.at < DAY; });
      if (!m[k].length) delete m[k];
    });
    try { localStorage.setItem(MY_KEY, JSON.stringify(m)); return true; } catch (e) { return false; }
  }
  function removeMyStory(bid, sid) {
    var m = myStories();
    m[bid] = (m[bid] || []).filter(function (it) { return it.id !== sid; });
    saveMyStories(m);
  }
  function composeStory(myBiz) {
    if (!myBiz.length) {
      if (confirm("برای گذاشتن استوری، اول کسب‌وکارتان را ثبت کنید. الان ثبت می‌کنید؟")) regBiz();
      return;
    }
    var file = el("input"); file.type = "file"; file.accept = "image/*";
    file.addEventListener("change", function () {
      var f = file.files && file.files[0];
      if (!f) return;
      SogBizStore.storyImage(f).then(function (data) { composeSheet(myBiz, data); }).catch(function () { alert("این تصویر خوانده نشد."); });
    });
    file.click();
  }
  function composeSheet(myBiz, data) {
    var ov = el("div", "st-compose");
    ov.innerHTML = '<div class="stc-card"><div class="stc-prev" style="background-image:url(\'' + data + '\')"></div>' +
      '<div class="stc-form"><b class="stc-title">استوری تازه</b>' +
      (myBiz.length > 1 ? '<select class="stc-biz">' + myBiz.map(function (b) { return '<option value="' + esc(b.id) + '">' + esc(b.name) + "</option>"; }).join("") + "</select>" : '<span class="stc-who">' + esc(myBiz[0].name) + "</span>") +
      '<textarea class="stc-text" rows="3" maxlength="120" placeholder="یک جمله‌ی کوتاه روی استوری (اختیاری)"></textarea>' +
      '<p class="stc-note">استوری ۲۴ ساعت دیده می‌شود.</p>' +
      '<div class="stc-acts"><button type="button" class="stc-cancel">انصراف</button><button type="button" class="stc-ok">انتشار استوری</button></div></div></div>';
    document.body.appendChild(ov);
    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () { ov.classList.add("is-in"); });
    function done() { ov.classList.remove("is-in"); document.body.style.overflow = ""; setTimeout(function () { ov.remove(); }, 220); }
    ov.querySelector(".stc-cancel").addEventListener("click", done);
    ov.addEventListener("click", function (e) { if (e.target === ov) done(); });
    ov.querySelector(".stc-ok").addEventListener("click", function () {
      var sel = ov.querySelector(".stc-biz"), bid = sel ? sel.value : myBiz[0].id;
      var m = myStories();
      (m[bid] = m[bid] || []).push({ id: "m" + Date.now(), img: data, text: ov.querySelector(".stc-text").value.trim(), at: Date.now() });
      if (!saveMyStories(m)) { alert("حافظه‌ی مرورگر پر است؛ یک استوری قبلی را حذف کنید."); return; }
      done(); render();
      openStoriesFor(bid);
    });
  }

  /* ---------- بۀ‌شیت سفارش ---------- */
  var sheet = document.getElementById("orderSheet");
  var backdrop = document.getElementById("sheetBackdrop");
  var sheetTitle = document.getElementById("sheetTitle");
  var formHTML = document.getElementById("orderForm").outerHTML; // قالب اولیه‌ی فرم برای بازسازی
  var currentBiz = null;

  function openOrder(b) {
    currentBiz = b;
    sheetTitle.textContent = "سفارش سریع — " + b.name;
    // اگر پیام موفقیت نمایش داده شده، فرم را بازسازی کن
    var success = sheet.querySelector(".order-success");
    if (success) { success.outerHTML = formHTML; }
    var sel = document.getElementById("orderService");
    sel.innerHTML = "";
    (b.services || ["خدمت"]).forEach(function (s) { var o = document.createElement("option"); o.textContent = s; o.value = s; sel.appendChild(o); });
    bindOrderDraft(b);
    sheet.hidden = false; backdrop.hidden = false;
    document.body.style.overflow = "hidden";
  }
  /* سفارش نیمه‌کاره برای هر کسب‌وکار جدا نگه داشته می‌شود */
  var orderDraft = null;
  function bindOrderDraft(b) {
    if (orderDraft) orderDraft.stop();
    var f = document.getElementById("orderForm"), n = f.querySelector(".as-note");
    if (n) n.remove();
    f.elements.note.value = "";
    orderDraft = SogUtil.autosave("order|" + b.id,
      { service: f.elements.service, name: f.elements.name, phone: f.elements.phone, note: f.elements.note },
      { before: f.querySelector('button[type="submit"]') });
  }
  function closeOrder() { sheet.hidden = true; backdrop.hidden = true; document.body.style.overflow = ""; }

  document.getElementById("sheetClose").addEventListener("click", closeOrder);
  backdrop.addEventListener("click", closeOrder);

  // ارسال فرم → باز کردن واتساپ با پیام آماده (بدون بک‌اند)
  sheet.addEventListener("submit", function (e) {
    if (!e.target.matches("#orderForm")) return;
    e.preventDefault();
    var fd = new FormData(e.target);
    var msg = "سلام، سفارش از سایت سوگ:\n" +
      "• خدمت: " + fd.get("service") + "\n" +
      "• نام: " + fd.get("name") + "\n" +
      "• تماس: " + fd.get("phone") + "\n" +
      (fd.get("note") ? "• توضیحات: " + fd.get("note") + "\n" : "") +
      "کسب‌وکار: " + currentBiz.name;
    var link = SogUtil.waLink(currentBiz.whatsapp || currentBiz.phone, msg);
    /* سفارش در حساب کاربری ثبت می‌شود */
    try {
      var orders = JSON.parse(localStorage.getItem("sog:orders")) || [];
      var t = SogUtil.todayJalali();
      orders.unshift({
        business: currentBiz.name, logo: currentBiz.logo,
        service: fd.get("service"), name: fd.get("name"), phone: fd.get("phone"),
        note: fd.get("note") || "",
        date: faNum(t.y) + "/" + faNum(t.m < 10 ? "0" + t.m : t.m) + "/" + faNum(t.d < 10 ? "0" + t.d : t.d),
        at: Date.now()
      });
      localStorage.setItem("sog:orders", JSON.stringify(orders));
    } catch (e) {}
    if (orderDraft) { orderDraft.clear(); orderDraft.stop(); orderDraft = null; }
    e.target.replaceWith(el("div", "order-success",
      '<div class="ok-ico">' + SogIcon("check", 30) + '</div>' +
      '<p>در حال انتقال به واتساپ برای ارسال سفارش به «' + esc(currentBiz.name) + '»…</p>'));
    window.open(link, "_blank");
    setTimeout(closeOrder, 2200);
  });

  /* ---------- جستجو ---------- */
  function bindSearch() {
    var input = document.getElementById("searchInput");
    if (!input) return;
    /* بدون تأخیر: با هر حرف، نتیجه‌ها به‌روز می‌شوند */
    input.addEventListener("input", function () {
      state.query = input.value || null;
      /* جستجو در همه‌ی دسته‌ها */
      if (state.query) { state.category = null; state.sub = null; }
      render();
    });
    bindVoice(input);
  }

  /* جستجوی صوتی فارسی */
  function bindVoice(input) {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var mic = document.getElementById("micBtn");
    if (!SR || !mic) return;
    mic.hidden = false;

    var rec = new SR();
    rec.lang = "fa-IR"; rec.interimResults = false; rec.maxAlternatives = 1;

    var timer = el("span", "mic-timer");
    timer.hidden = true;
    /* کنار خود میکروفون می‌نشیند تا همیشه دیده شود */
    if (mic.parentNode) mic.parentNode.insertBefore(timer, mic);
    else mic.appendChild(timer);
    var tick;

    function startCountdown() {
      var left = 5;
      timer.hidden = false; timer.textContent = faNum(left);
      clearInterval(tick);
      tick = setInterval(function () {
        left--;
        if (left <= 0) {
          clearInterval(tick); timer.textContent = faNum(0);
          setTimeout(function () { timer.hidden = true; }, 300);
          try { rec.stop(); } catch (e) {}
          return;
        }
        timer.textContent = faNum(left);
      }, 1000);
    }
    function stopCountdown() { clearInterval(tick); timer.hidden = true; }

    mic.addEventListener("click", function () {
      try { rec.start(); mic.classList.add("is-listening"); startCountdown(); } catch (e) {}
    });
    rec.onresult = function (e) {
      var text = e.results[0][0].transcript;
      input.value = text; state.query = text; state.category = null; state.sub = null; render();
    };
    rec.onend = function () { mic.classList.remove("is-listening"); stopCountdown(); };
    rec.onerror = function () { mic.classList.remove("is-listening"); stopCountdown(); };
  }

  /* ---------- راه‌اندازی ---------- */
  load().then(function () {
    bindCityPicker(); render(); bindSearch();
    /* از «کسب‌وکارهای من»: عکس انتخاب‌شده آنجا، این‌جا منتشر می‌شود */
    var sq = new URLSearchParams(location.search).get("story"), draft = null;
    try { draft = sessionStorage.getItem("sog:storyDraft"); sessionStorage.removeItem("sog:storyDraft"); } catch (e) {}
    var mineB = DATA.businesses.filter(function (b) { return String(b.id) === sq && SogBizStore.get(b.id); });
    if (sq && draft && mineB.length) { history.replaceState(null, "", "business.html"); composeSheet(mineB, draft); }
  }).catch(function (e) {
    document.getElementById("bzMain").innerHTML = '<p class="bh-empty">خطا در بارگذاری کسب‌وکارها.</p>';
    console.error(e);
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("service-worker.js", { updateViaCache: "none" })
        .then(function (r) {
          r.update();
          document.addEventListener("visibilitychange", function () {
            if (!document.hidden) r.update();
          });
        }).catch(function () {}); });
  }
})();
