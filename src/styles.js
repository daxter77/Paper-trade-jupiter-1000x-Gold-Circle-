/* Paper Gold Circle · 1000x — estilos (Shadow DOM) · v5 · negro, oro y blanco */
(function (root) {
  'use strict';
  root.PAPER_CSS = `
:host { all: initial;
  --bg: #060606; --bg2: #0b0b0b; --panel: #0c0c0c; --card: #141414; --card2: #1d1d1d; --card3: #282828;
  --line: rgba(255,255,255,0.06); --line2: rgba(255,255,255,0.1); --gline: rgba(245,197,66,.16);
  --text: #f5f5f4; --muted: #9b9a97; --faint: #5e5d5a;
  --lime: #f5c542; --lime2: rgba(245,197,66,.11); --gold2: #e0a823; --long: #34e0a1; --short: #ff6b81; --gold: #f5c542; --red: #ff5c7a; --blue: #60a5fa; --violet: #a78bfa;
  --ease: cubic-bezier(.2,.8,.2,1); }
* { box-sizing: border-box; margin: 0; padding: 0; }
button { font: inherit; color: inherit; background: none; border: 0; cursor: pointer; }
button:disabled { cursor: not-allowed; }
button:focus-visible, input:focus-visible { outline: 2px solid rgba(245,197,66,.5); outline-offset: 1px; }
input { font: inherit; color: inherit; }
svg { display: block; flex: none; }
.ui { font-family: Inter, "Inter var", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; font-size: 12.5px; line-height: 1.35;
  color: var(--text); font-variant-numeric: tabular-nums; -webkit-font-smoothing: antialiased; letter-spacing: -0.005em; }
.pos { color: var(--long); } .neg { color: var(--short); } .mut { color: var(--muted); } .faint { color: var(--faint); } .gold { color: var(--gold); } .lime { color: var(--lime); }
.sp { flex: 1; }
.hidden { display: none !important; }

/* ================= panel ================= */
.panel { position: fixed; z-index: 4; width: 352px; min-width: 316px; max-width: 580px; display: flex; flex-direction: column; max-height: calc(100vh - 16px);
  background: linear-gradient(180deg, rgba(16,15,13,.985), rgba(7,7,7,.99) 120px); border: 1px solid var(--gline); border-radius: 16px;
  box-shadow: 0 24px 60px rgba(0,0,0,.65), 0 1px 0 rgba(245,197,66,.08) inset; backdrop-filter: blur(14px); overflow: hidden;
  animation: pin .18s var(--ease); }
.panel.sizing, .panel.sizing * { transition: none !important; user-select: none; }
@keyframes pin { from { opacity: 0; transform: translateY(6px) scale(.985); } to { opacity: 1; transform: none; } }
.ph { display: flex; align-items: center; gap: 6px; padding: 9px 7px 9px 8px; cursor: grab; user-select: none; flex: none; white-space: nowrap; border-bottom: 1px solid var(--line); }
.brand { display: flex; align-items: center; gap: 8px; min-width: 0; }
.logo { width: 24px; height: 24px; border-radius: 50%; flex: none; display: grid; place-items: center; color: #0a0a0a;
  background: radial-gradient(circle at 32% 28%, #ffe9a6, #f5c542 45%, #b8860b); box-shadow: 0 0 0 1px rgba(245,197,66,.35), 0 0 14px rgba(245,197,66,.25); }
.logo.sm { width: 20px; height: 20px; }
.bt { display: flex; flex-direction: column; line-height: 1.12; min-width: 0; }
.bt b { font-size: 13px; font-weight: 800; letter-spacing: -.01em; color: var(--text); overflow: hidden; text-overflow: ellipsis; }
.bt b em { font-style: normal; color: var(--lime); }
.dc { display: inline-flex; align-items: center; gap: 4px; font-size: 10px; font-weight: 700; color: var(--muted); text-decoration: none; cursor: pointer; transition: color .15s; overflow: hidden; text-overflow: ellipsis; }
.dc svg { color: #8c9eff; }
.dc:hover { color: var(--lime); }
.ib.draw.on { background: var(--lime2); color: var(--lime); }
.seg.scl { grid-auto-columns: auto; }
.seg.scl button.on { background: var(--lime2); color: var(--lime); }
.ph:active { cursor: grabbing; }
.grip { color: var(--faint); }
.badge { background: var(--lime2); color: var(--lime); font-size: 8.5px; font-weight: 800; padding: 2px 5px; border-radius: 5px; letter-spacing: .08em; border: 1px solid rgba(245,197,66,.25); }
.ph .t { font-size: 13.5px; font-weight: 800; letter-spacing: -.01em; }
.tick { display: flex; align-items: center; gap: 6px; padding: 3px 8px 3px 7px; border-radius: 8px; background: var(--card); border: 1px solid var(--line); font-weight: 700; font-size: 11.5px; transition: color .25s; white-space: nowrap; }
.sec-h .hl { display: flex; align-items: center; gap: 7px; min-width: 0; }
.sec-h { flex-wrap: wrap; gap: 6px 8px; }
.sec-h .hl b { white-space: nowrap; }
.panel { container-type: inline-size; }
@container (max-width: 345px) { .sec-h .hl b { display: none; } .keys span:nth-child(n+4) { display: none; } .ph .grip { display: none; } .ph { gap: 4px; } }
.tick .px { transition: color .25s; }
.tick .px.up { color: var(--long); } .tick .px.down { color: var(--short); }
.dot { width: 7px; height: 7px; border-radius: 50%; background: var(--faint); flex: none; }
.dot.live { background: var(--long); animation: pulse 2s infinite; }
@keyframes pulse { 0% { box-shadow: 0 0 0 0 rgba(52,224,161,.45); } 70% { box-shadow: 0 0 0 6px rgba(52,224,161,0); } 100% { box-shadow: 0 0 0 0 rgba(52,224,161,0); } }
.dot.warn { background: var(--gold); }
.ib { width: 26px; height: 26px; border-radius: 8px; color: var(--muted); display: grid; place-items: center; transition: background .15s, color .15s; }
.ib:hover { background: var(--card); color: var(--text); }
.ib.on { color: var(--lime); }
.scroll { overflow-y: auto; overscroll-behavior: contain; flex: 1; min-height: 0; scroll-behavior: smooth; }
.scroll::-webkit-scrollbar { width: 6px; } .scroll::-webkit-scrollbar-thumb { background: var(--card3); border-radius: 3px; }
.rsz { position: absolute; right: 0; bottom: 0; width: 18px; height: 18px; cursor: nwse-resize; z-index: 5; display: grid; place-items: end; padding: 3px; color: var(--faint); touch-action: none; }
.rsz:hover { color: var(--lime); }
.rsz svg { pointer-events: none; }

/* cuenta */
.acct { margin: 10px 10px 0; padding: 11px 12px 10px; border-radius: 13px; background: linear-gradient(135deg, rgba(245,197,66,.09), rgba(245,197,66,.02) 50%, rgba(255,255,255,.012)); border: 1px solid var(--gline); }
.acct-top { display: flex; align-items: flex-end; justify-content: space-between; }
.acct-top span { display: block; color: var(--muted); font-size: 10.5px; margin-bottom: 1px; }
.acct-top .eqv { font-size: 21px; font-weight: 800; letter-spacing: -.02em; line-height: 1.15; }
.acct-top .tot { text-align: right; }
.acct-top .tot b { font-size: 15px; font-weight: 800; }
.acct-top .tot small { display: block; font-size: 10.5px; font-weight: 700; }
.acct-sub { display: flex; gap: 12px; margin-top: 8px; font-size: 11px; color: var(--muted); }
.acct-sub b { color: var(--text); font-weight: 700; }
.goalbar { height: 3px; border-radius: 2px; background: var(--card2); margin-top: 8px; overflow: hidden; }
.goalbar i { display: block; height: 100%; width: 0; background: var(--long); transition: width .4s var(--ease); }

/* secciones */
.sec { padding: 12px 12px 12px; }
.sec-h { display: flex; align-items: center; justify-content: space-between; margin-bottom: 9px; }
.sec-h b { font-size: 12px; font-weight: 800; color: var(--text); letter-spacing: .01em; }
.chips { display: flex; gap: 4px; overflow-x: auto; scrollbar-width: none; margin-bottom: 9px; padding-bottom: 1px; }
.chips::-webkit-scrollbar { display: none; }
.chip { display: flex; align-items: center; gap: 5px; padding: 5px 8px 5px 6px; border-radius: 8px; font-size: 11px; font-weight: 700; color: var(--muted); background: var(--card); border: 1px solid transparent; white-space: nowrap; transition: all .15s; }
.chip i { width: 8px; height: 8px; border-radius: 50%; display: block; }
.chip:hover { color: var(--text); background: var(--card2); }
.chip.on { color: var(--text); border-color: rgba(245,197,66,.4); background: var(--lime2); }
.chip.off { opacity: .4; }

/* segmentados con indicador deslizante */
.seg { position: relative; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; background: var(--bg2); border: 1px solid var(--line); border-radius: 10px; padding: 3px; }
.seg button { position: relative; z-index: 1; padding: 6px 4px; border-radius: 7px; font-size: 11.5px; font-weight: 700; color: var(--muted); transition: color .18s; white-space: nowrap; }
.seg button.on { color: var(--text); }
.seg.gold button.on { color: var(--lime); }
.seg .ind { position: absolute; z-index: 0; top: 3px; bottom: 3px; left: 0; width: 0; border-radius: 7px; background: var(--card3); box-shadow: 0 1px 0 rgba(255,255,255,.06) inset, 0 2px 6px rgba(0,0,0,.3); transition: transform .22s var(--ease), width .22s var(--ease); }
.seg.sm { display: inline-grid; padding: 2px; border-radius: 8px; }
.seg.sm button { padding: 3px 8px; font-size: 10.5px; }
.seg.sm .ind { top: 2px; bottom: 2px; border-radius: 6px; }

.field2 { margin-top: 10px; }
.lbl { display: flex; justify-content: space-between; align-items: center; color: var(--muted); font-size: 11px; margin-bottom: 5px; }
.lbl b { color: var(--text); font-weight: 800; font-size: 13px; }
.lbl button { color: var(--muted); font-size: 10.5px; font-weight: 700; }
.lbl button:hover { color: var(--lime); }
.amt { display: flex; align-items: center; gap: 6px; background: var(--bg2); border: 1px solid var(--line2); border-radius: 11px; padding: 0 12px; height: 44px; transition: border-color .15s, box-shadow .15s; }
.amt:focus-within { border-color: rgba(245,197,66,.55); box-shadow: 0 0 0 3px rgba(245,197,66,.08); }
.amt span { color: var(--muted); font-weight: 800; font-size: 15px; }
.amt input { width: 100%; background: transparent; border: 0; outline: 0; text-align: right; font-size: 19px; font-weight: 800; letter-spacing: -.02em; }
.amt small { color: var(--faint); font-size: 10.5px; font-weight: 700; white-space: nowrap; }
.quick { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; margin-top: 6px; }
.quick button { padding: 5px 0; border-radius: 7px; background: var(--card); color: var(--muted); font-size: 11px; font-weight: 700; transition: all .12s; }
.quick button:hover { color: var(--text); background: var(--card2); }
.quick button.on { color: var(--lime); background: var(--lime2); }
input[type=range] { -webkit-appearance: none; appearance: none; width: 100%; height: 4px; border-radius: 3px; margin: 8px 0 7px; outline: 0;
  background: linear-gradient(to right, var(--lime) var(--fill, 100%), var(--card2) var(--fill, 100%)); }
input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 16px; height: 16px; border-radius: 50%; background: #fff; border: 3px solid var(--lime); cursor: pointer; box-shadow: 0 0 0 4px rgba(245,197,66,.12); transition: transform .12s; }
input[type=range]::-webkit-slider-thumb:hover { transform: scale(1.12); }
.ticks { display: flex; justify-content: space-between; }
.ticks button { font-size: 10px; color: var(--faint); font-weight: 700; padding: 0 1px; }
.ticks button.on { color: var(--lime); }
.ticks button:hover { color: var(--text); }
.opts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
.opts button { padding: 6px 0; border-radius: 8px; font-size: 11px; font-weight: 700; color: var(--muted); background: var(--card); white-space: nowrap; }
.opts button.on { color: var(--lime); background: var(--lime2); }
.don { margin-top: 10px; display: grid; grid-template-columns: 1fr 1fr; gap: 6px; font-size: 11px; }
.don div { background: var(--bg2); border: 1px solid var(--line); padding: 7px 9px; border-radius: 9px; }
.don b { display: block; font-size: 12.5px; }
.limrow { display: flex; gap: 6px; }
.limrow .amt { flex: 1; height: 36px; }
.limrow .amt input { font-size: 15px; }
.limrow button { padding: 0 10px; border-radius: 9px; background: var(--card); color: var(--muted); font-size: 11px; font-weight: 700; }
.limrow button:hover { color: var(--text); }

/* avanzado plegable */
.adv-h { display: flex; align-items: center; gap: 6px; width: 100%; margin-top: 11px; padding: 6px 0; color: var(--muted); font-size: 11px; font-weight: 700; }
.adv-h:hover { color: var(--text); }
.adv-h svg { transition: transform .2s var(--ease); }
.adv-h.open svg { transform: rotate(90deg); }
.adv-h .pill2 { margin-left: auto; font-size: 9.5px; color: var(--faint); background: var(--card); padding: 2px 6px; border-radius: 5px; }
.adv { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .22s var(--ease); }
.adv.open { grid-template-rows: 1fr; }
.adv > div { overflow: hidden; }
.tools { display: grid; grid-template-columns: 1fr 1fr 1.3fr; gap: 6px; padding-top: 2px; }
.tool { display: flex; flex-direction: column; gap: 3px; }
.tool label { font-size: 10px; color: var(--muted); white-space: nowrap; }
.tool .in { display: flex; align-items: center; background: var(--bg2); border: 1px solid var(--line); border-radius: 8px; padding: 0 7px; height: 30px; gap: 3px; transition: border-color .15s; }
.tool .in:focus-within { border-color: rgba(245,197,66,.45); }
.tool input { width: 100%; min-width: 0; background: transparent; border: 0; outline: 0; font-size: 12px; font-weight: 700; text-align: right; }
.tool .in span { color: var(--faint); font-size: 11px; }
.tool .in button { color: var(--lime); font-weight: 800; font-size: 15px; padding: 0 2px; }
.tools-note { grid-column: 1 / -1; font-size: 9.5px; color: var(--faint); }

/* botones de operar */
.btns { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; }
.tb { position: relative; height: 52px; border-radius: 12px; font-weight: 800; font-size: 15px; letter-spacing: .02em; color: #06130d; display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1.1;
  transition: filter .12s, transform .08s, box-shadow .15s; overflow: hidden; }
.tb small { font-size: 10px; font-weight: 700; opacity: .72; margin-top: 3px; letter-spacing: 0; }
.tb kbd { position: absolute; top: 6px; right: 7px; font: 800 9px Inter, sans-serif; padding: 1px 4px; border-radius: 4px; background: rgba(0,0,0,.16); color: inherit; opacity: .65; }
.tb.long { background: linear-gradient(180deg, #4ff0b4, #2fd796); box-shadow: 0 6px 18px rgba(52,224,161,.18); }
.tb.short { background: linear-gradient(180deg, #ff8295, #ff5c77); color: #1d0509; box-shadow: 0 6px 18px rgba(255,107,129,.16); }
.tb:hover:not(:disabled) { filter: brightness(1.07); }
.tb:active:not(:disabled) { transform: scale(.975); }
.tb:disabled { opacity: .38; box-shadow: none; }
.tb .rip { position: absolute; inset: 0; background: radial-gradient(circle, rgba(255,255,255,.45) 0, transparent 60%); opacity: 0; }
.tb.fire .rip { animation: rip .45s ease-out; }
@keyframes rip { from { opacity: 1; transform: scale(.2); } to { opacity: 0; transform: scale(2); } }
.row2 { display: flex; align-items: center; gap: 8px; margin-top: 9px; }
.mini { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; font-size: 10.5px; font-weight: 700; color: var(--muted); background: var(--card); padding: 4px 8px; border-radius: 7px; transition: all .12s; }
.mini:hover { color: var(--text); background: var(--card2); }
.mini.red { color: var(--short); background: rgba(255,107,129,.1); }
.mini.red:hover { background: rgba(255,107,129,.18); }
.keys { font-size: 9.5px; color: var(--faint); line-height: 1.7; display: flex; flex-wrap: wrap; gap: 0 7px; }
.keys span { white-space: nowrap; }
kbd { font: 700 9.5px Inter, sans-serif; color: var(--muted); background: var(--card2); border-radius: 4px; padding: 0 4px; }
.meta { margin-top: 9px; color: var(--muted); font-size: 10.5px; display: flex; flex-wrap: wrap; gap: 3px 10px; }
.meta b { color: var(--text); font-weight: 700; }
.err { color: var(--gold); font-size: 11px; margin-top: 8px; padding: 6px 9px; border-radius: 8px; background: rgba(245,200,76,.07); border: 1px solid rgba(245,200,76,.15); }
.err:empty { display: none; }

/* pestañas */
.tabs { position: sticky; top: 0; z-index: 2; display: flex; align-items: stretch; gap: 2px; padding: 0 8px; height: 40px; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); background: rgba(9,9,9,.97); backdrop-filter: blur(8px); }
.tab { position: relative; display: flex; align-items: center; gap: 5px; padding: 0 8px; font-weight: 700; font-size: 11.5px; color: var(--muted); white-space: nowrap; transition: color .15s; }
.tab:hover { color: var(--text); }
.tab.on { color: var(--text); }
.tab .cnt { font-size: 9.5px; background: var(--card2); color: var(--text); border-radius: 9px; padding: 0 5px; min-width: 16px; text-align: center; }
.tab.on .cnt { background: var(--lime); color: #0a0a0a; }
.tabs .ind { position: absolute; bottom: -1px; left: 0; height: 2px; width: 0; background: var(--lime); border-radius: 2px; transition: transform .24s var(--ease), width .24s var(--ease); }
.pane { padding: 10px 10px 4px; animation: fade .18s ease-out; }
@keyframes fade { from { opacity: 0; transform: translateY(3px); } to { opacity: 1; transform: none; } }
.empty { color: var(--muted); text-align: center; padding: 22px 8px; font-size: 12px; }
.empty svg { margin: 0 auto 8px; color: var(--faint); }
.ptools { display: flex; align-items: center; gap: 6px; margin-bottom: 8px; font-size: 10.5px; }
.subh { font-size: 10.5px; font-weight: 800; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; margin: 10px 2px 6px; }

/* tarjetas de posición */
.pc { background: var(--card); border: 1px solid var(--line); border-radius: 13px; padding: 10px 11px; margin-bottom: 8px; transition: border-color .2s; }
.pc:hover { border-color: var(--line2); }
.pc.flash { animation: fl .9s ease-out; }
@keyframes fl { 0% { box-shadow: 0 0 0 2px rgba(245,197,66,.65); } 100% { box-shadow: 0 0 0 0 rgba(245,197,66,0); } }
.pc-top { display: flex; align-items: center; gap: 6px; }
.pc-top .nm { font-weight: 800; font-size: 13px; }
.side { font-size: 11px; font-weight: 700; }
.tag { font-size: 9.5px; font-weight: 700; color: var(--muted); background: var(--card2); padding: 2px 5px; border-radius: 5px; white-space: nowrap; }
.pc-pnl { text-align: right; line-height: 1.1; }
.pc-pnl b { font-size: 16px; font-weight: 800; display: block; letter-spacing: -.02em; }
.pc-pnl small { font-size: 10.5px; font-weight: 700; }
.pc-mid { display: flex; gap: 10px; margin-top: 7px; font-size: 11px; color: var(--muted); flex-wrap: wrap; }
.pc-mid b { color: var(--text); font-weight: 600; }
.mv { margin-left: auto; font-weight: 800; font-size: 11.5px; }
.track { position: relative; height: 6px; border-radius: 3px; margin: 10px 0 5px; background: linear-gradient(to right, rgba(255,92,122,.32), rgba(255,255,255,.05) 50%, rgba(52,224,161,.28)); }
.track i { position: absolute; top: 0; height: 100%; display: block; }
.track .fill { border-radius: 3px; transition: left .2s linear, width .2s linear; }
.track .ent { width: 2px; background: rgba(255,255,255,.6); top: -2px; height: 10px; }
.track .be { width: 2px; background: var(--gold); top: -2px; height: 10px; }
.track .dot { width: 11px; height: 11px; top: -2.5px; border-radius: 50%; background: #fff; border: 2px solid var(--bg); margin-left: -5.5px; transition: left .2s linear; box-shadow: 0 0 0 3px rgba(255,255,255,.08); }
.pc-lbl { display: flex; justify-content: space-between; font-size: 10.5px; color: var(--muted); }
.pc-lbl b { font-weight: 600; }
.pc-auto { display: flex; align-items: center; gap: 6px; font-size: 10.5px; color: var(--muted); margin-top: 6px; }
.pc-auto b { font-weight: 700; }
.lnk { color: var(--lime); font-weight: 700; font-size: 10.5px; }
.pc-bot { display: flex; align-items: center; gap: 6px; margin-top: 8px; font-size: 11px; }
.cbtn { padding: 7px 12px; border-radius: 9px; background: var(--lime2); color: var(--lime); font-weight: 800; font-size: 11.5px; min-width: 78px; transition: background .12s; }
.cbtn:hover:not(:disabled) { background: rgba(245,197,66,.22); }
.cbtn:disabled { background: var(--card2); color: var(--faint); }
.fbtn { display: inline-flex; align-items: center; gap: 4px; padding: 7px 9px; border-radius: 9px; background: var(--card2); color: var(--text); font-weight: 800; font-size: 11px; }
.fbtn:hover:not(:disabled) { background: var(--card3); }
.fbtn:disabled { color: var(--faint); }
.ord { display: flex; align-items: center; gap: 7px; font-size: 11px; background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 7px 8px; margin-bottom: 5px; }
.ord .k { width: 22px; height: 22px; border-radius: 6px; display: grid; place-items: center; flex: none; }
.ord .k.lim { background: rgba(96,165,250,.14); color: var(--blue); }
.ord .k.al { background: rgba(167,139,250,.14); color: var(--violet); }
.ord b { font-weight: 700; }
.ord button { color: var(--muted); padding: 2px 4px; border-radius: 5px; }
.ord button:hover { color: var(--short); background: rgba(255,107,129,.1); }

/* historial */
.hr { display: grid; grid-template-columns: 1fr auto; gap: 2px 8px; padding: 8px 6px; border-bottom: 1px solid var(--line); font-size: 11.5px; cursor: pointer; border-radius: 8px; transition: background .12s; }
.hr:hover { background: rgba(255,255,255,.02); }
.hr.open { background: var(--card); border-bottom-color: transparent; margin: 3px 0; }
.hr .a { display: flex; align-items: center; gap: 6px; }
.hr .b { text-align: right; font-weight: 800; }
.hr .c { color: var(--muted); font-size: 10.5px; }
.hr .d { text-align: right; color: var(--muted); font-size: 10.5px; }
.hx { grid-column: 1 / -1; margin-top: 7px; padding-top: 8px; border-top: 1px solid var(--line); cursor: default; }
.hx .g { display: grid; grid-template-columns: 1fr 1fr; gap: 3px 12px; font-size: 10.5px; color: var(--muted); }
.hx .g b { color: var(--text); font-weight: 600; float: right; }
.tagrow { display: flex; flex-wrap: wrap; gap: 4px; margin: 8px 0 6px; }
.tg { font-size: 10.5px; font-weight: 700; padding: 3px 7px; border-radius: 6px; background: var(--card2); color: var(--muted); transition: all .12s; }
.tg.on { background: var(--lime2); color: var(--lime); }
.hx textarea { width: 100%; min-height: 48px; resize: vertical; background: var(--bg2); border: 1px solid var(--line); border-radius: 8px; color: var(--text); font: 12px Inter, sans-serif; padding: 7px 9px; outline: 0; }
.hx textarea:focus { border-color: rgba(245,197,66,.4); }
.note-ico { color: var(--gold); font-size: 10px; }

/* estadísticas */
.kpis { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.kpi { background: var(--card); border: 1px solid var(--line); border-radius: 11px; padding: 8px 10px; }
.kpi span { color: var(--muted); font-size: 10.5px; display: block; }
.kpi b { font-size: 14px; font-weight: 800; }
.kpi small { display: block; color: var(--muted); font-size: 10px; margin-top: 1px; }
.kpi.wide { grid-column: 1 / -1; }
.rng { display: flex; gap: 3px; }
.rng button { font-size: 10.5px; font-weight: 700; color: var(--muted); padding: 2px 6px; border-radius: 5px; }
.rng button.on { background: var(--card2); color: var(--text); }
.eq { height: 96px; position: relative; margin-top: 4px; }
.eq canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.acts { display: flex; gap: 6px; margin-top: 8px; }
.goal { height: 5px; border-radius: 3px; background: var(--card2); overflow: hidden; margin-top: 5px; }
.goal i { display: block; height: 100%; background: var(--long); }
.cal { display: grid; grid-template-columns: repeat(7, 1fr); gap: 3px; margin-top: 5px; }
.cal div { aspect-ratio: 1; border-radius: 4px; background: var(--card2); font-size: 8.5px; color: rgba(255,255,255,.55); display: grid; place-items: center; }
.cal .wd { background: none; aspect-ratio: auto; color: var(--faint); font-size: 9px; }
.tbl { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 4px; }
.tbl td, .tbl th { padding: 3px 2px; text-align: right; }
.tbl th { color: var(--faint); font-weight: 600; font-size: 10px; }
.tbl td:first-child, .tbl th:first-child { text-align: left; }
.sess { font-size: 11px; display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px solid var(--line); }

/* calendario de PnL */
.cal-nav { display: flex; align-items: center; gap: 6px; margin-bottom: 8px; }
.kpi.calbox { padding: 9px 9px 8px; background: var(--bg2); }
.kpi.calbox .cal-nav { margin: 2px 0 8px; }
.kpi.calbox .cal-nav b { min-width: 0; flex: none; font-size: 12.5px; white-space: nowrap; padding: 0 2px; }
.kpi.calbox .cal-sum div { background: var(--card); }
.kpi.calbox .cd { background-color: var(--card); }
.kpi.calbox .cd.out { background: transparent; }
.kpi.calbox .cd.wk { background: var(--panel); }
.cal-nav b { font-size: 13px; min-width: 120px; text-align: center; }
.cal-sum { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; margin-bottom: 8px; }
.cal-sum div { background: var(--card); border: 1px solid var(--line); border-radius: 9px; padding: 6px 8px; }
.cal-sum span { display: block; font-size: 9.5px; color: var(--muted); }
.cal-sum b { font-size: 12px; font-weight: 800; }
.cg-h, .cg-r { display: grid; grid-template-columns: repeat(7, 1fr) 1.15fr; gap: 3px; }
.cg-h { margin-bottom: 3px; }
.cg-h span { text-align: center; font-size: 9.5px; color: var(--faint); font-weight: 700; }
.cg-r { margin-bottom: 3px; }
.cd { position: relative; height: 40px; border-radius: 7px; background: var(--card); border: 1px solid transparent; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; padding: 0 1px 4px; overflow: hidden; transition: border-color .12s, transform .12s; }
.cd i { position: absolute; top: 3px; left: 5px; font-style: normal; font-size: 9px; color: rgba(255,255,255,.55); font-weight: 600; }
.cd b { font-size: 9.5px; font-weight: 800; color: #f4f7fa; letter-spacing: -.02em; white-space: nowrap; }
.cd small { font-size: 8.5px; color: rgba(255,255,255,.7); }
.cd.out { background: transparent; }
.cd.empty b { display: none; }
.cd.fut { opacity: .35; }
.cd.today { border-color: rgba(255,255,255,.45); }
.cd.sel { border-color: var(--lime); box-shadow: 0 0 0 1px var(--lime); }
.cd.wk { background: var(--bg2); justify-content: center; }
.cd.wk b.pos { color: var(--long); } .cd.wk b.neg { color: var(--short); } .cd.wk b.mut { color: var(--faint); }
button.cd:hover { border-color: rgba(245,197,66,.5); transform: translateY(-1px); }
.cg.big .cd { height: 74px; padding-bottom: 8px; }
.cg.big .cd i { font-size: 11px; top: 5px; left: 7px; }
.cg.big .cd b { font-size: 13px; }
.cg.big .cd small { font-size: 10px; margin-top: 1px; }
.cg.big .cg-h span { font-size: 11px; }
.cal-day { margin-top: 8px; background: var(--card); border: 1px solid var(--line); border-radius: 11px; padding: 8px 10px; }
.cal-day-h { display: flex; justify-content: space-between; font-size: 12px; }
.cal-day-k { display: flex; flex-wrap: wrap; gap: 2px 10px; font-size: 10.5px; color: var(--muted); margin: 3px 0 5px; }
.cal-t { display: flex; align-items: center; gap: 6px; font-size: 11px; padding: 4px 0; border-top: 1px solid var(--line); }

/* barra de PnL (panel minimizado) */
.pill { position: fixed; z-index: 4; left: 50%; bottom: 14px; transform: translateX(-50%); display: flex; align-items: center; gap: 12px; padding: 8px 10px 8px 12px;
  background: rgba(8,8,8,.97); border: 1px solid rgba(245,197,66,.3); border-radius: 14px; box-shadow: 0 12px 34px rgba(0,0,0,.55); cursor: pointer; white-space: nowrap; animation: pin .18s var(--ease); }
.pill:hover { border-color: var(--lime); }
.pill .k { display: flex; flex-direction: column; line-height: 1.1; }
.pill .k span { color: var(--muted); font-size: 9.5px; }
.pill .k b { font-size: 13px; font-weight: 800; }
.pill .sep { width: 1px; height: 22px; background: var(--line2); }
.pill .open { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 8px; background: var(--card); color: var(--lime); }

/* lienzos y barra de dibujo sobre el gráfico real */
.cov { position: fixed; z-index: 1; pointer-events: none; display: none; }
.dcv { position: fixed; z-index: 2; pointer-events: none; display: none; touch-action: none; }
.dbar { position: fixed; z-index: 3; display: flex; flex-direction: row; align-items: center; gap: 1px; padding: 3px; border-radius: 12px;
  background: rgba(8,8,8,.92); border: 1px solid var(--gline); box-shadow: 0 10px 28px rgba(0,0,0,.5); backdrop-filter: blur(10px); }
.dbar.pop { animation: dpop .18s var(--ease); }
@keyframes dpop { from { opacity: 0; transform: translateY(-4px) scale(.98); } to { opacity: 1; transform: none; } }
.dgrip { width: 14px; height: 28px; display: grid; place-items: center; color: var(--faint); cursor: grab; touch-action: none; }
.dgrip:active { cursor: grabbing; }
.dgrip svg { width: 12px; height: 12px; }
.dt { position: relative; width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center; color: var(--muted); transition: background .12s, color .12s; }
.dt svg { width: 15px; height: 15px; }
.dt:hover { background: var(--card2); color: var(--text); }
.dt.on { background: var(--lime2); color: var(--lime); }
.dcount { position: absolute; top: 1px; right: 1px; min-width: 12px; height: 12px; padding: 0 3px; border-radius: 6px; font-size: 8px; font-weight: 800; line-height: 12px; background: var(--lime); color: #0a0a0a; }
.dcount:empty { display: none; }
.dsep { width: 1px; height: 18px; background: var(--line2); margin: 0 3px; }
.dcolor i { width: 13px; height: 13px; border-radius: 50%; display: block; border: 2px solid rgba(255,255,255,.22); }
.dpal { display: flex; gap: 6px; padding: 7px 8px; border-radius: 10px; background: rgba(12,12,12,.97); border: 1px solid var(--line2); position: absolute; top: calc(100% + 6px); right: 70px; box-shadow: 0 10px 24px rgba(0,0,0,.5); }
.dpal button { width: 18px; height: 18px; border-radius: 50%; border: 2px solid rgba(0,0,0,.45); transition: transform .1s; }
.dpal button:hover { transform: scale(1.15); }
.dlist { position: absolute; top: calc(100% + 6px); right: 0; width: 268px; max-height: 260px; overflow-y: auto; padding: 6px; border-radius: 12px;
  background: rgba(12,12,12,.97); border: 1px solid var(--line2); box-shadow: 0 14px 34px rgba(0,0,0,.55); animation: dpop .15s var(--ease); }
.dlist::-webkit-scrollbar { width: 5px; } .dlist::-webkit-scrollbar-thumb { background: var(--card3); border-radius: 3px; }
.dl-h { font-size: 9.5px; font-weight: 800; color: var(--muted); text-transform: uppercase; letter-spacing: .07em; padding: 3px 6px 6px; }
.dl-empty { font-size: 11px; color: var(--muted); padding: 10px 8px; text-align: center; }
.dl-r { display: flex; align-items: center; gap: 7px; padding: 5px 4px 5px 7px; border-radius: 8px; font-size: 11px; transition: background .12s; }
.dl-r:hover { background: var(--card2); }
.dl-r > i { width: 8px; height: 8px; border-radius: 50%; flex: none; }
.dl-r > span:first-of-type { font-weight: 700; white-space: nowrap; }
.dl-i { color: var(--muted); font-size: 10.5px; flex: 1; text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dl-r button { width: 22px; height: 22px; border-radius: 6px; display: grid; place-items: center; color: var(--faint); flex: none; }
.dl-r button svg { width: 12px; height: 12px; }
.dl-r button:hover { color: var(--short); background: rgba(255,107,129,.12); }

/* toasts y modales */
.toasts { position: fixed; z-index: 6; left: 50%; bottom: 68px; transform: translateX(-50%); display: flex; flex-direction: column; gap: 6px; pointer-events: none; align-items: center; }
.toast { position: relative; display: flex; gap: 9px; align-items: flex-start; background: rgba(16,16,16,.98); border: 1px solid var(--line2); border-radius: 12px; padding: 9px 13px 10px 11px; min-width: 260px; max-width: 390px; box-shadow: 0 12px 30px rgba(0,0,0,.5); font-size: 11.5px; animation: tin .2s var(--ease); overflow: hidden; }
.toast .ti { width: 20px; height: 20px; border-radius: 6px; display: grid; place-items: center; flex: none; background: var(--lime2); color: var(--lime); font-size: 11px; font-weight: 900; }
.toast.win .ti { background: rgba(52,224,161,.14); color: var(--long); } .toast.loss .ti { background: rgba(255,107,129,.14); color: var(--short); } .toast.warn .ti { background: rgba(245,200,76,.14); color: var(--gold); }
.toast b { display: block; font-size: 12.5px; margin-bottom: 1px; }
.toast .bar { position: absolute; left: 0; bottom: 0; height: 2px; background: currentColor; opacity: .5; animation: tbar linear forwards; }
.toast.win .bar { color: var(--long); } .toast.loss .bar { color: var(--short); } .toast.warn .bar { color: var(--gold); } .toast .bar { color: var(--lime); }
@keyframes tbar { from { width: 100%; } to { width: 0; } }
@keyframes tin { from { transform: translateY(8px); opacity: 0; } to { transform: none; opacity: 1; } }
.modal-bg { position: fixed; inset: 0; z-index: 7; background: rgba(0,0,0,.55); display: grid; place-items: center; animation: fade .15s; backdrop-filter: blur(2px); }
.modal { width: min(540px, 92vw); max-height: 86vh; overflow: auto; background: var(--panel); border: 1px solid var(--line2); border-radius: 18px; padding: 18px; box-shadow: 0 30px 80px rgba(0,0,0,.6); animation: pin .18s var(--ease); }
.modal.wide { width: min(820px, 94vw); }
.modal.wide .cal-sum { grid-template-columns: repeat(6, 1fr); }
.modal.wide .cal-sum b { font-size: 15px; }
.modal h2 { font-size: 16px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; }
.modal h4 { font-size: 12.5px; margin: 12px 0 5px; color: var(--lime); }
.modal p, .modal li { color: var(--muted); font-size: 12px; line-height: 1.55; }
.modal ul { padding-left: 18px; }
.mgroup { font-size: 10.5px; font-weight: 800; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; margin: 14px 0 2px; }
.field { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 9px 0; border-bottom: 1px solid var(--line); }
.field label { font-size: 12.5px; }
.field label small { display: block; color: var(--muted); font-size: 11px; margin-top: 2px; }
.field input[type=number], .field input[type=text] { width: 110px; background: var(--bg2); border: 1px solid var(--line2); border-radius: 9px; padding: 6px 9px; text-align: right; outline: 0; }
.qs { display: flex; gap: 4px; } .qs input { width: 46px !important; padding: 6px 5px !important; }
.toggle { width: 36px; height: 20px; border-radius: 10px; background: var(--card2); position: relative; flex: none; transition: background .15s; }
.toggle::after { content: ""; position: absolute; top: 3px; left: 3px; width: 14px; height: 14px; border-radius: 50%; background: var(--muted); transition: left .18s var(--ease), background .18s; }
.toggle.on { background: rgba(245,197,66,.35); }
.toggle.on::after { left: 19px; background: var(--lime); }
.actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; flex-wrap: wrap; }
.btn { padding: 8px 14px; border-radius: 10px; font-weight: 700; border: 1px solid var(--line2); transition: background .12s; }
.btn:hover { background: var(--card); }
.btn.solid { background: var(--lime); color: #0a0a0a; border-color: var(--lime); }
.btn.solid:hover { filter: brightness(1.05); }
.btn.red { color: var(--short); background: rgba(255,107,129,.1); border-color: transparent; }
.coin { width: 18px; height: 18px; border-radius: 50%; display: inline-grid; place-items: center; font-size: 6.5px; font-weight: 800; color: #0a0a0a; flex: none; letter-spacing: -.02em; }
.file { display: none; }
.credit { display: flex; justify-content: center; align-items: center; gap: 6px; flex-wrap: wrap; text-align: center; font-size: 10.5px; color: var(--faint); padding: 10px 10px 14px; }
.credit .dot2 { opacity: .5; }
.credit a { color: var(--lime); font-weight: 700; text-decoration: none; }
.credit a:hover { text-decoration: underline; }
.modal .credit { margin-top: 12px; padding-bottom: 0; }
`;
})(globalThis);
