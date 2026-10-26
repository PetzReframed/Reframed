"""Actual prototype handlers and DOM, without loading a pet or native runtime."""
import threading
from playwright.sync_api import sync_playwright, expect
from petz.server import handler_for, PetzHTTPServer
from tests.test_server import TestStore


def main():
    config = {'hidden': ['menu.web', 'menu.options.debug'],
              'disabled': ['menu.options', 'menu.help.workbench', 'menu.file.separate_window'],
              'allowPrototype': True}
    base = handler_for(TestStore(), runtime_config=config)
    class Handler(base):
        def log_message(self, *args): pass
    with PetzHTTPServer(('127.0.0.1', 0), Handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(channel='msedge', headless=True)
                try:
                    for suffix in ['/original', '/original?view=workbench']:
                        page = browser.new_page()
                        errors, requests = [], []
                        page.on('pageerror', lambda error: errors.append(str(error)))
                        page.on('request', lambda request: requests.append(request.url))
                        page.route('**/api/catalog', lambda route: route.fulfill(json={'breeds': [], 'scenes': []}))
                        page.route('**/api/pet-samples', lambda route: route.fulfill(json={'pets': []}))
                        page.route('**/api/ui/toolbox', lambda route: route.fulfill(status=503, json={'error': 'Artwork omitted in UI-only fixture'}))
                        page.add_init_script("window.open=()=>{window.unexpectedPopup=true;return null;};localStorage.setItem('petz-online.ui-settings.v1',JSON.stringify({version:1,uiScale:100,wideLayout:false,debug:true}));")
                        page.goto(f'http://127.0.0.1:{server.server_port}' + suffix)
                        expect(page.locator('#connection')).to_have_text('Ready for an original pet copy')
                        expect(page.locator('#game-menu-web')).to_be_hidden()
                        expect(page.locator('#game-debug')).to_be_hidden()
                        expect(page.locator('#game-menu-options')).to_be_disabled()
                        expect(page.locator('#game-settings')).to_be_disabled()
                        expect(page.locator('#game-view-link')).to_have_attribute('aria-disabled', 'true')
                        original_url = page.url
                        # Remove DOM restrictions and activate synchronously, before
                        # the observer can restore them. Actual handlers must not run.
                        page.evaluate('''()=>{
                          for(const id of ['game-settings','game-debug','game-own-window','game-view-link']){
                            const e=document.getElementById(id);e.hidden=false;e.disabled=false;e.tabIndex=0;e.click();
                            e.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
                          }
                        }''')
                        expect(page.locator('#settings-overlay')).to_be_hidden()
                        expect(page.locator('#debug-overlay')).to_be_hidden()
                        expect(page.locator('#game-debug')).to_be_hidden()
                        expect(page.locator('#game-settings')).to_be_disabled()
                        assert page.url == original_url
                        assert page.evaluate('window.unexpectedPopup') is None
                        if suffix == '/original':
                            # Arrow navigation skips both disabled Options and hidden
                            # Web; a real enabled Help command still opens its dialog.
                            page.locator('#game-menu-file').focus()
                            page.keyboard.press('ArrowRight')
                            expect(page.locator('#game-menu-help')).to_be_focused()
                            page.keyboard.press('ArrowDown')
                            expect(page.locator('#game-menu-help-items')).to_be_visible()
                            page.locator('#game-help-info').click()
                            expect(page.locator('#help-overlay')).to_be_visible()
                            page.locator('#help-close').click()
                            expect(page.locator('#help-overlay')).to_be_hidden()
                            page.locator('#game-menu-file').click()
                            page.locator('#game-menu-options').dispatch_event('pointerover')
                            expect(page.locator('#game-menu-options-items')).to_be_hidden()
                            page.keyboard.press('Escape')
                        assert not errors, errors
                        assert not any('/api/native-application' in url for url in requests)
                        page.close()
                    print('PASS: actual prototype/workbench policy, keyboard navigation, synthetic actions, enabled Help, runtime enabling and no native startup')
                finally:
                    browser.close()
        finally:
            server.shutdown()
            thread.join()


if __name__ == '__main__':
    main()
