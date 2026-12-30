/* پنل کاربری سوگ — داشبورد کامل روی داده‌ی محلی.
   در نسخه‌ی وردپرس با حساب کاربری/REST جایگزین می‌شود. */
(function () {
  "use strict";
  var root = document.getElementById("account");
  var LISTINGS = [];

  function faNum(n) { return String(n).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); }
  function el(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }



  /* ---------- صندوق پیام و گزارش‌های آگهی‌های من ---------- */
  var INBOX = [], MYREPORTS = [];
  var DB = window.SogDB && SogDB.enabled ? SogDB : null;
  function owned() { return SogStore.ownedItems ? SogStore.ownedItems() : []; }
  function ownedIds() {
    var ids = owned().map(function (x) { return String(x.id); });
    myListings().forEach(function (id) { if (ids.indexOf(String(id)) === -1) ids.push(String(id)); });
    return ids;
  }
  var inboxAcct = null;     /* پیام‌ها و گزارش‌های کدام حساب بارگذاری شده */
  function loadInbox() {
    inboxAcct = SogStore.getActiveId();
    if (DB) {
      var items = owned();
      return Promise.all([
        DB.rpc("my_inbox", { p_items: items }).catch(function () { return []; }),
        items.length ? DB.rpc("my_listing_reports", { p_items: items }).catch(function () { return []; }) : []
      ]).then(function (r) {
        INBOX = (r[0] || []).map(function (m) { return { id: "db" + m.id, title: m.title, body: m.body, kind: m.kind, at: m.created_at, listing: m.target_listing }; });
        MYREPORTS = (r[1] || []).map(function (x) { return { id: x.target_id, name: x.target_name, kind: x.kind, type: x.type, note: x.note, at: x.created_at, status: x.status }; });
      });
    }
    /* بدون Supabase: پیام‌های پنل و گزارش‌های همین مرورگر */
    var st = window.SogAdmin ? SogAdmin.read() : { messages: [] };
    var mine = ownedIds();
    INBOX = (st.messages || []).filter(function (m) { return !m.target || mine.indexOf(String(m.target)) !== -1; })
      .map(function (m) { return { id: m.id, title: m.title, body: m.body, kind: m.kind, at: m.at, listing: m.target }; });
    var reps = [];
    try { reps = JSON.parse(localStorage.getItem("sog:reports")) || []; } catch (e) {}
    MYREPORTS = reps.filter(function (x) { return x.kind !== "business" && mine.indexOf(String(x.id)) !== -1; })
      .reverse().map(function (x) { return { id: x.id, name: x.listing, kind: x.condolence ? "condolence" : "listing", type: x.type, note: x.note, at: x.at }; });
    /* نسخه‌ی پیش‌نمایش (بدون Supabase): اگر خالی بود، نمونه نشان داده می‌شود تا ظاهر بخش دیده شود */
    var day = 86400000, now = Date.now();
    if (!INBOX.length) INBOX = [
      { id: "demo-1", kind: "admin", at: now - 2 * 3600000, listing: "101", title: "آگهی «استاد محمود فرشچیان» منتشر شد",
        body: "آگهی شما بررسی و برای همه منتشر شد. از «آگهی‌های من» می‌توانید آن را ببینید." },
      { id: "demo-2", kind: "news", at: now - day, title: "امکان ثبت همدردی با عکس پروفایل",
        body: "از این پس عکس پروفایل شما کنار همدردی‌هایتان نمایش داده می‌شود. عکس را از همین صفحه تغییر دهید." },
      { id: "demo-3", kind: "admin", at: now - 3 * day, listing: "103", title: "یک گزارش خطا برای آگهی شما ثبت شد",
        body: "کاربری اطلاعات تاریخ مراسم را نادرست گزارش کرده است. لطفاً آگهی را بررسی و در صورت نیاز اصلاح کنید." },
      { id: "demo-4", kind: "news", at: now - 7 * day, title: "به سایت سوگ خوش آمدید",
        body: "مرجع ماندگار سوگ ایرانیان. برای ثبت آگهی، دکمه‌ی «ثبت سوگ» در پایین صفحه را بزنید." }
    ];
    if (!MYREPORTS.length) MYREPORTS = [
      { id: "101", name: "استاد محمود فرشچیان", kind: "listing", type: "اطلاعات نادرست", note: "تاریخ تشییع اشتباه درج شده است", at: now - 5 * 3600000 },
      { id: "101", name: "استاد محمود فرشچیان", kind: "condolence", type: "محتوای توهین‌آمیز یا نامناسب", note: "", at: now - day },
      { id: "103", name: "استاد محمود فرشچیان", kind: "listing", type: "این آگهی تکراری است", note: "همین آگهی دو بار ثبت شده", at: now - 2 * day },
      { id: "105", name: "علی انصاریان", kind: "listing", type: "عکس نامرتبط", note: "عکس متعلق به شخص دیگری است", at: now - 4 * day }
    ];
    return Promise.resolve();
  }
  function readIds() { try { return JSON.parse(localStorage.getItem("sog:inboxRead")) || []; } catch (e) { return []; } }
  function markRead(id) {
    var r = readIds(); if (r.indexOf(id) === -1) { r.push(id); try { localStorage.setItem("sog:inboxRead", JSON.stringify(r)); } catch (e) {} }
  }
  function faDate(ts) { try { return new Date(ts).toLocaleDateString("fa-IR"); } catch (e) { return ""; } }
  function openMessage(m) {
    markRead(m.id);
    var box = el("div");
    box.appendChild(el("div", "login-title", esc(m.title)));
    box.appendChild(el("p", "login-hint", esc(faDate(m.at)) + (m.kind === "admin" ? " · پیام مدیریت" : " · خبر")));
    if (m.body) box.appendChild(el("p", "inbox-body", esc(m.body).replace(/\n/g, "<br>")));
    if (m.listing) {
      var a = el("a", "login-btn inbox-go", "مشاهده‌ی آگهی"); a.href = "listing.html?id=" + encodeURIComponent(m.listing);
      box.appendChild(a);
    }
    var ok = el("button", "login-back", "بازگشت به صندوق پیام"); ok.type = "button";
    ok.addEventListener("click", function () { render(); openMailbox("inbox"); });
    box.appendChild(ok);
    openSheet(box);
  }

  Promise.all([
    fetch("data/listings.json").then(function (r) { return r.json(); }).then(function (d) { LISTINGS = d.listings || []; }).catch(function () {}),
    loadInbox().catch(function () {})
  ]).then(function () {
    render();
    /* از تب «ذخیره‌ها»ی نوار پایین: آکاردئون ذخیره‌شده‌ها باز و در دید */
    if (/[?&]open=saved\b/.test(location.search)) openSaved();
    /* اگر از نوار پایینِ صفحه‌ی دیگری با نگه‌داشتن آمده‌ایم، فهرست حساب‌ها باز شود */
    if (location.hash === "#accounts") {
      try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
      if (SogStore.getUser()) openAccounts();
    }
  });

  function openSaved() {
    closeSheet();
    Array.prototype.forEach.call(root.querySelectorAll(".acc-item"), function (it) {
      var lbl = it.querySelector(".ar-label");
      if (lbl && lbl.textContent === "ذخیره‌شده‌ها") {
        it.classList.add("is-open");
        var h = it.querySelector(".acc-row"); if (h) h.setAttribute("aria-expanded", "true");
        setTimeout(function () { it.scrollIntoView({ block: "center", behavior: "smooth" }); }, 150);
      }
    });
    /* تب «ذخیره‌ها» در نوار پایین روشن شود */
    Array.prototype.forEach.call(document.querySelectorAll(".bottom-nav .bn-item"), function (a) {
      a.classList.toggle("is-active", /open=saved/.test(a.getAttribute("href") || ""));
    });
  }
  window.SogOpenSaved = openSaved;

  /* بخش‌های باز و محل اسکرول پس از هر به‌روزرسانی حفظ می‌شوند (مثلاً حذف یک ذخیره‌شده) */
  var OPEN_ROWS = [];
  function render() {
    var y = window.pageYOffset;
    /* با عوض شدن حساب، صندوق پیام و گزارش‌ها هم از نو خوانده می‌شود */
    if (inboxAcct !== SogStore.getActiveId()) {
      INBOX = []; MYREPORTS = [];
      loadInbox().catch(function () {}).then(render);
    }
    if (root.children.length) {
      OPEN_ROWS = Array.prototype.map.call(root.querySelectorAll(".acc-item.is-open .ar-label"), function (n) { return n.textContent; });
    }
    renderPage();
    if (OPEN_ROWS.length) {
      Array.prototype.forEach.call(root.querySelectorAll(".acc-item"), function (it) {
        var lbl = it.querySelector(".ar-label");
        if (lbl && OPEN_ROWS.indexOf(lbl.textContent) !== -1) {
          it.classList.add("is-open");
          var h = it.querySelector(".acc-row"); if (h) h.setAttribute("aria-expanded", "true");
        }
      });
      window.scrollTo(0, y);
    }
  }
  function renderPage() {
    root.innerHTML = "";
    var user = SogStore.getUser();
    root.appendChild(profileCard(user));
    root.appendChild(sectionTitle("فعالیت‌های من"));
    root.appendChild(activityList());
    root.appendChild(sectionTitle("تنظیمات"));
    root.appendChild(settingsList(user));
    root.appendChild(el("p", "acc-version", "سوگ — نسخه‌ی پیش‌نمایش"));
  }

  /* ---------- فعالیت‌های من: چهار ردیف آکاردئونی با شمارنده ---------- */
  function activityList() {
    var box = el("div", "acc-menu");

    box.appendChild(accRow("ذخیره‌شده‌ها", savedItems(), function (it) {
      return { title: it.deceased_name, sub: it.city, photo: it.photo, href: "listing.html?id=" + it.id,
        onRemove: function () { SogStore.toggleSaved(it.id); } };
    }, "هنوز آگهی‌ای ذخیره نکرده‌اید."));

    box.appendChild(accRow("همدردی‌های من", myCondolences(), function (c) {
      var bits = [];
      if (c.candles) bits.push(faNum(c.candles) + " شمع");
      if (c.messages) bits.push(faNum(c.messages) + " پیام");
      if (c.city) bits.push(c.city);
      return { title: c.name, sub: bits.join(" • "), photo: c.photo, href: "listing.html?id=" + c.id };
    }, "هنوز در آگهی‌ای همدردی ثبت نکرده‌اید."));

    var mine = myListingItems();
    var orphans = mine.filter(function (it) { return it._orphan; });
    var myRow = accRow("آگهی‌های من", mine, function (it) {
      var canEdit = it._rawId && SogStore.getMyAdForm && SogStore.getMyAdForm(it._rawId);
      var acts = [];
      if (canEdit) acts.push({ label: "ویرایش", fn: function () { location.href = "register.html?edit=" + encodeURIComponent(it._rawId); } });
      acts.push({ label: "حذف", danger: true, fn: function () { removeMyListing(it); } });
      return { title: it.deceased_name, sub: it.city, photo: it.photo,
        href: it.id ? "listing.html?id=" + it.id : null, actions: acts };
    }, "هنوز آگهی ثبت نکرده‌اید.");
    if (orphans.length) {
      var clean = el("button", "acc-clean", "حذف همه‌ی آگهی‌های ناقص (" + faNum(orphans.length) + ")");
      clean.type = "button";
      clean.addEventListener("click", function () {
        if (!confirm(faNum(orphans.length) + " آگهی ناقص حذف شود؟ آگهی‌های کامل دست نمی‌خورند.")) return;
        orphans.forEach(function (it) { SogStore.forgetMyAd(it._rawId); });
        render();
        toast(faNum(orphans.length) + " آگهی ناقص حذف شد.");
      });
      myRow.querySelector(".acc-body").insertBefore(clean, myRow.querySelector(".acc-body").firstChild);
    }
    box.appendChild(myRow);

    box.appendChild(accRow("سفارش‌های من", myOrders(), function (o) {
      return { title: o.business, sub: (o.service || "") + (o.date ? " • " + o.date : ""), photo: o.logo,
        onRemove: function () { removeOrder(o); } };
    }, "سفارشی ثبت نشده است."));

    return box;
  }

  /* یک ردیف آکاردئونی با شمارنده و فهرست بازشو */
  function accRow(label, items, mapItem, emptyText, badge) {
    var wrap = el("div", "acc-item");

    var head = el("button", "acc-row"); head.type = "button";
    head.setAttribute("aria-expanded", "false");
    head.innerHTML = '<span class="ar-label">' + esc(label) + '</span>' +
      '<span class="ar-count' + (badge ? " is-new" : "") + '">' + faNum(badge || items.length) + '</span>' +
      '<span class="ar-chev">' + SogIcon("chevron", 20) + '</span>';

    var body = el("div", "acc-body");

    if (!items.length) {
      body.appendChild(el("p", "acc-empty-row", esc(emptyText)));
    } else {
      items.forEach(function (raw) {
        var it = mapItem(raw);
        var row = it.href ? el("a", "acc-sub") : el(it.onClick ? "button" : "div", "acc-sub");
        if (it.href) row.href = it.href;
        if (it.onClick) { row.type = "button"; row.addEventListener("click", it.onClick); }

        var ph = el("span", "acc-sub-photo" + (it.icon ? " is-icon" : ""));
        if (it.photo) ph.style.backgroundImage = 'url("' + it.photo + '")';
        else if (it.icon && window.SogIcon) ph.innerHTML = SogIcon(it.icon, 18);
        row.appendChild(ph);

        var info = el("span", "acc-sub-info");
        info.appendChild(el("span", "acc-sub-title", esc(it.title || "بدون عنوان")));
        if (it.sub) info.appendChild(el("span", "acc-sub-meta", esc(it.sub)));
        row.appendChild(info);

        if (it.actions) {
          var ab = el("span", "acc-sub-acts");
          it.actions.forEach(function (ac) {
            var bt = el("button", "acc-sub-btn" + (ac.danger ? " is-danger" : ""), esc(ac.label)); bt.type = "button";
            bt.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); ac.fn(); });
            ab.appendChild(bt);
          });
          row.appendChild(ab);
        }
        if (it.onRemove) {
          var x = el("button", "acc-sub-x", "×"); x.type = "button";
          x.setAttribute("aria-label", "حذف");
          x.addEventListener("click", function (e) {
            e.preventDefault(); e.stopPropagation();
            it.onRemove();
            render();
          });
          row.appendChild(x);
        }
        body.appendChild(row);
      });
    }

    head.addEventListener("click", function () {
      var open = wrap.classList.toggle("is-open");
      head.setAttribute("aria-expanded", open ? "true" : "false");
    });

    wrap.appendChild(head); wrap.appendChild(body);
    return wrap;
  }

  /* ---------- داده‌های هر بخش ---------- */
  function savedItems() {
    var ids = SogStore.getSaved();
    return LISTINGS.filter(function (l) { return ids.indexOf(l.id) !== -1; });
  }

  function myListingItems() {
    return myListings().map(function (rawId) {
      var item = LISTINGS.filter(function (l) { return String(l.id) === String(rawId); })[0];
      /* آگهی‌هایی که روی همین دستگاه ثبت شده‌اند هنوز در فهرست سرور نیستند */
      if (!item && SogStore.getMyAd) item = SogStore.getMyAd(rawId);
      /* «ناقص»: نه روی سرور هست نه اطلاعاتش روی این دستگاه */
      item = item ? Object.assign({}, item) : { id: null, deceased_name: "آگهی ثبت‌شده", city: "در انتظار انتشار", photo: "", _orphan: true };
      item._rawId = rawId;
      return item;
    });
  }

  /* حذف آگهی از «آگهی‌های من»؛ با Supabase نسخه‌ی منتشرشده هم برای همه پنهان می‌شود */
  function removeMyListing(it) {
    if (!confirm("آگهی «" + (it.deceased_name || "") + "» حذف شود؟")) return;
    var id = it._rawId, token = SogStore.ownerToken ? SogStore.ownerToken(id) : "";
    var gone = function () { SogStore.forgetMyAd(id); render(); toast("آگهی حذف شد."); };
    if (DB && token) {
      DB.rpc("owner_remove_listing", { p_id: String(id), p_token: token }).then(gone)
        .catch(function () { toast("حذف نشد؛ اتصال اینترنت را بررسی کنید."); });
    } else gone();
  }

  function myOrders() {
    try { return JSON.parse(localStorage.getItem("sog:orders")) || []; }
    catch (e) { return []; }
  }

  function removeOrder(o) {
    var all = myOrders();
    var i = all.indexOf(o);
    if (i === -1) i = all.findIndex(function (x) { return x.at === o.at; });
    if (i !== -1) all.splice(i, 1);
    try { localStorage.setItem("sog:orders", JSON.stringify(all)); } catch (e) {}
  }

  /* ---------- تنظیمات ---------- */
  function settingsList(user) {
    var prefs = SogStore.getPrefs();
    var list = el("div", "acc-menu");
    list.appendChild(notifyRow(prefs.notify));

    var sup = el("button", "acc-row"); sup.type = "button";
    sup.innerHTML = '<span class="ar-ic">' + SogIcon("support", 20) + '</span>' +
      '<span class="ar-label">پشتیبانی</span><span class="ar-chev">' + SogIcon("chev", 18) + '</span>';
    sup.addEventListener("click", contactSupport);
    list.appendChild(sup);

    var out = el("button", "acc-row is-danger"); out.type = "button";
    out.innerHTML = '<span class="ar-ic">' + SogIcon("logout", 20) + '</span>' +
      '<span class="ar-label">' + (SogStore.getAccounts().length > 1 ? "خروج از این حساب" : "خروج از حساب") +
      '</span><span class="ar-chev">' + SogIcon("chev", 18) + '</span>';
    out.addEventListener("click", function () {
      var rest = SogStore.getAccounts().length - 1;
      confirmDialog("خروج از حساب", rest > 0
        ? "از این حساب خارج می‌شوید؛ " + faNum(rest) + " حساب دیگر روی این دستگاه باقی می‌ماند."
        : "می‌خواهید از حساب کاربری خارج شوید؟", function () {
        SogStore.clearUser(); render(); toast("از حساب خارج شدید.");
      });
    });
    list.appendChild(out);

    return list;
  }

  /* پروفایل */
  /* نگه‌داشتن روی پروفایل (حدود ۰٫۶ ثانیه) = باز شدن تعویض حساب.
     بعد از آن کلیکِ همان لمس خنثی می‌شود تا مثلاً گالری باز نشود. */
  function longPress(node, fn) { SogUtil.longPress(node, fn); }

  /* عکس پروفایل: انتخاب از گالری و ذخیره روی همین دستگاه */
  function avatarPicker(user) {
    var AV_KEY = "sog:avatar:" + (SogStore.getActiveId() || "guest");
    function read() { try { return localStorage.getItem(AV_KEY) || ""; } catch (e) { return ""; } }
    function write(v) { try { if (v) localStorage.setItem(AV_KEY, v); else localStorage.removeItem(AV_KEY); } catch (e) {} }

    var box = el("label", "profile-avatar");
    box.setAttribute("aria-label", "تغییر عکس پروفایل");
    var input = document.createElement("input");
    input.type = "file"; input.accept = "image/png,image/jpeg"; input.hidden = true;

    function paint() {
      var src = read();
      box.innerHTML = "";
      if (src) {
        var img = el("img", "avatar-img"); img.src = src; img.alt = "";
        box.appendChild(img);
      } else {
        box.insertAdjacentHTML("beforeend", SogIcon("user", 40));
      }
      box.appendChild(el("span", "avatar-cam", SogIcon("camera", 14)));
      box.appendChild(input);
    }

    input.addEventListener("change", function () {
      var f = input.files && input.files[0];
      if (!f) return;
      if (f.size > 4 * 1024 * 1024) { toast("حجم تصویر باید کمتر از ۴ مگابایت باشد."); input.value = ""; return; }
      var rd = new FileReader();
      rd.onload = function () {
        /* تصویر به مربع ۲۵۶ پیکسلی کوچک می‌شود تا حافظه‌ی مرورگر پر نشود */
        var im = new Image();
        im.onload = function () {
          var S = 256, c = document.createElement("canvas");
          c.width = S; c.height = S;
          var x = c.getContext("2d");
          var side = Math.min(im.width, im.height);
          x.drawImage(im, (im.width - side) / 2, (im.height - side) / 2, side, side, 0, 0, S, S);
          write(c.toDataURL("image/jpeg", 0.85));
          paint();
          toast("عکس پروفایل به‌روزرسانی شد.");
        };
        im.src = rd.result;
      };
      rd.readAsDataURL(f);
      input.value = "";
    });

    paint();
    return box;
  }

  function profileCard(user) {
    var card = el("div", "profile-card");
    var avatar = avatarPicker(user);
    if (user) { longPress(avatar, openAccounts); longPress(card, openAccounts); }
    var info = el("div", "profile-info");
    if (user) {
      var nm = el("button", "profile-name is-switch",
        esc(user.name || "کاربر سوگ") + '<span class="pn-chev">' + SogIcon("chev", 16) + "</span>");
      nm.type = "button";
      nm.setAttribute("aria-label", "تغییر حساب کاربری");
      nm.addEventListener("click", openAccounts);
      info.appendChild(nm);
      info.appendChild(el("div", "profile-phone", esc(faNum(user.phone || ""))));
      /* نشان تأیید هویت و دکمه‌ی ویرایش در یک خط و هم‌تراز */
      var foot = el("div", "profile-foot");
      if (user.verified && validMelli(user.melli)) {
        foot.appendChild(el("span", "profile-verified",
          '<span class="pv-tick">' + SogIcon("check", 13) + '</span><span>تأیید هویت شده</span>'));
      }
      var edit = el("button", "profile-edit", SogIcon("edit", 16) + " ویرایش");
      edit.addEventListener("click", function () { openLogin(true); });
      foot.appendChild(edit);
      info.appendChild(foot);
    } else {
      info.appendChild(el("div", "profile-name", "مهمان"));
      info.appendChild(el("div", "profile-phone", "برای مدیریت آگهی‌ها وارد شوید"));
      var login = el("button", "profile-login", "ورود / ثبت‌نام");
      login.addEventListener("click", function () { openLogin(false); });
      info.appendChild(login);
    }
    card.appendChild(avatar); card.appendChild(info);
    card.appendChild(mailButton());
    return card;
  }

  /* ---------- پاکت نامه: صندوق پیام + گزارش‌های آگهی‌های من (گوشه‌ی بالا-چپ کارت پروفایل) ---------- */
  function mailButton() {
    var read = readIds();
    var unread = INBOX.filter(function (m) { return read.indexOf(m.id) === -1; }).length;
    var b = el("button", "profile-mail", SogIcon("mail", 22) +
      (unread ? '<span class="pm-badge">' + faNum(unread) + "</span>" : ""));
    b.type = "button";
    b.setAttribute("aria-label", "صندوق پیام و گزارش‌ها" + (unread ? " (" + unread + " پیام تازه)" : ""));
    b.addEventListener("click", function (e) { e.stopPropagation(); openMailbox("inbox"); });
    return b;
  }
  function openMailbox(tab) {
    var read = readIds();
    var box = el("div", "mailbox");
    box.appendChild(el("div", "login-title", "صندوق پیام"));
    var tabs = el("div", "mb-tabs");
    var unread = INBOX.filter(function (m) { return read.indexOf(m.id) === -1; }).length;
    [["inbox", "پیام‌ها", unread || INBOX.length, !!unread], ["reports", "گزارش آگهی‌ها", MYREPORTS.length, false]].forEach(function (t) {
      var tb = el("button", "mb-tab" + (tab === t[0] ? " is-on" : ""),
        esc(t[1]) + ' <span class="mb-count' + (t[3] ? " is-new" : "") + '">' + faNum(t[2]) + "</span>");
      tb.type = "button";
      tb.addEventListener("click", function () { openMailbox(t[0]); });
      tabs.appendChild(tb);
    });
    box.appendChild(tabs);
    var list = el("div", "mb-list");
    function row(it) {
      var r = it.href ? el("a", "acc-sub") : el("button", "acc-sub");
      if (it.href) r.href = it.href; else { r.type = "button"; r.addEventListener("click", it.onClick); }
      var ph = el("span", "acc-sub-photo is-icon"); ph.innerHTML = SogIcon(it.icon, 18); r.appendChild(ph);
      var info = el("span", "acc-sub-info");
      info.appendChild(el("span", "acc-sub-title", esc(it.title)));
      if (it.sub) info.appendChild(el("span", "acc-sub-meta", esc(it.sub)));
      r.appendChild(info);
      return r;
    }
    if (tab === "inbox") {
      if (!INBOX.length) list.appendChild(el("p", "acc-empty-row", "پیامی ندارید."));
      INBOX.forEach(function (m) {
        var isNew = read.indexOf(m.id) === -1;
        list.appendChild(row({ title: (isNew ? "● " : "") + m.title, sub: faDate(m.at) + (m.body ? " • " + m.body.slice(0, 50) : ""),
          icon: m.kind === "admin" ? "bell" : "sms", onClick: function () { openMessage(m); } }));
      });
    } else {
      if (!MYREPORTS.length) list.appendChild(el("p", "acc-empty-row", "برای آگهی‌های شما گزارش خطایی ثبت نشده است."));
      MYREPORTS.forEach(function (r) {
        list.appendChild(row({ title: r.name || "آگهی", sub: (r.kind === "condolence" ? "همدردی: " : "") + (r.type || "گزارش خطا") +
          (r.note ? " — " + r.note : "") + " • " + faDate(r.at), icon: "report", href: "listing.html?id=" + encodeURIComponent(r.id) }));
      });
    }
    box.appendChild(list);
    var ok = el("button", "login-back", "بستن"); ok.type = "button";
    ok.addEventListener("click", function () { closeSheet(); render(); });
    box.appendChild(ok);
    openSheet(box);
  }

  /* آمار */
  /* همدردی‌های کاربر: شمع/صلوات و پیام‌های دفتر یادبود، به تفکیک آگهی */
  function myCondolences() {
    var salavat = {}, guest = {};
    try { salavat = JSON.parse(localStorage.getItem("sog:salavat")) || {}; } catch (e) {}
    try { guest = JSON.parse(localStorage.getItem("sog:guest")) || {}; } catch (e) {}

    var ids = [];
    Object.keys(salavat).forEach(function (k) { if (salavat[k] > 0 && ids.indexOf(k) === -1) ids.push(k); });
    Object.keys(guest).forEach(function (k) { if ((guest[k] || []).length && ids.indexOf(k) === -1) ids.push(k); });

    return ids.map(function (k) {
      var item = LISTINGS.filter(function (l) { return String(l.id) === String(k); })[0];
      return {
        id: k,
        name: item ? item.deceased_name : "آگهی #" + k,
        city: item ? item.city : "",
        photo: item ? item.photo : "",
        candles: salavat[k] || 0,
        messages: (guest[k] || []).length
      };
    }).sort(function (a, b) { return (b.candles + b.messages) - (a.candles + a.messages); });
  }

  function statsRow() {
    var row = el("div", "stats-row");
    var conds = myCondolences();
    var salavat = conds.reduce(function (n, c) { return n + c.candles; }, 0);
    [
      { n: SogStore.getSaved().length, l: "ذخیره" },
      { n: SogStore.getFollows().length, l: "دنبال‌شده" },
      { n: conds.length, l: "همدردی", go: "condSection" },
      { n: salavat, l: "تسلیت", go: "condSection" }
    ].forEach(function (s) {
      var b = el("div", "stat-box" + (s.go ? " is-link" : ""));
      b.appendChild(el("div", "stat-n", faNum(s.n)));
      b.appendChild(el("div", "stat-l", s.l));
      if (s.go) {
        b.setAttribute("role", "button");
        b.setAttribute("tabindex", "0");
        b.addEventListener("click", function () {
          var t = document.getElementById(s.go);
          if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
      row.appendChild(b);
    });
    return row;
  }

  /* فهرست آگهی‌هایی که کاربر در آن‌ها همدردی ثبت کرده */
  function condolenceSection() {
    var wrap = el("section", "cond-list");
    wrap.id = "condSection";
    var items = myCondolences();

    if (!items.length) {
      wrap.appendChild(el("p", "cond-empty", "هنوز در هیچ آگهی‌ای شمع روشن نکرده یا پیام همدردی نگذاشته‌اید."));
      return wrap;
    }

    items.forEach(function (c) {
      var a = el("a", "cond-item");
      a.href = "listing.html?id=" + encodeURIComponent(c.id);
      var ph = el("span", "cond-photo");
      if (c.photo) ph.style.backgroundImage = 'url("' + c.photo + '")';
      var info = el("span", "cond-info");
      info.appendChild(el("span", "cond-name", esc(c.name)));
      var bits = [];
      if (c.candles) bits.push(faNum(c.candles) + " شمع");
      if (c.messages) bits.push(faNum(c.messages) + " پیام همدردی");
      if (c.city) bits.push(esc(c.city));
      info.appendChild(el("span", "cond-meta", bits.join(" • ")));
      a.appendChild(ph); a.appendChild(info);
      a.appendChild(el("span", "cond-chev", SogIcon("chev", 18)));
      wrap.appendChild(a);
    });
    return wrap;
  }

  /* اکشن سریع */
  function quickActions() {
    var wrap = el("div", "quick-actions");
    var reg = el("a", "qa-btn qa-primary", '<span class="qa-ic">' + SogIcon("plus", 22) + '</span><span>ثبت سوگ جدید</span>');
    reg.href = "register.html";
    var biz = el("a", "qa-btn", '<span class="qa-ic">' + SogIcon("biz", 22) + '</span><span>ثبت کسب‌وکار</span>');
    biz.href = "biz-register.html";
    wrap.appendChild(reg); wrap.appendChild(biz);
    return wrap;
  }

  function sectionTitle(t) { return el("h2", "acc-section-title", t); }

  function menuList(items) {
    var list = el("div", "acc-menu");
    items.forEach(function (it) {
      var row = it.href ? el("a", "acc-row") : el("button", "acc-row");
      if (it.href) row.href = it.href; else row.type = "button";
      row.innerHTML = '<span class="ar-ic">' + it.icon + '</span><span class="ar-label">' + esc(it.label) + '</span>' +
        (it.badge != null ? '<span class="ar-badge">' + esc(it.badge) + '</span>' : '') +
        '<span class="ar-go">' + SogIcon("chev", 18) + '</span>';
      if (it.onClick) row.addEventListener("click", it.onClick);
      list.appendChild(row);
    });
    return list;
  }

  /* تنظیمات با کلید */
  function prefsList() {
    var prefs = SogStore.getPrefs();
    var list = el("div", "acc-menu");
    list.appendChild(toggleRow(SogIcon("bell"), "اعلان مراسم‌ها و یادآوری‌ها", "notify", prefs.notify));
    list.appendChild(toggleRow(SogIcon("lock"), "حالت حریم خصوصی (پنهان‌کردن شماره)", "privacy", prefs.privacy));
    /* پشتیبانی در همین کادر تا کادر جداگانه‌ی خالی نداشته باشیم */
    var sup = el("button", "acc-row");
    sup.type = "button";
    sup.innerHTML = '<span class="ar-ic">' + SogIcon("support", 20) + '</span><span class="ar-label">پشتیبانی</span><span class="ar-chev">' + SogIcon("chev", 18) + '</span>';
    sup.addEventListener("click", contactSupport);
    list.appendChild(sup);
    return list;
  }
  /* ردیف اعلان: کلید همگانی + فهرست بازشوی یادآوری‌های ثبت‌شده */
  function notifyRow(on) {
    var wrap = el("div", "acc-item");
    var rems = remindersList();

    var head = el("div", "acc-row"); head.setAttribute("role", "button");
    head.setAttribute("aria-expanded", "false"); head.tabIndex = 0;
    head.innerHTML = '<span class="ar-ic">' + SogIcon("bell", 20) + '</span>' +
      '<span class="ar-label">اعلان و یادآوری‌های مراسمات</span>' +
      '<span class="ar-count">' + faNum(rems.length) + '</span>';

    var sw = el("button", "switch" + (on ? " on" : ""));
    sw.type = "button"; sw.setAttribute("aria-pressed", on ? "true" : "false");
    sw.setAttribute("aria-label", "اعلان همگانی");
    sw.innerHTML = '<span class="knob"></span>';
    sw.addEventListener("click", function (e) {
      e.stopPropagation();
      on = !on; sw.classList.toggle("on", on); sw.setAttribute("aria-pressed", on ? "true" : "false");
      SogStore.setPref("notify", on);
      wrap.classList.toggle("notify-off", !on);
      toast(on ? "اعلان‌ها روشن شد." : "همه‌ی اعلان‌ها خاموش شد.");
    });
    head.appendChild(sw);
    head.insertAdjacentHTML("beforeend", '<span class="ar-chev">' + SogIcon("chevron", 20) + '</span>');

    var body = el("div", "acc-body");
    if (!rems.length) {
      body.appendChild(el("p", "acc-empty-row", "هنوز برای مراسمی یادآوری ثبت نکرده‌اید. در صفحه‌ی هر آگهی دکمه‌ی «یادآوری مراسم» را بزنید."));
    } else {
      body.appendChild(el("p", "acc-subs-note", "برای تغییر زمان هر یادآوری، روی دکمه‌ی زمانش بزنید."));
      rems.forEach(function (r) {
        var row = el("div", "acc-sub");

        var link = el("a", "acc-sub-link");
        link.href = "listing.html?id=" + r.id;
        var ph = el("span", "acc-sub-photo");
        if (r.photo) ph.style.backgroundImage = 'url("' + r.photo + '")';
        link.appendChild(ph);
        var info = el("span", "acc-sub-info");
        info.appendChild(el("span", "acc-sub-title", esc(r.name || "آگهی سوگ")));
        info.appendChild(el("span", "acc-sub-meta", esc([r.title, r.date].filter(Boolean).join(" • "))));
        link.appendChild(info);
        row.appendChild(link);

        /* چقدر قبل خبر شود؛ همین‌جا قابل تغییر */
        var lead = el("button", "acc-lead", SogRemind.label(r.before, r.before2)); lead.type = "button";
        lead.setAttribute("aria-label", "تغییر زمان یادآوری، " + SogRemind.label(r.before, r.before2));
        lead.addEventListener("click", function () {
          SogRemind.open(r, { toast: toast, done: function () { SogStore.getReminders()[r.key] ? refreshLead() : render(); } });
        });
        function refreshLead() {
          var n = SogStore.getReminders()[r.key];
          Object.keys(n).forEach(function (k) { r[k] = n[k]; });
          lead.textContent = SogRemind.label(r.before, r.before2);
          one.classList.toggle("on", r.on); one.setAttribute("aria-pressed", r.on ? "true" : "false");
        }
        row.appendChild(lead);

        var one = el("button", "switch sm" + (r.on ? " on" : ""));
        one.type = "button"; one.setAttribute("aria-pressed", r.on ? "true" : "false");
        one.setAttribute("aria-label", "یادآوری " + (r.name || ""));
        one.innerHTML = '<span class="knob"></span>';
        one.addEventListener("click", function (e) {
          e.preventDefault(); e.stopPropagation();
          r.on = !r.on;
          one.classList.toggle("on", r.on);
          one.setAttribute("aria-pressed", r.on ? "true" : "false");
          SogStore.setReminderOn(r.key, r.on);
          toast(r.on ? "یادآوری این مراسم روشن شد." : "یادآوری این مراسم خاموش شد.");
        });
        row.appendChild(one);

        var x = el("button", "acc-sub-x", "×"); x.type = "button";
        x.setAttribute("aria-label", "حذف یادآوری");
        x.addEventListener("click", function (e) {
          e.preventDefault(); e.stopPropagation();
          SogStore.removeReminder(r.key); render();
        });
        row.appendChild(x);

        body.appendChild(row);
      });
    }

    function toggleOpen() {
      var open = wrap.classList.toggle("is-open");
      head.setAttribute("aria-expanded", open ? "true" : "false");
    }
    head.addEventListener("click", toggleOpen);
    head.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleOpen(); }
    });

    if (!on) wrap.classList.add("notify-off");
    wrap.appendChild(head); wrap.appendChild(body);
    return wrap;
  }

  /* یادآوری‌های ثبت‌شده، تازه‌ترین اول */
  function remindersList() {
    var all = (SogStore.getReminders && SogStore.getReminders()) || {};
    return Object.keys(all).map(function (k) { return all[k]; })
      .sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
  }

  /* اعتبارسنجی کد ملی ایرانی (رقم کنترل) */
  function validMelli(code) {
    code = String(code == null ? "" : code);
    if (window.SogUtil) code = SogUtil.toEn(code);
    code = code.replace(/[^0-9]/g, "");
    if (!/^\d{10}$/.test(code) || /^(\d)\1{9}$/.test(code)) return false;
    var sum = 0;
    for (var i = 0; i < 9; i++) sum += parseInt(code[i], 10) * (10 - i);
    var r = sum % 11, c = parseInt(code[9], 10);
    return (r < 2 && c === r) || (r >= 2 && c === 11 - r);
  }

  /* پاپ‌آپ تأیید با «بله / خیر» */
  function confirmDialog(title, text, onYes) {
    var back = el("div", "confirm-backdrop");
    var box = el("div", "confirm-box");
    box.appendChild(el("h3", "confirm-title", esc(title)));
    box.appendChild(el("p", "confirm-text", esc(text)));
    var row = el("div", "confirm-btns");
    var no = el("button", "confirm-btn no", "خیر"); no.type = "button";
    var yes = el("button", "confirm-btn yes", "بله"); yes.type = "button";
    row.appendChild(yes); row.appendChild(no);
    box.appendChild(row);
    back.appendChild(box);
    document.body.appendChild(back);
    document.body.style.overflow = "hidden";
    function close() {
      back.classList.remove("is-in");
      document.body.style.overflow = "";
      setTimeout(function () { if (back.parentNode) back.remove(); }, 200);
    }
    no.addEventListener("click", close);
    back.addEventListener("click", function (e) { if (e.target === back) close(); });
    yes.addEventListener("click", function () { close(); onYes(); });
    requestAnimationFrame(function () { back.classList.add("is-in"); });
  }

  function toggleRow(icon, label, key, on) {
    var row = el("div", "acc-row");
    row.innerHTML = '<span class="ar-ic">' + icon + '</span><span class="ar-label">' + esc(label) + '</span>';
    var sw = el("button", "switch" + (on ? " on" : ""));
    sw.type = "button"; sw.setAttribute("aria-pressed", on ? "true" : "false");
    sw.innerHTML = '<span class="knob"></span>';
    sw.addEventListener("click", function () {
      on = !on; sw.classList.toggle("on", on); sw.setAttribute("aria-pressed", on ? "true" : "false");
      SogStore.setPref(key, on);
    });
    row.appendChild(sw);
    return row;
  }

  function logoutBtn() {
    var b = el("button", "acc-logout", SogIcon("logout", 20) + " خروج از حساب");
    b.addEventListener("click", function () { SogStore.clearUser(); render(); toast("از حساب خارج شدید."); });
    return b;
  }

  /* آگهی‌هایی که همین حساب ثبت کرده */
  function myListings() {
    return SogStore.myListingIds();
  }

  function showMyListings() {
    var ids = myListings();
    if (!ids.length) { toast("هنوز آگهی ثبت نکرده‌اید."); return; }
    var body = el("div");
    body.appendChild(el("div", "login-title", "آگهی‌های من"));
    ids.forEach(function (rawId) {
      var item = LISTINGS.filter(function (l) { return String(l.id) === String(rawId); })[0];
      if (item) {
        var a = el("a", "mini-listing");
        a.href = "listing.html?id=" + item.id;
        a.innerHTML = '<span class="ml-photo" style="background-image:url(\'' + esc(item.photo) + '\')"></span>' +
          '<span class="ml-info"><span class="ml-name">' + esc(item.deceased_name) + '</span>' +
          '<span class="ml-meta">' + esc(item.city || "") + '</span></span>';
        body.appendChild(a);
      } else {
        /* آگهی‌های ثبت‌شده‌ای که هنوز منتشر نشده‌اند */
        var row = el("div", "mini-listing is-pending");
        row.innerHTML = '<span class="ml-photo"></span><span class="ml-info">' +
          '<span class="ml-name">آگهی ثبت‌شده</span>' +
          '<span class="ml-meta">در انتظار انتشار</span></span>';
        body.appendChild(row);
      }
    });
    openSheet(body);
  }

  /* دنبال‌شده‌ها به‌صورت لیست */
  function showFollowed() {
    var ids = SogStore.getFollows();
    if (!ids.length) { toast("موردی دنبال نکرده‌اید."); return; }
    var items = LISTINGS.filter(function (l) { return ids.indexOf(l.id) !== -1; });
    var body = el("div");
    body.appendChild(el("div", "login-title", "دنبال‌شده‌ها"));
    items.forEach(function (l) {
      var a = el("a", "mini-listing");
      a.href = "listing.html?id=" + l.id;
      a.innerHTML = '<span class="ml-photo" style="background-image:url(&quot;' + l.photo + '&quot;)"></span>' +
        '<span class="ml-info"><span class="ml-name">' + esc(l.deceased_name) + '</span><span class="ml-sub">' + esc(l.city) + ' • ' + esc(l.event_date_jalali) + '</span></span>';
      body.appendChild(a);
    });
    openSheet(body);
  }

  /* نام و نام خانوادگی: هر دو بخش الزامی است */
  function fullNameOf(v) {
    var n = String(v == null ? "" : v).replace(/\s+/g, " ").trim();
    if (/[0-9\u06F0-\u06F9]/.test(n)) return "";
    var parts = n.split(" ").filter(function (x) { return x.length >= 2; });
    return parts.length >= 2 ? parts.join(" ") : "";
  }

  /* ---------- سوییچر حساب‌ها (مثل تلگرام) ---------- */
  function accountAvatar(id, name) {
    var box = el("span", "ai-av");
    var src = "";
    try { src = localStorage.getItem("sog:avatar:" + id) || ""; } catch (e) {}
    if (src) {
      var img = el("img"); img.src = src; img.alt = ""; box.appendChild(img);
    } else {
      box.textContent = String(name || "؟").trim().charAt(0) || "؟";
      box.classList.add("is-letter");
    }
    return box;
  }

  window.SogOpenAccounts = function () { openAccounts(); };
  function openAccounts() {
    var body = el("div", "acc-sheet");
    body.appendChild(el("div", "login-title", "حساب‌های کاربری"));
    var all = SogStore.getAccounts(), active = SogStore.getActiveId();

    var list = el("div", "acc-switch");
    all.forEach(function (a) {
      var row = el("button", "acc-switch-row" + (a.id === active ? " is-active" : ""));
      row.type = "button";
      row.appendChild(accountAvatar(a.id, a.name));
      var txt = el("span", "ai-txt");
      txt.appendChild(el("span", "ai-name", esc(a.name || "کاربر سوگ")));
      txt.appendChild(el("span", "ai-phone", esc(faNum(a.phone || ""))));
      row.appendChild(txt);
      if (a.id === active) row.insertAdjacentHTML("beforeend", '<span class="ai-tick">' + SogIcon("check", 17) + "</span>");
      row.addEventListener("click", function () {
        if (a.id !== active) { SogStore.switchAccount(a.id); toast("به حساب " + (a.name || "") + " تغییر کرد."); }
        closeSheet(); render();
      });
      list.appendChild(row);
    });
    body.appendChild(list);

    if (SogStore.canAddAccount()) {
      var add = el("button", "acc-add");
      add.type = "button";
      add.innerHTML = '<span class="aa-plus">+</span><span>افزودن حساب</span>';
      add.addEventListener("click", function () { closeSheet(); openLogin(false, true); });
      body.appendChild(add);
    } else {
      body.appendChild(el("p", "login-hint",
        "تا " + faNum(SogStore.MAX_ACCOUNTS) + " حساب هم‌زمان می‌توانید داشته باشید. برای افزودن حساب تازه، از یکی خارج شوید."));
    }
    openSheet(body);
  }

  /* ورود (OTP نمونه) */
  function openLogin(editing, adding) {
    var body = document.getElementById("loginBody");
    var step = 1, phoneVal = "";
    var u = (editing && SogStore.getUser()) || {};
    if (adding) u = {};
    function paintPhone() {
      body.innerHTML = "";
      body.appendChild(el("div", "login-title", editing ? "ویرایش پروفایل" : (adding ? "افزودن حساب" : "ورود / ثبت‌نام")));
      body.appendChild(el("p", "login-hint", editing ? "نام و شماره‌ی خود را ویرایش کنید."
        : (adding ? "شماره‌ی موبایل حساب تازه را وارد کنید؛ باید با حساب‌های فعلی متفاوت باشد." : "شماره موبایل خود را وارد کنید تا کد تأیید ارسال شود.")));
      var name = el("input", "login-input"); name.placeholder = "مثال: علی رضایی"; name.value = u.name || ""; name.id = "lgName";
      var phone = el("input", "login-input"); phone.placeholder = "۰۹…"; phone.type = "tel"; phone.value = u.phone || ""; phone.id = "lgPhone";
      var melli = el("input", "login-input"); melli.placeholder = "کد ملی ۱۰ رقمی (برای تأیید هویت)";
      melli.type = "tel"; melli.inputMode = "numeric"; melli.maxLength = 10; melli.value = u.melli || ""; melli.id = "lgMelli";
      body.appendChild(el("label", "login-label", 'نام و نام خانوادگی <span class="req">*</span>'));
      body.appendChild(name);
      body.appendChild(el("label", "login-label", "شماره موبایل"));
      body.appendChild(phone);
      body.appendChild(el("label", "login-label", "کد ملی (اختیاری، برای تأیید هویت)"));
      body.appendChild(melli);
      var btn = el("button", "login-btn", editing ? "ذخیره" : "دریافت کد تأیید");
      btn.addEventListener("click", function () {
        var fullName = fullNameOf(name.value);
        if (!fullName) { toast("نام و نام خانوادگی را کامل وارد کنید (مثلاً: علی رضایی)."); name.focus(); return; }
        var pk = SogStore.phoneKey(phone.value);
        if (!/^09\d{9}$/.test(pk)) { toast("شماره موبایل را درست وارد کنید (مثلاً ۰۹۱۲۱۲۳۴۵۶۷)."); phone.focus(); return; }
        var dup = SogStore.findByPhone(pk);
        if (dup && dup.id !== (u.id || SogStore.getActiveId())) { toast("این شماره قبلاً روی این دستگاه اضافه شده است."); phone.focus(); return; }
        phoneVal = phone.value; u.name = fullName; u.phone = pk;
        var mv = SogUtil ? SogUtil.toEn(melli.value).replace(/[^0-9]/g, "") : melli.value;
        if (mv) {
          if (!validMelli(mv)) { toast("کد ملی معتبر نیست؛ لطفاً دوباره بررسی کنید."); return; }
          u.melli = mv; u.verified = true;
        } else { u.melli = ""; u.verified = false; }
        if (editing) { SogStore.setUser(u); closeSheet(); render(); toast("پروفایل ذخیره شد."); }
        else { step = 2; paintCode(); }
      });
      body.appendChild(btn);
    }
    function paintCode() {
      body.innerHTML = "";
      body.appendChild(el("div", "login-title", "کد تأیید"));
      body.appendChild(el("p", "login-hint", "کد پیامک‌شده به " + esc(phoneVal || "شماره‌ی شما") + " را وارد کنید. (نمونه: هر کدی را بزنید)"));
      var code = el("input", "login-input otp"); code.placeholder = "- - - - -"; code.inputMode = "numeric"; code.maxLength = 5;
      body.appendChild(code);
      var btn = el("button", "login-btn", "ورود");
      btn.addEventListener("click", function () {
        var saved = SogStore.setUser({ id: u.id, name: u.name, phone: u.phone || phoneVal,
                                       melli: u.melli || "", verified: !!u.verified });
        if (!saved) { toast("حداکثر " + faNum(SogStore.MAX_ACCOUNTS) + " حساب می‌توانید داشته باشید."); return; }
        closeSheet(); render(); toast("خوش آمدید 🌿");
      });
      body.appendChild(btn);
      var back = el("button", "login-back", "تغییر شماره");
      back.addEventListener("click", paintPhone);
      body.appendChild(back);
    }
    paintPhone();
    openSheet();
  }

  /* بۀ‌شیت عمومی */
  var sheet = document.getElementById("loginSheet"), backdrop = document.getElementById("loginBackdrop"), body = document.getElementById("loginBody");
  function openSheet(node) { if (node) { body.innerHTML = ""; body.appendChild(node); } sheet.hidden = false; backdrop.hidden = false; document.body.style.overflow = "hidden"; }
  function closeSheet() { sheet.hidden = true; backdrop.hidden = true; document.body.style.overflow = ""; }
  backdrop.addEventListener("click", closeSheet);

  function contactSupport() {
    location.href = "support.html";
  }

  /* توست */
  var toastEl;
  function toast(msg) {
    if (!toastEl) { toastEl = el("div", "toast"); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add("show");
    clearTimeout(toastEl._t); toastEl._t = setTimeout(function () { toastEl.classList.remove("show"); }, 2200);
  }
})();
