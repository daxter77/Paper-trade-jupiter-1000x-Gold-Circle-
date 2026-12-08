/*
 * Paper Gold Circle · 1000x — panel flotante sobre la web real de Jupiter 1000x (v5)
 *  · panel arrastrable para operar en paper, minimizable a una barra de PnL
 *  · atajos de teclado, girar, repetir, modo compacto
 *  · líneas y marcadores dibujados encima del gráfico real
 *  · estadísticas, diario de operaciones, tarjeta para compartir
 */
(function (root) {
  'use strict';
  const E = root.PaperEngine, Feed = root.PaperFeed, Store = root.PaperStore, Trader = root.PaperTrader;

  // ------------------------------------------------------------------ formato (es-ES, como la web)
  const _nf = {};
  function num(x, dec) {
    if (!_nf[dec]) _nf[dec] = new Intl.NumberFormat('es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    return _nf[dec].format(x);
  }
  const usd = (x, dec = 2) => (x < 0 ? '-$' : '$') + num(Math.abs(x), dec);
  const usdS = (x, dec = 2) => (x >= 0 ? '+$' : '-$') + num(Math.abs(x), dec);
  const pct = (x, dec = 2) => (x >= 0 ? '+' : '') + (isFinite(x) ? x.toFixed(dec) : '0') + '%';
  const intDigits = (p) => Math.max(1, Math.floor(Math.log10(Math.abs(p) || 1)) + 1);
  const pxMark = (p) => p == null ? '—' : '$' + num(p, Math.max(2, 8 - intDigits(p)));
  const pxBust = (p) => p == null ? '—' : '$' + num(p, Math.max(2, 7 - intDigits(p)));
  const pxAxis = (p) => num(p, Math.max(1, 6 - intDigits(p)));
  const cls = (x) => (x > 0 ? 'pos' : x < 0 ? 'neg' : 'mut');
  function compact(v) {
    if (!isFinite(v)) return '—';
    if (v >= 1e6) return '$' + num(v / 1e6, 2) + ' M';
    if (v >= 1e3) return '$' + num(v / 1e3, 1) + ' mil';
    return '$' + num(v, 2);
  }
  function held(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    if (s < 60) return s + ' s';
    const m = Math.floor(s / 60);
    if (m < 60) return m + ' min ' + (s % 60) + ' s';
    return Math.floor(m / 60) + ' h ' + (m % 60) + ' min';
  }
  const two = (n) => String(n).padStart(2, '0');
  const hms = (t) => { const d = new Date(t); return two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds()); };
  const dateTime = (t) => { const d = new Date(t); return two(d.getDate()) + '/' + two(d.getMonth() + 1) + ' ' + hms(t); };
  const dayKey = (t) => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MODE_TAG = { classic: 'Clásico', double: 'Doble', blitz: 'Blitz' };
  const TAGS = ['Plan', 'Paciencia', 'Scalp', 'FOMO', 'Revancha', 'Impulso', 'Tarde', 'Noticia'];
  const pctMove = (m) => (m >= 0 ? '+' : '') + (m * 100).toFixed(4).replace(/0+$/, '').replace(/\.$/, '') + '%';
  const parseIn = (raw) => { raw = String(raw || '').trim(); if (!raw) return NaN; return parseFloat(/,/.test(raw) ? raw.replace(/\./g, '').replace(',', '.') : raw); };

  function coin(sym) {
    const m = Feed.BY_SYM[sym] || { color: '#9b9a97' };
    const bg = m.color2 ? 'linear-gradient(135deg,' + m.color + ',' + m.color2 + ')' : m.color;
    return '<span class="coin" style="background:' + bg + '">' + esc(sym.slice(0, 4)) + '</span>';
  }

  function parseNum(s) {
    s = String(s).replace(/[\s$]/g, '').replace('−', '-');
    if (!s || /:/.test(s) || /%/.test(s)) return null;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const v = parseFloat(s);
    return isFinite(v) ? v : null;
  }

  function bg(msg) {
    try {
      if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.id) return;
      const p = chrome.runtime.sendMessage(msg);
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* extensión recargada */ }
  }

  // ------------------------------------------------------------------ sonidos
  const Sound = {
    ctx: null,
    play(kind) {
      if (!Store.state.settings.sounds) return;
      try {
        this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
        const c = this.ctx, t = c.currentTime;
        const seq = {
          open: [[660, 0, .05], [880, .05, .07]],
          win: [[660, 0, .07], [880, .07, .07], [1175, .14, .14]],
          loss: [[392, 0, .1], [262, .1, .18]],
          liq: [[180, 0, .16], [120, .14, .32]],
          tp: [[784, 0, .07], [988, .07, .07], [1319, .14, .09], [1568, .23, .2]],
          alert: [[1046, 0, .08], [1046, .14, .08], [1318, .28, .12]],
          err: [[220, 0, .08]]
        }[kind] || [];
        seq.forEach(([f, s, d]) => {
          const o = c.createOscillator(), g = c.createGain();
          o.type = kind === 'liq' ? 'sawtooth' : 'sine';
          o.frequency.value = f;
          g.gain.setValueAtTime(0.0001, t + s);
          g.gain.exponentialRampToValueAtTime(0.11, t + s + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, t + s + d);
          o.connect(g); g.connect(c.destination);
          o.start(t + s); o.stop(t + s + d + 0.02);
        });
      } catch (e) { /* */ }
    }
  };

  // ------------------------------------------------------------------ iconos
  const SV = (d, s) => '<svg viewBox="0 0 24 24" width="' + (s || 15) + '" height="' + (s || 15) + '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const IC = {
    grip: SV('<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>', 14),
    compact: SV('<path d="M4 9h16M4 15h16M9 4l3 3 3-3M9 20l3-3 3 3"/>'),
    help: SV('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 015 .5c0 2-2.5 2-2.5 4M12 17h.01"/>'),
    gear: SV('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>'),
    min: SV('<path d="M5 12h14"/>'),
    chev: SV('<path d="M9 6l6 6-6 6"/>', 13),
    repeat: SV('<path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 014-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 01-4 4H3"/>', 12),
    flip: SV('<path d="M7 7h11l-3-3M17 17H6l3 3"/>', 12),
    target: SV('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),
    bell: SV('<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 20a2 2 0 004 0"/>', 13),
    x: SV('<path d="M6 6l12 12M18 6L6 18"/>', 12),
    up: SV('<path d="M6 15l6-6 6 6"/>', 14),
    inbox: SV('<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 2h6l1-2h5"/>', 26),
    pencil: SV('<path d="M4 20l4-1L19 8a2.1 2.1 0 00-3-3L5 16z"/><path d="M14 7l3 3"/>'),
    ring: SV('<circle cx="12" cy="12" r="5.5"/>', 13),
    chat: SV('<path d="M5 5h14a1 1 0 011 1v9a1 1 0 01-1 1h-7l-4 3v-3H5a1 1 0 01-1-1V6a1 1 0 011-1z"/><circle cx="9.5" cy="10.5" r=".6" fill="currentColor"/><circle cx="14.5" cy="10.5" r=".6" fill="currentColor"/>', 12),
    resize: SV('<path d="M20 11L11 20M20 17l-3 3"/>', 12)
  };
  const DISCORD = 'https://discord.gg/xHgvUhZx2u';
  const BRAND = 'Paper Gold Circle';

  // ------------------------------------------------------------------ UI
  const UI = {
    visible: false,
    $: {},
    cards: new Map(),
    axis: null,
    preview: null,
    expanded: null,

    init() {
      const host = document.createElement('div');
      host.id = 'paper1000x-host';
      host.style.cssText = 'all: initial; position: fixed; top: 0; left: 0; width: 0; height: 0; z-index: 2147483000;';
      document.documentElement.appendChild(host);
      this.host = host;
      const sh = host.attachShadow({ mode: 'open' });
      this.sh = sh;
      const style = document.createElement('style');
      style.textContent = root.PAPER_CSS;
      sh.appendChild(style);
      const wrap = document.createElement('div');
      wrap.className = 'ui';
      wrap.innerHTML = this.template();
      sh.appendChild(wrap);
      this.wrap = wrap;
      sh.querySelectorAll('[data-ref]').forEach((el) => { this.$[el.dataset.ref] = el; });
      ['keydown', 'keyup', 'keypress'].forEach((ev) => this.$.panel.addEventListener(ev, (e) => e.stopPropagation()));
      this._tw = new Set();
      this._twStep = () => this.twStep();
      this.Draw = root.PaperDraw;
      this.Draw.init(this);
      this.buildQuick();
      this.bind();
      this.bindDrag();
      this.applyUiState();

      Feed.onTick(() => this.schedule());
      Feed.onStatus(() => this.schedule());
      Store.onChange((st, src) => this.onState(src));
      Trader.on((ev) => this.onEvent(ev));
      document.addEventListener('paper1000x:axis', (e) => this.onAxis(e.detail));
      setInterval(() => this.schedule(), 500);
      setInterval(() => this.syncFromPage(), 400);
      setInterval(() => this.updateBadge(), 1000);
      window.addEventListener('resize', () => { this.placePanel(); this.slideAll(); });
      document.addEventListener('keydown', (e) => this.onKey(e), true);
      this.syncFromPage(true);
      this.renderAll();
    },

    template() {
      const chips = Feed.MARKETS.map((m) => '<button class="chip" data-mk="' + m.sym + '" title="' + m.name + '"><i style="background:' + (m.color2 ? 'linear-gradient(135deg,' + m.color + ',' + m.color2 + ')' : m.color) + '"></i>' + m.sym + '</button>').join('');
      const ticks = [500, 600, 700, 800, 900, 1000].map((l) => '<button data-lev="' + l + '">' + l + '×</button>').join('');
      const blitz = [[15, '15 s'], [30, '30 s'], [60, '1 min'], [300, '5 min']].map(([s, l]) => '<button data-blitz="' + s + '">' + l + '</button>').join('');
      return `
<div class="panel hidden" data-ref="panel">
  <div class="ph" data-ref="drag">
    <span class="grip">${IC.grip}</span>
    <div class="brand"><span class="logo">${IC.ring}</span><div class="bt"><b data-ref="brand">Paper <em>Gold</em> Circle</b><a class="dc" href="${DISCORD}" target="_blank" rel="noopener noreferrer" title="Únete al Discord de Paper Gold Circle">${IC.chat}Únete al Discord</a></div></div>
    <span class="sp"></span>
    <button class="ib draw" data-act="draw" data-ref="drawBtn" title="Lápiz: dibujar en el gráfico (D)">${IC.pencil}</button>
    <button class="ib" data-act="compact" data-ref="compactBtn" title="Modo compacto">${IC.compact}</button>
    <button class="ib" data-act="rules" title="Cómo se simula">${IC.help}</button>
    <button class="ib" data-act="settings" title="Ajustes">${IC.gear}</button>
    <button class="ib" data-act="min" title="Minimizar (M)">${IC.min}</button>
  </div>
  <div class="acct">
    <div class="acct-top">
      <div><span>Equity</span><div class="eqv" data-ref="sEq">—</div></div>
      <div class="tot"><span>PnL total</span><b data-ref="sTot">—</b><small data-ref="sTotPct"></small></div>
    </div>
    <div class="acct-sub"><span>Saldo <b data-ref="sBal">—</b></span><span>Abierto <b data-ref="sOpen">—</b></span><span><span data-ref="sTodayL">Hoy</span> <b data-ref="sToday">—</b></span></div>
    <div class="goalbar hidden" data-ref="goalbar"><i data-ref="goalfill"></i></div>
  </div>
  <div class="scroll" data-ref="scroll">
    <div class="sec">
      <div class="sec-h"><div class="hl"><b>Nueva orden</b><span class="tick"><span class="dot" data-ref="dot"></span><span data-ref="hSym">SOL</span><span class="px" data-ref="hPx">—</span></span></div>
        <div class="seg sm gold" data-seg><i class="ind"></i><button data-otype="market">Mercado</button><button data-otype="limit">Límite</button></div>
      </div>
      <div class="chips nc" data-ref="chips">${chips}</div>
      <div class="seg nc" data-seg data-ref="modes"><i class="ind"></i><button data-mode="classic">Clásico</button><button data-mode="double">Doble o nada</button><button data-mode="blitz">Blitz</button></div>
      <div class="field2">
        <div class="lbl"><span data-ref="payLbl">Colateral</span><span data-ref="availLbl"></span></div>
        <div class="amt"><span>$</span><input data-ref="amt" type="text" inputmode="decimal" autocomplete="off" spellcheck="false"><small data-ref="sizeHint"></small></div>
        <div class="quick" data-ref="quick"></div>
      </div>
      <div class="field2" data-ref="limBox">
        <div class="lbl"><span>Precio límite <span class="faint">(ayuda paper)</span></span><button data-act="limNow">usar precio actual</button></div>
        <div class="limrow"><div class="amt"><span>@</span><input data-ref="limPx" type="text" inputmode="decimal" autocomplete="off" placeholder="precio"></div><button data-act="limPick" title="Elegir el precio en el gráfico (O)">${IC.target}</button></div>
      </div>
      <div class="field2 nc">
        <div class="lbl"><span>Apalancamiento</span><b data-ref="levVal">1000×</b></div>
        <input type="range" data-ref="lev" min="500" max="1000" step="100" value="1000">
        <div class="ticks">${ticks}</div>
      </div>
      <div class="field2 nc" data-ref="blitzRow"><div class="lbl"><span>Se cierra tras</span></div><div class="opts">${blitz}</div></div>
      <div class="don nc" data-ref="donRow"><div><span class="mut">Si toca LIQ</span><b class="neg">$0</b></div><div><span class="mut">TP automático 2×</span><b class="pos" data-ref="donTp">$20</b></div></div>
      <button class="adv-h nc" data-act="adv" data-ref="advH">${IC.chev} TP / SL automáticos y alertas <span class="pill2">paper</span></button>
      <div class="adv nc" data-ref="adv"><div><div class="tools">
        <div class="tool" data-ref="toolTp"><label>TP auto</label><div class="in"><input data-ref="aTp" inputmode="decimal" placeholder="—"><span>%</span></div></div>
        <div class="tool" data-ref="toolSl"><label>SL auto</label><div class="in"><input data-ref="aSl" inputmode="decimal" placeholder="—"><span>%</span></div></div>
        <div class="tool"><label>Alerta de precio</label><div class="in"><input data-ref="alPx" inputmode="decimal" placeholder="precio"><button data-act="addAlert" title="Añadir alerta">+</button></div></div>
        <div class="tools-note" data-ref="toolsNote">TP/SL en % del colateral. Ayuda solo paper: la web real no tiene stop loss.</div>
      </div></div></div>
      <div class="btns">
        <button class="tb long" data-side="long" data-ref="bL"><kbd>L</kbd><span data-ref="bLt">LONG</span><small data-ref="bLs"></small><i class="rip"></i></button>
        <button class="tb short" data-side="short" data-ref="bS"><kbd>S</kbd><span data-ref="bSt">SHORT</span><small data-ref="bSs"></small><i class="rip"></i></button>
      </div>
      <div class="err" data-ref="err"></div>
      <div class="meta nc" data-ref="meta"></div>
      <div class="row2">
        <button class="mini" data-act="repeat" title="Repetir la última orden (R)">${IC.repeat} Repetir</button>
        <span class="keys" data-ref="keys"><span><kbd>X</kbd> cerrar</span><span><kbd>F</kbd> girar</span><span><kbd>1-5</kbd> tamaño</span><span><kbd>D</kbd> lápiz</span><span><kbd>M</kbd> panel</span></span>
      </div>
    </div>
    <div class="tabs" data-ref="tabs"><i class="ind"></i>
      <button class="tab" data-tab="positions">Posiciones <span class="cnt hidden" data-ref="cntPos">0</span></button>
      <button class="tab" data-tab="history">Historial</button>
      <button class="tab" data-tab="stats">PnL y calendario</button>
    </div>
    <div class="pane" data-pane="positions">
      <div class="ptools" data-ref="ptools"><span class="mut">Ver PnL</span><div class="seg sm" data-seg><i class="ind"></i><button data-pv="jup" title="Como la web: con comisiones y curva">Jupiter</button><button data-pv="raw" title="Tamaño × movimiento, sin comisiones">Bruto</button></div><span class="sp"></span><button class="mini red" data-act="closeAll" data-ref="closeAll" title="Cerrar todas las posiciones Clásico (Mayús+X)">${IC.x} Cerrar todas</button></div>
      <div data-ref="posList"></div>
      <div class="empty" data-ref="posEmpty">${IC.inbox}Sin posiciones abiertas.<br><span class="faint">Pulsa LONG o SHORT, o las teclas L / S.</span></div>
      <div data-ref="ordWrap"><div class="subh">Órdenes y alertas</div><div data-ref="ordList"></div></div>
    </div>
    <div class="pane hidden" data-pane="history"></div>
    <div class="pane hidden" data-pane="stats"></div>
    <div class="credit"><span>${BRAND} · creado por <a href="https://x.com/daxter77x" target="_blank" rel="noopener noreferrer">@daxter77x</a></span><span class="dot2">·</span><a href="${DISCORD}" target="_blank" rel="noopener noreferrer">discord.gg/xHgvUhZx2u</a></div>
  </div>
  <div class="rsz" data-ref="rsz" title="Arrastra para cambiar el tamaño · doble clic para restablecer">${IC.resize}</div>
</div>
<div class="pill hidden" data-ref="pill" title="Abrir panel paper (M)"></div>
<canvas class="cov" data-ref="cov"></canvas>
<div class="toasts" data-ref="toasts"></div>
<input class="file" type="file" accept="application/json,.json" data-ref="file">
<div data-ref="modalHost"></div>`;
    },

    bind() {
      const $ = this.$;
      this.wrap.addEventListener('click', (e) => {
        const hrow = e.target.closest('[data-hid]');
        const t = e.target.closest('button');
        if (!t && hrow && !e.target.closest('.hx')) { this.expanded = this.expanded === hrow.dataset.hid ? null : hrow.dataset.hid; return this.renderHistory(true); }
        if (!t || t.closest('.dbar')) return;
        const d = t.dataset;
        if (d.act) return this.action(d.act, t);
        if (d.mode) { Store.setUi({ mode: d.mode }); this.applyUiState(); return this.renderOrder(); }
        if (d.otype) { Store.setUi({ orderType: d.otype }); if (d.otype === 'limit' && !Store.state.ui.limitPx) this.action('limNow'); this.applyUiState(); return this.renderOrder(); }
        if (d.pv) { Store.setUi({ pnlView: d.pv }); this.applyUiState(); this.drawOverlay(); return this.renderPositions(); }
        if (d.mk) return this.pickMarket(d.mk, e.shiftKey);
        if (d.qv) return this.setAmount(Number(d.qv));
        if (d.q) { const n = Math.max(1, Store.state.ui.selected.length); return this.setAmount(Math.floor(Trader.available() / n * 100) / 100); }
        if (d.lev) return this.setLev(Number(d.lev));
        if (d.blitz) { Store.setUi({ blitzSecs: Number(d.blitz) }); this.applyUiState(); return this.renderOrder(); }
        if (d.side) return this.submit(d.side);
        if (d.tab) { Store.setUi({ bottomTab: d.tab }); this.applyUiState(); return this.renderTab(); }
        if (d.rng) { Store.setUi({ pnlRange: d.rng }); return this.renderStats(); }
        if (d.close) return Trader.close(d.close);
        if (d.flip) return Trader.flip(d.flip);
        if (d.auto) return this.editAuto(d.auto);
        if (d.delAlert) return Store.mutate((s) => { s.alerts = (s.alerts || []).filter((a) => a.id !== d.delAlert); });
        if (d.cancelLimit) { Trader.cancelLimit(d.cancelLimit); return this.toast('', 'Orden límite cancelada', ''); }
        if (d.tag) return this.toggleTag(d.tagFor, d.tag);
        if (d.share) return this.shareCard(d.share);
        if (d.cal) return this.calNav(d.cal);
        if (d.day) { this.calDay = this.calDay === d.day ? null : d.day; return this.refreshCalendars(); }
      });
      this.wrap.addEventListener('change', (e) => {
        const ta = e.target.closest('textarea[data-note]');
        if (ta) this.saveNote(ta.dataset.note, ta.value);
      });
      $.pill.addEventListener('click', () => this.show());
      $.amt.addEventListener('input', () => {
        const v = parseIn($.amt.value);
        Store.setUi({ collateral: isFinite(v) ? v : 0 });
        this.renderOrder();
      });
      $.limPx.addEventListener('input', () => { Store.setUi({ limitPx: $.limPx.value }); this.renderOrder(); this.drawOverlay(); });
      const autoIn = () => { Store.setUi({ autoTp: $.aTp.value, autoSl: $.aSl.value }); this.renderOrder(); this.drawOverlay(); };
      $.aTp.addEventListener('input', autoIn);
      $.aSl.addEventListener('input', autoIn);
      $.alPx.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.action('addAlert'); });
      $.lev.addEventListener('input', () => this.setLev(Number($.lev.value)));
      [$.bL, $.bS].forEach((b) => {
        b.addEventListener('pointerenter', () => { this.preview = b.dataset.side; this.drawOverlay(); });
        b.addEventListener('pointerleave', () => { this.preview = null; this.drawOverlay(); });
      });
      $.file.addEventListener('change', () => this.importFile());
    },

    bindDrag() {
      const h = this.$.drag;
      let st = null;
      h.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button, a')) return;
        const r = this.$.panel.getBoundingClientRect();
        st = { dx: e.clientX - r.left, dy: e.clientY - r.top };
        h.setPointerCapture(e.pointerId);
      });
      h.addEventListener('pointermove', (e) => { if (st) this.placePanel(e.clientX - st.dx, e.clientY - st.dy); });
      const end = () => {
        if (!st) return;
        st = null;
        const r = this.$.panel.getBoundingClientRect();
        Store.setUi({ panelX: Math.round(r.left), panelY: Math.round(r.top) });
      };
      h.addEventListener('pointerup', end);
      h.addEventListener('pointercancel', end);
      // redimensionar desde la esquina
      const g = this.$.rsz, p = this.$.panel;
      let rs = null;
      g.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        const r = p.getBoundingClientRect();
        rs = { x: e.clientX, y: e.clientY, w: r.width, h: r.height };
        g.setPointerCapture(e.pointerId);
        p.classList.add('sizing');
      });
      g.addEventListener('pointermove', (e) => {
        if (!rs) return;
        const z = this.zoom();
        this.sizePanel((rs.w + e.clientX - rs.x) / z, (rs.h + e.clientY - rs.y) / z);
      });
      const endR = () => {
        if (!rs) return;
        rs = null;
        p.classList.remove('sizing');
        const z = this.zoom(), r = p.getBoundingClientRect();
        Store.setUi({ panelW: Math.round(r.width / z), panelH: Math.round(r.height / z) });
        this.slideAll(); this.renderTab(); this.Draw.layout(true);
      };
      g.addEventListener('pointerup', endR);
      g.addEventListener('pointercancel', endR);
      g.addEventListener('dblclick', () => { Store.setUi({ panelW: 352, panelH: null }); this.placePanel(); this.slideAll(); this.renderTab(); this.Draw.layout(true); });
    },

    zoom() { const s = Number(Store.state.ui.scale) || 1; return Math.max(0.75, Math.min(1.25, s)); },

    // con zoom, Chrome escala también left/top del propio panel: lo detectamos una vez
    posK(z) {
      if (z === 1) return 1;
      if (this._posK && this._posK.z === z) return this._posK.k;
      const p = this.$.panel;
      p.style.left = '200px';
      const r = p.getBoundingClientRect();
      if (!r.width) return z;
      const k = Math.abs(r.left / 200 - z) < Math.abs(r.left / 200 - 1) ? z : 1;
      this._posK = { z, k };
      return k;
    },

    sizePanel(w, h) {
      const p = this.$.panel, z = this.zoom();
      const r = p.getBoundingClientRect();
      w = Math.max(316, Math.min(580, w, (window.innerWidth - r.left - 4) / z));
      p.style.width = Math.round(w) + 'px';
      const maxH = (window.innerHeight - r.top - 8) / z;
      if (h != null) p.style.height = Math.round(Math.max(220, Math.min(maxH, h))) + 'px';
    },

    placePanel(x, y) {
      const p = this.$.panel, ui = Store.state.ui, z = this.zoom();
      p.style.zoom = z === 1 ? '' : String(z);
      const cw = Math.max(316, Math.min(580, Number(ui.panelW) || 352));
      p.style.width = cw + 'px';
      const vw = cw * z;
      if (x == null) x = ui.panelX != null ? ui.panelX : window.innerWidth - vw - 18;
      if (y == null) y = ui.panelY != null ? ui.panelY : 92;
      x = Math.max(4, Math.min(window.innerWidth - vw - 4, x));
      y = Math.max(4, Math.min(window.innerHeight - 80, y));
      const k = this.posK(z);
      p.style.left = (x / k) + 'px';
      p.style.top = (y / k) + 'px';
      const maxH = (window.innerHeight - y - 8) / z;
      p.style.maxHeight = maxH + 'px';
      p.style.height = ui.panelH ? Math.max(220, Math.min(ui.panelH, maxH)) + 'px' : '';
    },

    // ------------------------------------------------------------------ teclado
    onKey(e) {
      if (e.altKey && e.shiftKey && (e.code === 'KeyP' || e.key === 'P' || e.key === 'p')) { e.preventDefault(); return this.toggle(); }
      if (e.key === 'Escape' && this.$.modalHost.firstChild) { e.stopPropagation(); return this.closeModal(); }
      const path = e.composedPath ? e.composedPath() : [e.target];
      const el = path[0];
      if (el && el.nodeType === 1 && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (this.$.modalHost.firstChild || !this.pageState().on1000x || e.repeat) return;
      const k = (e.key || '').toLowerCase();
      const hk = Store.state.settings.hotkeys !== false;
      // herramientas de dibujo (Esc, Supr y Ctrl+Z funcionan aunque los atajos estén desactivados)
      if ((hk || k === 'escape' || k === 'delete' || k === 'backspace' || e.ctrlKey || e.metaKey) && this.Draw.onKey(e, k)) { e.preventDefault(); e.stopPropagation(); return; }
      if (!hk || e.ctrlKey || e.metaKey || e.altKey) return;
      const classic = () => Store.state.positions.filter((p) => p.mode === 'classic').sort((a, b) => b.openedAt - a.openedAt);
      const qs = Store.state.settings.quickSizes || [5, 10, 25, 50, 100];
      let done = true;
      if (k === 'l') this.submit('long');
      else if (k === 's') this.submit('short');
      else if (k === 'x' && e.shiftKey) this.confirmCloseAll(true);
      else if (k === 'x') { const p = classic()[0]; if (p) Trader.close(p.id); else this.toast('warn', 'Nada que cerrar', ''); }
      else if (k === 'f') { const p = classic()[0]; if (p) Trader.flip(p.id); else this.toast('warn', 'Nada que girar', ''); }
      else if (k === 'r') Trader.repeat();
      else if (k === 'm') this.toggle();
      else if (/^[1-5]$/.test(k)) this.setAmount(qs[Number(k) - 1]);
      else if (k === '+' || k === '=') this.setLev(Store.state.ui.leverage + 100);
      else if (k === '-') this.setLev(Store.state.ui.leverage - 100);
      else done = false;
      if (done) { e.preventDefault(); e.stopPropagation(); }
    },

    // ------------------------------------------------------------------ sincronía con la web
    pageState() {
      const q = new URLSearchParams(location.search);
      const norm = (s) => {
        if (!s) return null;
        s = s.toUpperCase();
        if (Feed.BY_SYM[s]) return s;
        if (Feed.BY_API[s]) return Feed.BY_API[s].sym;
        return null;
      };
      let market = norm(q.get('market'));
      if (!market && /\/1000x/.test(location.pathname)) {
        const m = /·\s*([A-Z0-9]{2,6})\s*·/.exec(document.title || '');
        if (m) market = norm(m[1]);
      }
      const markets = (q.get('markets') || '').split(',').map(norm).filter(Boolean);
      const modeQ = (q.get('mode') || '').toLowerCase();
      const mode = modeQ === 'double' ? 'double' : modeQ === 'blitz' ? 'blitz' : modeQ === 'classic' ? 'classic' : null;
      return { market, markets, mode, on1000x: /\/1000x/.test(location.pathname) };
    },

    syncFromPage(force) {
      const key = location.pathname + location.search;
      if (!force && key === this._lastUrl) return;
      this._lastUrl = key;
      const ps = this.pageState();
      if (!ps.on1000x || !Store.state.settings.followPage) { this.renderAll(); return; }
      const patch = {};
      if (ps.markets.length > 1) { patch.selected = ps.markets; patch.market = ps.market && ps.markets.indexOf(ps.market) >= 0 ? ps.market : ps.markets[0]; }
      else if (ps.market) { patch.market = ps.market; patch.selected = [ps.market]; }
      if (ps.mode) patch.mode = ps.mode;
      if (Object.keys(patch).length) Store.setUi(patch);
      this.applyUiState();
      this.renderAll();
    },

    // ------------------------------------------------------------------ acciones
    action(act, el) {
      const $ = this.$;
      switch (act) {
        case 'min': return this.hide();
        case 'compact': Store.setUi({ compact: !Store.state.ui.compact }, true); return this.applyUiState();
        case 'draw': {
          const D = this.Draw;
          if (Store.state.ui.drawBarOpen) return D.close();
          if (Store.state.settings.drawTools === false) return this.toast('warn', 'Dibujo desactivado', 'Actívalo en Ajustes → Gráfico.');
          if (!this.pageState().on1000x || !this.axis) return this.toast('warn', 'Abre el gráfico', 'El lápiz dibuja encima del gráfico de jup.ag/1000x. Espera a que cargue.');
          if (!D.market()) return this.toast('warn', 'Elige un mercado', 'Para dibujar, deja un solo mercado en el gráfico.');
          return D.open('pen');
        }
        case 'scale': {
          const v = Number(el && el.dataset.scale) || 1;
          Store.setUi({ scale: v }, true);
          this.placePanel(); this.slideAll(); this.Draw.layout(true);
          this.sh.querySelectorAll('[data-scale]').forEach((b) => b.classList.toggle('on', Number(b.dataset.scale) === v));
          return;
        }
        case 'resetPanel':
          Store.setUi({ panelX: null, panelY: null, panelW: 352, panelH: null, scale: 1, compact: false }, true);
          this.sh.querySelectorAll('[data-scale]').forEach((b) => b.classList.toggle('on', Number(b.dataset.scale) === 1));
          this.applyUiState(); this.Draw.layout(true);
          return this.toast('', 'Panel restablecido', 'Tamaño, escala y posición por defecto.');
        case 'adv': Store.setUi({ advOpen: !Store.state.ui.advOpen }); return this.applyUiState();
        case 'settings': return this.openSettings();
        case 'rules': return this.openRules();
        case 'closeAll': return this.confirmCloseAll();
        case 'repeat': return Trader.repeat();
        case 'limNow': {
          const p = Feed.price(Store.state.ui.market);
          if (p) { const v = pxAxis(p); Store.setUi({ limitPx: v }); $.limPx.value = v; this.renderOrder(); this.drawOverlay(); }
          return;
        }
        case 'limPick': this.Draw.setTool('limit'); return this.toast('', 'Elige el precio', 'Haz clic en el gráfico de Jupiter a la altura del precio límite.');
        case 'addAlert': {
          const v = parseIn($.alPx.value);
          if (this.createAlert(Store.state.ui.market, v)) $.alPx.value = '';
          return;
        }
        case 'exportCsv': return this.exportCsv();
        case 'exportJson': return this.exportJson();
        case 'importJson': $.file.value = ''; return $.file.click();
        case 'reset': return this.confirmReset();
        case 'modalClose': return this.closeModal();
        default:
      }
    },

    createAlert(sym, v) {
      const px = Feed.price(sym);
      if (!sym || !(v > 0) || !px) { this.toast('warn', 'Alerta', 'Escribe un precio válido'); return false; }
      const a = { id: 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), market: sym, price: v, dir: v >= px ? 'up' : 'down', createdAt: Date.now() };
      Store.mutate((s) => { s.alerts = (s.alerts || []).concat([a]); });
      this.toast('', 'Alerta creada', sym + (a.dir === 'up' ? ' ≥ ' : ' ≤ ') + pxAxis(v));
      return true;
    },

    addAlertAt(sym, price) { return this.createAlert(sym, Number(pxAxis(price).replace(/\./g, '').replace(',', '.'))); },

    setLimitPrice(price) {
      const v = pxAxis(price);
      Store.setUi({ orderType: 'limit', limitPx: v });
      if (!this.visible) this.show();
      this.$.limPx.value = v;
      this.applyUiState(); this.renderOrder(); this.drawOverlay();
      this.toast('', 'Precio límite ' + v, 'Ahora pulsa LONG o SHORT para dejar la orden.');
    },

    fmtAxis(p) { return pxAxis(p); },
    fmtUsd(x) { return '$' + num(x, 2); },

    // número animado (suaviza los cambios entre ticks)
    tw(el, v, fmt) {
      if (!el) return;
      if (v == null || !isFinite(v)) { el._v = null; el.textContent = '—'; return; }
      el._fmt = fmt;
      if (el._v == null || !isFinite(el._v) || Math.abs(v - el._v) > Math.max(2, Math.abs(el._v) * 0.6)) { el._v = v; el._t = v; el.textContent = fmt(v); return; }
      el._t = v;
      this._tw.add(el);
      if (!this._twRaf) this._twRaf = requestAnimationFrame(this._twStep);
    },

    twStep() {
      this._twRaf = 0;
      for (const el of this._tw) {
        const d = el._t - el._v;
        if (Math.abs(d) < 0.0005) { el._v = el._t; this._tw.delete(el); }
        else el._v += d * 0.28;
        el.textContent = el._fmt(el._v);
      }
      if (this._tw.size) this._twRaf = requestAnimationFrame(this._twStep);
    },

    slide(seg) {
      const ind = seg && seg.querySelector(':scope > .ind');
      const on = seg && seg.querySelector(':scope > button.on');
      if (!ind) return;
      if (!on || !on.offsetWidth) { ind.style.width = '0px'; return; }
      ind.style.width = on.offsetWidth + 'px';
      ind.style.transform = 'translateX(' + on.offsetLeft + 'px)';
    },

    slideAll() {
      if (!this.visible) return;
      this.sh.querySelectorAll('[data-seg]').forEach((s) => this.slide(s));
      this.slide(this.$.tabs);
    },

    buildQuick() {
      const qs = Store.state.settings.quickSizes || [5, 10, 25, 50, 100];
      this.$.quick.innerHTML = qs.map((v, i) => '<button data-qv="' + v + '" title="Tecla ' + (i + 1) + '">$' + v + '</button>').join('') + '<button data-q="1">Máx</button>';
      this._quickKey = qs.join(',');
    },

    pickMarket(sym, multi) {
      let sel = Store.state.ui.selected.slice();
      if (multi) {
        if (sel.indexOf(sym) >= 0) { if (sel.length > 1) sel = sel.filter((s) => s !== sym); } else sel.push(sym);
        Store.setUi({ selected: sel, market: sel.indexOf(Store.state.ui.market) >= 0 ? Store.state.ui.market : sel[0] });
      } else Store.setUi({ selected: [sym], market: sym });
      this.applyUiState();
      this.renderAll();
    },

    setAmount(v) {
      Store.setUi({ collateral: v });
      this.$.amt.value = String(v).replace('.', ',');
      this.renderOrder();
    },

    setLev(l) {
      const r = Trader.rules();
      l = Math.max(r.leverageMin, Math.min(r.leverageMax, Math.round(l / 100) * 100));
      Store.setUi({ leverage: l });
      this.applyUiState();
      this.renderOrder();
    },

    submit(side) {
      const ui = Store.state.ui;
      this.preview = null;
      const b = side === 'long' ? this.$.bL : this.$.bS;
      b.classList.remove('fire'); void b.offsetWidth; b.classList.add('fire');
      const o = {
        markets: ui.selected.slice(), side, mode: ui.mode, leverage: ui.leverage, collateral: Number(ui.collateral), blitzSecs: ui.blitzSecs,
        autoTp: parseIn(ui.autoTp), autoSl: parseIn(ui.autoSl)
      };
      const ok = ui.orderType === 'limit' ? Trader.placeLimit(Object.assign(o, { price: parseIn(ui.limitPx) })) : Trader.open(o);
      if (!ok) Sound.play('err');
    },

    show() {
      this.visible = true;
      Store.setUi({ open: true }, true);
      root.PaperMain && root.PaperMain.ensureFeed();
      this.applyUiState();
      this.renderAll();
      requestAnimationFrame(() => this.slideAll());
    },
    hide() {
      this.visible = false;
      Store.setUi({ open: false }, true);
      this.applyUiState();
      this.renderAll();
    },
    toggle() { this.visible ? this.hide() : this.show(); },

    applyUiState() {
      const ui = Store.state.ui, sh = this.sh, $ = this.$, set = Store.state.settings;
      $.panel.classList.toggle('hidden', !this.visible);
      $.panel.classList.toggle('compact', !!ui.compact);
      $.compactBtn.classList.toggle('on', !!ui.compact);
      $.drawBtn.classList.toggle('on', !!ui.drawBarOpen);
      $.drawBtn.classList.toggle('hidden', set.drawTools === false);
      if (this.visible) this.placePanel();
      if ((set.quickSizes || []).join(',') !== this._quickKey) this.buildQuick();
      sh.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === ui.mode));
      sh.querySelectorAll('[data-otype]').forEach((b) => b.classList.toggle('on', b.dataset.otype === (ui.orderType || 'market')));
      sh.querySelectorAll('[data-pv]').forEach((b) => b.classList.toggle('on', b.dataset.pv === (ui.pnlView === 'raw' ? 'raw' : 'jup')));
      sh.querySelectorAll('[data-mk]').forEach((b) => b.classList.toggle('on', ui.selected.indexOf(b.dataset.mk) >= 0));
      sh.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === ui.bottomTab));
      sh.querySelectorAll('[data-pane]').forEach((p) => p.classList.toggle('hidden', p.dataset.pane !== ui.bottomTab));
      sh.querySelectorAll('[data-blitz]').forEach((b) => b.classList.toggle('on', Number(b.dataset.blitz) === ui.blitzSecs));
      sh.querySelectorAll('[data-lev]').forEach((b) => b.classList.toggle('on', Number(b.dataset.lev) === ui.leverage));
      sh.querySelectorAll('[data-qv]').forEach((b) => b.classList.toggle('on', Number(b.dataset.qv) === Number(ui.collateral)));
      $.lev.value = ui.leverage;
      $.lev.style.setProperty('--fill', ((ui.leverage - 500) / 500 * 100) + '%');
      $.levVal.textContent = ui.leverage + '×';
      const active = this.sh.activeElement;
      if (active !== $.amt) { const c = Number(ui.collateral) || 0; $.amt.value = c ? String(c).replace('.', ',') : ''; }
      if (active !== $.aTp) $.aTp.value = ui.autoTp || '';
      if (active !== $.aSl) $.aSl.value = ui.autoSl || '';
      if (active !== $.limPx) $.limPx.value = ui.limitPx || '';
      const classic = ui.mode === 'classic', limit = ui.orderType === 'limit';
      $.limBox.classList.toggle('hidden', !limit);
      $.bLt.textContent = limit ? 'LONG límite' : 'LONG';
      $.bSt.textContent = limit ? 'SHORT límite' : 'SHORT';
      $.toolTp.style.visibility = $.toolSl.style.visibility = classic ? '' : 'hidden';
      $.toolsNote.classList.toggle('hidden', !classic);
      $.adv.classList.toggle('open', !!ui.advOpen);
      $.advH.classList.toggle('open', !!ui.advOpen);
      $.blitzRow.classList.toggle('hidden', ui.mode !== 'blitz');
      $.donRow.classList.toggle('hidden', ui.mode !== 'double');
      $.keys.classList.toggle('hidden', set.hotkeys === false);
      requestAnimationFrame(() => this.slideAll());
    },

    // ------------------------------------------------------------------ eventos
    onState(src) {
      if (src === 'remote' || src === 'leader') this.applyUiState();
      if (src === 'ui') return;
      this.renderAll();
      root.PaperMain && root.PaperMain.ensureFeed();
    },

    notify(title, message) {
      if (Store.state.settings.notify === false || document.visibilityState === 'visible') return;
      bg({ type: 'paper1000x:notify', title, message });
    },

    onEvent(ev) {
      if (ev.type === 'error') { this.toast('warn', 'No se pudo', ev.text); return; }
      if (ev.type === 'info') { this.toast('', 'Info', ev.text); return; }
      if (ev.type === 'submitted') return;
      if (ev.type === 'limitPlaced') {
        const l = ev.list[0];
        Sound.play('open');
        this.toast('', 'Orden límite puesta', (l.side === 'long' ? 'LONG ' : 'SHORT ') + ev.list.map((x) => x.market).join(', ') + (l.dir === 'le' ? ' ≤ ' : ' ≥ ') + pxAxis(l.price) + ' · ' + usd(l.collateral) + ' · ' + l.leverage + '×');
        this.renderAll(); return;
      }
      if (ev.type === 'limitHit') {
        const l = ev.limit;
        const txt = (l.side === 'long' ? 'LONG ' : 'SHORT ') + l.market + ' a ' + pxAxis(l.price) + ': abriendo posición';
        this.toast('win', 'Orden límite ejecutada', txt); this.notify(BRAND + ' · límite ejecutado', txt); return;
      }
      if (ev.type === 'reconciled') {
        const txt = ev.n + ' posición(es) se cerraron con los precios reales del oráculo (mira Historial).';
        this.toast('warn', 'Mientras no estabas', txt); this.notify(BRAND + ' · mientras no estabas', txt); return;
      }
      if (ev.type === 'alert') {
        const a = ev.alert;
        const txt = a.market + ' ha llegado a ' + pxAxis(ev.price) + ' (alerta ' + (a.dir === 'up' ? '≥ ' : '≤ ') + pxAxis(a.price) + ')';
        Sound.play('alert'); this.toast('warn', '🔔 Alerta de precio', txt); this.notify('🔔 ' + BRAND, txt); this.renderAll(); return;
      }
      if (ev.type === 'open') {
        const p = ev.pos;
        Sound.play('open');
        this.toast('win', (p.side === 'long' ? 'LONG ' : 'SHORT ') + p.market + ' ' + p.leverage + '× abierto',
          'Entrada ' + pxMark(p.entry) + ' · LIQ ' + pxBust(p.bust) + (p.tp ? ' · TP ' + pxBust(p.tp) : '') + ' · ' + Math.max(0, Math.round(ev.latency)) + ' ms');
        this.renderAll();
        const card = this.cards.get(p.id); if (card) card.el.classList.add('flash');
        return;
      }
      if (ev.type === 'close') {
        const h = ev.h;
        const title = h.market + ' ' + (h.side === 'long' ? 'Long' : 'Short') + ' · ' + Trader.REASONS[h.reason];
        const body = usdS(h.pnl) + ' (' + pct(h.pnl / h.collateral * 100, 1) + ') · salida ' + pxMark(h.exit);
        if (h.reason === 'liquidated') { Sound.play('liq'); this.toast('loss', '💥 ' + title, 'Pierdes todo el colateral (' + usd(h.collateral) + ').'); }
        else if (h.reason === 'tp') { Sound.play('tp'); this.toast('win', '🎯 ' + title, body); }
        else { Sound.play(h.pnl >= 0 ? 'win' : 'loss'); this.toast(h.pnl >= 0 ? 'win' : 'loss', title, body); }
        if (ev.auto) this.notify((h.reason === 'liquidated' ? '💥 ' : '') + BRAND + ' · ' + title, h.reason === 'liquidated' ? 'Pierdes ' + usd(h.collateral) : body);
        this.checkGoal();
        this.renderAll();
      }
    },

    checkGoal() {
      const goal = Number(Store.state.settings.dailyGoal) || 0;
      const lim = Number(Store.state.settings.dailyLossLimit) || 0;
      const today = Trader.todayPnl(), k = dayKey(Date.now());
      if (goal > 0 && today >= goal && this._goalDay !== k) { this._goalDay = k; Sound.play('tp'); this.toast('win', '🏆 Objetivo diario cumplido', usdS(today) + ' hoy. Buen momento para parar.'); }
      if (lim > 0 && today <= -lim && this._limDay !== k) { this._limDay = k; this.toast('loss', '⛔ Límite diario alcanzado', 'Has perdido ' + usd(-today) + ' hoy. No se abren más operaciones hasta mañana.'); }
    },

    toast(kind, title, text) {
      const el = document.createElement('div');
      el.className = 'toast ' + (kind || '');
      const ms = kind === 'loss' || kind === 'warn' ? 5500 : 3500;
      const ico = { win: '✓', loss: '!', warn: '!' }[kind] || 'i';
      el.innerHTML = '<span class="ti">' + ico + '</span><div><b>' + esc(title) + '</b>' + esc(text || '') + '</div><i class="bar" style="animation-duration:' + ms + 'ms"></i>';
      this.$.toasts.appendChild(el);
      while (this.$.toasts.children.length > 3) this.$.toasts.firstChild.remove();
      setTimeout(() => { el.style.transition = 'opacity .2s, transform .2s'; el.style.opacity = '0'; el.style.transform = 'translateY(4px)'; setTimeout(() => el.remove(), 220); }, ms);
    },

    schedule() {
      if (this._raf) return;
      this._raf = requestAnimationFrame(() => { this._raf = 0; this.renderLive(); });
    },

    renderAll() {
      this.applyUiState();
      this.renderHeader();
      this.renderOrder();
      this.renderPositions();
      this.renderOrders();
      this.renderPill();
      this.renderTab();
      this.drawOverlay();
    },

    renderLive() {
      this.renderPill();
      this.drawOverlayIfStale();
      if (!this.visible) return;
      this.renderHeader();
      this.renderOrder();
      this.renderPositions();
      const now = Date.now();
      if (Store.state.ui.bottomTab === 'stats' && now - (this._statsAt || 0) > 1500) { this._statsAt = now; this.renderStats(); }
    },

    renderTab() {
      const t = Store.state.ui.bottomTab;
      if (t === 'history') this.renderHistory();
      if (t === 'stats') this.renderStats();
    },

    // ------------------------------------------------------------------ cálculos
    est(p, px, r) {
      const e = E.estimate(p, px, r);
      const move = E.signedMove(p.side, p.entry, px);
      if (Store.state.ui.pnlView === 'raw') {
        let raw = p.size * move;
        raw = Math.max(-p.collateral, p.mode === 'double' ? Math.min(raw, p.collateral) : raw);
        return { show: raw, pct: raw / p.collateral * 100, net: e.net, move, value: p.collateral + raw };
      }
      return { show: e.est, pct: e.pct, net: e.net, move, value: e.value };
    },

    totals() {
      const st = Store.state, r = Trader.rules();
      let unreal = 0, locked = 0;
      st.positions.forEach((p) => {
        const px = Feed.price(p.market);
        if (!px) { locked += p.collateral; return; }
        const e = E.estimate(p, px, r);
        unreal += e.est; locked += e.value;
      });
      const realized = st.history.reduce((a, h) => a + h.pnl, 0);
      return { unreal, realized, total: realized + unreal, equity: st.account.balance + locked };
    },

    updateBadge() {
      if (Store.state.settings.badge === false) { if (this._badge !== '') { this._badge = ''; bg({ type: 'paper1000x:badge', text: '' }); } return; }
      const st = Store.state;
      let text = '', color = '#3ee6a0';
      if (st.positions.length) {
        const u = this.totals().unreal, a = Math.abs(u);
        text = (u >= 0 ? '+' : '-') + (a < 10 ? a.toFixed(1) : a < 1000 ? String(Math.round(a)) : Math.round(a / 1000) + 'k');
        color = u >= 0 ? '#3ee6a0' : '#ff6b81';
      }
      const key = text + color;
      if (key === this._badge) return;
      this._badge = key;
      bg({ type: 'paper1000x:badge', text, color });
    },

    // ------------------------------------------------------------------ render
    renderHeader() {
      const $ = this.$, ui = Store.state.ui, st = Store.state;
      const p = Feed.price(ui.market);
      $.hSym.textContent = ui.market;
      $.hPx.textContent = p ? pxAxis(p) : '—';
      if (p && this._lastHdrPx && p !== this._lastHdrPx) $.hPx.className = 'px ' + (p > this._lastHdrPx ? 'up' : 'down');
      this._lastHdrPx = p;
      $.dot.className = 'dot ' + (Feed.status === 'live' ? 'live' : 'warn');
      $.dot.title = Feed.status === 'live' ? (Feed.pollMode ? 'Oráculo (respaldo REST)' : 'Oráculo Pyth Pro · 200 ms') : 'Conectando…';
      const T = this.totals();
      const init = st.account.initialBalance;
      this.tw($.sEq, T.equity, (v) => usd(v));
      this.tw($.sTot, T.total, (v) => usdS(v));
      $.sTot.className = cls(T.total);
      $.sTotPct.textContent = pct(T.total / init * 100);
      $.sTotPct.className = cls(T.total);
      $.sBal.textContent = usd(Trader.available());
      this.tw($.sOpen, T.unreal, (v) => usdS(v));
      $.sOpen.className = cls(T.unreal);
      const today = Trader.todayPnl(), goal = Number(st.settings.dailyGoal) || 0;
      $.sToday.textContent = usdS(today);
      $.sToday.className = cls(today);
      $.sTodayL.textContent = goal > 0 ? 'Hoy (' + Math.max(0, Math.min(999, Math.round(today / goal * 100))) + '%)' : 'Hoy';
      $.goalbar.classList.toggle('hidden', !(goal > 0));
      if (goal > 0) $.goalfill.style.width = Math.max(0, Math.min(100, today / goal * 100)) + '%';
      const now = Date.now();
      Feed.MARKETS.forEach((m) => {
        const b = this.sh.querySelector('[data-mk="' + m.sym + '"]');
        const tr = Feed.tradeable(m.sym, now);
        b.classList.toggle('off', !tr.open);
        b.title = tr.open ? m.name : tr.reason;
      });
    },

    renderOrder() {
      if (!this.visible) return;
      const ui = Store.state.ui, $ = this.$, r = Trader.rules();
      const n = ui.selected.length, C = Number(ui.collateral) || 0, L = ui.leverage;
      const limit = ui.orderType === 'limit', lp = parseIn(ui.limitPx);
      $.payLbl.textContent = n > 1 ? 'Colateral por mercado (' + n + ')' : 'Colateral';
      $.availLbl.textContent = 'Disponible ' + usd(Trader.available());
      $.sizeHint.textContent = C > 0 ? '× ' + L + ' = ' + compact(C * L) : '';
      $.donTp.textContent = usd(C * 2) + ' devuelto';
      let err = Trader.validateOpen({ markets: ui.selected, collateral: C, leverage: L, mode: ui.mode, autoSl: parseIn(ui.autoSl) });
      if (limit && !(lp > 0)) err = err || 'Pon el precio límite';
      $.err.textContent = err || '';
      $.bL.disabled = $.bS.disabled = !!err;
      const ref = limit && lp > 0 ? lp : Feed.price(ui.market);
      if (n === 1 && ref) {
        const sub = (side) => (limit ? '@ ' + pxAxis(lp) + ' · ' : '') + (ui.mode === 'double' ? 'TP ' + pxAxis(E.donTpPrice(side, ref, L, r)) : 'LIQ ' + pxAxis(E.bustPrice(side, ref, L, r)));
        $.bLs.textContent = sub('long'); $.bSs.textContent = sub('short');
      } else $.bLs.textContent = $.bSs.textContent = n > 1 ? n + ' mercados' : '';
      const bm = (E.bustMove(L, r) * 100).toFixed(3).replace('.', ',');
      const be = (E.beMove(r) * 100).toFixed(3).replace('.', ',');
      const risk = C > 0 ? (C * n / Math.max(1e-9, Store.state.account.balance) * 100) : 0;
      const html = '<span>LIQ a <b>−' + bm + ' %</b></span><span>Break-even <b>+' + be + ' %</b></span>' +
        '<span>Arriesgas <b>' + risk.toFixed(1).replace('.', ',') + ' %</b> del saldo</span>' +
        (ui.mode === 'classic' ? '<span>Cierre desde <b>' + Store.state.settings.minHoldSecs + ' s</b></span>' : '');
      if (html !== this._metaHtml) { this._metaHtml = html; $.meta.innerHTML = html; }
    },

    renderPositions() {
      const $ = this.$, r = Trader.rules(), st = Store.state;
      const now = Feed.now();
      const list = st.positions.slice().sort((a, b) => b.openedAt - a.openedAt);
      $.cntPos.textContent = list.length;
      $.cntPos.classList.toggle('hidden', !list.length);
      if (!this.visible) return;
      $.posEmpty.classList.toggle('hidden', list.length > 0);
      $.ptools.classList.toggle('hidden', list.length === 0);
      $.closeAll.disabled = !list.some((p) => p.mode === 'classic');
      const seen = new Set();
      const raw = st.ui.pnlView === 'raw';
      list.forEach((p, i) => {
        seen.add(p.id);
        let card = this.cards.get(p.id);
        if (!card) card = this.buildCard(p);
        if ($.posList.children[i] !== card.el) $.posList.insertBefore(card.el, $.posList.children[i] || null);
        const c = card.c;
        const px = Feed.price(p.market);
        c.mark.textContent = pxMark(px);
        if (px) {
          const e = this.est(p, px, r);
          this.tw(c.pnl, e.show, (v) => usdS(v));
          c.pnl.className = cls(e.show);
          c.pct.textContent = pct(e.pct, 2) + (raw ? ' bruto' : '');
          c.pct.className = cls(e.show);
          c.move.textContent = (e.move >= 0 ? '▲ ' : '▼ ') + pctMove(e.move) + (e.move >= 0 ? ' a favor' : ' en contra');
          c.move.className = 'mv ' + (e.move >= 0 ? 'pos' : 'neg');
          c.net.textContent = 'Neto al cerrar ' + usdS(e.net);
          c.net.title = 'Lo que cobrarías si cierras ahora: el PnL de la web menos la comisión de cierre (' + usd(p.size * r.closeFeePpm / 1e6) + ').';
          const bust = E.bustMove(p.leverage, r);
          const right = p.mode === 'double' ? E.donTpMove(p.leverage, r) : bust;
          const span = bust + right;
          const f = (m) => Math.max(0, Math.min(1, (m + bust) / span)) * 100;
          const fe = f(0), fm = f(e.move);
          c.dot.style.left = fm + '%';
          c.fill.style.left = Math.min(fe, fm) + '%';
          c.fill.style.width = Math.abs(fm - fe) + '%';
          c.fill.style.background = e.move >= 0 ? 'rgba(62,230,160,.85)' : 'rgba(255,92,122,.85)';
          c.ent.style.left = fe + '%';
          c.be.style.left = f(E.beMove(r)) + '%';
        }
        let t = '⏱ ' + held(now - p.openedAt);
        if (p.mode === 'blitz' && p.closeAt) t += ' · cierra en ' + held(Math.max(0, p.closeAt - now));
        if (p.mode === 'double') t += now - p.openedAt < r.donMinTpSecs * 1000 ? ' · TP activo en ' + held(p.openedAt + r.donMinTpSecs * 1000 - now) : ' · TP activo';
        c.held.textContent = t;
        if (c.autoTxt) {
          const a = (p.autoTp ? 'TP <b class="pos">+' + p.autoTp + ' %</b>' : 'TP —') + ' · ' + (p.autoSl ? 'SL <b class="neg">−' + p.autoSl + ' %</b>' : 'SL —');
          if (c.autoTxt._h !== a) { c.autoTxt._h = a; c.autoTxt.innerHTML = 'Auto: ' + a; }
        }
        if (card.btn) {
          const cc = Trader.canClose(p, now);
          card.btn.disabled = !cc.ok;
          card.btn.textContent = cc.ok ? 'Cerrar' : (cc.wait ? 'Cerrar · ' + Math.ceil(cc.wait / 1000) + ' s' : cc.reason);
          card.fbtn.disabled = !cc.ok;
        }
      });
      for (const [id, card] of this.cards) if (!seen.has(id)) { card.el.remove(); this.cards.delete(id); }
    },

    buildCard(p) {
      const r = Trader.rules();
      const el = document.createElement('div');
      el.className = 'pc';
      const blitz = p.mode === 'blitz' ? ' ' + (p.blitzSecs >= 60 ? p.blitzSecs / 60 + ' min' : p.blitzSecs + ' s') : '';
      el.innerHTML = `
        <div class="pc-top">${coin(p.market)}<span class="nm">${p.market}</span>
          <span class="side ${p.side === 'long' ? 'pos' : 'neg'}">${p.leverage}× ${p.side === 'long' ? 'Long' : 'Short'}</span><span class="tag">${MODE_TAG[p.mode]}${blitz}</span>
          <span class="sp"></span><span class="pc-pnl"><b data-c="pnl">—</b><small data-c="pct"></small></span></div>
        <div class="pc-mid"><span>Entrada <b>${pxMark(p.entry)}</b></span><span>Marca <b data-c="mark">—</b></span><span class="mv" data-c="move"></span></div>
        <div class="track"><i class="fill" data-c="fill"></i><i class="ent" data-c="ent"></i><i class="be" data-c="be" title="Break-even"></i><i class="dot" data-c="dot"></i></div>
        <div class="pc-lbl"><span>LIQ <b class="neg">${pxBust(p.bust)}</b></span><span>BE <b class="gold">${pxBust(E.bePrice(p.side, p.entry, r))}</b></span>${p.tp ? '<span>TP <b class="pos">' + pxBust(p.tp) + '</b></span>' : '<span>Tamaño <b>' + compact(p.size) + '</b></span>'}</div>
        ${p.mode === 'classic' ? '<div class="pc-auto"><span data-c="autoTxt"></span><button class="lnk" data-auto="' + p.id + '">editar</button></div>' : ''}
        <div class="pc-bot"><span class="mut" data-c="held"></span><span class="faint" data-c="net"></span><span class="sp"></span></div>`;
      const card = { el, c: {} };
      el.querySelectorAll('[data-c]').forEach((x) => { card.c[x.dataset.c] = x; });
      const bot = el.querySelector('.pc-bot');
      if (p.mode === 'classic') {
        const f = document.createElement('button');
        f.className = 'fbtn'; f.dataset.flip = p.id; f.innerHTML = IC.flip + 'Girar'; f.title = 'Cerrar y abrir al revés (F)';
        const b = document.createElement('button');
        b.className = 'cbtn'; b.dataset.close = p.id; b.textContent = 'Cerrar'; b.title = 'Cerrar (X)';
        bot.appendChild(f); bot.appendChild(b); card.btn = b; card.fbtn = f;
      } else {
        const s = document.createElement('span');
        s.className = 'tag'; s.textContent = p.mode === 'double' ? 'TP / LIQ auto' : 'Auto';
        bot.appendChild(s);
      }
      this.cards.set(p.id, card);
      return card;
    },

    renderOrders() {
      const st = Store.state;
      const lims = st.limits || [], al = st.alerts || [];
      this.$.ordWrap.classList.toggle('hidden', !lims.length && !al.length);
      const html = lims.map((l) => '<div class="ord"><span class="k lim">' + IC.target + '</span><span><b class="' + (l.side === 'long' ? 'pos' : 'neg') + '">' + (l.side === 'long' ? 'LONG' : 'SHORT') + '</b> ' + l.market + ' ' + (l.dir === 'le' ? '≤ ' : '≥ ') + '<b>' + pxAxis(l.price) + '</b><br><span class="faint">' + usd(l.collateral) + ' · ' + l.leverage + '× · ' + MODE_TAG[l.mode] + '</span></span><span class="sp"></span><button data-cancel-limit="' + l.id + '" title="Cancelar">' + IC.x + '</button></div>').join('') +
        al.map((a) => '<div class="ord"><span class="k al">' + IC.bell + '</span><span>Alerta <b>' + a.market + '</b> ' + (a.dir === 'up' ? '≥ ' : '≤ ') + '<b>' + pxAxis(a.price) + '</b></span><span class="sp"></span><button data-del-alert="' + a.id + '" title="Borrar">' + IC.x + '</button></div>').join('');
      if (html !== this._ordHtml) { this._ordHtml = html; this.$.ordList.innerHTML = html; }
    },

    editAuto(posId) {
      const p = Store.state.positions.find((x) => x.id === posId);
      if (!p) return;
      const minSl = p.leverage * Trader.rules().closeFeePpm / 1e4;
      const m = this.modal(`<h2>Auto-cierre · ${p.market} ${p.leverage}× ${p.side === 'long' ? 'Long' : 'Short'} <button class="ib" data-act="modalClose">✕</button></h2>
        <p>Se cierra sola cuando lo que cobrarías al cerrar llega a estos % del colateral (${usd(p.collateral)}). Ayuda solo paper: en la web real tendrías que cerrar a mano.</p>
        <div class="field"><label>TP auto (%)<small>vacío = desactivado</small></label><input type="number" min="0" step="1" data-f="tp" value="${p.autoTp || ''}"></div>
        <div class="field"><label>SL auto (%)<small>mínimo ${minSl} % (la comisión de cierre)</small></label><input type="number" min="0" step="1" data-f="sl" value="${p.autoSl || ''}"></div>
        <div class="actions"><button class="btn" data-act="modalClose">Cancelar</button><button class="btn solid" data-save>Guardar</button></div>`);
      m.querySelector('[data-save]').addEventListener('click', () => {
        const tp = Number(m.querySelector('[data-f="tp"]').value) || null;
        let sl = Number(m.querySelector('[data-f="sl"]').value) || null;
        if (sl && sl <= minSl) { this.toast('warn', 'SL demasiado bajo', 'Tiene que ser mayor que ' + minSl + ' % o se cerraría al instante.'); return; }
        Trader.setAuto(posId, { autoTp: tp, autoSl: sl });
        this.closeModal();
      });
    },

    // ------------------------------------------------------------------ historial y diario
    renderHistory(force) {
      if (Store.state.ui.bottomTab !== 'history') return;
      const pane = this.sh.querySelector('[data-pane="history"]');
      const ae = this.sh.activeElement;
      if (!force && ae && ae.tagName === 'TEXTAREA' && pane.contains(ae)) return; // no interrumpir mientras escribes
      const hist = Store.state.history, r = Trader.rules();
      if (!hist.length) { pane.innerHTML = '<div class="empty">Aún no has cerrado operaciones.</div>'; return; }
      pane.innerHTML = hist.slice(0, 150).map((h) => {
        const open = this.expanded === h.id;
        const tags = h.tags || [];
        const detail = open ? `<div class="hx">
            <div class="g">
              <span>Movimiento <b class="${cls(E.signedMove(h.side, h.entry, h.exit))}">${pctMove(E.signedMove(h.side, h.entry, h.exit))}</b></span>
              <span>Tamaño <b>${usd(h.size)}</b></span>
              <span>Beneficio ajustado <b>${usd(h.adjusted || 0)}</b></span>
              <span>Com. ganancia <b>${usd(h.winFee || 0)}</b></span>
              <span>Com. cierre <b>${usd(h.closeFee || 0)}</b></span>
              <span>Devuelto <b>${usd(h.returned)}</b></span>
              <span>Quiebre <b>${pxBust(h.bust)}</b></span>
              <span>Break-even <b>${pxBust(E.bePrice(h.side, h.entry, r))}</b></span>
              <span>Abierta <b>${hms(h.openedAt)}</b></span>
              <span>Cerrada <b>${hms(h.closedAt)}</b></span>
            </div>
            <div class="tagrow">${TAGS.map((t) => '<button class="tg ' + (tags.indexOf(t) >= 0 ? 'on' : '') + '" data-tag="' + t + '" data-tag-for="' + h.id + '">' + t + '</button>').join('')}</div>
            <textarea data-note="${h.id}" placeholder="Notas: por qué entraste, qué harías distinto…">${esc(h.note || '')}</textarea>
            <div class="acts"><button class="btn" data-share="${h.id}">🖼 Tarjeta para compartir</button></div>
          </div>` : '';
        return `<div class="hr ${open ? 'open' : ''}" data-hid="${h.id}">
          <div class="a">${coin(h.market)}<b>${h.market}</b><span class="side ${h.side === 'long' ? 'pos' : 'neg'}">${h.leverage}× ${h.side === 'long' ? 'L' : 'S'}</span><span class="tag">${MODE_TAG[h.mode]}</span>${h.note || tags.length ? '<span class="note-ico" title="Tiene notas">✎</span>' : ''}</div>
          <div class="b ${cls(h.pnl)}">${usdS(h.pnl)} <small>(${pct(h.pnl / h.collateral * 100, 0)})</small></div>
          <div class="c">${dateTime(h.closedAt)} · ${held(h.heldMs)} · <span class="${h.reason === 'liquidated' ? 'neg' : h.reason === 'tp' ? 'pos' : ''}">${Trader.REASONS[h.reason] || h.reason}</span></div>
          <div class="d">${pxMark(h.entry)} → ${pxMark(h.exit)}</div>
          ${detail}
        </div>`;
      }).join('') + (hist.length > 150 ? '<div class="empty">Últimas 150 de ' + hist.length + ' · exporta CSV para ver todas</div>' : '');
    },

    saveNote(id, text) {
      Store.mutate((s) => { const h = s.history.find((x) => x.id === id); if (h) h.note = String(text).slice(0, 2000); });
    },

    toggleTag(id, tag) {
      Store.mutate((s) => {
        const h = s.history.find((x) => x.id === id);
        if (!h) return;
        const t = h.tags || [];
        h.tags = t.indexOf(tag) >= 0 ? t.filter((x) => x !== tag) : t.concat([tag]);
      }).then(() => this.renderHistory(true));
    },

    // ------------------------------------------------------------------ estadísticas
    renderStats() {
      const pane = this.sh.querySelector('[data-pane="stats"]');
      if (!this.visible || Store.state.ui.bottomTab !== 'stats') return;
      const st = Store.state, ui = st.ui, hist = st.history, set = st.settings;
      const now = Date.now();
      const span = ui.pnlRange === '24h' ? 864e5 : ui.pnlRange === '7d' ? 6048e5 : Infinity;
      const inR = hist.filter((h) => now - h.closedAt <= span);
      const T = this.totals();
      const sum = (a, f) => a.reduce((x, h) => x + f(h), 0);
      const wins = inR.filter((h) => h.pnl > 0), losses = inR.filter((h) => h.pnl <= 0);
      const realized = sum(inR, (h) => h.pnl);
      const gw = sum(wins, (h) => h.pnl), gl = -sum(losses, (h) => h.pnl);
      const avgW = wins.length ? gw / wins.length : 0, avgL = losses.length ? gl / losses.length : 0;
      const best = inR.reduce((b, h) => (!b || h.pnl > b.pnl ? h : b), null);
      const worst = inR.reduce((b, h) => (!b || h.pnl < b.pnl ? h : b), null);
      const liqs = inR.filter((h) => h.reason === 'liquidated').length;
      const init = st.account.initialBalance;
      const roi = (T.equity - init) / init * 100;
      // drawdown y rachas (en orden cronológico)
      const chrono = inR.slice().reverse();
      let eq = 0, peak = 0, mdd = 0, cur = 0, bestW = 0, worstL = 0;
      chrono.forEach((h) => {
        eq += h.pnl; peak = Math.max(peak, eq); mdd = Math.max(mdd, peak - eq);
        if (h.pnl > 0) { cur = cur > 0 ? cur + 1 : 1; bestW = Math.max(bestW, cur); } else { cur = cur < 0 ? cur - 1 : -1; worstL = Math.min(worstL, cur); }
      });
      const k = (l, v, c, s, wide) => '<div class="kpi' + (wide ? ' wide' : '') + '"><span>' + l + '</span><b class="' + (c || '') + '">' + v + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</div>';
      const rng = '<div class="rng">' + [['24h', '24 h'], ['7d', '7 d'], ['all', 'Histórico']].map(([v, l]) => '<button data-rng="' + v + '" class="' + (ui.pnlRange === v ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
      // hoy y objetivo
      const today = Trader.todayPnl(), goal = Number(set.dailyGoal) || 0, lim = Number(set.dailyLossLimit) || 0;
      const todayBox = '<div class="kpi wide"><span>Hoy</span><b class="' + cls(today) + '">' + usdS(today) + '</b>' +
        (goal > 0 ? '<small>Objetivo ' + usd(goal) + ' · ' + Math.max(0, Math.round(today / goal * 100)) + ' %</small><div class="goal"><i style="width:' + Math.max(0, Math.min(100, today / goal * 100)) + '%"></i></div>' : '<small>Pon un objetivo y un límite de pérdida diaria en Ajustes</small>') +
        (lim > 0 ? '<small>Límite de pérdida ' + usd(lim) + (today <= -lim ? ' · <span class="neg">alcanzado: sin operar hasta mañana</span>' : ' · te quedan ' + usd(lim + Math.min(0, today))) + '</small>' : '') + '</div>';
      // desgloses
      const group = (f) => { const g = {}; inR.forEach((h) => { const key = f(h); const x = g[key] = g[key] || { n: 0, w: 0, pnl: 0 }; x.n++; if (h.pnl > 0) x.w++; x.pnl += h.pnl; }); return g; };
      const tbl = (title, g, label) => {
        const keys = Object.keys(g).sort((a, b) => g[b].pnl - g[a].pnl);
        if (!keys.length) return '';
        return '<div class="kpi wide"><span>' + title + '</span><table class="tbl"><tr><th>' + label + '</th><th>Ops</th><th>Acierto</th><th>PnL</th></tr>' +
          keys.map((x) => '<tr><td>' + esc(x) + '</td><td>' + g[x].n + '</td><td>' + Math.round(g[x].w / g[x].n * 100) + '%</td><td class="' + cls(g[x].pnl) + '">' + usdS(g[x].pnl) + '</td></tr>').join('') + '</table></div>';
      };
      const sessions = (st.sessions || []).slice(0, 8).map((s) => '<div class="sess"><span>' + new Date(s.startedAt).toLocaleDateString('es-ES') + ' → ' + new Date(s.endedAt).toLocaleDateString('es-ES') + ' · ' + s.trades + ' ops · ' + Math.round(s.winRate * 100) + '%</span><b class="' + cls(s.pnl) + '">' + usdS(s.pnl) + '</b></div>').join('');
      const oldCal = pane.querySelector('[data-calsmall]');
      pane.innerHTML = '<div class="kpis">' +
        '<div class="kpi wide"><span style="display:flex;justify-content:space-between;align-items:center">PnL total (realizado + abierto) ' + rng + '</span><b class="' + cls(T.total) + '" style="font-size:20px">' + usdS(T.total) + '</b><small>Equity ' + usd(T.equity) + ' · inicial ' + usd(init) + ' · <span class="' + cls(roi) + '">' + pct(roi) + '</span></small></div>' +
        todayBox +
        '<div class="kpi wide calbox" data-calsmall></div>' +
        k('Realizado', usdS(realized), cls(realized), inR.length + ' operaciones') +
        k('Abierto (uPnL)', usdS(T.unreal), cls(T.unreal), st.positions.length + ' posiciones') +
        k('% de acierto', inR.length ? (wins.length / inR.length * 100).toFixed(0) + '%' : '—', '', 'profit factor ' + (gl > 0 ? (gw / gl).toFixed(2) : wins.length ? '∞' : '—')) +
        k('Esperanza por op.', inR.length ? usdS(realized / inR.length) : '—', inR.length ? cls(realized) : '', 'media ganadora ' + usdS(avgW) + ' · perdedora ' + usdS(-avgL)) +
        k('Máx. drawdown', mdd ? '-' + usd(mdd).replace('-', '') : '$0,00', mdd ? 'neg' : '', 'caída máxima desde un pico') +
        k('Rachas', (cur > 0 ? cur + ' ganando' : cur < 0 ? -cur + ' perdiendo' : '—'), cur > 0 ? 'pos' : cur < 0 ? 'neg' : '', 'mejor ' + bestW + ' · peor ' + -worstL) +
        k('Liquidaciones', String(liqs), liqs ? 'neg' : '', inR.length ? (liqs / inR.length * 100).toFixed(0) + '% de las ops' : '') +
        k('Comisiones', usd(sum(inR, (h) => h.closeFee + h.winFee)), '', 'volumen ' + compact(sum(inR, (h) => h.size))) +
        k('Mejor', best ? usdS(best.pnl) : '—', 'pos', best ? best.market + ' ' + best.leverage + '×' : '') +
        k('Peor', worst ? usdS(worst.pnl) : '—', 'neg', worst ? worst.market + ' ' + worst.leverage + '×' : '') +
        k('Tiempo medio', inR.length ? held(sum(inR, (h) => h.heldMs) / inR.length) : '—', '', wins.length && losses.length ? 'ganadoras ' + held(sum(wins, (h) => h.heldMs) / wins.length) + ' · perdedoras ' + held(sum(losses, (h) => h.heldMs) / losses.length) : '') +
        '<div class="kpi wide"><span>Curva de PnL realizado</span><div class="eq"><canvas data-eq></canvas></div></div>' +
        tbl('Long vs Short', group((h) => (h.side === 'long' ? 'Long' : 'Short')), 'Lado') +
        tbl('Por modo', group((h) => MODE_TAG[h.mode]), 'Modo') +
        tbl('Por mercado', group((h) => h.market), 'Mercado') +
        tbl('Por etiqueta del diario', (() => { const g = {}; inR.forEach((h) => (h.tags || []).forEach((t) => { const x = g[t] = g[t] || { n: 0, w: 0, pnl: 0 }; x.n++; if (h.pnl > 0) x.w++; x.pnl += h.pnl; })); return g; })(), 'Etiqueta') +
        (sessions ? '<div class="kpi wide"><span>Sesiones anteriores</span>' + sessions + '</div>' : '') +
        '</div><div class="acts"><button class="btn" data-act="exportCsv">⬇ CSV</button><button class="btn" data-act="exportJson">⬇ Copia</button><span class="sp"></span><button class="btn red" data-act="reset">Reiniciar</button></div>';
      this.drawEquity(pane.querySelector('[data-eq]'), inR);
      // el calendario solo se rehace si cambió algo (así no parpadea con cada tick)
      const ph = pane.querySelector('[data-calsmall]');
      if (oldCal && oldCal.dataset.ck === this.calKey()) ph.replaceWith(oldCal);
      else this.renderCalendar(ph, false);
    },

    calKey() {
      const h = Store.state.history;
      return h.length + ':' + (h[0] ? h[0].closedAt : 0) + ':' + (this.calMonth ? this.calMonth.getTime() : 0) + ':' + (this.calDay || '') + ':' + dayKey(Date.now());
    },

    // ------------------------------------------------------------------ calendario de PnL
    calNav(what) {
      const now = new Date();
      const cur = this.calMonth || new Date(now.getFullYear(), now.getMonth(), 1);
      if (what === 'prev') this.calMonth = new Date(cur.getFullYear(), cur.getMonth() - 1, 1);
      else if (what === 'next') this.calMonth = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
      else if (what === 'today') { this.calMonth = new Date(now.getFullYear(), now.getMonth(), 1); this.calDay = dayKey(now.getTime()); }
      else if (what === 'big') return this.openCalendarModal();
      this.refreshCalendars();
    },

    refreshCalendars() {
      if (Store.state.ui.bottomTab === 'stats') this.renderCalendar(this.sh.querySelector('[data-calsmall]'), false);
      const big = this.$.modalHost.querySelector('[data-calbig]');
      if (big) this.renderCalendar(big, true);
    },

    openCalendarModal() {
      const m = this.modal('<h2>📅 Calendario de PnL <button class="ib" data-act="modalClose">✕</button></h2><div data-calbig></div>');
      m.classList.add('wide');
      // los clics del modal pasan por el mismo manejador del panel
      this.renderCalendar(m.querySelector('[data-calbig]'), true);
    },

    calData() {
      const days = {};
      Store.state.history.forEach((h) => {
        const k = dayKey(h.closedAt);
        const d = days[k] = days[k] || { pnl: 0, n: 0, w: 0, liq: 0, fees: 0, vol: 0, list: [] };
        d.pnl += h.pnl; d.n++; if (h.pnl > 0) d.w++; if (h.reason === 'liquidated') d.liq++;
        d.fees += (h.closeFee || 0) + (h.winFee || 0); d.vol += h.size; d.list.push(h);
      });
      return days;
    },

    renderCalendar(el, big) {
      if (!el) return;
      const now = new Date();
      const month = this.calMonth || new Date(now.getFullYear(), now.getMonth(), 1);
      const y = month.getFullYear(), mo = month.getMonth();
      const days = this.calData();
      const first = new Date(y, mo, 1), last = new Date(y, mo + 1, 0);
      const lead = (first.getDay() + 6) % 7; // lunes primero
      const nDays = last.getDate();
      const weeks = Math.ceil((lead + nDays) / 7);
      // totales del mes
      let mPnl = 0, mN = 0, mW = 0, green = 0, red = 0, best = null, worst = null, maxAbs = 0;
      for (let d = 1; d <= nDays; d++) {
        const x = days[y + '-' + (mo + 1) + '-' + d];
        if (!x) continue;
        mPnl += x.pnl; mN += x.n; mW += x.w; if (x.pnl > 0) green++; else red++;
        if (!best || x.pnl > best.pnl) best = { d, pnl: x.pnl };
        if (!worst || x.pnl < worst.pnl) worst = { d, pnl: x.pnl };
        maxAbs = Math.max(maxAbs, Math.abs(x.pnl));
      }
      maxAbs = maxAbs || 1;
      const cpn = (v) => {
        const a = Math.abs(v), s = v >= 0 ? '+' : '-';
        if (big) return s + '$' + (a < 1000 ? num(a, 2) : num(a / 1000, 1) + 'k');
        return s + (a < 10 ? num(a, 2) : a < 1000 ? num(a, 1) : num(a / 1000, 1) + 'k');
      };
      const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
      const monthName = cap(first.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }));
      const todayK = dayKey(now.getTime());
      let grid = '<div class="cg-h">' + ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((x) => '<span>' + x + '</span>').join('') + '<span>Sem.</span></div>';
      for (let w = 0; w < weeks; w++) {
        grid += '<div class="cg-r">';
        let wp = 0, wn = 0;
        for (let i = 0; i < 7; i++) {
          const dn = w * 7 + i - lead + 1;
          if (dn < 1 || dn > nDays) { grid += '<div class="cd out"></div>'; continue; }
          const k = y + '-' + (mo + 1) + '-' + dn;
          const x = days[k];
          const fut = new Date(y, mo, dn) > now;
          let style = '';
          if (x) {
            wp += x.pnl; wn += x.n;
            const a = 0.16 + 0.7 * Math.min(1, Math.abs(x.pnl) / maxAbs);
            style = 'background:' + (x.pnl >= 0 ? 'rgba(62,230,160,' : 'rgba(255,107,129,') + a.toFixed(2) + ')';
          }
          grid += '<button class="cd' + (k === todayK ? ' today' : '') + (k === this.calDay ? ' sel' : '') + (fut ? ' fut' : '') + (x ? '' : ' empty') + '" data-day="' + k + '" style="' + style + '"' +
            ' title="' + new Date(y, mo, dn).toLocaleDateString('es-ES') + (x ? ' · ' + usdS(x.pnl) + ' · ' + x.n + ' ops · ' + Math.round(x.w / x.n * 100) + '% acierto' : '') + '">' +
            '<i>' + dn + '</i>' + (x ? '<b>' + cpn(x.pnl) + '</b>' + (big ? '<small>' + x.n + ' op' + (x.n > 1 ? 's' : '') + (x.liq ? ' · ' + x.liq + ' liq' : '') + '</small>' : '') : '') + '</button>';
        }
        grid += '<div class="cd wk"><b class="' + cls(wp) + '">' + (wn ? cpn(wp) : '—') + '</b>' + (big && wn ? '<small>' + wn + ' ops</small>' : '') + '</div></div>';
      }
      const sum = '<div class="cal-sum">' +
        '<div><span>PnL del mes</span><b class="' + cls(mPnl) + '">' + usdS(mPnl) + '</b></div>' +
        '<div><span>Días verdes</span><b>' + green + ' / ' + (green + red) + '</b></div>' +
        '<div><span>Operaciones</span><b>' + mN + (mN ? ' · ' + Math.round(mW / mN * 100) + '%' : '') + '</b></div>' +
        '<div><span>Mejor día</span><b class="pos">' + (best ? usdS(best.pnl) : '—') + '</b></div>' +
        '<div><span>Peor día</span><b class="neg">' + (worst ? usdS(worst.pnl) : '—') + '</b></div>' +
        '<div><span>Media / día</span><b class="' + cls(mPnl) + '">' + (green + red ? usdS(mPnl / (green + red)) : '—') + '</b></div></div>';
      // detalle del día
      let detail = '';
      const sel = this.calDay && days[this.calDay];
      if (this.calDay) {
        const p = this.calDay.split('-').map(Number);
        const label = cap(new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }));
        detail = '<div class="cal-day"><div class="cal-day-h"><b>' + label + '</b>' + (sel ? '<b class="' + cls(sel.pnl) + '">' + usdS(sel.pnl) + '</b>' : '') + '</div>';
        if (sel) {
          detail += '<div class="cal-day-k"><span>' + sel.n + ' ops · ' + Math.round(sel.w / sel.n * 100) + '% acierto</span><span>' + sel.liq + ' liq.</span><span>com. ' + usd(sel.fees) + '</span><span>vol. ' + compact(sel.vol) + '</span></div>' +
            sel.list.map((h) => '<div class="cal-t">' + coin(h.market) + '<span>' + hms(h.closedAt).slice(0, 5) + '</span><span class="' + (h.side === 'long' ? 'pos' : 'neg') + '">' + h.market + ' ' + h.leverage + '× ' + (h.side === 'long' ? 'L' : 'S') + '</span><span class="mut">' + (Trader.REASONS[h.reason] || h.reason) + '</span><span class="sp"></span><b class="' + cls(h.pnl) + '">' + usdS(h.pnl) + '</b></div>').join('');
        } else detail += '<div class="empty" style="padding:8px">Sin operaciones ese día.</div>';
        detail += '</div>';
      }
      if (!big) el.dataset.ck = this.calKey();
      el.innerHTML = (big ? '' : '<span>Calendario de PnL</span>') + '<div class="cal-nav"><button class="ib" data-cal="prev" title="Mes anterior">‹</button><b>' + monthName + '</b><button class="ib" data-cal="next" title="Mes siguiente">›</button><span class="sp"></span><button class="mini" data-cal="today">Hoy</button>' +
        (big ? '' : '<button class="mini" data-cal="big" title="Ver en grande">⤢ Ampliar</button>') + '</div>' +
        sum + '<div class="cg' + (big ? ' big' : '') + '">' + grid + '</div>' + detail;
    },

    drawEquity(cv, hist) {
      if (!cv) return;
      const w = cv.parentElement.clientWidth, h = cv.parentElement.clientHeight, dpr = window.devicePixelRatio || 1;
      cv.width = w * dpr; cv.height = h * dpr;
      const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const pts = [0]; hist.slice().reverse().forEach((x) => pts.push(pts[pts.length - 1] + x.pnl));
      if (pts.length < 2) { ctx.fillStyle = '#9b9a97'; ctx.font = '11px Inter, sans-serif'; ctx.fillText('Cierra operaciones para ver la curva', 6, h / 2); return; }
      let lo = Math.min.apply(null, pts), hi = Math.max.apply(null, pts);
      if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
      const y = (v) => 5 + (1 - (v - lo) / (hi - lo)) * (h - 10);
      const x = (i) => (i / (pts.length - 1)) * (w - 4) + 2;
      ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(0, y(0)); ctx.lineTo(w, y(0)); ctx.stroke(); ctx.setLineDash([]);
      const g = ctx.createLinearGradient(0, 0, 0, h);
      const up = pts[pts.length - 1] >= 0;
      g.addColorStop(0, up ? 'rgba(62,230,160,.25)' : 'rgba(255,107,129,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.beginPath(); pts.forEach((v, i) => (i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v))));
      ctx.lineTo(x(pts.length - 1), h); ctx.lineTo(x(0), h); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
      ctx.beginPath(); pts.forEach((v, i) => (i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v))));
      ctx.strokeStyle = up ? '#3ee6a0' : '#ff6b81'; ctx.lineWidth = 2; ctx.stroke();
    },

    renderPill() {
      const st = Store.state, $ = this.$;
      const ps = this.pageState();
      const show = !this.visible && (ps.on1000x || st.positions.length > 0) && st.settings.showPill !== false;
      $.pill.classList.toggle('hidden', !show);
      if (!show) return;
      const T = this.totals(), today = Trader.todayPnl();
      const html = '<span class="logo sm">' + IC.ring + '</span><span class="badge">PAPER</span>' +
        '<div class="k"><span>Saldo</span><b>' + usd(Trader.available()) + '</b></div><div class="sep"></div>' +
        '<div class="k"><span>Abierto · ' + st.positions.length + '</span><b class="' + cls(T.unreal) + '">' + usdS(T.unreal) + '</b></div><div class="sep"></div>' +
        '<div class="k"><span>Hoy</span><b class="' + cls(today) + '">' + usdS(today) + '</b></div><div class="sep"></div>' +
        '<div class="k"><span>PnL total</span><b class="' + cls(T.total) + '">' + usdS(T.total) + '</b></div>' +
        '<span class="open">' + IC.up + '</span>';
      if (html !== this._pillHtml) { this._pillHtml = html; $.pill.innerHTML = html; }
    },

    // ------------------------------------------------------------------ dibujo sobre el gráfico real
    onAxis(detail) {
      let list;
      try { list = JSON.parse(detail); } catch (e) { return; }
      let best = null;
      for (const c of list) {
        const nums = [], times = [];
        for (const l of c.labels) {
          const s = String(l[0]).trim();
          if (/%/.test(s)) continue;
          if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(s)) { times.push([s, l[1], l[2]]); continue; }
          const v = parseNum(s);
          if (v != null && v > 0) nums.push([v, l[1], l[2], l[3]]);
        }
        const groups = {};
        nums.forEach((n) => { const kk = Math.round(n[1] / 4); (groups[kk] = groups[kk] || []).push(n); });
        let g = null;
        Object.keys(groups).forEach((kk) => { if (!g || groups[kk].length > g.length) g = groups[kk]; });
        if (!g || g.length < 3) continue;
        if (new Set(g.map((x) => x[0])).size < 2) continue;
        if (!best || g.length > best.g.length) best = { c, g, times };
      }
      if (!best) return;
      const g = best.g;
      let sx = 0, sy = 0, sxx = 0, sxy = 0;
      g.forEach(([v, , y]) => { sx += v; sy += y; sxx += v * v; sxy += v * y; });
      const n = g.length, den = n * sxx - sx * sx;
      if (!den) return;
      const a = (n * sxy - sx * sy) / den, b = (sy - a * sx) / n;
      if (!(a < 0)) return;
      const axisX = Math.min.apply(null, g.map((x) => x[1]));
      let ta = null, tb = null, t0s = null, t0abs = null;
      if (best.times.length >= 2) {
        const tt = best.times.map(([s, x]) => { const p = s.split(':').map(Number); return [p[0] * 3600 + p[1] * 60 + (p[2] || 0), x]; }).sort((u, v) => u[1] - v[1]);
        for (let i = 1; i < tt.length; i++) while (tt[i][0] < tt[i - 1][0]) tt[i][0] += 86400;
        const f = tt[0], l = tt[tt.length - 1];
        if (l[0] !== f[0]) {
          ta = (l[1] - f[1]) / (l[0] - f[0]); tb = f[1] - ta * f[0];
          // la última etiqueta es la más cercana a ahora: su fecha es la última vez que el reloj marcó esa hora
          const mid = new Date(); mid.setHours(0, 0, 0, 0);
          let lastAbs = mid.getTime() + (l[0] % 86400) * 1000;
          if (lastAbs > Date.now() + 120000) lastAbs -= 86400000;
          t0s = f[0]; t0abs = lastAbs - (l[0] - f[0]) * 1000;
        }
      }
      const plotBottom = best.times.length ? Math.min.apply(null, best.times.map((t) => t[2])) - 10 : best.c.rect[3];
      this.axis = { rect: best.c.rect, a, b, axisX, ta, tb, t0s, t0abs, plotBottom, at: Date.now() };
      this.drawOverlay();
    },

    drawOverlayIfStale() {
      if (this.axis && Date.now() - this.axis.at > 1500) { this.axis = null; this.drawOverlay(); }
      else if (this.axis && Date.now() - (this._ovAt || 0) > 250) this.drawOverlay();
      else if (!this.axis) this.Draw.render();
    },

    drawOverlay() {
      const cv = this.$.cov, ax = this.axis, st = Store.state, set = st.settings;
      const ps = this.pageState();
      const mk = ps.markets.length > 1 ? null : ps.market;
      const mine = mk ? st.positions.filter((p) => p.market === mk) : [];
      const alerts = mk ? (st.alerts || []).filter((a) => a.market === mk) : [];
      const past = mk && set.tradeMarkers !== false ? st.history.filter((h) => h.market === mk).slice(0, 30) : [];
      const preview = this.preview && mk && Store.state.ui.selected.length === 1 && Store.state.ui.market === mk;
      const lims = mk ? (st.limits || []).filter((l) => l.market === mk) : [];
      const limDraft = mk && Store.state.ui.orderType === 'limit' && Store.state.ui.market === mk ? parseIn(Store.state.ui.limitPx) : NaN;
      const any = mine.length || alerts.length || past.length || preview || lims.length || limDraft > 0;
      this.Draw.render();
      if (!ax || !any || set.chartLines === false || !ps.on1000x) { if (cv.style.display !== 'none') cv.style.display = 'none'; return; }
      this._ovAt = Date.now();
      const [left, top, w, h] = ax.rect;
      const dpr = window.devicePixelRatio || 1;
      if (cv.style.display !== 'block') cv.style.display = 'block';
      const geo = left + ',' + top + ',' + w + ',' + h + ',' + dpr;
      if (this._ovGeo !== geo) {
        this._ovGeo = geo;
        cv.style.left = left + 'px'; cv.style.top = top + 'px'; cv.style.width = w + 'px'; cv.style.height = h + 'px';
        cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      }
      const ctx = cv.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const r = Trader.rules();
      const right = ax.axisX - 6;
      const yOf = (v) => ax.a * v + ax.b;
      const xOfT = (t) => (ax.ta && ax.t0abs != null ? ax.ta * (ax.t0s + (t - ax.t0abs) / 1000) + ax.tb : null);
      const ymin = 4, ymax = Math.max(40, ax.plotBottom - 4);
      const tags = [];
      const line = (price, color, dash, label, fg, alpha) => {
        if (price == null || !isFinite(price)) return;
        const y = yOf(price);
        const vis = y >= ymin && y <= ymax;
        if (vis) {
          ctx.save();
          ctx.globalAlpha = alpha || 1;
          ctx.strokeStyle = color; ctx.lineWidth = 1.25; ctx.setLineDash(dash || []);
          ctx.beginPath(); ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(right, Math.round(y) + 0.5); ctx.stroke();
          ctx.restore();
        }
        tags.push({ y: Math.max(ymin + 8, Math.min(ymax - 8, y)), text: (vis ? '' : (y < ymin ? '▲ ' : '▼ ')) + label, bg: color, fg: fg || '#0b0e13', alpha: alpha || 1 });
      };
      const tri = (x, y, up, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        if (up) { ctx.moveTo(x, y + 4); ctx.lineTo(x - 6, y + 13); ctx.lineTo(x + 6, y + 13); }
        else { ctx.moveTo(x, y - 4); ctx.lineTo(x - 6, y - 13); ctx.lineTo(x + 6, y - 13); }
        ctx.closePath(); ctx.fill();
      };
      const inPlot = (x, y) => x != null && x >= 0 && x <= right && y >= ymin && y <= ymax;

      // operaciones pasadas: entrada ▲/▼, salida ● y PnL
      past.forEach((hh) => {
        const x1 = xOfT(hh.openedAt), y1 = yOf(hh.entry), x2 = xOfT(hh.closedAt), y2 = yOf(hh.exit);
        const sideC = hh.side === 'long' ? '#3ee6a0' : '#ff6b81', resC = hh.pnl >= 0 ? '#3ee6a0' : '#ff6b81';
        if (inPlot(x1, y1) || inPlot(x2, y2)) {
          ctx.save(); ctx.globalAlpha = 0.55; ctx.strokeStyle = resC; ctx.setLineDash([2, 3]);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore();
        }
        if (inPlot(x1, y1)) { ctx.save(); ctx.globalAlpha = 0.75; tri(x1, y1, hh.side === 'long', sideC); ctx.restore(); }
        if (inPlot(x2, y2)) {
          ctx.beginPath(); ctx.arc(x2, y2, 4.5, 0, Math.PI * 2); ctx.fillStyle = resC; ctx.fill();
          ctx.strokeStyle = '#0b0e13'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.font = '700 10px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
          const txt = hh.reason === 'liquidated' ? 'LIQ ' + usdS(hh.pnl, 0) : usdS(hh.pnl);
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(11,14,19,.85)'; ctx.strokeText(txt, x2 + 7, y2 - 9);
          ctx.fillStyle = resC; ctx.fillText(txt, x2 + 7, y2 - 9);
        }
      });

      // alertas y órdenes límite
      alerts.forEach((a) => line(a.price, '#a78bfa', [6, 3], 'ALERTA ' + pxAxis(a.price)));
      lims.forEach((l) => line(l.price, '#60a5fa', [7, 4], 'LÍMITE ' + (l.side === 'long' ? 'LONG' : 'SHORT') + ' ' + usd(l.collateral) + ' ' + pxAxis(l.price)));
      if (limDraft > 0) line(limDraft, '#60a5fa', [2, 4], 'límite (sin enviar) ' + pxAxis(limDraft), null, 0.65);

      // previsualización al pasar el ratón por LONG / SHORT
      if (preview) {
        const ui = Store.state.ui, px = Feed.price(mk);
        if (px) {
          const side = this.preview, L = ui.leverage, C = Number(ui.collateral) || 10;
          line(E.bustPrice(side, px, L, r), '#ff5c7a', [4, 4], 'LIQ si abres ' + pxAxis(E.bustPrice(side, px, L, r)), '#1d0509', 0.75);
          line(E.bePrice(side, px, r), 'rgba(245,200,76,.9)', [2, 3], 'BE ' + pxAxis(E.bePrice(side, px, r)), null, 0.75);
          if (ui.mode === 'double') line(E.donTpPrice(side, px, L, r), '#f5c542', [4, 4], 'TP 2× ' + pxAxis(E.donTpPrice(side, px, L, r)), null, 0.75);
          if (ui.mode === 'classic') {
            const tp = parseIn(ui.autoTp), sl = parseIn(ui.autoSl);
            if (tp > 0) line(E.priceForNet(side, px, C * L, C, tp / 100 * C, r), '#3ee6a0', [6, 3], 'TP auto +' + tp + ' %', null, 0.75);
            if (sl > 0) line(E.priceForNet(side, px, C * L, C, -sl / 100 * C, r), '#ff9f43', [6, 3], 'SL auto −' + sl + ' %', null, 0.75);
          }
        }
      }

      // posiciones abiertas
      mine.forEach((p) => {
        const px = Feed.price(p.market);
        const e = px ? this.est(p, px, r) : null;
        const sideC = p.side === 'long' ? '#3ee6a0' : '#ff6b81';
        line(p.bust, '#ff5c7a', [5, 4], 'PAPER LIQ ' + pxAxis(p.bust), '#1d0509');
        if (p.tp) line(p.tp, '#f5c542', [5, 4], 'PAPER TP 2× ' + pxAxis(p.tp));
        if (p.autoTp) line(E.priceForNet(p.side, p.entry, p.size, p.collateral, p.autoTp / 100 * p.collateral, r), '#3ee6a0', [6, 3], 'TP auto +' + p.autoTp + ' %');
        if (p.autoSl) line(E.priceForNet(p.side, p.entry, p.size, p.collateral, -p.autoSl / 100 * p.collateral, r), '#ff9f43', [6, 3], 'SL auto −' + p.autoSl + ' %');
        line(E.bePrice(p.side, p.entry, r), 'rgba(245,200,76,.9)', [2, 3], 'BE neto ' + pxAxis(E.bePrice(p.side, p.entry, r)));
        line(p.entry, sideC, null, 'PAPER ' + (p.side === 'long' ? 'LONG' : 'SHORT') + ' ' + p.leverage + '×' + (e ? ' ' + usdS(e.show) : ''), p.side === 'long' ? '#07140e' : '#1d0509');
        const x = xOfT(p.openedAt), y = yOf(p.entry);
        if (inPlot(x, y)) tri(x, y, p.side === 'long', sideC);
      });

      // etiquetas sin solaparse, pegadas al eje de la web
      tags.sort((u, v) => u.y - v.y);
      for (let i = 1; i < tags.length; i++) if (tags[i].y - tags[i - 1].y < 17) tags[i].y = tags[i - 1].y + 17;
      ctx.font = '700 10.5px Inter, system-ui, sans-serif';
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      tags.forEach((t) => {
        const tw = ctx.measureText(t.text).width + 10;
        const x = right - tw - 2;
        ctx.save();
        ctx.globalAlpha = t.alpha;
        ctx.fillStyle = t.bg;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, t.y - 8, tw, 16, 4); else ctx.rect(x, t.y - 8, tw, 16);
        ctx.fill();
        ctx.fillStyle = t.fg;
        ctx.fillText(t.text, x + 5, t.y + 0.5);
        ctx.restore();
      });
    },

    // ------------------------------------------------------------------ tarjeta para compartir
    shareCard(id) {
      const h = Store.state.history.find((x) => x.id === id);
      if (!h) return;
      const W = 1200, H = 630;
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const c = cv.getContext('2d');
      const win = h.pnl >= 0, accent = win ? '#3ee6a0' : '#ff6b81';
      const g = c.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#070707'); g.addColorStop(0.6, '#0d0c0a'); g.addColorStop(1, win ? '#0c241c' : '#260d14');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.globalAlpha = 0.07; c.strokeStyle = '#ffffff';
      for (let x = 0; x < W; x += 40) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
      for (let y = 0; y < H; y += 40) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      c.globalAlpha = 1;
      const F = (w, s) => w + ' ' + s + 'px Inter, system-ui, sans-serif';
      // marca: moneda dorada + Paper Gold Circle
      const cg = c.createRadialGradient(80, 72, 2, 84, 80, 22);
      cg.addColorStop(0, '#ffe9a6'); cg.addColorStop(0.5, '#f5c542'); cg.addColorStop(1, '#b8860b');
      c.fillStyle = cg; c.beginPath(); c.arc(84, 80, 20, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#0a0a0a'; c.lineWidth = 3; c.beginPath(); c.arc(84, 80, 8, 0, Math.PI * 2); c.stroke();
      c.textBaseline = 'middle';
      c.fillStyle = '#f5f5f4'; c.font = F(800, 28); c.fillText('Paper', 118, 81);
      let bx = 118 + c.measureText('Paper ').width;
      c.fillStyle = '#f5c542'; c.fillText('Gold', bx, 81); bx += c.measureText('Gold ').width;
      c.fillStyle = '#f5f5f4'; c.fillText('Circle', bx, 81); bx += c.measureText('Circle').width + 16;
      c.fillStyle = 'rgba(245,197,66,.14)'; if (c.roundRect) { c.beginPath(); c.roundRect(bx, 64, 86, 32, 8); c.fill(); } else c.fillRect(bx, 64, 86, 32);
      c.fillStyle = '#f5c542'; c.font = F(800, 18); c.fillText('1000x', bx + 16, 81);
      c.fillStyle = '#9b9a97'; c.font = F(600, 22); c.textAlign = 'right'; c.fillText(new Date(h.closedAt).toLocaleString('es-ES'), W - 64, 81);
      c.textAlign = 'left';
      c.fillStyle = '#f5f5f4'; c.font = F(800, 52); c.fillText(h.market, 64, 180);
      const mw = c.measureText(h.market).width;
      c.fillStyle = h.side === 'long' ? '#3ee6a0' : '#ff6b81'; c.font = F(800, 36);
      c.fillText(h.leverage + '× ' + (h.side === 'long' ? 'LONG' : 'SHORT'), 64 + mw + 24, 184);
      c.fillStyle = '#9b9a97'; c.font = F(600, 24); c.fillText(MODE_TAG[h.mode] + ' · ' + (Trader.REASONS[h.reason] || h.reason) + ' · mantenida ' + held(h.heldMs), 64, 238);
      c.fillStyle = accent; c.font = F(900, 150); c.fillText(pct(h.pnl / h.collateral * 100, 1), 58, 365);
      c.font = F(800, 46); c.fillText(usdS(h.pnl), 64, 462);
      c.fillStyle = '#9b9a97'; c.font = F(600, 26);
      c.fillText('Entrada ' + pxMark(h.entry) + '   →   Salida ' + pxMark(h.exit), 64, 528);
      c.fillText('Colateral ' + usd(h.collateral) + '  ·  Tamaño ' + compact(h.size), 64, 568);
      c.fillStyle = '#5e5d5a'; c.font = F(600, 18); c.textAlign = 'right';
      c.fillText('Simulación paper · sin dinero real · precios del oráculo de jup.ag', W - 64, H - 40);
      c.fillStyle = '#f5c542'; c.font = F(700, 20);
      c.fillText('by @daxter77x · discord.gg/xHgvUhZx2u', W - 64, 140);
      cv.toBlob(async (blob) => {
        if (!blob) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'paper-gold-circle-' + h.market + '-' + (win ? 'win' : 'loss') + '.png';
        this.sh.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 3000);
        let copied = false;
        try { if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); copied = true; } } catch (e) { /* */ }
        this.toast('win', '🖼 Tarjeta lista', copied ? 'Descargada y copiada al portapapeles' : 'Descargada');
      }, 'image/png');
    },

    // ------------------------------------------------------------------ modales
    modal(html) {
      this.$.modalHost.innerHTML = '<div class="modal-bg"><div class="modal">' + html + '</div></div>';
      const bgEl = this.$.modalHost.firstChild;
      bgEl.addEventListener('click', (e) => { if (e.target === bgEl) this.closeModal(); });
      ['keydown', 'keyup', 'keypress'].forEach((ev) => bgEl.addEventListener(ev, (e) => e.stopPropagation()));
      return bgEl.firstChild;
    },
    closeModal() { this.$.modalHost.innerHTML = ''; },

    confirm(title, text, okText, onOk) {
      const m = this.modal('<h2>' + esc(title) + '</h2><p>' + text + '</p><div class="actions"><button class="btn" data-act="modalClose">Cancelar</button><button class="btn solid" data-ok>' + esc(okText) + '</button></div>');
      m.querySelector('[data-ok]').addEventListener('click', () => { this.closeModal(); onOk(); });
    },

    confirmCloseAll(fromKey) {
      const n = Store.state.positions.filter((p) => Trader.canClose(p).ok).length;
      if (!n) { this.toast('warn', 'Nada que cerrar', 'Aún en tiempo mínimo o sin cierre manual.'); return; }
      if (!Store.state.settings.confirmCloseAll || fromKey) { Trader.closeAll(); return; }
      this.confirm('Cerrar todas', 'Se cerrarán ' + n + ' posición(es) Clásico a precio de mercado.', 'Cerrar todas', () => Trader.closeAll());
    },

    confirmReset() {
      this.confirm('Reiniciar cuenta paper', 'Se guarda un resumen en «Sesiones anteriores» y se borran las posiciones y el historial. El saldo vuelve a ' + usd(Store.state.account.initialBalance) + '.', 'Reiniciar', async () => {
        await Store.reset(Store.state.account.initialBalance);
        this.toast('', 'Cuenta reiniciada', 'Saldo: ' + usd(Store.state.account.initialBalance));
      });
    },

    openSettings() {
      const s = Store.state.settings, a = Store.state.account;
      const tg = (key, label, sub) => '<div class="field"><label>' + label + (sub ? '<small>' + sub + '</small>' : '') + '</label><button class="toggle ' + (s[key] !== false ? 'on' : '') + '" data-t="' + key + '"></button></div>';
      const nf = (key, label, sub, val, step) => '<div class="field"><label>' + label + (sub ? '<small>' + sub + '</small>' : '') + '</label><input type="number" min="0" step="' + (step || 1) + '" data-f="' + key + '" value="' + val + '"></div>';
      const qs = (s.quickSizes || [5, 10, 25, 50, 100]).map((v, i) => '<input type="number" min="1" step="1" data-q="' + i + '" value="' + v + '">').join('');
      const m = this.modal(`
        <h2>Ajustes <button class="ib" data-act="modalClose">${IC.x}</button></h2>
        <div class="mgroup">Panel</div>
        <div class="field"><label>Tamaño del panel<small>También puedes arrastrar la esquina inferior derecha</small></label><div class="seg sm scl">${[0.8, 0.9, 1, 1.1].map((v) => '<button data-act="scale" data-scale="' + v + '" class="' + (this.zoom() === v ? 'on' : '') + '">' + Math.round(v * 100) + '%</button>').join('')}</div></div>
        <div class="field"><label>Restablecer panel<small>Vuelve al tamaño, escala y posición de inicio</small></label><button class="btn" data-act="resetPanel">Restablecer</button></div>
        <div class="mgroup">Cuenta</div>
        ${nf('initial', 'Saldo inicial (JupUSD)', 'Cambiarlo reinicia la cuenta', a.initialBalance)}
        ${nf('goal', 'Objetivo diario ($)', '0 = sin objetivo', s.dailyGoal || 0)}
        ${nf('lossLimit', 'Límite de pérdida diaria ($)', 'Al llegar, no deja abrir más hasta mañana · 0 = sin límite', s.dailyLossLimit || 0)}
        <div class="mgroup">Operativa</div>
        ${nf('minHold', 'Tiempo mínimo para cerrar (s)', 'Cooldown entre compra y venta · la web real usa 15 s', s.minHoldSecs)}
        ${nf('latency', 'Latencia de ejecución (ms)', 'La orden se llena al precio del oráculo tras este tiempo · 0 = instantáneo', s.latencyMs, 50)}
        <div class="field"><label>Botones rápidos de colateral ($)<small>Teclas 1 a 5</small></label><div class="qs">${qs}</div></div>
        ${tg('hotkeys', 'Atajos de teclado', 'L/S abrir · X cerrar · F girar · R repetir · 1-5 tamaño · +/− apalancamiento · M panel · D lápiz · P H T Z A K Q E V herramientas')}
        ${tg('followPage', 'Seguir el mercado y el modo de la web')}
        ${tg('confirmCloseAll', 'Confirmar «Cerrar todas»')}
        <div class="mgroup">Gráfico</div>
        ${tg('drawTools', 'Lápiz y herramientas de dibujo', 'Botón ✎ arriba del panel: barra estilo TradingView sobre el gráfico de Jupiter')}
        ${tg('chartLines', 'Líneas de posiciones, órdenes y alertas')}
        ${tg('tradeMarkers', 'Marcar operaciones pasadas', 'Entradas ▲▼ y salidas ● con su PnL')}
        <div class="mgroup">Avisos e interfaz</div>
        ${tg('notify', 'Notificaciones de escritorio', 'Si estás en otra pestaña')}
        ${tg('badge', 'PnL abierto en el icono de la extensión')}
        ${tg('showPill', 'Barra de PnL al minimizar')}
        ${tg('sounds', 'Sonidos')}
        ${tg('autoOpen', 'Abrir el panel al entrar en jup.ag/1000x')}
        <div class="actions"><button class="btn" data-act="exportJson">Exportar copia</button><button class="btn" data-act="importJson">Restaurar copia</button><button class="btn red" data-act="reset">Reiniciar</button><button class="btn solid" data-save>Guardar</button></div>
        <div class="credit"><span>${BRAND} · simulador paper de 1000x · v5 · creado por <a href="https://x.com/daxter77x" target="_blank" rel="noopener noreferrer">@daxter77x</a></span><span class="dot2">·</span><a href="${DISCORD}" target="_blank" rel="noopener noreferrer">Discord</a></div>`);
      const vals = {};
      m.querySelectorAll('[data-t]').forEach((b) => { vals[b.dataset.t] = b.classList.contains('on'); b.addEventListener('click', () => { vals[b.dataset.t] = !vals[b.dataset.t]; b.classList.toggle('on', vals[b.dataset.t]); }); });
      m.querySelector('[data-save]').addEventListener('click', async () => {
        const v = (f) => Number(m.querySelector('[data-f="' + f + '"]').value);
        const initial = Math.max(5, v('initial') || 1000);
        const quick = [...m.querySelectorAll('[data-q]')].map((x) => Math.max(1, Math.round(Number(x.value) || 0)));
        await Store.mutate((st) => {
          st.settings.minHoldSecs = Math.max(0, Math.min(120, v('minHold') || 0));
          st.settings.latencyMs = Math.max(0, Math.min(5000, v('latency') || 0));
          st.settings.dailyGoal = Math.max(0, v('goal') || 0);
          st.settings.dailyLossLimit = Math.max(0, v('lossLimit') || 0);
          st.settings.quickSizes = quick;
          Object.assign(st.settings, vals);
        });
        this.closeModal();
        if (vals.drawTools === false) this.Draw.setTool('cursor');
        if (initial !== a.initialBalance) {
          this.confirm('Cambiar saldo inicial', 'Para empezar con ' + usd(initial) + ' se reinicia la cuenta (se guarda un resumen en Sesiones anteriores).', 'Reiniciar con ' + usd(initial), async () => {
            await Store.reset(initial);
            this.toast('', 'Cuenta reiniciada', 'Saldo: ' + usd(initial));
          });
          return;
        }
        this._lastUrl = null; this.syncFromPage();
        this.updateBadge();
        this.renderAll();
        this.toast('win', 'Ajustes guardados', '');
      });
    },

    openRules() {
      const r = Trader.rules(), s = Store.state.settings;
      const be = (E.beMove(r) * 100).toFixed(3).replace('.', ',');
      this.modal(`
        <h2>Cómo se simula <button class="ib" data-act="modalClose">✕</button></h2>
        <p>Mismos precios que la web (oráculo Pyth Pro, cada 200 ms) y la configuración de comisiones que publica Jupiter. Solo el saldo es ficticio.</p>
        <h4>Cómo se calcula el % (igual que la web)</h4>
        <ul><li><b>PnL est.</b> (lo grande): como en jup.ag. Ganando = beneficio ajustado − comisión por ganancia. Perdiendo = tamaño × movimiento. No incluye la comisión de cierre. % = PnL ÷ colateral.</li>
        <li>El beneficio no es lineal: si el precio se mueve m a favor, d = m − 0,002 % y el beneficio es 0,9 × tamaño × d² ÷ (d + 0,0273 %), menos un ${r.winFeePpm / 1e4}–5 %. Por eso un +0,11 % a 500× da +33 % y no +55 %.</li>
        <li><b>Neto al cerrar</b>: lo que cobras de verdad. Resta además la comisión de cierre del ${(r.closeFeePpm / 1e4).toString().replace('.', ',')} % del tamaño (a 1000× es el 10 % del colateral). Necesitas un <b>+${be} %</b> a favor para que el neto sea 0 (línea BE).</li>
        <li>Comprobado contra el ranking en vivo de jup.ag y contra cierres reales de su historial público (coinciden al céntimo).</li>
        <li>«Bruto» = tamaño × movimiento, sin curva ni comisiones (lo que esperarías con apalancamiento normal).</li></ul>
        <h4>Liquidación</h4>
        <ul><li>Precio de quiebre a 1/apalancamiento − 0,01 %: 0,09 % en contra a 1000×, 0,19 % a 500×. Si lo toca, pierdes todo el colateral.</li></ul>
        <h4>Tiempos y modos</h4>
        <ul><li>Clásico: cerrar a partir de ${s.minHoldSecs} s (la web real: ${r.realMinHoldSecs} s). Cierre automático a las 24 h o al llegar a 10× el colateral.</li>
        <li>Doble o nada: TP que devuelve 2× el colateral, solo desde los 21 s; LIQ a $0; sin cierre manual.</li>
        <li>Blitz: cierra a mercado al acabar el temporizador; se puede liquidar antes.</li>
        <li>Las órdenes se llenan al precio del oráculo ~${s.latencyMs} ms después de pulsar.</li></ul>
        <h4>Ayudas que no existen en la web real</h4>
        <ul><li>TP / SL automáticos por % del colateral, girar posición en un clic, alertas de precio, objetivo y límite de pérdida diaria. Úsalas para entrenar disciplina; en real tendrás que hacerlo a mano.</li></ul>
        <h4>No se simula</h4>
        <ul><li>La cola de pagos de la Casa (en paper siempre se cobra), el swap a JupUSD y las tarifas de Solana.</li></ul>
        <div class="credit"><span>${BRAND} · creado por <a href="https://x.com/daxter77x" target="_blank" rel="noopener noreferrer">@daxter77x</a> · extensión no oficial, sin relación con Jupiter</span><span class="dot2">·</span><a href="${DISCORD}" target="_blank" rel="noopener noreferrer">Discord</a></div>`);
    },

    exportCsv() {
      const rows = [['cierre', 'apertura', 'mercado', 'lado', 'modo', 'apalancamiento', 'colateral', 'tamano', 'entrada', 'salida', 'quiebre', 'tp', 'mantenida_s', 'resultado', 'beneficio_ajustado', 'comision_ganancia', 'comision_cierre', 'pnl', 'devuelto', 'etiquetas', 'nota']];
      const q = (v) => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
      Store.state.history.forEach((h) => rows.push([
        new Date(h.closedAt).toISOString(), new Date(h.openedAt).toISOString(), h.market, h.side, h.mode, h.leverage, h.collateral, h.size,
        h.entry, h.exit, h.bust, h.tp == null ? '' : h.tp, (h.heldMs / 1000).toFixed(1), Trader.REASONS[h.reason] || h.reason, h.adjusted, h.winFee, h.closeFee, h.pnl, h.returned,
        (h.tags || []).join('|'), h.note || ''
      ].map(q)));
      this.download(rows.map((r) => r.join(',')).join('\n'), 'paper-1000x-historial.csv', 'text/csv');
    },

    exportJson() {
      const st = Store.state;
      const data = { app: 'paper-1000x', version: 3, exportedAt: new Date().toISOString(), account: st.account, positions: st.positions, history: st.history, alerts: st.alerts, sessions: st.sessions, settings: st.settings, seq: st.seq };
      this.download(JSON.stringify(data, null, 1), 'paper-1000x-copia-' + new Date().toISOString().slice(0, 10) + '.json', 'application/json');
      this.toast('', 'Copia descargada', 'Guárdala para restaurarla cuando quieras.');
    },

    importFile() {
      const f = this.$.file.files && this.$.file.files[0];
      if (!f) return;
      f.text().then((txt) => {
        let obj;
        try { obj = JSON.parse(txt); } catch (e) { this.toast('warn', 'No se pudo restaurar', 'El archivo no es un JSON válido'); return; }
        this.confirm('Restaurar copia', 'Se sustituyen tu saldo, posiciones e historial actuales por los de la copia (' + ((obj.history || []).length) + ' operaciones).', 'Restaurar', () => {
          Store.importState(obj).then(() => this.toast('win', 'Copia restaurada', '')).catch((e) => this.toast('warn', 'No se pudo restaurar', e.message));
        });
      });
    },

    download(text, name, type) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type }));
      a.download = name;
      this.sh.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
  };

  root.PaperUI = UI;
})(globalThis);
