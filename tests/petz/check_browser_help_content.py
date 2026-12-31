"""Editable Help and About on the production page in an isolated browser.

The server serves help-menu.json edited by the fixture (a renamed Help row and
added link rows), and the Help window's own pages (web/content/help) and
about.md from a temporary folder that the check edits on disk between openings;
nothing else differs from the production defaults. The deployment restrictions
use the same runtime-config fields as .env policy, with this deployment's
hidden How To Order and Startup Screens.
- The Help menu shows the original rows minus the hidden ones.
- Help... opens the original help window; the port's pages are its first
  Contents book. An edited page shows on the next opening, safely (HTML is
  text, unsafe links are text, an http link is a JumpHtml link), and so does an
  edited contents.json: the book follows its order, and a page it names that
  does not exist is a row whose topic says it could not be loaded.
- About... opens the original About Petz 5 dialog with the About page in a box
  above the original contents, captioned with its front-matter title (blank:
  "About Petz Reframed"); an edited about.md shows on the next opening,
  and a missing one shows an error in the box while the dialog still works.
"""
import argparse
import json
import re
from pathlib import Path
import shutil
import tempfile
import threading

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_salon_towel import activated_start as start
from tests.petz.check_browser_native_help_menu import help_viewer, converted_help, about_area, exe_strings, menu_rows, original_help_menu, port_topic, viewer_topic, about_box, open_link, MODAL
from tests.petz.native_application_context import native, application_worker

ROOT = Path(__file__).parents[2]
HIDDEN = ['menu.help.how_to_order', 'menu.help.startup_screens']
MARKDOWN = '''# Edited browser guide

**Strong text** and *emphasis* and `literal code`.

<img src=x onerror="window.helpInjected=1">

[Unsafe](javascript:alert(1))

[Next page](about.md)

[External](https://example.com/help)

- First entry
- Second entry
'''
ABOUT = '''---
title: Edited about window
---
# Edited about box

Edited **about** text with a [link](https://example.com/about).

<script>window.aboutInjected=1</script>
'''


def run(browser, origin, runtime, pages):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    config = json.loads((ROOT / 'web/content/help-menu.json').read_text())
    next(i for i in config['items'] if i.get('key') == 'help')['label'] = 'Browser guide...'
    config['items'].extend([
        {'key': 'locked_guide', 'label': 'Renamed locked guide', 'command': 61320, 'url': 'https://example.com/locked'},
        {'key': 'command_locked', 'label': 'Renamed command guide', 'command': 61321, 'url': 'https://example.com/command'},
        {'key': 'hidden_guide', 'label': 'Renamed hidden guide', 'command': 61322, 'url': 'https://example.com/hidden'},
    ])
    context.route('**/content/help-menu.json', lambda r: r.fulfill(json=config))
    context.route(re.compile(r'^https://(github\.com|example\.com)/'), lambda r: r.fulfill(body='ok', content_type='text/plain'))  # link tabs, offline
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        bar = page.get_by_role('menubar')

        def choose(command):
            bar.get_by_role('menuitem', name='Help', exact=True).click()
            bar.locator(f'[data-ui-command="{command}"]').click()

        out = {'runtime': runtime, 'menu': menu_rows(page)}
        hidden = {'How To Order...', 'Startup Screens...'}
        shown = ['Browser guide...' if row == 'Help...' else row for row in original_help_menu() if row not in hidden]
        shown = [row for i, row in enumerate(shown) if row != '-' or shown[i - 1] != '-']  # a hidden run leaves one separator
        assert out['menu'] == shown[:1] + ['Report a Bug...'] + shown[1:] + ['Licence...', 'Renamed locked guide', 'Renamed command guide'], out  # the port's Report a Bug... follows Help...
        bar.get_by_role('menuitem', name='Help', exact=True).click()
        assert bar.locator('[data-ui-command="61320"]').is_disabled() and bar.locator('[data-ui-command="61321"]').is_disabled(), out
        assert bar.locator('[data-ui-command="61322"]').count() == 0 and bar.locator('[data-ui-command="20021"]').count() == 0, out
        page.keyboard.press('Escape')

        # Help...: the shipped pages, then an edited first page on the next opening.
        help = converted_help()
        out['help'] = help_viewer(page, tick, help, r'^Browser guide')
        first = json.loads((pages / 'help/contents.json').read_text(encoding='utf-8'))['pages'][0]
        (pages / 'help' / f'{first}.md').write_text(MARKDOWN, encoding='utf-8')
        choose(20020)
        viewer = page.locator('[data-help-viewer=true]'); viewer.wait_for(state='visible', timeout=60000)
        viewer.locator('[data-help-topics=true]').wait_for(state='visible', timeout=15000)
        assert viewer.locator('[data-help-row="AI Asset Editor"]').count() == 0
        edited = port_topic(viewer, help, 'Edited browser guide')
        body = viewer.locator('[data-help-region=body]')
        weights = body.locator('span').evaluate_all("s=>Object.fromEntries(s.map(e=>[e.textContent,[getComputedStyle(e).fontWeight,getComputedStyle(e).fontStyle]]))")
        assert weights['Strong text'][0] == '700' and weights['emphasis'][1] == 'italic' and weights['literal code'][0] == '400', weights
        assert '<img src=x onerror="window.helpInjected=1">' in edited['text'] and '[Unsafe](javascript:alert(1))' in edited['text'], edited
        assert body.locator('img[src="x"],script').count() == 0 and page.evaluate('()=>window.helpInjected??null') is None, edited
        links = body.locator('a').evaluate_all('a=>a.map(e=>[e.textContent,e.dataset.helpLink])')
        assert links == [['External', 'macro']] and 'Next page' in edited['text'] and edited['bullets'] == 2, (links, edited)
        out['editedHelp'] = edited
        viewer.get_by_label('Close', exact=True).click(); viewer.wait_for(state='hidden', timeout=15000)
        # An edited list: the book follows its order on the next opening; a page it names that does not exist is a row
        # under its name, whose topic says why.
        last = json.loads((ROOT / 'web/content/help/contents.json').read_text(encoding='utf-8'))['pages'][-1]
        (pages / 'help/contents.json').write_text(json.dumps({'version': 1, 'pages': [last, first, 'missing-page']}), encoding='utf-8')
        choose(20020); viewer.wait_for(state='visible', timeout=60000); viewer.locator('[data-help-topics=true]').wait_for(state='visible', timeout=15000)
        book = viewer.locator('[data-help-topics=true] [role=treeitem][data-help-row="Petz Reframed"] + [role=group] > [role=treeitem]')
        out['editedList'] = book.evaluate_all('rows=>rows.map(r=>r.dataset.helpRow)')
        assert out['editedList'] == [(ROOT / f'web/content/help/{last}.md').read_text(encoding='utf-8').splitlines()[0].removeprefix('# '), 'Edited browser guide', 'missing-page'], out
        book.last.dblclick(); viewer_topic(viewer, help, 'missing-page'); out['missingPage'] = viewer.locator('[data-help-region=body]').inner_text()
        assert 'could not be loaded (HTTP 404)' in out['missingPage'], out
        viewer.get_by_label('Close', exact=True).click(); viewer.wait_for(state='hidden', timeout=15000)

        # About...: the shipped about.md box, the edited one, then a missing page.
        def about():
            choose(20024)
            dialog = page.locator('[data-native-dialog-id="129"]'); dialog.wait_for(state='visible', timeout=60000)
            poll("()=>document.querySelector('[data-native-dialog-id=\"129\"] [data-native-control-id=\"165\"]')?.textContent==='Version:  5.00.00'")
            assert native(page, MODAL) == 1
            return dialog

        def close(dialog):
            dialog.locator('[data-native-control-id="1"]').click(); dialog.wait_for(state='detached', timeout=60000)

        dialog = about(); out['about'] = about_box(dialog); close(dialog)
        assert out['about']['caption'] == 'About Petz Reframed', out
        (pages / 'about.md').write_text(ABOUT, encoding='utf-8')
        dialog = about(); out['editedAbout'] = about_box(dialog)
        assert out['editedAbout']['caption'] == 'Edited about window' and out['editedAbout']['text'].startswith('Edited about box\nEdited about text with a link.'), out
        assert 'title:' not in out['editedAbout']['text'], out
        assert '<script>window.aboutInjected=1</script>' in out['editedAbout']['text'] and page.evaluate('()=>window.aboutInjected??null') is None, out
        assert out['editedAbout']['links'] == [['link', 'https://example.com/about', 'pointer', 0]] and not out['editedAbout']['list']['scrolls'], out
        assert open_link(page, dialog.get_by_role('link', name='link', exact=True)) == ['https://example.com/about', True], out
        close(dialog)
        (pages / 'about.md').write_text('---\ntitle:\n---\nNo title.', encoding='utf-8')
        dialog = about(); out['blankTitle'] = dialog.get_attribute('aria-label'); close(dialog)
        assert out['blankTitle'] == 'About Petz Reframed', out
        (pages / 'about.md').unlink()
        dialog = about()
        out['missingAbout'] = dialog.locator('[data-port-about] [role=alert]').inner_text()
        assert 'could not be loaded (HTTP 404)' in out['missingAbout'], out
        close(dialog)

        out['aboutArea'] = about_area(page, tick, exe_strings(), [703], 'Adoption Center')
        before = tick()
        poll('t=>entryModule.applicationSession.snapshot().application.tick>t', before)
        assert not errors, errors
        out['tick'] = tick()
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    args = parser.parse_args()
    pages = Path(tempfile.mkdtemp())
    shutil.copytree(ROOT / 'web/content/help', pages / 'help'); shutil.copy(ROOT / 'web/content/about.md', pages / 'about.md')
    base = handler_for(load_project_assets(), runtime_config={
        'hidden': ['menu.help.hidden_guide', *HIDDEN],
        'disabled': ['menu.help.locked_guide', 'command.61321'], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args): pass

        def do_GET(self):
            path = self.path.split('?')[0]
            name = path.removeprefix('/content/') if path.startswith('/content/') else None
            if name and re.fullmatch(r'about\.md|help/(?:[a-z0-9]+(?:-[a-z0-9]+)*\.md|contents\.json)', name):  # read at each request, as the server reads web/content
                file = pages / name
                if file.is_file(): self.send_data(200, file.read_bytes(), 'application/json; charset=utf-8' if name.endswith('.json') else 'text/markdown; charset=utf-8')
                else: self.send_json(404, {'error': 'Help page not found'})
                return
            super().do_GET()

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, pages)), flush=True)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close(); shutil.rmtree(pages, ignore_errors=True)


if __name__ == '__main__': main()
