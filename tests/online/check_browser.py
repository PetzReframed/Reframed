"""Two browser sessions in a temporary Family Room with the image's published client."""

import argparse
from contextlib import ExitStack
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from threading import Thread
from time import time
from unittest.mock import patch
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

from deploy.server import production_handler
from server.online.auth import Player
from server.online.lobby import Lobby, STATIC
from server.petz.import_assets import load_project_assets
from server.shared.server import PetzHTTPServer, handler_for
from tests.online.test_auth import ENV
from tests.petz.built_pets import build_pets


def check_drag(desktop, phone):
    """Drag a ball on the phone. Check the desktop's next poll before releasing it."""
    def next_state():
        request = desktop.wait_for_event('request', predicate=lambda req: req.url.endswith('/api/online/input'))
        return request.response().json()

    def touch(kind, action, x=0, y=0):
        points = [] if kind == 'touchEnd' else [{'x': box['x'] + x * box['width'] / 1024,
                                                 'y': box['y'] + y * box['height'] / 768}]
        with phone.expect_response(lambda r: r.url.endswith('/api/online/input')
                                   and r.request.post_data_json['action'] == action):
            device.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': points})

    box = phone.locator('canvas').bounding_box()
    device = phone.context.new_cdp_session(phone)
    ball = next_state()['toys'][0]
    touch('touchStart', 'press', ball['x'], ball['y'])
    touch('touchMove', 'move', 510, 430)
    moved = next_state()['toys'][0]
    assert abs(moved['x'] - 510) < 5 and abs(moved['y'] - 430) < 5, moved
    touch('touchEnd', 'release')
    device.detach()


def check(url, assets, out):
    with ExitStack() as stack:
        root = Path(stack.enter_context(TemporaryDirectory()))
        # The container's upload module is bundled at image build time.
        for name in STATIC:
            with urlopen(url + '/online/' + ('' if name == 'index.html' else name), timeout=10) as response:
                (root / name).write_bytes(response.read())
        stack.enter_context(patch('server.online.lobby.WEB', root))
        # Adoption reads the parent bundle directory. The lobby reads native-application itself.
        with patch.dict(os.environ, PETZ_ASSETS_DIR=str(assets.resolve().parent), PETZ_TEST_PYTHON=sys.executable):
            pet, = build_pets(root / 'generated', 'maleCat')
        with patch('server.online.auth.load_environment_values', return_value=ENV):
            lobby = Lobby(assets, root / 'private')
        stack.callback(lobby.close)
        handler = production_handler(handler_for(load_project_assets()), online=lobby)
        server = stack.enter_context(PetzHTTPServer(('127.0.0.1', 0), handler))
        origin = f'http://127.0.0.1:{server.server_port}'
        # Only this test server replaces the Discord identity boundary.
        # The authorization code and session flow has separate HTTP tests.
        accounts = {f'seat={i}': Player(str(i), f'Player {i}', int(time())) for i in [1, 2]}
        lobby.auth.origin = origin
        lobby.auth.player = accounts.get
        for player in accounts.values():
            lobby._login(player)
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        stack.callback(thread.join, 5)
        stack.callback(server.shutdown)
        browser = stack.enter_context(sync_playwright()).chromium.launch(headless=True)
        stack.callback(browser.close)
        errors = []

        def enter(number, width):
            context = browser.new_context(viewport={'width': width, 'height': 850}, has_touch=width < 500)
            context.add_cookies([dict(name='seat', value=str(number), url=origin)])
            page = context.new_page()
            page.on('pageerror', lambda exc: errors.append(str(exc)))
            page.set_default_timeout(30000)
            page.goto(origin + '/online/')
            page.locator('#join').click()
            page.locator('canvas.active').wait_for()
            page.locator('.brand img').evaluate('img => img.decode()')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            return page

        first = enter(1, 1200)
        second = enter(2, 375)
        check_drag(first, second)
        sprite = '**/api/online/avatar/*'
        with first.expect_response(sprite) as local, second.expect_response(sprite) as remote:
            first.locator('#files').set_input_files(str(pet['file']))
            first.wait_for_function("""() => !document.querySelector('#away').hidden ||
                (!document.querySelector('#upload').disabled && !document.querySelector('#message').hidden)""")
            assert first.locator('#away').is_visible(), first.locator('#message').inner_text()
        assert local.value.url == remote.value.url
        for page, response in [(first, local.value), (second, remote.value)]:
            page.locator('#roster li small').wait_for()
            assert page.locator('#roster li').count() == 2
            assert pet['name'] in page.locator('#roster').inner_text()
            assert response.status == 200 and response.headers['content-type'] == 'image/png'
            assert page.evaluate("""async url => {
                const image = new Image();
                image.src = url;
                await image.decode();
                return [image.naturalWidth, image.naturalHeight];
            }""", response.url) == [896, 896]
        assert second.locator('#lift').is_disabled()
        assert second.locator('#away').is_hidden()
        out.mkdir(parents=True, exist_ok=True)
        for device, page in [('desktop', first), ('phone', second)]:
            page.screenshot(path=out / (device + '.png'), full_page=True)
        first.locator('#away').click()
        second.locator('#roster li small').wait_for(state='detached')
        first.locator('#bring').click()
        second.locator('#roster li small').wait_for()
        first.locator('#leave').click()
        expect(second.locator('#roster li')).to_have_count(1)
        expect(second.locator('#roster li')).to_contain_text('(you)')
        assert errors == [], errors


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', required=True)
    parser.add_argument('--assets', required=True, type=Path)
    parser.add_argument('--out', required=True, type=Path)
    args = parser.parse_args()
    check(args.url, args.assets, args.out)
