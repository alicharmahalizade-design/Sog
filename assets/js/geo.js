/* آدرس فارسی از روی موقعیت (OpenStreetMap / Nominatim، و در نبودش BigDataCloud).
   فقط وقتی کاربر خودش موقعیت یا لینک نقشه می‌دهد صدا زده می‌شود؛ جز مختصات چیزی فرستاده نمی‌شود. */
(function (g) {
  "use strict";
  function get(url) {
    var c = g.AbortController ? new AbortController() : null, t = setTimeout(function () { if (c) c.abort(); }, 9000);
    return fetch(url, c ? { signal: c.signal } : {}).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .finally(function () { clearTimeout(t); });
  }
  function bare(s) { return String(s || "").replace(/^(استان|شهرستان|شهر)\s+/, "").trim(); }
  function join(list) {
    var out = [];
    list.forEach(function (x) { x = String(x || "").trim(); if (x && out.indexOf(x) === -1) out.push(x); });
    return out.join("، ");
  }
  function fromOsm(j) {
    var a = j.address || {};
    var city = [a.city, a.town].filter(function (x) { return x && !/^(دهستان|بخش)\s/.test(x); })[0] || bare(a.county);
    var vil = a.village || a.hamlet || "";
    /* نام خود محل فقط وقتی به درد آدرس می‌خورد که جای شناخته‌شده‌ای باشد، نه مغازه */
    var spot = /^(amenity|historic|leisure|tourism|building|landuse)$/.test(j.category || "") && j.name !== a.road ? j.name : "";
    var near = [a.suburb, a.neighbourhood, a.quarter].filter(Boolean).filter(function (x) { return x !== city; });
    return join([bare(city), vil ? (/^(روستا|شهرک)/.test(vil) ? vil : "روستای " + vil) : ""].concat(near, [a.road, a.house_number ? "پلاک " + a.house_number : "", spot]));
  }
  function fromBdc(j) { return join([bare(j.city) || bare(j.principalSubdivision), j.locality]); }
  function address(lat, lng) {
    var q = "&lat=" + lat.toFixed(6) + "&lon=" + lng.toFixed(6);
    return get("https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=fa" + q).then(fromOsm)
      .then(function (t) { if (!t) throw new Error("empty"); return t; })
      .catch(function () {
        return get("https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=fa&latitude=" + lat.toFixed(6) + "&longitude=" + lng.toFixed(6)).then(fromBdc);
      });
  }
  /* مختصات داخل لینک گوگل‌مپ، نشان، بلد یا «۳۲٫۶۵, ۵۱٫۶۶»؛ لینک کوتاه مختصات ندارد */
  function parse(link) {
    var s = String(link || "");
    try { s = decodeURIComponent(s); } catch (e) {}
    s = g.SogUtil ? SogUtil.toEn(s) : s;
    var m = s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || s.match(/(\d{2}\.\d{3,})[^\d]{1,12}(\d{2}\.\d{3,})/);
    if (!m) return null;
    var a = +m[1], b = +m[2];
    if (a >= 44 && a <= 64 && b >= 24 && b <= 40) { var t = a; a = b; b = t; }   /* ترتیب طول/عرض */
    return a >= 24 && a <= 40 && b >= 44 && b <= 64 ? { lat: a, lng: b } : null;
  }
  g.SogGeo = { address: address, parse: parse };
})(window);
