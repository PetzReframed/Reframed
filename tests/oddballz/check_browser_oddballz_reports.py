"""Oddballz's report windows on its page in a browser, with reports on at the check's own server (pictures and saved
data on) and the authored playpen bundle (tests/oddballz/write-authored-playpen-bundle.mjs: no game files).

python -m tests.oddballz.check_browser_oddballz_reports [--browser msedge|chromium] [--out DIR]

1. The playpen up, Help > Report a Bug... opens the modal dialog with Oddballz's introduction. The report shown begins
   with "Oddballz Reframed bug report", its BUG- code and "Game: Oddballz" and holds the words typed; nothing is posted
   before Send. With the picture and the measured saved game ZIP ticked, Send report answers 201 with the receipt in
   the thank-you sentence; the stored folder holds the .log (the report, then the server's closing lines), the .png
   and the .zip, which is Oddballz's own backup (its backup.json says oddballz-player-backup).
2. An error thrown from a timer of the page, outside the playpen's updates, opens the calm window: not modal, an ERR-
   report naming the game, caught as a page error; the playpen's updates go on; Send stores it; its X closes it.
3. Options > Online Options...: the Crash and bug reports section and Disable online, no Rehome section. Ticking Disable
   online keeps the switch off under Oddballz's own key at once, and Close closes the window; Report a Bug... then says
   sending is turned off and has no Send.
4. A fresh page whose bundle is refused (HTTP 403): the crash popup, modal, with Reload game and an RF- report naming the
   game and the phase it failed in; Send stores it. Three reports were posted in all.
--out DIR (a new folder) keeps evidence.json and screenshots.
"""
import argparse
import io
import json
import os
import subprocess
import sys
import tempfile
import threading
import zipfile
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
os.environ.setdefault('PETZ_ENV_FILE', '')  # a developer's private .env never reaches the check (server/shared/runtime_config.py)
from playwright.sync_api import sync_playwright
from server.shared.crash_reports import CrashReportConfig
from server.shared.server import PetzHTTPServer, handler_for
from tests.oddballz.check_browser_oddballz_playpen import DRAWN, enter, menu_heading, menu_row

ENGLISH = json.loads((ROOT / 'web' / 'content' / 'ui-en.json').read_text(encoding='utf-8'))
REPORT = "d=>d.querySelector('details textarea').value"
UPDATES = "()=>Number(document.getElementById('oddballz-playpen').dataset.updates)"
BUG = 'dialog[data-bug-report]'
CALM = 'dialog.petz-crash-calm'
CRASH = 'dialog.petz-crash-dialog:not(.petz-crash-calm)'
THROWN = 'A check error after the start'


def serve(root, folder, reports):
    config = CrashReportConfig(enabled=True, directory=reports, screenshot_enabled=True, saved_data_enabled=True, per_ip=20, per_minute=120)
    with patch('server.shared.server.report_build_id', return_value='check-build'):
        # skipPregame: the Welcome page is not opened over the stage.
        base = handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=root), root / 'audio', root / 'textures', font_packet_path=root / 'fonts.json',
                           application_bundle_root=folder, voice_root=root / 'voice', runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True},
                           game_chooser=True, crash_report_config=config, oddballz_bundle_root=folder)

    class Handler(base):
        def log_message(self, *args):
            pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def stored(reports, receipt):
    """The stored report of a receipt: its .log text, and the names of its folder's files (none for a single .log)."""
    folder = reports / receipt
    if folder.is_dir():
        return (folder / (receipt + '.log')).read_text(encoding='utf-8'), sorted(p.name for p in folder.iterdir())
    return (reports / (receipt + '.log')).read_text(encoding='utf-8'), []


def receipt_of(status, sentence):
    """The receipt said in a status line made from the catalogue sentence (its {id} at the end)."""
    lead = ENGLISH[sentence].split('{id}')[0]
    assert status.startswith(lead), (status, lead)
    return status[len(lead):]


def started(page, origin):
    page.goto(origin + '/oddballz/')
    enter(page)
    page.wait_for_function(DRAWN, timeout=60000)
    assert not page.locator('#oddballz-playpen').evaluate('c=>c.hidden'), page.locator('#oddballz-playpen-note').text_content()


def choose(page, heading, command, button):
    page.wait_for_function(f"()=>!document.getElementById('{button}').hidden", timeout=10000)
    menu_heading(page, heading).click()
    menu_row(page, command).click()


def bug_report(page, reports, out):
    choose(page, 'help', 61612, 'oddballz-report-bug')
    dialog = page.locator(BUG)
    dialog.wait_for(state='visible', timeout=10000)
    assert dialog.evaluate("d=>d.matches(':modal')"), 'the bug report is modal'
    assert dialog.locator('p').first.text_content() == ENGLISH['oddballz.bugReport.intro']
    dialog.locator('[data-bug-answer="happened"]').fill('The egg rolled off the shelf')
    text = dialog.evaluate(REPORT)
    lines = text.split('\n')
    assert lines[0] == 'Oddballz Reframed bug report' and lines[1].startswith('Code: BUG-') and lines[2] == 'Game: Oddballz', lines[:3]
    assert '  The egg rolled off the shelf' in lines and 'Runtime: main' in lines and any(line.startswith('Tick: ') for line in lines), text
    page.wait_for_function(f"()=>{{const i=document.querySelector('{BUG} [data-bug-attachment=savedData]');return i&&!i.disabled;}}", timeout=20000)
    for kind in ('screenshot', 'savedData'):
        box = dialog.locator(f'[data-bug-attachment="{kind}"]')
        assert not box.is_checked(), kind + ' starts unticked'
        box.check()
    if out:
        page.screenshot(path=str(out / 'bug-report.png'))
    dialog.get_by_role('button', name=ENGLISH['error.send'], exact=True).click()
    status = dialog.locator('[role=status]')
    page.wait_for_function(f"()=>document.querySelector('{BUG} [role=status]').textContent.startsWith({json.dumps(ENGLISH['bugReport.sent'].split('{id}')[0])})", timeout=20000)
    receipt = receipt_of(status.text_content(), 'bugReport.sent')
    log, files = stored(reports, receipt)
    sent = dialog.evaluate(REPORT)
    assert log.startswith(sent + '\n\nServer receipt: ' + receipt + '\n'), (log[:200], sent[:200])
    assert files == sorted([receipt + '.log', receipt + '.png', receipt + '.zip']), files
    with zipfile.ZipFile(io.BytesIO((reports / receipt / (receipt + '.zip')).read_bytes())) as archive:
        listed = json.loads(archive.read('backup.json'))
    assert listed['format'] == 'oddballz-player-backup', listed
    page.keyboard.press('Escape')
    dialog.wait_for(state='detached', timeout=5000)
    return {'receipt': receipt, 'files': files, 'firstLines': lines[:3]}


def calm_window(page, reports, out):
    before = page.evaluate(UPDATES)
    page.evaluate(f"()=>{{setTimeout(()=>{{throw new Error({json.dumps(THROWN)});}},0);}}")
    calm = page.locator(CALM)
    calm.wait_for(state='visible', timeout=10000)
    assert not calm.evaluate("d=>d.matches(':modal')"), 'the calm window is not modal'
    text = calm.evaluate(REPORT)
    lines = text.split('\n')
    assert lines[0] == 'Oddballz Reframed recovered error report' and lines[1].startswith('Code: ERR-') and lines[2] == 'Game: Oddballz', lines[:3]
    assert 'Caught: page error' in lines and any(THROWN in line for line in lines), text
    page.wait_for_function(f'()=>({UPDATES})()>{before}+3', timeout=10000)
    if out:
        page.screenshot(path=str(out / 'calm-window.png'))
    send = calm.get_by_role('button', name=ENGLISH['error.send'], exact=True)
    send.wait_for(state='visible', timeout=10000)
    send.click()
    page.wait_for_function(f"()=>document.querySelector('{CALM} [role=status]').textContent.startsWith({json.dumps(ENGLISH['error.sent'].split('{id}')[0])})", timeout=20000)
    receipt = receipt_of(calm.locator('[role=status]').text_content(), 'error.sent')
    log, files = stored(reports, receipt)
    assert log.startswith(text + '\n\nServer receipt: ' + receipt + '\n') and files == [], (log[:200], files)
    calm.locator('.nd-close').click()
    calm.wait_for(state='detached', timeout=5000)
    return {'receipt': receipt, 'firstLines': lines[:3]}


def online_options(page, origin, out):
    choose(page, 'options', 61611, 'oddballz-online')
    panel = page.locator('[data-browser-options="online"]')
    panel.wait_for(state='visible', timeout=10000)
    sending = panel.locator(f'input[aria-label="{ENGLISH["online.reportsEnabled"]}"]')
    assert sending.is_checked(), 'sending reports starts on'
    assert panel.locator(f'input[aria-label="{ENGLISH["online.reportServer"]}"]').input_value() == origin, 'the page\'s own server by default'
    assert panel.locator(f'input[aria-label="{ENGLISH["online.rehomeEnabled"]}"]').count() == 0, 'no Rehome section'
    if out:
        page.screenshot(path=str(out / 'online-options.png'))
    offline = panel.get_by_role('checkbox', name=ENGLISH['online.disableAll'], exact=True)
    assert not offline.is_checked(), 'Disable online starts clear while sending is on'
    offline.check()
    assert not sending.is_checked()
    assert sending.is_disabled() and offline.is_enabled()
    assert panel.locator('fieldset :enabled').count() == 0
    # Applied at once: the window has no OK, and Close only closes it.
    assert page.evaluate("()=>localStorage.getItem('oddballz.petz-port.reports-enabled')") == 'false'
    panel.get_by_role('button', name=ENGLISH['online.close'], exact=True).click()
    panel.wait_for(state='detached', timeout=5000)
    kept = page.evaluate("()=>localStorage.getItem('oddballz.petz-port.reports-enabled')")
    assert kept == 'false', kept
    choose(page, 'help', 61612, 'oddballz-report-bug')
    dialog = page.locator(BUG)
    dialog.wait_for(state='visible', timeout=10000)
    assert dialog.locator('.petz-bug-note').text_content() == ENGLISH['bugReport.reportsOff']
    assert dialog.get_by_role('button', name=ENGLISH['error.send'], exact=True).is_hidden()
    page.keyboard.press('Escape')
    dialog.wait_for(state='detached', timeout=5000)
    return {'kept': {'oddballz.petz-port.reports-enabled': kept}}


def crash_popup(browser, origin, reports, out):
    context = browser.new_context(viewport={'width': 1280, 'height': 800})
    try:
        page = context.new_page()
        page.route('**/api/oddballz/bundle/manifest.json', lambda route: route.fulfill(status=403, body='refused'))
        page.goto(origin + '/oddballz/')
        enter(page)
        crash = page.locator(CRASH)
        crash.wait_for(state='visible', timeout=30000)
        assert crash.evaluate("d=>d.matches(':modal')"), 'the crash popup is modal'
        assert crash.locator('.nd-caption').first.text_content() == ENGLISH['error.modalTitle']
        assert crash.get_by_role('button', name=ENGLISH['error.reloadGame'], exact=True).is_visible()
        said = crash.locator('p').first.text_content()
        assert said == ENGLISH['oddballz.playpenError'] + ' Cannot load the Oddballz bundle (HTTP 403).', said
        text = crash.evaluate(REPORT)
        lines = text.split('\n')
        assert lines[0] == 'Oddballz Reframed error report' and lines[1].startswith('Code: RF-') and lines[2] == 'Game: Oddballz', lines[:3]
        assert 'Phase: loading' in lines, text
        send = crash.get_by_role('button', name=ENGLISH['error.send'], exact=True)
        send.wait_for(state='visible', timeout=10000)
        if out:
            page.screenshot(path=str(out / 'crash-popup.png'))
        send.click()
        page.wait_for_function(f"()=>document.querySelector('{CRASH} [role=status]').textContent.startsWith({json.dumps(ENGLISH['error.sent'].split('{id}')[0])})", timeout=20000)
        receipt = receipt_of(crash.locator('[role=status]').text_content(), 'error.sent')
        log, files = stored(reports, receipt)
        assert log.startswith(text + '\n\nServer receipt: ' + receipt + '\n') and files == [], (log[:200], files)
        return {'receipt': receipt, 'firstLines': lines[:3]}
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--browser', choices=['msedge', 'chromium'], default='msedge', help='use Microsoft Edge (default) or Playwright Chromium')
    parser.add_argument('--out', type=Path, help='a new folder for evidence.json and screenshots')
    args = parser.parse_args()
    if args.out:
        args.out.mkdir(parents=True)
    with tempfile.TemporaryDirectory() as scratch:
        root = Path(scratch)
        folder, reports = root / 'bundle', root / 'reports'
        subprocess.run(['node', 'tests/oddballz/write-authored-playpen-bundle.mjs', str(folder)], cwd=ROOT, check=True, timeout=60)
        server = serve(root, folder, reports)
        origin = f'http://127.0.0.1:{server.server_port}'
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(channel=args.browser, headless=True, args=['--disable-gpu'])
                try:
                    context = browser.new_context(viewport={'width': 1280, 'height': 800})
                    page = context.new_page()
                    errors = []
                    page.on('pageerror', lambda error: errors.append(str(error)))
                    started(page, origin)
                    evidence = {'bugReport': bug_report(page, reports, args.out), 'calmWindow': calm_window(page, reports, args.out),
                                'onlineOptions': online_options(page, origin, args.out)}
                    assert len(errors) == 1 and THROWN in errors[0], errors
                    context.close()
                    evidence['crashPopup'] = crash_popup(browser, origin, reports, args.out)
                    names = sorted(p.name for p in reports.iterdir() if p.name != '.reports.lock')
                    assert len(names) == 3, names
                    evidence['stored'] = names
                finally:
                    browser.close()
        finally:
            server.shutdown()
            server.server_close()
    evidence['status'] = 'passed'
    if args.out:
        (args.out / 'evidence.json').write_text(json.dumps(evidence, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(evidence))


if __name__ == '__main__':
    main()
