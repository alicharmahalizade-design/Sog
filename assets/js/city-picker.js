/* سوگ — شهرها و روستاهای انتخابی کاربر، مشترک بین «آگهی‌ها» و «کسب‌وکار».
   انتخاب در sog:selCities می‌ماند؛ هر دو صفحه همان را می‌خوانند و با همین صفحه عوض می‌کنند.
   SogCity.open({ multi, slugFor, onChange(list), toast }) ، SogCity.matches(sel, item) ، SogCity.label(list)
   opts.form: انتخاب برای یک فرم؛ فقط شهر، بدون دست زدن به شهرهای کاربر. initial: فهرست فعلی، max: سقف تعداد، title، sub
   انتخاب: { slug, name, province } شهر ، { isProvince, name, cities } کل استان ،
   { village, name, county, province, cities } روستا (cities: شهرهای همان شهرستان). فهرست روستاها از place-picker.js */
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
  function selKey(sel) {
    if (sel.village) return "v:" + normalize([sel.province, sel.county, sel.name].join("/"));
    return (sel.isProvince ? "p:" : "c:") + normalize(sel.name || sel.slug || "");
  }
  /* نام کامل برای نمایش؛ full: شهرستان روستا هم بیاید */
  function nameOf(c, full) {
    if (c.village) return "روستای " + c.name + (full ? " (" + c.county + ")" : "");
    return (c.isProvince ? "استان " : "") + c.name;
  }
  function countText(list) {
    return toFa(list.length) + (list.some(function (c) { return c.village; }) ? " مکان" : " شهر");
  }

  /* شهر، روستا یا کل استانِ انتخاب‌شده با این آگهی می‌خواند؟ (شهرِ آگهیِ روستا، نام شهرستان است) */
  function matches(sel, item) {
    if (!sel) return false;
    if (sel.village) return normalize(sel.name) === normalize(item.village || "") && normalize(sel.county) === normalize(item.city || "");
    if (sel.isProvince) {
      return (sel.cities || []).some(function (n) { return normalize(n) === normalize(item.city || ""); });
    }
    if (sel.slug && item.city_slug && sel.slug === item.city_slug) return true;
    return normalize(sel.name || "") === normalize(item.city || "");
  }
  /* کسب‌وکار می‌تواند چند شهر داشته باشد (cities). روستا ندارد: برای روستا، کسب‌وکارهای شهرستان خودش می‌آید */
  function serves(sel, biz) {
    if (biz.cities && biz.cities.length) return biz.cities.some(function (c) { return servesOne(sel, { city: c.name, city_slug: c.slug }); });
    return servesOne(sel, biz);
  }
  function servesOne(sel, biz) {
    if (!sel || !sel.village) return matches(sel, biz);
    var n = normalize(biz.city || "");
    return !!n && [sel.county].concat(sel.cities || []).some(function (c) { return normalize(c) === n; });
  }
  /* برچسب دکمه‌ی شهر در هدر: نام شهر یا «n شهر» */
  function label(list) {
    if (!list.length) return "کل ایران";
    return list.length === 1 ? list[0].name : countText(list);
  }

  function openPicker(opts) {
    opts = opts || {};
    var citySlugFor = opts.slugFor;
    var wrap = el("div", "city-onboard");
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-label", "انتخاب شهر و روستا");

    var head = el("div", "cob-head");
    head.innerHTML =
      '<h1>' + esc(opts.title || (opts.multi ? "انتخاب شهر و روستا" : "شهر یا روستای شما")) + '</h1>' +
      '<p>' + esc(opts.sub || "چند شهر و روستا یا کل یک استان را انتخاب کنید.") + '</p>';

    var search = el("div", "cob-search");
    search.innerHTML = SogIcon("search", 20).replace("<svg ", '<svg class="search-icon" ');
    var input = document.createElement("input");
    input.type = "search"; input.placeholder = opts.form ? "جستجوی شهر یا استان…" : "جستجوی شهر، روستا یا استان…";
    input.setAttribute("aria-label", "جستجوی شهر، روستا یا استان");
    search.appendChild(input);

    /* انتخاب‌شده‌ها بالای فهرست، برای حذف سریع */
    var selBox = el("div", "cob-selected");
    selBox.hidden = true;

    var body = el("div", "cob-body");
    body.appendChild(el("p", "cob-loading", "در حال بارگذاری فهرست شهرها…"));

    /* انتخاب‌های همین صفحه (از انتخاب فعلی کاربر شروع می‌شود) */
    var picked = {};
    (opts.form ? opts.initial || [] : SogStore.getMyCities() || []).forEach(function (c) { picked[selKey(c)] = c; });

    var confirm = el("button", "cob-confirm", "تأیید");
    confirm.type = "button";
    function refreshConfirm() {
      var list = Object.keys(picked).map(function (k) { return picked[k]; });
      var t = list.length ? "تأیید " + countText(list) + (list.length > 1 ? " انتخابی" : "") : opts.form ? "شهر را انتخاب کنید" : "نمایش کل ایران";
      confirm.disabled = !!opts.form && !list.length;
      confirm.textContent = t;
      var v = wrap.querySelector(".cob-vil .cob-confirm"); if (v) v.textContent = t;
    }
    confirm.addEventListener("click", function () {
      var list = Object.keys(picked).map(function (k) { return picked[k]; });
      applyPicked(list);
      close();
    });

    function applyPicked(list) {
      if (opts.form) { opts.onChange(list.slice()); return; }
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

    var skip = el("button", "cob-skip", opts.form ? "انصراف" : "کل ایران");
    skip.type = "button";
    skip.addEventListener("click", function () { if (opts.form) close(); else useAllIran(); });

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
      else {
        if (opts.max === 1) {
          picked = {};
          Array.prototype.forEach.call(body.querySelectorAll(".is-on"), function (n) { n.classList.remove("is-on"); });
        } else if (opts.max && Object.keys(picked).length >= opts.max) { if (opts.full) opts.full(); return; }
        picked[k] = sel; if (node) node.classList.add("is-on");
      }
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
      if (keys.length > 1 && !opts.form) {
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
        chip.innerHTML = "<span>" + esc(c.village ? nameOf(c) : c.name) + (c.isProvince ? " (کل استان)" : "") + "</span><span class=\"cob-sel-x\">×</span>";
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
          row.appendChild(el("span", "co-name", esc(c.village ? nameOf(c) : c.name) + (c.isProvince || c.village ? " <small>(" + (c.village ? esc(c.county) : "کل استان") + ")</small>" : "")));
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
        return selChip({ slug: citySlugFor(name), name: name, province: prov || "" }, prov && opts.showProv ? prov : "");
      }
      function villageChip(v, sub) {
        return selChip({
          slug: "v-" + encodeURIComponent([v.province, v.county, v.name].join("-")).replace(/%/g, ""),
          name: v.name, village: true, county: v.county, province: v.province, cities: v.cities
        }, sub);
      }
      function selChip(sel, sub) {
        var b = el("button", "cob-city" + (picked[selKey(sel)] ? " is-on" : ""));
        b.type = "button";
        b.dataset.key = selKey(sel);
        b.innerHTML = '<span class="cob-tick">' + SogIcon("check", 13, 2.4) + '</span>' +
          "<span class=\"cob-cname\">" + esc(sel.name) + "</span>" +
          (sub ? '<span class="cob-prov">' + esc(sub) + "</span>" : "");
        b.addEventListener("click", function () { toggle(sel, b); });
        return b;
      }

      /* ---- روستاها ---- */
      var nq = SogPlacePicker.norm;
      /* نام روستا، تنها یا همراه شهرستان («حسین آباد رامهرمز»). کامل‌ترین تطبیق اول */
      function findVillages(all, text) {
        var q = nq(text), words = String(text).trim().split(/\s+/).map(nq).filter(Boolean), hits = [];
        all.forEach(function (v) {
          var i = v.q.indexOf(q), s;
          if (i !== -1) s = v.q === q ? 0 : i === 0 ? 1 : 2;
          else if (words.length > 1 && v.q.indexOf(words[0]) === 0 && words.every(function (w) { return v.hay.indexOf(w) !== -1; })) s = 1;
          else return;
          hits.push([s, v.name.length, v]);
        });
        return hits.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || a[2].name.localeCompare(b[2].name, "fa"); });
      }
      function villageHits(box, all, text, sub) {
        var hits = findVillages(all, text);
        hits.slice(0, 60).forEach(function (h) { box.appendChild(villageChip(h[2], sub(h[2]))); });
        if (hits.length > 60) box.appendChild(el("p", "cob-note", "روستاهای هم‌نام زیاد است؛ نام شهرستان را هم بنویسید."));
        return hits.length;
      }
      var searchNo = 0, timer = null;
      function searchVillages(text, anyCity) {
        var no = ++searchNo;
        clearTimeout(timer);
        if (nq(text).length < 2) { if (!anyCity) body.appendChild(el("p", "cob-empty", "شهری با این نام پیدا نشد.")); return; }
        var wait = el("p", "cob-empty", "در حال جستجوی روستاها…");
        body.appendChild(wait);
        /* فهرست کامل روستاها فقط با اولین جستجو و پس از مکث کاربر گرفته می‌شود */
        timer = setTimeout(function () {
          SogPlacePicker.provinces().then(function (ps) { return Promise.all(ps.map(SogPlacePicker.villagesOf)); }).then(function (parts) {
            if (no !== searchNo) return;
            var box = el("div", "cob-cities");
            var n = villageHits(box, [].concat.apply([], parts), text, function (v) { return v.county + "، " + v.province; });
            if (n) { wait.replaceWith(el("h2", "cob-group", "روستاها")); body.appendChild(box); }
            else if (anyCity) wait.remove();
            else wait.textContent = "شهر یا روستایی با این نام پیدا نشد.";
          }).catch(function () { if (no === searchNo) wait.textContent = "فهرست روستاها بارگذاری نشد؛ اینترنت را بررسی کنید."; });
        }, 350);
      }
      /* روستاهای یک استان به تفکیک شهرستان */
      function openVillages(prov) {
        var pane = el("div", "cob-order cob-vil");
        pane.innerHTML = '<div class="co-head"><h3>روستاهای ' + esc(prov) + "</h3><p>شهرستان را باز کنید یا نام روستا را بنویسید.</p></div>" +
          '<div class="cob-search">' + SogIcon("search", 20).replace("<svg ", '<svg class="search-icon" ') + '<input type="search" placeholder="جستجوی روستا در ' + esc(prov) + '…" aria-label="جستجوی روستا"></div>' +
          '<div class="cob-body"><p class="cob-loading">در حال بارگذاری روستاها…</p></div>' +
          '<div class="cob-foot"><button type="button" class="cob-skip">بازگشت</button><button type="button" class="cob-confirm"></button></div>';
        var list = pane.querySelector(".cob-body"), inp = pane.querySelector("input");
        pane.querySelector(".cob-skip").addEventListener("click", function () { pane.remove(); });
        pane.querySelector(".cob-confirm").addEventListener("click", function () { confirm.click(); });
        wrap.appendChild(pane); refreshConfirm();
        SogPlacePicker.provinces().then(function (ps) {
          return SogPlacePicker.villagesOf(ps.filter(function (p) { return nq(p[1]) === nq(prov); })[0]);
        }).then(function (all) {
          var counties = {};
          all.forEach(function (v) { (counties[v.county] = counties[v.county] || []).push(v); });
          function paintPane() {
            list.innerHTML = ""; list.scrollTop = 0;
            if (nq(inp.value)) {
              var box = el("div", "cob-cities");
              if (villageHits(box, all, inp.value, function (v) { return v.county; })) list.appendChild(box);
              else list.appendChild(el("p", "cob-empty", "روستایی با این نام پیدا نشد."));
              return;
            }
            Object.keys(counties).sort(function (a, b) { return a.localeCompare(b, "fa"); }).forEach(function (c) {
              list.appendChild(accordion(c, counties[c].length, null, function (sub) {
                counties[c].slice().sort(function (a, b) { return a.name.localeCompare(b.name, "fa"); })
                  .forEach(function (v) { sub.appendChild(villageChip(v)); });
              }));
            });
          }
          inp.addEventListener("input", paintPane); paintPane();
        }).catch(function () { list.innerHTML = '<p class="cob-empty">فهرست روستاها بارگذاری نشد؛ اینترنت را بررسی کنید.</p>'; });
      }

      /* ردیف بازشو؛ محتوا با اولین باز شدن ساخته می‌شود */
      function accordion(name, count, extra, fill) {
        var item = el("div", "cob-item"), sub = el("div", "cob-sub"), h = el("button", "cob-head-row");
        h.type = "button"; h.setAttribute("aria-expanded", "false");
        h.innerHTML = '<span class="cob-name">' + esc(name) + '</span><span class="cob-count">' + toFa(count) + '</span>' +
          '<span class="cob-chev">' + SogIcon("chevron", 20) + "</span>";
        if (extra) h.insertBefore(extra, h.querySelector(".cob-chev"));
        h.addEventListener("click", function () {
          if (!sub.firstChild) fill(sub);
          h.setAttribute("aria-expanded", item.classList.toggle("is-open") ? "true" : "false");
        });
        item.appendChild(h); item.appendChild(sub);
        return item;
      }

      function paint(q) {
        body.innerHTML = "";
        searchNo++; clearTimeout(timer);
        var term = normalize(q || "");

        if (term) {
          var hits = [];
          names.forEach(function (p) {
            (provinces[p] || []).forEach(function (c) {
              if (nq(c).indexOf(nq(term)) !== -1 || nq(p).indexOf(nq(term)) !== -1) hits.push({ city: c, prov: p });
            });
          });
          var listBox = el("div", "cob-cities");
          hits.slice(0, 80).forEach(function (h) {
            opts.showProv = true;
            listBox.appendChild(cityChip(h.city, h.prov));
          });
          if (hits.length) body.appendChild(listBox);
          if (!opts.form) searchVillages(q, hits.length > 0);
          else if (!hits.length) body.appendChild(el("p", "cob-empty", "شهری با این نام پیدا نشد."));
          return;
        }

        opts.showProv = false;
        names.forEach(function (p) {
          var provSel = { slug: "p-" + citySlugFor(p), name: p, isProvince: true, cities: provinces[p] || [] };
          var all = el("span", "cob-all" + (picked[selKey(provSel)] ? " is-on" : ""), "کل استان");
          all.dataset.key = selKey(provSel);
          all.setAttribute("role", "button");
          all.addEventListener("click", function (e) {
            e.preventDefault(); e.stopPropagation();
            toggle(provSel, all);
          });
          body.appendChild(accordion(p, (provinces[p] || []).length, opts.form ? null : all, function (sub) {
            var vb = el("button", "cob-vil-open", "<span>روستاهای " + esc(p) + "</span>" + SogIcon("chevLeft", 16));
            vb.type = "button";
            vb.addEventListener("click", function () { openVillages(p); });
            if (!opts.form) sub.appendChild(vb);
            (provinces[p] || []).forEach(function (c) { sub.appendChild(cityChip(c, p)); });
          }));
        });
      }

      paint("");
      input.addEventListener("input", function () { paint(input.value); });
    }).catch(function () {
      body.innerHTML = "";
      body.appendChild(el("p", "cob-empty", "فهرست شهرها بارگذاری نشد؛ بعداً دوباره تلاش کنید."));
    });
  }

  window.SogCity = { open: openPicker, matches: matches, serves: serves, label: label, nameOf: nameOf, key: selKey };
})();
