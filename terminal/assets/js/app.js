/* =========================================================================
   app.js — сборка терминала: шапка, панели, запуск фида.
   ========================================================================= */
(function (w) {
  "use strict";
  var T = w.TERM, el = T.el, Store = T.Store, F = T.Feed;

  /* --------------------- раскладка по умолчанию --------------------- */
  function defaults(cw) {
    var R = Math.round(T.clamp(cw * 0.32, 300, 620));
    var L = Math.max(320, cw - R - 24);
    var g = 8;
    return {
      heatmap:  { x: g, y: g, w: L, h: 620 },
      breadth:  { x: L + 2 * g, y: g, w: R, h: 250 },
      wire:     { x: L + 2 * g, y: g + 258, w: R, h: 362 },
      stock:    { x: g, y: 636, w: Math.round(L * 0.62), h: 340 },
      sectors:  { x: g + Math.round(L * 0.62) + g, y: 636, w: L - Math.round(L * 0.62) - g, h: 340 },
      indices:  { x: L + 2 * g, y: 636, w: R, h: 340 },
      metals:   { x: g, y: 984, w: Math.round(L * 0.5), h: 270 },
      clocks:   { x: g + Math.round(L * 0.5) + g, y: 984, w: cw - (g + Math.round(L * 0.5) + g) - g, h: 270 }
    };
  }

  var PANELS = [
    { id: "heatmap", num: "02", title: "Отслеживание акций · ИИ/Технологии — Энергетика — Финансы", widget: "heatmap" },
    { id: "breadth", num: "03", title: "Ширина рынка · Отношение рост/падение", widget: "breadth" },
    { id: "wire",    num: "05", title: "Информационное агентство", widget: "wire" },
    { id: "stock",   num: "06", title: "Акция · торговые сессии", widget: "stock" },
    { id: "sectors", num: "04", title: "Секторы внутри дня · нормализовано", widget: "sectors" },
    { id: "indices", num: "01", title: "Глобальные индексы", widget: "indices" },
    { id: "metals",  num: "07", title: "Драгоценные металлы", widget: "metals" },
    { id: "clocks",  num: "08", title: "Мировые торговые сессии", widget: "clocks" }
  ];

  /* ------------------------------ шапка ------------------------------ */
  function buildTopbar(cv) {
    var tb = document.getElementById("topbar");
    var clock = el("div", { "class": "tb-cell" }, "<b class='num' id='clk-local'>--:--:--</b> UTC<span id='clk-off'></span> · <b class='num' id='clk-utc'>--:--:--</b> UTC");
    var badge = el("div", { "class": "tb-badge", id: "mode-badge" }, "ДЕМОНСТРАЦИОННЫЕ ДАННЫЕ");
    var conn = el("div", { "class": "tb-cell", id: "conn" }, "CONN: <b>DEMO/OFFLINE</b> · в режиме реального времени, без настроек");

    tb.appendChild(el("div", { "class": "tb-brand" }, "GMT://TERMINAL"));
    tb.appendChild(clock);
    tb.appendChild(badge);
    tb.appendChild(conn);
    tb.appendChild(el("div", { "class": "tb-spacer" }));

    var bMode = el("button", { "class": "tb-btn", type: "button", id: "btn-mode" }, "ИСТОЧНИК: DEMO");
    bMode.addEventListener("click", function () {
      var next = F.mode === "demo" ? "live" : "demo";
      F.setMode(next).then(function () { syncMode(); });
      syncMode();
    });
    var bPause = el("button", { "class": "tb-btn", type: "button", id: "btn-pause" }, "❚❚ ПАУЗА");
    bPause.addEventListener("click", function () {
      F.setPaused(!F.paused);
      bPause.classList.toggle("on", F.paused);
      bPause.textContent = F.paused ? "▶ ПОТОК" : "❚❚ ПАУЗА";
    });
    var bAdd = el("button", { "class": "tb-btn", type: "button", id: "btn-add" }, "+ ПАНЕЛЬ");
    bAdd.addEventListener("click", function (e) { e.stopPropagation(); cv.toggleLauncher(bAdd); });
    var bReset = el("button", { "class": "tb-btn", type: "button" }, "СБРОС РАСКЛАДКИ");
    bReset.addEventListener("click", function () { cv.reset(); T.toast("Раскладка сброшена к заводской"); });
    var bPrint = el("button", { "class": "tb-btn", type: "button" }, "ПЕЧАТЬ");
    bPrint.addEventListener("click", function () { w.print(); });

    tb.appendChild(bMode); tb.appendChild(bPause); tb.appendChild(bAdd); tb.appendChild(bReset); tb.appendChild(bPrint);

    function syncMode() {
      var live = F.mode === "live";
      bMode.textContent = "ИСТОЧНИК: " + (live ? "LIVE" : "DEMO");
      bMode.classList.toggle("alert", live);
      badge.style.display = live ? "none" : "";
      document.getElementById("conn").innerHTML = live
        ? "CONN: <b>LIVE</b> · внешний адаптер"
        : "CONN: <b>DEMO/OFFLINE</b> · в режиме реального времени, без настроек";
    }
    T.bus.on("data", function (s) { if (s && s.source) syncMode(); });
    syncMode();

    function tickClock() {
      var d = new Date();
      var off = -d.getTimezoneOffset() / 60;
      document.getElementById("clk-local").textContent = T.hms(d);
      document.getElementById("clk-off").textContent = (off >= 0 ? "+" : "") + off;
      document.getElementById("clk-utc").textContent = T.utcLabel(d);
    }
    tickClock(); setInterval(tickClock, 1000);
  }

  /* ------------------------------- запуск ------------------------------- */
  function boot() {
    var host = document.getElementById("canvas");
    var launcher = document.getElementById("launcher");
    var cv = new T.Canvas(host, launcher);
    w.TERMINAL = { canvas: cv, feed: F, store: Store };

    document.body.classList.toggle("flow", cv.flow);
    buildTopbar(cv);
    T.Widgets.tape(document.getElementById("tape-track"));

    var d = defaults(host.clientWidth || w.innerWidth);
    PANELS.forEach(function (p) {
      cv.add({
        id: p.id, num: p.num, title: p.title, rect: d[p.id],
        mount: function (body, api) { T.Widgets[p.widget](body, api); }
      });
    });
    cv.renderLauncher();
    cv.growHost();

    if (!Store.available()) T.toast("localStorage недоступен — раскладка сохранится только на время сессии");

    F.start(Store.get("mode", "demo"));
    setTimeout(function () { cv.checkFlow(); }, 120);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})(window);
