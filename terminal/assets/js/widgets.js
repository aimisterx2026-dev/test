/* =========================================================================
   widgets.js — виджеты терминала: лента, тепловая карта, ширина рынка,
   новостной поток, график AAPL, внутридневные секторы, металлы, часы сессий.
   ========================================================================= */
(function (w) {
  "use strict";
  var T = w.TERM, el = T.el, svg = T.svg, F = T.Feed;
  var W = {};

  /* ---------------------- статус биржевой сессии ---------------------- */
  var EXCH = {
    "America/New_York": { open: 9 * 60 + 30, close: 16 * 60 },
    "Europe/London": { open: 8 * 60, close: 16 * 60 + 30 },
    "Europe/Berlin": { open: 9 * 60, close: 17 * 60 + 30 },
    "Asia/Tokyo": { open: 9 * 60, close: 15 * 60 },
    "Asia/Hong_Kong": { open: 9 * 60 + 30, close: 16 * 60 },
    "Australia/Sydney": { open: 10 * 60, close: 16 * 60 }
  };
  var SYM_TZ = {
    SPX: "America/New_York", IXIC: "America/New_York", DJI: "America/New_York",
    VIX: "America/New_York", US10Y: "America/New_York", DXY: "America/New_York",
    STOXX50E: "Europe/Berlin", FTSE: "Europe/London",
    N225: "Asia/Tokyo", HSI: "Asia/Hong_Kong"
  };
  function isOpen(tz, now) {
    var e = EXCH[tz]; if (!e) return false;
    var z = T.zoned(now || new Date(), tz);
    if (z.wd === "сб" || z.wd === "вс") return false;
    return z.minutes >= e.open && z.minutes < e.close;
  }

  /* ======================= общие графические примитивы ======================= */

  /* линейный график с кроссхэйром; возвращает <svg> */
  function lineChart(opt) {
    var Wd = opt.W || 660, H = opt.H || 220;
    var P = opt.pad || { l: 6, r: 54, t: 10, b: 18 };
    var pw = Wd - P.l - P.r, ph = H - P.t - P.b;
    var series = opt.series, labels = opt.labels || [];
    var all = [];
    series.forEach(function (sr) { sr.values.forEach(function (v) { if (v != null) all.push(v); }); });
    var mn = Math.min.apply(null, all), mx = Math.max.apply(null, all);
    if (opt.zero) mn = Math.min(0, mn);
    var padv = (mx - mn) * 0.08 || 1;
    mn -= padv; mx += padv;
    var n = series[0].values.length;
    var X = function (i) { return P.l + (n <= 1 ? pw / 2 : i * pw / (n - 1)); };
    var Y = function (v) { return P.t + ph - (v - mn) / ((mx - mn) || 1) * ph; };

    var s = svg("svg", { "class": "chart", viewBox: "0 0 " + Wd + " " + H });
    /* сетка + подписи оси значений справа */
    T.ticks(mn, mx, opt.tickCount || 4).forEach(function (t) {
      s.appendChild(svg("line", { "class": "gl", x1: P.l, x2: P.l + pw, y1: Y(t), y2: Y(t) }));
      var tx = svg("text", { "class": "lbl", x: P.l + pw + 6, y: Y(t) + 3 });
      tx.textContent = opt.fmtY ? opt.fmtY(t) : T.n(t, 2);
      s.appendChild(tx);
    });
    if (opt.zeroLine) {
      s.appendChild(svg("line", { "class": "ax", x1: P.l, x2: P.l + pw, y1: Y(0), y2: Y(0) }));
    }
    /* ряды */
    series.forEach(function (sr) {
      var pts = [], d = "";
      sr.values.forEach(function (v, i) {
        if (v == null) return;
        pts.push([X(i), Y(v)]);
        d += (d ? "L" : "M") + X(i).toFixed(2) + "," + Y(v).toFixed(2);
      });
      if (!pts.length) return;
      if (sr.area) {
        var ar = svg("path", {
          d: d + "L" + pts[pts.length - 1][0].toFixed(2) + "," + (P.t + ph) + "L" + pts[0][0].toFixed(2) + "," + (P.t + ph) + "Z",
          fill: sr.color, opacity: 0.10, stroke: "none"
        });
        s.appendChild(ar);
      }
      s.appendChild(svg("path", { "class": "ln", d: d, stroke: sr.color, "stroke-dasharray": sr.dash || null }));
      var last = pts[pts.length - 1];
      s.appendChild(svg("circle", { cx: last[0], cy: last[1], r: 2.6, fill: sr.color }));
      if (sr.label !== false) {
        var lv = sr.values.filter(function (v) { return v != null; }).pop();
        var tl = svg("text", { "class": "lbl v", x: Math.min(last[0] + 6, Wd - 4), y: last[1] + 3, fill: sr.color });
        tl.textContent = opt.fmtY ? opt.fmtY(lv) : T.n(lv, 2);
        s.appendChild(tl);
      }
    });
    /* подписи X */
    labels.forEach(function (lb, i) {
      if (!lb) return;
      if (n > 8 && i % Math.ceil(n / 6) !== 0 && i !== n - 1) return;
      var tx = svg("text", { "class": "lbl", x: X(i), y: H - 4, "text-anchor": i === n - 1 ? "end" : "middle" });
      tx.textContent = lb;
      s.appendChild(tx);
    });
    /* кроссхэйр */
    var cross = svg("line", { "class": "cross", y1: P.t, y2: P.t + ph, opacity: 0 });
    s.appendChild(cross);
    var hit = svg("rect", { x: P.l, y: P.t, width: pw, height: ph, fill: "transparent" });
    hit.addEventListener("mousemove", function (ev) {
      var box = s.getBoundingClientRect();
      var rel = (ev.clientX - box.left) / box.width * Wd;
      var i = Math.round((rel - P.l) / (pw / Math.max(1, n - 1)));
      i = T.clamp(i, 0, n - 1);
      cross.setAttribute("x1", X(i)); cross.setAttribute("x2", X(i)); cross.setAttribute("opacity", 1);
      var html = "<div class='k'>" + T.esc(labels[i] || ("#" + (i + 1))) + "</div>";
      series.forEach(function (sr) {
        if (sr.values[i] == null) return;
        html += "<div><span style='color:" + sr.color + "'>■</span> " +
          T.esc(sr.name || "") + " <b>" + (opt.fmtY ? opt.fmtY(sr.values[i]) : T.n(sr.values[i], 2)) + "</b></div>";
      });
      T.tip(html, ev);
    });
    hit.addEventListener("mouseleave", function () { cross.setAttribute("opacity", 0); T.tipOff(); });
    s.appendChild(hit);
    return s;
  }

  function sparkline(values, color) {
    var Wd = 104, H = 24, mn = Math.min.apply(null, values), mx = Math.max.apply(null, values);
    var sp = (mx - mn) || 1, d = "";
    values.forEach(function (v, i) {
      var x = 1 + i * (Wd - 2) / (values.length - 1), y = H - 2 - (v - mn) / sp * (H - 4);
      d += (i ? "L" : "M") + x.toFixed(1) + "," + y.toFixed(1);
    });
    var s = svg("svg", { "class": "spark", viewBox: "0 0 " + Wd + " " + H, preserveAspectRatio: "none" });
    s.appendChild(svg("path", { d: d, fill: "none", stroke: color, "stroke-width": 1.4 }));
    return s;
  }

  /* цвет плитки тепловой карты по изменению, % */
  function heatColor(chg, capPct) {
    var k = T.clamp(Math.abs(chg) / (capPct || 3), 0.08, 1);
    var mix = function (a, b) { return Math.round(a + (b - a) * k); };
    if (chg > 0) return "rgb(" + mix(11, 26) + "," + mix(32, 168) + "," + mix(23, 106) + ")";
    if (chg < 0) return "rgb(" + mix(34, 190) + "," + mix(14, 55) + "," + mix(12, 47) + ")";
    return "#202720";
  }

  /* squarified treemap: [{value}] -> [{x,y,w,h,item}] */
  function treemap(items, Wd, H) {
    var data = items.slice().filter(function (i) { return i.value > 0; })
      .sort(function (a, b) { return b.value - a.value; });
    if (!data.length) return [];
    var total = data.reduce(function (s, i) { return s + i.value; }, 0);
    var scale = (Wd * H) / total;
    data.forEach(function (i) { i._a = i.value * scale; });

    var out = [], rect = { x: 0, y: 0, w: Wd, h: H }, row = [], i = 0;

    function worst(row, len) {
      var s = 0, mx = -Infinity, mn = Infinity;
      for (var k = 0; k < row.length; k++) { s += row[k]._a; mx = Math.max(mx, row[k]._a); mn = Math.min(mn, row[k]._a); }
      if (!s) return Infinity;
      return Math.max((len * len * mx) / (s * s), (s * s) / (len * len * mn));
    }
    function layoutRow(row, len, rect) {
      var s = row.reduce(function (a, b) { return a + b._a; }, 0);
      var vertical = rect.w >= rect.h;             // укладываем вдоль короткой стороны
      var thick = s / len;
      var pos = 0;
      row.forEach(function (it) {
        var frac = it._a / s * len;
        if (vertical) out.push({ x: rect.x, y: rect.y + pos, w: thick, h: frac, item: it });
        else out.push({ x: rect.x + pos, y: rect.y, w: frac, h: thick, item: it });
        pos += frac;
      });
      if (vertical) { rect.x += thick; rect.w -= thick; }
      else { rect.y += thick; rect.h -= thick; }
    }
    while (i < data.length) {
      var len = Math.min(rect.w, rect.h);
      var next = data[i];
      if (!row.length) { row.push(next); i++; continue; }
      var cur = worst(row, len);
      var withNext = worst(row.concat([next]), len);
      if (withNext <= cur) { row.push(next); i++; }
      else { layoutRow(row, len, rect); row = []; }
      if (rect.w <= 0.5 || rect.h <= 0.5) break;
    }
    if (row.length) layoutRow(row, Math.min(rect.w, rect.h), rect);
    return out;
  }

  /* ======================== 00 · лента (в шапке) ======================== */
  W.tape = function (host) {
    var strip = el("div", { "class": "tape-strip" });
    /* статус сессии по бирже инструмента */
    host.appendChild(strip);
    function render() {
      var items = F.indices();
      if (!items.length) return;
      T.clear(strip);
      items.forEach(function (it) {
        var d = T.dir(it.chgPct);
        var node = el("div", { "class": "tape-item" });
        node.appendChild(el("span", { "class": "s" }, T.esc(it.sym)));
        node.appendChild(el("span", { "class": "p num" }, T.n(it.price, it.dec)));
        node.appendChild(el("span", { "class": "c " + d + " num" },
          T.arrow(it.chgPct) + " " + T.n(it.chg, it.dec) + " " + T.pct(it.chgPct)));
        var tz = SYM_TZ[it.sym];
        node.appendChild(el("span", { "class": "st" }, isOpen(tz) ? "ТОРГИ" : "ЗАКРЫТО"));
        strip.appendChild(node);
      });
    }
    T.bus.on("data", T.throttle(render, 900));
    render();
  };

  /* ================== 01 · глобальные индексы (панель) ================== */
  W.indices = function (host, api) {
    var box = el("div");
    host.appendChild(box);
    function render() {
      var list = F.indices(); if (!list.length) return;
      T.clear(box);
      var tbl = el("table", { "class": "t" });
      tbl.appendChild(el("thead", {}, "<tr><th>Инструмент</th><th>Цена</th><th>Изм.</th><th>Изм. %</th><th>Внутри дня</th></tr>"));
      var tb = el("tbody");
      list.forEach(function (it) {
        var d = T.dir(it.chgPct);
        var tr = el("tr");
        tr.appendChild(el("td", {}, "<span class='sym'>" + T.esc(it.sym) + "</span><div class='nm'>" + T.esc(it.name) + "</div>"));
        tr.appendChild(el("td", { "class": "num" }, T.n(it.price, it.dec)));
        tr.appendChild(el("td", { "class": "num " + d }, T.n(it.chg, it.dec)));
        tr.appendChild(el("td", { "class": "num " + d }, T.arrow(it.chgPct) + " " + T.pct(it.chgPct)));
        var td = el("td");
        td.appendChild(sparkline(it.intraday, d === "down" ? "var(--down)" : "var(--up)"));
        tr.appendChild(td);
        tb.appendChild(tr);
      });
      tbl.appendChild(tb);
      box.appendChild(tbl);
      api.setStatus("по состоянию на " + T.stamp(new Date()));
    }
    T.bus.on("data", T.throttle(render, 1200));
    render();
  };

  /* ==================== 02 · тепловая карта (панель) ==================== */
  W.heatmap = function (host, api) {
    var state = { group: "all", metric: "chg", q: "" };
    var lastLayout = 0, tiles = {}, boxes = {};

    var bar = el("div", { "class": "row", style: "margin-bottom:8px" });
    ["all", "ai", "energy", "fin"].forEach(function (g) {
      var label = g === "all" ? "ВСЕ" : T.Data.GROUPS[g].short;
      var c = el("button", { "class": "chip" + (g === state.group ? " on" : ""), type: "button" }, label);
      c.addEventListener("click", function () {
        state.group = g;
        bar.querySelectorAll(".chip").forEach(function (x) { x.classList.remove("on"); });
        c.classList.add("on"); lastLayout = 0; render();
      });
      bar.appendChild(c);
    });
    var mbar = el("div", { "class": "row", style: "margin-bottom:8px" });
    [["chg", "|ИЗМ %|"], ["mcap", "КАПИТАЛИЗАЦИЯ"], ["vol", "ОБОРОТ"]].forEach(function (m) {
      var c = el("button", { "class": "chip accent" + (m[0] === state.metric ? " on" : ""), type: "button" }, m[1]);
      c.addEventListener("click", function () {
        state.metric = m[0];
        mbar.querySelectorAll(".chip").forEach(function (x) { x.classList.remove("on"); });
        c.classList.add("on"); lastLayout = 0; render();
      });
      mbar.appendChild(c);
    });
    var q = el("input", { "class": "inp", type: "text", placeholder: "> поиск тикера" });
    q.addEventListener("input", function () { state.q = q.value.trim().toUpperCase(); lastLayout = 0; render(); });
    mbar.appendChild(q);

    var legend = el("div", { "class": "hm-legend", style: "margin-bottom:8px" });
    legend.innerHTML =
      "ПЛОЩАДЬ = " + (state.metric === "chg" ? "|ИЗМЕНЕНИЕ %|" : "") +
      " · интенсивность = |изменение %| / 3%";
    var wrap = el("div", { "class": "hm-groups" });
    host.appendChild(bar); host.appendChild(mbar); host.appendChild(legend); host.appendChild(wrap);

    function valueOf(it) {
      if (state.metric === "mcap") return it.mcap || 1;
      if (state.metric === "vol") return it.vol || 1;
      return Math.max(Math.abs(it.chgPct), 0.05);
    }

    function render(force) {
      var snap = F.get(); if (!snap) return;
      var groups = state.group === "all" ? ["ai", "energy", "fin"] : [state.group];
      var now = Date.now();
      /* карта занимает всю оставшуюся высоту тела панели; в режиме потока —
         высота по содержимому (иначе группы сжимаются) */
      if (document.body.classList.contains("flow")) {
        wrap.style.height = "";
      } else {
        var top = wrap.getBoundingClientRect().top - host.getBoundingClientRect().top + host.scrollTop;
        wrap.style.height = Math.max(210, host.clientHeight - top - 2) + "px";
      }
      var relayout = force || (now - lastLayout > 6000) || wrap.childElementCount !== groups.length;

      legend.innerHTML = "ПЛОЩАДЬ = " +
        (state.metric === "chg" ? "|ИЗМЕНЕНИЕ %|" : state.metric === "mcap" ? "КАПИТАЛИЗАЦИЯ" : "ОБОРОТ") +
        " · <span><i style='background:" + heatColor(3) + "'></i> рост</span>" +
        " <span><i style='background:" + heatColor(-3) + "'></i> падение</span>" +
        " · перекладка раз в 6 с";

      if (relayout) {
        lastLayout = now; tiles = {}; boxes = {};
        T.clear(wrap);
        groups.forEach(function (g) {
          var gEl = el("div", { "class": "hm-group" });
          var items = F.byGroup(g).filter(function (it) {
            return !state.q || it.sym.indexOf(state.q) === 0 || it.name.toUpperCase().indexOf(state.q) >= 0;
          });
          gEl.appendChild(el("div", { "class": "hm-ghd" },
            "<span>" + T.esc(T.Data.GROUPS[g].title) + "</span><span>n=" + items.length + "</span>"));
          var box = el("div", { "class": "hm-box" });
          gEl.appendChild(box); wrap.appendChild(gEl);
          boxes[g] = { box: box, items: items };
        });
      }
      /* раскладка/обновление */
      Object.keys(boxes).forEach(function (g) {
        var b = boxes[g], box = b.box;
        var bw = box.clientWidth || 240, bh = box.clientHeight || 180;
        if (relayout || box.dataset.w != bw || box.dataset.h != bh) {
          box.dataset.w = bw; box.dataset.h = bh;
          T.clear(box);
          var rects = treemap(b.items.map(function (it) { return { value: valueOf(it), it: it }; }), bw, bh);
          rects.forEach(function (r) {
            var it = r.item.it;
            var t = el("div", { "class": "hm-tile" });
            t.style.left = r.x + "px"; t.style.top = r.y + "px";
            t.style.width = Math.max(0, r.w - 1) + "px"; t.style.height = Math.max(0, r.h - 1) + "px";
            /* в маленькие плитки помещается только то, что реально влезает */
            var showName = r.w >= 96 && r.h >= 66;
            var showPrice = r.h >= 50 && r.w >= 52;
            var showChg = r.h >= 30 && r.w >= 44;
            if (r.w < 58 || r.h < 40) t.style.padding = "2px 3px";
            if (r.w < 46) t.style.fontSize = "9px";
            t.innerHTML =
              "<div class='t'>" + T.esc(it.sym) + "</div>" +
              (showName ? "<div class='n'>" + T.esc(it.name) + "</div>" : "") +
              (showPrice ? "<div class='p'>" + T.n(it.price, it.dec) + "</div>" : "") +
              (showChg ? "<div class='c'>" + T.arrow(it.chgPct) + " " + T.pct(it.chgPct) + "</div>" : "");
            t.addEventListener("mousemove", function (ev) {
              T.tip("<div><b>" + T.esc(it.sym) + "</b> · " + T.esc(it.name) + "</div>" +
                "<div class='k'>цена " + T.n(it.price, it.dec) + " · изм " + T.pct(it.chgPct) +
                " · кап " + T.compact(it.mcap) + " · оборот " + T.compact(it.vol) + "</div>", ev);
            });
            t.addEventListener("mouseleave", T.tipOff);
            box.appendChild(t);
            tiles[it.sym] = t;
          });
        }
        /* обновление цвета/значений без перекладки */
        b.items.forEach(function (it) {
          var t = tiles[it.sym]; if (!t) return;
          t.style.background = heatColor(it.chgPct);
          t.style.color = Math.abs(it.chgPct) > 1.4 ? "#eafff2" : "#cfe0d2";
          var p = t.querySelector(".p"), c = t.querySelector(".c");
          if (p) p.textContent = T.n(it.price, it.dec);
          if (c) c.textContent = T.arrow(it.chgPct) + " " + T.pct(it.chgPct);
        });
      });
      api.setStatus("по состоянию на " + T.stamp(new Date()) + " DEMO");
    }
    T.bus.on("data", T.throttle(function () { render(false); }, 1000));
    T.bus.on("resize:heatmap", function () { render(true); });
    T.bus.on("panel:resize", function () { render(true); });
    render(true);
    setTimeout(function () { render(true); }, 60);
  };

  /* ===================== 03 · ширина рынка (панель) ===================== */
  W.breadth = function (host, api) {
    var box = el("div");
    host.appendChild(box);
    function render() {
      var list = F.stocks(); if (!list.length) return;
      var adv = 0, dec = 0, unch = 0, best = null, worst = null;
      list.forEach(function (it) {
        if (it.chgPct > 0) adv++; else if (it.chgPct < 0) dec++; else unch++;
        if (!best || it.chgPct > best.chgPct) best = it;
        if (!worst || it.chgPct < worst.chgPct) worst = it;
      });
      var ratio = dec ? adv / dec : adv;
      T.clear(box);
      var g = el("div", { "class": "stats" });
      function stat(k, v, sub, cls) {
        var d = el("div", { "class": "stat" });
        d.appendChild(el("div", { "class": "k" }, k));
        d.appendChild(el("div", { "class": "v " + (cls || "") }, v));
        if (sub) d.appendChild(el("div", { "class": "s" }, sub));
        return d;
      }
      g.appendChild(stat("Продвинулись", String(adv), "изменение % > 0", "up"));
      g.appendChild(stat("Снизились", String(dec), "изменение % < 0", "down"));
      g.appendChild(stat("Без изменений", String(unch), "изменение % = 0", "mut"));
      g.appendChild(stat("A/D-соотношение", T.n(ratio, 2), "рост / падение"));
      g.appendChild(stat("Лидер роста", best.sym, T.pct(best.chgPct), "up"));
      g.appendChild(stat("Главный неудачник", worst.sym, T.pct(worst.chgPct), "down"));
      box.appendChild(g);

      var total = adv + dec + unch || 1;
      var bar = el("div", { "class": "adbar" });
      bar.appendChild(el("i", { "class": "a", style: "width:" + (adv / total * 100) + "%" }));
      bar.appendChild(el("i", { "class": "u", style: "width:" + (unch / total * 100) + "%" }));
      bar.appendChild(el("i", { "class": "d", style: "width:" + (dec / total * 100) + "%" }));
      box.appendChild(bar);
      box.appendChild(el("div", { "class": "hint", style: "margin-top:8px" },
        "Выборка: " + total + " бумаг вселенной (ИИ/тех, энергетика, финансы)."));
      api.setStatus("по состоянию на " + T.stamp(new Date()) + " DEMO");
    }
    T.bus.on("data", T.throttle(render, 1200));
    render();
  };

  /* ================= 04 · внутридневная динамика секторов ================= */
  W.sectors = function (host, api) {
    var box = el("div", { "class": "chart-wrap" });
    host.appendChild(el("div", { "class": "hint" },
      "24 равных интервала · база = уровень открытия = 0% · равновзвешенное среднее по бумагам сектора"));
    host.appendChild(box);
    var COLORS = { ai: "var(--up)", energy: "var(--accent)", fin: "var(--accent-2)" };
    function render() {
      var snap = F.get(); if (!snap) return;
      var series = ["ai", "energy", "fin"].map(function (g) {
        var items = F.byGroup(g);
        var vals = [];
        for (var i = 0; i < 24; i++) {
          var acc = 0;
          items.forEach(function (it) { acc += (it.intraday[i] / it.intraday[0] - 1) * 100; });
          vals.push(+(acc / (items.length || 1)).toFixed(3));
        }
        return { name: T.Data.GROUPS[g].title, values: vals, color: COLORS[g] };
      });
      T.clear(box);
      var legend = el("div", { "class": "row", style: "margin-bottom:6px" });
      series.forEach(function (sr) {
        legend.appendChild(el("span", { "class": "ink2" },
          "<span style='color:" + sr.color + "'>■</span> " + T.esc(sr.name) +
          " <b class='num'>" + T.pct(sr.values[sr.values.length - 1]) + "</b>"));
      });
      box.appendChild(legend);
      box.appendChild(lineChart({
        series: series, W: 660, H: 200, zero: true, zeroLine: true,
        labels: Array.apply(null, Array(24)).map(function (_, i) { return "T" + (i + 1); }),
        fmtY: function (v) { return T.pct(v, 2); }
      }));
      api.setStatus("по состоянию на " + T.stamp(new Date()) + " DEMO");
    }
    T.bus.on("data", T.throttle(render, 1500));
    T.bus.on("resize:sectors", render);
    render();
  };

  /* ================= 05 · информационное агентство (wire) ================= */
  W.wire = function (host, api) {
    var state = { tag: "ВСЕ", q: "", paused: false };
    var TAGS = ["ВСЕ", "ИИ", "ЭНЕРГИЯ", "ФИНАНСЫ", "МАКРО", "МЕТАЛЛЫ"];
    var bar = el("div", { "class": "row", style: "margin-bottom:8px" });
    TAGS.forEach(function (tg) {
      var c = el("button", { "class": "chip" + (tg === state.tag ? " on" : ""), type: "button" }, tg);
      c.addEventListener("click", function () {
        state.tag = tg;
        bar.querySelectorAll(".chip").forEach(function (x) { x.classList.remove("on"); });
        c.classList.add("on"); render();
      });
      bar.appendChild(c);
    });
    var pause = el("button", { "class": "chip accent", type: "button" }, "❚❚ ПАУЗА");
    pause.addEventListener("click", function () {
      state.paused = !state.paused;
      pause.classList.toggle("on", state.paused);
      pause.textContent = state.paused ? "▶ ПРОДОЛЖИТЬ" : "❚❚ ПАУЗА";
      if (!state.paused) render();
    });
    bar.appendChild(pause);
    var q = el("input", { "class": "inp", type: "text", placeholder: "> grep" });
    q.addEventListener("input", function () { state.q = q.value.trim().toLowerCase(); render(); });

    host.appendChild(bar);
    host.appendChild(q);
    host.appendChild(el("div", { "class": "wire-note" },
      "DEMO WIRE — все заголовки являются иллюстративными и не являются настоящими новостями."));
    var meta = el("div", { "class": "hint" }, "");
    var list = el("div", { "class": "wire" });
    host.appendChild(meta); host.appendChild(list);

    function render() {
      var snap = F.get(); if (!snap || state.paused) return;
      var items = snap.wire.filter(function (n) {
        return (state.tag === "ВСЕ" || n.tag === state.tag) &&
          (!state.q || n.text.toLowerCase().indexOf(state.q) >= 0);
      });
      meta.textContent = "› " + items.length + " элементов · " +
        items.filter(function (n) { return n.unread; }).length + " непрочитанных · в обратном хронологическом порядке";
      T.clear(list);
      items.slice(0, 40).forEach(function (n) {
        var d = new Date(n.ts);
        var row = el("div", { "class": "wire-item" + (n.unread ? " unread" : "") });
        row.appendChild(el("div", { "class": "tm" }, T.hms(d)));
        row.appendChild(el("div", { "class": "tg" }, "[" + T.esc(n.tag) + "]"));
        row.appendChild(el("div", { "class": "dot" }));
        row.appendChild(el("div", {}, "<span class='hl'>" + T.esc(n.text) + "</span> <span class='src'>— DEMO WIRE</span>"));
        row.addEventListener("click", function () { n.unread = false; row.classList.remove("unread"); render(); });
        list.appendChild(row);
      });
      api.setStatus("по состоянию на " + T.stamp(new Date()) + " DEMO");
    }
    T.bus.on("data", T.throttle(render, 1500));
    render();
  };

  /* ==================== 06 · AAPL, 60 торговых сессий ==================== */
  W.stock = function (host, api) {
    var state = { sym: "AAPL", range: 60 };
    var bar = el("div", { "class": "row", style: "margin-bottom:8px" });
    ["AAPL", "NVDA", "MSFT", "XOM", "JPM"].forEach(function (sy) {
      var c = el("button", { "class": "chip" + (sy === state.sym ? " on" : ""), type: "button" }, sy);
      c.addEventListener("click", function () {
        state.sym = sy;
        bar.querySelectorAll(".chip").forEach(function (x) { x.classList.remove("on"); });
        c.classList.add("on"); render();
      });
      bar.appendChild(c);
    });
    [30, 60].forEach(function (r) {
      var c = el("button", { "class": "chip accent" + (r === state.range ? " on" : ""), type: "button" }, r + " СЕССИЙ");
      c.addEventListener("click", function () {
        state.range = r;
        bar.querySelectorAll(".chip.accent").forEach(function (x) { x.classList.remove("on"); });
        c.classList.add("on"); render();
      });
      bar.appendChild(c);
    });
    var head = el("div", { "class": "ohlc" }), box = el("div", { "class": "chart-wrap" });
    host.appendChild(bar); host.appendChild(head); host.appendChild(box);

    function sessionLabels(count) {
      var out = [], d = new Date();
      while (out.length < count) {
        var wd = d.getDay();
        if (wd !== 0 && wd !== 6) out.push(T.pad2(d.getDate()) + "." + T.pad2(d.getMonth() + 1));
        d = new Date(d.getTime() - 864e5);
      }
      return out.reverse();
    }
    function render() {
      var it = F.sym(state.sym); if (!it) return;
      var vals = it.series.slice(-state.range);
      var d = T.dir(it.chgPct);
      T.clear(head);
      head.appendChild(el("span", { "class": "big " + d }, T.esc(it.sym) + " " + T.n(it.price, it.dec)));
      head.appendChild(el("span", { "class": d + " num" }, T.arrow(it.chgPct) + " " + T.n(it.chg, 2) + " (" + T.pct(it.chgPct) + ")"));
      [["О", it.open], ["ПЗ", it.prevClose], ["В", it.high], ["Н", it.low]].forEach(function (kv) {
        head.appendChild(el("span", { "class": "kv" }, kv[0] + " <b>" + T.n(kv[1], 2) + "</b>"));
      });
      head.appendChild(el("span", { "class": "kv" }, "ОБЪЁМ <b>" + T.compact(it.vol) + "</b>"));
      head.appendChild(el("span", { "class": "kv" }, "52Н <b>" + T.n(it.wk52[0], 2) + "–" + T.n(it.wk52[1], 2) + "</b>"));

      T.clear(box);
      box.appendChild(el("div", { "class": "demo-tag" }, "ДЕМОНСТРАЦИОННЫЕ ДАННЫЕ"));
      box.appendChild(lineChart({
        series: [{ name: it.sym, values: vals, color: d === "down" ? "var(--down)" : "var(--up)", area: true }],
        labels: sessionLabels(vals.length), W: 700, H: 230,
        fmtY: function (v) { return T.n(v, 2); }
      }));
      api.setStatus("по состоянию на " + T.stamp(new Date()) + " DEMO");
    }
    T.bus.on("data", T.throttle(render, 1200));
    T.bus.on("resize:stock", render);
    render();
  };

  /* ==================== 07 · драгоценные металлы ==================== */
  W.metals = function (host, api) {
    var box = el("div");
    host.appendChild(box);
    function render() {
      var list = F.metals(); if (!list.length) return;
      T.clear(box);
      var tbl = el("table", { "class": "t" });
      tbl.appendChild(el("thead", {}, "<tr><th>Металл</th><th>Цена</th><th>Изм. %</th><th>24 интервала</th></tr>"));
      var tb = el("tbody");
      list.forEach(function (it) {
        var d = T.dir(it.chgPct), tr = el("tr");
        tr.appendChild(el("td", {}, "<span class='sym'>" + T.esc(it.sym) + "</span><div class='nm'>" +
          T.esc(it.name) + " · " + T.esc(it.unit || "") + "</div>"));
        tr.appendChild(el("td", { "class": "num" }, T.n(it.price, it.dec)));
        tr.appendChild(el("td", { "class": "num " + d }, T.arrow(it.chgPct) + " " + T.pct(it.chgPct)));
        var td = el("td");
        td.appendChild(sparkline(it.intraday, d === "down" ? "var(--down)" : "var(--up)"));
        tr.appendChild(td);
        tb.appendChild(tr);
      });
      tbl.appendChild(tb); box.appendChild(tbl);
      var gold = list[0], silver = list[1];
      if (gold && silver) {
        box.appendChild(el("div", { "class": "hint", style: "margin-top:8px" },
          "Отношение золото/серебро: <b class='num'>" + T.n(gold.price / silver.price, 2) + "</b>"));
      }
      api.setStatus("по состоянию на " + T.stamp(new Date()) + " DEMO");
    }
    T.bus.on("data", T.throttle(render, 1500));
    render();
  };

  /* ==================== 08 · мировые торговые сессии ==================== */
  var SESSIONS = [
    { city: "СИДНЕЙ", tz: "Australia/Sydney", open: 10 * 60, close: 16 * 60 },
    { city: "ТОКИО", tz: "Asia/Tokyo", open: 9 * 60, close: 15 * 60 },
    { city: "ГОНКОНГ", tz: "Asia/Hong_Kong", open: 9 * 60 + 30, close: 16 * 60 },
    { city: "ФРАНКФУРТ", tz: "Europe/Berlin", open: 9 * 60, close: 17 * 60 + 30 },
    { city: "ЛОНДОН", tz: "Europe/London", open: 8 * 60, close: 16 * 60 + 30 },
    { city: "НЬЮ-ЙОРК", tz: "America/New_York", open: 9 * 60 + 30, close: 16 * 60 }
  ];
  W.clocks = function (host, api) {
    var grid = el("div", { "class": "clocks" });
    host.appendChild(grid);
    var nodes = [];
    SESSIONS.forEach(function (s) {
      var c = el("div", { "class": "clock" });
      c.innerHTML =
        "<div class='c-hd'><span>" + T.esc(s.city) + "</span><span class='mut'></span></div>" +
        "<div class='c-t num'>--:--:--</div>" +
        "<div class='c-s'><i></i><span></span></div>" +
        "<div class='c-bar'><i style='width:0%'></i></div>";
      grid.appendChild(c);
      nodes.push({ def: s, node: c });
    });
    function tick() {
      var now = new Date();
      nodes.forEach(function (n) {
        var z = T.zoned(now, n.def.tz);
        var weekend = z.wd === "сб" || z.wd === "вс";
        var open = !weekend && z.minutes >= n.def.open && z.minutes < n.def.close;
        var pre = !weekend && !open && z.minutes >= n.def.open - 45 && z.minutes < n.def.open;
        var prog = open ? (z.minutes - n.def.open) / (n.def.close - n.def.open) : 0;
        n.node.classList.toggle("open", open);
        n.node.classList.toggle("pre", pre);
        n.node.querySelector(".c-t").textContent = z.label;
        n.node.querySelector(".c-hd .mut").textContent = z.wd;
        n.node.querySelector(".c-s span").textContent = weekend ? "выходной"
          : open ? "торги идут · " + Math.round(prog * 100) + "%"
          : pre ? "предторговая · открытие " + T.pad2(Math.floor(n.def.open / 60)) + ":" + T.pad2(n.def.open % 60)
          : "закрыто · открытие " + T.pad2(Math.floor(n.def.open / 60)) + ":" + T.pad2(n.def.open % 60);
        n.node.querySelector(".c-bar i").style.width = (prog * 100) + "%";
      });
      api.setStatus("локальное время бирж");
    }
    tick();
    setInterval(tick, 1000);
  };

  T.Widgets = W;
  T.charts = { lineChart: lineChart, sparkline: sparkline, treemap: treemap, heatColor: heatColor };
})(window);
