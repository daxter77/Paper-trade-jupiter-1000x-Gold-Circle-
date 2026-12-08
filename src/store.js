/*
 * Paper 1000x — estado persistente (chrome.storage.local)
 */
(function (root) {
  'use strict';

  const KEY = 'paper1000x_state_v1';
  const LEADER_KEY = 'paper1000x_leader';
  const TICK_KEY = 'paper1000x_lasttick';
  const TAB_ID = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const HISTORY_CAP = 5000;

  const hasChrome = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;
  const mem = {};
  const storage = {
    get: (k) => hasChrome
      ? new Promise((res) => chrome.storage.local.get(k, (o) => res(o ? o[k] : undefined)))
      : Promise.resolve(mem[k]),
    set: (k, v) => hasChrome
      ? new Promise((res) => chrome.storage.local.set({ [k]: v }, () => res()))
      : Promise.resolve(void (mem[k] = v))
  };

  function defaults() {
    return {
      v: 5,
      rev: 0,
      writer: '',
      account: { initialBalance: 1000, balance: 1000, createdAt: Date.now(), resets: 0 },
      positions: [],
      pending: [],
      history: [],
      alerts: [],
      sessions: [],
      limits: [],
      drawings: {},
      seq: 0,
      lastTickTs: 0,
      settings: {
        minHoldSecs: 2,          // pedido: 2 s entre compra y venta (la web real usa 15 s)
        latencyMs: 400,          // retardo de ejecución simulado (la orden se llena al precio del oráculo tras este tiempo)
        sounds: true,
        autoOpen: true,          // abrir el panel al entrar en /1000x
        confirmCloseAll: true,
        chartLines: true,        // líneas paper sobre el gráfico real
        followPage: true,        // el panel sigue el mercado y modo de la web
        showPill: true,          // barra de PnL al minimizar
        hotkeys: true,           // atajos de teclado
        notify: true,            // notificaciones de escritorio si la pestaña no está visible
        badge: true,             // PnL abierto en el icono de la extensión
        tradeMarkers: true,      // entradas y salidas pasadas en el gráfico
        dailyGoal: 0,            // objetivo diario en $ (0 = sin objetivo)
        dailyLossLimit: 0,       // bloquea nuevas operaciones al perder esto en el día (0 = sin límite)
        quickSizes: [5, 10, 25, 50, 100],
        drawTools: true          // barra de dibujo sobre el gráfico
      },
      ui: {
        open: true,
        mode: 'classic',
        market: 'SOL',
        selected: ['SOL'],
        leverage: 1000,
        collateral: 10,
        blitzSecs: 30,
        timeframe: 'live',
        bottomTab: 'positions',
        pnlRange: 'all',
        lbSort: 'upnl',
        pnlView: 'jup',
        panelX: null,
        panelY: null,
        compact: false,
        autoTp: '',
        autoSl: '',
        openTrade: null,
        orderType: 'market',
        limitPx: '',
        advOpen: false,
        drawTool: 'cursor',
        drawColor: '#f5c542',
        drawHidden: false,
        drawBarOpen: false,      // la barra de dibujo solo aparece al pulsar el lápiz
        drawBarPos: null,
        panelW: 352,
        panelH: null,
        scale: 1
      }
    };
  }

  function merge(base, saved) {
    if (!saved || typeof saved !== 'object') return base;
    const out = Object.assign({}, base, saved);
    out.account = Object.assign({}, base.account, saved.account || {});
    out.settings = Object.assign({}, base.settings, saved.settings || {});
    out.ui = Object.assign({}, base.ui, saved.ui || {});
    out.positions = Array.isArray(saved.positions) ? saved.positions : [];
    out.pending = Array.isArray(saved.pending) ? saved.pending : [];
    out.history = Array.isArray(saved.history) ? saved.history : [];
    out.alerts = Array.isArray(saved.alerts) ? saved.alerts : [];
    out.sessions = Array.isArray(saved.sessions) ? saved.sessions : [];
    out.limits = Array.isArray(saved.limits) ? saved.limits : [];
    out.drawings = saved.drawings && typeof saved.drawings === 'object' && !Array.isArray(saved.drawings) ? saved.drawings : {};
    if (!Array.isArray(out.settings.quickSizes) || out.settings.quickSizes.length !== 5) out.settings.quickSizes = base.settings.quickSizes.slice();
    return out;
  }

  const Store = {
    TAB_ID,
    state: defaults(),
    isLeader: false,
    _queue: Promise.resolve(),
    _listeners: new Set(),
    _uiSaveTimer: null,

    onChange(fn) { this._listeners.add(fn); return () => this._listeners.delete(fn); },
    _emit(src) { this._listeners.forEach((fn) => { try { fn(this.state, src); } catch (e) { console.error(e); } }); },

    async load() {
      const saved = await storage.get(KEY);
      this.state = merge(defaults(), saved);
      // migración desde la v1 (pantalla completa) al panel flotante
      if ((this.state.v || 1) < 2) {
        if (this.state.settings.latencyMs === 600) this.state.settings.latencyMs = 400;
        this.state.v = 2;
      }
      // v5: tema oro, el calendario vive dentro de PnL y el lápiz abre la barra de dibujo
      if ((this.state.v || 1) < 5) {
        const u = this.state.ui;
        if (u.drawColor === '#c7f284') u.drawColor = '#f5c542';
        u.drawBarOpen = false; u.drawTool = 'cursor';
        if (u.bottomTab === 'cal') u.bottomTab = 'stats';
        this.state.v = 5;
      }
      if (['positions', 'history', 'stats'].indexOf(this.state.ui.bottomTab) < 0) this.state.ui.bottomTab = 'positions';
      const sc = Number(this.state.ui.scale);
      if (!(sc >= 0.75 && sc <= 1.25)) this.state.ui.scale = 1;
      if (hasChrome && chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener((changes, area) => {
          if (area !== 'local' || !changes[KEY]) return;
          const nv = changes[KEY].newValue;
          if (!nv || nv.writer === TAB_ID) return;
          if ((nv.rev || 0) < (this.state.rev || 0)) return;
          const keepUi = this.state.ui;
          this.state = merge(defaults(), nv);
          this.state.ui = keepUi; // la UI es local a cada pestaña
          this._emit('remote');
        });
      }
      this._startLeader();
      return this.state;
    },

    /** Cambios atómicos: relee el estado guardado, aplica y guarda */
    mutate(fn) {
      const run = async () => {
        const saved = await storage.get(KEY);
        const ui = this.state.ui;
        const fresh = merge(defaults(), saved || this.state);
        if ((fresh.rev || 0) < (this.state.rev || 0)) Object.assign(fresh, this.state);
        fresh.ui = ui;
        const result = fn(fresh);
        fresh.rev = (fresh.rev || 0) + 1;
        fresh.writer = TAB_ID;
        if (fresh.history.length > HISTORY_CAP) fresh.history.length = HISTORY_CAP;
        this.state = fresh;
        await storage.set(KEY, fresh);
        this._emit('local');
        return result;
      };
      const p = this._queue.then(run, run);
      this._queue = p.catch(() => {});
      return p;
    },

    /** Preferencias de interfaz (sin bloquear, guardado diferido) */
    setUi(patch, immediate) {
      Object.assign(this.state.ui, patch);
      clearTimeout(this._uiSaveTimer);
      this._uiDirty = true;
      const save = () => { if (!this._uiDirty) return; this._uiDirty = false; this.mutate(() => {}); };
      if (immediate) save();
      else this._uiSaveTimer = setTimeout(save, 300);
      if (!this._flushHooked) {
        this._flushHooked = true;
        window.addEventListener('pagehide', save);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
      }
      this._emit('ui');
    },

    /** Último instante vigilado (clave aparte): sirve para reconciliar huecos al volver */
    touchTick(ts) {
      if (ts - (this._lastTouch || 0) < 1000) return;
      this._lastTouch = ts;
      if (this.isLeader) storage.set(TICK_KEY, ts);
    },

    getLastTick() { return storage.get(TICK_KEY); },
    setLastTick(ts) { this._lastTouch = ts; return storage.set(TICK_KEY, ts); },

    async reset(initialBalance) {
      return this.mutate((s) => {
        const d = defaults();
        // archiva la sesión que se cierra
        if (s.history.length) {
          const w = s.history.filter((h) => h.pnl > 0).length;
          s.sessions = [{
            startedAt: s.account.createdAt, endedAt: Date.now(), initial: s.account.initialBalance,
            final: s.account.balance, pnl: s.history.reduce((a, h) => a + h.pnl, 0), trades: s.history.length,
            winRate: w / s.history.length, liqs: s.history.filter((h) => h.reason === 'liquidated').length
          }].concat(s.sessions || []).slice(0, 50);
        }
        s.account = { initialBalance, balance: initialBalance, createdAt: Date.now(), resets: (s.account.resets || 0) + 1 };
        s.positions = [];
        s.pending = [];
        s.history = [];
        s.limits = [];
        s.seq = 0;
        s.lastTickTs = 0;
        s.settings = Object.assign({}, d.settings, s.settings);
      });
    },

    /** Restaurar una copia de seguridad exportada */
    async importState(obj) {
      if (!obj || typeof obj !== 'object' || !obj.account || !Array.isArray(obj.history)) throw new Error('Archivo no válido');
      return this.mutate((s) => {
        s.account = Object.assign({}, s.account, obj.account);
        s.positions = Array.isArray(obj.positions) ? obj.positions : [];
        s.history = obj.history;
        s.alerts = Array.isArray(obj.alerts) ? obj.alerts : [];
        s.limits = Array.isArray(obj.limits) ? obj.limits : [];
        if (obj.drawings && typeof obj.drawings === 'object') s.drawings = obj.drawings;
        const seen = new Set();
        s.sessions = (Array.isArray(obj.sessions) ? obj.sessions : []).concat(s.sessions || [])
          .filter((x) => { const k = x.startedAt + ':' + x.endedAt; if (seen.has(k)) return false; seen.add(k); return true; })
          .sort((a, b) => b.endedAt - a.endedAt).slice(0, 50);
        s.settings = Object.assign({}, s.settings, obj.settings || {});
        s.seq = Math.max(s.seq || 0, obj.seq || 0);
      });
    },

    _startLeader() {
      const beat = async () => {
        const now = Date.now();
        const cur = await storage.get(LEADER_KEY);
        if (!cur || cur.id === TAB_ID || now - cur.ts > 4500) {
          await storage.set(LEADER_KEY, { id: TAB_ID, ts: now });
          const wasLeader = this.isLeader;
          this.isLeader = true;
          if (!wasLeader) this._emit('leader');
        } else {
          this.isLeader = false;
        }
      };
      beat();
      this._leaderTimer = setInterval(beat, 1500);
      window.addEventListener('pagehide', () => {
        if (this.isLeader) storage.set(LEADER_KEY, { id: '', ts: 0 });
      });
    }
  };

  root.PaperStore = Store;
})(globalThis);
