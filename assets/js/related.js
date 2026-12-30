/* سوگ‌های مرتبط: کاروسل پایین صفحه‌ی آگهی با ترتیب شخصی برای هر کاربر.
   ─────────────────────────────────────────────
   امتیاز هر آگهی = نزدیکی به همین درگذشته + علاقه‌ی کاربر + تازگی
   • نزدیکی: طایفه (پدری و مادری)، نام خانوادگی، ایل، شهر، روستا؛ ویژگی کمیاب‌تر وزن بیشتری دارد
     (هم‌طایفه‌ای در یک طایفه‌ی کوچک از همشهری در یک شهر بزرگ مهم‌تر است).
   • علاقه: آگهی‌های خود کاربر، همدردی، ذخیره، یادآوری، شمع، بازدیدها با مدت ماندن (کم‌رنگ‌شونده با زمان)،
     شهرهای انتخاب‌شده، جستجوها و نام خانوادگی حساب.
   • آنچه کاربر قبلاً دیده یا بارها از کنارش رد شده پایین‌تر می‌رود؛ و چند مورد پشت‌سرهم با یک دلیل نمی‌آید.
   همه‌ی محاسبه و سابقه فقط روی همین گوشی است و جایی فرستاده نمی‌شود. */
(function (g) {
  "use strict";
  var DAY = 864e5, MAX = 12;
  var W = { tayefe: 5, mother: 4, surname: 3, village: 2.5, city: 2.5, il: 2 };

  function norm(s) {
    return String(s || "").replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه")
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[\s\u200c]+/g, " ").trim();
  }
  function read(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function fa(n) { return String(n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }); }
  function surname(name) { var p = norm(name).split(" "); return p.length > 1 ? p[p.length - 1] : ""; }

  /* ویژگی‌های قابل مقایسه‌ی یک آگهی */
  function traits(l) {
    var f = l.family || {}, m = f.mother || {}, p = f.father || {};
    return {
      tayefe: norm(l.tayefe || p.tayefe), mother: norm(l.mother_tayefe || m.tayefe), il: norm(l.il || p.il),
      surname: surname(l.deceased_name), city: norm(l.city),
      village: norm(l.village || (String(l.location || "").match(/روستای\s+([^،,]+)/) || [])[1])
    };
  }
  function daysTo(l) {
    var d = SogUtil.toEn(l.event_date_jalali || "").split("/");
    if (d.length !== 3) return null;
    var x = SogUtil.jalaliToGregorian(+d[0], +d[1], +d[2]), t = new Date(); t.setHours(0, 0, 0, 0);
    return Math.round((new Date(x.y, x.m - 1, x.d) - t) / DAY);
  }

  /* ---------- سابقه‌ی بازدید (هر حساب جدا) ---------- */
  function key(n) { return "sog:" + n + ":" + ((g.SogStore && SogStore.getActiveId && SogStore.getActiveId()) || "guest"); }
  function visit(id) {
    if (visit.id === String(id)) return;
    visit.id = String(id);
    var k = key("visits"), all = read(k, []), old = all.filter(function (v) { return v.id === visit.id; })[0];
    var list = all.filter(function (v) { return v.id !== visit.id; });
    var me = { id: visit.id, t: Date.now(), s: old ? old.s : 0 }, from = Date.now();
    list.unshift(me); write(k, list.slice(0, 80));
    /* مدت ماندن روی صفحه؛ مثل شبکه‌های اجتماعی نشانه‌ی علاقه است */
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) { from = Date.now(); return; }
      var all = read(k, []), v = all.filter(function (x) { return x.id === me.id; })[0];
      if (v) { v.s = Math.min(600, (v.s || 0) + Math.round((Date.now() - from) / 1000)); write(k, all); }
    });
  }

  /* ---------- علاقه‌ی کاربر: ویژگی → وزن ---------- */
  function profile(all) {
    var by = {}, P = { tayefe: {}, surname: {}, il: {}, city: {}, village: {} }, known = {}, mine = {};
    all.forEach(function (l) { by[String(l.id)] = l; });
    function add(id, w, strong) {
      id = String(id); var l = by[id]; if (!l) return;
      if (strong) known[id] = true;
      var t = traits(l);
      Object.keys(P).forEach(function (k) { if (t[k]) P[k][t[k]] = (P[k][t[k]] || 0) + w; });
      if (t.mother) P.tayefe[t.mother] = (P.tayefe[t.mother] || 0) + w * .7;
    }
    var S = g.SogStore;
    S.myListingIds().forEach(function (id) { add(id, 6, true); });
    S.getSaved().forEach(function (id) { add(id, 4, true); });
    S.getFollows().forEach(function (id) { add(id, 4, true); });
    var rem = S.getReminders(); Object.keys(rem).forEach(function (k) { if (rem[k].on !== false) add(rem[k].id, 4, true); });
    all.forEach(function (l) {
      if (S.getMyCondolence(l.id)) add(l.id, 5, true);
      if (S.hasCandle(l.id)) add(l.id, 2);
    });
    read(key("visits"), []).forEach(function (v) {
      add(v.id, (.6 + Math.min(1.4, (v.s || 0) / 60)) * Math.pow(.5, (Date.now() - v.t) / DAY / 21));
      known[v.id] = known[v.id] || "seen";
    });
    S.getSeen().forEach(function (id) { known[String(id)] = known[String(id)] || "seen"; });
    (S.getSelCities() || []).forEach(function (c) {
      (c.isProvince ? c.cities || [] : [c.village ? c.county : c.name]).forEach(function (n) { n = norm(n); if (n) mine[n] = c.isProvince ? 1.5 : 3; });
    });
    var u = S.getUser && S.getUser(), me = u && surname(u.name);
    return { P: P, known: known, cities: mine, surname: me || "",
             queries: S.getSearches().map(norm).filter(function (q) { return q.length > 2; }) };
  }

  function rank(base, all) {
    var N = all.length, df = {}, T = all.map(traits), bt = traits(base), U = profile(all), shown = read(key("relShown"), {});
    T.forEach(function (t) { Object.keys(t).forEach(function (k) { if (t[k]) { var x = k + ":" + t[k]; df[x] = (df[x] || 0) + 1; } }); });
    function rare(k, v) { return Math.max(.35, Math.log(1 + N / (df[k + ":" + v] || 1)) / Math.log(1 + N)); }
    var self = norm(base.deceased_name);

    var pool = all.map(function (l, i) {
      var t = T[i], best = { v: 0, k: "" }, sum = 0, id = String(l.id);
      if (id === String(base.id) || norm(l.deceased_name) === self) return null;
      function gain(v, why) { sum += v; if (v > best.v) best = { v: v, k: why }; }
      /* ۱) نزدیکی به همین درگذشته */
      ["tayefe", "surname", "il", "village", "city"].forEach(function (k) {
        if (t[k] && t[k] === bt[k]) gain(W[k] * rare(k, t[k]), k);
      });
      if (t.tayefe && t.tayefe === bt.mother || t.mother && (t.mother === bt.tayefe || t.mother === bt.mother)) gain(W.mother * rare("tayefe", t.tayefe), "mother");
      if (t.surname && t.surname !== bt.surname && t.surname === bt.tayefe) gain(2 * rare("surname", t.surname), "surname");
      /* ۲) علاقه‌ی خود کاربر (اشباع‌شونده تا یک علاقه همه‌جا را پر نکند) */
      Object.keys(U.P).forEach(function (k) {
        var w = t[k] && U.P[k][t[k]];
        if (w) gain(W[k] * .9 * rare(k, t[k]) * (1 - Math.exp(-w / 6)), "you");
      });
      if (U.surname && (U.surname === t.surname || U.surname === t.tayefe)) gain(4 * rare("surname", t.surname), "myname");
      if (U.cities[t.city]) gain(U.cities[t.city] * .8, "mycity");
      var hay = norm([l.deceased_name, l.city, l.tayefe, l.il].join(" "));
      if (U.queries.some(function (q) { return hay.indexOf(q) !== -1; })) gain(2, "search");
      /* ۳) تازگی */
      var d = daysTo(l);
      if (d != null) gain(d >= 0 ? (d <= 10 ? 2 : 1) : 1.2 * Math.exp(d / 30), d >= 0 ? "soon" : "new");
      /* ۴) دیده‌شده‌ها و تکراری‌ها پایین‌تر */
      var kn = U.known[id]; if (kn) sum *= kn === "seen" ? .7 : .55;
      var sh = shown[id]; if (sh && Date.now() - sh.t < 7 * DAY) sum /= 1 + .12 * Math.min(8, sh.n);
      return { l: l, s: sum, why: best.k, city: t.city, name: norm(l.deceased_name) };
    }).filter(Boolean);

    /* ۵) تنوع: هر بار بهترینِ باقی‌مانده، با کم‌کردن امتیاز دلیل و شهر تکراری */
    var out = [], nWhy = {}, nCity = {}, names = {};
    while (out.length < MAX && pool.length) {
      var bi = -1, bs = -1;
      pool.forEach(function (x, i) {
        var s = x.s * Math.pow(.88, nWhy[x.why] || 0) * Math.pow(.94, nCity[x.city] || 0);
        if (!names[x.name] && s > bs) { bs = s; bi = i; }
      });
      if (bi < 0) break;
      var p = pool.splice(bi, 1)[0];
      nWhy[p.why] = (nWhy[p.why] || 0) + 1; nCity[p.city] = (nCity[p.city] || 0) + 1; names[p.name] = 1;
      out.push(p);
    }
    return out;
  }

  var WHY = { tayefe: "هم‌طایفه", mother: "طایفه مادری", surname: "هم‌نام خانوادگی", village: "هم‌روستایی", city: "همشهری", il: "هم‌ایل",
              you: "پیشنهاد برای شما", myname: "هم‌نام خانوادگی شما", mycity: "شهر شما", search: "بر اساس جستجوی شما", soon: "مراسم پیش رو", "new": "تازه" };

  function when(l) {
    var lb = (l.ceremony_labels || [])[0] || "اطلاعیه درگذشت", d = daysTo(l);
    if (l.is_past) return "درگذشت " + fa(l.death_year || "");
    return lb + (d === 0 ? " · امروز" : d === 1 ? " · فردا" : d > 1 && d <= 10 ? " · " + fa(d) + " روز دیگر" : l.event_date_jalali ? " · " + fa(l.event_date_jalali) : "");
  }
  function mark(b, on) {
    b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    b.innerHTML = on ? SogIcon("bookmark", 18).replace('fill="none"', 'fill="currentColor"') : SogIcon("bookmark", 18);
  }
  function card(x) {
    var l = x.l, c = document.createElement("article"); c.className = "rel-card"; c.dataset.id = l.id;
    var full = !l.is_notice && !l.is_past && (l.ceremony_labels || []).length;
    c.innerHTML = '<a href="' + (full ? "listing.html?id=" : "index.html?notice=") + encodeURIComponent(l.id) + '">' +
      '<span class="rel-photo"><i class="rel-why">' + WHY[x.why] + "</i></span>" +
      '<b class="rel-name">' + (l.martyr ? '<span class="martyr-tag">' + esc(l.martyr) + "</span> " : "") + esc(l.deceased_name) + "</b>" +
      '<span class="rel-meta">' + [l.tayefe, l.city].filter(Boolean).map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + "</span>" +
      '<span class="rel-when">' + esc(when(l)) + "</span></a>";
    if (l.photo) c.querySelector(".rel-photo").style.backgroundImage = 'url("' + String(l.photo).replace(/["\\\n]/g, "") + '")';
    var b = document.createElement("button"); b.type = "button"; b.className = "rel-save"; b.setAttribute("aria-label", "ذخیره " + (l.deceased_name || ""));
    mark(b, SogStore.isSaved(l.id));
    b.addEventListener("click", function () { SogStore.toggleSaved(l.id); mark(b, SogStore.isSaved(l.id)); });
    c.appendChild(b);
    return c;
  }

  /* base: آگهی فعلی (با family از جزئیات) — all: همه‌ی آگهی‌ها */
  function section(base, all) {
    var list = rank(base, all);
    if (list.length < 2) return null;
    var s = document.createElement("section"); s.className = "rel"; s.setAttribute("aria-label", "سوگ‌های مرتبط");
    s.innerHTML = '<div class="rel-head"><h2>سوگ‌های مرتبط</h2><p>بر اساس طایفه، شهر و بازدیدهای شما</p></div>';
    var row = document.createElement("div"); row.className = "rel-row"; row.setAttribute("data-noswipe", "");
    list.forEach(function (x) { row.appendChild(card(x)); });
    s.appendChild(row);
    /* کارتی که واقعاً دیده شد شمرده می‌شود تا دفعه‌ی بعد جایش را به مورد تازه بدهد */
    if (g.IntersectionObserver) {
      var io = new IntersectionObserver(function (es) {
        var k = key("relShown"), m = read(k, {}), hit = false;
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          io.unobserve(e.target); hit = true;
          var o = m[e.target.dataset.id], old = !o || Date.now() - o.t > 7 * DAY;
          m[e.target.dataset.id] = { n: old ? 1 : o.n + 1, t: Date.now() };
        });
        if (!hit) return;
        Object.keys(m).forEach(function (id) { if (Date.now() - m[id].t > 7 * DAY) delete m[id]; });
        write(k, m);
      }, { threshold: .6 });
      [].forEach.call(row.children, function (c) { io.observe(c); });
    }
    return s;
  }
  g.SogRelated = { section: section, rank: rank, visit: visit };
})(window);
