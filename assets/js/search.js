/* جستجوی تمام‌صفحه‌ی سوگ
   ─────────────────────────────────────────────
   • جستجوی عادی: پیشنهاد زنده در بخش‌های شهر، استان، طایفه/ایل، درگذشتگان،
     مراسم، تاریخ و کسب‌وکار؛ با یکسان‌سازی املای فارسی و تحمل غلط تایپی.
   • جستجوی ترکیبی: «دهقان بهبهان» ← طایفه‌ی دهقان در بهبهان.
   • تاریخ: «امروز»، «فردا»، «این هفته»، «آذر ۱۴۰۵»، «۱۴۰۴».
   • حالت خالی: جستجوهای اخیر، نزدیک من، شهرهای من، طایفه‌های پرتکرار، مراسم امروز و فردا.
   • جستجوی پیشرفته: استان/شهر، طایفه، ایل، نوع مراسم، بازه‌ی زمانی، شهدا؛ شمارش زنده.
   • جستجوی صوتی فارسی.
   به app.js از راه window.SogApp وصل است. */
(function (g) {
  "use strict";

  /* ---------- یکسان‌سازی متن فارسی ---------- */
  var CHAR = {
    "ي": "ی", "ى": "ی", "ئ": "ی", "ك": "ک", "ة": "ه", "ۀ": "ه", "أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ؤ": "و",
    "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
    "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9"
  };
  /* یک نویسه → شکل یکسان (رشته‌ی خالی یعنی نادیده گرفته شود) */
  function nc(ch) {
    if (CHAR[ch]) return CHAR[ch];
    if (/[\u064B-\u065F\u0670\u0640]/.test(ch)) return "";          /* اعراب و کشیده */
    if (/[\u200c\u200d\u200e\u200f]/.test(ch)) return " ";           /* نیم‌فاصله */
    if (/\s/.test(ch)) return " ";
    return ch.toLowerCase();
  }
  function norm(s) {
    var out = "", str = String(s == null ? "" : s);
    for (var i = 0; i < str.length; i++) out += nc(str[i]);
    return out.replace(/\s+/g, " ").trim();
  }
  function tight(s) { return norm(s).replace(/ /g, ""); }

  /* فاصله‌ی ویرایشی (با سقف، برای سرعت) */
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      var rowMin = i;
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (cur[j] < rowMin) rowMin = cur[j];
      }
      if (rowMin > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }
  function tol(len) { return len >= 7 ? 2 : len >= 4 ? 1 : 0; }

  /* امتیاز تطابق یک کلمه‌ی جستجو با یک متن: ۳ شروع کلمه، ۲ میانه، ۱ غلط تایپی، ۰ هیچ */
  function scoreText(token, text) {
    var t = norm(text);
    if (!t || !token) return 0;
    var words = t.split(" ");
    for (var i = 0; i < words.length; i++) if (words[i].indexOf(token) === 0) return 3;
    if (t.indexOf(token) !== -1 || t.replace(/ /g, "").indexOf(token) !== -1) return 2;
    var k = tol(token.length);
    if (!k) return 0;
    for (i = 0; i < words.length; i++) {
      var w = words[i];
      if (lev(token, w, k) <= k) return 1;
      if (w.length > token.length && lev(token, w.slice(0, token.length), k) <= k) return 1;
    }
    return 0;
  }

  /* پررنگ کردن بخش‌های منطبق در متن اصلی */
  function hl(text, tokens) {
    var A = g.SogApp, src = String(text == null ? "" : text);
    var normed = "", map = [];
    for (var i = 0; i < src.length; i++) {
      var c = nc(src[i]);
      for (var k = 0; k < c.length; k++) { normed += c[k]; map.push(i); }
    }
    var mark = new Array(src.length);
    (tokens || []).forEach(function (t) {
      if (!t) return;
      var from = 0, idx;
      while ((idx = normed.indexOf(t, from)) !== -1) {
        for (var j = idx; j < idx + t.length; j++) mark[map[j]] = true;
        from = idx + t.length;
      }
    });
    var out = "", open = false;
    for (i = 0; i < src.length; i++) {
      if (mark[i] && !open) { out += "<mark>"; open = true; }
      if (!mark[i] && open) { out += "</mark>"; open = false; }
      out += A.esc(src[i]);
    }
    return out + (open ? "</mark>" : "");
  }

  /* ---------- تاریخ ---------- */
  var MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  function jNum(j) { return j.y * 10000 + j.m * 100 + j.d; }
  function addDays(n) {
    var d = new Date(); d.setDate(d.getDate() + n);
    return SogUtil.gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }
  function monthLen(y, m) { return SogUtil.jalaliMonthLength ? SogUtil.jalaliMonthLength(y, m) : (m <= 6 ? 31 : m < 12 ? 30 : 29); }
  /* کلمه‌های تاریخ را از عبارت جدا می‌کند: { range:{from,to,title}, rest:[کلمه‌های باقی] } */
  function parseDate(tokens) {
    var rest = [], range = null, i, today = SogUtil.todayJalali();
    var joined = " " + tokens.join(" ") + " ";
    function set(from, to, title) { range = { from: jNum(from), to: jNum(to), title: title }; }
    if (/ امروز /.test(joined)) set(today, today, "امروز");
    else if (/ فردا /.test(joined)) { var f = addDays(1); set(f, f, "فردا"); }
    else if (/ دیروز /.test(joined)) { var y = addDays(-1); set(y, y, "دیروز"); }
    else if (/ این هفته /.test(joined) || / هفته /.test(joined)) set(addDays(0), addDays(6), "هفت روز آینده");
    else if (/ این ماه /.test(joined)) set({ y: today.y, m: today.m, d: 1 }, { y: today.y, m: today.m, d: monthLen(today.y, today.m) }, MONTHS[today.m - 1] + " " + SogApp.toFa(today.y));
    var skip = { "امروز": 1, "فردا": 1, "دیروز": 1, "این": 1, "هفته": 1, "ماه": 1 };
    var month = 0, year = 0;
    for (i = 0; i < tokens.length; i++) {
      var t = tokens[i], mi = MONTHS.map(norm).indexOf(t);
      if (mi !== -1) { month = mi + 1; continue; }
      if (/^1[34]\d\d$/.test(t)) { year = +t; continue; }
      if (range && skip[t]) continue;
      rest.push(t);
    }
    if (!range && (month || year)) {
      var yy = year || today.y;
      if (month) set({ y: yy, m: month, d: 1 }, { y: yy, m: month, d: monthLen(yy, month) }, MONTHS[month - 1] + " " + SogApp.toFa(yy));
      else set({ y: yy, m: 1, d: 1 }, { y: yy, m: 12, d: 30 }, "سال " + SogApp.toFa(yy));
    }
    return { range: range, rest: rest };
  }

  /* ---------- تطابق آگهی ---------- */
  function fieldsOf(it) {
    var A = g.SogApp;
    return [it.deceased_name, it.martyr, it.tayefe, it.il, it.city, it.village, it.location, A.placeText(it),
      (it.ceremony_labels || []).join(" "), it.father].filter(Boolean);
  }
  function tokensOf(q) { return norm(q).split(" ").filter(Boolean); }
  /* آیا آگهی با همه‌ی کلمه‌های عبارت (و بازه‌ی تاریخ) می‌خواند؟ امتیاز یا ۰ */
  function scoreItem(parsed, it) {
    if (parsed.range) {
      var n = SogApp.jalaliNum(it);
      if (n < parsed.range.from || n > parsed.range.to) return 0;
    }
    var f = fieldsOf(it), total = 0;
    for (var i = 0; i < parsed.rest.length; i++) {
      var best = 0;
      for (var j = 0; j < f.length && best < 3; j++) best = Math.max(best, scoreText(parsed.rest[i], f[j]) * (j === 0 ? 1.5 : 1));
      if (!best) return 0;
      total += best;
    }
    return total || 1;
  }
  function matchItem(q, it) {
    var p = parseDate(tokensOf(q));
    if (!p.rest.length && !p.range) return true;
    return scoreItem(p, it) > 0;
  }

  /* ---------- داده‌های کمکی (یک‌بار بارگذاری) ---------- */
  var PROV = null, BIZ = null, CATS = [];
  function loadExtras() {
    if (!PROV) fetch("data/provinces.json").then(function (r) { return r.json(); }).then(function (d) {
      PROV = d.provinces || {}; if (UI.root && !UI.root.hidden) refresh();
    }).catch(function () { PROV = {}; });
    if (!BIZ) fetch("data/businesses.json").then(function (r) { return r.json(); }).then(function (d) {
      CATS = d.categories || [];
      var list = (d.businesses || []).slice();
      try { if (g.SogBizStore && SogBizStore.all) list = SogBizStore.all().concat(list); } catch (e) {}
      BIZ = list; if (UI.root && !UI.root.hidden) refresh();
    }).catch(function () { BIZ = []; });
  }
  function provinceOf(city) {
    if (!PROV) return "";
    var n = norm(city);
    for (var p in PROV) if (PROV[p].some(function (c) { return norm(c) === n; })) return p;
    return "";
  }
  function countBy(key) {
    var m = {};
    SogApp.data.listings.forEach(function (it) { var v = String(it[key] || "").trim(); if (v) m[v] = (m[v] || 0) + 1; });
    return m;
  }

  /* ---------- رابط کاربری ---------- */
  var UI = {};
  var tab = "normal";
  var adv = { province: "", city: "", tayefe: "", il: "", label: "", period: "", martyr: false };

  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function btn(cls, html, fn) { var b = h("button", cls, html); b.type = "button"; if (fn) b.addEventListener("click", fn); return b; }
  function ico(n, s) { return g.SogIcon ? SogIcon(n, s || 18) : ""; }
  function fa(n) { return SogApp.toFa(n); }

  function build() {
    var root = h("div", "ss-root"); root.hidden = true;
    root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", "جستجو");
    root.innerHTML =
      '<div class="ss-top">' +
        '<div class="ss-bar">' +
          '<button class="ss-back" type="button" aria-label="بازگشت">' + ico("back", 20) + "</button>" +
          '<div class="ss-field">' +
            '<span class="ss-ico">' + ico("search", 18) + "</span>" +
            '<input class="ss-input" type="search" enterkeyhint="search" autocomplete="off" placeholder="نام، شهر، طایفه، مراسم یا تاریخ…" aria-label="جستجو">' +
            '<button class="ss-clear" type="button" aria-label="پاک کردن" hidden>×</button>' +
            '<button class="ss-mic" type="button" aria-label="جستجوی صوتی" hidden>' + ico("mic", 18) + "</button>" +
          "</div>" +
        "</div>" +
        '<div class="ss-tabs" role="tablist">' +
          '<button type="button" class="ss-tab is-on" data-tab="normal">جستجوی عادی</button>' +
          '<button type="button" class="ss-tab" data-tab="adv">جستجوی پیشرفته</button>' +
          '<span class="ss-ink"></span>' +
        "</div>" +
      "</div>" +
      '<div class="ss-body"></div>' +
      '<div class="ss-foot" hidden></div>';
    document.body.appendChild(root);
    UI.root = root;
    UI.input = root.querySelector(".ss-input");
    UI.body = root.querySelector(".ss-body");
    UI.foot = root.querySelector(".ss-foot");
    UI.clear = root.querySelector(".ss-clear");
    UI.mic = root.querySelector(".ss-mic");
    root.querySelector(".ss-back").addEventListener("click", close);
    UI.clear.addEventListener("click", function () { UI.input.value = ""; UI.input.focus(); refresh(); });
    var t;
    UI.input.addEventListener("input", function () { clearTimeout(t); t = setTimeout(refresh, 60); });
    UI.input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); applyQuery(UI.input.value); }
      if (e.key === "Escape") close();
    });
    Array.prototype.forEach.call(root.querySelectorAll(".ss-tab"), function (b) {
      b.addEventListener("click", function () { setTab(b.dataset.tab); });
    });
    bindVoice();
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !root.hidden) close(); });
  }

  function setTab(name) {
    tab = name;
    Array.prototype.forEach.call(UI.root.querySelectorAll(".ss-tab"), function (b) { b.classList.toggle("is-on", b.dataset.tab === name); });
    UI.root.classList.toggle("is-adv", name === "adv");
    refresh();
  }

  function open(opts) {
    if (!UI.root) build();
    loadExtras();
    var st = SogApp.state;
    UI.input.value = st.query || "";
    UI.root.hidden = false;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () { UI.root.classList.add("is-in"); });
    setTab("normal");
    if (opts && opts.voice) startVoice();
    else setTimeout(function () { UI.input.focus(); }, 80);
    if (history.pushState) { history.pushState({ sogSearch: 1 }, ""); UI.pushed = true; }
  }
  function close(fromPop) {
    if (!UI.root || UI.root.hidden) return;
    stopVoice();
    UI.root.classList.remove("is-in");
    document.body.style.overflow = "";
    setTimeout(function () { UI.root.hidden = true; }, 220);
    if (UI.pushed && fromPop !== true) { UI.pushed = false; history.back(); }
    UI.pushed = false;
  }
  g.addEventListener("popstate", function () { if (UI.root && !UI.root.hidden) close(true); });

  function refresh() {
    UI.clear.hidden = !UI.input.value;
    UI.body.innerHTML = "";
    UI.foot.hidden = true;
    UI.body.scrollTop = 0;
    if (tab === "adv") return renderAdv();
    var q = UI.input.value.trim();
    if (!q) return renderEmpty();
    renderResults(q);
  }

  function section(title, extra) {
    var s = h("section", "ss-sec");
    var head = h("div", "ss-sec-head", "<h3>" + title + "</h3>");
    if (extra) head.appendChild(extra);
    s.appendChild(head);
    UI.body.appendChild(s);
    return s;
  }
  function row(icon, title, sub, meta, fn) {
    var b = btn("ss-row", '<span class="ss-row-ico">' + icon + '</span><span class="ss-row-txt"><b>' + title + "</b>" +
      (sub ? "<small>" + sub + "</small>" : "") + "</span>" + (meta ? '<span class="ss-row-meta">' + meta + "</span>" : ""), fn);
    return b;
  }

  /* ---------- اعمال انتخاب‌ها روی صفحه‌ی اصلی ---------- */
  function resetFilters(st) {
    st.query = ""; st.tayefe = null; st.il = null; st.adv = null; st.year = null; st.ceremony = null;
  }
  function done(saveText) {
    if (saveText) SogStore.addSearch(saveText);
    SogApp.apply();
    close();
  }
  function applyQuery(q) {
    q = String(q || "").trim();
    var st = SogApp.state;
    resetFilters(st);
    var p = parseDate(tokensOf(q));
    if (p.range) {
      st.adv = { from: p.range.from, to: p.range.to, title: "زمان: " + p.range.title };
      st.query = p.rest.join(" ");
    } else st.query = q;
    done(q);
  }
  function cityObj(name, province) {
    var A = SogApp, slug = A.citySlugFor(name);
    var c = A.data.cities.filter(function (x) { return x.slug === slug; })[0];
    if (!c) { c = { slug: slug, name: name, province: province || "" }; A.data.cities.push(c); SogStore.addExtraCity(c); }
    return c;
  }
  function applyCity(name, province) {
    var st = SogApp.state, c = cityObj(name, province);
    resetFilters(st);
    st.sel = [c]; st.city = c.slug;
    SogApp.addMyCities([c]); SogStore.setCityPicked();
    done(name);
  }
  function applyProvince(name) {
    var st = SogApp.state;
    resetFilters(st);
    st.sel = [{ isProvince: true, name: name, cities: (PROV && PROV[name]) || [] }]; st.city = "all";
    done(name);
  }
  function applyClan(key, value) {
    var st = SogApp.state;
    resetFilters(st);
    st[key] = value;
    done(value);
  }

  /* ---------- حالت خالی ---------- */
  function renderEmpty() {
    var A = SogApp;
    /* جستجوهای اخیر */
    var recent = SogStore.getSearches();
    if (recent.length) {
      var s = section("جستجوهای اخیر", btn("ss-link", "پاک کردن همه", function () { SogStore.clearSearches(); refresh(); }));
      var wrap = h("div", "ss-chips");
      recent.forEach(function (q) {
        var c = h("span", "ss-chip is-recent");
        c.appendChild(btn("ss-chip-go", ico("clock", 14) + "<span>" + A.esc(q) + "</span>", function () { UI.input.value = q; refresh(); }));
        c.appendChild(btn("ss-chip-x", "×", function () { SogStore.removeSearch(q); refresh(); }));
        wrap.appendChild(c);
      });
      s.appendChild(wrap);
    }

    /* نزدیک من و شهرهای من */
    var s2 = section("شهرها");
    var near = h("div", "ss-near");
    var nb = btn("ss-near-btn", ico("pin", 16) + "<span>آگهی‌های نزدیک من</span>", function () { findNear(near, nb); });
    near.appendChild(nb);
    s2.appendChild(near);
    var mine = SogStore.getMyCities() || [];
    if (mine.length) {
      var mc = h("div", "ss-chips");
      mine.slice(0, 10).forEach(function (c) {
        var n = A.data.listings.filter(function (it) { return A.chipMatches(c, it); }).length;
        mc.appendChild(btn("ss-chip", A.esc(c.name) + (n ? '<i class="ss-n">' + fa(n) + "</i>" : ""), function () {
          if (c.isProvince) applyProvince(c.name); else applyCity(c.name, c.province);
        }));
      });
      s2.appendChild(mc);
    }

    /* طایفه‌های پرتکرار */
    var tm = countBy("tayefe"), tl = Object.keys(tm).sort(function (a, b) { return tm[b] - tm[a]; }).slice(0, 12);
    if (tl.length) {
      var s3 = section("طایفه‌های پرتکرار");
      var tc = h("div", "ss-chips");
      tl.forEach(function (v) { tc.appendChild(btn("ss-chip", A.esc(v) + '<i class="ss-n">' + fa(tm[v]) + "</i>", function () { applyClan("tayefe", v); })); });
      s3.appendChild(tc);
    }

    /* مراسم‌های امروز و فردا (اگر نبود، هفت روز آینده) */
    var today = jNum(SogUtil.todayJalali()), tomorrow = jNum(addDays(1)), week = jNum(addDays(6));
    var soon = A.data.listings.filter(function (it) { var n = A.jalaliNum(it); return n >= today && n <= tomorrow; });
    var title = "مراسم‌های امروز و فردا";
    if (!soon.length) { soon = A.data.listings.filter(function (it) { var n = A.jalaliNum(it); return n >= today && n <= week; }); title = "مراسم‌های هفت روز آینده"; }
    if (soon.length) {
      var s4 = section(title);
      var track = h("div", "ss-track");
      soon.sort(function (a, b) { return A.jalaliNum(a) - A.jalaliNum(b); }).slice(0, 12).forEach(function (it) {
        var n = A.jalaliNum(it), when = n === today ? "امروز" : n === tomorrow ? "فردا" : (it.event_weekday || "");
        var card = btn("ss-soon", '<span class="ss-soon-ph"' + (it.photo ? ' style="background-image:url(\'' + it.photo + '\')"' : "") + "></span>" +
          '<span class="ss-soon-when">' + A.esc(when) + "</span>" +
          '<b>' + A.martyrTag(it) + A.esc(it.deceased_name) + "</b>" +
          "<small>" + A.esc((it.ceremony_labels || [])[0] || "اطلاعیه") + " • " + A.esc(it.city || "") + "</small>",
          function () { close(); setTimeout(function () { A.open(it); }, 230); });
        track.appendChild(card);
      });
      s4.appendChild(track);
    }

    /* راهنما */
    var tips = section("می‌توانید این‌طور هم جستجو کنید");
    var tw = h("div", "ss-chips");
    ["دهقان بهبهان", "چهلم آذر", "امروز", "این هفته", "شهید"].forEach(function (ex) {
      tw.appendChild(btn("ss-chip is-tip", ico("search", 13) + "<span>" + ex + "</span>", function () { UI.input.value = ex; refresh(); }));
    });
    tips.appendChild(tw);
  }

  function findNear(box, b) {
    var A = SogApp;
    if (!navigator.geolocation) { b.innerHTML = "<span>موقعیت‌یابی در این مرورگر در دسترس نیست</span>"; return; }
    b.disabled = true; b.innerHTML = '<span class="ss-spin"></span><span>در حال پیدا کردن موقعیت شما…</span>';
    navigator.geolocation.getCurrentPosition(function (pos) {
      var la = pos.coords.latitude, lo = pos.coords.longitude;
      var list = A.data.cities.filter(function (c) { return c.lat && c.lng && !c.featured; }).map(function (c) {
        var dx = (c.lng - lo) * 111 * Math.cos(la * Math.PI / 180), dy = (c.lat - la) * 111;
        return { c: c, km: Math.round(Math.sqrt(dx * dx + dy * dy)) };
      }).sort(function (x, y) { return x.km - y.km; }).slice(0, 6);
      box.innerHTML = "";
      if (!list.length) { box.appendChild(h("p", "ss-empty-note", "شهری با موقعیت ثبت‌شده پیدا نشد.")); return; }
      list.forEach(function (r) {
        var n = A.data.listings.filter(function (it) { return A.chipMatches(r.c, it); }).length;
        box.appendChild(row(ico("pin", 18), A.esc(r.c.name), fa(r.km) + " کیلومتر", n ? fa(n) + " آگهی" : "", function () { applyCity(r.c.name, r.c.province); }));
      });
    }, function () {
      b.disabled = false; b.innerHTML = ico("pin", 16) + "<span>اجازه‌ی موقعیت داده نشد؛ دوباره امتحان کنید</span>";
    }, { timeout: 9000, maximumAge: 600000 });
  }

  /* ---------- نتیجه‌ها هنگام تایپ ---------- */
  function renderResults(q) {
    var A = SogApp, toks = tokensOf(q), p = parseDate(toks);
    var hlT = p.rest.length ? p.rest : toks;
    var any = false;

    /* درگذشتگان (با امتیاز) */
    var people = A.data.listings.map(function (it) { return { it: it, s: scoreItem(p, it) }; })
      .filter(function (x) { return x.s > 0; })
      .sort(function (a, b) { return b.s - a.s || A.jalaliNum(b.it) - A.jalaliNum(a.it); });

    /* بازه‌ی تاریخ */
    if (p.range) {
      any = true;
      var sd = section("زمان مراسم");
      sd.appendChild(row(ico("calAdd", 18), "مراسم‌های " + A.esc(p.range.title) + (p.rest.length ? " — «" + A.esc(p.rest.join(" ")) + "»" : ""),
        "", fa(people.length) + " نتیجه", function () { applyQuery(q); }));
    }

    var single = p.rest.length === 1 ? p.rest[0] : "";
    var phrase = p.rest.join(" ");

    /* شهرها و استان‌ها */
    if (phrase && !p.range) {
      var seen = {}, cities = [];
      function addCity(name, prov) {
        var k = norm(name); if (seen[k]) return;
        var sc = scoreText(phrase, name); if (!sc) return;
        seen[k] = 1; cities.push({ name: name, prov: prov || provinceOf(name), s: sc });
      }
      A.data.cities.forEach(function (c) { if (!c.featured) addCity(c.name, c.province); });
      if (PROV) Object.keys(PROV).forEach(function (pv) { PROV[pv].forEach(function (c) { addCity(c, pv); }); });
      cities.forEach(function (c) { c.n = A.data.listings.filter(function (it) { return norm(it.city) === norm(c.name); }).length; });
      cities.sort(function (a, b) { return b.s - a.s || b.n - a.n; });
      var provs = PROV ? Object.keys(PROV).filter(function (pv) { return scoreText(phrase, pv); }) : [];
      if (cities.length || provs.length) {
        any = true;
        var sc = section("شهر");
        provs.slice(0, 2).forEach(function (pv) {
          var n = A.data.listings.filter(function (it) { return PROV[pv].some(function (c) { return norm(c) === norm(it.city); }); }).length;
          sc.appendChild(row(ico("map", 18), "استان " + hl(pv, hlT), "همه‌ی شهرهای استان", n ? fa(n) + " آگهی" : "", function () { applyProvince(pv); }));
        });
        cities.slice(0, 5).forEach(function (c) {
          sc.appendChild(row(ico("pin", 18), hl(c.name, hlT) + (c.prov ? ' <span class="ss-dim">(' + A.esc(c.prov) + ")</span>" : ""), "",
            c.n ? fa(c.n) + " آگهی" : "بدون آگهی", function () { applyCity(c.name, c.prov); }));
        });
      }

      /* طایفه و ایل */
      var clans = [];
      [["tayefe", "طایفه"], ["il", "ایل"]].forEach(function (kv) {
        var m = countBy(kv[0]);
        Object.keys(m).forEach(function (v) { var s = scoreText(phrase, v); if (s) clans.push({ key: kv[0], kind: kv[1], v: v, n: m[v], s: s }); });
      });
      clans.sort(function (a, b) { return b.s - a.s || b.n - a.n; });
      if (clans.length) {
        any = true;
        var sk = section("طایفه و ایل");
        clans.slice(0, 5).forEach(function (c) {
          sk.appendChild(row(ico("user", 18), '<span class="ss-kind">' + c.kind + "</span> " + hl(c.v, hlT), "", fa(c.n) + " آگهی", function () { applyClan(c.key, c.v); }));
        });
      }
    }

    /* نوع مراسم */
    var labels = {};
    A.data.listings.forEach(function (it) { (it.ceremony_labels || []).forEach(function (l) { labels[l] = (labels[l] || 0) + 1; }); });
    var cer = Object.keys(labels).filter(function (l) { return p.rest.some(function (t) { return scoreText(t, l) >= 2; }); });
    if (cer.length) {
      any = true;
      var sm = section("نوع مراسم");
      cer.slice(0, 3).forEach(function (l) {
        sm.appendChild(row(ico("candle", 18), "همه‌ی مراسم‌های " + hl(l, hlT), "", fa(labels[l]) + " مراسم", function () {
          var st = SogApp.state; resetFilters(st); st.adv = { label: l, title: "مراسم: " + l }; done(l);
        }));
      });
    }

    /* درگذشتگان */
    if (people.length) {
      any = true;
      var sp = section("درگذشتگان", h("span", "ss-count", fa(people.length) + " نتیجه"));
      people.slice(0, 6).forEach(function (x) {
        var it = x.it;
        var sub = [it.tayefe, A.placeText(it), it.event_date_jalali ? fa(it.event_date_jalali) : ""].filter(Boolean).map(function (v) { return hl(v, hlT); }).join(" • ");
        var b = btn("ss-person", '<span class="ss-person-ph"' + (it.photo ? ' style="background-image:url(\'' + it.photo + '\')"' : "") + "></span>" +
          '<span class="ss-row-txt"><b>' + A.martyrTag(it) + hl(it.deceased_name, hlT) + "</b><small>" + sub + "</small></span>" +
          '<span class="ss-tag">' + A.esc((it.ceremony_labels || [])[0] || "اطلاعیه") + "</span>",
          function () { SogStore.addSearch(q); close(); setTimeout(function () { A.open(it); }, 230); });
        sp.appendChild(b);
      });
    }

    /* کسب‌وکارها */
    if (phrase && BIZ) {
      var catHits = CATS.filter(function (c) { return scoreText(phrase, c.name); });
      var biz = BIZ.map(function (b) {
        var s = Math.max(scoreText(phrase, b.name) * 1.5, scoreText(phrase, b.category_name || ""), scoreText(phrase, (b.services || []).join(" ")), scoreText(phrase, b.city || ""));
        return { b: b, s: s };
      }).filter(function (x) { return x.s >= 1.5 || (x.s >= 2); }).sort(function (a, b) { return b.s - a.s; });
      if (catHits.length || biz.length) {
        any = true;
        var sb = section("خدمات مراسم");
        catHits.slice(0, 2).forEach(function (c) {
          sb.appendChild(row(ico("business", 18), hl(c.name, hlT), "همه‌ی کسب‌وکارهای این دسته", "", function () { location.href = "business.html?cat=" + encodeURIComponent(c.slug); }));
        });
        biz.slice(0, 4).forEach(function (x) {
          sb.appendChild(row(ico("business", 18), hl(x.b.name, hlT), A.esc((x.b.category_name || "") + (x.b.city ? " • " + x.b.city : "")), "",
            function () { location.href = "business-detail.html?id=" + encodeURIComponent(x.b.id); }));
        });
      }
    }

    if (!any) return renderNothing(q, p);

    /* دکمه‌ی پایین: نمایش همه‌ی نتیجه‌ها روی صفحه */
    UI.foot.hidden = false;
    UI.foot.innerHTML = "";
    UI.foot.appendChild(btn("ss-go", ico("search", 18) + "<span>نمایش " + fa(people.length) + " نتیجه برای «" + A.esc(q) + "»</span>", function () { applyQuery(q); }));
  }

  function renderNothing(q, p) {
    var A = SogApp, box = h("div", "ss-nothing");
    box.innerHTML = '<span class="ss-nothing-ico">' + ico("search", 30) + "</span>" +
      "<b>نتیجه‌ای برای «" + A.esc(q) + "» پیدا نشد</b>" +
      "<p>املای نام را بررسی کنید یا فقط نام خانوادگی، طایفه یا شهر را بنویسید.</p>";
    /* منظورتان … بود؟ */
    var vocab = {};
    A.data.cities.forEach(function (c) { if (!c.featured) vocab[c.name] = 1; });
    A.data.listings.forEach(function (it) {
      [it.tayefe, it.il, it.city].forEach(function (v) { if (v) vocab[v] = 1; });
      String(it.deceased_name || "").split(/\s+/).forEach(function (w) { if (w.length > 2) vocab[w] = 1; });
    });
    var target = tight(p.rest.join(" ") || q), best = null, bd = 99;
    Object.keys(vocab).forEach(function (v) {
      var d = lev(target, tight(v), 3);
      if (d < bd) { bd = d; best = v; }
    });
    if (best && bd <= Math.max(1, Math.floor(target.length / 3))) {
      box.appendChild(btn("ss-didyou", "منظورتان <b>«" + A.esc(best) + "»</b> بود؟", function () { UI.input.value = best; refresh(); }));
    }
    UI.body.appendChild(box);
  }

  /* ---------- جستجوی پیشرفته ---------- */
  var PERIODS = [
    ["", "همه‌ی زمان‌ها"], ["today", "امروز"], ["week", "هفت روز آینده"], ["month", "این ماه"],
    ["forty", "چهل روز گذشته"], ["year", "امسال"], ["past", "سال‌های گذشته"]
  ];
  function periodRange(k) {
    var t = SogUtil.todayJalali();
    if (k === "today") return [jNum(t), jNum(t)];
    if (k === "week") return [jNum(t), jNum(addDays(6))];
    if (k === "month") return [jNum({ y: t.y, m: t.m, d: 1 }), jNum({ y: t.y, m: t.m, d: monthLen(t.y, t.m) })];
    if (k === "forty") return [jNum(addDays(-40)), jNum(t)];
    if (k === "year") return [jNum({ y: t.y, m: 1, d: 1 }), jNum({ y: t.y, m: 12, d: 30 })];
    if (k === "past") return [0, jNum({ y: t.y - 1, m: 12, d: 30 })];
    return null;
  }
  function advMatches(it) {
    var A = SogApp;
    if (adv.city && norm(it.city) !== norm(adv.city)) return false;
    if (!adv.city && adv.province && PROV && !(PROV[adv.province] || []).some(function (c) { return norm(c) === norm(it.city); })) return false;
    if (adv.tayefe && norm(it.tayefe) !== norm(adv.tayefe)) return false;
    if (adv.il && norm(it.il) !== norm(adv.il)) return false;
    if (adv.label && (it.ceremony_labels || []).indexOf(adv.label) === -1) return false;
    if (adv.martyr && !it.martyr) return false;
    var r = periodRange(adv.period);
    if (r) { var n = A.jalaliNum(it); if (n < r[0] || n > r[1]) return false; }
    return true;
  }
  function renderAdv() {
    var A = SogApp, body = h("div", "ss-adv");
    UI.body.appendChild(body);

    function group(title, node) { var w = h("div", "ss-g"); w.appendChild(h("label", "ss-g-t", title)); w.appendChild(node); body.appendChild(w); return w; }
    function select(opts, val, ph, on) {
      var s = h("select", "ss-select");
      s.innerHTML = '<option value="">' + ph + "</option>" + opts.map(function (o) {
        return '<option value="' + A.esc(o) + '"' + (o === val ? " selected" : "") + ">" + A.esc(o) + "</option>";
      }).join("");
      s.addEventListener("change", function () { on(s.value); });
      return s;
    }
    function chips(list, val, on) {
      var w = h("div", "ss-chips");
      list.forEach(function (o) {
        w.appendChild(btn("ss-chip" + (o[0] === val ? " is-on" : ""), A.esc(o[1]), function () { on(o[0] === val ? "" : o[0]); }));
      });
      return w;
    }
    function redraw() { var y = UI.body.scrollTop; refresh(); UI.body.scrollTop = y; }

    /* استان و شهر */
    var provs = PROV ? Object.keys(PROV).sort(function (a, b) { return a.localeCompare(b, "fa"); }) : [];
    var two = h("div", "ss-two");
    two.appendChild(select(provs, adv.province, "همه‌ی استان‌ها", function (v) { adv.province = v; adv.city = ""; redraw(); }));
    var cityList = adv.province && PROV ? PROV[adv.province].slice() : A.data.cities.filter(function (c) { return !c.featured; }).map(function (c) { return c.name; });
    two.appendChild(select(cityList, adv.city, adv.province ? "همه‌ی شهرهای استان" : "همه‌ی شهرها", function (v) { adv.city = v; redraw(); }));
    group("استان و شهر", two);

    /* طایفه و ایل (با پیشنهاد) */
    function dl(id, key) {
      var m = countBy(key), d = h("datalist"); d.id = id;
      d.innerHTML = Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }).map(function (v) { return '<option value="' + A.esc(v) + '">'; }).join("");
      return d;
    }
    var clan = h("div", "ss-two");
    [["tayefe", "طایفه"], ["il", "ایل"]].forEach(function (kv) {
      var inp = h("input", "ss-text"); inp.placeholder = kv[1] + " (همه)"; inp.value = adv[kv[0]];
      inp.setAttribute("list", "ss-dl-" + kv[0]);
      inp.addEventListener("change", function () { adv[kv[0]] = inp.value.trim(); redraw(); });
      clan.appendChild(inp); clan.appendChild(dl("ss-dl-" + kv[0], kv[0]));
    });
    group("طایفه و ایل", clan);

    /* نوع مراسم */
    var labels = {};
    A.data.listings.forEach(function (it) { (it.ceremony_labels || []).forEach(function (l) { labels[l] = 1; }); });
    group("نوع مراسم", chips([["", "همه"]].concat(Object.keys(labels).map(function (l) { return [l, l]; })), adv.label, function (v) { adv.label = v; redraw(); }));

    /* بازه‌ی زمانی */
    group("زمان مراسم", chips(PERIODS, adv.period, function (v) { adv.period = v; redraw(); }));

    /* شهدا */
    var mt = btn("ss-toggle" + (adv.martyr ? " is-on" : ""), '<span class="ss-sw"></span><span>فقط شهدا</span>', function () { adv.martyr = !adv.martyr; redraw(); });
    body.appendChild(mt);

    /* شمارش زنده و اعمال */
    var n = A.data.listings.filter(advMatches).length;
    UI.foot.hidden = false; UI.foot.innerHTML = "";
    UI.foot.appendChild(btn("ss-reset", "پاک کردن", function () {
      adv = { province: "", city: "", tayefe: "", il: "", label: "", period: "", martyr: false }; redraw();
    }));
    var go = btn("ss-go", n ? "نمایش " + fa(n) + " نتیجه" : "نتیجه‌ای با این فیلترها نیست", applyAdv);
    go.disabled = !n;
    UI.foot.appendChild(go);
  }
  function applyAdv() {
    var st = SogApp.state, parts = [];
    resetFilters(st);
    st.sel = [];
    if (adv.city) { var c = cityObj(adv.city, adv.province); st.sel = [c]; st.city = c.slug; }
    else if (adv.province) { st.sel = [{ isProvince: true, name: adv.province, cities: PROV[adv.province] || [] }]; st.city = "all"; }
    if (adv.tayefe) st.tayefe = adv.tayefe;
    if (adv.il) st.il = adv.il;
    var r = periodRange(adv.period), a = {};
    if (r) { a.from = r[0] || 0; a.to = r[1]; parts.push("زمان: " + PERIODS.filter(function (p) { return p[0] === adv.period; })[0][1]); }
    if (adv.label) { a.label = adv.label; parts.push("مراسم: " + adv.label); }
    if (adv.martyr) { a.martyr = true; parts.push("شهدا"); }
    if (parts.length) { a.title = parts.join(" • "); st.adv = a; }
    done("");
  }

  /* ---------- جستجوی صوتی ---------- */
  var rec = null, listening = false;
  function bindVoice() {
    var SR = g.SpeechRecognition || g.webkitSpeechRecognition;
    if (!SR) return;
    UI.mic.hidden = false;
    rec = new SR();
    rec.lang = "fa-IR"; rec.interimResults = true; rec.maxAlternatives = 1;
    rec.onresult = function (e) {
      var text = "";
      for (var i = e.resultIndex; i < e.results.length; i++) text += e.results[i][0].transcript;
      UI.input.value = text.trim(); refresh();
    };
    rec.onend = rec.onerror = function () { listening = false; UI.root.classList.remove("is-listening"); };
    UI.mic.addEventListener("click", function () { if (listening) stopVoice(); else startVoice(); });
  }
  function startVoice() {
    if (!rec) { setTimeout(function () { UI.input.focus(); }, 80); return; }
    try { rec.start(); listening = true; UI.root.classList.add("is-listening"); } catch (e) {}
  }
  function stopVoice() { if (rec && listening) { try { rec.stop(); } catch (e) {} } }

  g.SogSearch = { open: open, close: close, matchItem: matchItem, norm: norm };
})(window);
