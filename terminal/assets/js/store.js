/* =========================================================================
   store.js — сохранение раскладки и настроек в localStorage.
   Работает и без localStorage (file:// в приватном режиме) — тогда память
   держится только на время сессии, ошибок в консоль не пишем.
   ========================================================================= */
(function (w) {
  "use strict";
  var T = w.TERM;
  var KEY = "gmt-terminal:v1";
  var mem = null, available = true;

  function read() {
    if (mem) return mem;
    var raw = null;
    try { raw = w.localStorage.getItem(KEY); } catch (e) { available = false; }
    if (raw) { try { mem = JSON.parse(raw); } catch (e) { mem = null; } }
    if (!mem || typeof mem !== "object") mem = { layout: {}, settings: {} };
    if (!mem.layout) mem.layout = {};
    if (!mem.settings) mem.settings = {};
    return mem;
  }
  var flushT = null;
  function flush() {
    if (!available) return;
    try { w.localStorage.setItem(KEY, JSON.stringify(read())); } catch (e) { available = false; }
  }
  function save() { if (flushT) clearTimeout(flushT); flushT = setTimeout(flush, 180); }

  var Store = {
    available: function () { read(); return available; },
    getLayout: function (id) { return read().layout[id] || null; },
    setLayout: function (id, rect) { read().layout[id] = rect; save(); },
    allLayout: function () { return read().layout; },
    clearLayout: function () { read().layout = {}; save(); },
    get: function (k, dflt) { var v = read().settings[k]; return v === undefined ? dflt : v; },
    set: function (k, v) { read().settings[k] = v; save(); },
    resetAll: function () {
      mem = { layout: {}, settings: {} };
      try { w.localStorage.removeItem(KEY); } catch (e) {}
    },
    export: function () { return JSON.stringify(read(), null, 2); },
    import: function (json) {
      try { var o = JSON.parse(json); if (o && typeof o === "object") { mem = o; flush(); return true; } }
      catch (e) {}
      return false;
    }
  };
  T.Store = Store;
})(window);
