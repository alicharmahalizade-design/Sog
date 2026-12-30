/* ذخیره‌سازی محلی: آگهی‌های دیده‌شده (برای نشانگر مشاهده‌نشده) و بوکمارک‌ها.
   در نسخه‌ی وردپرس می‌تواند با حساب کاربری/سرور جایگزین شود. */
(function (global) {
  "use strict";

  var SEEN_KEY = "sog:seen";        // آرایه‌ی id آگهی‌های دیده‌شده
  var SAVED_KEY = "sog:saved";      // آرایه‌ی id بوکمارک‌ها
  var FOLLOW_KEY = "sog:follow";    // آرایه‌ی id آگهی‌های دنبال‌شده
  var SALAVAT_KEY = "sog:salavat";  // نگاشت id → تعداد صلوات کاربر
  var GUEST_KEY = "sog:guest";      // نگاشت id → آرایه‌ی پیام‌های دفتر یادبود
  var NOTE_KEY = "sog:notes";       // نگاشت id → یادداشت خصوصی کاربر
  var CITY_ORDER_KEY = "sog:cityOrder"; // ترتیب دلخواه کاربر برای شهرها (آرایه‌ی slug)
  var SEARCH_KEY = "sog:searches";   // تاریخچه‌ی جستجوی کاربر
  var MYCOND_KEY = "sog:myCondolence";  // همدردی خودِ کاربر روی هر آگهی
  var HIDDEN_KEY = "sog:hiddenCond";    // همدردی‌های مخفی‌شده توسط صاحب عزا
  var OWNERNOTE_KEY = "sog:ownerNote";  // یادداشت صاحب عزا روی آگهی خودش
  var EVPHOTO_KEY = "sog:eventPhotos";  // نگاشت «شناسه‌ی آگهی|مراسم» → آرایه‌ی تصاویر
  var ACK_KEY = "sog:ackText";      // متن سپاسگزاری ویرایش‌شده توسط خانواده
  var USER_KEY = "sog:user";        // اطلاعات کاربر واردشده (نسخه‌ی قدیمی؛ فقط برای مهاجرت)
  var ACCOUNTS_KEY = "sog:accounts";      // آرایه‌ی حساب‌های کاربری دستگاه
  var ACTIVE_KEY = "sog:activeAccount";   // شناسه‌ی حساب فعال
  var MAX_ACCOUNTS = 3;                   // حداکثر حساب هم‌زمان روی یک دستگاه
  var REMIND_KEY = "sog:reminders"; // نگاشت «شناسه‌ی آگهی|مراسم» → یادآوری ثبت‌شده
  var EXTRA_CITY_KEY = "sog:extraCities";  // شهرهایی که کاربر از فهرست استان‌ها افزوده است
  var CITY_PICKED_KEY = "sog:cityPicked";  // آیا شهر در اولین ورود انتخاب شده است
  var PREFS_KEY = "sog:prefs";      // تنظیمات (اعلان/حریم خصوصی)
  var NOTIFY_KEY = "sog:notifyMe";       // نگاشت شناسه‌ی اطلاعیه → شماره‌های منتظر خبر
  var SMSOUT_KEY = "sog:smsOutbox";      // صف پیامک‌هایی که باید سمت سرور ارسال شوند
  var MYADS_KEY = "sog:myAds";           // آگهی‌های ثبت‌شده روی همین دستگاه (تا سرور وصل شود)

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)) || []; }
    catch (e) { return []; }
  }
  function write(key, arr) {
    try { localStorage.setItem(key, JSON.stringify(arr)); } catch (e) {}
  }
  function readMap(key) {
    try { return JSON.parse(localStorage.getItem(key)) || {}; }
    catch (e) { return {}; }
  }
  function writeMap(key, m) {
    try { localStorage.setItem(key, JSON.stringify(m)); } catch (e) {}
  }

  /* ---------- حساب‌های کاربری ---------- */
  function newId() { return "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  /* شماره‌ی موبایل را برای مقایسه یکدست می‌کند: ارقام فارسی → انگلیسی، حذف غیر رقم */
  function phoneKey(p) {
    var s = String(p == null ? "" : p);
    var out = "";
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c >= 0x06F0 && c <= 0x06F9) out += String(c - 0x06F0);        /* ۰-۹ فارسی */
      else if (c >= 0x0660 && c <= 0x0669) out += String(c - 0x0660);   /* ٠-٩ عربی */
      else if (c >= 48 && c <= 57) out += s.charAt(i);
    }
    return out.replace(/^(\+?98|0098)/, "0").replace(/^9/, "09");
  }
  function writeAccounts(a) { try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(a || [])); } catch (e) {} }
  function activeId() { try { return localStorage.getItem(ACTIVE_KEY) || ""; } catch (e) { return ""; } }
  function setActiveId(id) {
    try { if (id) localStorage.setItem(ACTIVE_KEY, id); else localStorage.removeItem(ACTIVE_KEY); } catch (e) {}
  }
  /* شناسه‌ی حساب فعال (بدون حساب: رشته‌ی خالی) */
  function currentAcct() {
    var all = accounts();
    if (!all.length) return "";
    var id = activeId();
    return all.some(function (a) { return a.id === id; }) ? id : all[0].id;
  }
  function accounts() {
    var a = [];
    try { a = JSON.parse(localStorage.getItem(ACCOUNTS_KEY)) || []; } catch (e) { a = []; }
    if (a.length) return a;
    /* مهاجرت از نسخه‌ی تک‌حسابی */
    var legacy = null;
    try { legacy = JSON.parse(localStorage.getItem(USER_KEY)); } catch (e) {}
    if (legacy && (legacy.phone || legacy.name)) {
      legacy.id = legacy.id || newId();
      writeAccounts([legacy]); setActiveId(legacy.id);
      try {
        var av = localStorage.getItem("sog:avatar");
        if (av) localStorage.setItem("sog:avatar:" + legacy.id, av);
      } catch (e) {}
      try { localStorage.removeItem(USER_KEY); } catch (e) {}
      return [legacy];
    }
    return [];
  }

  /* ---------- صاحب هر آگهی ----------
     شناسه‌ی آگهی → فهرست حساب‌هایی که آن را مدیریت می‌کنند [{id, phone}].
     شماره هم نگه داشته می‌شود تا بعد از خروج و ورود دوباره با همان شماره، آگهی‌ها برگردند. */
  var OWNERS_KEY = "sog:adOwners";
  function listingIds() {
    try { return JSON.parse(localStorage.getItem("sog:myListings")) || []; } catch (e) { return []; }
  }
  function ownerRec(a) { return { id: a.id, phone: phoneKey(a.phone) }; }
  function sameOwner(o, a) { return o.id === a.id || (!!o.phone && o.phone === phoneKey(a.phone)); }
  function addOwner(id, acct, only) {
    if (!acct) return;
    var m = readMap(OWNERS_KEY), l = only ? [] : (m[id] || []).filter(function (o) { return !sameOwner(o, acct); });
    l.push(ownerRec(acct)); m[id] = l; writeMap(OWNERS_KEY, m);
  }
  function activeAcct() {
    var id = currentAcct();
    return accounts().filter(function (a) { return a.id === id; })[0] || null;
  }
  /* آگهی‌های قدیمیِ بدون صاحب: از روی فرم خودشان (حساب، موبایل، نام) وگرنه اولین حساب دستگاه */
  function assignOwners() {
    var all = accounts();
    if (!all.length) return;
    var m = readMap(OWNERS_KEY), forms = null, changed = false;
    listingIds().concat(Object.keys(readMap("sog:ownerTokens"))).forEach(function (id) {
      if (m[id]) return;
      forms = forms || readMap("sog:myAdForms");
      var f = forms[id] || {}, pk = phoneKey(f.phone), nm = String(f.applicant_name || "").trim();
      var hit = all.filter(function (a) { return f.account_id && a.id === f.account_id; })[0] ||
        all.filter(function (a) { return pk && phoneKey(a.phone) === pk; })[0] ||
        all.filter(function (a) { return nm && String(a.name || "").trim() === nm; })[0] || all[0];
      m[id] = [ownerRec(hit)]; changed = true;
    });
    if (changed) writeMap(OWNERS_KEY, m);
  }
  /* با تغییر شماره یا شناسه‌ی یک حساب، مالکیت آگهی‌هایش همراهش می‌ماند */
  function moveOwner(oldA, newA) {
    var m = readMap(OWNERS_KEY), changed = false;
    Object.keys(m).forEach(function (id) {
      m[id] = m[id].map(function (o) {
        if (!sameOwner(o, oldA)) return o;
        changed = true; return ownerRec(newA);
      });
    });
    if (changed) writeMap(OWNERS_KEY, m);
  }
  function isMineAd(id) {
    var a = activeAcct(), l = readMap(OWNERS_KEY)[id];
    if (!l) return !a;                 /* بدون هیچ حسابی، آگهیِ بی‌صاحب مال همین دستگاه است */
    return !!a && l.some(function (o) { return sameOwner(o, a); });
  }

  /* یک‌بار: همه‌ی آگهی‌هایی که روی این دستگاه «در انتظار تأیید» مانده بودند منتشر می‌شوند */
  (function publishPendingOnce() {
    try {
      if (localStorage.getItem("sog:pendingReleased")) return;
      var ads = JSON.parse(localStorage.getItem(MYADS_KEY)) || [];
      var changed = false;
      ads.forEach(function (a) { if (a && a.pending) { a.pending = false; changed = true; } });
      if (changed) localStorage.setItem(MYADS_KEY, JSON.stringify(ads));
      localStorage.setItem("sog:pendingReleased", "1");
    } catch (e) {}
  })();

  var Store = {
    /* ----- همدردی خودِ کاربر (قابل ویرایش) ----- */
    /* هر حساب همدردی خودش را دارد: کلید «شناسه‌ی حساب|شناسه‌ی آگهی» (بدون حساب: فقط شناسه‌ی آگهی) */
    getMyCondolence: function (id) {
      var m = readMap(MYCOND_KEY), a = currentAcct();
      if (a && m[id]) {
        /* همدردی قدیمیِ بدون حساب: یک‌بار به حسابی که هم‌نام آن است (وگرنه حساب فعال) سپرده می‌شود */
        var e = m[id], owner = accounts().filter(function (x) { return x.name && x.name === e.name; })[0];
        var to = owner ? owner.id : a;
        if (!m[to + "|" + id]) m[to + "|" + id] = e;
        delete m[id]; writeMap(MYCOND_KEY, m);
      }
      return m[a ? a + "|" + id : id] || null;
    },
    setMyCondolence: function (id, entry) {
      var m = readMap(MYCOND_KEY), a = currentAcct(), k = a ? a + "|" + id : String(id);
      if (entry) m[k] = entry; else delete m[k];
      writeMap(MYCOND_KEY, m);
    },

    /* ----- مخفی‌کردن همدردی‌ها توسط صاحب عزا ----- */
    getHidden: function (id) { return readMap(HIDDEN_KEY)[id] || { all: false, items: [] }; },
    setHidden: function (id, v) { var m = readMap(HIDDEN_KEY); m[id] = v; writeMap(HIDDEN_KEY, m); },
    toggleHiddenItem: function (id, key) {
      var h = this.getHidden(id);
      var i = h.items.indexOf(key);
      if (i === -1) h.items.push(key); else h.items.splice(i, 1);
      this.setHidden(id, h);
      return i === -1;
    },
    toggleHideAll: function (id) {
      var h = this.getHidden(id);
      h.all = !h.all;
      this.setHidden(id, h);
      return h.all;
    },

    /* ----- تصاویر مراسم که صاحب عزا بعد از برگزاری اضافه می‌کند ----- */
    getEventPhotos: function (id, key) { return readMap(EVPHOTO_KEY)[id + "|" + key] || []; },
    addEventPhoto: function (id, key, src) {
      var m = readMap(EVPHOTO_KEY), k = id + "|" + key;
      m[k] = (m[k] || []).concat([src]);
      writeMap(EVPHOTO_KEY, m);
      return m[k];
    },
    removeEventPhoto: function (id, key, index) {
      var m = readMap(EVPHOTO_KEY), k = id + "|" + key;
      if (m[k]) { m[k].splice(index, 1); if (!m[k].length) delete m[k]; }
      writeMap(EVPHOTO_KEY, m);
      return m[k] || [];
    },

    /* ----- متن سپاسگزاری (قابل ویرایش توسط خانواده) ----- */
    getAckText: function (id) { return readMap(ACK_KEY)[id] || ""; },
    setAckText: function (id, text) {
      var m = readMap(ACK_KEY);
      if (text && text.trim()) m[id] = text; else delete m[id];
      writeMap(ACK_KEY, m);
    },

    /* ----- یادداشت صاحب عزا ----- */
    getOwnerNote: function (id) { return readMap(OWNERNOTE_KEY)[id] || ""; },
    setOwnerNote: function (id, text) {
      var m = readMap(OWNERNOTE_KEY);
      if (text && text.trim()) m[id] = text; else delete m[id];
      writeMap(OWNERNOTE_KEY, m);
    },

    /* ----- تاریخچه‌ی جستجو ----- */
    getSearches: function () { return read(SEARCH_KEY); },
    addSearch: function (q) {
      q = String(q || "").trim();
      if (q.length < 2) return;
      var list = read(SEARCH_KEY).filter(function (x) { return x !== q; });
      list.unshift(q);
      write(SEARCH_KEY, list.slice(0, 8));   /* حداکثر ۸ جستجوی اخیر */
    },
    removeSearch: function (q) {
      write(SEARCH_KEY, read(SEARCH_KEY).filter(function (x) { return x !== q; }));
    },
    clearSearches: function () { write(SEARCH_KEY, []); },

    /* ----- یادداشت خصوصی روی آگهی ----- */
    getNote: function (id) { return readMap(NOTE_KEY)[id] || ""; },
    setNote: function (id, text) {
      var m = readMap(NOTE_KEY);
      if (text && text.trim()) m[id] = text; else delete m[id];
      writeMap(NOTE_KEY, m);
    },

    /* ----- ترتیب دلخواه شهرها ----- */
    getCityOrder: function () { return read(CITY_ORDER_KEY); },
    setCityOrder: function (slugs) { write(CITY_ORDER_KEY, slugs || []); },

    /* ----- دیده‌شده‌ها ----- */
    getSeen: function () { return read(SEEN_KEY); },
    isSeen: function (id) { return this.getSeen().indexOf(id) !== -1; },
    markSeen: function (id) {
      var s = this.getSeen();
      if (s.indexOf(id) === -1) { s.push(id); write(SEEN_KEY, s); }
    },
    markSeenBulk: function (ids) {
      var s = this.getSeen(), changed = false;
      ids.forEach(function (id) { if (s.indexOf(id) === -1) { s.push(id); changed = true; } });
      if (changed) write(SEEN_KEY, s);
    },

    /* ----- بوکمارک‌ها ----- */
    getSaved: function () { return read(SAVED_KEY); },
    isSaved: function (id) { return this.getSaved().indexOf(id) !== -1; },
    toggleSaved: function (id) {
      var s = this.getSaved(), i = s.indexOf(id);
      if (i === -1) s.push(id); else s.splice(i, 1);
      write(SAVED_KEY, s);
      return i === -1; // true اگر اکنون ذخیره شده
    },

    /* ----- دنبال‌کردن ----- */
    getFollows: function () { return read(FOLLOW_KEY); },
    isFollowing: function (id) { return this.getFollows().indexOf(id) !== -1; },
    toggleFollow: function (id) {
      var s = this.getFollows(), i = s.indexOf(id);
      if (i === -1) s.push(id); else s.splice(i, 1);
      write(FOLLOW_KEY, s);
      return i === -1;
    },

    /* ----- صلوات (شمع مجازی) ----- */
    /* هر کاربر روی هر آگهی فقط یک شمع می‌تواند روشن کند */
    getSalavat: function (id) { return readMap(SALAVAT_KEY)[id] || 0; },
    hasCandle: function (id) { return (readMap(SALAVAT_KEY)[id] || 0) > 0; },
    lightCandle: function (id) {
      var m = readMap(SALAVAT_KEY);
      if (m[id]) return false;          /* قبلاً روشن کرده است */
      m[id] = 1; writeMap(SALAVAT_KEY, m);
      return true;
    },

    /* ----- آگهی‌های ثبت‌شده روی همین دستگاه -----
       بدون بک‌اند، آگهی تازه جایی برای انتشار ندارد؛ تا آن زمان روی همین
       دستگاه نگه داشته و در فهرست‌ها نشان داده می‌شود. */
    /* رمز مالکیت هر آگهی ثبت‌شده روی این دستگاه (برای صندوق پیام و گزارش‌های آگهی‌های من) */
    newOwnerToken: function (id) {
      var m = readMap("sog:ownerTokens");
      var t = "";
      try { t = crypto.randomUUID(); } catch (e) {
        t = "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
          var r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16);
        });
      }
      m[id] = t; writeMap("sog:ownerTokens", m);
      addOwner(id, activeAcct());
      return t;
    },
    ownerToken: function (id) { return isMineAd(id) ? readMap("sog:ownerTokens")[id] || "" : ""; },
    /* هر حساب فقط آگهی‌های خودش را می‌بیند و مدیریت می‌کند */
    isMyListing: isMineAd,
    myListingIds: function () { return listingIds().filter(isMineAd); },
    /* آیا این آگهی با یکی از حساب‌های همین دستگاه ثبت شده است؟ */
    registeredHere: function (id) { return !!readMap("sog:ownerTokens")[id] && !readMap("sog:managerOf")[id]; },
    /* آگهی به حساب فعال سپرده می‌شود (وقتی هنگام ویرایش، حساب ثبت‌کننده عوض شده) */
    claimListing: function (id) { addOwner(id, activeAcct(), true); },
    /* مدیر همکار (با لینک دعوت): مثل ثبت‌کننده مدیریت می‌کند ولی مدیر اضافه/حذف نمی‌کند */
    isManagerOnly: function (id) { return !!readMap("sog:managerOf")[id]; },
    becomeManager: function (id, token) {
      id = String(id);
      var t = readMap("sog:ownerTokens"); t[id] = token; writeMap("sog:ownerTokens", t);
      var m = readMap("sog:managerOf"); m[id] = true; writeMap("sog:managerOf", m);
      addOwner(id, activeAcct());
      try {
        var ids = JSON.parse(localStorage.getItem("sog:myListings")) || [];
        if (ids.map(String).indexOf(id) === -1) ids.push(id);
        localStorage.setItem("sog:myListings", JSON.stringify(ids));
      } catch (e) {}
    },
    /* بدون Supabase: فهرست مدیرانی که ثبت‌کننده روی همین دستگاه دعوت کرده */
    getLocalManagers: function (id) { return readMap("sog:managers")[id] || []; },
    setLocalManagers: function (id, list) { var m = readMap("sog:managers"); m[id] = list; writeMap("sog:managers", m); },
    /* [{id, token}] آگهی‌هایی که حساب فعال ثبت کرده */
    ownedItems: function () {
      var m = readMap("sog:ownerTokens");
      return Object.keys(m).filter(isMineAd).map(function (k) { return { id: k, token: m[k] }; });
    },
    getMyAds: function () { try { return JSON.parse(localStorage.getItem(MYADS_KEY)) || []; } catch (e) { return []; } },
    addMyAd: function (ad) {
      var all = Store.getMyAds();
      all.unshift(ad);
      try { localStorage.setItem(MYADS_KEY, JSON.stringify(all)); } catch (e) {}
      return all;
    },
    getMyAd: function (id) {
      var hit = Store.getMyAds().filter(function (a) { return String(a.id) === String(id); });
      return hit.length ? hit[0] : null;
    },
    /* فرم کامل هر آگهی برای ویرایش بعدی */
    getMyAdForm: function (id) { return readMap("sog:myAdForms")[id] || null; },
    saveMyAdForm: function (id, form) {
      var m = readMap("sog:myAdForms"); m[id] = form;
      try { localStorage.setItem("sog:myAdForms", JSON.stringify(m)); return true; }
      catch (e) { return false; }   /* حافظه پر: آگهی می‌ماند ولی بدون امکان ویرایش */
    },
    /* حذف کامل آگهیِ این دستگاه از «آگهی‌های من» */
    forgetMyAd: function (id) {
      Store.removeMyAd(id);
      var m = readMap("sog:myAdForms"); delete m[id]; writeMap("sog:myAdForms", m);
      var t = readMap("sog:ownerTokens"); delete t[id]; writeMap("sog:ownerTokens", t);
      var mo = readMap("sog:managerOf"); delete mo[id]; writeMap("sog:managerOf", mo);
      var ow = readMap(OWNERS_KEY); delete ow[id]; writeMap(OWNERS_KEY, ow);
      try {
        var ids = (JSON.parse(localStorage.getItem("sog:myListings")) || []).filter(function (x) { return String(x) !== String(id); });
        localStorage.setItem("sog:myListings", JSON.stringify(ids));
      } catch (e) {}
    },
    removeMyAd: function (id) {
      var all = Store.getMyAds().filter(function (a) { return String(a.id) !== String(id); });
      try { localStorage.setItem(MYADS_KEY, JSON.stringify(all)); } catch (e) {}
      return all;
    },

    /* ----- «اطلاع دهید» روی اطلاعیه‌ی سوگ سریع -----
       شماره‌ها تا زمان تکمیل آگهی نگه داشته می‌شوند. ارسال واقعی پیامک
       کار سرور است؛ اینجا فقط در صف خروجی گذاشته می‌شود. */
    getNotifyList: function (id) { return readMap(NOTIFY_KEY)[id] || []; },
    getNotifyCount: function (id) { return (readMap(NOTIFY_KEY)[id] || []).length; },
    hasNotified: function (id, phone) {
      var k = phoneKey(phone);
      return (readMap(NOTIFY_KEY)[id] || []).some(function (x) { return phoneKey(x) === k; });
    },
    addNotify: function (id, phone) {
      var m = readMap(NOTIFY_KEY), k = phoneKey(phone);
      if (!k) return null;
      if (!m[id]) m[id] = [];
      if (m[id].some(function (x) { return phoneKey(x) === k; })) return m[id];
      m[id].push(k);
      writeMap(NOTIFY_KEY, m);
      return m[id];
    },
    removeNotify: function (id, phone) {
      var m = readMap(NOTIFY_KEY), k = phoneKey(phone);
      if (!m[id]) return [];
      m[id] = m[id].filter(function (x) { return phoneKey(x) !== k; });
      if (!m[id].length) delete m[id];
      writeMap(NOTIFY_KEY, m);
      return m[id] || [];
    },
    /* آگهی تکمیل شد: شماره‌ها به صف پیامک می‌روند و فهرست خالی می‌شود */
    completeNotice: function (id, name) {
      var m = readMap(NOTIFY_KEY), list = m[id] || [];
      if (!list.length) return 0;
      var out = readMap(SMSOUT_KEY);
      if (!out.queue) out.queue = [];
      out.queue.push({
        id: id, name: name || "",
        text: "آگهی سوگ " + (name || "") + " تکمیل شد؛ زمان و مکان مراسم‌ها اکنون در سایت سوگ در دسترس است.",
        to: list.slice(), at: Date.now(), sent: false
      });
      writeMap(SMSOUT_KEY, out);
      delete m[id]; writeMap(NOTIFY_KEY, m);
      return list.length;
    },
    getSmsOutbox: function () { return readMap(SMSOUT_KEY).queue || []; },

    /* ----- دفتر یادبود ----- */
    getGuestbook: function (id) { return readMap(GUEST_KEY)[id] || []; },
    addGuestbook: function (id, entry) {
      var m = readMap(GUEST_KEY); if (!m[id]) m[id] = [];
      m[id].unshift(entry); writeMap(GUEST_KEY, m); return m[id];
    },

    /* ----- کاربر و حساب‌ها -----
       تا سه حساب با شماره‌های مختلف روی یک دستگاه نگه داشته می‌شود؛
       getUser/setUser همیشه روی «حساب فعال» کار می‌کنند. */
    MAX_ACCOUNTS: MAX_ACCOUNTS,
    getAccounts: accounts,
    getActiveId: activeId,
    canAddAccount: function () { return accounts().length < MAX_ACCOUNTS; },
    phoneKey: phoneKey,
    findByPhone: function (phone) {
      var k = phoneKey(phone);
      if (!k) return null;
      var hit = accounts().filter(function (a) { return phoneKey(a.phone) === k; });
      return hit.length ? hit[0] : null;
    },
    switchAccount: function (id) {
      var hit = accounts().filter(function (a) { return a.id === id; });
      if (!hit.length) return false;
      setActiveId(id);
      return true;
    },
    getUser: function () {
      var all = accounts();
      if (!all.length) return null;
      var id = activeId(), hit = all.filter(function (a) { return a.id === id; });
      if (hit.length) return hit[0];
      setActiveId(all[0].id);
      return all[0];
    },
    setUser: function (u) {
      if (!u) return null;
      /* بدون id یعنی حساب تازه؛ نباید روی حساب فعال بنشیند */
      var all = accounts(), id = u.id || "", i = -1;
      if (id) all.forEach(function (a, n) { if (a.id === id) i = n; });
      if (i === -1) {
        /* حساب تازه: اگر شماره تکراری باشد همان حساب به‌روزرسانی می‌شود */
        var k = phoneKey(u.phone);
        all.forEach(function (a, n) { if (k && phoneKey(a.phone) === k) i = n; });
      }
      if (i === -1 && all.length >= MAX_ACCOUNTS) return null;
      var rec = {
        id: i === -1 ? (u.id || newId()) : all[i].id,
        name: u.name || "", phone: u.phone || "",
        melli: u.melli || "", verified: !!u.verified
      };
      if (i === -1) all.push(rec); else { moveOwner(all[i], rec); all[i] = rec; }
      writeAccounts(all); setActiveId(rec.id);
      assignOwners();
      return rec;
    },
    removeAccount: function (id) {
      var gone = accounts().filter(function (a) { return a.id === id; })[0];
      var all = accounts().filter(function (a) { return a.id !== id; });
      /* حسابِ بدون شماره راه برگشتی ندارد؛ آگهی‌هایش بی‌صاحب نمی‌ماند */
      if (gone && !phoneKey(gone.phone)) {
        var om = readMap(OWNERS_KEY);
        Object.keys(om).forEach(function (k) {
          om[k] = om[k].filter(function (o) { return o.id !== id; });
          if (!om[k].length) delete om[k];
        });
        writeMap(OWNERS_KEY, om);
      }
      writeAccounts(all);
      assignOwners();
      try { localStorage.removeItem("sog:avatar:" + id); } catch (e) {}
      if (activeId() === id) setActiveId(all.length ? all[0].id : "");
      return all;
    },
    /* خروج از حسابِ فعال (مثل تلگرام، بقیه‌ی حساب‌ها می‌مانند) */
    clearUser: function () { return Store.removeAccount(activeId()); },

    /* ----- شهر کاربر ----- */
    getExtraCities: function () { return read(EXTRA_CITY_KEY); },
    getMyCities: function () { return read("sog:myCities"); },
    getSelCities: function () { return read("sog:selCities"); },
    setSelCities: function (list) { write("sog:selCities", list || []); },
    setMyCities: function (list) { write("sog:myCities", list || []); },
    addExtraCity: function (c) {
      var all = read(EXTRA_CITY_KEY);
      if (!all.some(function (x) { return x.slug === c.slug; })) { all.push(c); write(EXTRA_CITY_KEY, all); }
    },
    isCityPicked: function () { try { return localStorage.getItem(CITY_PICKED_KEY) === "1"; } catch (e) { return true; } },
    setCityPicked: function () { try { localStorage.setItem(CITY_PICKED_KEY, "1"); } catch (e) {} },

    /* ----- یادآوری مراسم‌ها ----- */
    getReminders: function () { return readMap(REMIND_KEY); },
    addReminder: function (r) {
      var all = readMap(REMIND_KEY);
      all[r.key] = { key: r.key, id: r.id, name: r.name || "", photo: r.photo || "",
                     title: r.title || "", date: r.date || "", time: r.time || "", place: r.place || "",
                     before: r.before || 0, before2: r.before2 || 0, on: true, at: Date.now() };
      writeMap(REMIND_KEY, all);
    },
    setReminderOn: function (key, on) {
      var all = readMap(REMIND_KEY);
      if (all[key]) { all[key].on = !!on; writeMap(REMIND_KEY, all); }
    },
    removeReminder: function (key) {
      var all = readMap(REMIND_KEY);
      delete all[key]; writeMap(REMIND_KEY, all);
    },

    /* ----- تنظیمات ----- */
    getPrefs: function () { var p = readMap(PREFS_KEY); return { notify: p.notify !== false, privacy: !!p.privacy }; },
    setPref: function (k, v) { var p = readMap(PREFS_KEY); p[k] = v; writeMap(PREFS_KEY, p); }
  };

  assignOwners();
  global.SogStore = Store;
})(window);
