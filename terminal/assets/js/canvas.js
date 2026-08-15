/* =========================================================================
   canvas.js — рабочее поле: панели, drag & drop, ресайз, свернуть/закрыть,
   z-порядок, сохранение раскладки в localStorage, режим потока для узких
   экранов, лаунчер закрытых панелей.
   ========================================================================= */
(function (w) {
  "use strict";
  var T = w.TERM, el = T.el, Store = T.Store;
  var GRID = 8, HD = 26, FLOW_W = 900;

  function Canvas(host, launcher) {
    this.host = host;
    this.launcher = launcher;
    this.panels = {};          // id -> panel object
    this.order = [];           // порядок регистрации
    this.z = 10;
    this.flow = w.innerWidth < FLOW_W;
    var self = this;
    w.addEventListener("resize", T.throttle(function () { self.checkFlow(); }, 200));
    document.addEventListener("mousedown", function (e) {
      if (!launcher.contains(e.target) && e.target.id !== "btn-add") launcher.classList.remove("open");
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") launcher.classList.remove("open");
    });
  }

  /* ---------------------------- регистрация ---------------------------- */
  Canvas.prototype.add = function (def) {
    var self = this;
    var saved = Store.getLayout(def.id) || {};
    var rect = {
      x: saved.x != null ? saved.x : def.rect.x,
      y: saved.y != null ? saved.y : def.rect.y,
      w: saved.w != null ? saved.w : def.rect.w,
      h: saved.h != null ? saved.h : def.rect.h,
      min: !!saved.min, closed: !!saved.closed, pin: !!saved.pin
    };

    var node = el("div", { class: "panel", "data-id": def.id });
    var hd = el("div", { class: "p-hd" });
    hd.appendChild(el("span", { class: "p-num" }, T.esc(def.num)));
    hd.appendChild(el("span", { class: "p-title" }, T.esc(def.title)));
    var as = el("span", { class: "p-as" }, "");
    hd.appendChild(as);
    hd.appendChild(el("span", { class: "p-sp" }));

    var bPin = el("button", { class: "p-btn", title: "Закрепить (запретить перетаскивание)", type: "button" }, "⊹");
    var bMin = el("button", { class: "p-btn", title: "Свернуть", type: "button" }, "—");
    var bMax = el("button", { class: "p-btn", title: "Развернуть на всю ширину", type: "button" }, "□");
    var bCls = el("button", { class: "p-btn", title: "Закрыть", type: "button" }, "×");
    hd.appendChild(bPin); hd.appendChild(bMin); hd.appendChild(bMax); hd.appendChild(bCls);

    var body = el("div", { class: "p-body" });
    var grip = el("div", { class: "p-grip", title: "Изменить размер" });
    node.appendChild(hd); node.appendChild(body); node.appendChild(grip);
    this.host.appendChild(node);

    var p = { def: def, node: node, body: body, head: hd, asEl: as, rect: rect, api: null };
    this.panels[def.id] = p;
    this.order.push(def.id);

    this.applyRect(p);
    if (rect.closed) node.classList.add("closed");
    if (rect.min) node.classList.add("min");
    if (rect.pin) node.classList.add("pinned");
    bPin.classList.toggle("on", rect.pin);

    bPin.addEventListener("click", function (e) {
      e.stopPropagation(); p.rect.pin = !p.rect.pin;
      node.classList.toggle("pinned", p.rect.pin); bPin.classList.toggle("on", p.rect.pin); self.persist(p);
    });
    bMin.addEventListener("click", function (e) {
      e.stopPropagation(); p.rect.min = !p.rect.min;
      node.classList.toggle("min", p.rect.min); self.persist(p);
    });
    bMax.addEventListener("click", function (e) {
      e.stopPropagation();
      if (self.flow) return;
      if (p.prev) { p.rect = p.prev; p.prev = null; }
      else {
        p.prev = { x: p.rect.x, y: p.rect.y, w: p.rect.w, h: p.rect.h, min: p.rect.min, closed: false, pin: p.rect.pin };
        p.rect = { x: 8, y: p.rect.y, w: self.host.clientWidth - 24, h: Math.max(p.rect.h, 460), min: false, closed: false, pin: p.rect.pin };
      }
      node.classList.remove("min");
      self.applyRect(p); self.persist(p); self.resized(p);
    });
    bCls.addEventListener("click", function (e) {
      e.stopPropagation(); self.close(def.id);
    });

    node.addEventListener("mousedown", function () { self.focus(def.id); });
    this.bindDrag(p, hd);
    this.bindResize(p, grip);

    if (def.mount) {
      p.api = {
        id: def.id,
        body: body,
        setStatus: function (txt) { as.textContent = txt || ""; },
        width: function () { return body.clientWidth; },
        height: function () { return body.clientHeight; }
      };
      try { def.mount(body, p.api); } catch (err) { body.appendChild(el("div", { class: "hint" }, "Ошибка виджета: " + T.esc(err.message))); }
    }
    return p;
  };

  /* ---------------------------- геометрия ---------------------------- */
  Canvas.prototype.applyRect = function (p) {
    if (this.flow) return;
    var r = p.rect;
    p.node.style.left = r.x + "px";
    p.node.style.top = r.y + "px";
    p.node.style.width = r.w + "px";
    p.node.style.height = r.h + "px";
  };
  Canvas.prototype.persist = function (p) {
    Store.setLayout(p.def.id, {
      x: p.rect.x, y: p.rect.y, w: p.rect.w, h: p.rect.h,
      min: !!p.rect.min, closed: !!p.rect.closed, pin: !!p.rect.pin
    });
  };
  Canvas.prototype.focus = function (id) {
    var p = this.panels[id]; if (!p) return;
    for (var k in this.panels) this.panels[k].node.classList.remove("focus");
    p.node.classList.add("focus");
    p.node.style.zIndex = ++this.z;
  };
  Canvas.prototype.resized = function (p) {
    T.bus.emit("resize:" + p.def.id, p.api);
    T.bus.emit("panel:resize", p.def.id);
  };

  /* ------------------------------ drag ------------------------------ */
  Canvas.prototype.bindDrag = function (p, handle) {
    var self = this, start = null;
    handle.addEventListener("mousedown", function (e) {
      if (self.flow || p.rect.pin || e.button !== 0) return;
      if (e.target.classList.contains("p-btn")) return;
      e.preventDefault();
      start = { mx: e.clientX, my: e.clientY, x: p.rect.x, y: p.rect.y };
      self.host.classList.add("dragging");
      handle.style.cursor = "grabbing";
      document.addEventListener("mousemove", move);
      document.addEventListener("mouseup", up);
    });
    function move(e) {
      if (!start) return;
      var nx = start.x + (e.clientX - start.mx), ny = start.y + (e.clientY - start.my);
      p.rect.x = Math.max(0, Math.round(nx / GRID) * GRID);
      p.rect.y = Math.max(0, Math.round(ny / GRID) * GRID);
      self.applyRect(p);
    }
    function up() {
      start = null;
      self.host.classList.remove("dragging");
      handle.style.cursor = "";
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
      self.persist(p);
      self.growHost();
    }
  };

  /* ----------------------------- resize ----------------------------- */
  Canvas.prototype.bindResize = function (p, grip) {
    var self = this, start = null;
    grip.addEventListener("mousedown", function (e) {
      if (self.flow || e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      start = { mx: e.clientX, my: e.clientY, w: p.rect.w, h: p.rect.h };
      document.addEventListener("mousemove", move);
      document.addEventListener("mouseup", up);
    });
    function move(e) {
      if (!start) return;
      p.rect.w = Math.max(240, Math.round((start.w + e.clientX - start.mx) / GRID) * GRID);
      p.rect.h = Math.max(90, Math.round((start.h + e.clientY - start.my) / GRID) * GRID);
      self.applyRect(p);
    }
    function up() {
      start = null;
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
      self.persist(p); self.resized(p); self.growHost();
    }
  };

  /* --------------------------- открыть/закрыть --------------------------- */
  Canvas.prototype.close = function (id) {
    var p = this.panels[id]; if (!p) return;
    p.rect.closed = true; p.node.classList.add("closed"); this.persist(p); this.renderLauncher();
  };
  Canvas.prototype.open = function (id) {
    var p = this.panels[id]; if (!p) return;
    p.rect.closed = false; p.node.classList.remove("closed");
    this.persist(p); this.focus(id); this.resized(p); this.renderLauncher();
  };
  Canvas.prototype.reset = function () {
    Store.clearLayout();
    for (var i = 0; i < this.order.length; i++) {
      var p = this.panels[this.order[i]], d = p.def.rect;
      p.prev = null;
      p.rect = { x: d.x, y: d.y, w: d.w, h: d.h, min: false, closed: false, pin: false };
      p.node.classList.remove("closed", "min", "pinned");
      var b = p.head.querySelector(".p-btn"); if (b) b.classList.remove("on");
      this.applyRect(p); this.persist(p); this.resized(p);
    }
    this.renderLauncher(); this.growHost();
  };

  /* --------------------------- поток/канвас --------------------------- */
  Canvas.prototype.checkFlow = function () {
    var flow = w.innerWidth < FLOW_W;
    if (flow !== this.flow) {
      this.flow = flow;
      document.body.classList.toggle("flow", flow);
      if (!flow) for (var k in this.panels) this.applyRect(this.panels[k]);
      for (var id in this.panels) this.resized(this.panels[id]);
    } else if (!flow) {
      for (var j in this.panels) this.resized(this.panels[j]);
    }
    this.growHost();
  };
  Canvas.prototype.growHost = function () {
    if (this.flow) { this.host.style.minHeight = ""; return; }
    var max = 0;
    for (var k in this.panels) {
      var p = this.panels[k];
      if (p.rect.closed) continue;
      var bottom = p.rect.y + (p.rect.min ? HD : p.rect.h);
      if (bottom > max) max = bottom;
    }
    this.host.style.minHeight = (max + 40) + "px";
  };

  /* ------------------------------ лаунчер ------------------------------ */
  Canvas.prototype.renderLauncher = function () {
    var self = this, L = this.launcher;
    T.clear(L);
    L.appendChild(el("div", { class: "lh" }, "ЗАКРЫТЫЕ ПАНЕЛИ"));
    var any = false;
    for (var i = 0; i < this.order.length; i++) {
      var p = this.panels[this.order[i]];
      if (!p.rect.closed) continue;
      any = true;
      (function (p) {
        var b = el("button", { type: "button" });
        b.appendChild(el("span", { class: "n" }, T.esc(p.def.num)));
        b.appendChild(el("span", {}, T.esc(p.def.title)));
        b.addEventListener("click", function () { self.open(p.def.id); L.classList.remove("open"); });
        L.appendChild(b);
      })(p);
    }
    if (!any) L.appendChild(el("div", { class: "empty" }, "Все панели открыты"));
  };
  Canvas.prototype.toggleLauncher = function (anchor) {
    var L = this.launcher;
    if (L.classList.contains("open")) { L.classList.remove("open"); return; }
    this.renderLauncher();
    var r = anchor.getBoundingClientRect();
    L.style.left = Math.max(8, Math.min(r.left, w.innerWidth - 250)) + "px";
    L.style.top = (r.bottom + 2) + "px";
    L.classList.add("open");
  };

  T.Canvas = Canvas;
})(window);
