/* سوگ — شهرهای انتخابی کاربر، مشترک بین «آگهی‌ها» و «کسب‌وکار».
   انتخاب در sog:selCities می‌ماند؛ هر دو صفحه همان را می‌خوانند و با همین صفحه عوض می‌کنند.
   SogCity.open({ multi, slugFor, onChange(list), toast }) ، SogCity.matches(sel, item) ، SogCity.label(list) */
(function () {
  "use strict";
  function el(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function toFa(n) { return String(n).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); }
  function esc(v) { return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function normalize(v) {
    return String(v == null ? "" : v)
      .replace(/[يﻯﻰ]/g, "ی").replace(/[كﻙ]/g, "ک")
      .replace(/[\u200c\u200f\u200e]/g, " ").replace(/\s+/g, " ").trim();
  }
  function selKey(sel) { return (sel.isProvince ? "p:" : "c:") + normalize(sel.name || sel.slug || ""); }

  /* شهر یا کل استانِ انتخاب‌شده با این آگهی / کسب‌وکار می‌خواند؟ */
  function matches(sel, item) {
    if (!sel) return false;
    if (sel.isProvince) {
      return (sel.cities || []).some(function (n) { return normalize(n) === normalize(item.city || ""); });
    }
    if (sel.slug && item.city_slug && sel.slug === item.city_slug) return true;
    return normalize(sel.name || "") === normalize(item.city || "");
  }
  /* برچسب دکمه‌ی شهر در هدر: نام شهر یا «n شهر» */
  function label(list) {
    if (!list.length) return "کل ایران";
    return list.length === 1 ? list[0].name : toFa(list.length) + " شهر";
  }

  function openPicker(opts) {
    opts = opts || {};
    var citySlugFor = opts.slugFor;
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
    (SogStore.getMyCities() || []).forEach(function (c) { picked[selKey(c)] = c; });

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
      SogStore.setSelCities(list);
      SogStore.setCityPicked();
      opts.onChange(list.slice());
    }

    /* اگر کاربر چیزی انتخاب نکند، پیش‌فرض «کل ایران» می‌ماند */
    function useAllIran() {
      SogStore.setSelCities([]);
      SogStore.setCityPicked();
      opts.onChange([]);
      close();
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
        if (opts.toast) opts.toast("ترتیب شهرها ذخیره شد");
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

  window.SogCity = { open: openPicker, matches: matches, label: label, key: selKey };
})();
