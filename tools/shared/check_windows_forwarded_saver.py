"""Check that Windows /s reuses a running Petz game until the saver is dismissed."""
import argparse
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile
import time
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

if __package__:
    from .check_windows_saver_activation import wait_for_game, window_geometry
else:
    from check_windows_saver_activation import wait_for_game, window_geometry


def verify(executable, payload):
    import _winapi
    # A production game deliberately serves its profile on a fixed loopback port.
    with socket.socket() as guard:
        guard.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        guard.bind(('127.0.0.1', 47551))
    if (Path(os.environ['LOCALAPPDATA']) / 'org.reframed.petz' / '.reframed-resource-fallback').exists():
        raise RuntimeError('Local resource fallback is active; the production probe requires install-local resources')
    if not (payload / 'petz' / 'index.html').is_file():
        raise ValueError('Expected a packaged payload with the Petz launch page')
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temp:
        folder = Path(temp)
        game_file = folder / 'petz-reframed.exe'
        saver_file = folder / 'Petz 5 Reframed.scr'
        shutil.copyfile(executable, game_file)
        shutil.copyfile(executable, saver_file)  # The NSIS installer installs the same bytes under both names.
        _winapi.CreateJunction(str(payload.resolve()), str(folder / 'payload'))
        with socket.socket() as probe:
            probe.bind(('127.0.0.1', 0))
            debug_port = probe.getsockname()[1]
        endpoint = f'http://127.0.0.1:{debug_port}'
        # Keep the package updater offline while allowing the game and .scr to talk locally.
        env = {**os.environ, 'HTTPS_PROXY': 'http://127.0.0.1:9', 'NO_PROXY': 'localhost,127.0.0.1',
               'WEBVIEW2_USER_DATA_FOLDER': str(folder / 'webview-profile'),
               'WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS': f'--remote-debugging-port={debug_port}'}
        game = subprocess.Popen([str(game_file)], env=env)
        saver = None
        try:
            deadline = time.monotonic() + 40
            while time.monotonic() < deadline:
                if game.poll() is not None:
                    raise RuntimeError(f'Game stopped during startup ({game.returncode})')
                try:
                    with urlopen(endpoint + '/json/list', timeout=1) as reply:
                        if any(t.get('url') == 'http://127.0.0.1:47551/petz/' for t in json.load(reply)):
                            break
                except (URLError, TimeoutError):
                    pass
                time.sleep(.1)
            else:
                raise TimeoutError('The temporary game did not open its production origin')
            with sync_playwright() as pw:
                browser = pw.chromium.connect_over_cdp(endpoint, timeout=15000)
                page = next(p for c in browser.contexts for p in c.pages if urlsplit(p.url).path == '/petz/')
                wait_for_game(page)
                page.evaluate("""()=>localStorage.setItem('petz-native.desktop.screensaver.v1',JSON.stringify({mode:1,delay:20}))""")
                normal = window_geometry(game.pid)
                saver = subprocess.Popen([str(saver_file), '/s'], env=env)
                frame_element = page.locator('iframe[data-petz-screen-saver]')
                frame_element.wait_for(state='visible', timeout=20000)
                frame = frame_element.element_handle().content_frame()
                frame.wait_for_url('**/petz/?screensaver=1', timeout=15000)
                frame.wait_for_function("""()=>{const c=document.querySelector('body > canvas');if(!c||c.width!==innerWidth||c.height!==innerHeight)return false;
                  const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
                  for(let i=0;i<data.length;i+=16)if(data[i+3]&&Math.max(data[i],data[i+1],data[i+2])>64)return true;
                  return false;}""", timeout=25000)
                hwnd, active, monitor = window_geometry(game.pid)
                assert hwnd == normal[0] and active == monitor, (normal, active, monitor)
                assert saver.poll() is None, 'Windows /s returned while the saver was displayed'
                frame.evaluate('()=>focus()')
                page.keyboard.press('Escape')
                frame_element.wait_for(state='detached', timeout=15000)
                assert saver.wait(timeout=10) == 0, 'Windows /s must exit normally after dismissal'
                page.wait_for_function('()=>outerHeight<screen.height||outerWidth<screen.width', timeout=10000)
                assert window_geometry(game.pid)[:2] == normal[:2]
                tick = page.evaluate('()=>saverProbeGame.applicationSession.snapshot().application.tick')
                page.wait_for_function('t=>saverProbeGame.applicationSession.snapshot().application.tick>t', arg=tick, timeout=15000)
                print('External .scr /s stayed alive during the visible slideshow, exited after Escape, and restored the running game.')
        finally:
            for child in (saver, game):
                if child is not None and child.poll() is None:
                    child.terminate()
                    child.wait(timeout=10)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('executable', type=Path)
    parser.add_argument('payload', type=Path)
    args = parser.parse_args()
    verify(args.executable, args.payload)
