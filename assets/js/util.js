/* ابزارهای مشترک سوگ */
(function (g) {
  "use strict";
  function toEn(s) { return String(s == null ? "" : s).replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); }); }

  // ساخت لینک واتساپ ایران: ۰۹۱۳… → 98913…
  function waLink(phone, text) {
    var n = toEn(phone).replace(/\D/g, "");
    if (n.charAt(0) === "0") n = "98" + n.slice(1);
    else if (n.slice(0, 2) !== "98") n = "98" + n;
    return "https://wa.me/" + n + (text ? "?text=" + encodeURIComponent(text) : "");
  }

  // نشان «همکار سوگ» یا «تأییدشده»
  var CHECK = SogIcon("check", 11);
  var GEM = '' + SogIcon("gem", 12) + '';
  function badge(b) {
    if (b.partner) return '<span class="sog-badge partner" title="همکار رسمی سوگ">' + GEM + ' همکار سوگ</span>';
    if (b.verified) return '<span class="verified" title="تأییدشده">' + CHECK + '</span>';
    return "";
  }

  /* ---------- تقویم شمسی ---------- */
  var J_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  var J_WEEKDAYS = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"]; // ایندکس = Date#getDay

  function gregorianToJalali(gy, gm, gd) {
    var gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    var jy = (gy <= 1600) ? 0 : 979;
    gy -= (gy <= 1600) ? 621 : 1600;
    var gy2 = (gm > 2) ? (gy + 1) : gy;
    var days = (365 * gy) + ((gy2 + 3) / 4 | 0) - ((gy2 + 99) / 100 | 0) + ((gy2 + 399) / 400 | 0) - 80 + gd + gdm[gm - 1];
    jy += 33 * (days / 12053 | 0); days %= 12053;
    jy += 4 * (days / 1461 | 0); days %= 1461;
    if (days > 365) { jy += ((days - 1) / 365 | 0); days = (days - 1) % 365; }
    var jm = (days < 186) ? 1 + (days / 31 | 0) : 7 + ((days - 186) / 30 | 0);
    var jd = 1 + ((days < 186) ? (days % 31) : ((days - 186) % 30));
    return { y: jy, m: jm, d: jd };
  }

  function jalaliToGregorian(jy, jm, jd) {
    var gy = (jy <= 979) ? 621 : 1600;
    jy -= (jy <= 979) ? 0 : 979;
    var days = (365 * jy) + ((jy / 33 | 0) * 8) + (((jy % 33) + 3) / 4 | 0) + 78 + jd +
      ((jm < 7) ? (jm - 1) * 31 : ((jm - 7) * 30) + 186);
    gy += 400 * (days / 146097 | 0); days %= 146097;
    if (days > 36524) { days--; gy += 100 * (days / 36524 | 0); days %= 36524; if (days >= 365) days++; }
    gy += 4 * (days / 1461 | 0); days %= 1461;
    if (days > 365) { gy += ((days - 1) / 365 | 0); days = (days - 1) % 365; }
    var gd = days + 1;
    var leap = (gy % 4 === 0 && gy % 100 !== 0) || (gy % 400 === 0);
    var ml = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    var gm = 0;
    while (gm < 12 && gd > ml[gm]) { gd -= ml[gm]; gm++; }
    return { y: gy, m: gm + 1, d: gd };
  }

  // تاریخ شمسی امروز
  function todayJalali() {
    var n = new Date();
    return gregorianToJalali(n.getFullYear(), n.getMonth() + 1, n.getDate());
  }

  // شمار روزهای یک ماه شمسی (اسفند کبیسه با رفت‌وبرگشت تبدیل سنجیده می‌شود)
  function jalaliMonthLength(jy, jm) {
    if (jm <= 6) return 31;
    if (jm <= 11) return 30;
    var g = jalaliToGregorian(jy, 12, 30);
    var back = gregorianToJalali(g.y, g.m, g.d);
    return (back.y === jy && back.m === 12 && back.d === 30) ? 30 : 29;
  }

  // نام روز هفته‌ی یک تاریخ شمسی
  function jalaliWeekday(jy, jm, jd) {
    var g = jalaliToGregorian(jy, jm, jd);
    return J_WEEKDAYS[new Date(g.y, g.m - 1, g.d).getDay()];
  }

  /* یک کلیکِ بعدی در کل صفحه خنثی می‌شود: پس از نگه‌داشتن، کلیکِ ناشی از
     رها کردن انگشت روی چیزی که تازه باز شده می‌نشیند. */
  function swallowNextClick() {
    function kill(e) { e.preventDefault(); e.stopPropagation(); done(); }
    function done() { document.removeEventListener("click", kill, true); clearTimeout(t); }
    document.addEventListener("click", kill, true);
    var t = setTimeout(done, 900);
  }

  /* نگه‌داشتن روی یک عنصر (حدود ۰٫۶ ثانیه) */
  function longPress(node, fn, ms) {
    var timer = null, fired = false, sx = 0, sy = 0;
    function at(e) { var t = (e.touches && e.touches[0]) || e; return { x: t.clientX || 0, y: t.clientY || 0 }; }
    function start(e) {
      if (timer) return;
      var p0 = at(e); sx = p0.x; sy = p0.y; fired = false;
      timer = setTimeout(function () {
        timer = null; fired = true;
        if (navigator.vibrate) { try { navigator.vibrate(12); } catch (e2) {} }
        swallowNextClick();
        fn();
      }, ms || 600);
    }
    function move(e) {
      if (!timer) return;
      var p1 = at(e);
      if (Math.abs(p1.x - sx) > 12 || Math.abs(p1.y - sy) > 12) stop();
    }
    function stop() { if (timer) { clearTimeout(timer); timer = null; } }

    node.addEventListener("pointerdown", start);
    node.addEventListener("touchstart", start, { passive: true });
    node.addEventListener("pointermove", move, { passive: true });
    node.addEventListener("touchmove", move, { passive: true });
    ["pointerup", "touchend", "touchcancel"].forEach(function (ev) { node.addEventListener(ev, stop); });
    /* pointercancel عمداً تایمر را لغو نمی‌کند؛ مرورگر موبایل با شروع ژست
       نگه‌داشتن همین را می‌فرستد. منوی لمسی هم همیشه جلویش گرفته می‌شود. */
    node.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    node.addEventListener("click", function (e) {
      if (fired) { e.preventDefault(); e.stopPropagation(); fired = false; }
    }, true);
  }

  /* دکمه‌ی ضربدر داخل فیلدهای متنی: با یک لمس کل متن پاک می‌شود.
     دیده‌شدنش با ‎:placeholder-shown‎ در CSS است، پس با پر شدن از راه کد هم درست می‌ماند.
     متن بلند اگر اشتباهی پاک شد، همان دکمه چند ثانیه «برگرداندن» می‌شود. */
  var X_SVG = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
  var UNDO_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M9 6L4 11l5 5M4 11h10a5 5 0 010 10h-2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function addClear(f) {
    if (f._clr || f.readOnly) return;
    f._clr = true;
    if (!f.placeholder) f.placeholder = " ";
    var area = f.tagName === "TEXTAREA";
    /* کادر متن شمارنده‌دار از قبل پوشش دارد */
    if (!f.parentNode.classList.contains("ta-wrap") && !f.parentNode.classList.contains("applicant-wrap")) {
      var w = document.createElement("span");
      w.className = "fc-wrap";
      f.parentNode.insertBefore(w, f); w.appendChild(f);
    }
    var b = document.createElement("button"), old = "", timer;
    b.type = "button"; b.className = "fc-x" + (area ? " is-area" : ""); b.tabIndex = -1;
    function face(undo) {
      clearTimeout(timer);
      b.classList.toggle("is-undo", undo);
      b.innerHTML = "<i>" + (undo ? UNDO_SVG : X_SVG) + "</i>";
      b.setAttribute("aria-label", undo ? "برگرداندن متن" : "پاک کردن");
    }
    function put(v) {
      f.value = v;
      f.dispatchEvent(new Event("input", { bubbles: true }));
      f.dispatchEvent(new Event("change", { bubbles: true }));
      f.focus();
    }
    face(false);
    f.addEventListener("input", function () { if (b.classList.contains("is-undo")) face(false); });
    /* فیلد فوکوسش را از دست ندهد تا کیبورد بالا و پایین نپرد */
    b.addEventListener("pointerdown", function (e) { e.preventDefault(); });
    b.addEventListener("mousedown", function (e) { e.preventDefault(); });
    b.addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation();
      if (b.classList.contains("is-undo")) { put(old); return; }
      old = f.value;
      put("");
      if (old.length > 40) { face(true); timer = setTimeout(function () { face(false); }, 6000); }
    });
    f.parentNode.insertBefore(b, f.nextSibling);
  }
  function clearable(root) {
    if (!root) return;
    function scan() {
      Array.prototype.forEach.call(root.querySelectorAll(
        "textarea, input:not([type]), input[type=text], input[type=tel], input[type=url], input[type=email], input[type=number]"), addClear);
    }
    scan();
    new MutationObserver(scan).observe(root, { childList: true, subtree: true });
  }

  /* ---------- ذخیره‌ی خودکار فرم‌های کوتاه ----------
     autosave(کلید, {نام: فیلد}, گزینه‌ها): هر تغییر روی همین دستگاه می‌ماند و دفعه‌ی بعد برمی‌گردد.
     پیش‌نویسِ هر حساب جداست و بعد از ۳۰ روز پاک می‌شود.
     گزینه‌ها: before (جای خط «پیش‌نویس ذخیره شد»)، get/set (حالت‌های غیر فیلد)، after (پس از بازگردانی) */
  var DRAFT_KEY = "sog:formDrafts", DRAFT_DAYS = 30;
  function readDrafts() {
    var m = {}; try { m = JSON.parse(localStorage.getItem(DRAFT_KEY)) || {}; } catch (e) {}
    var old = Date.now() - DRAFT_DAYS * 864e5;
    Object.keys(m).forEach(function (k) { if (!m[k] || !(m[k].at > old)) delete m[k]; });
    return m;
  }
  function writeDraft(key, v) {
    var m = readDrafts();
    if (v) m[key] = { v: v, at: Date.now() }; else delete m[key];
    try {
      if (Object.keys(m).length) localStorage.setItem(DRAFT_KEY, JSON.stringify(m)); else localStorage.removeItem(DRAFT_KEY);
      return true;
    } catch (e) { return false; }
  }
  function autosave(name, fields, opts) {
    opts = opts || {};
    var acc = ""; try { acc = (g.SogStore && SogStore.getActiveId && SogStore.getActiveId()) || ""; } catch (e) {}
    var key = name + "|" + acc, keys = Object.keys(fields), stopped = false, seen = false, note = null;
    function snap() {
      var o = opts.get ? opts.get() : {};
      keys.forEach(function (k) { o[k] = fields[k].value; });
      return o;
    }
    function put(o) {
      if (opts.set) opts.set(o);
      keys.forEach(function (k) { if (o[k] != null) fields[k].value = o[k]; });
      if (opts.after) opts.after();
    }
    function say(text) {
      if (!opts.before) return;
      if (!note) {
        note = document.createElement("p"); note.className = "as-note";
        note.innerHTML = '<span role="status"></span><button type="button">پاک کردن</button>';
        note.lastChild.addEventListener("click", function () { put(base); clear(); });
        opts.before.parentNode.insertBefore(note, opts.before);
      }
      note.hidden = !text;
      if (text && note.firstChild.textContent !== text) note.firstChild.textContent = text;
    }
    var base = snap(), baseJ = JSON.stringify(base), last = baseJ;
    var d = readDrafts()[key];
    if (d && d.v) { put(d.v); last = JSON.stringify(snap()); if (last !== baseJ) say("پیش‌نویس قبلی شما برگشت"); }
    function save() {
      if (stopped) return;
      var j = JSON.stringify(snap());
      if (j === last) return;
      last = j;
      if (j === baseJ) { writeDraft(key, null); say(""); }
      else if (writeDraft(key, JSON.parse(j))) say("پیش‌نویس ذخیره شد");
    }
    /* پس از ثبت موفق یا «پاک کردن»: مقدار فعلی مبنا می‌شود و پیش‌نویس می‌رود */
    function clear() { baseJ = last = JSON.stringify(snap()); writeDraft(key, null); say(""); }
    function stop() {
      save(); stopped = true; clearInterval(timer);
      document.removeEventListener("visibilitychange", save); window.removeEventListener("pagehide", save);
      keys.forEach(function (k) { fields[k].removeEventListener("input", save); fields[k].removeEventListener("change", save); });
    }
    keys.forEach(function (k) { fields[k].addEventListener("input", save); fields[k].addEventListener("change", save); });
    document.addEventListener("visibilitychange", save);
    window.addEventListener("pagehide", save);
    /* تغییرهای بدون رویداد (مثل متن آماده) را هم می‌گیرد؛ با بسته شدن فرم تمام می‌شود */
    var timer = setInterval(function () {
      var on = !keys.length || fields[keys[0]].isConnected;
      if (on) { seen = true; save(); } else if (seen) stop();
    }, 700);
    return { save: save, clear: clear, stop: stop };
  }

  g.SogUtil = {
    autosave: autosave,
    clearable: clearable,
    toEn: toEn, waLink: waLink, badge: badge,
    longPress: longPress,
    jMonths: J_MONTHS,
    gregorianToJalali: gregorianToJalali,
    jalaliToGregorian: jalaliToGregorian,
    todayJalali: todayJalali,
    jalaliMonthLength: jalaliMonthLength,
    jalaliWeekday: jalaliWeekday
  };
})(window);
