"""Configurable Help/About on the production page in an isolated browser.

Only JSON/Markdown HTTP responses are changed by this fixture. Native state,
commands, RNG, resource loading and world updates use the production defaults.
The deployment restrictions use the same runtime-config fields as .env policy.
"""
import argparse
import json
from pathlib import Path
import threading

from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.check_browser_native_options import start
from tests.check_browser_native_help_menu import help_viewer, converted_help, about_area, exe_strings, MODAL
from tests.native_application_context import native, application_worker

ROOT = Path(__file__).parents[1]
MARKDOWN = '''# Edited browser guide

**Strong text** and *emphasis* and `literal code`.

<img src=x onerror="window.helpInjected=1">

[Unsafe](javascript:alert(1))

[Next page](about.md)

[External](https://example.com/help)

- First entry
- Second entry
'''


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    config = json.loads((ROOT / 'web/content/help-menu.json').read_text())
    next(i for i in config['items'] if i.get('key') == 'help')['label'] = 'Browser guide...'
    config['items'].extend([
        {'key': 'locked_guide', 'label': 'Renamed locked guide', 'command': 61310, 'page': 'help.md'},
        {'key': 'command_locked', 'label': 'Renamed command guide', 'command': 61311, 'page': 'help.md'},
        {'key': 'hidden_guide', 'label': 'Renamed hidden guide', 'command': 61312, 'page': 'help.md'},
    ])
    context.route('**/content/help-menu.json', lambda r: r.fulfill(json=config))
    edited = [None]
    context.route('**/content/help.md', lambda r: r.continue_() if edited[0] is None else r.fulfill(body=edited[0], content_type='text/markdown'))
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        bar = page.get_by_role('menubar')

        def menu():
            bar.get_by_role('menuitem', name='Help', exact=True).click()

        def choose(command):
            menu()
            bar.locator(f'[data-ui-command="{command}"]').click()

        def viewer(key):
            result = page.locator(f'[data-browser-help-content="{key}"]')
            result.wait_for(state='visible', timeout=30000)
            poll("key=>document.querySelector(`[data-browser-help-content=${key}] [role=dialog]`)?.getAttribute('aria-busy')==='false'", key)
            assert result.locator('[role=alert]').count() == 0
            assert bar.locator('[role=menu]').count() == 0
            return result

        menu()
        assert bar.locator('[data-ui-command="20020"]').inner_text() == 'Browser guide...'
        assert bar.locator('[data-ui-command="61310"]').is_disabled()
        assert bar.locator('[data-ui-command="61311"]').is_disabled()
        assert bar.locator('[data-ui-command="61312"]').count() == 0
        for command in [20021, 20022, 20025, 61300, 61301]:
            assert bar.locator(f'[data-ui-command="{command}"]').is_enabled()
        page.keyboard.press('Escape')

        choose(20020)
        guide = viewer('help')
        assert guide.locator('h1').count() == 1
        assert 'Debug' in guide.inner_text()
        guide.get_by_role('button', name='Close', exact=True).click()
        guide.wait_for(state='detached')
        choose(20024)
        about = viewer('about')
        assert 'Petz' in about.locator('h1').inner_text()
        page.keyboard.press('Escape')
        about.wait_for(state='detached')
        assert bar.get_by_role('menuitem', name='Help', exact=True).evaluate('e=>e===document.activeElement')

        edited[0] = MARKDOWN
        choose(20020)
        guide = viewer('help')
        assert guide.locator('h1').inner_text() == 'Edited browser guide'
        assert guide.locator('strong').inner_text() == 'Strong text'
        assert guide.locator('em').inner_text() == 'emphasis'
        assert guide.locator('li').all_inner_texts() == ['First entry', 'Second entry']
        assert guide.locator('img,script,iframe').count() == 0
        assert guide.get_by_role('link', name='Unsafe', exact=True).count() == 0
        assert '<img src=x onerror=' in guide.inner_text()
        assert page.evaluate('()=>window.helpInjected??null') is None
        external = guide.get_by_role('link', name='External', exact=True)
        assert external.get_attribute('target') == '_blank'
        assert set(external.get_attribute('rel').split()) >= {'noopener', 'noreferrer'}
        guide.get_by_role('link', name='Next page', exact=True).click()
        guide = viewer('help')
        assert 'Petz' in guide.locator('h1').inner_text()
        page.keyboard.press('Escape')
        guide.wait_for(state='detached')

        original_help = help_viewer(page, tick, converted_help())
        choose(61301)
        original_about = page.locator('[data-native-dialog-id="129"]')
        original_about.wait_for(state='visible', timeout=60000)
        poll("()=>document.querySelector('[data-native-dialog-id=\"129\"] [data-native-control-id=\"165\"]')?.textContent==='Version:  5.00.00'")
        assert native(page, MODAL) == 1
        original_about.locator('[data-native-control-id="1"]').click()
        original_about.wait_for(state='detached', timeout=60000)
        area = about_area(page, tick, exe_strings(), [703], 'Adoption Center')
        before = tick()
        poll('t=>entryModule.applicationSession.snapshot().application.tick>t', before)
        assert not errors
        return {'runtime': runtime, 'editedJsonLabel': True, 'liveMarkdownEdit': True,
                'safeMarkdown': True, 'escapeAndFocus': True, 'stablePolicyKeys': True,
                'originalHelp': original_help, 'originalAbout': True,
                'aboutArea': area, 'tick': tick()}
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={
        'hidden': ['menu.help.hidden_guide'],
        'disabled': ['menu.help.locked_guide', 'command.61311'], 'skipPregame': True})
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)), flush=True)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__': main()
