"""Two browser sessions in a temporary Family Room with the image's published client."""

import argparse
from contextlib import ExitStack
from http.server import BaseHTTPRequestHandler
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from threading import Thread
from time import time
from unittest.mock import patch
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

from deploy.server import production_handler
from server.online.auth import Player
from server.online.lobby import Lobby, STATIC
from server.shared.server import PetzHTTPServer
from tests.online.test_auth import ENV
from tests.petz.built_pets import build_pets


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
        handler = production_handler(BaseHTTPRequestHandler, online=lobby)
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
            context = browser.new_context(viewport={'width': width, 'height': 850})
            context.add_cookies([dict(name='seat', value=str(number), url=origin)])
            page = context.new_page()
            page.on('pageerror', lambda exc: errors.append(str(exc)))
            page.set_default_timeout(30000)
            page.goto(origin + '/online/')
            page.locator('#join').click()
            page.locator('canvas.active').wait_for()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            return page

        first = enter(1, 1200)
        second = enter(2, 375)
        first.locator('#files').set_input_files(str(pet['file']))
        first.wait_for_function("""() => !document.querySelector('#away').hidden ||
            (!document.querySelector('#upload').disabled && !document.querySelector('#message').hidden)""")
        assert first.locator('#away').is_visible(), first.locator('#message').inner_text()
        for page in [first, second]:
            page.locator('#roster li small').wait_for()
            assert page.locator('#roster li').count() == 2
            assert pet['name'] in page.locator('#roster').inner_text()
            page.wait_for_function("""() => performance.getEntriesByType('resource')
                .some(entry => entry.name.includes('/api/online/avatar/') && entry.decodedBodySize > 0)""")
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
        second.wait_for_function("document.querySelectorAll('#roster li').length === 1")
        assert errors == [], errors


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', required=True)
    parser.add_argument('--assets', required=True, type=Path)
    parser.add_argument('--out', required=True, type=Path)
    args = parser.parse_args()
    check(args.url, args.assets, args.out)
