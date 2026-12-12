"""Help > Report a Bug... on the production page in a running game, --runtime main|worker.

Own servers on free ports (PETZ_SKIP_PREGAME, a fresh browser profile each: the game starts in the Adoption Center):
reports on (picture and saved data attachments on), reports off, and reports off with the row's deployment key
(menu.help.report_a_bug) hidden, then disabled. Nothing else differs from the production defaults.
1. Reports on, 1200x900. With the game window focused, Q reaches the game's key state (the check can see a key).
   Help > Report a Bug... opens the dialog over the game, which keeps updating.
2. Typing letters (Q among them), Space, Enter, arrows and Backspace into the answers reaches no listener on the
   document (where the game's input owners listen), leaves no Q in the game's key state and opens no game dialog.
3. The report shown: its first line, a BUG- code, the kind, room and local time lines, the answers, then the crash
   report's content (runtime, capabilities, browser and device, game state, recent actions). Copy puts the same text
   on the clipboard; Download report (.log) saves it as petz-bug-<code>.log.
4. The picture preview, the saved game ZIP's measured size, both ticked; Send report: 201, the receipt
   <time>-BUG-<code>-<hex> in the thank-you sentence, Send then disabled; the stored .log, .png and .zip read back.
5. Phone sizes 390x844 and 844x390: the menu row and the dialog's targets are at least 44 pixels, the dialog lies inside
   the screen, the answers use 16-pixel text, and with a field focused a viewport shortened by an on-screen keyboard's
   height keeps the dialog and the field in view.
6. Reports off: no Send and no attachments, the sentence on pasting the report; Copy and Download work, nothing posts.
7. The deployment key hidden: no row. Disabled: the row is shown disabled and opens nothing.
Evidence and screenshots go to --out (a new folder).
"""
import argparse, base64, io, json, re, subprocess, sys, tempfile, threading, time, traceback, zipfile
from dataclasses import replace
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from playwright.sync_api import sync_playwright
from server.shared.crash_reports import CrashReportConfig
from server.petz.import_assets import load_project_assets
from server.shared.server import PetzHTTPServer, handler_for
from tests.petz.check_browser_native_pig_bunny_appearance import start
from tests.petz.check_browser_mobile_file_transfer import PHOTO, SEED
from tests.petz.native_application_context import native

DIALOG = 'dialog[data-bug-report]'
CLIENT = '[data-native-window-class] > [role=menubar] + div'
KEY_STATE = "R=>[0x51,0x20,0x25,0x27,0x0d].map(k=>R.owners.input.hostServices.getAsyncKeyState(k))"  # Q, Space, Left, Right, Enter
TICK = '()=>entryModule.applicationSession.snapshot().application.tick'
# The note a server without reports shows, as the catalog words it.
OFF_NOTE = json.loads((ROOT / 'web' / 'content' / 'ui-en.json').read_text(encoding='utf-8'))['bugReport.uploadsOff']
HAPPENED = 'Quietly the dog ran through the wall\nand the game kept going'
LAYOUT = """d=>{const v={w:innerWidth,h:innerHeight},r=d.getBoundingClientRect(),shown=e=>!e.hidden&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height>0;
 const box=e=>{const b=e.getBoundingClientRect();return{text:(e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,40),w:Math.round(b.width*10)/10,h:Math.round(b.height*10)/10};};
 return{viewport:v,rect:[r.left,r.top,r.right,r.bottom],overflow:[d.scrollWidth,d.clientWidth],font:getComputedStyle(d).fontSize,
  buttons:[...d.querySelectorAll('button')].filter(shown).map(box),choices:[...d.querySelectorAll('label.petz-bug-choice')].filter(shown).map(box),summary:box(d.querySelector('summary')),
  answers:[...d.querySelectorAll('[data-bug-answer]')].map(e=>getComputedStyle(e).fontSize)};}"""
IN_VIEW = """d=>{const f=document.activeElement,r=f.getBoundingClientRect(),b=d.getBoundingClientRect();return{field:f.dataset.bugAnswer??null,rect:[r.top,r.bottom],dialog:[b.top,b.bottom],height:innerHeight,
 visible:r.top>=Math.max(0,b.top)-1&&r.bottom<=Math.min(innerHeight,b.bottom)+1};}"""


def serve(store, uploads, directory, hidden=(), disabled=()):
    config = replace(CrashReportConfig(), enabled=uploads, directory=directory, screenshot_enabled=True, saved_data_enabled=True, per_ip=20, per_minute=120)
    base = handler_for(store, runtime_config={'hidden': list(hidden), 'disabled': list(disabled), 'skipPregame': True}, crash_report_config=config)
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f'http://127.0.0.1:{server.server_port}'


def context_for(browser, origin):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}, accept_downloads=True, has_touch=True)
    context.grant_permissions(['clipboard-read', 'clipboard-write'], origin=origin)
    return context


def help_rows(page):
    bar = page.get_by_role('menubar')
    bar.get_by_role('menuitem', name='Help', exact=True).click()
    return bar.get_by_role('menu').evaluate("p=>[...p.children].map(n=>n.tagName==='HR'?'-':n.textContent)")


def open_dialog(page, phone=False):
    bar = page.get_by_role('menubar')
    bar.get_by_role('menuitem', name='Help', exact=True).click()
    row = bar.get_by_role('menuitem', name='Report a Bug...', exact=True)
    height = row.evaluate('e=>e.getBoundingClientRect().height')
    if phone: assert height >= 44 - .5, ('menu row', height)
    row.click()
    dialog = page.locator(DIALOG)
    dialog.wait_for(state='visible', timeout=30000)
    assert dialog.evaluate("d=>d.matches(':modal')&&d.classList.contains('nd-window')&&d.classList.contains('nd-frame3')&&d.querySelector('.nd-caption')!==null"), 'a classic modal dialog'
    return dialog, height


def wait_tick(page, after, timeout=30):
    until = time.monotonic() + timeout
    while page.evaluate(TICK) <= after:
        assert time.monotonic() < until, 'the game did not update'
        page.wait_for_timeout(50)


def copy_and_download(page, dialog, out, name):
    dialog.get_by_role('button', name='Copy report', exact=True).click()
    dialog.get_by_text('Copied.', exact=True).wait_for()
    text = dialog.locator('textarea[aria-label="Bug report"]').input_value()
    copied = page.evaluate('navigator.clipboard.readText()').replace('\r\n', '\n')
    assert copied == text, 'the clipboard holds the report shown'
    with page.expect_download() as pending:
        dialog.get_by_role('button', name='Download report (.log)', exact=True).click()
    download = pending.value
    code = re.search(r'\nCode: (BUG-[0-9A-F]{8})\n', text).group(1)
    assert download.suggested_filename == f'petz-bug-{code}.log', download.suggested_filename
    download.save_as(out / name)
    assert (out / name).read_text('utf-8') == text, 'the download holds the report shown'
    return text, code


def phone(page, out, e, label):
    """The dialog at phone sizes, and with a viewport shortened by an on-screen keyboard."""
    rows = []
    for width, height, keyboard in [(390, 844, 336), (844, 390, 200)]:
        page.set_viewport_size({'width': width, 'height': height}); page.wait_for_timeout(300)
        dialog, row = open_dialog(page, phone=True)
        page.wait_for_timeout(200)
        layout = dialog.evaluate(LAYOUT); layout['menuRow'] = row
        left, top, right, bottom = layout['rect']
        assert left >= 0 and top >= 0 and right <= width + .5 and bottom <= height + .5, layout
        assert layout['overflow'][0] <= layout['overflow'][1] + 1, layout
        assert all(b['h'] >= 44 - .5 for b in layout['buttons']) and all(c['h'] >= 44 - .5 for c in layout['choices']) and layout['summary']['h'] >= 44 - .5, layout
        close_box = [b for b in layout['buttons'] if b['text'] == 'Close window']
        assert close_box and close_box[0]['w'] >= 44 - .5 and close_box[0]['h'] >= 44 - .5, layout
        assert all(float(size[:-2]) >= 16 for size in layout['answers']), layout
        page.screenshot(path=str(out / f'{label}-{width}x{height}.png'))
        typed = {}
        for field in ('happened', 'steps'):
            answer = dialog.locator(f'[data-bug-answer={field}]')
            answer.focus(); page.keyboard.type('Phone ' + field)
            page.set_viewport_size({'width': width, 'height': height - keyboard}); page.wait_for_timeout(400)
            seen = dialog.evaluate(IN_VIEW); b = dialog.evaluate('d=>{const r=d.getBoundingClientRect();return[r.top,r.bottom];}')
            assert seen['field'] == field and seen['visible'] and b[0] >= -.5 and b[1] <= height - keyboard + .5, (field, seen, b)
            typed[field] = seen
            page.screenshot(path=str(out / f'{label}-{width}x{height - keyboard}-{field}.png'))
            page.set_viewport_size({'width': width, 'height': height}); page.wait_for_timeout(300)
        layout['keyboard'] = {'height': keyboard, **typed}
        dialog.get_by_role('button', name='Cancel', exact=True).click()
        dialog.wait_for(state='detached', timeout=10000)
        rows.append(layout)
    page.set_viewport_size({'width': 1200, 'height': 900}); page.wait_for_timeout(300)
    e[label] = rows


def reports_on(browser, store, runtime, out, e):
    directory = Path(tempfile.mkdtemp(prefix='petz-bug-reports-')) / 'reports'
    server, origin = serve(store, True, directory)
    context = context_for(browser, origin); posts = []
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        page.on('request', lambda r: posts.append(r.post_data) if r.method == 'POST' and r.url.endswith('/api/crash-reports') else None)
        page.evaluate(SEED, list(PHOTO))
        config = page.evaluate("()=>fetch('/api/runtime-config').then(r=>r.json())")
        assert config['crashReports']['enabled'] is True and config['crashReports']['screenshotEnabled'] is True
        # The probe: a key reaches the game's key state while the game window has the keyboard.
        page.locator(CLIENT).focus(); page.keyboard.press('KeyQ'); page.wait_for_timeout(200)
        e['keyProbe'] = native(page, KEY_STATE)
        assert e['keyProbe'][0] & 1, ('the probe must see Q pressed in the game', e['keyProbe'])
        dialog, _ = open_dialog(page)
        opened = page.evaluate(TICK)
        assert page.evaluate("()=>document.activeElement?.dataset.bugAnswer") == 'happened'
        page.evaluate("()=>{window.__documentKeys=[];for(const type of ['keydown','keyup','keypress'])document.addEventListener(type,e=>window.__documentKeys.push(type+':'+e.code));}")
        # Typing keys the game acts on (Space takes a photo; arrows drive the Red Toy Car; Q is the probe).
        page.keyboard.type('Quietly the dog ran'); page.keyboard.press('ArrowLeft'); page.keyboard.press('ArrowRight'); page.keyboard.type(' throughx')
        page.keyboard.press('Backspace'); page.keyboard.type(' the wall'); page.keyboard.press('Enter'); page.keyboard.type('and the game kept going')
        dialog.locator('[data-bug-answer=expected]').click(); page.keyboard.type('The dog stops at the wall')
        dialog.locator('[data-bug-answer=steps]').click(); page.keyboard.type('1. Adopt a dog'); page.keyboard.press('Enter'); page.keyboard.type('2. Q W E A S D')
        page.wait_for_timeout(300)
        e['documentKeys'] = page.evaluate('()=>window.__documentKeys')
        assert e['documentKeys'] == [], e['documentKeys']
        e['keyStateAfterTyping'] = native(page, KEY_STATE)
        assert e['keyStateAfterTyping'][0] == 0, ('Q reached the game', e['keyStateAfterTyping'])
        assert dialog.locator('[data-bug-answer=happened]').input_value() == HAPPENED
        assert page.locator('[data-native-dialog-id="135"]').count() == 0, 'Space must not take a photo'
        wait_tick(page, opened); e['ticks'] = {'opened': opened, 'afterTyping': page.evaluate(TICK)}
        # The report shown, copied and downloaded.
        text, code = copy_and_download(page, dialog, out, 'download-on.log')
        assert text.startswith(f'Petz Reframed bug report\nCode: {code}\nTime: '), text[:200]
        for part in ['\nKind: bug report written by the player; the game did not stop\n', '\nRoom: Adoption Center\n',
                     '\n\nWhat happened:\n  Quietly the dog ran through the wall\n  and the game kept going\n',
                     '\n\nWhat the player expected:\n  The dog stops at the wall\n', '\n\nSteps to make it happen again:\n  1. Adopt a dog\n  2. Q W E A S D\n',
                     '\nPhase: playing\n', f'\nRuntime: {runtime}\n', '\nBuild: ' + config['buildId'] + '\n', '\nTick: ',
                     '\nBrowser viewport: 1200 x 900\n', '\nuserAgent: ', '\ncapabilities: runtime=', '\ncrossOriginIsolated: true\n', '\nAction: run', '\nAction: pointer']:
            assert part in text, part
        assert re.search(r'\nLocal time: \d{4}-\d{2}-\d{2} \d{2}:\d{2} \(UTC[+-]\d{2}:\d{2}\)\n', text), text[:400]
        assert '\nError:' not in text and '\nStack:' not in text and '\nScene:' not in text
        assert len(text.encode('utf-8')) <= 30000
        assert not posts, 'nothing is sent before Send report'
        # The attachments: the picture as the dialog opened, the measured saved game ZIP; both start unticked.
        picture, saved = dialog.locator('input[data-bug-attachment=screenshot]'), dialog.locator('input[data-bug-attachment=savedData]')
        assert not picture.is_checked() and not saved.is_checked()
        e['preview'] = dialog.locator('canvas.petz-bug-preview').evaluate("c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let lit=0;for(let i=3;i<d.length;i+=4)if(d[i])lit++;return{width:c.width,height:c.height,lit};}")
        assert e['preview']['width'] > 0 and e['preview']['lit'] > 0, e['preview']
        size = saved.locator('xpath=..')
        page.wait_for_function("e=>/\\(ZIP, \\d+(\\.\\d)? [KM]B\\)$/.test(e.textContent)", arg=size.element_handle(), timeout=30000)
        e['savedDataLabel'] = size.text_content()
        picture.check(); saved.check()
        page.screenshot(path=str(out / 'dialog-on-1200x900.png'))
        with page.expect_response(lambda r: r.request.method == 'POST' and r.url.endswith('/api/crash-reports')) as pending:
            dialog.get_by_role('button', name='Send report', exact=True).click()
        response = pending.value; assert response.status == 201, response.text()
        receipt = response.json()['id']
        assert re.fullmatch(r'\d{8}T\d{6}\.\d{6}Z-' + code + r'-[0-9a-f]{24}', receipt), receipt
        dialog.get_by_text('Thank you. Your bug report was received. Reference: ' + receipt, exact=True).wait_for()
        assert dialog.get_by_role('button', name='Send report', exact=True).is_disabled()
        # Sent: Cancel goes (nothing is left to cancel) and the caption's close box closes the dialog.
        assert dialog.get_by_role('button', name='Copy report', exact=True).is_enabled() and dialog.get_by_role('button', name='Cancel', exact=True).count() == 0
        assert len(posts) == 1
        payload = json.loads(posts[0]); assert set(payload) == {'code', 'report', 'attachments'} and payload['code'] == code and payload['report'] == text
        png, archive = (base64.b64decode(payload['attachments'][k]) for k in ('screenshot', 'savedData'))
        stored = directory / receipt
        assert (stored / (receipt + '.log')).read_text('utf-8').startswith(text + '\n\nServer receipt: ' + receipt + '\n')
        assert (stored / (receipt + '.png')).read_bytes() == png and (stored / (receipt + '.zip')).read_bytes() == archive
        with zipfile.ZipFile(io.BytesIO(archive)) as z:
            names = z.namelist(); assert 'Settings/storage.json' in names and z.read('Photos/petz0.bmp') == PHOTO, names
        shown = re.search(r'\(ZIP, (\d+(?:\.\d)?) ([KM]B)\)', e['savedDataLabel'])
        expected = str(max(1, -(-len(archive) // 1024))) if shown.group(2) == 'KB' else f'{len(archive) / 1048576:.1f}'
        assert shown.group(1) == expected, (e['savedDataLabel'], len(archive))
        (out / 'server-report.log').write_text((stored / (receipt + '.log')).read_text('utf-8'), encoding='utf-8')
        e['sent'] = {'receipt': receipt, 'code': code, 'reportBytes': len(text.encode('utf-8')), 'pngBytes': len(png), 'zipBytes': len(archive), 'zipNames': names}
        dialog.get_by_role('button', name='Close window', exact=True).click(); dialog.wait_for(state='detached', timeout=10000)
        assert page.evaluate("()=>document.activeElement?.closest('[role=menubar]')!==null"), 'the keyboard goes back to the menu bar'
        wait_tick(page, e['ticks']['afterTyping'])
        phone(page, out, e, 'phone-on')
        assert len(posts) == 1 and not errors, (posts, errors)
        e['phaseAfter'] = page.evaluate('()=>entryModule.applicationSession.snapshot().phase')
        assert e['phaseAfter'] == 'playing'
    finally:
        context.close(); server.shutdown(); server.server_close()


def reports_off(browser, store, runtime, out, e):
    server, origin = serve(store, False, Path(tempfile.mkdtemp(prefix='petz-bug-off-')) / 'reports')
    context = context_for(browser, origin); posts = []
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        page.on('request', lambda r: posts.append(r.url) if r.method == 'POST' else None)
        assert 'crashReports' not in page.evaluate("()=>fetch('/api/runtime-config').then(r=>r.json())")
        dialog, _ = open_dialog(page)
        assert dialog.get_by_role('button', name='Send report', exact=True).count() == 0, 'no Send without uploads'
        assert dialog.locator('input[type=checkbox]').count() == 0, 'no attachments without uploads'
        dialog.get_by_text(OFF_NOTE, exact=True).wait_for()
        dialog.get_by_role('button', name='Copy report', exact=True).click()
        warning = dialog.locator('.petz-bug-field [role=alert]')
        warning.wait_for()
        assert warning.inner_text() == 'Please say what happened first.'
        assert dialog.locator('.petz-crash-actions:last-child').count() == 1
        assert page.evaluate("()=>document.activeElement?.dataset.bugAnswer") == 'happened'
        page.keyboard.type('Sound stopped in the Adoption Center')
        assert warning.text_content() == ''
        text, code = copy_and_download(page, dialog, out, 'download-off.log')
        assert '\nWhat happened:\n  Sound stopped in the Adoption Center\n' in text
        page.screenshot(path=str(out / 'dialog-off-1200x900.png'))
        page.keyboard.press('Escape'); dialog.wait_for(state='detached', timeout=10000)
        phone(page, out, e, 'phone-off')
        assert not posts and not errors, (posts, errors)
        e['reportsOff'] = {'code': code, 'note': OFF_NOTE}
    finally:
        context.close(); server.shutdown(); server.server_close()


def policy(browser, store, runtime, out, e):
    for mode in ('hidden', 'disabled'):
        keys = {mode: ['menu.help.report_a_bug']}
        server, origin = serve(store, False, Path(tempfile.mkdtemp(prefix='petz-bug-policy-')) / 'reports', **keys)
        context = context_for(browser, origin)
        try:
            page, errors, poll, tick = start(context, origin, runtime)
            rows = help_rows(page)
            if mode == 'hidden':
                assert 'Report a Bug...' not in rows and rows[0] == 'Help...', rows
            else:
                row = page.get_by_role('menubar').get_by_role('menuitem', name='Report a Bug...', exact=True)
                assert rows[:2] == ['Help...', 'Report a Bug...'] and row.is_disabled(), rows
                row.evaluate("b=>b.dispatchEvent(new MouseEvent('click',{bubbles:true}))"); page.wait_for_timeout(800)
                assert page.locator(DIALOG).count() == 0, 'a disabled row opens nothing'
            page.keyboard.press('Escape')
            assert not errors, errors
            e['policy' + mode.title()] = rows
        finally:
            context.close(); server.shutdown(); server.server_close()


def run(runtime, out):
    e = {'runtime': runtime}
    def record(): (out / 'evidence.json').write_text(json.dumps(e, indent=2, default=str), encoding='utf-8')
    try:
        store = load_project_assets()
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu'])
            try:
                reports_on(browser, store, runtime, out, e); record()
                reports_off(browser, store, runtime, out, e); record()
                policy(browser, store, runtime, out, e)
            finally:
                browser.close()
        e['status'] = 'passed'; record()
        print(json.dumps({'status': 'passed', 'runtime': runtime, 'receipt': e['sent']['receipt']}), flush=True)
    except BaseException as error:
        e.update(status='failed', error=repr(error), traceback=traceback.format_exc()); record()
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--child', action='store_true', help=argparse.SUPPRESS)
    a = parser.parse_args()
    if a.child:
        run(a.runtime, a.out); return
    assert not a.out.exists(), 'fresh output only'
    a.out.mkdir(parents=True)
    begun = time.monotonic(); timed = False
    with (a.out / 'run.log').open('w', encoding='utf-8') as log:
        child = subprocess.Popen([sys.executable, '-X', 'utf8', '-u', str(Path(__file__).resolve()), *sys.argv[1:], '--child'], cwd=ROOT, stdout=log, stderr=subprocess.STDOUT)
        print(json.dumps({'pid': child.pid, 'runtime': a.runtime, 'out': str(a.out)}), flush=True)
        try: code = child.wait(timeout=900)
        except subprocess.TimeoutExpired:
            timed = True; subprocess.run(['taskkill', '/PID', str(child.pid), '/T', '/F'], capture_output=True); code = child.wait(timeout=30)
    terminal = {'exitCode': code, 'watchdog': timed, 'elapsedSeconds': round(time.monotonic() - begun, 1)}
    (a.out / 'terminal.json').write_text(json.dumps(terminal, indent=2), encoding='utf-8'); print(json.dumps(terminal))
    raise SystemExit(code or int(timed))


if __name__ == '__main__':
    main()
