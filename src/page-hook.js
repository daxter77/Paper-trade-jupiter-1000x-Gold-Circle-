/*
 * Paper 1000x — lector del eje del gráfico de Jupiter (mundo MAIN de la página)
 *
 * El gráfico de 1000x se pinta en un <canvas>. Para poder dibujar las líneas paper
 * encima en el sitio exacto, se observan los textos numéricos que el gráfico escribe
 * con fillText (las etiquetas del eje de precios y de tiempo) y su posición. No se
 * modifica nada de lo que pinta la web: solo se lee.
 */
(function () {
  'use strict';
  if (window.__paper1000xAxisHook) return;
  window.__paper1000xAxisHook = true;

  const P = CanvasRenderingContext2D.prototype;
  const orig = P.fillText;
  const NUMERIC = /^[\s$+\-−]*\d[\d.,:\s]*%?$/;
  let frames = new Map();
  let scheduled = false;

  function flush() {
    scheduled = false;
    const cur = frames;
    frames = new Map();
    const out = [];
    cur.forEach((labels, cv) => {
      if (!cv.isConnected) return;
      const r = cv.getBoundingClientRect();
      if (r.width < 160 || r.height < 120) return;
      const sx = cv.width / r.width || 1, sy = cv.height / r.height || 1;
      out.push({
        rect: [r.left, r.top, r.width, r.height],
        labels: labels.map((l) => [l[0], l[1] / sx, l[2] / sy, l[3], l[4]])
      });
    });
    if (out.length) {
      try { document.dispatchEvent(new CustomEvent('paper1000x:axis', { detail: JSON.stringify(out) })); } catch (e) { /* */ }
    }
  }

  P.fillText = function (text, x, y) {
    try {
      const s = typeof text === 'string' ? text : String(text);
      if (s.length <= 18 && NUMERIC.test(s)) {
        const cv = this.canvas;
        if (cv && cv.nodeType === 1) {
          const m = this.getTransform();
          let rec = frames.get(cv);
          if (!rec) { rec = []; frames.set(cv, rec); }
          if (rec.length < 80) rec.push([s, m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f, this.textBaseline, this.textAlign]);
          if (!scheduled) { scheduled = true; setTimeout(flush, 0); }
        }
      }
    } catch (e) { /* nunca romper el gráfico de la web */ }
    return orig.apply(this, arguments);
  };
})();
