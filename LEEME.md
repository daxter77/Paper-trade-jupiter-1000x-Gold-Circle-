# Paper Gold Circle · paper trading para jup.ag/1000x (no oficial)

Creado por **@daxter77x** · https://x.com/daxter77x
Discord: https://discord.gg/xHgvUhZx2u

Extensión de Chrome que añade un **panel flotante** encima de la web real de **jup.ag/1000x** para operar con **dinero ficticio**. La página de Jupiter sigue igual (su gráfico, sus mercados, todo); el panel solo añade la parte paper. Los precios son los mismos que usa la web: oráculo Pyth Pro, cada 200 ms. Extensión no oficial, sin relación con Jupiter.

## Instalar
1. Descomprime el zip en una carpeta que no vayas a borrar.
2. Abre `chrome://extensions` (en Brave: `brave://extensions`) y activa **Modo de desarrollador**.
3. Pulsa **Cargar descomprimida** y elige la carpeta `jup-paper-1000x` (la que tiene `manifest.json`).
4. Abre jup.ag/1000x.

## Actualizar sin perder tu saldo ni tu historial
1. Por si acaso, en el panel: Ajustes → **Exportar copia**.
2. Copia los archivos nuevos **encima de la misma carpeta** que ya tenías cargada (sustituir todo).
3. En `chrome://extensions` pulsa el botón de recargar ↻ de la extensión y recarga jup.ag/1000x.

Si la cargas desde otra carpeta, Chrome la trata como otra extensión y empieza de cero: en ese caso usa Ajustes → **Restaurar copia** con el archivo que exportaste.

## El panel
- **Arrastrar**: coge el panel por la parte de arriba (donde pone Paper Gold Circle).
- **Hacerlo más pequeño**: arrastra la esquina de abajo a la derecha (doble clic en ella lo deja como al principio). En **Ajustes → Panel** puedes elegir el tamaño 80 / 90 / 100 / 110 % y restablecerlo todo. El botón ⇕ activa el modo compacto y M lo minimiza.
- Se acuerda del tamaño, la escala y la posición.

## Lápiz: dibujar en el gráfico (estilo TradingView)
Pulsa el **lápiz ✎** de arriba del panel (o la tecla **D**). Aparece una barra fina encima del gráfico con el lápiz ya activo; si molesta, arrástrala por los puntitos de la izquierda. La ✕ la cierra y **los dibujos se quedan** en el gráfico. Se guardan por mercado, en precio y hora, así que se mueven con el gráfico.

En la barra: color, deshacer, ocultar/mostrar, **☰ lista de dibujos** (pasa el ratón para ver cuál es y bórralos uno a uno con la ✕) y 🗑 **borrar todos** (se puede deshacer con Ctrl+Z).

| Tecla | Herramienta |
|---|---|
| D | Abrir / cerrar el lápiz |
| Esc | Cursor (el gráfico de Jupiter vuelve a funcionar normal) · otra vez Esc cierra la barra |
| V | Seleccionar y mover · Supr borra · doble clic edita el texto |
| H | Línea horizontal (niveles, máximos, límites) |
| T | Línea de tendencia |
| Z | Zona / rectángulo |
| P | Lápiz a mano alzada (para pintar y marcar mínimos y máximos) |
| A | Texto |
| K | Marcador (bandera) |
| Q | Regla: % de movimiento y cuánto ganarías o perderías en LONG y SHORT con tu apalancamiento |
| B | Alerta de precio donde hagas clic |
| O | Elegir el precio de una orden límite en el gráfico |
| E | Borrador |
| Ctrl+Z | Deshacer |

Mantén Mayús al dibujar para encadenar varias líneas seguidas.

## Atajos de teclado (en jup.ag/1000x, fuera de los campos de texto)
| Tecla | Acción |
|---|---|
| L / S | Abrir LONG / SHORT con lo que tengas puesto en el panel |
| X | Cerrar la última posición · Mayús+X cierra todas |
| F | Girar la última posición (cerrar y abrir al revés) |
| R | Repetir la última orden |
| 1–5 | Colateral $5 / $10 / $25 / $50 / $100 |
| + / − | Subir / bajar apalancamiento |
| M | Mostrar / minimizar el panel (también Mayús+Alt+P) |

## Qué tiene
- **Panel negro y oro** flotante, arrastrable y redimensionable, modo compacto (⇕) y barra de PnL al minimizar. Sigue el mercado y el modo de la web. LONG en verde y SHORT en rojo, como siempre.
- **Clásico, Doble o nada y Blitz**, 8 mercados, 500×–1000×, varios mercados a la vez (Mayús+clic en los botones de mercado).
- **Líneas sobre el gráfico de Jupiter**: ENTRADA con PnL en vivo, LIQ, TP, BE (break-even), TP/SL auto, alertas, vista previa al pasar el ratón por LONG/SHORT, y marcadores de tus operaciones pasadas (entrada ▲▼, salida ● con su PnL).
- **Posiciones**: PnL Jupiter o bruto, cuánto se ha movido el precio a tu favor, barra de riesgo LIQ ↔ entrada ↔ BE, botones Girar y Cerrar con cooldown de 2 s.
- **Ayudas de práctica** (no existen en la web real): órdenes límite, TP / SL automáticos por % del colateral, alertas de precio, objetivo diario y límite de pérdida diaria que bloquea nuevas operaciones.
- **Botones rápidos de colateral** editables en Ajustes (teclas 1–5).
- **Historial con diario**: pulsa una operación para ver el desglose de comisiones, ponerle etiquetas (Plan, FOMO, Revancha…), escribir notas y sacar una **tarjeta PNG** para compartir.
- **Pestaña PnL y calendario**: PnL total, hoy y objetivo, y justo debajo el **📅 calendario de PnL** (PnL de cada día y de cada semana, días verdes, mejor y peor día, media diaria; pulsa un día para ver sus operaciones y «Ampliar» para verlo en grande). Después: % de acierto, esperanza por operación, drawdown máximo, rachas, comisiones, curva, desglose por lado, modo, mercado y etiqueta, y sesiones anteriores.
- **Fuera de la pestaña**: PnL abierto en el icono de la extensión y notificaciones de escritorio de liquidaciones, TP, temporizadores y alertas.
- **Copias**: exporta e importa todo en JSON y el historial en CSV.

## Cómo se calcula el PnL (igual que jup.ag)
- **PnL est.** (el número grande): igual que la web. Si vas ganando = beneficio ajustado − comisión por ganancia; si vas perdiendo = tamaño × movimiento. No resta la comisión de cierre. % = PnL ÷ colateral.
- El beneficio de 1000x **no es lineal**: pasa por una curva de ajuste. Por eso un +0,11 % a 500× marca +38 % y no +55 %.
- **Neto al cerrar**: lo que cobras de verdad. Resta también la comisión de cierre del 0,01 % del tamaño (a 1000× es el 10 % del colateral). Para que el neto quede en 0 hace falta un +0,026 % a favor (línea BE neto).
- Comprobado contra el ranking en vivo de jup.ag y contra cierres reales de su historial público: coinciden al céntimo.
- **Bruto** (botón Jupiter / Bruto): tamaño × movimiento, sin curva ni comisiones.

## Reglas simuladas
Liquidación a 1/apalancamiento − 0,01 % (0,09 % a 1000×) con pérdida de todo el colateral, comisión de cierre 0,01 %, curva de beneficio y comisión por ganancia reales, tope de 10× el colateral, cierre a las 24 h, Doble o nada (TP 2× desde los 21 s) y Blitz (15 s – 5 min). Si cierras la pestaña con posiciones abiertas, al volver se recorren los precios reales del hueco y se aplica lo que habría pasado.

No se simula la cola de pagos de la Casa (en paper siempre cobras), el swap a JupUSD ni las tarifas de Solana. La extensión no toca tu billetera ni envía transacciones.
