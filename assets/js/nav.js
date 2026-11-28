/* نوار ناوبری پایین ثابت — مشترک بین صفحات.
   استفاده: اسکریپت را در صفحه لود کنید و data-nav روی <body> تعیین کند تب فعال را.
   مقادیر: home | business | register | saved | account */
(function () {
  "use strict";
  var active = document.body.getAttribute("data-nav") || "";
  /* پروفایل با «ذخیره‌ها»ی باز: تب ذخیره‌ها فعال دیده شود */
  if (active === "account" && /[?&]open=saved\b/.test(location.search)) active = "saved";

  var ICON = {
    home: SogIcon("home", 24),
    business: SogIcon("business", 24),
    saved: SogIcon("saved", 24),
    account: SogIcon("account", 24),
    register: SogIcon("register", 18)
  };

  /* اگر کاربر عکس پروفایل دارد، به‌جای آیکون آدمک همان عکس در نوار پایین می‌نشیند */
  function avatarIcon() {
    try {
      var id = localStorage.getItem("sog:activeAccount");
      if (!id) return "";
      var src = localStorage.getItem("sog:avatar:" + id);
      if (!src) return "";
      return '<img class="bn-avatar" src="' + src + '" alt="">';
    } catch (e) { return ""; }
  }

  var items = [
    { key: "home", label: "آگهی‌ها", href: "index.html" },
    { key: "saved", label: "ذخیره‌ها", href: "account.html?open=saved" },
    { key: "register", label: "ثبت سوگ", href: "register.html", center: true },
    { key: "business", label: "کسب‌وکار", href: "business.html" },
    { key: "account", label: "حساب من", href: "account.html" }
  ];

  var accountTab = null;
  var nav = document.createElement("nav");
  nav.className = "bottom-nav";
  nav.setAttribute("aria-label", "ناوبری اصلی");
  items.forEach(function (it) {
    var a = document.createElement("a");
    a.className = "bn-item" + (it.center ? " bn-center" : "") + (active === it.key ? " is-active" : "");
    a.href = it.href;
    a.setAttribute("data-key", it.key);
    var ico = it.key === "account" ? (avatarIcon() || ICON[it.key]) : ICON[it.key];
    a.innerHTML = '<span class="bn-ico">' + ico + '</span><span class="bn-label">' + it.label + '</span>';
    if (it.key === "account") accountTab = a;
    /* در خود صفحه‌ی پروفایل، «ذخیره‌ها» بدون بارگذاری دوباره همان‌جا باز می‌شود */
    if (it.key === "saved") a.addEventListener("click", function (e) {
      if (typeof window.SogOpenSaved === "function") { e.preventDefault(); window.SogOpenSaved(); }
    });
    nav.appendChild(a);
  });

  /* نگه‌داشتن روی تب پروفایل = تعویض حساب.
     در صفحه‌ی حساب کاربری فهرست همان‌جا باز می‌شود؛ در بقیه‌ی صفحه‌ها
     با نشانه‌ی ‎#accounts‎ به صفحه‌ی حساب می‌رویم و آنجا باز می‌شود. */
  if (accountTab && window.SogUtil && SogUtil.longPress) {
    SogUtil.longPress(accountTab, function () {
      if (typeof window.SogOpenAccounts === "function") window.SogOpenAccounts();
      else location.href = "account.html#accounts";
    });
  }
  document.body.appendChild(nav);
  document.body.classList.add("has-bottom-nav");

  /* اسکرول به پایین: نوار پایین پنهان می‌شود؛ اسکرول به بالا: برمی‌گردد */
  var lastY = window.pageYOffset;
  window.addEventListener("scroll", function () {
    var y = window.pageYOffset;
    if (y <= 40) { nav.classList.remove("is-hidden"); lastY = y; return; }
    /* پایین صفحه: نوار همیشه دیده شود */
    if (window.innerHeight + y >= document.documentElement.scrollHeight - 30) { nav.classList.remove("is-hidden"); lastY = y; return; }
    var dy = y - lastY;
    if (Math.abs(dy) < 8) return;          /* لرزش‌های کوچک انگشت نادیده گرفته می‌شود */
    nav.classList.toggle("is-hidden", dy > 0);
    lastY = y;
  }, { passive: true });
})();
