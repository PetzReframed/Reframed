"""The backup reminder (web/shared/browser-backup-reminder.js) on the production page, opened by Debug Options.

Its own server on a free port (skipPregame: a fresh profile in the Adoption Center, no pet needed), Edge headless at
1200x900 with a mouse, --runtime main|worker (default worker). Every text is read by its key from ui-en.json.

- Options > Debug Options... > "Show backup reminder now" closes Debug Options and opens the reminder: one window,
  titled "Backup reminder", with the reminder sentence, "Remind me again in:" and its drop-down (15 minutes, 30 minutes,
  1 hour to 6 hours; 1 hour chosen in a fresh profile), "Don't show this again" unticked, Download, and the caption's X.
  No other button.
- It is in the middle of the shown game area, is not modal, and a point of the game beside it is the game's (the
  reminder's holder takes no press). The game's tick goes on while it is open.
- Its caption moves it (a drag by 120, 80), and it stays inside the game area.
- Asked for again while it is open (Debug Options once more), there is still one window, where it was moved to.
- A changed choice (30 minutes) is kept at once (petz-port.backup-reminder-interval) and is the one chosen after the
  page is reloaded.
- Download downloads a Reframed backup ZIP (backup.json in it) in the press and closes the window; a second press is
  made only if the window asks for it (the press's activation ran out while the backup was made).
- General Options' "Backup reminders" is ticked; "Don't show this again" and X untick it (petz-port.backup-reminders is
  "false"), also in the worker runtime, where General Options lives in the worker. Debug Options still opens the
  reminder then. Ticking the box in General Options turns the reminders on again at once, and the window's X keeps it
  (the window has no OK button).
- The countdown is kept and carries on while the game is closed: the first start writes its stamp
  (petz-backup-reminder.started, the time of day); closing the window writes it anew; a reload does not move it. With
  the stamp made two hours old (the chosen time being 30 minutes) and the page reloaded, no reminder is open when the
  game reaches play nor ten seconds later, and one opens by itself within the settled minute and the next look; the
  stamp is still the old one then, and closing the window writes the present time. This step waits about a minute.

Not covered here: a whole chosen length passing in real time (tests/shared/browser-backup-reminder.test.mjs runs the
countdown on an injected time of day); phones (the phone layout arranges the window as it arranges the other panels).
Evidence (evidence.json) and screenshots go to --out/<runtime> (default local/backup-reminder)."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
import argparse, io, json, re, threading, time, traceback, zipfile
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, menu, open_general, close_general, control, DIALOG
from tests.petz.native_application_context import application_worker

UI = json.loads((ROOT / 'web' / 'content' / 'ui-en.json').read_text(encoding='utf-8'))
HOLDER = '[data-browser-options="backup-reminder"]'
WINDOW = HOLDER + ' [role=dialog]'
DEBUG = '[data-browser-options="debug"] [role=dialog]'
PLAYING = "()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}"
INTERVAL_KEY, SWITCH_KEY, STARTED_KEY = 'petz-port.backup-reminder-interval', 'petz-port.backup-reminders', 'petz-backup-reminder.started'
SETTLE_MS = 60000  # BACKUP_REMINDER_SETTLE_MS: how long a game plays before a reminder that was due at its start opens
NAME = re.compile(r'^petz-player-backup-\d{8}T\d{6}\.\d{3}Z\.zip$')
count = lambda key, n: UI[key]['one' if n == 1 else 'other'].replace('{count}', str(n))
LENGTHS = [['15', count('backup.reminder.minutes', 15)], ['30', count('backup.reminder.minutes', 30)]] + [[str(60 * n), count('backup.reminder.hours', n)] for n in range(1, 7)]
# What the window is and where: its parts, its rectangle and the shown game area's (the game view), and what a press
# beside it would reach (a point of the game area 40 pixels in from its left edge, level with the window's middle).
LOOK = """([holder,win])=>{const h=document.querySelector(holder),d=document.querySelector(win),box=e=>{const r=e.getBoundingClientRect();return{left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
 const view=document.querySelector('[data-game-view]'),g=box(view),w=box(d),select=d.querySelector('select'),never=d.querySelector('input[type=checkbox]'),beside=document.elementFromPoint(g.left+40,w.top+w.height/2);
 return{holders:document.querySelectorAll(holder).length,title:d.querySelector('.nd-caption').textContent,label:d.getAttribute('aria-label'),modal:d.getAttribute('aria-modal'),holderPress:getComputedStyle(h).pointerEvents,windowPress:getComputedStyle(d).pointerEvents,
  texts:[...d.querySelectorAll('p')].map(p=>p.textContent),again:select.closest('label').querySelector('span').textContent,options:[...select.options].map(o=>[o.value,o.textContent]),chosen:select.value,
  never:never.closest('label').textContent,ticked:never.checked,buttons:[...d.querySelectorAll('button')].map(b=>[b.className,b.getAttribute('aria-label')??b.textContent,b.disabled]),
  game:g,window:w,offCentre:[w.left+w.width/2-(g.left+g.width/2),w.top+w.height/2-(g.top+g.height/2)],besideIsGame:Boolean(beside)&&!h.contains(beside)&&view.contains(beside),translate:d.style.translate};}"""
# Download has been answered: the window is gone (a download started), or Download can be pressed again and the status line says something.
ANSWERED = """([holder,name])=>{const d=document.querySelector(holder);if(!d)return true;const b=[...d.querySelectorAll('button.nd-push')].find(x=>x.textContent===name);return Boolean(b)&&!b.disabled&&d.querySelector('[role=status]').textContent!=='';}"""
STORED = "keys=>keys.map(key=>localStorage.getItem(key))"


def serve():
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def look(page):
    return page.evaluate(LOOK, [HOLDER, WINDOW])


def open_reminder(page):
    """Options > Debug Options... > Show backup reminder now: Debug Options closes and the reminder is shown."""
    menu(page, r'^Debug Options')
    panel = page.locator(DEBUG); panel.wait_for(state='visible', timeout=60000)
    panel.get_by_role('button', name=UI['debug.backupReminder'], exact=True).click()
    panel.wait_for(state='detached', timeout=15000)
    page.locator(WINDOW).wait_for(state='visible', timeout=15000)


def close_reminder(page):
    page.locator(WINDOW + ' .nd-close').click(); page.locator(HOLDER).wait_for(state='detached', timeout=15000)


def reminders_box(page):
    """General Options' Backup reminders box, with the dialog open (a worker runtime's DOM writes arrive a moment later)."""
    open_general(page)
    box = page.locator(f'{DIALOG} [data-port-general-options] input[aria-label="{UI["general.backupReminders"]}"]')
    box.wait_for(state='visible', timeout=60000)
    return box


def settled(page, box, want):
    for _ in range(150):
        if box.is_checked() == want: return True
        page.wait_for_timeout(100)
    return False


def run(browser, origin, runtime, out, result):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}, accept_downloads=True)
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        assert page.evaluate(STORED, [INTERVAL_KEY, SWITCH_KEY]) == [None, None], 'a fresh profile has neither key'
        assert page.locator(HOLDER).count() == 0, 'no reminder at the start'
        # The first start ever wrote the countdown's stamp: the time of day, a moment ago.
        first_stamp = page.evaluate("key=>[localStorage.getItem(key),Date.now()]", STARTED_KEY); result['firstStamp'] = first_stamp
        assert first_stamp[0] and first_stamp[0].isdigit() and 0 <= first_stamp[1] - int(first_stamp[0]) < 600000, first_stamp

        # Opened by Debug Options: its parts, its place, and the game beside it.
        open_reminder(page); first = look(page); result['opened'] = first; page.screenshot(path=str(out / 'opened.png'))
        assert first['holders'] == 1 and page.locator(DEBUG).count() == 0, first
        assert first['title'] == UI['backup.reminder.title'] and first['label'] == UI['backup.reminder.title'], first
        assert first['texts'][0] == UI['backup.reminder'] and first['texts'][-1] == '', first['texts']
        assert first['again'] == UI['backup.reminder.again'] and first['options'] == LENGTHS and first['chosen'] == '60', first
        assert first['never'] == UI['backup.reminder.never'] and first['ticked'] is False, first
        assert first['buttons'] == [['nd-close', UI['transfer.close'], False], ['nd-push', UI['transfer.download'], False]], first['buttons']
        assert first['modal'] is None and first['holderPress'] == 'none' and first['windowPress'] == 'auto' and first['besideIsGame'], first
        assert all(abs(n) <= 1 for n in first['offCentre']), ('not in the middle of the game area', first['offCentre'], first['window'], first['game'])

        # The game goes on under it.
        before = tick(); poll("t=>entryModule.applicationSession.snapshot().application.tick>=t+20", before, timeout=60)
        result['ticks'] = [before, tick()]; assert page.locator(HOLDER).count() == 1

        # Its caption moves it; it stays in the game area.
        caption = page.locator(WINDOW + ' .nd-caption'); b = caption.bounding_box(); sx, sy = b['x'] + 24, b['y'] + b['height'] / 2
        page.mouse.move(sx, sy); page.mouse.down()
        for i in range(1, 6): page.mouse.move(sx + 120 * i / 5, sy + 80 * i / 5)
        page.mouse.up(); page.wait_for_timeout(250)
        moved = look(page); result['moved'] = moved; page.screenshot(path=str(out / 'moved.png'))
        shift = [moved['window']['left'] - first['window']['left'], moved['window']['top'] - first['window']['top']]
        assert abs(shift[0] - 120) <= 2 and abs(shift[1] - 80) <= 2, ('the caption did not move the window', shift)
        g, w = moved['game'], moved['window']
        assert w['left'] >= g['left'] - 1 and w['top'] >= g['top'] - 1 and w['right'] <= g['right'] + 1 and w['bottom'] <= g['bottom'] + 1, (w, g)

        # Asked for again while it is open: still one, where it was.
        menu(page, r'^Debug Options'); panel = page.locator(DEBUG); panel.wait_for(state='visible', timeout=60000)
        panel.get_by_role('button', name=UI['debug.backupReminder'], exact=True).click(); panel.wait_for(state='detached', timeout=15000)
        again = look(page); assert again['holders'] == 1 and again['translate'] == moved['translate'] != '', (again['holders'], again['translate'], moved['translate'])

        # A changed choice is kept at once, and chosen after a reload.
        page.locator(WINDOW + ' select').select_option('30')
        assert page.evaluate(STORED, [INTERVAL_KEY, SWITCH_KEY]) == ['30', None], page.evaluate(STORED, [INTERVAL_KEY, SWITCH_KEY])
        close_reminder(page); assert page.evaluate(STORED, [SWITCH_KEY]) == [None], 'closing it unticked changes no setting'
        closed_stamp = page.evaluate(STORED, [STARTED_KEY])[0]
        assert int(closed_stamp) >= int(first_stamp[0]), ('closing the window starts the countdown there', first_stamp, closed_stamp)
        page.reload(); page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}"); poll(PLAYING)
        assert page.locator(HOLDER).count() == 0
        assert page.evaluate(STORED, [STARTED_KEY]) == [closed_stamp], 'a start moves no stamp: the countdown carries on'
        open_reminder(page); kept = look(page); result['afterReload'] = {'chosen': kept['chosen'], 'offCentre': kept['offCentre']}
        assert kept['chosen'] == '30' and all(abs(n) <= 1 for n in kept['offCentre']), kept

        # Download: a backup ZIP in the press, and the window closes.
        get = page.locator(WINDOW).get_by_role('button', name=UI['transfer.download'], exact=True); presses = 1
        with page.expect_download(timeout=120000) as pending:
            get.click(); page.wait_for_function(ANSWERED, arg=[HOLDER, UI['transfer.download']], timeout=120000)
            if page.locator(HOLDER).count():
                said = page.locator(WINDOW + ' [role=status]').inner_text()
                assert said == UI['transfer.ready'], ('Download neither started nor asked for a second press', said)
                presses = 2; get.click()
        download = pending.value; data = Path(download.path()).read_bytes()
        page.locator(HOLDER).wait_for(state='detached', timeout=15000)
        with zipfile.ZipFile(io.BytesIO(data)) as archive: members = archive.namelist(); manifest = json.loads(archive.read('backup.json'))
        result['download'] = {'name': download.suggested_filename, 'bytes': len(data), 'members': len(members), 'presses': presses, 'format': manifest.get('format')}
        assert NAME.match(download.suggested_filename) and 'backup.json' in members, result['download']
        page.screenshot(path=str(out / 'downloaded.png'))

        # "Don't show this again" and X untick General Options' Backup reminders.
        box = reminders_box(page); assert settled(page, box, True), 'Backup reminders is not ticked in a fresh profile'
        control(page, 2).click(); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        open_reminder(page); page.locator(WINDOW + ' input[type=checkbox]').check()
        assert page.evaluate(STORED, [SWITCH_KEY]) == [None], 'ticking alone changes nothing'
        close_reminder(page); assert page.evaluate(STORED, [SWITCH_KEY]) == ['false'], page.evaluate(STORED, [SWITCH_KEY])
        box = reminders_box(page); unticked = settled(page, box, False); page.screenshot(path=str(out / 'general-options-off.png'))
        assert unticked, 'General Options still shows Backup reminders ticked'
        control(page, 2).click(); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        # Off, Debug Options still opens it.
        open_reminder(page); assert look(page)['ticked'] is False; close_reminder(page)
        assert page.evaluate(STORED, [SWITCH_KEY]) == ['false']
        # General Options turns the reminders on again.
        box = reminders_box(page); assert settled(page, box, False); box.check(); close_general(page); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        page.wait_for_function("key=>localStorage.getItem(key)==='true'", arg=SWITCH_KEY, timeout=15000)
        box = reminders_box(page); assert settled(page, box, True); control(page, 2).click(); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        result['stored'] = page.evaluate(STORED, [INTERVAL_KEY, SWITCH_KEY]); assert result['stored'] == ['30', 'true'], result['stored']
        after = tick(); poll("t=>entryModule.applicationSession.snapshot().application.tick>t", after, timeout=60)

        # The countdown carries on while the game is closed. A stamp two hours old (the chosen time is 30 minutes) makes
        # the reminder due at the next start: it does not open at once, and opens by itself once the game has played
        # for the settled time (a minute), at the page's next five-second look. Closing it starts the countdown there.
        old = page.evaluate("key=>{const t=String(Date.now()-2*3600*1000);localStorage.setItem(key,t);return t;}", STARTED_KEY)
        page.reload(); page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}"); poll(PLAYING); began = time.monotonic()
        assert page.locator(HOLDER).count() == 0, 'a reminder due at the start must not open at once'
        page.wait_for_timeout(10000); assert page.locator(HOLDER).count() == 0, 'not in the first seconds of play'
        page.locator(WINDOW).wait_for(state='visible', timeout=SETTLE_MS + 60000); waited = time.monotonic() - began
        due = look(page); result['dueAtStart'] = {'waitedSeconds': round(waited, 1), 'chosen': due['chosen'], 'offCentre': due['offCentre']}
        assert due['holders'] == 1 and due['chosen'] == '30' and page.evaluate(STORED, [STARTED_KEY]) == [old], (due, old)
        page.screenshot(path=str(out / 'due-at-start.png'))
        close_reminder(page); restarted = page.evaluate("key=>[localStorage.getItem(key),Date.now()]", STARTED_KEY)
        assert int(restarted[0]) > int(old) and 0 <= restarted[1] - int(restarted[0]) < 60000, (old, restarted)
        assert not errors, errors
    except BaseException:
        try: page.screenshot(path=str(out / 'failure.png'))
        except Exception: pass
        raise
    finally: context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0]); parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--out', type=Path, default=ROOT / 'local/backup-reminder')
    args = parser.parse_args(); out = args.out / args.runtime; out.mkdir(parents=True, exist_ok=True)
    result = {'runtime': args.runtime, 'scope': 'Edge headless, 1200x900, mouse; a whole chosen length in real time and phones are not exercised', 'status': 'running'}
    server = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu'])
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, out, result)
            finally: browser.close()
        result['status'] = 'passed'
    except BaseException:
        result.update(status='failed', error=traceback.format_exc()); raise
    finally:
        server.shutdown(); server.server_close()
        (out / 'evidence.json').write_text(json.dumps(result, indent=1), encoding='utf-8')
    print(json.dumps({'runtime': args.runtime, 'status': result['status'], 'download': result.get('download'), 'stored': result.get('stored')}, indent=1), flush=True)


if __name__ == '__main__':
    main()
