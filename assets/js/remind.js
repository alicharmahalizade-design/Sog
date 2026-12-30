/* یادآوری مراسم: کاربر خودش می‌گوید چقدر قبل خبر شود (۲ ساعت، ۵ ساعت، یک روز…).
   SogRemind.open(مراسم, گزینه‌ها) کشوی انتخاب را باز می‌کند؛ با تأیید، یادآوری در «حساب من ← اعلان»
   می‌نشیند و فایل تقویم با همان فاصله به گوشی داده می‌شود (سایت خودش اعلان نمی‌فرستد).
   مراسم: { key, id, name, photo, title, date, time, place } — date با عدد (۱۴۰۵/۱۱/۰۱) یا نام ماه */
(function (g) {
  "use strict";
  var HOUR = 60, DAY = 1440, WEEK = 10080, LAST_KEY = "sog:remindLead", OLD_LEAD = 3 * HOUR;
  var LEADS = [HOUR, 2 * HOUR, 5 * HOUR, 12 * HOUR, DAY, 2 * DAY, 3 * DAY, WEEK];
  var MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  function fa(s) { return String(s).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }); }
  function en(s) { return SogUtil.toEn(String(s == null ? "" : s)); }
  function p2(n) { return (n < 10 ? "0" : "") + n; }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  /* زمان شروع مراسم؛ اگر ساعتش اعلام نشده باشد ۹ صبح حساب می‌شود */
  function startOf(ev) {
    var t = en(ev.date), q = t.split("/").map(Number), y, m, d;
    if (q.length === 3 && q[0] && q[1] && q[2]) { y = q[0]; m = q[1]; d = q[2]; }
    else {
      y = +(t.match(/\b1[34]\d{2}\b/) || [])[0]; d = +(t.match(/\b[0-3]?\d\b/) || [])[0];
      MONTHS.forEach(function (n, i) { if (t.indexOf(n) !== -1) m = i + 1; });
    }
    if (!y || !m || !d) return null;
    var c = /(\d{1,2}):(\d{2})/.exec(en(ev.time)), r = SogUtil.jalaliToGregorian(y, m, d);
    return new Date(r.y, r.m - 1, r.d, c ? +c[1] : 9, c ? +c[2] : 0, 0, 0);
  }
  function hasTime(ev) { return /\d{1,2}:\d{2}/.test(en(ev.time)); }
  function span(min) {
    if (min % WEEK === 0) return fa(min / WEEK) + " هفته";
    return min % DAY === 0 ? fa(min / DAY) + " روز" : fa(min / HOUR) + " ساعت";
  }
  function label(min) { return span(min || OLD_LEAD) + " قبل"; }   /* یادآوری‌های قدیمی ۳ ساعت قبل بودند */
  function alarmText(at) {
    var j = SogUtil.gregorianToJalali(at.getFullYear(), at.getMonth() + 1, at.getDate());
    return SogUtil.jalaliWeekday(j.y, j.m, j.d) + " " + fa(j.d) + " " + MONTHS[j.m - 1] + "، ساعت " + fa(p2(at.getHours()) + ":" + p2(at.getMinutes()));
  }
  function saved(key) { var r = SogStore.getReminders()[key]; return r && r.on ? r : null; }

  function saveIcs(ev, min) {
    var s = startOf(ev), e = new Date(s.getTime() + 2 * 36e5);
    function stamp(d) { return d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + "T" + p2(d.getHours()) + p2(d.getMinutes()) + "00"; }
    function txt(v) { return String(v || "").replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, " "); }
    var title = txt(ev.title + " — " + ev.name);
    var ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Sog//fa", "METHOD:PUBLISH", "BEGIN:VEVENT",
      "UID:sog-" + encodeURIComponent(ev.key) + "@sog",
      "DTSTAMP:" + new Date().toISOString().replace(/[-:]|\.\d+/g, ""),
      "SEQUENCE:" + Math.floor(Date.now() / 1000 - 17e8),   /* تغییر فاصله، همان رویداد را به‌روز می‌کند */
      "DTSTART:" + stamp(s), "DTEND:" + stamp(e), "SUMMARY:" + title, "LOCATION:" + txt(ev.place),
      "BEGIN:VALARM", "TRIGGER:-" + (min % DAY === 0 ? "P" + min / DAY + "D" : "PT" + min / HOUR + "H"),
      "ACTION:DISPLAY", "DESCRIPTION:" + title, "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    a.download = "sog-yadavari.ics"; a.click();
  }

  /* opts.toast: پیام کوتاه صفحه — opts.done(روشن؟, دقیقه): بعد از بسته شدن کشو، با هر نتیجه‌ای */
  function open(ev, opts) {
    opts = opts || {};
    var toast = opts.toast || function () {};
    var start = startOf(ev);
    if (!start) { toast("تاریخ این مراسم مشخص نیست."); return; }
    var cur = saved(ev.key), left = (start.getTime() - Date.now()) / 6e4;
    function fits(min) { return min < left; }
    var max = LEADS.filter(fits).pop() || 0;
    var last = 0; try { last = +localStorage.getItem(LAST_KEY) || 0; } catch (e) {}
    var pick = cur ? cur.before || OLD_LEAD : (hasTime(ev) ? last || 2 * HOUR : Math.max(last, DAY));
    if (!fits(pick)) pick = max;
    var custom = pick && LEADS.indexOf(pick) === -1, unit = custom && pick % DAY ? HOUR : (custom ? DAY : HOUR), num = custom ? pick / unit : 3;

    var back = document.createElement("div"), sheet = document.createElement("div");
    back.className = "sheet-backdrop lead-back"; sheet.className = "notify-sheet pop-sheet lead-sheet";
    sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true"); sheet.setAttribute("aria-label", "زمان یادآوری");
    sheet.innerHTML =
      '<div class="pop-bar"><button type="button" class="pop-x" aria-label="بستن">' + SogIcon("close", 22) + '</button><i class="pop-handle" aria-hidden="true"></i></div>' +
      '<h3 class="lead-title">چقدر قبل خبرتان کنیم؟</h3>' +
      '<p class="lead-sub">' + esc(ev.title) + " " + esc(ev.name) + "</p>" +
      '<div class="lead-grid" role="radiogroup" aria-label="فاصله تا مراسم">' +
        LEADS.map(function (m) { return '<button type="button" role="radio" class="lead-opt" data-min="' + m + '"' + (fits(m) ? "" : " disabled") + "><b>" + span(m) + "</b><small>قبل</small></button>"; }).join("") +
        '<button type="button" role="radio" class="lead-opt" data-min="custom"' + (max ? "" : " disabled") + "><b>دلخواه</b><small>خودم می‌نویسم</small></button></div>" +
      '<div class="lead-custom"><div class="lead-step"><button type="button" data-d="1" aria-label="بیشتر">+</button><output></output><button type="button" data-d="-1" aria-label="کمتر">−</button></div>' +
        '<div class="lead-unit"><button type="button" data-u="' + HOUR + '">ساعت قبل</button><button type="button" data-u="' + DAY + '">روز قبل</button></div></div>' +
      '<p class="lead-when" role="status"></p>' +
      '<button type="button" class="pop-main lead-ok">' + (cur ? "ذخیره زمان تازه" : "یادآوری کن") + "</button>" +
      (cur ? '<button type="button" class="lead-off">خاموش کردن یادآوری</button>' : "") +
      '<p class="lead-hint">بعد از تأیید، پنجره‌ی تقویم گوشی باز می‌شود؛ «افزودن» را بزنید تا سر وقت خبرتان کند.</p>';

    var ok = sheet.querySelector(".lead-ok"), when = sheet.querySelector(".lead-when");
    function value() { return custom ? num * unit : pick; }
    function paint() {
      var v = value(), good = !!v && fits(v);
      [].forEach.call(sheet.querySelectorAll(".lead-opt"), function (b) {
        var on = custom ? b.dataset.min === "custom" : +b.dataset.min === pick;
        b.classList.toggle("is-on", on); b.setAttribute("aria-checked", on ? "true" : "false");
      });
      sheet.querySelector(".lead-custom").hidden = !custom;
      sheet.querySelector("output").textContent = fa(num);
      [].forEach.call(sheet.querySelectorAll("[data-u]"), function (b) { b.classList.toggle("is-on", +b.dataset.u === unit); });
      ok.disabled = !good;
      when.classList.toggle("is-bad", !good);
      when.innerHTML = good
        ? "<span>زمان یادآوری</span><b>" + alarmText(new Date(start.getTime() - v * 6e4)) + "</b>" +
          (hasTime(ev) ? "" : "<small>ساعت مراسم اعلام نشده؛ از ساعت ۹ صبح همان روز حساب شده است.</small>")
        : (left <= 0 ? "زمان این مراسم گذشته است." : (max ? "این زمان گذشته است؛ فاصله‌ی کمتری انتخاب کنید." : "کمتر از یک ساعت تا مراسم مانده است."));
    }
    sheet.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.min) { custom = b.dataset.min === "custom"; if (!custom) pick = +b.dataset.min; }
      else if (b.dataset.d) num = Math.min(unit === DAY ? 30 : 72, Math.max(1, num + +b.dataset.d));
      else if (b.dataset.u) { unit = +b.dataset.u; num = Math.min(unit === DAY ? 30 : 72, num); }
      else return;
      paint();
    });

    /* دکمه‌ی برگشت گوشی فقط همین کشو را می‌بندد */
    var closed = false, overflow = document.body.style.overflow;
    function close(viaPop) {
      if (closed) return; closed = true;
      window.removeEventListener("popstate", onPop); window.removeEventListener("keydown", onKey, true);
      if (viaPop !== true && (history.state || {}).lead) history.back();
      sheet.classList.remove("is-in"); back.classList.remove("is-in");
      setTimeout(function () { sheet.remove(); back.remove(); }, 220);
      document.body.style.overflow = overflow;
      var r = saved(ev.key);
      if (opts.done) opts.done(!!r, r ? r.before || OLD_LEAD : 0);
    }
    function onPop() { close(true); }
    function onKey(e) { if (e.key === "Escape") { e.stopPropagation(); close(); } }
    ok.addEventListener("click", function () {
      var v = value();
      SogStore.addReminder({ key: ev.key, id: ev.id, name: ev.name, photo: ev.photo, title: ev.title, date: ev.date, time: ev.time, place: ev.place, before: v });
      try { localStorage.setItem(LAST_KEY, v); } catch (e) {}
      saveIcs(ev, v);
      close();
      toast("یادآوری برای " + label(v) + " از مراسم ثبت شد.");
    });
    if (cur) sheet.querySelector(".lead-off").addEventListener("click", function () {
      SogStore.removeReminder(ev.key); close();
      toast("یادآوری خاموش شد؛ اگر به تقویم گوشی اضافه کرده‌اید، از آنجا هم حذفش کنید.");
    });
    sheet.querySelector(".pop-x").addEventListener("click", close);
    back.addEventListener("click", close);
    paint();
    document.body.appendChild(back); document.body.appendChild(sheet);
    document.body.style.overflow = "hidden";
    history.pushState({ lead: 1 }, ""); window.addEventListener("popstate", onPop); window.addEventListener("keydown", onKey, true);
    requestAnimationFrame(function () { sheet.classList.add("is-in"); back.classList.add("is-in"); });
  }

  g.SogRemind = { open: open, label: label, saved: saved };
})(window);
