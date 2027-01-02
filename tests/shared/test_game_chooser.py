"""Petz, Oddballz, and chooser routes across source and prepared servers.

Petz 5 is served at /petz/ with or without the chooser. Its legacy addresses preserve queries on redirect.
PETZ_GAME_CHOOSER enables /games/, the Oddballz page and bundle, and the Games button setting in runtime config.
The servers use web/ and a generated Oddballz bundle fixture.
"""
from contextlib import ExitStack
import json
from hashlib import sha256
from http.client import HTTPConnection
import os
from pathlib import Path
import tempfile
import threading
from types import SimpleNamespace
import unittest
from unittest.mock import patch

os.environ.setdefault('PETZ_ENV_FILE', '')  # a developer's private .env never reaches the tests (server/shared/runtime_config.py)
from deploy.server import GameServer, allowed_get, load_babyz_nursery, packaged_babyz_house, production_handler
from deploy.test_web_releases import make_image
from deploy.web_releases import WebReleases
from server.shared.browser_i18n import browser_i18n_module
from server.shared.crash_reports import CrashReportConfig
from server.shared.game_chooser import (GAMES_PAGE, ODDBALLZ_BUNDLE, ODDBALLZ_PAGE, load_babyz_enabled,
                                        load_game_chooser, load_oddballz_max_creatures)
from server.shared.changelog import GAME_ROUTES, game_root
from server.shared.public_url import with_public_url
from server.petz.runtime_assets import RuntimeAssets
from server.shared.server import CHOOSER_STATIC, ODDBALLZ_HELP_PAGE, STATIC, WEB_ROOT, PetzHTTPServer, handler_for, listed_file, redirect_location, web_files

ROOT = Path(__file__).resolve().parents[2]
# The pages of Oddballz's book of the Help (web/oddballz/content/help/<name>.md, named by its listed contents.json): one
# pattern answers them all (ODDBALLZ_HELP_PAGE), only with the chooser on, as Petz 5's /content/help/<name>.md are read.
HELP_PAGES = tuple(sorted('/' + path.relative_to(WEB_ROOT).as_posix() for path in (WEB_ROOT / 'oddballz' / 'content' / 'help').glob('*.md')))
PUBLIC = 'https://reframed.example'
VARIANTS = ('development', 'prepared', 'production', 'production-prepared', 'production-release')
ABSENT = '/no-such-address/'
PETZ_PAGE = '/petz/'
PETZ_ALIASES = ('/index.html', '/petz')
# The Oddballz bundle every test server is given: a manifest and one content-addressed file.
BUNDLE_MANIFEST = b'{"format": "oddballz-bundle-v1", "files": {}, "eggs": [], "playpens": []}'
BUNDLE_FILE = b'PZJX\x01\x00\x00\x00 not a real package'
BUNDLE = '/api/oddballz/bundle/'
BUNDLE_ROUTES = (BUNDLE + 'manifest.json', BUNDLE + sha256(BUNDLE_FILE).hexdigest() + '.bin')
# Addresses that are nobody's, on or off: earlier addresses of the chooser and of Petz 5 beside it, and near misses.
NOWHERE = ('/petz5/', '/petz5', '/petz5/?runtime=main', '/petz/index.html', '/chooser.html', '/chooser.js', '/chooser.css', '/games/index.html',
           '/games/chooser.html', '/oddballz/index.html', '/oddballz/content/', '/oddballz/../index.html')
# The chooser's pages typed without the last slash: sent on to the page with the chooser on, nobody's with it off.
SLASHLESS = ('/games', '/oddballz')


_servers = {}
_cleanup = ExitStack()


def served(variant, chooser, public_url=''):
    """(get, root) of one server variant, started once: get(path, **request headers) -> (status, headers without Date
    and Server, body); root is its temporary folder."""
    key = (variant, chooser, public_url)
    if key not in _servers:
        root = Path(_cleanup.enter_context(tempfile.TemporaryDirectory()))
        options = dict(runtime_config={'hidden': [], 'disabled': []}, public_url=public_url, game_chooser=chooser,
                       crash_report_config=CrashReportConfig(enabled=False, directory=root / 'reports'),
                       oddballz_bundle_root=root / 'oddballz-bundle')
        if 'prepared' in variant:
            del options['oddballz_bundle_root']
            folder = root / 'oddballz' / 'bundle'
        else:
            folder = options['oddballz_bundle_root']
        folder.mkdir(parents=True)
        (folder / 'manifest.json').write_bytes(BUNDLE_MANIFEST)
        (folder / BUNDLE_ROUTES[1].rsplit('/', 1)[1]).write_bytes(BUNDLE_FILE)
        (folder / 'notes.txt').write_bytes(b'not a bundle file')
        # The build id hashes every module of web/ at each start; it is not what these tests are about.
        with patch('server.shared.server.report_build_id', return_value='test-build'):
            if 'prepared' in variant:
                base = handler_for(None, prepared_runtime=RuntimeAssets(root, {}, [], folder), **options)
            else:
                base = handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=root), root / 'audio', root / 'textures',
                                   font_packet_path=root / 'fonts.json', application_bundle_root=root / 'bundle',
                                   voice_root=root / 'voice', **options)
        if variant == 'production-release':
            make_image(root / 'image')
            base = production_handler(base, releases=WebReleases(root / 'image'))
        elif variant.startswith('production'):
            base = production_handler(base)

        _servers[key] = start(base, GameServer if variant.startswith('production') else PetzHTTPServer), root
    return _servers[key]


def start(base, server_class=PetzHTTPServer):
    """get(path, **request headers) of a server started for this handler; stopped when the module is done."""
    class Handler(base):
        def log_message(self, *args): pass
        def log_request(self, *args): pass
    server = server_class(('127.0.0.1', 0), Handler)
    thread = threading.Thread(target=server.serve_forever, kwargs={'poll_interval': .02}, daemon=True)
    thread.start()

    def stop():
        server.shutdown(); server.server_close(); thread.join(5)
    _cleanup.callback(stop)

    def get(path, **headers):
        connection = HTTPConnection('127.0.0.1', server.server_port, timeout=10)
        try:
            connection.request('GET', path, headers={name.replace('_', '-'): value for name, value in headers.items()})
            response = connection.getresponse()
            return response.status, {k: v for k, v in response.getheaders() if k not in ('Date', 'Server')}, response.read()
        finally:
            connection.close()
    return get


def tearDownModule():
    _servers.clear()
    _cleanup.close()


class SettingTests(unittest.TestCase):
    def load(self, text, env=None):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / '.env'
            path.write_text(text, encoding='utf-8')
            return load_game_chooser(path, {} if env is None else env)

    def test_on_unless_set_to_false(self):
        # On by default; false turns it off.
        with tempfile.TemporaryDirectory() as directory:
            self.assertIs(load_game_chooser(Path(directory) / 'missing', {}), True)
        for text, expected in (('', True), ('PETZ_GAME_CHOOSER=false', False), ('PETZ_GAME_CHOOSER=FALSE', False), ('PETZ_GAME_CHOOSER=true', True),
                               ('PETZ_GAME_CHOOSER=TRUE', True), ('PETZ_GAME_CHOOSER="true" # on', True), ('OTHER=false', True)):
            with self.subTest(text=text):
                self.assertIs(self.load(text), expected)
        self.assertIs(self.load('PETZ_GAME_CHOOSER=false', {'PETZ_GAME_CHOOSER': 'true'}), True)
        self.assertIs(self.load('PETZ_GAME_CHOOSER=true', {'PETZ_GAME_CHOOSER': 'false'}), False)
        for value in ('', 'yes', '1', 'on', 'true false'):
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, 'PETZ_GAME_CHOOSER must be true or false'):
                self.load('PETZ_GAME_CHOOSER=' + value)

    def test_the_most_oddballz_creatures_out_is_a_whole_number_from_1_to_12_defaulting_to_5(self):
        def load(text, env=None):
            with tempfile.TemporaryDirectory() as directory:
                path = Path(directory) / '.env'
                path.write_text(text, encoding='utf-8')
                return load_oddballz_max_creatures(path, {} if env is None else env)
        with tempfile.TemporaryDirectory() as directory:
            self.assertEqual(load_oddballz_max_creatures(Path(directory) / 'missing', {}), 10)
        for text, expected in (('', 10), ('ODDBALLZ_MAX_CREATURES=1', 1), ('ODDBALLZ_MAX_CREATURES=7', 7), ('ODDBALLZ_MAX_CREATURES=80', 80),
                               ('ODDBALLZ_MAX_CREATURES="2" # a pair', 2), ('OTHER=9', 10)):
            with self.subTest(text=text):
                self.assertEqual(load(text), expected)
        self.assertEqual(load('ODDBALLZ_MAX_CREATURES=3', {'ODDBALLZ_MAX_CREATURES': '4'}), 4)
        for value in ('', '0', '81', '05', '-1', '2.5', 'five', '1 2', '10000'):
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, 'ODDBALLZ_MAX_CREATURES must be an integer from 1 to 80'):
                load('ODDBALLZ_MAX_CREATURES=' + value)
        # The example file names the setting commented out, at its default.
        example = (ROOT / '.env.example').read_text(encoding='utf-8').splitlines()
        self.assertIn('# ODDBALLZ_MAX_CREATURES=10', example)
        self.assertFalse([line for line in example if line.startswith('ODDBALLZ_MAX_CREATURES=')])

    def test_a_server_tells_the_oddballz_page_the_number_with_the_chooser_on_and_refuses_an_invalid_one(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            def make(**settings):
                with patch('server.shared.server.report_build_id', return_value='test-build'):
                    return handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=root), root / 'audio', root / 'textures',
                                       font_packet_path=root / 'fonts.json', application_bundle_root=root / 'bundle', voice_root=root / 'voice',
                                       runtime_config={}, crash_report_config=CrashReportConfig(enabled=False, directory=root / 'reports'), **settings)
            told = lambda get: json.loads(get('/api/runtime-config')[2]).get('oddballzMaxCreatures')
            environment = {key: value for key, value in os.environ.items() if key != 'ODDBALLZ_MAX_CREATURES'}
            with patch.dict(os.environ, environment, clear=True):
                self.assertEqual(told(start(make(game_chooser=True))), 10)
                self.assertIsNone(told(start(make(game_chooser=False))), 'without the chooser there is no Oddballz page to tell')
                self.assertEqual(told(start(make(game_chooser=True, oddballz_max_creatures=2))), 2)
            with patch.dict(os.environ, {'ODDBALLZ_MAX_CREATURES': '7'}):
                self.assertEqual(told(start(make(game_chooser=True))), 7)
            # A bad value stops the start, with the chooser on or off.
            for chooser in (True, False):
                with patch.dict(os.environ, {'ODDBALLZ_MAX_CREATURES': '0'}), self.assertRaisesRegex(ValueError, 'ODDBALLZ_MAX_CREATURES'):
                    make(game_chooser=chooser)

    def test_the_example_file_leaves_it_on(self):
        lines = [line for line in (ROOT / '.env.example').read_text(encoding='utf-8').splitlines() if line.startswith('PETZ_GAME_CHOOSER=')]
        self.assertEqual(lines, ['PETZ_GAME_CHOOSER=true'])
        self.assertIs(self.load(lines[0]), True)
        babyz = [line for line in (ROOT / '.env.example').read_text(encoding='utf-8').splitlines() if line.startswith('BABYZ_ENABLED=')]
        self.assertEqual(babyz, ['BABYZ_ENABLED=true'])
        with tempfile.TemporaryDirectory() as directory:
            missing = Path(directory) / 'missing'
            self.assertIs(load_babyz_enabled(missing, {}), True)
            self.assertIs(load_babyz_enabled(missing, {'BABYZ_ENABLED': 'false'}), False)
            self.assertIs(load_babyz_enabled(missing, {'BABYZ_ENABLED': 'TRUE'}), True)
            with self.assertRaisesRegex(ValueError, 'BABYZ_ENABLED must be true or false'):
                load_babyz_enabled(missing, {'BABYZ_ENABLED': 'maybe'})

    def test_a_server_reads_the_setting_and_refuses_an_invalid_one(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            def make():
                with patch('server.shared.server.report_build_id', return_value='test-build'):
                    return handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=root), root / 'audio', root / 'textures',
                                       font_packet_path=root / 'fonts.json', application_bundle_root=root / 'bundle', voice_root=root / 'voice',
                                       runtime_config={}, crash_report_config=CrashReportConfig(enabled=False, directory=root / 'reports'))
            with patch.dict(os.environ, {'PETZ_GAME_CHOOSER': 'true'}):
                on = start(make())
            with patch.dict(os.environ, {'PETZ_GAME_CHOOSER': 'false'}):
                off = start(make())
            environment = {key: value for key, value in os.environ.items() if key != 'PETZ_GAME_CHOOSER'}
            with patch.dict(os.environ, environment, clear=True):
                unset = start(make())
            self.assertEqual([get(GAMES_PAGE)[0] for get in (on, off, unset)], [200, 404, 200])
            self.assertEqual([json.loads(get('/api/runtime-config')[2]).get('gameChooser') for get in (on, off, unset)], [True, None, True])
            with patch.dict(os.environ, {'PETZ_GAME_CHOOSER': 'maybe'}), self.assertRaisesRegex(ValueError, 'PETZ_GAME_CHOOSER'):
                make()


class RouteTableTests(unittest.TestCase):
    @patch('server.shared.server.report_build_id', return_value='test-build')
    def test_open_babyz_rooms_keep_their_files_for_three_distinct_stock_builds(self, _build):
        root = Path(_cleanup.enter_context(tempfile.TemporaryDirectory()))
        house, cache = root / 'house', root / 'cache'
        (house / 'assets').mkdir(parents=True)
        store = SimpleNamespace(breeds={}, scenes={}, resource_root=house)
        def base(chooser):
            return handler_for(store, runtime_config={}, game_chooser=chooser,
                               crash_report_config=CrashReportConfig(enabled=False, directory=root / 'reports'))

        def make(data, extension):
            name = sha256(data).hexdigest() + '.' + extension
            (house / 'assets' / name).write_bytes(data)
            return name

        shared = make(b'shared', 'css')
        song = make(b'recording', 'wav')
        modules = [make(bytes([n]), 'mjs') for n in range(4)]
        def activate(n, chooser=True):
            files = [shared, modules[n]] + ([song] if n == 1 else [])
            html = ('<form id="babyz-stock-form"></form>' + ''.join(f'"./assets/{name}"' for name in files)).encode()
            (house / 'index.html').write_bytes(html)
            (house / 'stock-house.sha256').write_text(sha256(html).hexdigest(), encoding='ascii')
            return start(production_handler(base(chooser), babyz_house_dir=house, babyz_cache=cache), GameServer)

        path = '/babyz/assets/'
        off = activate(0, False)
        self.assertEqual(off(path + modules[0])[0], 404)
        self.assertFalse(cache.exists())
        activate(0)
        activate(1)
        activate(2)
        again = activate(2)
        self.assertEqual(again(path + modules[0])[2], bytes([0]))
        self.assertEqual(again(path + modules[3])[0], 404)
        # A rollback counts as another activation. The fourth house should now evict the second.
        rollback = activate(0)
        status, headers, body = rollback(path + song, Range='bytes=2-4')
        self.assertEqual((status, body), (206, b'cor'))
        self.assertIn('immutable', headers['Cache-Control'])
        self.assertEqual(headers['ETag'], '"' + song.split('.')[0] + '"')
        page = activate(3)
        self.assertIn(modules[3].encode(), page('/babyz/')[2])
        self.assertEqual([page(path + name)[0] for name in modules], [200, 404, 200, 200])
        self.assertEqual(page(path + song)[0], 404)
        self.assertEqual(page(path + shared)[2], b'shared')
        self.assertEqual(page(path + 'releases.json')[0], 404)
        self.assertEqual(activate(3, False)(path + modules[0])[0], 404)
        # Only the offered stock files belong to the cache. Never serve a changed body at an immutable URL.
        self.assertFalse((cache / song).exists())
        self.assertFalse((cache / 'index.html').exists())
        (cache / modules[0]).write_bytes(b'changed')
        self.assertEqual(page(path + modules[0])[0], 404)
        self.assertEqual(page(path + modules[3])[0], 200)
        # Never follow paths found in a damaged history, including during pruning.
        outside = root / 'sibling'
        outside.write_bytes(b'untouched')
        (cache / 'releases.json').write_text(json.dumps({'a' * 64: ['../sibling']}), encoding='ascii')
        with self.assertRaisesRegex(ValueError, 'Babyz release cache'):
            activate(3)
        self.assertEqual(outside.read_bytes(), b'untouched')

    def test_packaged_house_needs_a_stock_build_and_both_settings(self):
        house = SimpleNamespace(babyz_house_root=Path('babyz'))
        self.assertEqual(packaged_babyz_house(house, True), house.babyz_house_root)
        self.assertIsNone(packaged_babyz_house(house, False))
        self.assertIsNone(packaged_babyz_house(None, True))
        self.assertIsNone(packaged_babyz_house(SimpleNamespace(babyz_house_root=None), True))
        self.assertEqual(packaged_babyz_house(house, True, 'TRUE'), house.babyz_house_root)
        self.assertIsNone(packaged_babyz_house(house, True, 'false'))
        self.assertIsNone(packaged_babyz_house(house, False, 'true'))
        self.assertIsNone(packaged_babyz_house(None, False, 'false'))
        for missing in (None, SimpleNamespace(babyz_house_root=None)):
            with self.assertRaisesRegex(ValueError, 'stock Babyz house'):
                packaged_babyz_house(missing, True, 'true')
        with self.assertRaisesRegex(ValueError, 'true or false'):
            packaged_babyz_house(house, True, 'yes')

    @patch('server.shared.server.report_build_id', return_value='test-build')
    def test_development_server_serves_built_stock_house_when_chooser_and_babyz_are_enabled(self, _build):
        house = Path(_cleanup.enter_context(tempfile.TemporaryDirectory()))
        (house / 'assets').mkdir()
        audio = b'RIFFtestaudio'
        clip = sha256(audio).hexdigest() + '.wav'
        (house / 'assets' / clip).write_bytes(audio)
        html = f'<form id="babyz-stock-form"></form>"./assets/{clip}"'.encode()
        (house / 'index.html').write_bytes(html)
        (house / 'stock-house.sha256').write_text(sha256(html).hexdigest(), encoding='ascii')
        store = SimpleNamespace(breeds={}, scenes={}, resource_root=house)
        for chooser, enabled in ((True, True), (True, False), (False, True)):
            with self.subTest(chooser=chooser, babyz=enabled):
                get = start(handler_for(store, runtime_config={}, game_chooser=chooser,
                                        babyz_house_root=house, babyz_enabled=enabled,
                                        crash_report_config=CrashReportConfig(enabled=False, directory=house / 'reports')))
                active = chooser and enabled
                if chooser:
                    games = get(GAMES_PAGE)[2]
                    self.assertEqual(b'href="/babyz/"' in games, active)
                    self.assertEqual(b'id="babyz-soon"' in games, not active)
                    self.assertEqual(b'id="babyz-download"' in games, active)
                    for suffix in (b'windows-x64.exe', b'macos-universal.dmg', b'linux-x64.deb'):
                        self.assertEqual(
                            b'https://github.com/PetzReframed/Reframed/releases/latest/download/Babyz-Reframed-' + suffix in games,
                            active,
                        )
                self.assertEqual(get('/babyz?visit=1')[0], 308 if active else 404)
                if active:
                    self.assertEqual(get('/babyz?visit=1')[1]['Location'], '/babyz/?visit=1')
                    self.assertEqual(get('/babyz/')[2], html)
                    status, headers, part = get(f'/babyz/assets/{clip}', Range='bytes=4-7')
                    self.assertEqual((status, headers['Content-Range'], part), (206, f'bytes 4-7/{len(audio)}', b'test'))
                else:
                    self.assertEqual(get('/babyz/')[0], 404)

    @patch('server.shared.server.report_build_id', return_value='test-build')
    def test_only_the_opted_in_stock_house_gets_a_playable_card(self, _build):
        house = Path(_cleanup.enter_context(tempfile.TemporaryDirectory()))
        index, marker = house / 'index.html', house / 'stock-house.sha256'
        index.write_bytes(b'<form id="babyz-stock-form"></form>')
        store = SimpleNamespace(breeds={}, scenes={}, resource_root=house)
        def base(chooser):
            return handler_for(store, runtime_config={}, game_chooser=chooser,
                               crash_report_config=CrashReportConfig(enabled=False, directory=house / 'reports'))

        with self.assertRaisesRegex(ValueError, 'stock house'):
            production_handler(base(True), babyz_house_dir=house)
        marker.write_text(sha256(index.read_bytes()).hexdigest(), encoding='ascii')
        private = load_babyz_nursery(house)
        with self.assertRaisesRegex(ValueError, 'one Babyz'):
            production_handler(base(True), babyz_nursery=private, babyz_house_dir=house)
        for chooser, stock, nursery in ((True, True, False), (True, False, True),
                                        (True, False, False), (False, True, False), (False, False, True)):
            with self.subTest(chooser=chooser, stock=stock, nursery=nursery):
                get = start(production_handler(base(chooser), babyz_house_dir=house if stock else None,
                                               babyz_nursery=private if nursery else None), GameServer)
                if chooser:
                    status, headers, games = get('/games/')
                    self.assertEqual(status, 200)
                    self.assertEqual(b'href="/babyz/"' in games, stock)
                    self.assertEqual(b'id="babyz-soon"' in games, not stock)
                    self.assertEqual(games.count(b'data-game="babyz"'), 1)
                    self.assertEqual(games.count(b'data-i18n="chooser.play"'), 2 + int(stock))
                    self.assertEqual(games.count(b'data-i18n="chooser.download"'), 3 + int(stock))
                    for platform, suffix in ((b'windows', b'windows-x64.exe'),
                                             (b'macos', b'macos-universal.dmg'),
                                             (b'linux', b'linux-x64.deb')):
                        self.assertIn(
                            b'https://github.com/PetzReframed/Reframed/releases/latest/download/Image-Maker-Reframed-' + suffix,
                            games,
                        )
                        self.assertIn(
                            b'id="image-' + platform + b'" aria-labelledby="image-download image-name image-' + platform + b'"',
                            games,
                        )
                        self.assertEqual(
                            b'https://github.com/PetzReframed/Reframed/releases/latest/download/Babyz-Reframed-' + suffix in games,
                            stock,
                        )
                        self.assertEqual(
                            b'id="babyz-' + platform + b'" aria-labelledby="babyz-download babyz-name babyz-' + platform + b'"' in games,
                            stock,
                        )
                    self.assertEqual(headers['ETag'], '"' + sha256(games).hexdigest() + '"')
                enabled = (chooser and stock) or nursery
                self.assertEqual(get('/babyz')[0], 308 if enabled else 404)
                self.assertEqual(get('/babyz/')[0], 200 if enabled else 404)
                self.assertEqual(get('/babyz/stock-house.sha256')[0], 404)
        get = start(production_handler(base(True), babyz_house_dir=house), GameServer)
        opening, closing = b'<!-- babyz-card -->', b'<!-- /babyz-card -->'
        for malformed in (opening, closing, closing + opening, opening * 2 + closing, opening + closing * 2):
            with self.subTest(markers=malformed), patch('server.shared.server.with_public_url', return_value=malformed):
                self.assertEqual(get(GAMES_PAGE)[2], malformed)
        index.write_bytes(index.read_bytes() + b'<!-- changed -->')
        with self.assertRaisesRegex(ValueError, 'stock house'):
            production_handler(base(True), babyz_house_dir=house)
        index.write_bytes(index.read_bytes() + b'<script id="babyz-saved-baby"></script>')
        marker.write_text(sha256(index.read_bytes()).hexdigest(), encoding='ascii')
        with self.assertRaisesRegex(ValueError, 'stock house'):
            production_handler(base(True), babyz_house_dir=house)

    def test_redirect_preserves_query_syntax_and_encodes_text_for_a_header(self):
        self.assertEqual(redirect_location('/petz/', 'name=Zoë Bell&return=%2Fgames%2F'),
                         '/petz/?name=Zo%C3%AB%20Bell&return=%2Fgames%2F')
        query = 'name=A&name=&return=%2f&label=%0A'
        self.assertEqual(redirect_location('/babyz/', query), '/babyz/?' + query)

    def test_redirect_declines_queries_with_literal_control_characters(self):
        for code in (*range(32), 127):
            with self.subTest(code=code):
                self.assertIsNone(redirect_location('/petz/', 'name=A' + chr(code) + 'B'))
                self.assertIsNone(redirect_location('/petz' + chr(code) + '/', ''))

    def test_bundle_lookup_uses_direct_entries_and_refreshes_when_files_change(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.assertIsNone(listed_file(root, 'manifest.json'))
            manifest = root / 'manifest.json'
            manifest.write_text('{}')
            self.assertEqual(listed_file(root, 'manifest.json'), manifest.resolve())
            nested = root / 'source'
            nested.mkdir()
            (nested / 'manifest.json').write_text('{}')
            self.assertIsNone(listed_file(root, 'source/manifest.json'))
            manifest.unlink()
            self.assertIsNone(listed_file(root, 'manifest.json'))

    def test_every_chooser_and_oddballz_file_has_its_route(self):
        # The Babyz modules, card icon and start-page loading picture are the files of web/babyz the chooser serves.
        files = {path.relative_to(WEB_ROOT).as_posix() for folder in ('games', 'oddballz', 'babyz/icons') for path in (WEB_ROOT / folder).rglob('*') if path.is_file()}
        files |= {path.relative_to(WEB_ROOT).as_posix() for path in (WEB_ROOT / 'babyz').glob('*') if path.is_file() and path.suffix != '.html'}
        # Oddballz's dated changelog files are not served one by one: the server combines them at one address
        # (server/shared/changelog.py), which is answered only with the chooser on, as the page is.
        notes = {path.relative_to(WEB_ROOT).as_posix() for path in game_root('oddballz').iterdir()}
        self.assertTrue(notes and notes < files)
        # Nor are the pages of Oddballz's book of the Help (HELP_PAGES): the pattern answers every Markdown file of their
        # folder, and no other file of the two folders; the deployment lets exactly those addresses through.
        pages = {name for name in files if ODDBALLZ_HELP_PAGE.fullmatch('/' + name)}
        self.assertTrue(HELP_PAGES)
        self.assertEqual({'/' + name for name in pages}, set(HELP_PAGES))
        for route in HELP_PAGES:
            self.assertTrue(allowed_get(route), route)
        for route in ('/oddballz/content/help/../index.html', '/oddballz/content/help/sub/page.md', '/oddballz/content/help/Page.md',
                      '/oddballz/content/help/page.json', '/oddballz/content/page.md'):
            self.assertFalse(ODDBALLZ_HELP_PAGE.fullmatch(route) or allowed_get(route), route)
        # Petz 5 draws its Back Yard ants with Oddballz's ball drawing modules (web/shared/backyard-ant-model.js), so those
        # are in the main table and are answered with the chooser off as well.
        drawing = {f'oddballz/{name}.js' for name in ('art', 'ballz', 'draw', 'lnz', 'raster', 'shape', 'texture')}
        for name in drawing:
            self.assertEqual(str(STATIC['/' + name][0]), name)
        self.assertEqual({str(name) for name, _ in CHOOSER_STATIC.values()}, files - notes - pages - drawing)
        self.assertNotIn(GAME_ROUTES['oddballz'], STATIC)
        self.assertTrue(allowed_get(GAME_ROUTES['oddballz']))
        self.assertEqual((CHOOSER_STATIC[GAMES_PAGE][0], CHOOSER_STATIC[ODDBALLZ_PAGE][0]), ('games/index.html', 'oddballz/index.html'))
        for route, (name, content_type) in CHOOSER_STATIC.items():
            with self.subTest(route=route):
                self.assertEqual(STATIC[route], (name, content_type))
                # A file's address is its place under web/; a page's is its folder.
                self.assertEqual(route, '/' + (name.removesuffix('index.html') if name.endswith('/index.html') else name))
                self.assertTrue(allowed_get(route))
        self.assertEqual([route for route, (name, _) in STATIC.items() if str(name) == 'petz/index.html'], [PETZ_PAGE])
        self.assertTrue(allowed_get(PETZ_PAGE))
        self.assertEqual(list(WEB_ROOT.glob('chooser.*')), [])

    def test_the_route_table_is_listed_from_the_web_folders(self):
        # A served folder gives each of its files the address of its own path. Pages are left out, the folders below it
        # are listed only on request, a folder the tree does not hold gives nothing, and a file without a known type
        # stops the listing with its name.
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / 'game' / 'window').mkdir(parents=True)
            for name in ('game/module.js', 'game/style.css', 'game/page.html', 'game/window/part.js', 'game/window/kernel.wasm'):
                (root / name).write_bytes(b'')
            top = {'/game/module.js': ('game/module.js', 'text/javascript; charset=utf-8'), '/game/style.css': ('game/style.css', 'text/css; charset=utf-8')}
            self.assertEqual(web_files('game', root=root), top)
            self.assertEqual(web_files('game', below=True, root=root), {**top, '/game/window/part.js': ('game/window/part.js', 'text/javascript; charset=utf-8'),
                                                                        '/game/window/kernel.wasm': ('game/window/kernel.wasm', 'application/wasm')})
            self.assertEqual(web_files('absent', root=root), {})
            (root / 'game' / 'module.js.orig').write_bytes(b'')
            with self.assertRaisesRegex(ValueError, r'web/game/module\.js\.orig has no content type'):
                web_files('game', root=root)
        # The table of this tree: every file of Petz 5's folder, of the folder both games use and of the codec's folder
        # is served at its own path with or without the chooser, and no route names a file that is not there.
        own = {path.relative_to(WEB_ROOT).as_posix() for folder in ('petz', 'shared', 'vendor') for path in (WEB_ROOT / folder).rglob('*')
               if path.is_file() and path.suffix != '.html'}
        self.assertGreater(len(own), 1000)
        for name in own:
            self.assertEqual(STATIC['/' + name][0], name)
            self.assertNotIn('/' + name, CHOOSER_STATIC)
        self.assertEqual([route for route, (name, _) in STATIC.items() if not (WEB_ROOT / name).is_file()], [])

    def test_petz_aliases_permanently_redirect_to_the_canonical_page_with_the_exact_query(self):
        for variant in VARIANTS:
            for chooser in (False, True):
                get, _ = served(variant, chooser)
                query = '?runtime=main&return=%2Foddballz%2F&return='
                status, headers, body = get('/' + query)
                self.assertEqual((status, headers.get('Location'), headers.get('Cache-Control'), body),
                                 (307, (GAMES_PAGE if chooser else PETZ_PAGE) + query, 'no-store', b''))
                for alias in PETZ_ALIASES:
                    for query in ('', '?runtime=main&return=%2Foddballz%2F&return='):
                        with self.subTest(variant=variant, chooser=chooser, alias=alias, query=query):
                            status, headers, body = get(alias + query)
                            self.assertEqual((status, headers.get('Location'), body), (308, PETZ_PAGE + query, b''))

    def test_retired_modes_are_rejected_at_the_canonical_petz_page(self):
        for variant in VARIANTS:
            for chooser in (False, True):
                get, _ = served(variant, chooser)
                for query in ('?runtime=prototype', '?view=workbench'):
                    with self.subTest(variant=variant, chooser=chooser, query=query):
                        self.assertEqual(get(PETZ_PAGE + query)[0], 404)


class OffTests(unittest.TestCase):
    def test_the_new_addresses_are_answered_as_an_address_that_does_not_exist(self):
        for variant in VARIANTS:
            with self.subTest(variant=variant):
                get, _ = served(variant, False)
                absent = get(ABSENT)
                self.assertEqual((absent[0], absent[2]), (404, b'{"error": "Not found"}'))
                for route in [*CHOOSER_STATIC, *HELP_PAGES, *NOWHERE, *SLASHLESS, GAMES_PAGE + '?runtime=main', *BUNDLE_ROUTES, BUNDLE_ROUTES[1] + '?nostore', GAME_ROUTES['oddballz']]:
                    self.assertEqual(get(route), absent, route)
                    self.assertEqual(get(route, Accept_Encoding='gzip', If_None_Match='*'), absent, route)

    def test_the_petz_page_is_served_and_the_configuration_does_not_name_the_chooser(self):
        index = (WEB_ROOT / 'petz' / 'index.html').read_bytes()
        for variant in VARIANTS:
            with self.subTest(variant=variant):
                get, root = served(variant, False)
                status, _, body = get(PETZ_PAGE)
                self.assertEqual((status, body), (200, (root / 'image/index.html').read_bytes() if variant == 'production-release' else index))
                self.assertNotRegex(get('/api/runtime-config')[2].decode().lower(), 'chooser|oddballz|games')

    def test_the_setting_changes_only_the_new_addresses_and_one_key_of_the_configuration(self):
        # Every kind of non-JavaScript route, Petz with its queries, and the first JavaScript modules.
        scripts = [route for route in STATIC if route.endswith(('.js', '.mjs')) and route not in CHOOSER_STATIC][:40]
        routes = [route for route in STATIC if not route.endswith(('.js', '.mjs')) and route not in CHOOSER_STATIC]
        routes += [*scripts, '/shared/browser-i18n.js', '/api/health', '/content/help/welcome.md', ABSENT, *NOWHERE, *PETZ_ALIASES,
                   *(PETZ_PAGE + query for query in ('?runtime=main', '?assets=all', '?runtime=prototype', '?view=workbench'))]
        self.assertIn(PETZ_PAGE, routes)
        for variant in VARIANTS:
            with self.subTest(variant=variant):
                off, on = served(variant, False)[0], served(variant, True)[0]
                found = 0
                for route in routes:
                    answer = off(route)
                    self.assertEqual(on(route), answer, route)
                    found += answer[0] == 200
                self.assertGreater(found, 80)
                for headers in ({'Accept_Encoding': 'gzip'}, {'If_None_Match': '*'}):
                    self.assertEqual(on(PETZ_PAGE, **headers), off(PETZ_PAGE, **headers), headers)
                self.assertEqual(off('/shared/browser-i18n.js')[2], browser_i18n_module(WEB_ROOT))
                # The configuration: the same answer with one more key.
                (status, headers, body), (on_status, on_headers, on_body) = off('/api/runtime-config'), on('/api/runtime-config')
                self.assertEqual((status, on_status), (200, 200))
                # The second key is Oddballz's own setting (ODDBALLZ_MAX_CREATURES), at its default.
                self.assertEqual(json.loads(on_body), {**json.loads(body), 'gameChooser': True, 'oddballzMaxCreatures': 10})
                self.assertEqual({**on_headers, 'Content-Length': ''}, {**headers, 'Content-Length': ''})


class OnTests(unittest.TestCase):
    def test_the_chooser_is_at_its_own_address(self):
        chooser = (WEB_ROOT / 'games/index.html').read_bytes()
        for variant in VARIANTS:
            with self.subTest(variant=variant):
                get, _ = served(variant, True)
                for route in (GAMES_PAGE, GAMES_PAGE + '?runtime=main'):
                    status, headers, body = get(route)
                    self.assertEqual((status, body, headers['Content-Type']), (200, chooser, 'text/html; charset=utf-8'), route)
                    self.assertIn(b'href="/petz/" data-game="petz5"', body)
                    self.assertIn(b'href="/tools/petz-player/"', body)
                    self.assertIn(b'href="/tools/image-maker/"', body)
                    self.assertIn(b'href="/tools/breed-converter/"', body)
                    self.assert_isolated(headers)

    def test_petz_player_is_public_with_or_without_the_chooser(self):
        page = '/tools/petz-player/'
        index = (WEB_ROOT / 'petz/player/index.html').read_bytes()
        for variant in VARIANTS:
            for chooser in (True, False):
                with self.subTest(variant=variant, chooser=chooser):
                    get, _ = served(variant, chooser)
                    status, headers, body = get(page)
                    self.assertEqual((status, body, headers['Content-Type']), (200, index, 'text/html; charset=utf-8'))
                    self.assert_isolated(headers)
                    if variant.startswith('production'):
                        self.assertEqual(headers['Cache-Control'], 'no-cache')
                        self.assertEqual(get(page, If_None_Match=headers['ETag'])[0], 304)
                    status, headers, _ = get(page[:-1] + '?a=1')
                    self.assertEqual((status, headers['Location']), (308, page + '?a=1'))
                    self.assertEqual(get('/petz/player/index.html')[0], 404)
                    status, headers, body = get('/petz/player/icon.png')
                    self.assertEqual((status, headers['Content-Type']), (200, 'image/png'))
                    self.assertEqual(body, (WEB_ROOT / 'petz/player/icon.png').read_bytes())
                    status, headers, body = get('/petz/player/icon-512.png')
                    self.assertEqual((status, headers['Content-Type']), (200, 'image/png'))
                    self.assertEqual(body, (WEB_ROOT / 'petz/player/icon-512.png').read_bytes())
                    status, headers, body = get('/shared/xp-window.css')
                    self.assertEqual((status, headers['Content-Type']), (200, 'text/css; charset=utf-8'))
                    self.assertEqual(body, (WEB_ROOT / 'shared/xp-window.css').read_bytes())

    def test_petz_image_is_public_with_or_without_the_chooser(self):
        page = '/tools/image-maker/'
        index = (WEB_ROOT / 'petz/image/index.html').read_bytes()
        for variant in VARIANTS:
            for chooser in (True, False):
                with self.subTest(variant=variant, chooser=chooser):
                    get, _ = served(variant, chooser)
                    status, headers, body = get(page)
                    self.assertEqual((status, body, headers['Content-Type']), (200, index, 'text/html; charset=utf-8'))
                    self.assert_isolated(headers)
                    if variant.startswith('production'):
                        self.assertEqual(headers['Cache-Control'], 'no-cache')
                        self.assertEqual(get(page, If_None_Match=headers['ETag'])[0], 304)
                    status, headers, _ = get(page[:-1] + '?a=1')
                    self.assertEqual((status, headers['Location']), (308, page + '?a=1'))
                    self.assertEqual(get('/tools/petz-image/')[0], 404)
                    self.assertEqual(get('/petz/image/index.html')[0], 404)
                    status, headers, body = get('/petz/image/icon.png')
                    self.assertEqual((status, headers['Content-Type']), (200, 'image/png'))
                    self.assertEqual(body, (WEB_ROOT / 'petz/image/icon.png').read_bytes())
                    status, headers, body = get('/petz/image/icon-512.png')
                    self.assertEqual((status, headers['Content-Type']), (200, 'image/png'))
                    self.assertEqual(body, (WEB_ROOT / 'petz/image/icon-512.png').read_bytes())
                    status, headers, body = get('/shared/animated-gif.js')
                    self.assertEqual((status, headers['Content-Type']), (200, 'text/javascript; charset=utf-8'))
                    self.assertEqual(body, (WEB_ROOT / 'shared/animated-gif.js').read_bytes())

    def test_breed_converter_is_public_with_or_without_the_chooser(self):
        page = '/tools/breed-converter/'
        index = (WEB_ROOT / 'petz/converter/index.html').read_bytes()
        for variant in VARIANTS:
            for chooser in (True, False):
                with self.subTest(variant=variant, chooser=chooser):
                    get, _ = served(variant, chooser)
                    status, headers, body = get(page)
                    self.assertEqual((status, body, headers['Content-Type']), (200, index, 'text/html; charset=utf-8'))
                    self.assert_isolated(headers)
                    if variant.startswith('production'):
                        self.assertEqual(headers['Cache-Control'], 'no-cache')
                        self.assertEqual(get(page, If_None_Match=headers['ETag'])[0], 304)
                    status, headers, _ = get(page[:-1] + '?a=1')
                    self.assertEqual((status, headers['Location']), (308, page + '?a=1'))
                    self.assertEqual(get('/petz/converter/index.html')[0], 404)
                    status, headers, body = get('/petz/converter/icon.png')
                    self.assertEqual((status, headers['Content-Type']), (200, 'image/png'))
                    self.assertEqual(body, (WEB_ROOT / 'petz/converter/icon.png').read_bytes())
                    status, headers, body = get('/petz/converter/icon-512.png')
                    self.assertEqual((status, headers['Content-Type']), (200, 'image/png'))
                    self.assertEqual(body, (WEB_ROOT / 'petz/converter/icon-512.png').read_bytes())

    def test_the_petz_page_is_served_with_isolation_and_revalidation(self):
        index = (WEB_ROOT / 'petz' / 'index.html').read_bytes()
        for variant in VARIANTS:
            with self.subTest(variant=variant):
                get, root = served(variant, True)
                status, headers, body = get(PETZ_PAGE)
                self.assertEqual((status, body), (200, (root / 'image/index.html').read_bytes() if variant == 'production-release' else index))
                self.assert_isolated(headers)
                self.assertEqual(get(PETZ_PAGE + '?runtime=main')[::2], (200, body))
                if variant.startswith('production'):
                    self.assertEqual(headers['Cache-Control'], 'no-cache')
                    self.assertEqual(get(PETZ_PAGE, If_None_Match=headers['ETag'])[0], 304)

    def test_the_public_address_names_each_page_by_its_own_address(self):
        index, chooser = (WEB_ROOT / 'petz' / 'index.html').read_bytes(), (WEB_ROOT / 'games/index.html').read_bytes()
        for variant in ('development', 'production', 'production-prepared'):
            with self.subTest(variant=variant):
                off, on = served(variant, False, PUBLIC)[0], served(variant, True, PUBLIC)[0]
                self.assertEqual(off(PETZ_PAGE)[2], with_public_url(index, PUBLIC, PETZ_PAGE))
                self.assertEqual(on(PETZ_PAGE), off(PETZ_PAGE))
                self.assertEqual(on(PETZ_PAGE)[2].count(b'<meta property="og:url" content="https://reframed.example/petz/">'), 1)
                page = on(GAMES_PAGE)[2]
                self.assertEqual(page, with_public_url(chooser, PUBLIC, GAMES_PAGE))
                self.assertEqual(page.count(b'<meta property="og:url" content="https://reframed.example/games/">'), 1)
                self.assertEqual(page.count(b'content="https://reframed.example/icons/icon-512.png"'), 1)
                self.assertEqual(off(GAMES_PAGE)[0], 404)
                # Oddballz's page has link-preview tags of its own (its name, its sentence, its icon).
                page = on(ODDBALLZ_PAGE)[2]
                self.assertEqual(page.count(b'<meta property="og:title" content="Oddballz Reframed">'), 1)
                self.assertEqual(page.count(b'<meta property="og:url" content="https://reframed.example/oddballz/">'), 1)
                self.assertEqual(page.count(b'content="https://reframed.example/oddballz/icons/icon-512.png"'), 1)
                self.assertNotIn(b'content="/oddballz/icons/icon-512.png"', page)
                self.assertEqual(off(ODDBALLZ_PAGE)[0], 404)
                for route, source, picture in (
                    ('/tools/petz-player/', 'petz/player/index.html', '/petz/player/icon-512.png'),
                    ('/tools/image-maker/', 'petz/image/index.html', '/petz/image/icon-512.png'),
                    ('/tools/breed-converter/', 'petz/converter/index.html', '/petz/converter/icon-512.png'),
                    ('/petz/diagnostics.html', 'petz/diagnostics.html', '/icons/icon-512.png'),
                ):
                    expected = with_public_url((WEB_ROOT / source).read_bytes(), PUBLIC, route)
                    self.assertEqual(off(route)[2], expected, route)
                    self.assertEqual(on(route)[2], expected, route)
                    self.assertEqual(expected.count(f'<meta property="og:url" content="{PUBLIC}{route}">'.encode()), 1)
                    self.assertEqual(expected.count(f'content="{PUBLIC}{picture}"'.encode()), 1)

    def test_a_chooser_page_typed_without_its_last_slash_goes_to_the_page_and_does_not_exist_with_the_chooser_off(self):
        for variant in VARIANTS:
            with self.subTest(variant=variant):
                get, _ = served(variant, True)
                for route in ('/games', '/oddballz'):
                    status, headers, body = get(route)
                    self.assertEqual((status, headers['Location'], body), (308, route + '/', b''), route)
                self.assertEqual((get('/oddballz?x=1')[0], get('/oddballz?x=1')[1]['Location']), (308, '/oddballz/?x=1'))
                self.assertEqual(get('/oddballzz')[0], 404)
                off, _ = served(variant, False)
                for route in ('/games', '/oddballz'):
                    self.assertEqual(off(route)[0], 404, route)

    def test_the_chooser_the_oddballz_page_and_every_new_file_are_served_with_the_page_headers(self):
        for variant in VARIANTS:
            with self.subTest(variant=variant):
                get, _ = served(variant, True)
                for route, (name, content_type) in CHOOSER_STATIC.items():
                    status, headers, body = get(route)
                    self.assertEqual((status, body, headers['Content-Type']), (200, (WEB_ROOT / name).read_bytes(), content_type), route)
                    self.assert_isolated(headers)
                    if not variant.startswith('production'):
                        self.assertEqual(headers['Cache-Control'], 'no-store')
                    elif route.endswith('.json'):
                        self.assertEqual((headers['Cache-Control'], headers.get('ETag')), ('no-store', None))
                    else:
                        # Pages, modules, style sheets and icons are kept by the browser and revalidated by their hash.
                        self.assertEqual((headers['Cache-Control'], headers['ETag']), ('no-cache', '"' + sha256(body).hexdigest() + '"'), route)
                        self.assertEqual(get(route, If_None_Match=headers['ETag'])[::2], (304, b''))
                for route in HELP_PAGES:
                    status, headers, body = get(route)
                    self.assertEqual((status, body, headers['Content-Type']), (200, (WEB_ROOT / route[1:]).read_bytes(), 'text/markdown; charset=utf-8'), route)
                    self.assert_isolated(headers)
                self.assertEqual(get('/oddballz/content/help/no-such-page.md')[0], 404)
                absent = get(ABSENT)
                for route in NOWHERE:
                    self.assertEqual(get(route), absent, route)

    def test_the_oddballz_bundle_is_sent_from_its_folder_by_exact_name_only(self):
        self.assertEqual([bool(ODDBALLZ_BUNDLE.fullmatch(route)) for route in BUNDLE_ROUTES], [True, True])
        for variant in VARIANTS:
            with self.subTest(variant=variant):
                get, _ = served(variant, True)
                absent = get(ABSENT)
                for route, body, content_type in zip(BUNDLE_ROUTES, (BUNDLE_MANIFEST, BUNDLE_FILE), ('application/json', 'application/octet-stream')):
                    status, headers, sent = get(route)
                    self.assertEqual((status, sent, headers['Content-Type']), (200, body, content_type), route)
                    self.assert_isolated(headers)
                if variant.startswith('production'):
                    # The manifest is revalidated by its hash; a file named by its content is kept for good.
                    status, headers, sent = get(BUNDLE_ROUTES[0])
                    self.assertEqual((headers['Cache-Control'], headers['ETag']), ('no-cache', '"' + sha256(sent).hexdigest() + '"'))
                    self.assertEqual(get(BUNDLE_ROUTES[0], If_None_Match=headers['ETag'])[::2], (304, b''))
                    self.assertEqual(get(BUNDLE_ROUTES[1])[1]['Cache-Control'], 'public, max-age=31536000, immutable')
                else:
                    self.assertEqual([get(route)[1]['Cache-Control'] for route in BUNDLE_ROUTES], ['no-store', 'no-store'])
                # Nothing else of the folder or outside it: a file that is there but is not a bundle name, a file that
                # is not there, names in another form, a folder listing, a way out of the folder.
                for route in (BUNDLE + 'notes.txt', BUNDLE + 'a' * 64 + '.bin', BUNDLE + 'A' * 64 + '.bin', BUNDLE + 'manifest.json/', BUNDLE,
                              BUNDLE + 'a' * 63 + '.bin', BUNDLE + '../oddballz-bundle/manifest.json', BUNDLE + '%2e%2e/manifest.json', '/api/oddballz/', '/api/oddballz/status'):
                    self.assertEqual(get(route), absent, route)

    def test_production_serves_only_the_oddballz_folder_selected_by_the_prepared_export(self):
        from server.petz.runtime_assets import export_runtime_assets, load_runtime_assets
        from tests.petz.test_runtime_assets import RuntimeAssetsTests

        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            fixture = RuntimeAssetsTests()
            source, bundle = root / 'petz', root / 'odd'
            fixture.fixture(source)
            _, blob = fixture.oddballz_fixture(bundle)
            route = BUNDLE + blob['file']
            for folder in (None, bundle):
                prepared = root / ('combined' if folder else 'petz-only')
                export_runtime_assets(source, prepared, oddballz_bundle=folder)
                assets = load_runtime_assets(prepared)
                for enabled in (False, True):
                    with self.subTest(packaged=bool(folder), chooser=enabled), patch('server.shared.server.report_build_id', return_value='test-build'):
                        base = handler_for(None, prepared_runtime=assets, game_chooser=enabled,
                                           crash_report_config=CrashReportConfig(enabled=False, directory=root/'reports'))
                        get = start(production_handler(base), GameServer)
                        status, _, body = get(route)
                        if folder and enabled:
                            self.assertEqual((status, body), (200, (bundle/blob['file']).read_bytes()))
                            self.assertEqual(get(BUNDLE + 'manifest.json')[2], (bundle/'manifest.json').read_bytes())
                        else:
                            self.assertEqual(status, 404)
                            self.assertEqual(get(BUNDLE + 'manifest.json')[0], 404)

    def test_offline_oddballz_transfers_revalidate_and_obey_the_chooser(self):
        import gzip
        import shutil
        from deploy.check_oddballz_image import verify_transfer
        from deploy.compression import CompressionIndex
        from tools.shared.prepare_http_compression import prepare
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            bundle = root / 'bundle'
            bundle.mkdir()
            data = b'animation samples' * 250
            digest = sha256(data).hexdigest()
            row = {'file': digest + '.bin', 'size': len(data), 'sha256': digest}
            (bundle / row['file']).write_bytes(data)
            manifest = json.dumps({'format': 'oddballz-bundle-v1', 'eggs': [], 'playpens': [],
                                   'files': {'animation/0': row, 'animation/1': row}}).encode()
            (bundle / 'manifest.json').write_bytes(manifest)
            (bundle / 'private.txt').write_text('unlisted')
            out = root / 'compressed'
            brotli = 'node' if shutil.which('node') else None
            result = prepare(bundle, out, 'oddballz', brotli=brotli)
            self.assertEqual({r['path'] for r in result['entries']}, {'manifest.json', row['file']})
            index = CompressionIndex(bundle, out, 'oddballz')
            for enabled in (True, False):
                base = handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=root), game_chooser=enabled,
                                   oddballz_bundle_root=bundle, runtime_config={},
                                   crash_report_config=CrashReportConfig(enabled=False, directory=root / 'reports'))
                get = start(production_handler(base, compression=(index,)), GameServer)
                for name, raw in (('manifest.json', manifest), (row['file'], data)):
                    route = BUNDLE + name
                    status, headers, body = get(route, Accept_Encoding='gzip')
                    if not enabled:
                        self.assertEqual(status, 404)
                        continue
                    self.assertEqual((status, headers['Content-Encoding'], gzip.decompress(body)), (200, 'gzip', raw))
                    for encoding in (('gzip', 'br') if brotli else ('gzip',)):
                        verify_transfer(lambda path, limit, headers: get(path, **headers), route, len(raw), encoding)
                    self.assertLess(len(body), len(raw))
                    self.assertEqual(headers['Vary'], 'Accept-Encoding')
                    self.assertEqual(get(route, Accept_Encoding='gzip', If_None_Match=headers['ETag'])[::2], (304, b''))
                    self.assertEqual(get(route, Accept_Encoding='identity', If_None_Match=headers['ETag'])[::2], (200, raw))
            (bundle / 'manifest.json').write_bytes(manifest + b' ')
            with self.assertRaisesRegex(ValueError, 'different.*manifest'):
                CompressionIndex(bundle, out, 'oddballz')

    def test_a_server_without_the_bundle_answers_its_addresses_as_files_that_are_not_there(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            with patch('server.shared.server.report_build_id', return_value='test-build'):
                base = handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=root), root / 'audio', root / 'textures',
                                   font_packet_path=root / 'fonts.json', application_bundle_root=root / 'bundle', voice_root=root / 'voice',
                                   runtime_config={}, crash_report_config=CrashReportConfig(enabled=False, directory=root / 'reports'),
                                   game_chooser=True, oddballz_bundle_root=root / 'nowhere')
            for get in (start(base), start(production_handler(base), GameServer)):
                for route in BUNDLE_ROUTES:
                    self.assertEqual((get(route)[0], get(route)[2]), (404, b'{"error": "Not found"}'), route)
                self.assertEqual(get(ODDBALLZ_PAGE)[0], 200)

    def assert_isolated(self, headers):
        self.assertEqual(headers['Cross-Origin-Opener-Policy'], 'same-origin')
        self.assertEqual(headers['Cross-Origin-Embedder-Policy'], 'require-corp')
        self.assertEqual(headers['X-Content-Type-Options'], 'nosniff')
        self.assertEqual(headers['Content-Security-Policy'], "default-src 'self'; img-src 'self' blob:; script-src 'self' 'wasm-unsafe-eval'; "
                                                             "style-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
        self.assertEqual(headers['Permissions-Policy'], 'microphone=(self)')


if __name__ == '__main__':
    unittest.main()
