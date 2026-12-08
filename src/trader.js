/*
 * Paper 1000x — ejecución de órdenes, cierres automáticos y reconciliación
 */
(function (root) {
  'use strict';
  const E = root.PaperEngine, Feed = root.PaperFeed, Store = root.PaperStore;

  const REASONS = {
    manual: 'Cerrada',
    liquidated: 'Liquidada',
    tp: 'TP 2×',
    cap: 'Tope 10×',
    timer: 'Temporizador',
    expired: 'Límite 24 h',
    market_close: 'Cierre de mercado',
    auto_tp: 'TP auto (paper)',
    auto_sl: 'SL auto (paper)'
  };

  const dayKey = (t) => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };

  const Trader = {
    REASONS,
    pending: [],            // órdenes en vuelo (en memoria)
    closing: new Set(),     // ids con un cierre manual en vuelo
    autoClosing: new Set(), // ids con un cierre automático en curso
    _listeners: new Set(),
    _orderSeq: 0,

    on(fn) { this._listeners.add(fn); return () => this._listeners.delete(fn); },
    emit(ev) { this._listeners.forEach((fn) => { try { fn(ev); } catch (e) { console.error(e); } }); },

    rules() {
      const r = Object.assign({}, E.DEFAULT_RULES);
      const live = Feed.rules || {};
      Object.keys(live).forEach((k) => { if (live[k] !== undefined && live[k] !== null && !Number.isNaN(live[k])) r[k] = live[k]; });
      return r;
    },

    todayPnl() {
      const k = dayKey(Date.now());
      return Store.state.history.reduce((a, h) => a + (dayKey(h.closedAt) === k ? h.pnl : 0), 0);
    },

    reservedCollateral() {
      return this.pending.filter((o) => o.kind === 'open').reduce((a, o) => a + o.collateral, 0) +
        (Store.state.limits || []).reduce((a, l) => a + l.collateral, 0);
    },

    // ---------------------------------------------------------------- órdenes límite (ayuda paper)
    placeLimit(o) {
      const price = Number(o.price);
      if (!(price > 0)) { this.emit({ type: 'error', text: 'Pon un precio límite' }); return false; }
      const err = this.validateOpen(o);
      if (err && !/^Esperando precio/.test(err)) { this.emit({ type: 'error', text: err }); return false; }
      const now = Date.now();
      const list = o.markets.map((sym, i) => {
        const px = Feed.price(sym) || price;
        return {
          id: 'l' + now.toString(36) + i, market: sym, side: o.side, mode: o.mode, leverage: o.leverage,
          collateral: E.floor6(o.collateral), price, dir: price <= px ? 'le' : 'ge', blitzSecs: o.blitzSecs,
          autoTp: o.autoTp, autoSl: o.autoSl, createdAt: now
        };
      });
      Store.mutate((s) => { s.limits = (s.limits || []).concat(list); });
      this.emit({ type: 'limitPlaced', list });
      return true;
    },

    cancelLimit(id) {
      return Store.mutate((s) => { s.limits = (s.limits || []).filter((l) => l.id !== id); });
    },

    available() {
      return Math.max(0, Store.state.account.balance - this.reservedCollateral());
    },

    init() {
      Feed.onTick((syms, ts) => this._onTick(syms, ts));
      Feed.onGap((fromTs) => { if (Store.isLeader) this.reconcile(fromTs, 'reconexión'); });
      Store.onChange((st, src) => { if (src === 'leader') this._onBecameLeader(); });
      this._timer = setInterval(() => this._onTimer(), 500);
    },

    async _onBecameLeader() {
      const last = await Store.getLastTick();
      if (Store.state.positions.length && last) this.reconcile(last, 'vuelta');
      else if (!last) Store.setLastTick(Date.now());
    },

    // ---------------------------------------------------------------- abrir
    validateOpen(o) {
      const r = this.rules();
      const st = Store.state;
      const markets = o.markets;
      if (!markets.length) return 'Elige un mercado';
      if (!(o.collateral > 0)) return 'Introduce una cantidad';
      if (o.collateral < r.minMargin) return 'Colateral mínimo $' + r.minMargin;
      if (o.collateral * markets.length > this.available() + 1e-9) return 'Saldo insuficiente';
      const L = o.leverage;
      if (L < r.leverageMin || L > r.leverageMax) return 'Apalancamiento ' + r.leverageMin + '×–' + r.leverageMax + '×';
      for (const sym of markets) {
        const tr = Feed.tradeable(sym);
        if (!tr.open) return sym + ': ' + tr.reason;
        if (!Feed.price(sym)) return 'Esperando precio de ' + sym;
        const inf = Feed.info[sym];
        const max = inf && inf.maxSize ? inf.maxSize : Feed.BY_SYM[sym].maxSize;
        if (o.collateral * L > max) return 'Tamaño máximo ' + sym + ': $' + Math.round(max).toLocaleString('es-ES');
      }
      if (Feed.status !== 'live') return 'Oráculo desconectado';
      if (o.mode === 'classic' && Number(o.autoSl) > 0 && Number(o.autoSl) <= L * r.closeFeePpm / 1e4) return 'El SL auto debe ser mayor que la comisión de cierre (' + (L * r.closeFeePpm / 1e4) + ' %)';
      const lim = Number(st.settings.dailyLossLimit) || 0;
      if (lim > 0 && this.todayPnl() <= -lim) return 'Límite de pérdida diaria alcanzado (−$' + lim + '). Vuelve mañana.';
      return null;
    },

    open(o) {
      const err = this.validateOpen(o);
      if (err) { this.emit({ type: 'error', text: err }); return false; }
      const now = Feed.now();
      const latency = Math.max(0, Number(Store.state.settings.latencyMs) || 0);
      for (const sym of o.markets) {
        const ord = {
          id: 'o' + (++this._orderSeq) + now, kind: 'open', market: sym, side: o.side, mode: o.mode,
          leverage: o.leverage, collateral: E.floor6(o.collateral), blitzSecs: o.blitzSecs,
          autoTp: o.mode === 'classic' && Number(o.autoTp) > 0 ? Number(o.autoTp) : null,
          autoSl: o.mode === 'classic' && Number(o.autoSl) > 0 ? Number(o.autoSl) : null,
          submittedAt: now, dueAt: now + latency
        };
        this.pending.push(ord);
        ord.fallback = setTimeout(() => this._fill(ord, null), latency + 1500);
      }
      this.lastOrder = { markets: o.markets.slice(), side: o.side, mode: o.mode, leverage: o.leverage, collateral: o.collateral, blitzSecs: o.blitzSecs, autoTp: o.autoTp, autoSl: o.autoSl };
      Store.setUi({ lastOrder: this.lastOrder });
      this.emit({ type: 'submitted', text: (o.side === 'long' ? 'LONG' : 'SHORT') + ' ' + o.markets.join(', ') + ' · enviando…' });
      this._tryFillDue();
      return true;
    },

    // ---------------------------------------------------------------- cerrar
    canClose(pos, now) {
      now = now || Feed.now();
      if (pos.mode !== 'classic') return { ok: false, reason: pos.mode === 'double' ? 'Sin cierre manual' : 'Se cierra con el temporizador' };
      if (this.closing.has(pos.id)) return { ok: false, reason: 'Cerrando…' };
      const minHold = Math.max(0, Number(Store.state.settings.minHoldSecs) || 0) * 1000;
      const left = pos.openedAt + minHold - now;
      if (left > 0) return { ok: false, wait: left, reason: 'Espera ' + Math.ceil(left / 1000) + ' s' };
      return { ok: true };
    },

    close(posId, opts) {
      opts = opts || {};
      const pos = Store.state.positions.find((p) => p.id === posId);
      if (!pos) return false;
      const c = this.canClose(pos);
      if (!c.ok) { if (!opts.silent) this.emit({ type: 'error', text: c.reason }); return false; }
      const now = Feed.now();
      const latency = Math.max(0, Number(Store.state.settings.latencyMs) || 0);
      const ord = { id: 'c' + (++this._orderSeq) + now, kind: 'close', posId, market: pos.market, submittedAt: now, dueAt: now + latency, reason: opts.reason || 'manual', flip: !!opts.flip };
      this.closing.add(posId);
      this.pending.push(ord);
      ord.fallback = setTimeout(() => this._fill(ord, null), latency + 1500);
      this._tryFillDue();
      return true;
    },

    flip(posId) {
      const pos = Store.state.positions.find((p) => p.id === posId);
      if (!pos) return false;
      if (pos.mode !== 'classic') { this.emit({ type: 'error', text: 'Solo se puede girar en Clásico' }); return false; }
      return this.close(posId, { flip: true });
    },

    repeat() {
      const last = this.lastOrder || Store.state.ui.lastOrder;
      if (!last) { this.emit({ type: 'error', text: 'Aún no hay ninguna orden que repetir' }); return false; }
      return this.open(Object.assign({}, last));
    },

    setAuto(posId, patch) {
      return Store.mutate((s) => {
        const p = s.positions.find((x) => x.id === posId);
        if (p) Object.assign(p, patch);
      });
    },

    closeAll() {
      let n = 0;
      Store.state.positions.forEach((p) => { if (this.canClose(p).ok) { this.close(p.id); n++; } });
      if (!n) this.emit({ type: 'error', text: 'No hay posiciones que se puedan cerrar ahora' });
      return n;
    },

    // ---------------------------------------------------------------- ticks
    _priceAt(sym, ts) {
      const arr = Feed.ticks[sym];
      if (!arr || !arr.length) return null;
      if (arr[arr.length - 1].t < ts) return null;
      for (let i = arr.length - 1; i >= 0; i--) {
        if (arr[i].t < ts) return arr[i + 1];
      }
      return arr[0];
    },

    _tryFillDue() {
      const now = Feed.now();
      this.pending.slice().forEach((o) => {
        if (o.dueAt > now) return;
        const tk = this._priceAt(o.market, o.dueAt);
        if (tk) this._fill(o, tk);
      });
    },

    async _fill(ord, tick) {
      const idx = this.pending.indexOf(ord);
      if (idx < 0) return;
      this.pending.splice(idx, 1);
      clearTimeout(ord.fallback);
      if (!tick) tick = Feed.last[ord.market] ? { t: Math.max(Feed.now(), ord.dueAt), p: Feed.last[ord.market].p } : null;
      if (!tick) {
        if (ord.kind === 'close') this.closing.delete(ord.posId);
        this.emit({ type: 'error', text: 'Orden fallida: sin precio del oráculo' });
        return;
      }
      const r = this.rules();
      if (ord.kind === 'open') {
        const res = await Store.mutate((s) => {
          if (s.account.balance + 1e-9 < ord.collateral) return { err: 'Saldo insuficiente' };
          s.account.balance = E.floor6(s.account.balance - ord.collateral);
          s.seq = (s.seq || 0) + 1;
          const inf = Feed.info[ord.market];
          const pos = E.buildPosition({
            id: 'p' + s.seq + '_' + tick.t.toString(36), market: ord.market, side: ord.side, mode: ord.mode,
            leverage: ord.leverage, collateral: ord.collateral, entry: tick.p, openedAt: tick.t,
            submittedAt: ord.submittedAt, blitzSecs: ord.blitzSecs
          }, r);
          pos.seq = s.seq;
          pos.autoTp = ord.autoTp; pos.autoSl = ord.autoSl;
          if (inf && inf.closesAtMs) pos.sessionCloseAt = inf.closesAtMs;
          s.positions.push(pos);
          return { pos };
        });
        if (res.err) { this.emit({ type: 'error', text: res.err }); return; }
        this.emit({ type: 'open', pos: res.pos, latency: tick.t - ord.submittedAt });
      } else {
        const res = await Store.mutate((s) => {
          const i = s.positions.findIndex((p) => p.id === ord.posId);
          if (i < 0) return { gone: true };
          const pos = s.positions[i];
          const result = E.finalize(pos, { reason: ord.reason || 'manual', price: tick.p }, r);
          const h = this._historyRow(pos, result, tick.t);
          s.positions.splice(i, 1);
          s.account.balance = E.floor6(s.account.balance + result.returned);
          s.history.unshift(h);
          return { h, pos };
        });
        this.closing.delete(ord.posId);
        if (res.gone) { this.emit({ type: 'info', text: 'La posición ya estaba cerrada' }); return; }
        this.emit({ type: 'close', h: res.h, auto: ord.reason !== 'manual' });
        if (ord.flip) {
          const p = res.pos;
          this.open({ markets: [p.market], side: p.side === 'long' ? 'short' : 'long', mode: p.mode, leverage: p.leverage, collateral: p.collateral, blitzSecs: p.blitzSecs, autoTp: p.autoTp, autoSl: p.autoSl });
        }
      }
    },

    _historyRow(pos, res, ts) {
      return {
        autoTp: pos.autoTp || null, autoSl: pos.autoSl || null,
        id: pos.id, seq: pos.seq, market: pos.market, side: pos.side, mode: pos.mode, leverage: pos.leverage,
        collateral: pos.collateral, size: pos.size, entry: pos.entry, exit: res.exitPrice != null ? res.exitPrice : res.price,
        bust: pos.bust, tp: pos.tp, blitzSecs: pos.blitzSecs, openedAt: pos.openedAt, closedAt: ts,
        heldMs: ts - pos.openedAt, reason: res.reason, gross: res.gross, adjusted: res.adjusted,
        winFee: res.winFee, closeFee: res.closeFee, pnl: res.pnl, returned: res.returned, capped: !!res.capped
      };
    },

    _onTick(syms, ts) {
      if (this.pending.length) this._tryFillDue();
      if (!Store.isLeader) return;
      Store.touchTick(Date.now());
      const r = this.rules();
      const st = Store.state;
      for (const pos of st.positions) {
        if (this.autoClosing.has(pos.id)) continue;
        if (syms.indexOf(pos.market) < 0) continue;
        const l = Feed.last[pos.market];
        if (!l || l.t < pos.openedAt) continue;
        const act = E.checkAuto(pos, l.p, l.t, r, null);
        // con un cierre manual en vuelo solo puede adelantarse la liquidación
        if (act && (!this.closing.has(pos.id) || act.reason === 'liquidated')) { this._autoClose(pos, act, l.t); continue; }
        // ayudas paper: TP / SL automáticos por % del colateral (se cierran como un clic tuyo)
        if (!act && pos.mode === 'classic' && (pos.autoTp || pos.autoSl) && !this.closing.has(pos.id)) {
          const net = E.settle(pos, l.p, r).pnl;
          if (pos.autoTp && net >= pos.autoTp / 100 * pos.collateral) this.close(pos.id, { reason: 'auto_tp', silent: true });
          else if (pos.autoSl && net <= -pos.autoSl / 100 * pos.collateral) this.close(pos.id, { reason: 'auto_sl', silent: true });
        }
      }
      // órdenes límite
      const lims = (st.limits || []).filter((l) => syms.indexOf(l.market) >= 0 && Feed.last[l.market] &&
        ((l.dir === 'le' && Feed.last[l.market].p <= l.price) || (l.dir === 'ge' && Feed.last[l.market].p >= l.price)));
      if (lims.length && !this._limiting) {
        this._limiting = true;
        const ids = lims.map((l) => l.id);
        Store.mutate((s) => { s.limits = (s.limits || []).filter((l) => ids.indexOf(l.id) < 0); })
          .then(() => lims.forEach((l) => {
            this.emit({ type: 'limitHit', limit: l });
            this.open({ markets: [l.market], side: l.side, mode: l.mode, leverage: l.leverage, collateral: l.collateral, blitzSecs: l.blitzSecs, autoTp: l.autoTp, autoSl: l.autoSl });
          }))
          .finally(() => { this._limiting = false; });
      }
      // alertas de precio
      const al = st.alerts || [];
      if (al.length) {
        const hit = al.filter((a) => syms.indexOf(a.market) >= 0 && Feed.last[a.market] &&
          ((a.dir === 'up' && Feed.last[a.market].p >= a.price) || (a.dir === 'down' && Feed.last[a.market].p <= a.price)));
        if (hit.length && !this._alerting) {
          this._alerting = true;
          const ids = hit.map((a) => a.id);
          Store.mutate((s) => { s.alerts = (s.alerts || []).filter((a) => ids.indexOf(a.id) < 0); })
            .then(() => { hit.forEach((a) => this.emit({ type: 'alert', alert: a, price: Feed.last[a.market].p })); })
            .finally(() => { this._alerting = false; });
        }
      }
    },

    _onTimer() {
      if (this.pending.length) this._tryFillDue();
      if (!Store.isLeader) return;
      // temporizadores (Blitz, 24 h, cierre de sesión) aunque el mercado no haya movido
      const r = this.rules();
      const now = Feed.now();
      for (const pos of Store.state.positions) {
        if (this.closing.has(pos.id) || this.autoClosing.has(pos.id)) continue;
        const l = Feed.last[pos.market];
        if (!l || Feed.status !== 'live') continue;
        const due = (pos.closeAt && now >= pos.closeAt) || now - pos.openedAt >= r.maxHoldSecs * 1000 ||
          (pos.sessionCloseAt && now >= pos.sessionCloseAt);
        if (!due) continue;
        const act = E.checkAuto(pos, l.p, Math.max(now, l.t), r, null);
        if (act) this._autoClose(pos, act, now);
      }
    },

    async _autoClose(pos, act, ts) {
      if (this.autoClosing.has(pos.id)) return { gone: true };
      this.autoClosing.add(pos.id);
      const r = this.rules();
      const res = await Store.mutate((s) => {
        const i = s.positions.findIndex((p) => p.id === pos.id);
        if (i < 0) return { gone: true };
        const p = s.positions[i];
        const result = E.finalize(p, act, r);
        const h = this._historyRow(p, result, ts);
        s.positions.splice(i, 1);
        s.account.balance = E.floor6(s.account.balance + result.returned);
        s.history.unshift(h);
        return { h };
      });
      this.autoClosing.delete(pos.id);
      if (!res.gone) this.emit({ type: 'close', h: res.h, auto: true });
      return res;
    },

    // ---------------------------------------------------------------- reconciliación
    /**
     * Si la pestaña estuvo cerrada o sin conexión, recorre los precios reales del
     * oráculo del hueco y aplica liquidaciones / TP / temporizadores en el momento exacto.
     */
    async reconcile(fromTs, why) {
      if (this._reconciling) return;
      const positions = Store.state.positions.slice();
      if (!positions.length) return;
      const now = Date.now();
      this._reconciling = true;
      const r = this.rules();
      const results = [];
      try {
        const byMarket = {};
        positions.forEach((p) => { (byMarket[p.market] = byMarket[p.market] || []).push(p); });
        for (const sym of Object.keys(byMarket)) {
          const list = byMarket[sym];
          const start = Math.max(fromTs, Math.min.apply(null, list.map((p) => p.openedAt)));
          if (now - start < 1500) continue;
          let series = [];
          try {
            if (now - start <= 20 * 60000) {
              series = await Feed.fetchTicks(sym, start, now);
            } else {
              const candles = await Feed.fetchCandles(sym, 1, start / 1000 - 60, now / 1000);
              candles.forEach((c) => {
                const path = c.c >= c.o ? [c.o, c.l, c.h, c.c] : [c.o, c.h, c.l, c.c];
                path.forEach((p, k) => series.push({ t: c.t + k * 15000 + 1, p }));
              });
              series = series.filter((x) => x.t >= start - 60000);
            }
          } catch (e) { series = []; }
          for (const pos of list) {
            if (this.autoClosing.has(pos.id)) continue;
            for (const tk of series) {
              if (tk.t < Math.max(start, pos.openedAt)) continue;
              const act = E.checkAuto(pos, tk.p, tk.t, r, null);
              if (act) { results.push({ pos, act, t: tk.t }); break; }
            }
          }
        }
        for (const x of results) await this._autoClose(x.pos, x.act, x.t);
        if (results.length) this.emit({ type: 'reconciled', n: results.length, why });
        Store.setLastTick(now);
      } finally {
        this._reconciling = false;
      }
    }
  };

  root.PaperTrader = Trader;
})(globalThis);
