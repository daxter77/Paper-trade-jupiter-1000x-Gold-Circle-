/*
 * Paper 1000x — herramientas de dibujo estilo TradingView sobre el gráfico real de Jupiter
 * Los dibujos se guardan en precio y hora, así que siguen al gráfico cuando se mueve o
 * cambia de escala. Se guardan por mercado.
 */
(function (root) {
  'use strict';
  const E = root.PaperEngine, Feed = root.PaperFeed, Store = root.PaperStore, Trader = root.PaperTrader;

  const COLORS = ['#f5c542', '#f4f4f4', '#34e0a1', '#ff6b81', '#60a5fa', '#a78bfa', '#ff9f43'];
  const NAMES = { hline: 'Línea horizontal', trend: 'Tendencia', rect: 'Zona', pen: 'Lápiz', text: 'Texto', marker: 'Marcador' };
  const I = (d, extra) => '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"' + (extra || '') + '>' + d + '</svg>';
  const ICON = {
    cursor: I('<path d="M5 3l14 7-6 2-2 6z"/>'),
    select: I('<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>'),
    hline: I('<path d="M3 12h18"/><circle cx="7" cy="12" r="1.6" fill="currentColor"/>'),
    trend: I('<path d="M5 19L19 5"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/>'),
    rect: I('<rect x="4" y="6" width="16" height="12" rx="1.5"/>'),
    pen: I('<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>'),
    text: I('<path d="M5 6h14M12 6v13M9 19h6"/>'),
    marker: I('<path d="M6 21V4"/><path d="M6 4h11l-2.5 4L17 12H6"/>'),
    ruler: I('<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>'),
    alert: I('<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 20a2 2 0 004 0"/>'),
    limit: I('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),
    eraser: I('<path d="M16 3l5 5-10 10H6l-3-3z"/><path d="M11 18h10"/>'),
    undo: I('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>'),
    eye: I('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    eyeOff: I('<path d="M3 3l18 18"/><path d="M10.6 6.1A10 10 0 0112 6c6 0 10 6 10 6a17 17 0 01-3 3.6M6.6 6.6C3.9 8.4 2 12 2 12s4 6 10 6a9.7 9.7 0 004.4-1"/>'),
    trash: I('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
    collapse: I('<path d="M15 6l-6 6 6 6"/>'),
    expand: I('<path d="M4 20l4-1 11-11-3-3L5 16z"/>'),
    list: I('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>'),
    close: I('<path d="M6 6l12 12M18 6L6 18"/>'),
    grip: I('<circle cx="9" cy="8" r="1"/><circle cx="15" cy="8" r="1"/><circle cx="9" cy="16" r="1"/><circle cx="15" cy="16" r="1"/>')
  };
  const TOOLS = [
    ['cursor', 'Cursor: usar el gráfico de Jupiter (Esc)'],
    ['select', 'Seleccionar y mover (V) · Supr borra · doble clic edita'],
    '|',
    ['pen', 'Lápiz (P)'],
    ['hline', 'Línea horizontal: máximos, mínimos, límites (H)'],
    ['trend', 'Línea de tendencia (T)'],
    ['rect', 'Zona (Z)'],
    ['text', 'Texto (A)'],
    ['marker', 'Marcador (K)'],
    ['ruler', 'Medir % y PnL (Q)'],
    ['eraser', 'Borrador (E)']
  ];
  const KEYS = { v: 'select', h: 'hline', t: 'trend', z: 'rect', p: 'pen', a: 'text', k: 'marker', q: 'ruler', b: 'alert', o: 'limit', e: 'eraser' };
  const NEEDS_TIME = { trend: 1, rect: 1, pen: 1, text: 1, marker: 1, ruler: 1 };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const Draw = {
    UI: null,
    temp: null,
    ruler: null,
    sel: null,
    hover: null,
    drag: null,
    mouse: null,
    undoStack: {},

    init(ui) {
      this.UI = ui;
      const sh = ui.sh;
      const cv = document.createElement('canvas');
      cv.className = 'dcv';
      ui.wrap.appendChild(cv);
      this.cv = cv;
      const bar = document.createElement('div');
      bar.className = 'dbar hidden';
      bar.innerHTML = this.barHtml();
      ui.wrap.appendChild(bar);
      this.bar = bar;
      this.barPos = Store.state.ui.drawBarPos || null;
      bar.addEventListener('click', (e) => this.onBarClick(e));
      bar.addEventListener('pointerover', (e) => { const r = e.target.closest('[data-dlid]'); const id = r ? r.dataset.dlid : null; if (id !== this.hover) { this.hover = id; this.render(); } });
      bar.addEventListener('pointerleave', () => { if (this.hover) { this.hover = null; this.render(); } });
      bar.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        const g = e.target.closest('.dgrip');
        if (!g || !this.UI.axis) return;
        const r = bar.getBoundingClientRect();
        this.barDrag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
        g.setPointerCapture(e.pointerId);
      });
      bar.addEventListener('pointermove', (e) => {
        if (!this.barDrag || !this.UI.axis) return;
        const [cl, ct] = this.UI.axis.rect;
        this.barPos = { dx: e.clientX - this.barDrag.dx - cl, dy: e.clientY - this.barDrag.dy - ct };
        this.layout(true);
      });
      bar.addEventListener('pointerup', () => { if (this.barDrag) { this.barDrag = null; if (this.barPos) Store.setUi({ drawBarPos: this.barPos }); } });
      cv.addEventListener('pointerdown', (e) => this.down(e));
      cv.addEventListener('pointermove', (e) => this.move(e));
      cv.addEventListener('pointerup', (e) => this.up(e));
      cv.addEventListener('pointerleave', () => { this.mouse = null; if (!this.drag && !this.temp) this.render(); });
      cv.addEventListener('dblclick', (e) => this.dbl(e));
      cv.addEventListener('contextmenu', (e) => { if (this.tool() !== 'cursor') { e.preventDefault(); this.setTool('cursor'); } });
      void sh;
    },

    barHtml() {
      const ui = Store.state.ui;
      let h = '<span class="dgrip" title="Arrastrar la barra">' + ICON.grip + '</span>';
      TOOLS.forEach((t) => {
        if (t === '|') { h += '<span class="dsep"></span>'; return; }
        h += '<button class="dt' + (ui.drawTool === t[0] ? ' on' : '') + '" data-dt="' + t[0] + '" title="' + esc(t[1]) + '">' + ICON[t[0]] + '</button>';
      });
      h += '<span class="dsep"></span>';
      h += '<button class="dt dcolor" data-da="color" title="Color"><i style="background:' + ui.drawColor + '"></i></button>';
      h += '<button class="dt" data-da="undo" title="Deshacer (Ctrl+Z)">' + ICON.undo + '</button>';
      h += '<button class="dt' + (ui.drawHidden ? ' on' : '') + '" data-da="hide" title="Ocultar / mostrar dibujos">' + (ui.drawHidden ? ICON.eyeOff : ICON.eye) + '</button>';
      h += '<button class="dt' + (this.listOpen ? ' on' : '') + '" data-da="list" title="Mis dibujos: borrar uno a uno">' + ICON.list + '<b class="dcount">' + (this.list().length || '') + '</b></button>';
      h += '<button class="dt" data-da="clear" title="Borrar todos los dibujos de este mercado">' + ICON.trash + '</button>';
      h += '<span class="dsep"></span>';
      h += '<button class="dt" data-da="close" title="Cerrar herramientas (los dibujos se quedan)">' + ICON.close + '</button>';
      h += '<div class="dpal hidden">' + COLORS.map((c) => '<button data-dc="' + c + '" style="background:' + c + '"></button>').join('') + '</div>';
      h += '<div class="dlist' + (this.listOpen ? '' : ' hidden') + '">' + this.listHtml() + '</div>';
      return h;
    },

    listHtml() {
      const list = this.list();
      if (!list.length) return '<div class="dl-empty">Aún no hay dibujos en ' + (this.market() || 'este mercado') + '.</div>';
      return '<div class="dl-h">Dibujos de ' + this.market() + '</div>' + list.slice().reverse().map((x) => {
        let info = '';
        if (x.type === 'hline') info = this.UI.fmtAxis(x.pts[0].p);
        else if (x.type === 'rect') info = this.UI.fmtAxis(Math.min(x.pts[0].p, x.pts[1].p)) + ' – ' + this.UI.fmtAxis(Math.max(x.pts[0].p, x.pts[1].p));
        else if (x.type === 'trend') info = this.UI.fmtAxis(x.pts[0].p) + ' → ' + this.UI.fmtAxis(x.pts[1].p);
        else if (x.type === 'text' || x.type === 'marker') info = x.text ? '«' + esc(x.text.slice(0, 18)) + '»' : this.UI.fmtAxis(x.pts[0].p);
        return '<div class="dl-r" data-dlid="' + x.id + '"><i style="background:' + x.color + '"></i><span>' + NAMES[x.type] + '</span><span class="dl-i">' + info + '</span><button data-dldel="' + x.id + '" title="Borrar">' + ICON.close + '</button></div>';
      }).join('');
    },

    refreshBar() {
      const open = !!Store.state.ui.drawBarOpen;
      this.bar.innerHTML = this.barHtml();
      this.bar.classList.toggle('open', open);
      const b = this.UI.$ && this.UI.$.drawBtn;
      if (b) b.classList.toggle('on', open);
    },

    // actualiza el contador y la lista sin cerrar la paleta
    syncCount() {
      const c = this.bar && this.bar.querySelector('.dcount');
      if (c) c.textContent = this.list().length || '';
      const l = this.bar && this.bar.querySelector('.dlist');
      if (l && this.listOpen) l.innerHTML = this.listHtml();
    },

    open(tool) {
      Store.setUi({ drawBarOpen: true }, true);
      this.refreshBar();
      this.layout(true);
      if (tool) this.setTool(tool);
      this.bar.classList.remove('pop'); void this.bar.offsetWidth; this.bar.classList.add('pop');
    },

    close() {
      this.listOpen = false;
      this.sel = null; this.ruler = null; this.temp = null;
      Store.setUi({ drawBarOpen: false, drawTool: 'cursor' }, true);
      this.refreshBar();
      this.applyPointer();
      this.render();
      if (this.UI.applyUiState) this.UI.applyUiState();
    },

    onBarClick(e) {
      const del = e.target.closest('[data-dldel]');
      if (del) { this.remove(del.dataset.dldel); return; }
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.dt) return this.setTool(d.dt);
      if (d.dc) { Store.setUi({ drawColor: d.dc }); if (this.sel) this.recolor(this.sel, d.dc); this.refreshBar(); return; }
      if (d.da === 'close') return this.close();
      if (d.da === 'color') { this.bar.querySelector('.dpal').classList.toggle('hidden'); return; }
      if (d.da === 'undo') { this.undo(); return this.refreshBar(); }
      if (d.da === 'hide') { Store.setUi({ drawHidden: !Store.state.ui.drawHidden }); this.refreshBar(); return this.render(); }
      if (d.da === 'list') { this.listOpen = !this.listOpen; return this.refreshBar(); }
      if (d.da === 'clear') {
        const mk = this.market(); const n = this.list().length;
        if (!mk || !n) return this.UI.toast('warn', 'Nada que borrar', 'No hay dibujos en este mercado.');
        return this.UI.confirm('Borrar dibujos', 'Se borrarán los ' + n + ' dibujos de ' + mk + '. Puedes deshacerlo con Ctrl+Z.', 'Borrar todo', () => { this.save([], true); this.refreshBar(); });
      }
    },

    tool() { return Store.state.ui.drawTool || 'cursor'; },

    setTool(t) {
      if (NEEDS_TIME[t] && this.UI.axis && !this.UI.axis.ta) {
        this.UI.toast('warn', 'Sin eje de tiempo', 'En este marco temporal solo se pueden usar líneas horizontales, alertas y límites.');
        t = 'cursor';
      }
      if (t === this.tool() && t !== 'cursor') t = 'cursor';
      if (t !== 'cursor' && !Store.state.ui.drawBarOpen && (t in { select: 1, pen: 1, hline: 1, trend: 1, rect: 1, text: 1, marker: 1, ruler: 1, eraser: 1 })) Store.setUi({ drawBarOpen: true }, true);
      Store.setUi({ drawTool: t });
      if (t !== 'select') this.sel = null;
      this.temp = null;
      if (t !== 'ruler') this.ruler = null;
      this.refreshBar();
      this.layout();
      this.render();
    },

    applyPointer() {
      const active = this.tool() !== 'cursor' && this.visible;
      this.cv.style.pointerEvents = active ? 'auto' : 'none';
      this.cv.style.cursor = { select: 'default', eraser: 'cell', text: 'text' }[this.tool()] || 'crosshair';
    },

    market() {
      const ps = this.UI.pageState();
      return ps.markets.length > 1 ? null : ps.market;
    },

    list() {
      const mk = this.market();
      const d = Store.state.drawings || {};
      return mk && Array.isArray(d[mk]) ? d[mk] : [];
    },

    save(list, pushUndo) {
      const mk = this.market();
      if (!mk) return;
      if (pushUndo !== false) {
        const st = this.undoStack[mk] = this.undoStack[mk] || [];
        st.push(JSON.stringify(this.list()));
        if (st.length > 60) st.shift();
      }
      Store.state.drawings = Object.assign({}, Store.state.drawings || {}, { [mk]: list });
      this.render();
      this.syncCount();
      return Store.mutate((s) => { s.drawings = Object.assign({}, s.drawings || {}, { [mk]: list }); });
    },

    undo() {
      const mk = this.market();
      const st = mk && this.undoStack[mk];
      if (!st || !st.length) { this.UI.toast('warn', 'Nada que deshacer', ''); return; }
      this.sel = null;
      this.save(JSON.parse(st.pop()), false);
    },

    add(d) {
      d.id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      d.color = d.color || Store.state.ui.drawColor;
      this.save(this.list().concat([d]));
      return d;
    },

    recolor(id, color) {
      this.save(this.list().map((d) => (d.id === id ? Object.assign({}, d, { color }) : d)));
    },

    remove(id) {
      this.save(this.list().filter((d) => d.id !== id));
      if (this.sel === id) this.sel = null;
    },

    // ---------------------------------------------------------------- geometría
    ax() { return this.UI.axis; },
    p2y(p) { const a = this.ax(); return a.a * p + a.b; },
    y2p(y) { const a = this.ax(); return (y - a.b) / a.a; },
    t2x(t) { const a = this.ax(); return a.ta ? a.ta * (a.t0s + (t - a.t0abs) / 1000) + a.tb : null; },
    x2t(x) { const a = this.ax(); return a.ta ? a.t0abs + ((x - a.tb) / a.ta - a.t0s) * 1000 : null; },
    evPt(e) { const r = this.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; },
    toTP(pt) { return { t: this.x2t(pt.x), p: this.y2p(pt.y) }; },
    toXY(q) { return { x: q.t != null ? this.t2x(q.t) : null, y: this.p2y(q.p) }; },
    right() { return this.ax().axisX - 6; },

    distSeg(p, a, b) {
      const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
      let t = l2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2 : 0;
      t = Math.max(0, Math.min(1, t));
      return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
    },

    hit(pt) {
      const list = this.list();
      for (let i = list.length - 1; i >= 0; i--) {
        const d = list[i];
        const ps = d.pts.map((q) => this.toXY(q));
        let dist = Infinity, handle = -1;
        ps.forEach((q, k) => { if (q.x != null && Math.hypot(pt.x - q.x, pt.y - q.y) < 7) handle = k; });
        if (d.type === 'hline') dist = Math.abs(pt.y - ps[0].y);
        else if (d.type === 'trend') dist = this.distSeg(pt, ps[0], ps[1]);
        else if (d.type === 'rect') {
          const x1 = Math.min(ps[0].x, ps[1].x), x2 = Math.max(ps[0].x, ps[1].x), y1 = Math.min(ps[0].y, ps[1].y), y2 = Math.max(ps[0].y, ps[1].y);
          dist = pt.x >= x1 - 4 && pt.x <= x2 + 4 && pt.y >= y1 - 4 && pt.y <= y2 + 4 ? 0 : Infinity;
        } else if (d.type === 'pen') {
          for (let k = 1; k < ps.length; k++) dist = Math.min(dist, this.distSeg(pt, ps[k - 1], ps[k]));
        } else if (d.type === 'text' || d.type === 'marker') {
          dist = Math.hypot(pt.x - ps[0].x, pt.y - ps[0].y) < 18 ? 0 : Infinity;
          if (d.type === 'text' && d._bbox) { const b = d._bbox; if (pt.x >= b[0] && pt.x <= b[2] && pt.y >= b[1] && pt.y <= b[3]) dist = 0; }
        }
        if (dist < 7 || handle >= 0) return { d, handle: d.type === 'hline' ? -1 : handle };
      }
      return null;
    },

    // ---------------------------------------------------------------- ratón
    down(e) {
      const ax = this.ax();
      if (!ax || e.button !== 0) return;
      const pt = this.evPt(e);
      const tool = this.tool();
      const tp = this.toTP(pt);
      this.cv.setPointerCapture(e.pointerId);
      this.ruler = tool === 'ruler' ? null : this.ruler;
      if (tool === 'hline') { this.add({ type: 'hline', pts: [{ p: tp.p }] }); if (!e.shiftKey) this.setTool('cursor'); return; }
      if (tool === 'marker') { this.add({ type: 'marker', pts: [tp], text: '' }); if (!e.shiftKey) this.setTool('cursor'); return; }
      if (tool === 'text') { this.askText('', (txt) => { if (txt) this.add({ type: 'text', pts: [tp], text: txt }); }); this.setTool('cursor'); return; }
      if (tool === 'alert') { this.UI.addAlertAt(this.market(), tp.p); this.setTool('cursor'); return; }
      if (tool === 'limit') { this.UI.setLimitPrice(tp.p); this.setTool('cursor'); return; }
      if (tool === 'eraser') { const h = this.hit(pt); if (h) this.remove(h.d.id); return; }
      if (tool === 'select') {
        const h = this.hit(pt);
        this.sel = h ? h.d.id : null;
        if (h) this.drag = { id: h.d.id, handle: h.handle, start: tp, orig: JSON.parse(JSON.stringify(h.d.pts)), moved: false };
        this.render();
        return;
      }
      if (tool === 'trend' || tool === 'rect' || tool === 'ruler') { this.temp = { type: tool, color: Store.state.ui.drawColor, pts: [tp, Object.assign({}, tp)], start: pt }; return; }
      if (tool === 'pen') { this.temp = { type: 'pen', color: Store.state.ui.drawColor, pts: [tp], lastPx: pt }; }
    },

    move(e) {
      if (!this.ax()) return;
      const pt = this.evPt(e);
      this.mouse = pt;
      const tp = this.toTP(pt);
      if (this.temp) {
        if (this.temp.type === 'pen') {
          if (Math.hypot(pt.x - this.temp.lastPx.x, pt.y - this.temp.lastPx.y) >= 2 && this.temp.pts.length < 800) { this.temp.pts.push(tp); this.temp.lastPx = pt; }
        } else this.temp.pts[1] = tp;
      } else if (this.drag) {
        const list = this.list();
        const d = list.find((x) => x.id === this.drag.id);
        if (d) {
          const dt = (tp.t || 0) - (this.drag.start.t || 0), dp = tp.p - this.drag.start.p;
          d.pts = this.drag.orig.map((q, k) => {
            if (this.drag.handle >= 0 && k !== this.drag.handle) return Object.assign({}, q);
            return { t: q.t != null ? q.t + dt : q.t, p: q.p + dp };
          });
          this.drag.moved = true;
        }
      } else if (this.tool() === 'select' || this.tool() === 'eraser') {
        const h = this.hit(pt);
        this.hover = h ? h.d.id : null;
        this.cv.style.cursor = h ? (this.tool() === 'eraser' ? 'cell' : 'move') : 'default';
      }
      this.render();
    },

    up(e) {
      try { this.cv.releasePointerCapture(e.pointerId); } catch (x) { /* */ }
      if (this.temp) {
        const t = this.temp; this.temp = null;
        if (t.type === 'pen') { if (t.pts.length > 1) this.add({ type: 'pen', pts: t.pts, color: t.color }); this.render(); return; }
        const a = this.toXY(t.pts[0]), b = this.toXY(t.pts[1]);
        const big = Math.hypot(a.x - b.x, a.y - b.y) > 4;
        if (t.type === 'ruler') { this.ruler = big ? t : null; this.render(); return; }
        if (big) this.add({ type: t.type, pts: t.pts, color: t.color });
        if (!e.shiftKey) this.setTool('cursor');
        this.render();
        return;
      }
      if (this.drag) {
        const dr = this.drag; this.drag = null;
        if (dr.moved) {
          const list = this.list();
          const cur = list.find((x) => x.id === dr.id);
          const undoList = list.map((x) => (x.id === dr.id ? Object.assign({}, x, { pts: dr.orig }) : x));
          const mk = this.market();
          (this.undoStack[mk] = this.undoStack[mk] || []).push(JSON.stringify(undoList));
          this.save(list.map((x) => (x.id === dr.id ? Object.assign({}, cur) : x)), false);
        }
      }
    },

    dbl(e) {
      if (this.tool() !== 'select') return;
      const h = this.hit(this.evPt(e));
      if (h && (h.d.type === 'text' || h.d.type === 'marker' || h.d.type === 'hline')) {
        this.askText(h.d.text || '', (txt) => this.save(this.list().map((x) => (x.id === h.d.id ? Object.assign({}, x, { text: txt }) : x))));
      }
    },

    askText(init, cb) {
      const m = this.UI.modal('<h2>Texto</h2><div class="field"><input type="text" data-tx maxlength="80" style="width:100%;background:var(--bg2);border:1px solid var(--line2);border-radius:9px;padding:8px 10px;outline:0" value="' + esc(init) + '" placeholder="Escribe una nota para el gráfico"></div><div class="actions"><button class="btn" data-act="modalClose">Cancelar</button><button class="btn solid" data-ok>Poner</button></div>');
      const inp = m.querySelector('[data-tx]');
      setTimeout(() => inp.focus(), 30);
      const ok = () => { const v = inp.value.trim(); this.UI.closeModal(); cb(v); };
      m.querySelector('[data-ok]').addEventListener('click', ok);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
    },

    onKey(e, k) {
      if (Store.state.settings.drawTools === false || !this.visible) return false;
      if ((e.ctrlKey || e.metaKey) && k === 'z') { this.undo(); return true; }
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      if (k === 'escape' && (this.tool() !== 'cursor' || this.ruler || this.sel)) { this.sel = null; this.ruler = null; this.setTool('cursor'); return true; }
      if (k === 'escape' && Store.state.ui.drawBarOpen) { this.close(); return true; }
      if ((k === 'delete' || k === 'backspace') && this.sel) { this.remove(this.sel); return true; }
      if (k === 'd' && !e.shiftKey) { this.UI.action('draw'); return true; }
      if (KEYS[k]) { if (!Store.state.ui.drawBarOpen && KEYS[k] !== 'alert' && KEYS[k] !== 'limit') this.open(); this.setTool(KEYS[k]); return true; }
      return false;
    },

    // ---------------------------------------------------------------- dibujo
    layout(forceBar) {
      const ax = this.ax();
      const on = !!ax && Store.state.settings.drawTools !== false && this.UI.pageState().on1000x && !!this.market();
      this.visible = on;
      const barOn = on && !!Store.state.ui.drawBarOpen;
      this.bar.classList.toggle('hidden', !barOn);
      if (!on) { this.cv.style.display = 'none'; this.applyPointer(); return; }
      const [left, top, w, h] = ax.rect;
      const dpr = window.devicePixelRatio || 1;
      const geo = left + ',' + top + ',' + w + ',' + h + ',' + dpr;
      this.cv.style.display = 'block';
      if (this._geo !== geo) {
        this._geo = geo;
        this.cv.style.left = left + 'px'; this.cv.style.top = top + 'px';
        this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
        this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
      }
      if (barOn) this.placeBar(left, top, w, forceBar);
      this.applyPointer();
    },

    placeBar(left, top, w, force) {
      const bw = this.bar.offsetWidth || 440, bh = this.bar.offsetHeight || 38;
      const right = left + (this.ax().axisX || w) - 8;
      let x, y;
      if (this.barPos) { x = left + this.barPos.dx; y = top + this.barPos.dy; }
      else {
        // arriba del gráfico, centrada; si el panel la tapa, se aparta
        const pr = this.UI.visible ? this.UI.$.panel.getBoundingClientRect() : null;
        const hits = (bx, by) => pr && bx < pr.right + 6 && bx + bw > pr.left - 6 && by < pr.bottom && by + bh > pr.top;
        const cands = [left + Math.max(8, (right - left - bw) / 2), left + 8, right - bw];
        y = top + 8;
        x = cands.find((c) => c >= left && c + bw <= right + 8 && !hits(c, y));
        if (x == null && pr) {
          // probar a la derecha o a la izquierda del panel
          if (pr.right + 8 + bw <= right) x = pr.right + 8;
          else if (pr.left - 8 - bw >= left) x = pr.left - 8 - bw;
          else x = cands[0];
        }
      }
      x = Math.max(4, Math.min(window.innerWidth - bw - 4, x));
      y = Math.max(4, Math.min(window.innerHeight - bh - 4, y));
      const key = Math.round(x) + ',' + Math.round(y);
      if (force || key !== this._barKey) { this._barKey = key; this.bar.style.left = x + 'px'; this.bar.style.top = y + 'px'; }
    },

    render() {
      this.layout();
      if (!this.visible) return;
      const ax = this.ax();
      const ctx = this.cv.getContext('2d');
      const dpr = window.devicePixelRatio || 1;
      const [, , w, h] = ax.rect;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const R = this.right(), B = Math.max(40, (ax.plotBottom || h) - 2);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, R, B); ctx.clip();
      const tags = [];
      if (!Store.state.ui.drawHidden) this.list().forEach((d) => this.drawItem(ctx, d, tags, d.id === this.sel || d.id === this.hover || (this.drag && this.drag.id === d.id)));
      if (this.temp) this.drawItem(ctx, this.temp, tags, true);
      if (this.ruler || (this.temp && this.temp.type === 'ruler')) this.drawRuler(ctx, this.temp && this.temp.type === 'ruler' ? this.temp : this.ruler);
      // guía en cruz mientras hay una herramienta activa
      if (this.mouse && this.tool() !== 'cursor' && this.tool() !== 'select' && this.tool() !== 'eraser') {
        ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, this.mouse.y + 0.5); ctx.lineTo(R, this.mouse.y + 0.5); ctx.moveTo(this.mouse.x + 0.5, 0); ctx.lineTo(this.mouse.x + 0.5, B); ctx.stroke();
        ctx.setLineDash([]);
        tags.push({ y: this.mouse.y, text: this.UI.fmtAxis(this.y2p(this.mouse.y)), bg: '#262626', fg: '#f5f5f4' });
      }
      ctx.restore();
      // etiquetas de precio pegadas al eje
      ctx.font = '700 10.5px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      tags.forEach((t) => {
        const tw = ctx.measureText(t.text).width + 10;
        const x = R - tw - 2, y = Math.max(9, Math.min(B - 9, t.y));
        ctx.fillStyle = t.bg; ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y - 8, tw, 16, 4); else ctx.rect(x, y - 8, tw, 16);
        ctx.fill();
        ctx.fillStyle = t.fg || '#0b0e13'; ctx.fillText(t.text, x + 5, y + 0.5);
      });
    },

    drawItem(ctx, d, tags, hi) {
      const ps = d.pts.map((q) => this.toXY(q));
      const R = this.right();
      ctx.strokeStyle = d.color; ctx.fillStyle = d.color;
      ctx.lineWidth = hi ? 2.4 : 1.7; ctx.setLineDash([]); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const handles = () => { if (!hi) return; ps.forEach((q) => { if (q.x == null) return; ctx.beginPath(); ctx.arc(q.x, q.y, 4, 0, Math.PI * 2); ctx.fillStyle = '#0b0e13'; ctx.fill(); ctx.strokeStyle = d.color; ctx.lineWidth = 1.5; ctx.stroke(); }); };
      if (d.type === 'hline') {
        const y = Math.round(ps[0].y) + 0.5;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(R, y); ctx.stroke();
        if (d.text) { ctx.font = '600 11px Inter, system-ui, sans-serif'; ctx.textBaseline = 'bottom'; ctx.fillText(d.text, 8, y - 3); }
        tags.push({ y: ps[0].y, text: this.UI.fmtAxis(d.pts[0].p), bg: d.color });
      } else if (d.type === 'trend') {
        if (ps[0].x == null) return;
        ctx.beginPath(); ctx.moveTo(ps[0].x, ps[0].y); ctx.lineTo(ps[1].x, ps[1].y); ctx.stroke();
        handles();
      } else if (d.type === 'rect') {
        if (ps[0].x == null) return;
        const x = Math.min(ps[0].x, ps[1].x), y = Math.min(ps[0].y, ps[1].y), w = Math.abs(ps[1].x - ps[0].x), h = Math.abs(ps[1].y - ps[0].y);
        ctx.globalAlpha = 0.13; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, w, h);
        if (hi) { tags.push({ y: Math.min(ps[0].y, ps[1].y), text: this.UI.fmtAxis(Math.max(d.pts[0].p, d.pts[1].p)), bg: d.color }); tags.push({ y: Math.max(ps[0].y, ps[1].y), text: this.UI.fmtAxis(Math.min(d.pts[0].p, d.pts[1].p)), bg: d.color }); }
        handles();
      } else if (d.type === 'pen') {
        if (ps[0].x == null || ps.length < 2) return;
        ctx.beginPath(); ctx.moveTo(ps[0].x, ps[0].y);
        for (let i = 1; i < ps.length - 1; i++) { const mx = (ps[i].x + ps[i + 1].x) / 2, my = (ps[i].y + ps[i + 1].y) / 2; ctx.quadraticCurveTo(ps[i].x, ps[i].y, mx, my); }
        ctx.lineTo(ps[ps.length - 1].x, ps[ps.length - 1].y); ctx.stroke();
      } else if (d.type === 'text') {
        if (ps[0].x == null) return;
        ctx.font = '700 12.5px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle';
        const tw = ctx.measureText(d.text || '').width;
        ctx.globalAlpha = 0.85; ctx.fillStyle = 'rgba(10,10,10,.85)';
        ctx.fillRect(ps[0].x - 4, ps[0].y - 10, tw + 8, 20); ctx.globalAlpha = 1;
        if (hi) { ctx.strokeStyle = d.color; ctx.strokeRect(ps[0].x - 4.5, ps[0].y - 10.5, tw + 9, 21); }
        ctx.fillStyle = d.color; ctx.fillText(d.text || '', ps[0].x, ps[0].y + 0.5);
        d._bbox = [ps[0].x - 4, ps[0].y - 10, ps[0].x + tw + 4, ps[0].y + 10];
      } else if (d.type === 'marker') {
        if (ps[0].x == null) return;
        const x = ps[0].x, y = ps[0].y;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 22); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, y - 22); ctx.lineTo(x + 13, y - 18); ctx.lineTo(x, y - 13); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(x, y, hi ? 4 : 3, 0, Math.PI * 2); ctx.fill();
        if (d.text) { ctx.font = '700 11px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.fillText(d.text, x + 16, y - 18); }
      }
    },

    drawRuler(ctx, t) {
      if (!t) return;
      const a = this.toXY(t.pts[0]), b = this.toXY(t.pts[1]);
      if (a.x == null || b.x == null) return;
      const p1 = t.pts[0].p, p2 = t.pts[1].p, up = p2 >= p1;
      const col = up ? '#3ee6a0' : '#ff6b81';
      ctx.fillStyle = up ? 'rgba(62,230,160,.12)' : 'rgba(255,107,129,.12)';
      ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      // resultado a tu apalancamiento y colateral
      const ui = Store.state.ui, r = Trader.rules();
      const L = ui.leverage, C = Number(ui.collateral) || 10;
      const res = (side) => {
        const pos = { side, entry: p1, collateral: C, size: C * L, leverage: L };
        const m = E.signedMove(side, p1, p2);
        if (-m >= E.bustMove(L, r)) return 'LIQ −' + this.UI.fmtUsd(C);
        const s = E.settle(pos, p2, r);
        return (s.pnl >= 0 ? '+' : '−') + this.UI.fmtUsd(Math.abs(s.pnl));
      };
      const dPct = (p2 / p1 - 1) * 100;
      const dt = Math.abs((t.pts[1].t || 0) - (t.pts[0].t || 0)) / 1000;
      const lines = [
        (dPct >= 0 ? '+' : '') + dPct.toFixed(4) + ' %  ·  ' + (dPct >= 0 ? '+' : '') + this.UI.fmtAxis(p2 - p1) + '  ·  ' + (dt < 60 ? dt.toFixed(0) + ' s' : (dt / 60).toFixed(1) + ' min'),
        L + '× $' + C + ':  LONG ' + res('long') + '   SHORT ' + res('short')
      ];
      ctx.font = '700 11px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle';
      const tw = Math.max.apply(null, lines.map((l) => ctx.measureText(l).width)) + 16;
      let bx = (a.x + b.x) / 2 - tw / 2, by = Math.min(a.y, b.y) - 46;
      if (by < 4) by = Math.max(a.y, b.y) + 8;
      bx = Math.max(4, Math.min(this.right() - tw - 4, bx));
      ctx.fillStyle = 'rgba(10,10,10,.92)'; ctx.strokeStyle = col;
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, tw, 40, 7); else ctx.rect(bx, by, tw, 40); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.fillText(lines[0], bx + 8, by + 13);
      ctx.fillStyle = '#f5f5f4'; ctx.fillText(lines[1], bx + 8, by + 28);
    }
  };

  root.PaperDraw = Draw;
})(globalThis);
