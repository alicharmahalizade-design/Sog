/* کسب‌وکارهای ثبت‌شده توسط کاربر.
   بدون بک‌اند: در مرورگر نگه داشته می‌شوند و کنار data/businesses.json
   در فهرست و صفحه‌ی تکی نمایش داده می‌شوند. در نسخه‌ی وردپرس به CPT «کسب‌وکار» ارسال می‌شوند. */
(function (g) {
  var KEY = "sog:myBusinesses";
  /* اشتراک: فقط مسجد رایگان است؛ بقیه ۳، ۶ یا ۱۲ ماهه بر اساس تعداد شهر.
     first: مبلغ ۱، ۲، ۳… شهر به هزار تومان؛ more: هر شهر بعد از آن */
  var FREE_CATS = ["masjed"], TRIAL_DAYS = 30;
  var TERMS = [
    { months: 3, label: "۳ ماهه", first: [800, 1400, 2000, 2500], more: 500 },
    { months: 6, label: "۶ ماهه", first: [1400, 2400], more: 1000 },
    { months: 12, label: "۱ ساله", first: [2400], more: 2000 }
  ];
  function term(months) { return TERMS.filter(function (t) { return t.months === +months; })[0] || TERMS[0]; }
  /* مبلغ اشتراک به تومان */
  function price(months, cities) {
    var t = term(months), n = Math.max(1, cities | 0), k = t.first.length;
    return (n <= k ? t.first[n - 1] : t.first[k - 1] + (n - k) * t.more) * 1000;
  }
  function toman(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "٬").replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }) + " تومان";
  }
  function isFree(b) { return !!b && FREE_CATS.indexOf(b.category_slug) !== -1; }
  /* پایان اشتراک تازه: از پایان اعتبار فعلی (یا امروز) */
  function extend(until, months) {
    var d = new Date(Math.max(Date.now(), Number(until) || 0));
    d.setMonth(d.getMonth() + +months); return d.getTime();
  }
  /* شهرهای کسب‌وکار؛ کسب‌وکارهای قدیمی فقط city دارند */
  function cities(b) { return b.cities && b.cities.length ? b.cities : b.city ? [{ name: b.city, slug: b.city_slug || "" }] : []; }
  function cityText(b) {
    var n = cities(b).map(function (c) { return c.name; });
    return n.length < 4 ? n.join("، ") : n.slice(0, 2).join("، ") + " و " + String(n.length - 2).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }) + " شهر دیگر";
  }
  var DAY_MS = 86400000;
  /* کسب‌وکارهایی که پیش از اشتراک ثبت شده‌اند: همان یک ماه وعده‌داده‌شده از روز ثبت */
  function withPlan(b) {
    if (b && b.mine && b.paid_until == null && !isFree(b)) b.paid_until = (b.created_at || Date.now()) + TRIAL_DAYS * DAY_MS;
    return b;
  }
  function all() { try { return JSON.parse(localStorage.getItem(KEY) || "[]").map(withPlan); } catch (e) { return []; } }
  /* وضعیت اشتراک. paid_until: نبود = نمونه‌ی سایت (همیشه فعال)، صفر = هنوز پرداخت نشده */
  function plan(b, until) {
    if (isFree(b)) return { active: true, free: true };
    until = until || (b && b.paid_until);
    if (until == null) return { active: true, none: true };
    if (!until) return { active: false, unpaid: true, daysLeft: 0 };
    var left = Math.ceil((until - Date.now()) / DAY_MS);
    var trial = !b.renewed_at && until <= (b.created_at || 0) + (TRIAL_DAYS + 1) * DAY_MS;
    return { active: left > 0, until: until, daysLeft: Math.max(0, left), trial: trial };
  }
  function faDate(ms) {
    var d = new Date(ms), j = g.SogUtil ? g.SogUtil.gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate()) : null;
    if (!j) return d.toLocaleDateString("fa-IR");
    var M = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
    var now = new Date(), y = g.SogUtil.gregorianToJalali(now.getFullYear(), now.getMonth() + 1, now.getDate()).y;
    return (j.d + " " + M[j.m - 1] + (j.y !== y ? " " + j.y : "")).replace(/\d/g, function (x) { return "۰۱۲۳۴۵۶۷۸۹"[x]; });   /* سال فقط وقتی امسال نیست */
  }
  function save(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); return true; }
    catch (e) { return false; }   /* معمولاً پر شدن حافظه به‌خاطر تصاویر */
  }
  /* فایل‌های تصویر و صدا در IndexedDB (localStorage برای صدا خیلی کوچک است).
     در رکورد کسب‌وکار به‌صورت «idb:کلید» ذخیره می‌شوند. */
  var dbp = null;
  function db() {
    if (!dbp) dbp = new Promise(function (res, rej) {
      var r = indexedDB.open("sog-media", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("files"); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction("files", mode), st = t.objectStore("files"), out = fn(st);
        t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }
  var urls = {};
  function putMedia(blob) {
    var key = "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    return tx("readwrite", function (st) { st.put(blob, key); }).then(function () { return "idb:" + key; });
  }
  function mediaURL(ref) {
    if (typeof ref !== "string" || ref.indexOf("idb:") !== 0) return Promise.resolve(ref);
    var key = ref.slice(4);
    if (urls[key]) return Promise.resolve(urls[key]);
    return tx("readonly", function (st) { return st.get(key); }).then(function (blob) {
      return blob ? (urls[key] = URL.createObjectURL(blob)) : "";
    }).catch(function () { return ""; });
  }
  function delMedia(ref) {
    if (typeof ref !== "string" || ref.indexOf("idb:") !== 0) return Promise.resolve();
    return tx("readwrite", function (st) { st.delete(ref.slice(4)); }).catch(function () {});
  }
  /* نسخه‌ای از کسب‌وکار که «idb:» هایش به آدرس قابل نمایش تبدیل شده‌اند */
  function resolve(b) {
    if (!b || !b.mine) return Promise.resolve(b);
    var c = JSON.parse(JSON.stringify(b));
    return Promise.all([
      mediaURL(c.logo).then(function (u) { c.logo = u; }),
      mediaURL(c.cover).then(function (u) { c.cover = u; }),
      Promise.all((c.gallery || []).map(mediaURL)).then(function (u) { c.gallery = u.filter(Boolean); }),
      Promise.all((c.audio || []).map(function (a) {
        return mediaURL(a.src).then(function (u) { return { title: a.title, src: u }; });
      })).then(function (u) { c.audio = u.filter(function (a) { return a.src; }); })
    ]).then(function () { return c; });
  }

  /* عکس عمودی ۹:۱۶ با عرض حداکثر ۷۲۰ */
  function storyImage(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var W = Math.min(720, img.naturalWidth), H = Math.round(W * 16 / 9);
        var c = document.createElement("canvas"); c.width = W; c.height = H;
        var x = c.getContext("2d");
        x.fillStyle = "#111"; x.fillRect(0, 0, W, H);
        var s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
        var w = img.naturalWidth * s, h = img.naturalHeight * s;
        x.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
        URL.revokeObjectURL(url);
        res(c.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(); };
      img.src = url;
    });
  }
  /* وضعیت کسب‌وکارِ خود کاربر؛ برای کسب‌وکار دیگران null */
  function state(b) {
    if (!b || !b.mine) return null;
    var p = plan(b);
    if (!p.free && !p.unpaid && !p.active) return { key: "off", text: "اشتراک تمام شده" };
    if (p.unpaid || !(b.plan || b.verified)) return { key: "wait", text: "در انتظار تأیید" };
    return { key: "on", text: "تأیید شده" };
  }
  function tag(b) {
    var s = state(b);
    return s ? '<span class="biz-state is-' + s.key + '">' + s.text + "</span>" : "";
  }
  /* پیام آماده‌ی پرداخت برای پشتیبانی؛ کاربر خودش می‌فرستد. o: {months, n, price} */
  function payDraft(b, o) {
    var t = "سلام، برای پرداخت اشتراک کسب‌وکار «" + b.name + "» پیام می‌دهم: " + term(o.months).label + "، " + String(o.n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }) + " شهر، مبلغ " + toman(o.price) + ".";
    try { sessionStorage.setItem("sog:supportDraft", t); } catch (e) {}
  }

  /* پاپ‌آپ ثبت/ویرایش: فایل‌هایش فقط همان وقتی که لازم شود بارگذاری می‌شوند */
  var VER = ((document.currentScript || {}).src || "").split("?")[1] || "", formReady = null;
  function openForm(opts) {
    function tag(src) {
      return new Promise(function (res, rej) {
        var css = /\.css$/.test(src), n = document.createElement(css ? "link" : "script");
        if (css) { n.rel = "stylesheet"; n.href = src + "?" + VER; } else { n.src = src + "?" + VER; n.async = false; }
        n.onload = res; n.onerror = rej; document.head.appendChild(n);
      });
    }
    formReady = formReady || Promise.all(["assets/css/register.css", "assets/css/biz-register.css"].concat(
      g.SogPlayer ? [] : "assets/js/sog-player.js", g.SogPlacePicker ? [] : "assets/js/place-picker.js",
      g.SogCity ? [] : "assets/js/city-picker.js", g.SogBizReg ? [] : "assets/js/biz-register.js").map(tag));
    formReady.then(function () { g.SogBizReg.open(opts); }).catch(function () {
      formReady = null; location.href = "biz-register.html" + (opts && opts.edit ? "?edit=" + encodeURIComponent(opts.edit) : "");
    });
  }
  g.SogBizStore = {
    openForm: openForm, state: state, tag: tag, payDraft: payDraft,
    TERMS: TERMS, term: term, price: price, toman: toman, isFree: isFree, extend: extend, cities: cities, cityText: cityText,
    plan: plan, faDate: faDate, DAY_MS: DAY_MS,
    storyImage: storyImage,
    putMedia: putMedia, mediaURL: mediaURL, delMedia: delMedia, resolve: resolve,
    resolveAll: function (list) { return Promise.all((list || []).map(resolve)); },
    all: all,
    get: function (id) { return all().filter(function (b) { return String(b.id) === String(id); })[0] || null; },
    upsert: function (biz) {
      var list = all(), i = -1;
      list.forEach(function (b, k) { if (String(b.id) === String(biz.id)) i = k; });
      if (i === -1) list.unshift(biz); else list[i] = biz;
      return save(list);
    },
    remove: function (id) {
      var b = this.get(id);
      if (b) [b.logo, b.cover].concat(b.gallery || [], (b.audio || []).map(function (a) { return a.src; })).forEach(delMedia);
      return save(all().filter(function (b) { return String(b.id) !== String(id); })); },
    /* داده‌ی سایت + کسب‌وکارهای کاربر */
    merge: function (list) { return all().concat(list || []); }
  };
})(window);
