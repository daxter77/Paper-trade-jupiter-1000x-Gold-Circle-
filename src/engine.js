/*
 * Paper 1000x — motor de simulación
 * Reglas replicadas de la documentación oficial de Jupiter 1000x y de
 * la configuración pública que sirve yolo-api.jup.ag/markets.
 */
(function (root) {
  'use strict';

  const DEFAULT_RULES = {
    closeFeePpm: 100,            // 0,01 % del tamaño en cada cierre y liquidación
    winFeePpm: 30000,            // 3 % del beneficio ajustado hasta 3× colateral
    winFeeTiers: [               // tramos: por encima de 3× → 4 %, 5× → 5 %, 10× → 6 %
      { aboveBps: 30000, ppm: 40000 },
      { aboveBps: 50000, ppm: 50000 },
      { aboveBps: 100000, ppm: 60000 }
    ],
    maxWinMultiple: 10,          // beneficio ajustado máximo = 10× colateral → cierre automático
    maxHoldSecs: 86400,          // cierre automático a las 24 h
    minMargin: 5,                // colateral mínimo 5 JupUSD
    deadband: 0.00002,           // 0,2 pb: movimientos a favor ≤ 0,002 % no dan beneficio
    curveCoef: 0.9,              // beneficio ajustado = 0,9 × tamaño × d² ÷ (d + c)
    curveC: 1983979 / 7259685000,
    leverageMin: 500,
    leverageMax: 1000,
    leverageStep: 100,
    realMinHoldSecs: 15,         // regla real del modo Clásico
    donMinTpSecs: 21,            // Doble o nada: el TP solo se ejecuta pasados 21 s
    blitzTimers: [15, 30, 60, 300]
  };

  const floor6 = (x) => Math.floor(x * 1e6 + 1e-7) / 1e6;
  const ceil6 = (x) => Math.ceil(x * 1e6 - 1e-7) / 1e6;

  function closeFeeRate(rules) { return rules.closeFeePpm / 1e6; }

  /** Movimiento en contra que lleva al precio de quiebre: 1/apalancamiento − comisión de cierre */
  function bustMove(leverage, rules) {
    return 1 / leverage - closeFeeRate(rules);
  }

  function bustPrice(side, entry, leverage, rules) {
    const m = bustMove(leverage, rules);
    return side === 'long' ? entry * (1 - m) : entry * (1 + m);
  }

  /** Movimiento relativo con signo a favor de la posición */
  function signedMove(side, entry, price) {
    const m = (price - entry) / entry;
    return side === 'long' ? m : -m;
  }

  function adjustedProfitRaw(size, move, rules) {
    if (move <= rules.deadband) return 0;
    const d = move - rules.deadband;
    return rules.curveCoef * size * d * d / (d + rules.curveC);
  }

  /** Comisión por ganancia por tramos sobre el beneficio ajustado */
  function winFee(adjusted, collateral, rules) {
    const bounds = [{ from: 0, ppm: rules.winFeePpm }]
      .concat((rules.winFeeTiers || []).map((t) => ({ from: (t.aboveBps / 10000) * collateral, ppm: t.ppm })))
      .sort((a, b) => a.from - b.from);
    let fee = 0;
    for (let i = 0; i < bounds.length; i++) {
      const lo = bounds[i].from;
      const hi = i + 1 < bounds.length ? bounds[i + 1].from : Infinity;
      if (adjusted > lo) fee += (Math.min(adjusted, hi) - lo) * bounds[i].ppm / 1e6;
    }
    return fee;
  }

  /**
   * Liquidación de una posición a un precio dado (cierre manual, temporizador, 24 h…).
   * Devuelve el desglose completo como lo haría el contrato.
   */
  function settle(pos, price, rules) {
    const size = pos.size;
    const C = pos.collateral;
    const move = signedMove(pos.side, pos.entry, price);
    const closeFee = floor6(size * closeFeeRate(rules));
    const gross = size * move;
    let adjusted = 0, wf = 0, capped = false, returned, pnl;
    if (move > 0) {
      let adj = adjustedProfitRaw(size, move, rules);
      const cap = rules.maxWinMultiple * C;
      if (adj >= cap) { adj = cap; capped = true; }
      adjusted = floor6(adj);
      wf = floor6(winFee(adjusted, C, rules));
      returned = C + adjusted - wf - closeFee;
    } else {
      const loss = ceil6(-gross);
      returned = C - loss - closeFee;
    }
    if (returned < 0) returned = 0;
    returned = floor6(returned);
    pnl = returned - C;
    return { price, move, gross, adjusted, winFee: wf, closeFee, capped, returned, pnl };
  }

  /**
   * PnL estimado tal y como lo enseña la web en una posición abierta
   * (comprobado contra el ranking en vivo de jup.ag): NO incluye la comisión de cierre.
   *  · ganando: beneficio ajustado − comisión por ganancia
   *  · perdiendo: tamaño × movimiento
   * net = lo que se cobraría de verdad al cerrar (ese sí paga la comisión de cierre).
   */
  function estimate(pos, price, rules) {
    const s = settle(pos, price, rules);
    let est;
    let net = s.pnl;
    if (s.move > 0) est = s.adjusted - s.winFee;
    else est = Math.max(-pos.collateral, s.gross);
    if (pos.mode === 'double') { // Doble o nada: el resultado está entre $0 y 2× colateral
      est = Math.min(est, pos.collateral);
      net = Math.min(net, pos.collateral);
    }
    return { est, pct: est / pos.collateral * 100, value: pos.collateral + est, net, settle: s };
  }

  /** Doble o nada: movimiento a favor que devuelve exactamente 2× el colateral tras comisiones */
  function donTpMove(leverage, rules) {
    const C = 1;
    const S = C * leverage;
    const closeFee = S * closeFeeRate(rules);
    // beneficio ajustado necesario A tal que A − winFee(A) − closeFee = C (A queda en el primer tramo)
    const A = (C + closeFee) / (1 - rules.winFeePpm / 1e6);
    const k = rules.curveCoef * S;
    const c = rules.curveC;
    const d = (A + Math.sqrt(A * A + 4 * k * A * c)) / (2 * k);
    return d + rules.deadband;
  }

  function donTpPrice(side, entry, leverage, rules) {
    const m = donTpMove(leverage, rules);
    return side === 'long' ? entry * (1 + m) : entry * (1 - m);
  }

  /** Movimiento a favor en el que el beneficio ajustado alcanza 10× colateral */
  function capMove(leverage, rules) {
    const k = rules.curveCoef * leverage; // por unidad de colateral
    const A = rules.maxWinMultiple;
    const c = rules.curveC;
    const d = (A + Math.sqrt(A * A + 4 * k * A * c)) / (2 * k);
    return d + rules.deadband;
  }

  /**
   * Movimiento a favor necesario para quedar en 0 tras el ajuste, la comisión
   * por ganancia y la comisión de cierre (no depende del apalancamiento).
   */
  function beMove(rules) {
    const a = (1 - rules.winFeePpm / 1e6) * rules.curveCoef; // por unidad de tamaño
    const k = closeFeeRate(rules);
    const c = rules.curveC;
    const d = (k + Math.sqrt(k * k + 4 * a * k * c)) / (2 * a);
    return d + rules.deadband;
  }

  function bePrice(side, entry, rules) {
    const m = beMove(rules);
    return side === 'long' ? entry * (1 + m) : entry * (1 - m);
  }

  /**
   * Precio al que el resultado neto (lo que se cobraría al cerrar) sería targetNet.
   * Sirve para dibujar el TP/SL automático. Devuelve null si no es alcanzable.
   */
  function priceForNet(side, entry, size, collateral, targetNet, rules) {
    const fee = size * closeFeeRate(rules);
    let m;
    if (targetNet + fee > 0) {
      const need = targetNet + fee; // beneficio ajustado − comisión por ganancia
      const cap = rules.maxWinMultiple * collateral;
      if (cap - winFee(cap, collateral, rules) < need) return null;
      let lo = 0, hi = cap;
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if (mid - winFee(mid, collateral, rules) < need) lo = mid; else hi = mid;
      }
      const A = hi, k = rules.curveCoef * size, c = rules.curveC;
      m = (A + Math.sqrt(A * A + 4 * k * A * c)) / (2 * k) + rules.deadband;
    } else {
      m = (targetNet + fee) / size; // negativo: pérdida = tamaño × |m| + comisión
      if (-m >= 1 / (size / collateral) - closeFeeRate(rules)) return null; // te liquidan antes
    }
    return side === 'long' ? entry * (1 + m) : entry * (1 - m);
  }

  function buildPosition(opts, rules) {
    const size = floor6(opts.collateral * opts.leverage);
    const pos = {
      id: opts.id,
      n: opts.n,
      market: opts.market,
      side: opts.side,
      mode: opts.mode,
      leverage: opts.leverage,
      collateral: opts.collateral,
      size,
      entry: opts.entry,
      bust: bustPrice(opts.side, opts.entry, opts.leverage, rules),
      tp: null,
      cap: null,
      openedAt: opts.openedAt,
      submittedAt: opts.submittedAt,
      blitzSecs: null,
      closeAt: null
    };
    const cm = capMove(opts.leverage, rules);
    pos.cap = opts.side === 'long' ? opts.entry * (1 + cm) : opts.entry * (1 - cm);
    if (opts.mode === 'double') pos.tp = donTpPrice(opts.side, opts.entry, opts.leverage, rules);
    if (opts.mode === 'blitz') {
      pos.blitzSecs = opts.blitzSecs;
      pos.closeAt = opts.openedAt + opts.blitzSecs * 1000;
    }
    return pos;
  }

  /**
   * Comprueba en cada tick si una posición debe cerrarse sola.
   * Devuelve null o { reason, price, returned? }
   */
  function checkAuto(pos, price, ts, rules, market) {
    const isLong = pos.side === 'long';
    // 1) Liquidación (precio de quiebre)
    if ((isLong && price <= pos.bust) || (!isLong && price >= pos.bust)) {
      return { reason: 'liquidated', price };
    }
    // 2) Doble o nada: TP a 2× (solo pasados 21 s)
    if (pos.mode === 'double' && pos.tp != null && ts - pos.openedAt >= rules.donMinTpSecs * 1000) {
      if ((isLong && price >= pos.tp) || (!isLong && price <= pos.tp)) {
        return { reason: 'tp', price };
      }
    }
    // 3) Tope de beneficio 10× colateral
    if (pos.cap != null && ((isLong && price >= pos.cap) || (!isLong && price <= pos.cap))) {
      return { reason: 'cap', price };
    }
    // 4) Blitz: fin del temporizador
    if (pos.mode === 'blitz' && pos.closeAt && ts >= pos.closeAt) {
      return { reason: 'timer', price };
    }
    // 5) Límite de 24 h
    if (ts - pos.openedAt >= rules.maxHoldSecs * 1000) {
      return { reason: 'expired', price };
    }
    // 6) Cierre de mercado (NVDA, GOLD, OIL): se liquida al precio de cierre de la sesión
    const closeAt = pos.sessionCloseAt || (market && market.closesAtMs);
    if (closeAt && ts >= closeAt && pos.openedAt < closeAt) {
      return { reason: 'market_close', price };
    }
    return null;
  }

  /** Resultado final de un cierre automático o manual */
  function finalize(pos, auto, rules) {
    const reason = auto.reason;
    if (reason === 'liquidated') {
      const closeFee = floor6(pos.size * closeFeeRate(rules));
      return {
        price: auto.price, exitPrice: pos.bust, move: signedMove(pos.side, pos.entry, pos.bust),
        gross: -pos.collateral + closeFee, adjusted: 0, winFee: 0, closeFee,
        capped: false, returned: 0, pnl: -pos.collateral, reason
      };
    }
    if (reason === 'tp' && pos.mode === 'double') {
      const s = settle(pos, pos.tp, rules);
      return Object.assign({}, s, { exitPrice: pos.tp, returned: floor6(pos.collateral * 2), pnl: floor6(pos.collateral), reason });
    }
    let s = settle(pos, auto.price, rules);
    if (pos.mode === 'double') {
      // Doble o nada liquida siempre entre 0 y 2× colateral
      const ret = Math.min(Math.max(s.returned, 0), pos.collateral * 2);
      s = Object.assign({}, s, { returned: ret, pnl: ret - pos.collateral });
    }
    return Object.assign({}, s, { exitPrice: auto.price, reason });
  }

  const api = {
    DEFAULT_RULES, floor6, ceil6, bustMove, bustPrice, signedMove, adjustedProfitRaw,
    winFee, settle, estimate, donTpMove, donTpPrice, capMove, beMove, bePrice, priceForNet, buildPosition, checkAuto, finalize
  };
  root.PaperEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
