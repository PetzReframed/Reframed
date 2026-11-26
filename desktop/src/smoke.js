if (window === window.top && ['/petz/', '/oddballz/'].includes(location.pathname)) {
  window.addEventListener('DOMContentLoaded', async () => {
    try {
      if (!window.isSecureContext) throw Error('Secure loopback context unavailable');
      const script = document.querySelector('script[type="module"][src]');
      if (!script || !new URL(script.src).pathname.startsWith('/releases/')) throw Error('Missing compiled entry');
      const game = await import(script.src);
      const config = await fetch('/api/runtime-config');
      if (!config.ok) throw Error('Runtime configuration unavailable');
      await config.json();

      const petz = location.pathname === '/petz/';
      const directory = petz ? '/api/native-application/' : '/api/oddballz/bundle/';
      const manifest = await (await fetch(directory + 'manifest.json')).json();
      const rows = petz ? manifest.bytes.files.map(row => row.jxl ?? row) : Object.values(manifest.packets);
      const asset = rows.find(row => row.size >= 16 && row.file?.endsWith('.bin'));
      if (!asset) throw Error('No packaged game binary');
      const response = await fetch(directory + asset.file, {headers: {Range: 'bytes=0-15'}});
      if (response.status !== 206 || response.headers.get('Content-Range') !== 'bytes 0-15/' + asset.size
          || (await response.arrayBuffer()).byteLength !== 16) throw Error('Packaged binary range failed');
      const deadline = Date.now() + 30000;
      let start;
      while (!(start = document.querySelector('button.run-button'))) {
        const status = document.getElementById('bootstrap-status');
        if (status?.getAttribute('role') === 'alert' || Date.now() >= deadline) {
          throw Error('Game start control unavailable: ' + (status?.textContent?.trim() || 'no bootstrap status'));
        }
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      start.click();
      const sample = () => {
        if (!petz) {
          const canvas = document.querySelector('#oddballz-playpen');
          return canvas && !canvas.hidden ? Number(canvas.dataset.updates) : 0;
        }
        const state = game.applicationSession?.snapshot();
        if (!state || state.error) throw Error(state?.error?.message ?? 'Petz session unavailable');
        if (state.phase === 'initializing') {
          const dialog = [...document.querySelectorAll('[role="dialog"][data-native-dialog-id]')]
            .findLast(node => ['2006', '2007', '2000'].includes(node.dataset.nativeDialogId) && node.getClientRects().length);
          const button = ['10002', '10001'].map(id => dialog?.querySelector('[data-native-control-id="' + id + '"]'))
            .find(control => control && !control.disabled && control.getClientRects().length);
          button?.click();
        }
        // A synthetic click cannot grant trusted audio activation on every WebView.
        if (state.phase === 'awaiting-audio') return 'awaiting-audio';
        return state.phase === 'playing' ? state.application?.tick ?? 0 : 0;
      };
      let initialTick;
      for (;;) {
        const tick = sample();
        if (tick === 'awaiting-audio') break;
        if (tick > 0) {
          if (initialTick !== undefined && tick > initialTick) break;
          initialTick = tick;
        }
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      location.replace('/__desktop_smoke?pass');
    } catch (error) {
      location.replace('/__desktop_smoke?' + encodeURIComponent(String(error)));
    }
  }, {once: true});
}
