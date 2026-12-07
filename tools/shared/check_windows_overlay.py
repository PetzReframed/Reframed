"""Check packaged Petz room window sizing and Desktop pixel hit testing without mouse input."""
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

def wait_for(read, label, seconds=15):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        value = read()
        if value:
            return value
        time.sleep(0.05)
    raise RuntimeError(f'Timed out waiting for {label}')


def client_origin(window, to_screen):
    # ClientToScreen overwrites its input. Each poll starts at the client's (0, 0).
    point = wintypes.POINT()
    if not to_screen(window, ctypes.byref(point)):
        raise ctypes.WinError(ctypes.get_last_error())
    return point


def fit_probe_bounds(bounds, work):
    left, top, right, bottom = bounds
    x0, y0, x1, y1 = work
    width, height = min(right - left, x1 - x0), min(bottom - top, y1 - y0)
    x, y = max(x0, min(left, x1 - width)), max(y0, min(top, y1 - height))
    return x, y, x + width, y + height


def verify(executable, name_tag_region_only=False):
    from playwright.sync_api import sync_playwright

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

    class MonitorInfo(ctypes.Structure):
        _fields_ = [('size', wintypes.DWORD), ('monitor', wintypes.RECT), ('work', wintypes.RECT),
                    ('flags', wintypes.DWORD)]

    monitor_of = api('MonitorFromWindow', hwnd, hwnd, wintypes.DWORD)
    monitor_info = api('GetMonitorInfoW', wintypes.BOOL, hwnd, ctypes.POINTER(MonitorInfo))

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
            # The isolated overlay page does not enter a widescreen room, which
            # normally fits the window to the work area. Fit this fixture first
            # so menu hiding measures only the menu strip, not monitor clipping.
            room_monitor = MonitorInfo(size=ctypes.sizeof(MonitorInfo))
            if not monitor_info(monitor_of(game, 2), ctypes.byref(room_monitor)):
                raise ctypes.WinError(ctypes.get_last_error())
            work = room_monitor.work
            fitted = fit_probe_bounds(bounds_of(game), (work.left, work.top, work.right, work.bottom))
            x0, y0, x1, y1 = fitted
            if not position(game, None, x0, y0, x1 - x0, y1 - y0, 0x14):  # NOZORDER | NOACTIVATE
                raise ctypes.WinError(ctypes.get_last_error())
            wait_for(lambda: bounds_of(game) == fitted, 'the room fixture fitting the monitor work area')
            original_bounds = bounds_of(game)
            with sync_playwright() as playwright:
                browser = playwright.chromium.connect_over_cdp(endpoint, timeout=10000)
                context = browser.contexts[0]
                # WebView2 may expose its target before Playwright observes its first navigation.
                page = context.pages[0] if context.pages else context.wait_for_event('page', timeout=15000)
                page.wait_for_url('**/__desktop_overlay_smoke', wait_until='domcontentloaded', timeout=15000)
                if not page.evaluate("window.__REFRAMED_DESKTOP_PETZ__ && window.__REFRAMED_PETZ_MENU_RESIZE__ === true"):
                    raise RuntimeError('Packaged Petz shell does not support room menu resizing')

                def client_size():
                    rect = wintypes.RECT()
                    if not client(game, ctypes.byref(rect)):
                        raise ctypes.WinError(ctypes.get_last_error())
                    return rect.right, rect.bottom

                def menu(visible):
                    page.evaluate("visible=>location.assign('/__desktop/menu/' + (visible ? 'visible' : 'hidden'))", visible)

                original_client = client_size()
                # GetClientRect already measures physical pixels in this DPI-aware thread.
                # The 1024 by 742 room may have been fitted to a smaller monitor.
                strip = 22 * min(original_client[0] / 1024, original_client[1] / 742)

                def room_is_shorter():
                    width, height = client_size()
                    return width == original_client[0] and abs(original_client[1] - height - strip) <= 1

                if not name_tag_region_only:
                    menu(False)
                    try:
                        wait_for(room_is_shorter, 'a room client shorter by the menu height')
                    except RuntimeError as exc:
                        raise RuntimeError(f'{exc}: original={original_client}, current={client_size()}, '
                                           f'menu={strip}, bounds={bounds_of(game)}') from exc
                    hidden_bounds, hidden_client = bounds_of(game), client_size()
                    assert hidden_bounds[:3] == original_bounds[:3], (original_bounds, hidden_bounds)
                    assert original_bounds[3] - hidden_bounds[3] == original_client[1] - hidden_client[1]
                    menu(True)
                    wait_for(lambda: bounds_of(game) == original_bounds and client_size() == original_client,
                             'the original room after showing the menu')
                    menu(False)
                    wait_for(lambda: bounds_of(game) == hidden_bounds and client_size() == hidden_client,
                             'the same shorter room on a second hide')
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
                bounds = wintypes.RECT()
                monitor = MonitorInfo(size=ctypes.sizeof(MonitorInfo))

                def covers_monitor():
                    # The topmost style is set first and the fullscreen bounds follow asynchronously, after the
                    # frame change, when the client area briefly spans the old window. The hidden menu has
                    # already changed the bounds, so only the final client area, the whole monitor filled by
                    # the WebView, gives the sample points.
                    if (not monitor_info(monitor_of(game, 2), ctypes.byref(monitor))  # MONITOR_DEFAULTTONEAREST
                            or not client(game, ctypes.byref(bounds))):
                        raise ctypes.WinError(ctypes.get_last_error())
                    origin = client_origin(game, to_screen)
                    screen = monitor.monitor
                    view = page.evaluate('[innerWidth * devicePixelRatio, innerHeight * devicePixelRatio]')
                    client_area = origin.x, origin.y, origin.x + bounds.right, origin.y + bounds.bottom
                    if (client_area == (screen.left, screen.top, screen.right, screen.bottom)
                            and abs(view[0] - bounds.right) <= 1 and abs(view[1] - bounds.bottom) <= 1):
                        return origin

                try:
                    origin = wait_for(covers_monitor, 'the fullscreen client area and WebView covering the monitor')
                except RuntimeError as exc:
                    origin = client_origin(game, to_screen)
                    screen = monitor.monitor
                    raise RuntimeError(f'{exc}: client={(origin.x, origin.y, bounds.right, bounds.bottom)}, '
                                       f'monitor={(screen.left, screen.top, screen.right, screen.bottom)}, '
                                       f'viewport={page.evaluate("[innerWidth,innerHeight,devicePixelRatio]")}') from exc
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
                if not name_tag_region_only:
                    # A narrow, non-activating window directly below the game receives
                    # clicks through the keyed part of the WebView even when another app is open.
                    probe_class.brush = gdi.CreateSolidBrush(0x8040D0)
                    if not probe_class.brush or not register(ctypes.byref(probe_class)):
                        raise ctypes.WinError(ctypes.get_last_error())
                    probe = create(0x08000080, probe_class.name, '', 0x80000000,
                                   0, 0, 1, 1, None, None, probe_class.instance, None)
                    if not probe or not position(probe, -1, origin.x, y - bounds.bottom // 6, bounds.right, bounds.bottom // 3, 0x10 | 0x40):
                        raise ctypes.WinError(ctypes.get_last_error())

                    def hit(point):
                        handle = window_at(point)
                        return root(handle, 2) if handle else None

                    get_dc = api('GetDC', hwnd, hwnd)
                    release_dc = api('ReleaseDC', integer, hwnd, hwnd)
                    pixel = ctypes.WinDLL('gdi32').GetPixel
                    pixel.argtypes = [hwnd, integer, integer]

                    def screen_colors(points=samples):
                        dc = get_dc(None)
                        try:
                            return [pixel(dc, p.x, p.y) for p in points]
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
                    # Keep the reference below the game while reading the tag. Moving it
                    # to the foreground here would hide the very glyphs being checked.
                    if not position(probe, game, 0, 0, 0, 0, 0x13):
                        raise ctypes.WinError(ctypes.get_last_error())

                def point_at(fraction):
                    return wintypes.POINT(origin.x + int(fraction[0] * bounds.right),
                                          origin.y + int(fraction[1] * bounds.bottom))

                def show_tag(side, visible=True):
                    body = page.evaluate('([side,visible])=>window.showOverlayTag(side,visible)', [side, visible])
                    if not visible:
                        assert page.locator('canvas[data-name-tags]').is_hidden(), 'The removed tag is still visible'
                        return point_at(body), []
                    # Sample opaque ink at both horizontal and both vertical extremes.
                    # Coordinates come from the actual device-pixel tag canvas.
                    edges = page.evaluate("""() => {
                      const tag=document.querySelector('[data-pet-name-tags] canvas[data-name-tags]');
                      const {width,height}=tag;
                      const data=tag.getContext('2d').getImageData(0,0,width,height).data;
                      if(!tag.getClientRects().length)throw Error('Name-tag canvas is hidden');
                      let left,right,top,bottom,fill=false,outline=false;
                      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
                        const at=(y*width+x)*4;
                        if(data[at+3]<250)continue;
                        fill ||= data[at]>220&&data[at+1]>220&&data[at+2]>220;
                        outline ||= data[at]<60&&data[at+1]<60&&data[at+2]<60;
                        if(!left||x<left[0])left=[x,y];
                        if(!right||x>right[0])right=[x,y];
                        if(!top||y<top[1])top=[x,y];
                        if(!bottom||y>bottom[1])bottom=[x,y];
                      }
                      if(!fill||!outline||!left||right[0]-left[0]<15||bottom[1]-top[1]<4)throw Error('Missing name-tag ink');
                      const rect=tag.getBoundingClientRect();
                      return [left,right,top,bottom].map(([x,y])=>[
                        (rect.left+(x+0.5)*rect.width/width)/innerWidth,
                        (rect.top+(y+0.5)*rect.height/height)/innerHeight
                      ]);
                    }""")
                    return point_at(body), list(map(point_at, edges))

                def tag_state(body, visible, cleared):
                    region = gdi.CreateRectRgn(0, 0, 0, 0)
                    try:
                        if not region or not window_region(game, region):
                            return False
                        x0, y0, _, _ = bounds_of(game)
                        def retained(p):
                            return bool(gdi.PtInRegion(region, p.x - x0, p.y - y0))
                        if not all(retained(p) for p in [body, *visible]) or any(retained(p) for p in cleared):
                            return False
                        if name_tag_region_only:
                            return not retained(point_at([0.5, 0.5]))
                        if any(hit(p) != game for p in [body, *visible]) or any(hit(p) != probe for p in cleared):
                            return False
                        colors = screen_colors([body, *visible, *cleared])
                        # The tag's white fill and dark outline are both neutral.
                        def ink(color):
                            rgb = (color & 255, (color >> 8) & 255, (color >> 16) & 255)
                            return color != -1 and max(rgb) - min(rgb) < 35
                        return (navy(colors[0]) and all(ink(c) for c in colors[1:1 + len(visible)])
                                and all(c == underlying[0] for c in colors[1 + len(visible):]))
                    finally:
                        if region:
                            gdi.DeleteObject(region)

                body, first = show_tag('left')
                wait_for(lambda: tag_state(body, first, []), 'visible ink and HWND region at all four name-tag edges')
                body, second = show_tag('right')
                wait_for(lambda: tag_state(body, second, first), 'name tag moving with its pet and clearing its old region')
                body, _ = show_tag('right', False)
                # The movement margin around the pet can include the tag's former lower
                # edge. The outer glyphs extend well beyond it even with the tag hidden.
                wait_for(lambda: tag_state(body, [], second[:2]), 'the pet remaining while the name-tag edges clear')
                page.evaluate('window.setOverlayScene(false)')
                if name_tag_region_only:
                    wait_for(lambda: bounds_of(game) == original_bounds, 'the restored Petz window')
                    print('Packaged WebView rendered the tag fill and outline. Its HWND region retained all four '
                          'glyph edges, moved with the tag, and cleared its former edges when hidden.')
                    return
                mask = required | 0x20
                wait_for(lambda: style(game, -20) & mask == original & mask, 'original window styles')
                wait_for(lambda: bounds_of(game) == hidden_bounds and client_size() == hidden_client,
                         'the shorter room after leaving Desktop')
                menu(True)
                wait_for(lambda: bounds_of(game) == original_bounds and client_size() == original_client,
                         'the original room window size and position')
                print('Petz WebView resized its room window by the menu height, displayed the underlying '
                      'window color at the artwork and screen edges, routed input through Desktop, '
                      'and restored the room bounds and styles.')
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
    parser.add_argument('--name-tag-region-only', action='store_true',
                        help='verify WebView tag pixels and the Petz HWND region without a foreground reference window')
    args = parser.parse_args()
    verify(args.executable, args.name_tag_region_only)
