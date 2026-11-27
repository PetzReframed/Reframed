"""Check a packaged Petz WebView's pixel hit testing without sending mouse input."""
import argparse
import ctypes
from ctypes import wintypes
import json
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen

from playwright.sync_api import sync_playwright


def wait_for(read, label, seconds=15):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        value = read()
        if value:
            return value
        time.sleep(0.05)
    raise RuntimeError(f'Timed out waiting for {label}')


def verify(executable):
    user = ctypes.WinDLL('user32', use_last_error=True)
    hwnd = wintypes.HWND
    integer = ctypes.c_int

    def api(name, result, *arguments):
        func = getattr(user, name)
        func.restype = result
        func.argtypes = arguments
        return func

    api('SetThreadDpiAwarenessContext', hwnd, hwnd)(-4)
    create = api('CreateWindowExW', hwnd, wintypes.DWORD, wintypes.LPCWSTR, wintypes.LPCWSTR,
                 wintypes.DWORD, integer, integer, integer, integer, hwnd, hwnd, hwnd, hwnd)
    destroy = api('DestroyWindow', wintypes.BOOL, hwnd)
    position = api('SetWindowPos', wintypes.BOOL, hwnd, hwnd, integer, integer, integer, integer, wintypes.UINT)
    window_at = api('WindowFromPoint', hwnd, wintypes.POINT)
    root = api('GetAncestor', hwnd, hwnd, wintypes.UINT)
    style = api('GetWindowLongW', wintypes.LONG, hwnd, integer)
    client = api('GetClientRect', wintypes.BOOL, hwnd, ctypes.POINTER(wintypes.RECT))
    window_rect = api('GetWindowRect', wintypes.BOOL, hwnd, ctypes.POINTER(wintypes.RECT))
    window_region = api('GetWindowRgn', integer, hwnd, hwnd)
    to_screen = api('ClientToScreen', wintypes.BOOL, hwnd, ctypes.POINTER(wintypes.POINT))
    window_process = api('GetWindowThreadProcessId', wintypes.DWORD, hwnd, ctypes.POINTER(wintypes.DWORD))
    visible = api('IsWindowVisible', wintypes.BOOL, hwnd)
    window_class = api('GetClassNameW', integer, hwnd, wintypes.LPWSTR, integer)
    window_title = api('GetWindowTextW', integer, hwnd, wintypes.LPWSTR, integer)
    callback = ctypes.WINFUNCTYPE(wintypes.BOOL, hwnd, wintypes.LPARAM)
    enum = api('EnumWindows', wintypes.BOOL, callback, wintypes.LPARAM)

    class WindowClass(ctypes.Structure):
        _fields_ = [('style', wintypes.UINT), ('procedure', ctypes.c_void_p),
                    ('class_extra', integer), ('window_extra', integer), ('instance', hwnd),
                    ('icon', hwnd), ('cursor', hwnd), ('brush', hwnd),
                    ('menu', wintypes.LPCWSTR), ('name', wintypes.LPCWSTR)]

    register = api('RegisterClassW', wintypes.ATOM, ctypes.POINTER(WindowClass))
    unregister = api('UnregisterClassW', wintypes.BOOL, wintypes.LPCWSTR, hwnd)
    gdi = ctypes.WinDLL('gdi32', use_last_error=True)
    gdi.CreateSolidBrush.argtypes = [wintypes.DWORD]
    gdi.CreateSolidBrush.restype = hwnd
    gdi.CreateRectRgn.argtypes = [integer] * 4
    gdi.CreateRectRgn.restype = hwnd
    gdi.PtInRegion.argtypes = [hwnd, integer, integer]
    gdi.DeleteObject.argtypes = [hwnd]
    module = ctypes.WinDLL('kernel32').GetModuleHandleW
    module.restype = hwnd
    # A solid brush gives the window the same pixels when it gains or loses focus.
    probe_class = WindowClass(procedure=ctypes.cast(user.DefWindowProcW, ctypes.c_void_p),
                              instance=module(None), name='ReframedOverlayProbe')

    def bounds_of(handle):
        box = wintypes.RECT()
        if not window_rect(handle, ctypes.byref(box)):
            raise ctypes.WinError(ctypes.get_last_error())
        return box.left, box.top, box.right, box.bottom

    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        endpoint = 'http://127.0.0.1:' + str(sock.getsockname()[1])
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temp:
        env = dict(os.environ, WEBVIEW2_USER_DATA_FOLDER=temp,
                   WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=(os.environ.get('WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS', '') +
                                                         ' --remote-debugging-port=' + endpoint.rsplit(':', 1)[1]))
        process = subprocess.Popen([str(executable.resolve()), '--desktop-overlay-smoke'], env=env)
        probe = None
        try:
            def ready():
                if process.poll() is not None:
                    raise RuntimeError(f'Overlay app exited with {process.returncode}')
                try:
                    with urlopen(endpoint + '/json/list', timeout=1) as response:
                        return any(target.get('url', '').endswith('/__desktop_overlay_smoke')
                                   for target in json.load(response))
                except OSError:
                    return False
            wait_for(ready, 'the isolated Petz WebView', seconds=30)
            handles = []
            visible_windows = []

            @callback
            def collect(handle, _):
                pid = wintypes.DWORD()
                window_process(handle, ctypes.byref(pid))
                name = ctypes.create_unicode_buffer(256)
                window_class(handle, name, len(name))
                if pid.value == process.pid and visible(handle):
                    title = ctypes.create_unicode_buffer(256)
                    window_title(handle, title, len(title))
                    visible_windows.append((name.value, title.value))
                    if name.value == 'Tauri Window' and 'petz' in title.value.lower():
                        handles.append(handle)
                return True

            enum(collect, 0)
            if len(handles) != 1:
                raise RuntimeError(f'Expected one visible Petz window, found {visible_windows}')
            game = handles[0]
            original = style(game, -20)
            original_bounds = bounds_of(game)
            with sync_playwright() as playwright:
                browser = playwright.chromium.connect_over_cdp(endpoint, timeout=10000)
                page = next(p for c in browser.contexts for p in c.pages if p.url.endswith('/__desktop_overlay_smoke'))
                # Transparent controls keep both screen edges in the native input
                # region. Check their actual backdrop along with the actor padding.
                page.evaluate("""() => {
                    for (const side of ['left', 'right']) {
                        const button = document.createElement('button');
                        button.style.cssText = 'position:fixed;top:49%;width:12px;height:2%;padding:0;border:0;background:transparent';
                        button.style[side] = '0';
                        document.body.append(button);
                    }
                }""")
                page.evaluate('window.setOverlayScene(true)')
                required = 0x8  # WS_EX_TOPMOST
                wait_for(lambda: style(game, -20) & required == required, 'the topmost window')
                wait_for(lambda: bounds_of(game) != original_bounds, 'the fullscreen window size')
                bounds = wintypes.RECT()
                origin = wintypes.POINT()
                if not client(game, ctypes.byref(bounds)) or not to_screen(game, ctypes.byref(origin)):
                    raise ctypes.WinError(ctypes.get_last_error())
                y = origin.y + bounds.bottom // 2
                mid = origin.x + bounds.right // 2
                left = wintypes.POINT(origin.x + bounds.right // 4, y)
                right = wintypes.POINT(origin.x + 3 * bounds.right // 4, y)
                # The native input region includes a movement margin. These points
                # are inside it, on opposite sides of the canvas artwork boundary.
                near_left = wintypes.POINT(mid - 2, y)
                near_right = wintypes.POINT(mid + 2, y)
                edge_left = wintypes.POINT(origin.x + 2, y)
                edge_right = wintypes.POINT(origin.x + bounds.right - 3, y)
                samples = [edge_left, left, near_left, near_right, right, edge_right]
                # A narrow, non-activating window directly below the game receives
                # clicks through the keyed part of the WebView even when another app is open.
                probe_class.brush = gdi.CreateSolidBrush(0x8040D0)
                if not probe_class.brush or not register(ctypes.byref(probe_class)):
                    raise ctypes.WinError(ctypes.get_last_error())
                probe = create(0x08000080, probe_class.name, '', 0x80000000,
                               0, 0, 1, 1, None, None, probe_class.instance, None)
                if not probe or not position(probe, -1, origin.x, y - 6, bounds.right, 13, 0x10 | 0x40):
                    raise ctypes.WinError(ctypes.get_last_error())

                def hit(point):
                    handle = window_at(point)
                    return root(handle, 2) if handle else None

                get_dc = api('GetDC', hwnd, hwnd)
                release_dc = api('ReleaseDC', integer, hwnd, hwnd)
                pixel = ctypes.WinDLL('gdi32').GetPixel
                pixel.argtypes = [hwnd, integer, integer]

                def screen_colors():
                    dc = get_dc(None)
                    try:
                        return [pixel(dc, p.x, p.y) for p in samples]
                    finally:
                        release_dc(None, dc)

                def navy(color):
                    # The monitor color profile can shift the source RGB(0,0,128).
                    r, g, b = color & 255, (color >> 8) & 255, (color >> 16) & 255
                    return b > 64 and b - max(r, g) > 48

                def probe_in_front():
                    if not position(probe, -1, 0, 0, 0, 0, 0x13):
                        raise ctypes.WinError(ctypes.get_last_error())
                    return all(hit(point) == probe for point in samples)

                try:
                    wait_for(probe_in_front, 'the unobstructed probe window')
                except RuntimeError as exc:
                    raise RuntimeError(f'Could not position reference surface: probe={probe}, game={game}, '
                                       f'window={bounds_of(probe)}, hits={[hit(p) for p in samples]}') from exc
                user.UpdateWindow.argtypes = [hwnd]
                user.UpdateWindow(probe)
                dwm = ctypes.WinDLL('dwmapi')
                dwm.DwmFlush()
                underlying = screen_colors()
                if not position(game, -1, 0, 0, 0, 0, 0x13):
                    raise ctypes.WinError(ctypes.get_last_error())

                def verify_hits(left_target, right_target, label):
                    def matches():
                        colors = screen_colors()
                        return all(navy(c) if target == game else c == base
                                   for c, base, target in zip(colors, underlying, [left_target] * 3 + [right_target] * 3))

                    try:
                        wait_for(lambda: hit(left) == left_target and hit(right) == right_target, label)
                        wait_for(matches, 'foreground art and the underlying desktop color at its edges')
                        region = gdi.CreateRectRgn(0, 0, 0, 0)
                        try:
                            x0, y0, _, _ = bounds_of(game)
                            if not region or not window_region(game, region) or not all(
                                gdi.PtInRegion(region, p.x - x0, p.y - y0)
                                for p in [edge_left, near_left, near_right, edge_right]
                            ):
                                raise RuntimeError('The probe did not sample the retained native region')
                        finally:
                            if region:
                                gdi.DeleteObject(region)
                    except RuntimeError as exc:
                        name = ctypes.create_unicode_buffer(256)
                        window_class(hit(left), name, len(name))
                        colors = list(map(hex, screen_colors()))
                        raise RuntimeError(f'{label}: left={hit(left)} ({name.value}), right={hit(right)}, '
                                           f'probe={probe}, game={game}, style={style(game, -20):#x}, '
                                           f'points={[p.x for p in samples]}, y={y}, colors={colors}, '
                                           f'underlying={list(map(hex, underlying))}, '
                                           f'viewport={page.evaluate("[innerWidth,innerHeight,devicePixelRatio]")}') from exc

                verify_hits(probe, game, 'left click-through and right game input')
                page.evaluate('window.moveOverlayArt()')
                verify_hits(game, probe, 'hit testing after the actor moves')
                page.evaluate('window.setOverlayScene(false)')
                mask = required | 0x20
                wait_for(lambda: style(game, -20) & mask == original & mask, 'original window styles')
                wait_for(lambda: bounds_of(game) == original_bounds, 'the original window size and position')
                print('Petz WebView displayed the underlying window color at the artwork and screen edges, '
                      'routed input through the desktop, and restored its original bounds and styles.')
        finally:
            if probe:
                destroy(probe)
            if probe_class.brush:
                unregister(probe_class.name, probe_class.instance)
            if process.poll() is None:
                process.terminate()
            process.wait(timeout=10)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('executable', type=Path)
    verify(parser.parse_args().executable)
