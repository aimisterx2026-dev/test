/* =========================================================================
   util.js — общие утилиты. Глобальный неймспейс TERM (без ES-модулей,
   чтобы index.html открывался по file:// без ошибок CORS).
   ========================================================================= */
(function (w) {
  "use strict";
  var T = (w.TERM = w.TERM || {});

  /* ------------------------------- DOM ------------------------------- */
  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === "class") e.className = attrs[k];
      else if (k === "style") e.setAttribute("style", attrs[k]);
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    }
    if (html != null) e.innerHTML = html;
    return e;
  }
  function svg(tag, attrs) {
    var e = document.createElementNS("http://www.w3.org/2000/svg", tag);
    if (attrs) for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    return e;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); return node; }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------------------------- числа/время ---------------------------- */
  function n(v, d) {
    if (v == null || isNaN(v)) return "—";
    if (d == null) d = Math.abs(v) >= 1000 ? 2 : Math.abs(v) >= 1 ? 2 : 4;
    return Number(v).toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function pct(v, d) {
    if (v == null || isNaN(v)) return "—";
    d = d == null ? 2 : d;
    return (v > 0 ? "+" : v < 0 ? "" : "") + Number(v).toLocaleString("ru-RU",
      { minimumFractionDigits: d, maximumFractionDigits: d }) + "%";
  }
  function compact(v) {
    var a = Math.abs(v);
    if (a >= 1e12) return n(v / 1e12, 2) + "T";
    if (a >= 1e9) return n(v / 1e9, 2) + "B";
    if (a >= 1e6) return n(v / 1e6, 1) + "M";
    if (a >= 1e3) return n(v / 1e3, 1) + "K";
    return n(v, 0);
  }
  function dir(v) { return v > 0 ? "up" : v < 0 ? "down" : "flat"; }
  function arrow(v) { return v > 0 ? "▲" : v < 0 ? "▼" : "•"; }
  function pad2(x) { return (x < 10 ? "0" : "") + x; }
  function hms(d) { return pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds()); }
  function hm(d) { return pad2(d.getHours()) + ":" + pad2(d.getMinutes()); }
  /* время в произвольной зоне IANA -> {h,m,s,wd,label} */
  function zoned(date, tz) {
    var f = new Intl.DateTimeFormat("ru-RU", {
      timeZone: tz, hour12: false, weekday: "short",
      hour: "2-digit", minute: "2-digit", second: "2-digit"
    });
    var p = {}, parts = f.formatToParts(date);
    for (var i = 0; i < parts.length; i++) p[parts[i].type] = parts[i].value;
    var h = parseInt(p.hour, 10) % 24;
    return {
      h: h, m: parseInt(p.minute, 10), s: parseInt(p.second, 10), wd: p.weekday,
      label: pad2(h) + ":" + p.minute + ":" + p.second,
      minutes: h * 60 + parseInt(p.minute, 10)
    };
  }
  function utcLabel(d) {
    return pad2(d.getUTCHours()) + ":" + pad2(d.getUTCMinutes()) + ":" + pad2(d.getUTCSeconds());
  }
  function stamp(d) {
    return pad2(d.getDate()) + "." + pad2(d.getMonth() + 1) + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }

  /* ------------------------- детерминированный ГСЧ ------------------------- */
  function hash32(str) {
    var hh = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) { hh ^= str.charCodeAt(i); hh = Math.imul(hh, 16777619) >>> 0; }
    return hh >>> 0;
  }
  function rng(seed) {                       // mulberry32
    var a = typeof seed === "string" ? hash32(seed) : (seed >>> 0);
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r) {                        // Бокс–Мюллер
    var u = 1 - r(), v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  /* ------------------------------ разное ------------------------------ */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function throttle(fn, ms) {
    var last = 0, t = null, ctxArgs = null;
    return function () {
      ctxArgs = arguments; var now = Date.now();
      if (now - last >= ms) { last = now; fn.apply(null, ctxArgs); }
      else if (!t) t = setTimeout(function () { t = null; last = Date.now(); fn.apply(null, ctxArgs); }, ms - (now - last));
    };
  }
  function ticks(min, max, count) {
    var span = (max - min) || 1, raw = span / (count || 4);
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var step = ([1, 2, 2.5, 5, 10].filter(function (m) { return m * mag >= raw - 1e-12; })[0] || 10) * mag;
    var out = [], v = Math.ceil(min / step) * step;
    for (; v <= max + step * 1e-6; v += step) out.push(+v.toFixed(10));
    return out;
  }

  /* ------------------------------ события ------------------------------ */
  function Bus() { this.map = {}; }
  Bus.prototype.on = function (k, fn) { (this.map[k] = this.map[k] || []).push(fn); return fn; };
  Bus.prototype.off = function (k, fn) {
    var a = this.map[k] || []; var i = a.indexOf(fn); if (i >= 0) a.splice(i, 1);
  };
  Bus.prototype.emit = function (k, p) {
    var a = (this.map[k] || []).slice();
    for (var i = 0; i < a.length; i++) { try { a[i](p); } catch (e) { T.toast("Ошибка обработчика " + k + ": " + e.message); } }
  };

  /* ------------------------------ тултип ------------------------------ */
  var tipEl = null;
  function tip(html, ev) {
    if (!tipEl) { tipEl = el("div", { id: "tip" }); document.body.appendChild(tipEl); }
    tipEl.innerHTML = html;
    tipEl.style.opacity = "1";
    tipEl.style.left = TERM.clamp(ev.clientX, 90, w.innerWidth - 90) + "px";
    tipEl.style.top = Math.max(70, ev.clientY - 6) + "px";
  }
  function tipOff() { if (tipEl) tipEl.style.opacity = "0"; }

  /* ------------------------------- тост ------------------------------- */
  var toastT = null;
  function toast(msg, ms) {
    var host = document.getElementById("status");
    if (!host) return;
    clear(host);
    host.appendChild(el("div", { class: "toast" }, esc(msg)));
    if (toastT) clearTimeout(toastT);
    toastT = setTimeout(function () { clear(host); }, ms || 4200);
  }

  T.el = el; T.svg = svg; T.clear = clear; T.esc = esc;
  T.n = n; T.pct = pct; T.compact = compact; T.dir = dir; T.arrow = arrow;
  T.pad2 = pad2; T.hms = hms; T.hm = hm; T.zoned = zoned; T.utcLabel = utcLabel; T.stamp = stamp;
  T.rng = rng; T.gauss = gauss; T.hash32 = hash32;
  T.clamp = clamp; T.throttle = throttle; T.ticks = ticks;
  T.Bus = Bus; T.bus = new Bus();
  T.tip = tip; T.tipOff = tipOff; T.toast = toast;
})(window);
