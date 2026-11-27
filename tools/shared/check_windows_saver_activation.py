"""Exercise File > Activate Screen Saver Now twice in the packaged Windows game."""
import argparse
import ctypes
from ctypes import wintypes
import json
import mmap
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

SWITCH = '--desktop-saver-activation-test'


def window_geometry(pid):
    """Return this process's visible main HWND bounds and its monitor's physical bounds."""
    user = ctypes.WinDLL('user32', use_last_error=True)
    user.SetThreadDpiAwarenessContext.argtypes = [wintypes.HANDLE]
    user.SetThreadDpiAwarenessContext(ctypes.c_void_p(-4))
    callback = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    user.EnumWindows.argtypes = [callback, wintypes.LPARAM]
    user.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
    user.GetWindowTextW.argtypes = [wintypes.HWND, wintypes.LPWSTR, ctypes.c_int]
    user.IsWindowVisible.argtypes = [wintypes.HWND]
    user.GetWindowRect.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.RECT)]
    user.MonitorFromWindow.argtypes = [wintypes.HWND, wintypes.DWORD]
    user.MonitorFromWindow.restype = wintypes.HANDLE

    class MonitorInfo(ctypes.Structure):
        _fields_ = [('size', wintypes.DWORD), ('monitor', wintypes.RECT), ('work', wintypes.RECT), ('flags', wintypes.DWORD)]

    user.GetMonitorInfoW.argtypes = [wintypes.HANDLE, ctypes.POINTER(MonitorInfo)]
    windows = []

    @callback
    def visit(hwnd, _):
        owner = wintypes.DWORD()
        user.GetWindowThreadProcessId(hwnd, ctypes.byref(owner))
        if owner.value == pid and user.IsWindowVisible(hwnd):
            title = ctypes.create_unicode_buffer(256)
            user.GetWindowTextW(hwnd, title, len(title))
            if title.value == "Petz 5 Reframed":
                windows.append(hwnd)
        return True

    user.EnumWindows(visit, 0)
    assert len(windows) == 1, ('expected one visible Petz game window', len(windows))
    hwnd = windows[0]
    box, info = wintypes.RECT(), MonitorInfo(size=ctypes.sizeof(MonitorInfo))
    if not user.GetWindowRect(hwnd, ctypes.byref(box)) or not user.GetMonitorInfoW(user.MonitorFromWindow(hwnd, 2), ctypes.byref(info)):
        raise ctypes.WinError(ctypes.get_last_error())
    bounds = lambda r: (r.left, r.top, r.right, r.bottom)
    return hwnd, bounds(box), bounds(info.monitor)


def verify(executable):
    # Older packages ignore the switch and would start a normal game on the player's port.
    with executable.open('rb') as stream, mmap.mmap(stream.fileno(), 0, access=mmap.ACCESS_READ) as binary:
        if binary.find(b"Saver activation test requires Petz and a temporary absolute WEBVIEW2_USER_DATA_FOLDER") < 0:
            raise RuntimeError('This executable predates the isolated screen saver activation test mode')
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    endpoint = f'http://127.0.0.1:{port}'
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as directory:
        env = {**os.environ, 'WEBVIEW2_USER_DATA_FOLDER': directory,
               'WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS': f'--remote-debugging-port={port}'}
        process = subprocess.Popen([str(executable.resolve()), SWITCH], env=env)
        try:
            deadline = time.monotonic() + 45
            while time.monotonic() < deadline:
                if process.poll() is not None:
                    raise RuntimeError(f'Packaged game exited with code {process.returncode}')
                try:
                    with urlopen(endpoint + '/json/list', timeout=1) as response:
                        if any(urlsplit(t.get('url', '')).path == '/petz/' for t in json.load(response)):
                            break
                except OSError:
                    pass
                time.sleep(0.1)
            else:
                raise RuntimeError('The isolated Petz WebView did not start')
            with sync_playwright() as pw:
                browser = pw.chromium.connect_over_cdp(endpoint, timeout=15000)
                page = next(p for c in browser.contexts for p in c.pages if urlsplit(p.url).path == '/petz/')
                origin = urlsplit(page.url)
                assert origin.hostname == '127.0.0.1' and origin.port != 47551, 'Expected an isolated game origin'
                page.evaluate("""async()=>{window.saverProbeGame=await import(document.querySelector('script[type=module][src]').src);}""")
                page.wait_for_function("""()=>{
                  const s=window.saverProbeGame.applicationSession?.snapshot();
                  if(s?.error)throw Error(s.error.message??s.error);
                  if(s?.phase==='initializing'){
                    const dialog=[...document.querySelectorAll('[data-native-dialog-id]')].findLast(
                      d=>['2000','2006','2007'].includes(d.dataset.nativeDialogId)&&d.getClientRects().length);
                    const button=['10002','10001'].map(id=>dialog?.querySelector('[data-native-control-id="'+id+'"]'))
                      .find(b=>b&&!b.disabled&&b.getClientRects().length);
                    button?.click();
                  }
                  return s?.phase==='playing'&&s.application.tick>1;
                }""", timeout=120000)
                # A Slide Show in the disposable persistent profile has one built-in picture.
                page.evaluate("""()=>localStorage.setItem('petz-native.desktop.screensaver.v1',JSON.stringify({mode:1,delay:20}))""")
                normal = window_geometry(process.pid)
                assert normal[1] != normal[2], normal
                for attempt in (1, 2):
                    page.locator('[role="menubar"] button[data-ui-control="menu.file"]:visible').click(timeout=15000)
                    page.locator('button[data-ui-command="20001"]:visible').click(timeout=15000)
                    host = page.locator('iframe[data-petz-screen-saver]')
                    host.wait_for(state='visible', timeout=15000)
                    frame = host.element_handle().content_frame()
                    assert frame is not None
                    frame.wait_for_url('**/petz/?screensaver=1', timeout=15000)
                    frame.wait_for_function("""()=>{
                      const canvas=document.querySelector('body > canvas');
                      if(!canvas||canvas.width!==innerWidth||canvas.height!==innerHeight)return false;
                      const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
                      for(let i=0;i<data.length;i+=16)if(data[i+3]&&Math.max(data[i],data[i+1],data[i+2])>64)return true;
                      return false;
                    }""", timeout=25000)
                    hwnd, active, monitor = window_geometry(process.pid)
                    assert hwnd == normal[0] and active == monitor, (attempt, active, monitor)
                    frame.evaluate('()=>focus()')
                    page.keyboard.press('Escape')
                    host.wait_for(state='detached', timeout=15000)
                    page.wait_for_function('()=>outerHeight<screen.height||outerWidth<screen.width', timeout=10000)
                    assert window_geometry(process.pid)[:2] == normal[:2]
                    tick = page.evaluate('()=>saverProbeGame.applicationSession.snapshot().application.tick')
                    page.wait_for_function('t=>saverProbeGame.applicationSession.snapshot().application.tick>t', arg=tick, timeout=15000)
                print('Activate Screen Saver Now rendered two full-screen slideshows, dismissed each with Escape, '
                      'restored the original game HWND, and resumed gameplay.')
        finally:
            if process.poll() is None:
                process.terminate()
            process.wait(timeout=10)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('executable', type=Path)
    verify(parser.parse_args().executable)
