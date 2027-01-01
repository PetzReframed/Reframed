"""Loading indicator (toolbar.loading_indicator) on the production page, in one runtime.

The page's loading line (interface/page-and-windows.md "Loading text") starts with a 16 px ring.
An init script records every change of that line (text, whether the ring is
seen, its computed animation) and the page's long tasks. Scenarios, each in a
fresh context on this check's own server (a free port):

- phases: PETZ_SKIP_PREGAME start; every loading text (Loading/Verifying,
  Preparing game resources, Starting native application, Building Adoption
  Center) shows the turning ring and both are gone after the first update.
  Go To then travels to the Family Room: "Building Family Room..." with the
  ring from the travel command until an update after the new scene, then
  nothing. With --runtime main the browser is traced from late in the
  download (headless Edge, trace categories viz and blink.user_timing): during
  each long startup step (Preparing, Starting, Building Adoption Center; the
  page paints the line before each), the compositor must keep drawing frames
  (Graphics.Pipeline.DrawAndSwap), which only the ring's animation can cause
  while the page's thread is blocked. Long tasks during travel are reported
  with their draws and paintGapMs (how long the line had been shown when the
  task began): the scene is built by the next timer, which on the main thread
  first lets one animation frame pass
  (browser-native-application.js afterPresentation), so the line and ring are
  painted before the build. With --runtime main each travel build task of at
  least 250 ms must draw compositor frames (the turning ring) while it blocks
  the page's thread. --repeat N runs the phases scenario N times.
- hidden: PETZ_UI_HIDDEN=toolbar.loading_indicator; the texts still show, the
  ring never does. With --runtime main the same startup steps are traced as
  the control: no compositor frames during them.

--screen-capture (main runtime, opt-in only: it opens a VISIBLE Edge window at
the screen's top left, so run it only on a machine nobody is using) also copies the
screen (Windows GDI) every 120 ms during the phases scenario; for every long
main-thread task while the ring was shown, the ring's pixels must differ
between copies inside that task and the game area beside it must not.
- error-building: a page error while "Building ..." is shown fails the game;
  the line and ring disappear and the error report shows.
- error-loading: reduced motion; the first loading line pulses
  (petz-loading-pulse) instead of turning; an aborted resource file fails
  loading and the line and ring disappear.

Screenshots go to local/loading-spinner/<runtime>-*.png."""
import argparse, ctypes, json, struct, sys, threading, time, zlib
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_goto import press, arrive, AREA, SNAPSHOT
from tests.petz.native_application_context import native, goto_row

OUT = Path('local/loading-spinner')
RECORDER = """(()=>{window.loadingStates=[];window.longTasks=[];
 try{new PerformanceObserver(l=>{for(const e of l.getEntries())longTasks.push([performance.timeOrigin+e.startTime,e.duration,e.startTime]);}).observe({type:'longtask',buffered:true});}catch{}
 const read=()=>{const p=document.querySelector('[aria-label="Petz game"]+div [role=status]');if(!p)return null;if(p.hidden)return{text:null,mode:null,ring:false,splash:false};
  const ring=p.querySelector('.petz-loading-indicator'),cs=ring&&getComputedStyle(ring),r=ring?.getBoundingClientRect(),w=document.querySelector('[aria-label="Petz game"]').getBoundingClientRect();
  const pic=p.querySelector('.petz-loading-picture'),fill=p.querySelector('.petz-loading-fill'),fcs=fill&&getComputedStyle(fill),label=p.querySelector('.petz-loading-label');
  const mode=p.dataset.loadingMode??'compact';
  return{text:p.dataset.loadingStatus??p.textContent,tip:label?.textContent??null,mode,splash:mode==='splash'&&!!pic&&getComputedStyle(pic).display!=='none'&&p.getBoundingClientRect().width>=200,ring:!!ring&&!ring.hidden&&cs.display!=='none'&&r.width>0,animation:cs?.animationName??null,fillAnimation:fcs?.animationName??null,willChange:cs?.willChange??null,size:ring?[ring.offsetWidth,ring.offsetHeight]:null,center:r?[r.left+r.width/2,r.top+r.height/2]:null,bounds:r?r.width:0,area:[w.left,w.top],control:ring?.dataset.uiControl??null};};
 let last='';const observe=()=>{const s=read();if(!s)return;const key=JSON.stringify([s.text,s.mode,s.ring,s.splash]);if(key===last)return;last=key;loadingStates.push({...s,at:performance.timeOrigin+performance.now()});
  if(window.failOnBuilding&&s.text?.startsWith('Building ')){window.failOnBuilding=false;window.dispatchEvent(new ErrorEvent('error',{error:Error('loading indicator check failure'),message:'loading indicator check failure'}));}};
 new MutationObserver(observe).observe(document,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']});})();"""
PAGE = "()=>{const s=entryModule.applicationSession.snapshot();return{phase:s.phase,tick:s.application?.tick??null,loading:s.loading,error:s.error?String(s.error.message??s.error):null};}"


def png(path, width, height, bgra):
    rows = b''.join(b'\0' + bytes(x for i in range(y * width * 4, (y + 1) * width * 4, 4) for x in (bgra[i + 2], bgra[i + 1], bgra[i], 255)) for y in range(height))
    chunk = lambda kind, data: struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(rows)) + chunk(b'IEND', b''))


def grab(x, y, w, h):
    """Screen pixels (BGRA, top-down) as the desktop compositor shows them."""
    import ctypes.wintypes as W
    u, g = ctypes.windll.user32, ctypes.windll.gdi32
    class BIH(ctypes.Structure):
        _fields_ = [('size', W.DWORD), ('width', W.LONG), ('height', W.LONG), ('planes', W.WORD), ('bits', W.WORD), ('compression', W.DWORD), ('image', W.DWORD), ('xppm', W.LONG), ('yppm', W.LONG), ('used', W.DWORD), ('important', W.DWORD)]
    screen = u.GetDC(0); memory = g.CreateCompatibleDC(screen); bitmap = g.CreateCompatibleBitmap(screen, w, h); g.SelectObject(memory, bitmap)
    g.BitBlt(memory, 0, 0, w, h, screen, x, y, 0x00CC0020 | 0x40000000)
    header = BIH(ctypes.sizeof(BIH), w, -h, 1, 32, 0, 0, 0, 0, 0, 0); buffer = ctypes.create_string_buffer(w * h * 4)
    g.GetDIBits(memory, bitmap, 0, h, buffer, ctypes.byref(header), 0); g.DeleteObject(bitmap); g.DeleteDC(memory); u.ReleaseDC(0, screen)
    return buffer.raw


def crop(frame, width, x, y, w, h):
    return b''.join(frame[((y + r) * width + x) * 4:((y + r) * width + x + w) * 4] for r in range(h))


def locate_game_area(geo, attempts=20):
    """The game area's screen rectangle, found in a copy of the window by its loading background (#285b60);
    window coordinates alone proved unreliable (the window was not always where screenX/screenY said)."""
    d = geo['dpr']; screen_w, screen_h = ctypes.windll.user32.GetSystemMetrics(0), ctypes.windll.user32.GetSystemMetrics(1)
    w, h = round(geo['w'] * d), round(geo['h'] * d); target = bytes((0x60, 0x5b, 0x28))
    for _ in range(attempts):
        x0, y0 = max(0, round(geo['sx'] * d)), max(0, round(geo['sy'] * d)); ww, wh = min(screen_w - x0, round(geo['ow'] * d) + 64), min(screen_h - y0, round(geo['oh'] * d) + 64)
        frame = grab(x0, y0, ww, wh)
        for y in range(wh):
            row = frame[y * ww * 4:(y + 1) * ww * 4]; at = row.find(target)
            while at >= 0 and at % 4: at = row.find(target, at + 1)
            if at >= 0 and row[at:at + w * 4][::4][:w] == bytes((0x60,)) * w:
                return (x0 + at // 4, y0 + y, w, h)
        time.sleep(0.3)
    raise AssertionError({'reason': 'the game area was not found on the screen (window covered or off screen)', 'geometry': geo})


class Capture(threading.Thread):
    """Copies the game area's screen rectangle every interval until stopped."""
    def __init__(self, rect, interval=0.12):
        super().__init__(daemon=True); self.rect, self.interval, self.frames, self.stopped = rect, interval, [], threading.Event()
    def run(self):
        while not self.stopped.is_set():
            at = time.time(); self.frames.append((at * 1000, grab(*self.rect)))
            self.stopped.wait(max(0, self.interval - (time.time() - at)))


def travel(page, poll, tick, global_name, offset, destination, headed=False):
    """Go To with real input (as check_browser_native_goto.py). Headed (--screen-capture), the row is clicked at
    its centre, because the hover re-creates the highlighted row, which Playwright's stability wait never accepts."""
    press(page, poll, tick, global_name, offset)
    poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
    row = page.locator(f'[data-native-track-popup="true"] [role=menuitem]:text-is("{goto_row(destination)}")')
    if headed: box = row.bounding_box(); page.mouse.click(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
    else: row.click()
    poll("()=>document.querySelector('[data-native-track-popup=true]')===null")
    arrive(page, poll, tick, destination)
    return {'area': native(page, AREA), 'tick': tick()}


class Trace:
    """A browser trace (viz, blink.user_timing) of the compositor's drawn frames. It is started and
    stopped from the browser side, so it runs while the page's thread is blocked."""
    def __init__(self, page):
        self.page, self.cdp, self.events, self.done = page, page.context.new_cdp_session(page), [], []
        self.cdp.on('Tracing.dataCollected', lambda e: self.events.extend((x['name'], x['ts']) for x in e['value'] if (x.get('name') == 'Graphics.Pipeline.DrawAndSwap' and x.get('ph') in ('b', 'B', 'X')) or x.get('name') == 'petz-loading-sync'))
        self.cdp.on('Tracing.tracingComplete', lambda e: self.done.append(1))
        self.cdp.send('Tracing.start', {'categories': 'viz,blink.user_timing', 'transferMode': 'ReportEvents'})
    def stop(self):
        """Draw times in the page's performance.now() milliseconds (a user-timing mark gives the clock offset)."""
        sync = self.page.evaluate("()=>{const t=performance.now();performance.mark('petz-loading-sync');return t;}")
        self.cdp.send('Tracing.end'); end = time.monotonic() + 300
        while not self.done and time.monotonic() < end: self.page.wait_for_timeout(100)
        offset = next(ts for name, ts in self.events if name == 'petz-loading-sync') - sync * 1000
        return sorted((ts - offset) / 1000 for name, ts in self.events if name != 'petz-loading-sync')


def trace_late_loading(page):
    """Starts a trace once the resource download is nearly done, before the long startup steps."""
    page.wait_for_function("()=>loadingStates.some(s=>s.text&&(/\\((9\\d|100)%\\)$/.test(s.text)||!s.text.startsWith('Loading ')&&!s.text.startsWith('Verifying ')))", timeout=400000, polling=50)
    return Trace(page)


def draws_in_long_tasks(page, draws, after, least=400):
    """{text, ms, draws, paintGapMs} for each long task (>= least ms) that began while a loading text was
    shown, after page time after. paintGapMs: how long the text had been shown when the task began."""
    states = page.evaluate('loadingStates'); tasks = page.evaluate('longTasks'); out = []
    for start_epoch, duration, start in tasks:
        current = None
        for st in states:
            if st['at'] <= start_epoch: current = st
        if current and current['text'] is not None and duration >= least and start > after:
            out.append({'text': current['text'], 'ms': round(duration), 'draws': sum(1 for t in draws if start + 100 < t < start + duration - 100), 'paintGapMs': round(start_epoch - current['at'], 1)})
    return out


def open_page(browser, origin, runtime, init='', reduced=False):
    context = browser.new_context(no_viewport=True, reduced_motion='reduce' if reduced else 'no-preference') if browser.headed else browser.new_context(viewport={'width': 1200, 'height': 900}, reduced_motion='reduce' if reduced else 'no-preference')
    context.add_init_script(RECORDER + init)
    page = context.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
    return context, page, errors


def until_playing(page, errors, ticks=20, timeout=400):
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        if errors: raise RuntimeError('\n'.join(errors))
        state = page.evaluate(PAGE)
        if state['error']: raise RuntimeError(state['error'])
        if state['phase'] == 'playing' and (state['tick'] or 0) >= ticks and state['loading'] is None: return state
        page.wait_for_timeout(100)
    raise AssertionError('The game did not start')


def wait_loading_cleared(page, timeout=120):
    page.wait_for_function("()=>entryModule.applicationSession.snapshot().loading===null", timeout=timeout * 1000)


def phases(browser, origin, runtime):
    context, page, errors = open_page(browser, origin, runtime)
    try:
        capture = None
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        if browser.headed:
            page.bring_to_front()
            geo = page.evaluate("()=>{const w=document.querySelector('[aria-label=\"Petz game\"]').getBoundingClientRect();return{sx:screenX,sy:screenY,ow:outerWidth,oh:outerHeight,iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio,x:w.left,y:w.top,w:w.width,h:w.height};}")
            d = geo['dpr']; rect = locate_game_area(geo)
            capture = Capture(rect); capture.start()
        else:
            page.wait_for_function("()=>loadingStates.some(s=>s.text?.startsWith('Loading '))", timeout=120000)
            page.locator('[aria-label="Petz game"]+div [role=status]').screenshot(path=str(OUT / f'{runtime}-loading-line.png'))
        trace = trace_late_loading(page) if runtime == 'main' and not browser.headed else None
        traced_from = page.evaluate('performance.now()') if trace else None
        until_playing(page, errors)
        startup = page.evaluate('loadingStates')
        worker = any(w.url.split('?')[0].endswith('/petz/browser-native-application-worker.js') for w in page.workers)
        assert worker == (runtime == 'worker'), runtime
        mark = len(startup)

        def poll(expression, arg=None, timeout=240):
            end = time.monotonic() + timeout
            while time.monotonic() < end:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)
        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        moved = travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Family Room', browser.headed); wait_loading_cleared(page)
        draws = trace.stop() if trace else None
        blocked = draws_in_long_tasks(page, draws, traced_from - 1000) if trace else None
        building = [b for b in draws_in_long_tasks(page, draws, traced_from - 1000, 250) if b['text'] == 'Building Family Room…'] if trace else None
        states = page.evaluate('loadingStates'); long_tasks = page.evaluate('longTasks')
        if capture: capture.stopped.set(); capture.join()
        trip = states[mark:]
        shown = [s for s in states if s['text'] is not None]
        texts = [s['text'] for s in shown]
        # A turned ring's bounding box is larger than its 16 px layout box (up to the 22.6 px diagonal).
        out_turned = sum(1 for s in shown if s['bounds'] > 16.5)
        # "Preparing game files (file n/N, part d/t)…": byte files that travel as their converted forms are rebuilt
        # (several at once, counted together: the parts done and their total only go up).
        parts = [tuple(map(int, s['text'].split('part ')[1].rstrip(')…').split('/'))) for s in startup if (s['text'] or '').startswith('Preparing game files (')]
        assert all(a[0] <= b[0] and a[1] <= b[1] and b[0] <= b[1] for a, b in zip(parts, parts[1:])), parts
        kinds = [s['text'] for s in startup if s['text'] is not None and not s['text'].startswith(('Loading ', 'Verifying ', 'Preparing game files ('))]
        # A room wait at the first update (the room's file loaded, or its JPEG XL form rebuilt) shows the building line
        # before and after its "Loading <room>… n%" lines: the step counts once.
        kinds = [text for index, text in enumerate(kinds) if index == 0 or text != kinds[index - 1]]
        assert texts[0] == 'Loading game engine and files…' and any(t.startswith('Loading ') and ' MB (' in t for t in texts), texts
        assert kinds == ['Preparing game resources…', 'Starting native application…', 'Building Adoption Center…'], kinds
        startup_shown = [s for s in startup if s['text'] is not None]
        assert startup_shown and all(s['splash'] and not s['ring'] and s['control'] == 'toolbar.loading_indicator' and s['tip'] and not s['tip'].startswith('Loading ') for s in startup_shown), startup_shown
        assert startup[-1]['text'] is None, startup[-1]
        assert [s['text'] for s in trip] == ['Building Family Room…', None] and trip[0]['ring'] and not trip[0]['splash'] and trip[0]['animation'] == 'petz-loading-turn' and trip[0]['willChange'] == 'transform' and trip[0]['size'] == [16, 16], trip
        assert moved['area'] == 'Family Room', moved
        if building is not None:
            # The travel build: its timer waited one frame, so the ring was painted and turns on the
            # compositor while the build blocks the page's thread.
            assert building and all(b['draws'] >= max(1, 0.02 * (b['ms'] - 200)) for b in building), {'building': building, 'blocked': blocked}
        out = {'runtime': runtime, 'texts': len(texts), 'turnedWhenRecorded': out_turned, 'phases': kinds, 'travel': [s['text'] for s in trip],
               'travelShownMs': round(trip[1]['at'] - trip[0]['at']), 'travelTick': moved['tick']}
        # Long main-thread tasks while the ring was shown, with the text shown when each began.
        def text_at(at):
            current = None
            for s in states:
                if s['at'] <= at: current = s
            return current
        busy = []
        for start, duration, *_ in long_tasks:
            s = text_at(start)
            if s and s['text'] is not None and duration >= 150: busy.append({'text': s['text'], 'ms': round(duration), 'start': start, 'state': s})
        out['longTasksWhileShown'] = [{'text': b['text'], 'ms': b['ms']} for b in busy]
        if capture:
            width = capture.rect[2]; d = geo['dpr']; checked = []; saved = set()
            for b in busy:
                inside = [f for at, f in capture.frames if b['start'] + 40 < at < b['start'] + b['ms'] - 40]
                if len(inside) < 2: continue
                n = round(20 * d); rx = round((b['state']['center'][0] - b['state']['area'][0]) * d) - n // 2; ry = round((b['state']['center'][1] - b['state']['area'][1]) * d) - n // 2
                rings = [crop(f, width, rx, ry, n, n) for f in inside]
                bright = [sum(1 for i in range(0, len(r), 4) if r[i] > 200 and r[i + 1] > 200 and r[i + 2] > 200) for r in rings]
                # Control: a game-area square left of the ring (frozen while the page's thread is blocked).
                cx = max(0, rx - round(120 * d)); control = [crop(f, width, cx, ry, n, n) for f in inside]
                distinct = len(set(rings)); entry = {'text': b['text'], 'ms': b['ms'], 'captures': len(inside), 'distinctRing': distinct, 'distinctControl': len(set(control)), 'brightPixels': min(bright)}
                checked.append(entry)
                if entry['brightPixels'] == 0 and not (OUT / 'main-diagnostic-frame.png').exists(): png(OUT / 'main-diagnostic-frame.png', width, capture.rect[3], inside[0])
                if b['text'] in ('Starting native application…', 'Building Family Room…') and b['text'] not in saved:
                    # Two screen copies inside the blocked task: the ring 4x enlarged side by side, and the whole line.
                    saved.add(b['text']); tag = 'travel' if b['text'] == 'Building Family Room…' else 'startup'
                    pair = b''.join(b''.join(bytes(rings[k][(y // 4 * n + x // 4) * 4:(y // 4 * n + x // 4) * 4 + 4]) for k in (0, 1) for x in range(n * 4)) for y in range(n * 4))
                    png(OUT / f'main-{tag}-blocked-ring-pair.png', n * 8, n * 4, pair)
                    lx = max(0, rx - round(6 * d)); ly = max(0, ry - round(10 * d)); lw = min(width - lx, round(300 * d)); lh = round(40 * d)
                    png(OUT / f'main-{tag}-blocked-line.png', lw, lh, crop(inside[0], width, lx, ly, lw, lh))
            out['blockedRotation'] = checked
            assert checked, {'reason': 'no long task while the ring was shown had two screen captures', 'busy': out['longTasksWhileShown']}
            assert all(c['brightPixels'] >= 8 and c['distinctRing'] >= 2 for c in checked), checked
        if blocked is not None: out['longTasksWhileShownTraced'] = blocked
        if building is not None: out['travelBuildTraced'] = building
        page.screenshot(path=str(OUT / f'{runtime}-after-travel.png'))
        assert not errors, errors
        return out
    finally:
        context.close()


def hidden(browser, origin, runtime):
    context, page, errors = open_page(browser, origin, runtime)
    try:
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        trace = trace_late_loading(page) if runtime == 'main' else None
        traced_from = page.evaluate('performance.now()') if trace else None
        until_playing(page, errors)
        shown = [s for s in page.evaluate('loadingStates') if s['text'] is not None]
        assert shown and not any(s['ring'] for s in shown) and all(s['control'] == 'toolbar.loading_indicator' for s in shown), shown
        assert shown[-1]['text'] == 'Building Adoption Center…', shown
        assert page.evaluate("()=>document.querySelector('.petz-loading-indicator').hidden")
        out = {'texts': len(shown), 'ringShown': 0}
        if trace:
            # Control: with the ring hidden the same startup steps draw (almost) no compositor frames.
            control = draws_in_long_tasks(page, trace.stop(), traced_from - 1000)
            steps = [b for b in control if b['text'] in ('Preparing game resources…', 'Starting native application…', 'Building Adoption Center…')]
            assert steps and all(b['draws'] <= 2 for b in steps), control
            out['longTasksWhileShownTracedWithoutRing'] = control
        return out
    finally:
        context.close()


def error_building(browser, origin, runtime):
    context, page, errors = open_page(browser, origin, runtime, init='window.failOnBuilding=true;')
    try:
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        page.wait_for_function("()=>entryModule.applicationSession.snapshot().phase==='failed'", timeout=400000)
        states = page.evaluate('loadingStates'); at = next(i for i, s in enumerate(states) if (s['text'] or '').startswith('Building '))
        assert states[at]['splash'] and len(states) == at + 2 and states[at + 1]['text'] is None, states[at:]
        assert page.evaluate("()=>{const p=document.querySelector('[aria-label=\"Petz game\"]+div [role=status]');return p.hidden&&!document.querySelector('[aria-label=\"Game error report\"]').hidden;}")
        page.screenshot(path=str(OUT / f'{runtime}-error.png'))
        return {'failedAt': states[at]['text'], 'after': states[at + 1:]}
    finally:
        context.close()


def error_loading(browser, origin, runtime):
    context, page, errors = open_page(browser, origin, runtime, reduced=True)
    aborted = []
    def abort(route):
        # The loader tries a failed transfer three times (web/petz/native-application-loader.js): the same file fails each time.
        if not aborted or route.request.url == aborted[0]: aborted.append(route.request.url); route.abort(); return
        route.continue_()
    try:
        context.route(lambda url: '/native-application/' in url and not url.endswith('manifest.json'), abort)
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        page.wait_for_function("()=>entryModule.applicationSession.snapshot().phase==='failed'", timeout=200000)
        states = page.evaluate('loadingStates')
        shown = [s for s in states if s['text'] is not None]
        assert shown and all(s['splash'] for s in shown) and shown[0]['fillAnimation'] == 'petz-loading-pulse', shown
        assert states[-1]['text'] is None and page.evaluate("()=>entryModule.applicationSession.snapshot().loading") is None, states[-1]
        return {'aborted': aborted[0].rsplit('/', 1)[-1] if aborted else None, 'reducedMotionAnimation': shown[0]['fillAnimation'], 'texts': [s['text'] for s in shown][-2:], 'error': page.evaluate(PAGE)['error']}
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--scenario', action='append', choices=['phases', 'hidden', 'error-building', 'error-loading'])
    parser.add_argument('--repeat', type=int, default=1, help='runs of the phases scenario')
    parser.add_argument('--screen-capture', action='store_true', help='main runtime only; opens a VISIBLE browser window (owner consent required)')
    args = parser.parse_args(); OUT.mkdir(parents=True, exist_ok=True)
    assets = load_project_assets(); servers = []
    def serve(hidden_keys):
        base = handler_for(assets, runtime_config={'hidden': hidden_keys, 'disabled': [], 'skipPregame': True})
        class Handler(base):
            def log_message(self, *a): pass
        server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start(); servers.append(server)
        return f'http://127.0.0.1:{server.server_port}'
    plain, without_ring = serve([]), serve(['toolbar.loading_indicator'])
    scenarios = args.scenario or ['phases', 'hidden', 'error-building', 'error-loading']
    scenarios = [x for name in scenarios for x in ([name] * args.repeat if name == 'phases' else [name])]
    try:
        if args.screen_capture: ctypes.windll.user32.SetProcessDPIAware()
        with sync_playwright() as p:
            results = {}
            for name in scenarios:
                headed = args.screen_capture and args.runtime == 'main' and name == 'phases'
                browser = p.chromium.launch(channel='msedge', headless=not headed, args=['--window-position=0,0', '--window-size=1200,1000'] if headed else [])
                browser.headed = headed
                try:
                    run = {'phases': phases, 'hidden': hidden, 'error-building': error_building, 'error-loading': error_loading}[name]
                    results[name] = run(browser, without_ring if name == 'hidden' else plain, args.runtime)
                    print(json.dumps({name: results[name]}), flush=True)
                finally:
                    browser.close()
        print(f'Loading indicator ({args.runtime} runtime): {", ".join(scenarios)} passed.')
    finally:
        for server in servers: server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
