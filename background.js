// Paper 1000x — servicio de fondo
//  · botón de la extensión: abre/minimiza el panel o abre jup.ag/1000x
//  · PnL abierto en el icono
//  · notificaciones de escritorio (liquidaciones, TP, temporizadores, alertas)

chrome.action.onClicked.addListener(async (tab) => {
  const isJup = tab && tab.url && /^https:\/\/(www\.)?jup\.ag\//.test(tab.url);
  if (isJup) {
    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'paper1000x:toggle' });
      return;
    } catch (e) {
      // pestaña abierta antes de instalar la extensión: recargar con el panel abierto
      const url = new URL(tab.url);
      url.searchParams.set('paper', '1');
      chrome.tabs.update(tab.id, { url: url.toString() });
      return;
    }
  }
  chrome.tabs.create({ url: 'https://jup.ag/es/1000x?market=SOL&mode=classic&paper=1' });
});

const notifTabs = {};

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || typeof msg.type !== 'string') return;
  if (msg.type === 'paper1000x:badge') {
    chrome.action.setBadgeText({ text: String(msg.text || '').slice(0, 5) });
    if (msg.color) chrome.action.setBadgeBackgroundColor({ color: msg.color });
    if (chrome.action.setBadgeTextColor) chrome.action.setBadgeTextColor({ color: '#0b0e13' });
  }
  if (msg.type === 'paper1000x:notify' && chrome.notifications) {
    chrome.notifications.create('', {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: String(msg.title || 'Paper Gold Circle').slice(0, 120),
      message: String(msg.message || '').slice(0, 300),
      priority: 2
    }, (id) => {
      if (id && sender && sender.tab) notifTabs[id] = { tabId: sender.tab.id, windowId: sender.tab.windowId };
    });
  }
});

if (chrome.notifications && chrome.notifications.onClicked) {
  chrome.notifications.onClicked.addListener((id) => {
    const t = notifTabs[id];
    if (t) {
      chrome.tabs.update(t.tabId, { active: true });
      if (chrome.windows) chrome.windows.update(t.windowId, { focused: true });
    }
    chrome.notifications.clear(id);
    delete notifTabs[id];
  });
}
