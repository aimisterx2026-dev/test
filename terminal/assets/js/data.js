/* =========================================================================
   data.js — вселенная инструментов, адаптеры данных (DEMO/LIVE) и фид.
   DEMO генерируется детерминированно (seed = тикер), поэтому одинаков при
   каждом открытии файла и не требует сети. LIVE — подключаемый адаптер.
   ========================================================================= */
(function (w) {
  "use strict";
  var T = w.TERM;

  /* ============================== ВСЕЛЕННАЯ ============================== */
  var GROUPS = {
    ai:     { key: "ai",     title: "ИИ-ТЕХНОЛОГИИ", short: "ИИ/ТЕХ" },
    energy: { key: "energy", title: "ЭНЕРГЕТИКА",    short: "ЭНЕРГИЯ" },
    fin:    { key: "fin",    title: "ФИНАНСЫ",       short: "ФИНАНСЫ" }
  };

  function s(sym, name, group, base, mcap) { return { sym: sym, name: name, group: group, base: base, mcap: mcap }; }

  var STOCKS = [
    /* --- ИИ / технологии (n=14) --- */
    s("NVDA", "NVIDIA Corp", "ai", 176.10, 4.30e12),
    s("MSFT", "Microsoft Corp", "ai", 510.52, 3.80e12),
    s("AAPL", "Apple Inc", "ai", 232.18, 3.45e12),
    s("GOOGL", "Alphabet Inc", "ai", 188.12, 2.30e12),
    s("META", "Meta Platforms", "ai", 721.07, 1.82e12),
    s("AVGO", "Broadcom Inc", "ai", 289.39, 1.35e12),
    s("TSM", "TSMC ADR", "ai", 245.01, 1.27e12),
    s("ORCL", "Oracle Corp", "ai", 248.35, 6.90e11),
    s("ASML", "ASML Holding ADR", "ai", 724.64, 2.85e11),
    s("AMD", "Adv Micro Devices", "ai", 154.79, 2.51e11),
    s("CRM", "Salesforce Inc", "ai", 258.91, 2.48e11),
    s("PLTR", "Palantir Tech", "ai", 157.96, 3.72e11),
    s("MU", "Micron Technology", "ai", 115.21, 1.29e11),
    s("INTC", "Intel Corp", "ai", 21.93, 9.50e10),

    /* --- Энергетика (n=10) --- */
    s("XOM", "Exxon Mobil", "energy", 113.01, 4.90e11),
    s("CVX", "Chevron Corp", "energy", 152.21, 2.80e11),
    s("COP", "ConocoPhillips", "energy", 95.08, 1.20e11),
    s("SLB", "SLB Ltd", "energy", 34.22, 4.90e10),
    s("EOG", "EOG Resources", "energy", 121.44, 6.80e10),
    s("OXY", "Occidental Petro", "energy", 44.49, 4.20e10),
    s("MPC", "Marathon Petroleum", "energy", 171.01, 5.40e10),
    s("PSX", "Phillips 66", "energy", 132.55, 5.30e10),
    s("VLO", "Valero Energy", "energy", 131.91, 4.10e10),
    s("KMI", "Kinder Morgan", "energy", 28.14, 6.20e10),

    /* --- Финансы (n=12) --- */
    s("JPM", "JPMorgan Chase", "fin", 294.85, 8.10e11),
    s("BAC", "Bank of America", "fin", 47.18, 3.55e11),
    s("WFC", "Wells Fargo", "fin", 78.62, 2.55e11),
    s("GS", "Goldman Sachs", "fin", 701.92, 2.15e11),
    s("MS", "Morgan Stanley", "fin", 141.90, 2.28e11),
    s("C", "Citigroup Inc", "fin", 89.17, 1.66e11),
    s("BLK", "BlackRock Inc", "fin", 1097.88, 1.70e11),
    s("SCHW", "Charles Schwab", "fin", 92.52, 1.68e11),
    s("AXP", "American Express", "fin", 308.87, 2.15e11),
    s("USB", "US Bancorp", "fin", 46.21, 7.20e10),
    s("PNC", "PNC Financial", "fin", 198.34, 7.80e10),
    s("PYPL", "PayPal Holdings", "fin", 70.77, 6.90e10)
  ];

  var INDICES = [
    { sym: "DXY", name: "Индекс доллара", base: 97.42, dec: 2 },
    { sym: "SPX", name: "S&P 500", base: 6389.45, dec: 2 },
    { sym: "IXIC", name: "Nasdaq Composite", base: 21108.32, dec: 2 },
    { sym: "DJI", name: "Dow Jones 30", base: 44901.92, dec: 2 },
    { sym: "STOXX50E", name: "Euro Stoxx 50", base: 5345.10, dec: 2 },
    { sym: "FTSE", name: "FTSE 100", base: 9184.20, dec: 2 },
    { sym: "N225", name: "Nikkei 225", base: 42388.75, dec: 2 },
    { sym: "HSI", name: "Hang Seng", base: 25142.60, dec: 2 },
    { sym: "VIX", name: "Индекс волатильности", base: 14.82, dec: 2 },
    { sym: "US10Y", name: "UST 10 лет, %", base: 4.281, dec: 3 }
  ];

  var METALS = [
    { sym: "XAU", name: "Золото, спот", unit: "$/унц", base: 3388.40, dec: 2 },
    { sym: "XAG", name: "Серебро, спот", unit: "$/унц", base: 38.12, dec: 3 },
    { sym: "XPT", name: "Платина, спот", unit: "$/унц", base: 1342.80, dec: 2 },
    { sym: "XPD", name: "Палладий, спот", unit: "$/унц", base: 1128.55, dec: 2 },
    { sym: "HG", name: "Медь, фьючерс", unit: "$/фунт", base: 4.462, dec: 4 }
  ];

  /* ============================== ГЕНЕРАТОР ============================== */
  function buildSeries(seed, base, days, vol) {
    var r = T.rng(seed), out = [], px = base * (1 - (r() * 0.22 + 0.02));
    for (var i = 0; i < days; i++) {
      px = px * (1 + T.gauss(r) * vol + 0.0016);
      out.push(+px.toFixed(4));
    }
    // подтягиваем хвост к базовой цене, чтобы «последняя» совпала с котировкой
    var k = base / out[out.length - 1];
    for (var j = 0; j < out.length; j++) {
      var wgt = j / (out.length - 1);
      out[j] = +(out[j] * (1 + (k - 1) * wgt)).toFixed(4);
    }
    return out;
  }

  function makeInstrument(def, kind) {
    var seed = "gmt:" + def.sym;
    var r = T.rng(seed + ":meta");
    var vol = kind === "index" ? 0.006 : kind === "metal" ? 0.009 : 0.019;
    var series = buildSeries(seed, def.base, 60, vol);
    var prev = series[series.length - 2];
    var price = series[series.length - 1];
    var intraday = [];
    var ir = T.rng(seed + ":intra"), ipx = prev;
    for (var i = 0; i < 24; i++) {
      ipx = ipx * (1 + T.gauss(ir) * vol * 0.34);
      intraday.push(+ipx.toFixed(4));
    }
    var kk = price / intraday[intraday.length - 1];
    for (var m = 0; m < intraday.length; m++)
      intraday[m] = +(intraday[m] * (1 + (kk - 1) * (m / (intraday.length - 1)))).toFixed(4);

    var lo52 = Math.min.apply(null, series) * (1 - r() * 0.06);
    var hi52 = Math.max.apply(null, series) * (1 + r() * 0.06);
    return {
      sym: def.sym, name: def.name, group: def.group || kind, kind: kind,
      dec: def.dec != null ? def.dec : (def.base >= 100 ? 2 : def.base >= 1 ? 2 : 4),
      unit: def.unit || null,
      mcap: def.mcap || null,
      base: def.base, prevClose: +prev.toFixed(4), price: price,
      open: +(prev * (1 + T.gauss(r) * vol * 0.5)).toFixed(4),
      high: price, low: price,
      vol: Math.round((0.6 + r() * 4) * (kind === "stock" ? 1e7 : 1e5)),
      wk52: [+lo52.toFixed(2), +hi52.toFixed(2)],
      series: series, intraday: intraday,
      chg: 0, chgPct: 0
    };
  }

  function recalc(it) {
    it.chg = +(it.price - it.prevClose).toFixed(4);
    it.chgPct = +((it.chg / it.prevClose) * 100).toFixed(3);
    it.high = Math.max(it.high, it.price);
    it.low = Math.min(it.low, it.price);
    it.series[it.series.length - 1] = it.price;
    it.intraday[it.intraday.length - 1] = it.price;
  }

  /* --------------------------- лента новостей --------------------------- */
  var WIRE_TPL = [
    ["ФИНАНСЫ", "Закрытие торгов: {IDX} зафиксировал {DIR2} день подряд, лидерами роста стали технологические компании"],
    ["ИИ", "Ведущие компании на рынке микросхем продолжают недельный рост; производители памяти отстают после осторожного прогноза"],
    ["ЭНЕРГИЯ", "Цены на нефть снижаются на фоне роста запасов; нефтесервисные компании под давлением"],
    ["МАКРО", "Данные по занятости оказались {DIR1} ожиданий — рынок сдвинул ожидания по ставке"],
    ["МЕТАЛЛЫ", "Золото удерживает диапазон, серебро {DIR1} на промышленном спросе"],
    ["ИИ", "{SYM} {DIR1} после публикации квартальных результатов: выручка ЦОД выше консенсуса"],
    ["ФИНАНСЫ", "Банковский сектор: кривая доходности стабилизировалась, чистая процентная маржа под наблюдением"],
    ["ЭНЕРГИЯ", "Хранилища газа в ЕС заполнены выше нормы для этого времени года"],
    ["МАКРО", "Индекс доллара {DIR1}; валюты развивающихся рынков реагируют разнонаправленно"],
    ["ИИ", "{SYM}: поставки ускоряются, срок ожидания заказов сократился"],
    ["МЕТАЛЛЫ", "Платиноиды: сокращение предложения поддерживает котировки"],
    ["ФИНАНСЫ", "{SYM} объявил обратный выкуп акций; бумага {DIR1} на постторгах"]
  ];
  function makeWire(count, seedKey, symbols) {
    var r = T.rng(seedKey), out = [], now = Date.now();
    for (var i = 0; i < count; i++) {
      var t = WIRE_TPL[Math.floor(r() * WIRE_TPL.length)];
      var sym = symbols[Math.floor(r() * symbols.length)];
      var text = t[1]
        .replace("{IDX}", ["S&P 500", "Nasdaq", "Dow Jones", "Euro Stoxx 50"][Math.floor(r() * 4)])
        .replace("{SYM}", sym)
        .replace("{DIR1}", r() > 0.5 ? "выше" : "ниже")
        .replace("{DIR2}", ["второй", "третий", "четвёртый"][Math.floor(r() * 3)]);
      out.push({ ts: now - i * (1000 * 60 * (2 + Math.floor(r() * 22))), tag: t[0], text: text, unread: i < 6 });
    }
    return out.sort(function (a, b) { return b.ts - a.ts; });
  }

  /* ============================== АДАПТЕРЫ ============================== */
  var adapters = {};

  /* --- DEMO: полностью офлайн, детерминированный --- */
  adapters.demo = {
    name: "demo",
    label: "DEMO/OFFLINE",
    init: function () {
      var map = {}, list = [];
      STOCKS.forEach(function (d) { var it = makeInstrument(d, "stock"); recalc(it); map[d.sym] = it; list.push(it); });
      INDICES.forEach(function (d) { var it = makeInstrument(d, "index"); recalc(it); map[d.sym] = it; list.push(it); });
      METALS.forEach(function (d) { var it = makeInstrument(d, "metal"); recalc(it); map[d.sym] = it; list.push(it); });
      this.map = map; this.list = list;
      this.wire = makeWire(24, "gmt:wire", STOCKS.map(function (x) { return x.sym; }));
      this.r = T.rng("gmt:tick");
      return Promise.resolve(this.snapshot());
    },
    /* один «тик»: лёгкое случайное блуждание + иногда новая новость */
    tick: function () {
      var r = this.r, self = this;
      this.list.forEach(function (it) {
        var vol = it.kind === "index" ? 0.0007 : it.kind === "metal" ? 0.0011 : 0.0022;
        it.price = +(it.price * (1 + T.gauss(r) * vol)).toFixed(4);
        recalc(it);
      });
      if (r() < 0.22) {
        var syms = STOCKS.map(function (x) { return x.sym; });
        var fresh = makeWire(1, "gmt:wire:" + Date.now(), syms)[0];
        fresh.ts = Date.now(); fresh.unread = true;
        self.wire.unshift(fresh);
        if (self.wire.length > 60) self.wire.pop();
      }
      return Promise.resolve(this.snapshot());
    },
    snapshot: function () {
      return { ts: Date.now(), map: this.map, list: this.list, wire: this.wire, source: "demo" };
    }
  };

  /* --- LIVE: подключаемый источник. Без настройки сеть НЕ трогаем. ---
     Настройка (консоль браузера):
       TERM.Data.configureLive({ url:"https://ваш-эндпоинт/quotes.json" })
     Ожидаемый формат ответа: { "AAPL": { "price": 232.18, "prevClose": 228.6 }, ... }
     Историю (60 сессий) LIVE берёт из DEMO-скелета, пока источник её не отдаёт. */
  adapters.live = {
    name: "live",
    label: "LIVE",
    init: function () {
      adapters.demo.init();
      this.map = adapters.demo.map; this.list = adapters.demo.list; this.wire = adapters.demo.wire;
      return this.tick();
    },
    tick: function () {
      var cfg = T.Store.get("live", null), self = this;
      if (!cfg || !cfg.url) {
        return Promise.reject(new Error("LIVE-источник не настроен: TERM.Data.configureLive({url:'…'})"));
      }
      return fetch(cfg.url, { cache: "no-store" })
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.json();
        })
        .then(function (json) {
          var applied = 0;
          for (var sym in json) {
            var it = self.map[sym]; if (!it) continue;
            var q = json[sym];
            if (q && q.price != null) {
              if (q.prevClose != null) it.prevClose = +q.prevClose;
              it.price = +q.price; recalc(it); applied++;
            }
          }
          if (!applied) throw new Error("источник не отдал ни одного известного тикера");
          return { ts: Date.now(), map: self.map, list: self.list, wire: self.wire, source: "live" };
        });
    }
  };

  /* ================================ ФИД ================================ */
  var Feed = {
    mode: "demo",
    snap: null,
    timer: null,
    paused: false,
    intervalMs: 1500,

    start: function (mode) {
      var self = this;
      this.mode = adapters[mode] ? mode : "demo";
      var ad = adapters[this.mode];
      return Promise.resolve()
        .then(function () { return ad.init(); })
        .then(function (snap) {
          self.snap = snap;
          T.bus.emit("data", snap);
          self.loop();
          return snap;
        })
        .catch(function (err) {
          if (self.mode !== "demo") {
            T.toast("LIVE недоступен (" + err.message + ") → переключено на DEMO");
            T.Store.set("mode", "demo");        // чтобы не пытаться снова при каждом открытии
            return self.start("demo");
          }
          T.toast("Ошибка данных: " + err.message);
        });
    },
    loop: function () {
      var self = this;
      if (this.timer) clearInterval(this.timer);
      this.timer = setInterval(function () {
        if (self.paused) return;
        var ad = adapters[self.mode];
        Promise.resolve()
          .then(function () { return ad.tick(); })
          .then(function (snap) { self.snap = snap; T.bus.emit("data", snap); })
          .catch(function (err) {
            if (self.mode !== "demo") {
              T.toast("LIVE прервался (" + err.message + ") → DEMO");
              self.setMode("demo");
            }
          });
      }, this.intervalMs);
    },
    setMode: function (mode) {
      T.Store.set("mode", mode);
      if (this.timer) clearInterval(this.timer);
      return this.start(mode);
    },
    setPaused: function (v) { this.paused = !!v; T.bus.emit("paused", this.paused); },
    get: function () { return this.snap; },
    sym: function (s) { return this.snap ? this.snap.map[s] : null; },
    byGroup: function (g) {
      if (!this.snap) return [];
      return this.snap.list.filter(function (it) { return it.group === g; });
    },
    stocks: function () {
      if (!this.snap) return [];
      return this.snap.list.filter(function (it) { return it.kind === "stock"; });
    },
    indices: function () {
      if (!this.snap) return [];
      var order = INDICES.map(function (d) { return d.sym; }), map = this.snap.map;
      return order.map(function (sy) { return map[sy]; }).filter(Boolean);
    },
    metals: function () {
      if (!this.snap) return [];
      var order = METALS.map(function (d) { return d.sym; }), map = this.snap.map;
      return order.map(function (sy) { return map[sy]; }).filter(Boolean);
    }
  };

  T.Data = {
    GROUPS: GROUPS, STOCKS: STOCKS, INDICES: INDICES, METALS: METALS,
    adapters: adapters,
    registerAdapter: function (name, impl) { adapters[name] = impl; },
    configureLive: function (cfg) {
      T.Store.set("live", cfg || null);
      T.toast(cfg && cfg.url ? "LIVE-источник задан: " + cfg.url : "LIVE-источник сброшен");
      return cfg;
    },
    Feed: Feed
  };
  T.Feed = Feed;
})(window);
