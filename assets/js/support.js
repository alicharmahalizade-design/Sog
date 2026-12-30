/* چت پشتیبانی سوگ — پیام متنی و صوتی، دوطرفه.
   گفت‌وگو روی همین دستگاه نگه داشته می‌شود و اگر آدرس سرویس پشتیبانی تنظیم شده باشد
   (window.SOG_SUPPORT_API یا کلید sog:supportApi) پیام‌ها به همان‌جا ارسال و پاسخ‌ها
   از همان‌جا خوانده می‌شوند. */
(function () {
  "use strict";

  var KEY = "sog:chat";
  var FA = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  function toFa(n) { return String(n).replace(/[0-9]/g, function (d) { return FA[+d]; }); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  document.documentElement.classList.add("chat-html");  /* برای مرورگرهایی که :has ندارند */

  var log = document.getElementById("chatLog");
  var form = document.getElementById("chatBar");
  var input = document.getElementById("chatInput");
  var micBtn = document.getElementById("micBtn");
  var recBar = document.getElementById("recBar");
  var recTime = document.getElementById("recTime");
  var recCancel = document.getElementById("recCancel");
  var statusEl = document.getElementById("chatStatus");

  /* ---------- نگه‌داری گفت‌وگو ---------- */
  function read() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  function write(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); }
    catch (e) {
      /* اگر حافظه پر شد، صداهای قدیمی حذف می‌شوند تا متن‌ها بمانند */
      for (var i = 0; i < list.length && i < 40; i++) {
        if (list[i].audio) { delete list[i].audio; list[i].expired = true; }
        try { localStorage.setItem(KEY, JSON.stringify(list)); return; } catch (e2) {}
      }
    }
  }
  /* متن آماده از صفحه‌ی دیگر (مثل پرداخت اشتراک کسب‌وکار)؛ خود کاربر آن را می‌فرستد */
  try {
    var draft = sessionStorage.getItem("sog:supportDraft");
    if (draft) { sessionStorage.removeItem("sog:supportDraft"); setTimeout(function () { input.value = draft; input.dispatchEvent(new Event("input", { bubbles: true })); }, 0); }
  } catch (e) {}
  var msgs = read();

  function api() {
    if (window.SOG_SUPPORT_API) return window.SOG_SUPPORT_API;
    try { return localStorage.getItem("sog:supportApi") || ""; } catch (e) { return ""; }
  }

  function nowStamp() {
    var d = new Date();
    return toFa(d.getHours()) + ":" + toFa(d.getMinutes() < 10 ? "0" + d.getMinutes() : d.getMinutes());
  }

  /* ---------- رندر ---------- */
  function bubble(m) {
    var row = el("div", "msg-row " + (m.from === "me" ? "is-me" : "is-support"));
    var b = el("div", "bubble");

    if (m.audio) {
      b.classList.add("has-audio");
      var play = el("button", "voice-play", iconPlay());
      play.type = "button";
      var bar = el("span", "voice-bar", '<span class="voice-fill"></span>');
      var dur = el("span", "voice-dur", m.dur ? toFa(fmtDur(m.dur)) : "");
      var audio = new Audio(m.audio);
      var fill = bar.querySelector(".voice-fill");
      play.addEventListener("click", function () {
        if (audio.paused) { audio.play(); play.innerHTML = iconPause(); }
        else { audio.pause(); play.innerHTML = iconPlay(); }
      });
      audio.addEventListener("timeupdate", function () {
        if (audio.duration) fill.style.width = (audio.currentTime / audio.duration * 100) + "%";
        dur.textContent = toFa(fmtDur(Math.max(0, (audio.duration || m.dur || 0) - audio.currentTime)));
      });
      audio.addEventListener("ended", function () {
        play.innerHTML = iconPlay(); fill.style.width = "0%";
        dur.textContent = toFa(fmtDur(m.dur || 0));
      });
      b.appendChild(play); b.appendChild(bar); b.appendChild(dur);

      /* تبدیل صوت به متن (متنی که هنگام ضبط تشخیص داده شده) */
      var t2 = el("button", "voice-text-btn", "فا"); t2.type = "button";
      t2.title = "تبدیل صوت به متن";
      var out = el("div", "voice-text");
      out.hidden = true;
      if (m.transcript) out.textContent = m.transcript;
      t2.addEventListener("click", function () {
        if (!m.transcript) { toast("متنِ این پیام صوتی در دسترس نیست."); return; }
        out.hidden = !out.hidden;
        t2.classList.toggle("is-on", !out.hidden);
        log.scrollTop = log.scrollHeight;
      });
      b.appendChild(t2);
      b.appendChild(out);
    } else if (m.expired) {
      b.appendChild(el("span", "msg-text msg-faded", "پیام صوتی (برای آزاد شدن حافظه حذف شد)"));
    } else {
      b.appendChild(el("span", "msg-text", esc(m.text).replace(/\n/g, "<br>")));
      /* خواندن متن با صدا */
      var say = el("button", "say-btn", iconSpeaker() + '<span>خواندن</span>'); say.type = "button";
      say.addEventListener("click", function () { speak(m.text, say); });
      b.appendChild(say);
    }

    var meta = el("span", "msg-meta", esc(m.at || ""));
    if (m.from === "me") meta.insertAdjacentHTML("beforeend", m.sent ? ' <span class="msg-tick">✓✓</span>' : ' <span class="msg-tick one">✓</span>');
    b.appendChild(meta);
    row.appendChild(b);
    return row;
  }

  function fmtDur(sec) {
    sec = Math.round(sec || 0);
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ":" + (s < 10 ? "0" + s : s);
  }
  function iconSpeaker() { return SogIcon("sound", 15); }
  var speaking = null;
  function speak(text, btn) {
    if (!("speechSynthesis" in window)) { toast("خواندن متن در این مرورگر پشتیبانی نمی‌شود."); return; }
    if (speaking) {
      window.speechSynthesis.cancel();
      if (speaking.btn) speaking.btn.classList.remove("is-on");
      var same = speaking.btn === btn;
      speaking = null;
      if (same) return;
    }
    var u = new SpeechSynthesisUtterance(text);
    u.lang = "fa-IR"; u.rate = 1;
    var voices = window.speechSynthesis.getVoices() || [];
    for (var i = 0; i < voices.length; i++) {
      if (/fa|per/i.test(voices[i].lang)) { u.voice = voices[i]; break; }
    }
    u.onend = u.onerror = function () { btn.classList.remove("is-on"); speaking = null; };
    btn.classList.add("is-on");
    speaking = { btn: btn };
    window.speechSynthesis.speak(u);
  }

  function iconPlay() { return SogIcon("play", 18); }
  function iconPause() { return '' + SogIcon("pause", 18) + ''; }

  function paint() {
    log.innerHTML = "";
    if (!msgs.length) {
      log.appendChild(el("div", "chat-intro",
        '<strong>به پشتیبانی سوگ خوش آمدید</strong>' +
        '<p>سؤال یا مشکل‌تان را بنویسید یا پیام صوتی بفرستید؛ پشتیبان در ساعات کاری پاسخ می‌دهد.</p>'));
    }
    var lastDay = "";
    msgs.forEach(function (m) {
      if (m.day && m.day !== lastDay) { lastDay = m.day; log.appendChild(el("div", "chat-day", esc(m.day))); }
      log.appendChild(bubble(m));
    });
    log.scrollTop = log.scrollHeight;
  }

  function todayFa() {
    if (!window.SogUtil) return "";
    var t = SogUtil.todayJalali();
    return toFa(t.y) + "/" + toFa(t.m < 10 ? "0" + t.m : t.m) + "/" + toFa(t.d < 10 ? "0" + t.d : t.d);
  }

  function push(m) {
    m.id = "m" + Date.now() + Math.random().toString(36).slice(2, 6);
    m.at = nowStamp();
    m.day = todayFa();
    msgs.push(m);
    write(msgs);
    paint();
    if (m.from === "me") send(m);
  }

  /* ---------- ارسال به پشتیبان ---------- */
  /* ---------- Supabase ---------- */
  var DB = window.SogDB && SogDB.enabled ? SogDB : null;
  /* شناسه‌ی تصادفیِ گفت‌وگوی این دستگاه؛ فقط با آن پیام‌های همین گفت‌وگو خوانده می‌شود */
  function threadId() {
    var t = "";
    try { t = localStorage.getItem("sog:chatThread") || ""; } catch (e) {}
    if (t.length < 20) {
      var a = new Uint8Array(18);
      (window.crypto || window.msCrypto).getRandomValues(a);
      t = "t" + Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
      try { localStorage.setItem("sog:chatThread", t); } catch (e) {}
    }
    return t;
  }
  function lastServerId() {
    var n = 0;
    msgs.forEach(function (m) { if (m.sid && m.sid > n) n = m.sid; });
    return n;
  }

  function send(m) {
    if (DB) {
      var user = (window.SogStore && SogStore.getUser()) || {};
      var up = m.audio ? DB.upload(m.audio, "support").catch(function () { return null; }) : Promise.resolve(null);
      up.then(function (audioUrl) {
        return DB.insert("support_messages", {
          thread_id: threadId(), sender: "user",
          body: m.text || (m.transcript ? "🎤 " + m.transcript : (m.audio ? "🎤 پیام صوتی" : "")),
          audio_url: audioUrl, user_name: user.name || null, user_phone: user.phone || null
        });
      }).then(function () {
        m.sent = true; write(msgs); paint();
        statusEl.textContent = "";
      }).catch(function () {
        statusEl.textContent = "پیام ارسال نشد؛ اتصال اینترنت را بررسی کنید";
      });
      return;
    }
    var url = api();
    if (!url) { statusEl.textContent = "پیام شما ثبت شد؛ پشتیبان پس از اتصال سرویس پاسخ می‌دهد"; return; }
    var user = (window.SogStore && SogStore.getUser()) || {};
    fetch(url.replace(/\/$/, "") + "/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: m.id, text: m.text || "", audio: m.audio || "", dur: m.dur || 0,
        user: { name: user.name || "", phone: user.phone || "" }
      })
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function () {
      m.sent = true; write(msgs); paint();
    }).catch(function () {});
  }

  /* پاسخ‌های پشتیبان: هر ۱۰ ثانیه از سرویس خوانده می‌شوند */
  function poll() {
    if (DB) {
      DB.rpc("get_thread", { p_thread: threadId(), p_after: lastServerId() }).then(function (rows) {
        var changed = false;
        (rows || []).forEach(function (x) {
          if (msgs.some(function (m) { return m.sid === x.id; })) return;
          if (x.sender !== "support") {
            /* پیام خودِ کاربر: فقط شناسه‌ی سرور را برای ادامه‌ی خواندن نگه می‌داریم */
            var own = msgs.filter(function (m) { return m.from === "me" && m.sent && !m.sid; })[0];
            if (own) { own.sid = x.id; changed = true; }
            return;
          }
          var d = new Date(x.created_at);
          msgs.push({ id: "s" + x.id, sid: x.id, from: "support", text: x.body || "", audio: x.audio_url || "",
                      at: toFa(d.getHours()) + ":" + toFa(("0" + d.getMinutes()).slice(-2)), day: todayFa() });
          changed = true;
        });
        if (changed) { write(msgs); paint(); }
      }).catch(function () {});
      return;
    }
    var url = api();
    if (!url) return;
    var since = msgs.length ? msgs[msgs.length - 1].id : "";
    fetch(url.replace(/\/$/, "") + "/replies?since=" + encodeURIComponent(since))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.messages || !d.messages.length) return;
        d.messages.forEach(function (x) {
          if (msgs.some(function (m) { return m.id === x.id; })) return;
          msgs.push({ id: x.id, from: "support", text: x.text || "", audio: x.audio || "", dur: x.dur || 0, at: x.at || nowStamp(), day: x.day || todayFa() });
        });
        write(msgs); paint();
      }).catch(function () {});
  }
  setInterval(poll, 10000);
  poll();

  /* ---------- ارسال متن ---------- */
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var t = input.value.trim();
    if (!t) return;
    push({ from: "me", text: t });
    input.value = ""; input.style.height = "auto";
    chatDraft.clear();
  });
  /* پیام نوشته‌شده ولی نفرستاده می‌ماند */
  var chatDraft = SogUtil.autosave("chat", { text: input }, {
    after: function () { setTimeout(function () { input.style.height = "auto"; input.style.height = Math.min(120, input.scrollHeight) + "px"; }, 0); }
  });
  input.addEventListener("input", function () {
    input.style.height = "auto";
    input.style.height = Math.min(120, input.scrollHeight) + "px";
  });
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.dispatchEvent(new Event("submit")); }
  });

  /* ---------- پیام صوتی ---------- */
  var rec = null, chunks = [], startAt = 0, timer = null, cancelled = false;
  var sr = null, srText = "";
  var MAX_MS = 120000;   /* حداکثر دو دقیقه */

  function stopTimer() { clearInterval(timer); timer = null; }

  function startRec() {
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      toast("ضبط صدا در این مرورگر پشتیبانی نمی‌شود.");
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      cancelled = false; chunks = [];
      rec = new MediaRecorder(stream);
      rec.addEventListener("dataavailable", function (e) { if (e.data && e.data.size) chunks.push(e.data); });
      rec.addEventListener("stop", function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        if (sr) { try { sr.stop(); } catch (e) {} }
        stopTimer(); recBar.hidden = true; micBtn.classList.remove("is-rec");
        var sec = Math.round((Date.now() - startAt) / 1000);
        if (cancelled || !chunks.length || sec < 1) return;
        var blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        var fr = new FileReader();
        var caught = srText;
        fr.onload = function () { push({ from: "me", audio: fr.result, dur: sec, transcript: caught }); };
        fr.readAsDataURL(blob);
      });
      /* هم‌زمان با ضبط، گفتار به متن تبدیل می‌شود تا بعداً با دکمه‌ی «فا» دیده شود */
      srText = "";
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SR) {
        try {
          sr = new SR();
          sr.lang = "fa-IR"; sr.continuous = true; sr.interimResults = false;
          sr.addEventListener("result", function (ev) {
            for (var i = ev.resultIndex; i < ev.results.length; i++) {
              if (ev.results[i].isFinal) srText += (srText ? " " : "") + ev.results[i][0].transcript;
            }
          });
          sr.start();
        } catch (e) { sr = null; }
      }

      rec.start();
      startAt = Date.now();
      recBar.hidden = false; micBtn.classList.add("is-rec");
      recTime.textContent = toFa("0:00");
      timer = setInterval(function () {
        var s = Math.round((Date.now() - startAt) / 1000);
        recTime.textContent = toFa(fmtDur(s));
        if (Date.now() - startAt >= MAX_MS) stopRec();
      }, 250);
    }).catch(function () {
      toast("اجازه‌ی دسترسی به میکروفون داده نشد.");
    });
  }
  function stopRec() { if (rec && rec.state !== "inactive") rec.stop(); }

  micBtn.addEventListener("click", function () {
    if (rec && rec.state === "recording") stopRec(); else startRec();
  });
  recCancel.addEventListener("click", function () { cancelled = true; stopRec(); });

  /* ---------- توست ---------- */
  function toast(msg) {
    var t = el("div", "sog-toast", esc(msg));
    document.body.appendChild(t);
    requestAnimationFrame(function () { t.classList.add("is-in"); });
    setTimeout(function () { t.classList.remove("is-in"); setTimeout(function () { if (t.parentNode) t.remove(); }, 300); }, 2600);
  }

  paint();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("service-worker.js", { updateViaCache: "none" }).catch(function () {});
    });
  }
})();
