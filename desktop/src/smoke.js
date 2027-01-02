if (window === window.top && ['/petz/', '/oddballz/', '/babyz/', '/tools/image-maker/'].includes(location.pathname)) {
  window.addEventListener('DOMContentLoaded', async () => {
    try {
      if (!window.isSecureContext) throw Error('Secure loopback context unavailable');
      if (typeof window.alert !== 'function' || typeof window.confirm !== 'function'
          || window.alert.constructor?.name === 'AsyncFunction'
          || window.confirm.constructor?.name === 'AsyncFunction'
          || /plugin:dialog/.test(String(window.alert) + String(window.confirm))) {
        throw Error('Desktop alert/confirm dialogs must stay synchronous');
      }
      if (document.body.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true}))) {
        throw Error('Desktop browser context menu was not suppressed');
      }
      async function waitFor(read, message) {
        const end = performance.now() + 15000;
        while (performance.now() < end) {
          const value = read();
          if (value) return value;
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        throw Error(message);
      }
      if (location.pathname === '/babyz/') {
        if (window.__REFRAMED_DESKTOP__ !== true || window.__REFRAMED_DESKTOP_RESOURCES__ === true) {
          throw Error('Unexpected packaged Babyz desktop flags');
        }
        const manifestNode = document.querySelector('script[type="application/json"][data-page-modules]');
        const scripts = [...document.querySelectorAll('script[type="module"][src]')];
        if (!manifestNode || !scripts.length
            || !scripts.every(node => new URL(node.src).pathname.startsWith('/babyz/assets/'))) {
          throw Error('Missing packaged Babyz modules');
        }
        const config = await fetch('/api/runtime-config');
        if (!config.ok) throw Error('Runtime configuration unavailable');
        const settings = await config.json();
        if (settings.desktopStorage !== true || settings.rehoming) {
          throw Error('Unexpected packaged Babyz runtime configuration');
        }
        const voice = await fetch('/api/voice-engine');
        if (!voice.ok) throw Error('Voice engine configuration unavailable');
        const voiceInfo = await voice.json();
        if (voiceInfo.engines?.vosk?.available !== true) {
          throw Error('Packaged desktop voice engine unavailable');
        }
        const i18n = await import(location.origin + '/shared/browser-i18n.js');
        if (typeof i18n.createBrowserI18n !== 'function' || !i18n.createBrowserI18n().t('online.title')) {
          throw Error('Shared desktop modules unavailable');
        }
        const assets = JSON.parse(manifestNode.textContent);
        const asset = assets.find(entry => typeof entry === 'string' && entry.startsWith('./assets/'));
        if (!asset) throw Error('No packaged Babyz asset');
        const range = await fetch('/babyz/' + asset.slice(2), {headers: {Range: 'bytes=0-15'}});
        if (range.status !== 206 || (await range.arrayBuffer()).byteLength !== 16) {
          throw Error('Packaged Babyz asset range failed');
        }
        await waitFor(
          () => {
            const room = document.querySelector('section.house-room:not([hidden]) .scene');
            const baby = document.getElementById('room-entry-pose');
            const backUp = document.getElementById('babyz-back-up');
            const files = document.getElementById('babyz-local-files-open');
            return room && room.getBoundingClientRect().width > 0 && baby && backUp && !backUp.disabled && files;
          },
          'Packaged Babyz house did not finish loading',
        );
        if (document.documentElement?.dataset?.reframedDesktop !== 'true') {
          throw Error('Missing Babyz desktop document marker');
        }
        const houseBounds = document.getElementById('babyz-house')?.getBoundingClientRect();
        const barHeight = document.getElementById('house-toolbar')?.getBoundingClientRect().height ?? 22;
        const expectedWidth = Math.min(innerWidth, Math.max(0, innerHeight - barHeight) * 1024 / 768);
        const expectedHeight = barHeight + expectedWidth * 768 / 1024;
        if (!houseBounds || Math.abs(houseBounds.width - expectedWidth) > 1.5
            || Math.abs(houseBounds.height - expectedHeight) > 1.5
            || Math.abs(houseBounds.left - (innerWidth - houseBounds.width) / 2) > 1.5
            || Math.abs(houseBounds.top - (innerHeight - houseBounds.height) / 2) > 1.5) {
          throw Error('Babyz frame does not fit the packaged desktop window: ' + JSON.stringify({
            viewport: [innerWidth, innerHeight],
            expected: [expectedWidth, expectedHeight],
            actual: houseBounds && [houseBounds.left, houseBounds.top, houseBounds.width, houseBounds.height],
          }));
        }
        (await waitFor(
          () => document.querySelector('#house-toolbar button[popovertarget="house-settings"]'),
          'Babyz Options menu button unavailable',
        )).click();
        await waitFor(
          () => {
            const online = document.getElementById('babyz-desktop-online');
            return online && online.getClientRects().length;
          },
          'Babyz desktop Online Options control unavailable',
        );
        (await waitFor(
          () => document.querySelector('#house-toolbar button[popovertarget="house-help-menu"]'),
          'Babyz Help menu button unavailable',
        )).click();
        await waitFor(
          () => {
            const updates = document.getElementById('babyz-desktop-updates');
            return updates && updates.getClientRects().length;
          },
          'Babyz desktop Check for Updates control unavailable',
        );
        const games = document.getElementById('house-web-games');
        if (games && !games.hidden) throw Error('Desktop Babyz must hide Choose another game');
        (await waitFor(
          () => document.querySelector('#house-toolbar button[popovertarget="house-files"]'),
          'Babyz File menu button unavailable',
        )).click();
        const finish = await waitFor(
          () => {
            const button = document.getElementById('babyz-desktop-exit');
            return button && !button.disabled && button.getClientRects().length ? button : null;
          },
          'Babyz File > Exit control unavailable',
        );
        const ready = await fetch('/__desktop_smoke/ready', {method: 'POST'});
        if (!ready.ok) throw Error(await ready.text() || 'Could not arm the desktop exit check');
        finish.click();
        return;
      }
      if (location.pathname === '/tools/image-maker/') {
        if (window.__REFRAMED_DESKTOP__ !== true
            || window.__REFRAMED_DESKTOP_RESOURCES__ !== true
            || window.__REFRAMED_DESKTOP_IMAGE_MAKER__ !== true) {
          throw Error('Unexpected packaged Image Maker desktop flags');
        }
        const scripts = [...document.querySelectorAll('script[type="module"][src]')];
        if (scripts.length !== 1 || new URL(scripts[0].src).pathname !== '/petz/image/app.js') {
          throw Error('Missing packaged Image Maker entry module');
        }
        const config = await fetch('/api/runtime-config');
        if (!config.ok) throw Error('Runtime configuration unavailable');
        const settings = await config.json();
        if (settings.desktopStorage !== true || settings.rehoming) {
          throw Error('Unexpected packaged Image Maker runtime configuration');
        }
        const i18n = await import(location.origin + '/shared/browser-i18n.js');
        if (typeof i18n.createBrowserI18n !== 'function' || !i18n.createBrowserI18n().t('localFiles.folder.setups')) {
          throw Error('Shared desktop modules unavailable');
        }
        const petzManifest = await (await fetch('/api/native-application/manifest.json')).json();
        const petzRows = petzManifest.bytes.files.map(row => row.jxl ?? row);
        const petzAsset = petzRows.find(row => row.size >= 16 && row.file?.endsWith('.bin'));
        if (!petzAsset) throw Error('No packaged Petz binary in Image Maker');
        const petzRange = await fetch('/api/native-application/' + petzAsset.file, {headers: {Range: 'bytes=0-15'}});
        if (petzRange.status !== 206 || (await petzRange.arrayBuffer()).byteLength !== 16) {
          throw Error('Packaged Image Maker Petz asset range failed');
        }
        if (settings.gameChooser === true) {
          for (const [dir, pick] of [
            ['/api/oddballz/bundle/', m => Object.values(m.packets ?? {})],
            ['/api/babyz/bundle/', m => Object.values(m.packets ?? m.files ?? {})],
          ]) {
            const bundleManifest = await (await fetch(dir + 'manifest.json')).json();
            const entry = pick(bundleManifest).find(row => row?.size >= 16 && row.file?.endsWith('.bin'));
            if (!entry) throw Error('No packaged cross-game binary in ' + dir);
            const part = await fetch(dir + entry.file, {headers: {Range: 'bytes=0-15'}});
            if (part.status !== 206 || (await part.arrayBuffer()).byteLength !== 16) {
              throw Error('Packaged Image Maker bundle range failed: ' + dir);
            }
          }
        }
        await waitFor(
          () => {
            const setups = document.getElementById('saved-setups');
            const manager = document.getElementById('open-setups-manager');
            const batch = document.getElementById('open-batch-pose');
            const desktop = window.__REFRAMED_IMAGE_MAKER_DESKTOP__;
            return setups && manager && batch && !batch.hidden && typeof desktop?.runCommand === 'function';
          },
          'Packaged Image Maker desktop controls did not finish loading',
        );
        if (document.documentElement?.dataset?.reframedDesktop !== 'true') {
          throw Error('Missing Image Maker desktop document marker');
        }
        for (const bar of document.querySelectorAll('main > header, main > footer')) {
          if (!bar.hidden || bar.getClientRects().length > 0) {
            throw Error('Desktop Image Maker must hide duplicated in-page header and footer bars');
          }
        }
        for (const backLink of document.querySelectorAll('main > header > a[href="/"], main > footer > a[href="/"]')) {
          if (!backLink.hidden) throw Error('Desktop Image Maker must hide Back to Reframed links');
        }
        const resourceRoot = '/__desktop/resources';
        const headers = {'X-Reframed-Resources': '1'};
        const listing = await fetch(resourceRoot, {headers});
        if (!listing.ok || !(await listing.json()).path) {
          throw Error('Image Maker desktop resources directory unavailable');
        }
        const setupUrl = resourceRoot + '/setups/Installer-' + crypto.randomUUID() + '.json';
        const setupBytes = new TextEncoder().encode(JSON.stringify({
          schema: 'reframed.image-maker.pose.v1',
          game: 'petz',
          animation: 0,
        }));
        const written = await fetch(setupUrl, {
          method: 'PUT',
          headers: {...headers, 'If-None-Match': '*'},
          body: setupBytes,
        });
        if (!written.ok) throw Error('Image Maker resource write failed: HTTP ' + written.status);
        const {file} = await written.json();
        const condition = {...headers, 'If-Match': '"' + file.id + '"'};
        try {
          const opened = await fetch(setupUrl, {headers: condition});
          const readBack = new Uint8Array(await opened.arrayBuffer());
          if (!opened.ok || readBack.length !== setupBytes.length || !readBack.every((b, i) => b === setupBytes[i])) {
            throw Error('Image Maker resource readback failed');
          }
        } finally {
          const removed = await fetch(setupUrl, {method: 'DELETE', headers: condition});
          if (!removed.ok) throw Error('Image Maker resource removal failed: HTTP ' + removed.status);
        }
        const ready = await fetch('/__desktop_smoke/ready', {method: 'POST'});
        if (!ready.ok) throw Error(await ready.text() || 'Could not arm the desktop exit check');
        window.__REFRAMED_IMAGE_MAKER_DESKTOP__.runCommand('exit');
        return;
      }
      const script = document.querySelector('script[type="module"][src]');
      if (!script || !new URL(script.src).pathname.startsWith('/releases/')) throw Error('Missing compiled entry');
      const game = await import(script.src);
      const config = await fetch('/api/runtime-config');
      if (!config.ok) throw Error('Runtime configuration unavailable');
      const petz = location.pathname === '/petz/';
      const settings = await config.json();
      if (petz !== (settings.rehoming?.enabled === true)) throw Error('Unexpected packaged Rehome configuration');
      const directory = petz ? '/api/native-application/' : '/api/oddballz/bundle/';
      const manifest = await (await fetch(directory + 'manifest.json')).json();
      const rows = petz ? manifest.bytes.files.map(row => row.jxl ?? row) : Object.values(manifest.packets);
      const asset = rows.find(row => row.size >= 16 && row.file?.endsWith('.bin'));
      if (!asset) throw Error('No packaged game binary');
      const response = await fetch(directory + asset.file, {headers: {Range: 'bytes=0-15'}});
      if (response.status !== 206 || response.headers.get('Content-Range') !== 'bytes 0-15/' + asset.size
          || (await response.arrayBuffer()).byteLength !== 16) throw Error('Packaged binary range failed');
      const sample = () => {
        if (!petz) {
          const canvas = document.querySelector('#oddballz-playpen');
          return canvas && !canvas.hidden ? Number(canvas.dataset.updates) : 0;
        }
        const state = game.applicationSession?.snapshot();
        const startupError = document.querySelector('#bootstrap-status[role="alert"]');
        if (startupError) throw Error(startupError.textContent.trim());
        if (!state) return 0;
        if (state.error) throw Error(state.error.message ?? String(state.error));
        if (state.phase === 'initializing') {
          const dialog = [...document.querySelectorAll('[role="dialog"][data-native-dialog-id]')]
            .findLast(node => ['2006', '2007', '2000'].includes(node.dataset.nativeDialogId) && node.getClientRects().length);
          const button = ['10002', '10001'].map(id => dialog?.querySelector('[data-native-control-id="' + id + '"]'))
            .find(control => control && !control.disabled && control.getClientRects().length);
          button?.click();
        }
        // A synthetic click cannot grant trusted audio activation on every WebView.
        if (state.phase === 'awaiting-audio') throw Error('Desktop startup blocked on audio activation');
        return state.phase === 'playing' ? state.application?.tick ?? 0 : 0;
      };
      let initialTick;
      for (;;) {
        const tick = sample();
        if (tick > 0 && (!petz || !document.querySelector('[data-wide-room-loading="true"]'))) {
          if (initialTick !== undefined && tick > initialTick) break;
          initialTick = tick;
        }
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      if (petz) {
        const bounds = document.querySelector('[data-game-view]')?.getBoundingClientRect();
        const wide = document.querySelector('[data-wide-room="true"]');
        const client = document.querySelector('[data-petz-main-window] [data-desktop-client]');
        const menuHeight = client?.parentElement.querySelector('[data-desktop-menu]')?.offsetHeight ?? 22;
        const roomWidth = wide ? 1920 : client?.clientWidth;
        const roomHeight = wide ? 1080 : client?.clientHeight;
        const cropped = wide || roomWidth > innerWidth || roomHeight + menuHeight > innerHeight;
        // Rooms crop at native size down to the Playpen's minimum client.
        const scale = cropped ? Math.min(1, innerWidth / 556, (innerHeight - menuHeight) / 390)
          : Math.min(innerWidth / 1024, innerHeight / 742);
        const width = cropped ? Math.min(innerWidth, roomWidth * scale) : 1024 * scale;
        const height = cropped ? Math.min(innerHeight - menuHeight, roomHeight * scale) + menuHeight : 742 * scale;
        if (!bounds || Math.abs(bounds.width - width) > 1 || Math.abs(bounds.height - height) > 1
            || Math.abs(bounds.left - (innerWidth - bounds.width) / 2) > 1
            || Math.abs(bounds.top - (innerHeight - bounds.height) / 2) > 1) {
          throw Error('Petz frame does not fit the packaged desktop window: ' + JSON.stringify({
            layout: wide ? 'wide' : 'classic', viewport: [innerWidth, innerHeight], expected: [width, height],
            actual: bounds && [bounds.left, bounds.top, bounds.width, bounds.height],
          }));
        }
      }
      if (document.querySelector('button.run-icon:not([hidden]):not(:disabled)')) throw Error('Desktop still requires Run');
      // Exercise the installed WebView's loopback file API in the dedicated smoke profile.
      const resourceRoot='/__desktop/resources';
      const headers={'X-Reframed-Resources':'1'};
      const listing=await fetch(resourceRoot,{headers});
      if(!listing.ok||!(await listing.json()).path)throw Error('Desktop resources directory unavailable');
      const resource=resourceRoot+'/'+(petz?'songz':'songs')+'/Installer-'+crypto.randomUUID()+'.wav';
      const wave=new Uint8Array(46),audio=new DataView(wave.buffer),ascii=(at,text)=>wave.set(new TextEncoder().encode(text),at);
      ascii(0,'RIFF');audio.setUint32(4,38,true);ascii(8,'WAVEfmt ');audio.setUint32(16,16,true);
      audio.setUint16(20,1,true);audio.setUint16(22,1,true);audio.setUint32(24,8000,true);
      audio.setUint32(28,8000,true);audio.setUint16(32,1,true);audio.setUint16(34,8,true);
      ascii(36,'data');audio.setUint32(40,2,true);wave.fill(128,44);
      const written=await fetch(resource,{method:'PUT',headers:{...headers,'If-None-Match':'*'},body:wave});
      if(!written.ok)throw Error('Desktop resource write failed: HTTP '+written.status);
      const {file}=await written.json(),condition={...headers,'If-Match':'"'+file.id+'"'};
      try{
        const opened=await fetch(resource,{headers:condition});
        const bytes=new Uint8Array(await opened.arrayBuffer());
        if(!opened.ok||bytes.length!==wave.length||!bytes.every((byte,i)=>byte===wave[i]))throw Error('Desktop resource readback failed');
      }finally{
        const removed=await fetch(resource,{method:'DELETE',headers:condition});
        if(!removed.ok)throw Error('Desktop resource removal failed: HTTP '+removed.status);
      }
      // A click can return while the game worker is still building its menu.
      // Open each heading once and wait for the actual command to appear.
      const menuButton = selector => waitFor(
        () => [...document.querySelectorAll(selector)].find(node => !node.disabled && node.getClientRects().length),
        'Desktop menu control unavailable: ' + selector);
      const menubar = petz ? '[role="menubar"]:not([role="dialog"] *)' : '#oddballz-menubar';
      if (petz) {
        // Exercise the packaged bundle and the WebView's real, same-origin
        // Start and Stop requests. Never print a session credential.
        (await menuButton(menubar + ' button[data-ui-control="menu.tools"]')).click();
        (await menuButton(menubar + ' button[data-port-command="assetEditor"]')).click();
        const dialog = await waitFor(() => document.querySelector('dialog[open][aria-label="AI Asset Editor"]'),
          'Packaged editor did not open');
        await waitFor(() => !dialog.inert, 'Packaged Test Pen did not finish opening');
        const root = dialog.firstElementChild.shadowRoot;
        const toggle = root.querySelector('[data-mcp-toggle]');
        const url = root.querySelector('input[aria-label="MCP URL"]');
        toggle.click();
        // The smoke profile is fresh. Accept for this test run only.
        const terms = await waitFor(() => root.querySelector('dialog.terms[open]'), 'Missing MCP terms');
        const start = terms.querySelector('.bar button');
        if (!start.disabled || url.value) throw Error('MCP was available before acknowledgment');
        terms.querySelector('input[required]').click();
        start.click();
        await waitFor(() => !toggle.disabled, 'Packaged editor did not finish starting');
        if (!/^http:\/\/127\.0\.0\.1:\d+\/mcp$/.test(url.value)) throw Error('Editor did not start on loopback');
        toggle.click();
        await waitFor(() => !toggle.disabled, 'Packaged editor did not finish stopping');
        if (url.value || !root.querySelector('[role="status"]').textContent.startsWith('MCP stopped.'))
          throw Error('Packaged editor did not stop');
        // The Close button restores the previous room and its menu before dismissing the panel.
        root.querySelector('button[aria-label="Close"]').click();
        await waitFor(() => !dialog.isConnected, 'Packaged editor remained open');
      }
      (await menuButton(menubar + ' button[data-ui-control="menu.file"]')).click();
      let finish = await menuButton(menubar + ' button[data-ui-command="' + (petz ? 20003 : 109) + '"]');
      if (petz) {
        // Native 405240 yields a Yes/No MessageBox. Only IDYES resumes shutdown.
        const dialog = 'dialog[open][role="alertdialog"][data-native-error-dialog]';
        if (document.querySelector(dialog)) throw Error('Unexpected message box before File > Exit');
        finish.click();
        const deadline = performance.now() + 15000;
        while (!document.querySelector(dialog) && performance.now() < deadline) {
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        const answers = [...document.querySelectorAll(dialog + ' .nd-msg-buttons button')]
          .filter(button => !button.disabled && button.getClientRects().length);
        if (answers.length !== 2 || answers[0].textContent !== 'Yes' || answers[1].textContent !== 'No') {
          throw Error('Petz File > Exit did not show the native Yes/No confirmation');
        }
        finish = answers[0];
      }
      const ready = await fetch('/__desktop_smoke/ready', {method:'POST'});
      if (!ready.ok) throw Error(await ready.text() || 'Could not arm the desktop exit check');
      finish.click();
    } catch (error) {
      location.replace('/__desktop_smoke?error=' + encodeURIComponent(String(error)));
    }
  }, {once: true});
}
