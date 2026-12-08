/*
 * Paper 1000x — arranque
 */
(function (root) {
  'use strict';
  if (root.__paper1000xLoaded) return;
  root.__paper1000xLoaded = true;
  const Feed = root.PaperFeed, Store = root.PaperStore, Trader = root.PaperTrader, UI = root.PaperUI;

  const Main = {
    ensureFeed() {
      const on1000x = /\/1000x/.test(location.pathname);
      if (on1000x || UI.visible || Store.state.positions.length) Feed.start();
    }
  };
  root.PaperMain = Main;

  async function boot() {
    await Store.load();
    Trader.init();
    UI.init();
    Main.ensureFeed();

    const params = new URLSearchParams(location.search);
    const on1000x = /\/1000x/.test(location.pathname);
    if (params.get('paper') === '1' || (on1000x && Store.state.settings.autoOpen && Store.state.ui.open)) UI.show();
    else UI.renderAll();

    // navegación interna de la web (SPA)
    let lastPath = location.pathname;
    setInterval(() => {
      if (location.pathname !== lastPath) {
        lastPath = location.pathname;
        Main.ensureFeed();
        UI.renderAll();
      }
    }, 1000);

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
      chrome.runtime.onMessage.addListener((msg, sender, reply) => {
        if (msg && msg.type === 'paper1000x:toggle') { UI.toggle(); reply({ ok: true, visible: UI.visible }); }
      });
    }
  }

  boot().catch((e) => console.error('[Paper 1000x]', e));
})(globalThis);
