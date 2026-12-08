/*
 * Paper 1000x — datos de mercado
 * Usa exactamente las mismas fuentes que la página real de 1000x:
 *  · wss://yolo-api.jup.ag/pyth/stream  (oráculo Pyth Pro, canal fixed_rate@200ms)
 *  · https://yolo-api.jup.ag/markets     (mercados, límites y comisiones)
 *  · /1000x/api/market-stats/{SYM}       (cambio, máximo y mínimo 24 h)
 *  · yolo-api …/history y …/prices       (velas e histórico de ticks)
 */
(function (root) {
  'use strict';

  const YOLO = 'https://yolo-api.jup.ag';
  const CHANNEL = 'fixed_rate@200ms';
  const CH = encodeURIComponent(CHANNEL);

  // Orden y nombres tal y como salen en la web. api = símbolo interno de Jupiter.
  const MARKETS = [
    { sym: 'SOL', api: 'SOL', feedId: 6, name: 'Solana', color: '#9b6dff', color2: '#19e6a4', maxSize: 1e6 },
    { sym: 'BTC', api: 'BTC', feedId: 1, name: 'Bitcoin', color: '#f7931a', maxSize: 1e6 },
    { sym: 'ETH', api: 'ETH', feedId: 2, name: 'Ethereum', color: '#7d8ff5', maxSize: 1e6 },
    { sym: 'ZEC', api: 'ZEC', feedId: 66, name: 'Zcash', color: '#f4b728', maxSize: 2.5e5 },
    { sym: 'HYPE', api: 'HYPE', feedId: 110, name: 'Hyperliquid', color: '#5fe1c8', maxSize: 2.5e5 },
    { sym: 'NVDA', api: 'NVDA', feedId: 1314, name: 'NVIDIA', color: '#76b900', maxSize: 2.5e5 },
    { sym: 'GOLD', api: 'XAU', feedId: 346, name: 'Oro', color: '#e8c25a', maxSize: 2.5e5 },
    { sym: 'OIL', api: 'WTI', feedId: 3707, name: 'Petróleo WTI', color: '#9aa4b2', maxSize: 2.5e5 }
  ];
  const BY_SYM = {}; const BY_API = {}; const BY_FEED = {};
  MARKETS.forEach((m) => { BY_SYM[m.sym] = m; BY_API[m.api] = m; BY_FEED[m.feedId] = m; });

  const MAX_TICKS = 7000; // ~23 min a 200 ms

  const Feed = {
    MARKETS, BY_SYM, BY_API, BY_FEED,
    last: {},            // sym -> { p, t }
    ticks: {},           // sym -> [{t,p}]
    stats: {},           // sym -> { chg, hi, lo, open24 }
    info: {},            // sym -> estado de mercado (closed, closeOnly, opensAtMs, closesAtMs, vol24, maxSize, longOi, shortOi)
    rules: null,         // comisiones reales servidas por la API
    house: null,
    status: 'connecting',
    lastMsgAt: 0,
    _ws: null,
    _listeners: new Set(),
    _statusListeners: new Set(),
    _backoff: 0,
    _gapListeners: new Set(),

    onTick(fn) { this._listeners.add(fn); return () => this._listeners.delete(fn); },
    onStatus(fn) { this._statusListeners.add(fn); return () => this._statusListeners.delete(fn); },
    onGap(fn) { this._gapListeners.add(fn); return () => this._gapListeners.delete(fn); },
    price(sym) { const l = this.last[sym]; return l ? l.p : null; },
    clockOffset: 0,
    /** Hora del oráculo (ms) */
    now() { return Date.now() + (this.clockOffset || 0); },

    _setStatus(s) {
      if (this.status === s) return;
      this.status = s;
      this._statusListeners.forEach((fn) => { try { fn(s); } catch (e) { console.error(e); } });
    },

    start() {
      if (this._started) return;
      this._started = true;
      MARKETS.forEach((m) => { this.ticks[m.sym] = []; });
      this._connect();
      this.refreshMarkets();
      this._mkTimer = setInterval(() => this.refreshMarkets(), 15000);
      this._watchdog = setInterval(() => {
        if (this.status === 'live' && Date.now() - this.lastMsgAt > 8000) this._reconnect('sin datos');
      }, 2000);
    },

    _connect() {
      let ws;
      this._setStatus(this._everLive ? 'reconnecting' : 'connecting');
      let url = YOLO.replace(/^http/, 'ws') + '/pyth/stream';
      try { const o = localStorage.getItem('paper1000x_ws'); if (o && /^ws:\/\/(localhost|127\.0\.0\.1)[:/]/.test(o)) url = o; } catch (e) { /* solo pruebas locales */ }
      try { ws = new WebSocket(url); }
      catch (e) { this._reconnect('error'); return; }
      this._ws = ws;
      const openTimer = setTimeout(() => { if (ws.readyState !== 1) this._reconnect('timeout'); }, 10000);
      ws.onopen = () => {
        clearTimeout(openTimer);
        this._backoff = 0;
        ws.send(JSON.stringify({
          type: 'subscribe', subscriptionId: 1, channel: CHANNEL,
          priceFeedIds: MARKETS.map((m) => m.feedId),
          properties: ['price', 'exponent', 'feedUpdateTimestamp'], formats: [], ignoreInvalidFeeds: true
        }));
      };
      ws.onmessage = (ev) => this._onMessage(ev.data);
      ws.onclose = () => { if (this._ws === ws) this._reconnect('cerrado'); };
      ws.onerror = () => { if (this._ws === ws) this._reconnect('error'); };
    },

    _reconnect() {
      this._fails = (this._fails || 0) + 1;
      if (this._fails >= 3) this._startPoll();
      const ws = this._ws; this._ws = null;
      if (ws) { ws.onopen = ws.onclose = ws.onerror = ws.onmessage = null; try { ws.close(); } catch (e) { /* */ } }
      if (!this.pollMode) this._setStatus('reconnecting');
      clearTimeout(this._rcTimer);
      const delay = Math.min(10000, 250 * Math.pow(2, Math.min(this._backoff++, 6)));
      this._rcTimer = setTimeout(() => this._connect(), delay);
    },

    _onMessage(data) {
      let msg;
      try { msg = JSON.parse(String(data)); } catch (e) { return; }
      if (!msg || msg.type !== 'streamUpdated' || !msg.parsed) return;
      this._fails = 0;
      if (this._poll) this._stopPoll();
      const now = Date.now();
      const prevMsg = this.lastMsgAt;
      this.lastMsgAt = now;
      const ts0 = msg.parsed.timestampUs ? Number(msg.parsed.timestampUs) / 1000 : now;
      // reloj sincronizado con el oráculo (por si el reloj del PC va adelantado o atrasado)
      const off = ts0 - now;
      if (isFinite(off)) {
        if (!this._offInit || Math.abs(off - this.clockOffset) > 5000) { this.clockOffset = off; this._offInit = true; }
        else this.clockOffset = this.clockOffset * 0.9 + off * 0.1;
      }
      const updates = [];
      for (const f of msg.parsed.priceFeeds || []) {
        const m = BY_FEED[f.priceFeedId];
        if (!m || f.price == null || f.exponent == null) continue;
        const p = Number(f.price) * Math.pow(10, Number(f.exponent));
        if (!isFinite(p) || p <= 0) continue;
        const t = f.feedUpdateTimestamp ? Number(f.feedUpdateTimestamp) / 1000 : ts0;
        const arr = this.ticks[m.sym];
        if (arr.length && t <= arr[arr.length - 1].t) continue;
        arr.push({ t, p });
        if (arr.length > MAX_TICKS) arr.splice(0, arr.length - MAX_TICKS);
        this.last[m.sym] = { p, t };
        updates.push(m.sym);
      }
      if (this.status !== 'live') {
        const wasLive = this._everLive;
        this._everLive = true;
        this._setStatus('live');
        if (wasLive && prevMsg) this._gapListeners.forEach((fn) => { try { fn(prevMsg); } catch (e) { console.error(e); } });
      }
      if (updates.length) this._listeners.forEach((fn) => { try { fn(updates, ts0); } catch (e) { console.error(e); } });
    },

    /** Respaldo: si el WebSocket no conecta, se leen los ticks por REST cada 1,5 s */
    _startPoll() {
      if (this._poll) return;
      this._poll = setInterval(async () => {
        if (this._pollBusy) return;
        this._pollBusy = true;
        const now = Date.now();
        const updates = [];
        try {
          await Promise.all(MARKETS.map(async (m) => {
            try {
              const arr = this.ticks[m.sym];
              const from = arr.length ? arr[arr.length - 1].t + 1 : now - 5000;
              const got = await this.fetchTicks(m.sym, Math.max(from, now - 15000), now + 1000);
              let added = false;
              for (const t of got) { if (!arr.length || t.t > arr[arr.length - 1].t) { arr.push(t); added = true; } }
              if (arr.length > MAX_TICKS) arr.splice(0, arr.length - MAX_TICKS);
              if (added) { this.last[m.sym] = arr[arr.length - 1]; updates.push(m.sym); }
            } catch (e) { /* */ }
          }));
        } finally { this._pollBusy = false; }
        if (updates.length && this._poll) {
          this.lastMsgAt = Date.now();
          this.pollMode = true;
          this._everLive = true;
          this._setStatus('live');
          this._listeners.forEach((fn) => { try { fn(updates, Date.now()); } catch (e) { console.error(e); } });
        }
      }, 1500);
    },

    _stopPoll() {
      clearInterval(this._poll);
      this._poll = null;
      this.pollMode = false;
    },

    async _json(url, opts) {
      const r = await fetch(url, Object.assign({ cache: 'no-store' }, opts || {}));
      if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
      return r.json();
    },

    async refreshMarkets() {
      try {
        const j = await this._json(YOLO + '/markets');
        const tiers = Array.isArray(j.winFeeTiers) ? j.winFeeTiers.map((t) => ({ aboveBps: Number(t.aboveBps), ppm: Number(t.ppm) })) : null;
        this.rules = {
          closeFeePpm: j.fees ? Number(j.fees.closeFeePpm) : undefined,
          winFeePpm: j.fees ? Number(j.fees.winFeePpm) : undefined,
          winFeeTiers: tiers || undefined,
          maxWinMultiple: j.maxWinMultiple != null ? Number(j.maxWinMultiple) : undefined,
          maxHoldSecs: j.maxHoldSecs != null ? Number(j.maxHoldSecs) : undefined,
          minMargin: j.minMargin != null ? Number(j.minMargin) / 1e6 : undefined
        };
        this.house = { paused: !!j.paused, bankroll: Number(j.bankroll || 0) / 1e6, bankrollCash: Number(j.bankrollCash || 0) / 1e6 };
        for (const mk of j.markets || []) {
          const m = BY_API[mk.symbol];
          if (!m) continue;
          this.info[m.sym] = {
            closed: !!mk.closed,
            closeOnly: !!mk.closeOnly,
            opensAtMs: mk.opensAt ? Number(mk.opensAt) * 1000 : null,
            closesAtMs: mk.closesAt ? Number(mk.closesAt) * 1000 : null,
            tradingHours: Array.isArray(mk.tradingHours) ? mk.tradingHours.map((h) => ({ o: h.opensAt * 1000, c: h.closesAt * 1000 })) : null,
            vol24: Number(mk.volume24h || 0),
            maxSize: mk.maxPositionOi ? Number(mk.maxPositionOi) / 1e6 : m.maxSize,
            longOi: Number(mk.longOi || 0) / 1e6,
            shortOi: Number(mk.shortOi || 0) / 1e6,
            maxMarketOi: mk.maxMarketOi ? Number(mk.maxMarketOi) / 1e6 : null
          };
        }
      } catch (e) { /* se reintenta en el siguiente ciclo */ }
    },

    async refreshStats() {
      await Promise.all(MARKETS.map(async (m) => {
        try {
          const j = await this._json(location.origin + '/1000x/api/market-stats/' + m.api);
          const p = this.price(m.sym);
          const chg = Number(j.priceChange24H);
          this.stats[m.sym] = {
            chg, hi: Number(j.priceHigh24H), lo: Number(j.priceLow24H),
            open24: p && isFinite(chg) ? p / (1 + chg / 100) : null
          };
        } catch (e) { /* */ }
      }));
    },

    /** Cambio 24 h en directo, recalculado con el último precio */
    change24(sym) {
      const s = this.stats[sym]; const p = this.price(sym);
      if (!s) return null;
      if (!s.open24 && p && isFinite(s.chg)) s.open24 = p / (1 + s.chg / 100);
      if (s.open24 && p) return (p / s.open24 - 1) * 100;
      return s.chg;
    },

    /** Estado de apertura: { open, reason, opensInMs } */
    tradeable(sym, now) {
      const inf = this.info[sym];
      now = now || Date.now();
      if (this.house && this.house.paused) return { open: false, reason: 'Trading en pausa' };
      if (!inf) return { open: true };
      if (inf.closed) return { open: false, reason: 'Mercado cerrado', opensInMs: inf.opensAtMs ? inf.opensAtMs - now : null };
      if (inf.closeOnly) return { open: false, reason: 'Solo cierre', opensInMs: inf.opensAtMs ? inf.opensAtMs - now : null };
      if (inf.closesAtMs && inf.closesAtMs - now < 5 * 60000) return { open: false, reason: 'Cierra en menos de 5 min' };
      return { open: true };
    },

    /** Ticks de 200 ms de un periodo (para el gráfico en vivo y para reconciliar huecos) */
    async fetchTicks(sym, fromMs, toMs) {
      const m = BY_SYM[sym];
      // la API acepta ventanas de 2 min como máximo: se pide por tramos
      const CHUNK = 119000;
      const ranges = [];
      for (let a = Math.floor(fromMs); a < toMs; a += CHUNK) ranges.push([a, Math.min(Math.ceil(toMs), a + CHUNK)]);
      const out = [];
      for (let i = 0; i < ranges.length; i += 5) {
        const parts = await Promise.all(ranges.slice(i, i + 5).map(([a, b]) =>
          this._json(YOLO + '/pyth/' + CH + '/prices?feedId=' + m.feedId + '&fromMs=' + a + '&toMs=' + b)));
        for (const j of parts) {
          for (const r of j.data || []) {
            if (r.price == null || r.exponent == null) continue;
            const t = Number(r.feed_update_timestamp || r.publish_time) / 1000;
            out.push({ t, p: Number(r.price) * Math.pow(10, Number(r.exponent)) });
          }
        }
      }
      out.sort((a, b) => a.t - b.t);
      return out.filter((x, i) => i === 0 || x.t !== out[i - 1].t);
    },

    /** Mezcla ticks históricos en el buffer del mercado */
    async seedTicks(sym, minutes) {
      const now = Date.now();
      const arr = this.ticks[sym] || (this.ticks[sym] = []);
      const from = now - minutes * 60000;
      if (arr.length && arr[0].t <= from + 2000) return;
      const to = arr.length ? arr[0].t - 1 : now;
      try {
        const hist = await this.fetchTicks(sym, from, to);
        const merged = hist.filter((x) => !arr.length || x.t < arr[0].t).concat(arr);
        this.ticks[sym] = merged.length > MAX_TICKS ? merged.slice(merged.length - MAX_TICKS) : merged;
        if (!this.last[sym] && merged.length) this.last[sym] = merged[merged.length - 1];
      } catch (e) { /* */ }
    },

    /** Velas OHLC (resolución en minutos: 1, 15, 60) */
    async fetchCandles(sym, resMin, fromSec, toSec) {
      const m = BY_SYM[sym];
      const q = 'symbol=' + m.api + 'USD&resolution=' + resMin + '&from=' + Math.floor(fromSec) + '&to=' + Math.ceil(toSec);
      const j = await this._json(YOLO + '/pyth/' + CH + '/history?' + q);
      const out = [];
      if (j && j.s === 'ok' && Array.isArray(j.t)) {
        for (let i = 0; i < j.t.length; i++) out.push({ t: j.t[i] * 1000, o: +j.o[i], h: +j.h[i], l: +j.l[i], c: +j.c[i] });
      }
      return out;
    },

    async fetchTrades() {
      const j = await this._json(YOLO + '/trades');
      return Array.isArray(j.trades) ? j.trades : [];
    },

    async fetchWatchPositions() {
      const j = await this._json(location.origin + '/1000x/api/watch/positions');
      return Array.isArray(j.positions) ? j.positions : [];
    }
  };

  root.PaperFeed = Feed;
})(globalThis);
