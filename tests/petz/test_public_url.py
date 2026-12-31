"""PETZ_PUBLIC_URL: validation, the entry page of both servers with it unset and set, escaping, and the
production release with its offline compression sidecars. Synthetic files only; no original assets or Docker."""
import contextlib
import gzip
import hashlib
from html.parser import HTMLParser
from http.client import HTTPConnection
import io
import json
import os
from pathlib import Path
import tempfile
import threading
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from deploy import server as production
from deploy.compression import CompressionIndex
from deploy.test_web_releases import make_image
from deploy.web_releases import WebReleases
from server.shared import server as development
from server.shared.crash_reports import CrashReportConfig
from server.shared.public_url import load_public_url, load_update_feed_url, with_public_url
from tools.shared.prepare_http_compression import gzip_bytes, prepare

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = 'https://reframed.example'
# What validation refuses; with_public_url must still keep it inside the attribute.
HOSTILE = 'https://x.example/"><script src=//evil.example/x.js></script><meta content=\'&'


def index_html():
    return (ROOT / 'web' / 'petz' / 'index.html').read_bytes()


def tags(page):
    rows = []
    parser = HTMLParser()
    parser.handle_starttag = lambda tag, attributes: rows.append((tag, dict(attributes)))
    parser.feed(page.decode('utf-8'))
    parser.close()
    return rows


def preview(page):
    return {row.get('property') or row.get('name'): row.get('content') for tag, row in tags(page)
            if tag == 'meta' and ('property' in row or 'name' in row)}


def tree(root):
    return {path.relative_to(root).as_posix(): hashlib.sha256(path.read_bytes()).hexdigest()
            for path in sorted(Path(root).rglob('*')) if path.is_file()}


class ValidationTests(unittest.TestCase):
    def load(self, text='', env=None):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / '.env'
            path.write_text(text, encoding='utf-8')
            return load_public_url(path, {} if env is None else env)

    def test_unset_or_empty_is_off(self):
        with tempfile.TemporaryDirectory() as directory:
            self.assertEqual(load_public_url(Path(directory) / 'missing', {}), '')
        for text in ('', 'PETZ_PUBLIC_URL=', 'PETZ_PUBLIC_URL=   ', 'PETZ_PUBLIC_URL=""', 'OTHER=https://other.example'):
            with self.subTest(text=text):
                self.assertEqual(self.load(text), '')
        example = (ROOT / '.env.example').read_text(encoding='utf-8')
        lines = [line for line in example.splitlines() if line.startswith('PETZ_PUBLIC_URL=')]
        self.assertEqual(lines, ['PETZ_PUBLIC_URL='])
        self.assertEqual(self.load(lines[0]), '')

    def test_feed_source_is_optional_and_cannot_add_policy_directives(self):
        key = 'PETZ_UPDATE_FEED_URL'
        example = ROOT / '.env.example'
        self.assertEqual(load_update_feed_url(example, {}), '')
        endpoint = 'https://directory.example:8443/puf/frame.php'
        switch = 'PETZ_UPDATE_FEED_ENABLED'
        self.assertEqual(load_update_feed_url(example, {switch: 'true'}), '')
        self.assertEqual(load_update_feed_url(example, {key: endpoint}), '')
        self.assertEqual(load_update_feed_url(Path('missing-environment-file'), {key: endpoint}), '')
        self.assertEqual(load_update_feed_url(example, {switch: 'true', key: endpoint}), endpoint)
        with self.assertRaisesRegex(ValueError, switch):
            load_update_feed_url(example, {switch: 'yes', key: endpoint})
        with tempfile.TemporaryDirectory() as directory:
            settings = Path(directory) / '.env'
            settings.write_text(f'{switch}=true\n{key}={endpoint}\n', encoding='utf-8')
            self.assertEqual(load_update_feed_url(settings, {}), endpoint)
            self.assertEqual(load_update_feed_url(settings, {switch: 'false'}), '')
        for url in ('http://directory.example/frame', 'https://user@site.example/frame',
                    'https://site.example:70000/frame', 'https://site.example/', endpoint + '?secret=1',
                    endpoint + '#fragment', endpoint + "; script-src *", endpoint + ' https://other.example',
                    endpoint + '/..'):
            with self.subTest(url=url), self.assertRaisesRegex(ValueError, key):
                load_update_feed_url(example, {switch: 'true', key: url})

    def test_an_address_is_normalised(self):
        for text, expected in (('https://reframed.example', PUBLIC), ('https://reframed.example/', PUBLIC),
                               ('  HTTPS://Reframed.Example/  ', PUBLIC), ('"https://reframed.example/" # the live site', PUBLIC),
                               ('http://petz.example', 'http://petz.example'), ('https://petz.example:8443/', 'https://petz.example:8443'),
                               ('http://127.0.0.1:8000', 'http://127.0.0.1:8000'), ('http://localhost:65535', 'http://localhost:65535'),
                               ('https://xn--ptz-qla.example', 'https://xn--ptz-qla.example'), ('https://a-b.c1.example', 'https://a-b.c1.example')):
            with self.subTest(text=text):
                self.assertEqual(self.load('PETZ_PUBLIC_URL=' + text), expected)
        self.assertEqual(self.load('PETZ_PUBLIC_URL=https://file.example', {'PETZ_PUBLIC_URL': 'https://process.example/'}), 'https://process.example')
        self.assertEqual(self.load('PETZ_PUBLIC_URL=https://file.example', {'PETZ_PUBLIC_URL': ''}), '')

    def test_any_other_value_stops_the_start(self):
        for value in ('reframed.example', '//reframed.example', '/', 'true', 'ftp://reframed.example', 'javascript:alert(1)',
                      'https://', 'https:///', 'https:reframed.example', 'https://reframed.example//',
                      # A path prefix is refused: the game is served from the root of its host.
                      'https://reframed.example/game', 'https://reframed.example/game/', 'https://reframed.example/index.html',
                      'https://reframed.example/petz/',
                      'https://user@reframed.example', 'https://user:secret@reframed.example', 'https://reframed.example?x=1',
                      'https://reframed.example/?x=1', 'https://reframed.example#top', 'https://reframed.example/#top',
                      'https://reframed.example:0', 'https://reframed.example:65536', 'https://reframed.example:', 'https://reframed.example:port',
                      'https://refr amed.example', 'https://reframed.example\\', 'https://reframed.example.', 'https://-reframed.example',
                      'https://reframed-.example', 'https://reframed..example', 'https://[::1]', 'https://petz_5.example', 'https://pétz.example',
                      'https://reframed.example"', "https://reframed.example'", 'https://reframed.example<', 'https://reframed.example&amp;',
                      'https://' + '.'.join(['a' * 60] * 5), 'https://' + 'a' * 64 + '.example', HOSTILE):
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, 'PETZ_PUBLIC_URL must be') as raised:
                load_public_url(Path('missing-environment-file'), {'PETZ_PUBLIC_URL': value})
            # The message never repeats the value: it may hold a password.
            self.assertNotIn('secret', str(raised.exception))
        with self.assertRaises(ValueError):
            self.load('PETZ_PUBLIC_URL=https://reframed.example/game')


class EntryPageTests(unittest.TestCase):
    def test_without_an_address_the_page_is_the_same_bytes(self):
        html = index_html()
        self.assertIs(with_public_url(html, ''), html)
        self.assertEqual(preview(html)['og:image'], '/icons/icon-512.png')
        self.assertNotIn('og:url', preview(html))

    def test_the_shipped_page_gets_full_addresses_and_nothing_else_changes(self):
        html = index_html()
        newline = b'\r\n' if b'\r\n' in html else b'\n'
        relative = b'<meta property="og:image" content="/icons/icon-512.png">'
        self.assertEqual(html.count(relative), 1)
        expected = html.replace(relative, b'<meta property="og:url" content="https://reframed.example/petz/">' + newline
                                + b'  <meta property="og:image" content="https://reframed.example/icons/icon-512.png">')
        page = with_public_url(html, PUBLIC, '/petz/')
        self.assertEqual(page, expected)
        self.assertEqual(preview(page), {**preview(html), 'og:url': 'https://reframed.example/petz/',
                                         'og:image': 'https://reframed.example/icons/icon-512.png'})
        # The same on a checkout with the other line ending (the image has LF, a Windows working copy CRLF).
        other = html.replace(b'\r\n', b'\n') if newline == b'\r\n' else html.replace(b'\n', b'\r\n')
        self.assertEqual(with_public_url(other, PUBLIC, '/petz/'), expected.replace(b'\r\n', b'\n') if newline == b'\r\n' else expected.replace(b'\n', b'\r\n'))

    def test_only_site_relative_pictures_change_and_og_url_is_added_once(self):
        html = (b'<head>\n <meta property="og:image" content="/a.png">\n <meta property="og:image:width" content="512">\n'
                b' <meta property="og:image" content="https://cdn.example/b.png">\n <meta property="og:image" content="//cdn.example/c.png">\n'
                b' <meta name="twitter:image" content="/icons/d.png">\n <link rel="icon" href="/favicon.ico">\n</head>')
        page = with_public_url(html, 'http://petz.example:8443')
        self.assertEqual(page, b'<head>\n <meta property="og:url" content="http://petz.example:8443/">\n'
                         b' <meta property="og:image" content="http://petz.example:8443/a.png">\n <meta property="og:image:width" content="512">\n'
                         b' <meta property="og:image" content="https://cdn.example/b.png">\n <meta property="og:image" content="//cdn.example/c.png">\n'
                         b' <meta name="twitter:image" content="http://petz.example:8443/icons/d.png">\n <link rel="icon" href="/favicon.ico">\n</head>')
        bare = b'<link href="/releases/x/style.css"><script type="module" src="/releases/x/app.js"></script>'
        self.assertEqual(with_public_url(bare, PUBLIC), bare)

    def test_a_hostile_address_cannot_leave_the_attribute(self):
        html = index_html()
        page = with_public_url(html, HOSTILE)
        before, after = tags(html), tags(page)
        self.assertEqual([tag for tag, _ in after].count('script'), [tag for tag, _ in before].count('script'))
        self.assertEqual(len(after), len(before) + 1)
        self.assertEqual(preview(page), {**preview(html), 'og:url': HOSTILE + '/', 'og:image': HOSTILE + '/icons/icon-512.png'})
        self.assertNotIn(b'"><script', page)
        self.assertNotIn(b'evil.example/x.js></script>', page)
        self.assertIn(b'content="https://x.example/&quot;&gt;&lt;script src=//evil.example/x.js&gt;&lt;/script&gt;&lt;meta content=&#x27;&amp;/">', page)


class Served(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)

    def base(self, web_root, public_url):
        return development.handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=self.root),
                                       audio_root=self.root / 'audio', texture_root=self.root / 'textures',
                                       font_packet_path=self.root / 'fonts.json', web_root=web_root, runtime_config={},
                                       crash_report_config=CrashReportConfig(enabled=False, directory=self.root / 'reports'),
                                       public_url=public_url)

    def serve(self, handler, server=development.PetzHTTPServer):
        server = server(('127.0.0.1', 0), handler)
        thread = threading.Thread(target=server.serve_forever, kwargs={'poll_interval': .01}, daemon=True)
        thread.start()
        def close():
            server.shutdown()
            server.server_close()
            thread.join(3)
        self.addCleanup(close)
        def get(path='/petz/', **headers):
            connection = HTTPConnection('127.0.0.1', server.server_port, timeout=5)
            try:
                connection.request('GET', path, headers=headers)
                response = connection.getresponse()
                return response.status, dict(response.getheaders()), response.read()
            finally:
                connection.close()
        return get


class DevelopmentServerTests(Served):
    def setUp(self):
        super().setUp()
        self.web = self.root / 'web'
        (self.web / 'petz').mkdir(parents=True)
        self.html = index_html()
        (self.web / 'petz' / 'index.html').write_bytes(self.html)
        # Only the entry page is changed, whatever another file contains.
        self.script = b'export const tag=\'<meta property="og:image" content="/icons/icon-512.png">\';'
        (self.web / 'petz' / 'app.js').write_bytes(self.script)

    def test_unset_serves_the_file_and_set_serves_full_addresses(self):
        get = self.serve(self.base(self.web, ''))
        for path in ('/petz/', '/petz/?runtime=main'):
            status, headers, body = get(path, **{'Host': 'internal-name:8081'})
            self.assertEqual((status, body, headers['Cache-Control']), (200, self.html, 'no-store'))
        get = self.serve(self.base(self.web, PUBLIC))
        for path in ('/petz/', '/petz/?runtime=main'):
            # The address never comes from the request.
            status, headers, body = get(path, **{'Host': 'internal-name:8081', 'X-Forwarded-Host': 'attacker.example'})
            self.assertEqual((status, body, headers['Cache-Control']), (200, with_public_url(self.html, PUBLIC, '/petz/'), 'no-store'))
            self.assertEqual(headers['Content-Type'], 'text/html; charset=utf-8')
            self.assertEqual(int(headers['Content-Length']), len(body))
        self.assertEqual((preview(body)['og:url'], preview(body)['og:image']),
                         ('https://reframed.example/petz/', 'https://reframed.example/icons/icon-512.png'))
        self.assertNotIn(b'internal-name', body)
        self.assertNotIn(b'attacker.example', body)
        self.assertEqual(get('/petz/app.js')[2], self.script)

    def test_the_setting_is_read_and_checked_when_the_handler_is_made(self):
        with patch.dict(os.environ, {'PETZ_PUBLIC_URL': 'HTTPS://Process.Example/'}):
            get = self.serve(self.base(self.web, None))
        self.assertEqual(preview(get()[2])['og:url'], 'https://process.example/petz/')
        with patch.dict(os.environ, {'PETZ_PUBLIC_URL': ''}):
            get = self.serve(self.base(self.web, None))
        self.assertEqual(get()[2], self.html)
        with patch.dict(os.environ, {'PETZ_PUBLIC_URL': 'https://reframed.example/game'}), self.assertRaisesRegex(ValueError, 'PETZ_PUBLIC_URL must be'):
            self.base(self.web, None)

    def test_a_hostile_address_is_escaped_in_the_served_page(self):
        body = self.serve(self.base(self.web, HOSTILE))()[2]
        self.assertEqual(len(tags(body)), len(tags(self.html)) + 1)
        self.assertEqual(preview(body)['og:url'], HOSTILE + '/petz/')
        self.assertNotIn(b'"><script', body)

    def test_an_invalid_address_stops_the_development_server_with_a_message(self):
        import tools.petz.assets.build
        errors = io.StringIO()
        with patch.dict(os.environ, {'PETZ_PUBLIC_URL': 'https://reframed.example/game'}), \
                patch.object(tools.petz.assets.build, 'ensure_built'), patch.object(development.logging, 'basicConfig'), \
                patch.object(development, 'load_project_assets', return_value=SimpleNamespace(breeds={}, scenes={}, resource_root=self.root)), \
                patch('sys.argv', ['server.shared.server', '--assets-dir', str(self.root), '--port', '0']), \
                contextlib.redirect_stderr(errors), self.assertRaises(SystemExit) as stopped:
            development.main()
        self.assertEqual(stopped.exception.code, 1)
        self.assertRegex(errors.getvalue(), r'^Cannot start Petz server: PETZ_PUBLIC_URL must be the site\'s public address, http://host\[:port\] or https://host\[:port\]')


class ProductionServerTests(Served):
    """deploy/server.py: the versioned release with its prepared gzip (as in the image) and the plain web folder."""
    def release(self):
        image = self.root / 'image'
        identifier, _, _ = make_image(image, 'compressible' * 1000)
        # The entry page as tools/shared/build_web_release.mjs writes it: the shipped page selecting the release.
        html = index_html().replace(b'href="/petz/style.css"', f'href="/releases/{identifier}/style.css"'.encode())
        html = html.replace(b'src="/petz/app.js"', f'src="/releases/{identifier}/app.js"'.encode())
        (image / 'index.html').write_bytes(html)
        prepare(image, self.root / 'gzip', 'engine')
        return image, identifier, html

    def handler(self, image, public_url, releases=True):
        return production.production_handler(self.base(image, public_url), releases=WebReleases(image) if releases else None,
                                             compression=(CompressionIndex(image, self.root / 'gzip', 'engine'),))

    def prepared_gzip(self, html):
        body = gzip_bytes(html)
        self.assertEqual((self.root / 'gzip' / (hashlib.sha256(body).hexdigest() + '.gz')).read_bytes(), body)
        return body

    def check_unset(self, get, html):
        status, headers, body = get(**{'Accept-Encoding': 'gzip'})
        # Exactly the prepared representation of the unchanged file.
        self.assertEqual((status, body), (200, self.prepared_gzip(html)))
        self.assertEqual((headers['Content-Encoding'], headers['Vary'], headers['Cache-Control']), ('gzip', 'Accept-Encoding', 'no-cache'))
        self.assertEqual(headers['ETag'], '"' + hashlib.sha256(body).hexdigest() + '"')
        status, headers, body = get()
        self.assertEqual((status, body), (200, html))
        self.assertNotIn('Content-Encoding', headers)

    def check_set(self, get, html):
        page = with_public_url(html, PUBLIC, '/petz/')
        self.assertNotEqual(page, html)
        status, plain, body = get(**{'Host': 'reframed:8081'})
        self.assertEqual((status, body), (200, page))
        self.assertNotIn('Content-Encoding', plain)
        self.assertEqual((plain['Vary'], plain['Cache-Control'], plain['Content-Type']), ('Accept-Encoding', 'no-cache', 'text/html; charset=utf-8'))
        self.assertEqual(plain['ETag'], '"' + hashlib.sha256(page).hexdigest() + '"')
        self.assertEqual((preview(body)['og:url'], preview(body)['og:image']),
                         ('https://reframed.example/petz/', 'https://reframed.example/icons/icon-512.png'))
        # Not the prepared representation of the file: gzip of the page that is sent, with its own validator.
        status, packed, body = get(**{'Accept-Encoding': 'gzip, deflate, br'})
        self.assertEqual((status, gzip.decompress(body)), (200, page))
        self.assertNotEqual(body, self.prepared_gzip(html))
        self.assertEqual((packed['Content-Encoding'], packed['Vary'], packed['Cache-Control']), ('gzip', 'Accept-Encoding', 'no-cache'))
        self.assertEqual(packed['ETag'], '"' + hashlib.sha256(body).hexdigest() + '"')
        self.assertNotEqual(packed['ETag'], plain['ETag'])
        self.assertEqual(int(packed['Content-Length']), len(body))
        status, cached, body = get(**{'Accept-Encoding': 'gzip', 'If-None-Match': packed['ETag']})
        self.assertEqual((status, body, cached['ETag'], cached['Vary']), (304, b'', packed['ETag'], 'Accept-Encoding'))
        # A validator of the page without the address no longer matches.
        self.assertEqual(get(**{'Accept-Encoding': 'gzip', 'If-None-Match': '"' + hashlib.sha256(self.prepared_gzip(html)).hexdigest() + '"'})[0], 200)
        status, headers, body = get(**{'Accept-Encoding': 'br'})
        self.assertEqual((status, body), (200, page))
        self.assertNotIn('Content-Encoding', headers)
        self.assertEqual(get(**{'Accept-Encoding': 'gzip;q=0, identity;q=0'})[0], 406)
        for key in ('Cross-Origin-Opener-Policy', 'Cross-Origin-Embedder-Policy', 'Content-Security-Policy', 'X-Content-Type-Options'):
            self.assertIn(key, plain)

    def test_only_the_configured_petz_page_permits_the_feed_frame(self):
        image, identifier, _ = self.release()
        endpoint = 'https://updates.example/news/frame.php'
        with patch.dict(os.environ, {'PETZ_UPDATE_FEED_ENABLED': 'true', 'PETZ_UPDATE_FEED_URL': endpoint}):
            get = self.serve(self.handler(image, PUBLIC), production.GameServer)
        config = json.loads(get('/api/runtime-config')[2])
        self.assertEqual(config['updateFeedUrl'], endpoint)
        status, headers, _ = get('/petz/?play=1')
        policy = 'Content-Security-Policy'
        self.assertEqual(status, 200)
        self.assertIn(f"frame-src 'self' {endpoint};", headers[policy])
        self.assertEqual(headers['Cross-Origin-Embedder-Policy'], 'require-corp')
        status, cached, _ = get(**{'If-None-Match': headers['ETag']})
        self.assertEqual(status, 304)
        self.assertEqual(cached[policy], headers[policy])
        self.assertNotIn(endpoint, get(f'/releases/{identifier}/app.js')[1][policy])
        for enabled, site, feed in (('false', PUBLIC, endpoint), ('true', PUBLIC, ''), ('true', '', endpoint)):
            with patch.dict(os.environ, {'PETZ_UPDATE_FEED_ENABLED': enabled, 'PETZ_UPDATE_FEED_URL': feed}):
                other = self.serve(self.handler(image, site), production.GameServer)
            self.assertNotIn(endpoint, other(Host='reframed.example')[1][policy])
            self.assertNotIn('updateFeedUrl', json.loads(other('/api/runtime-config')[2]))

    def test_release_entry_page_unset_is_the_prepared_file(self):
        image, _, html = self.release()
        self.check_unset(self.serve(self.handler(image, ''), production.GameServer), html)

    def test_release_entry_page_set_leaves_the_release_and_its_sidecars_untouched(self):
        image, identifier, html = self.release()
        before = tree(self.root)
        releases = WebReleases(image)
        get = self.serve(self.handler(image, PUBLIC), production.GameServer)
        self.check_set(get, html)
        self.assertIn(f'/releases/{identifier}/app.js'.encode(), get()[2])
        # The release's own files are still the verified, prepared, immutable ones.
        status, headers, body = get(f'/releases/{identifier}/app.js', **{'Accept-Encoding': 'gzip'})
        self.assertEqual((status, gzip.decompress(body)), (200, releases.current.read('app.js')[0]))
        self.assertEqual((headers['Content-Encoding'], headers['Cache-Control']), ('gzip', 'public, max-age=31536000, immutable'))
        # Nothing was written: the release and compression checks of a start still pass on the same bytes.
        self.assertEqual(tree(self.root), before)
        self.assertEqual(WebReleases(image).index, html)
        index = CompressionIndex(image, self.root / 'gzip', 'engine')
        self.assertEqual(index.encoded_body(image / 'index.html', html), self.prepared_gzip(html))
        self.assertIsNone(index.encoded_body(image / 'index.html', with_public_url(html, PUBLIC, '/petz/')))

    def test_plain_web_folder_entry_page_unset_and_set(self):
        web = self.root / 'web'
        (web / 'petz').mkdir(parents=True)
        html = index_html()
        (web / 'petz' / 'index.html').write_bytes(html)
        prepare(web, self.root / 'gzip', 'engine')
        before = tree(self.root)
        self.check_unset(self.serve(self.handler(web, '', releases=False), production.GameServer), html)
        self.check_set(self.serve(self.handler(web, PUBLIC, releases=False), production.GameServer), html)
        self.assertEqual(tree(self.root), before)

    def test_babyz_stock_house_unset_uses_prepared_sidecars_and_set_serves_full_addresses(self):
        from server.shared.babyz_house import HOUSE_MARKER
        from tools.babyz.house_browser import house_head
        house = self.root / 'babyz'
        (house / 'assets').mkdir(parents=True)
        html = (
            '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Babyz Reframed</title>'
            + house_head(stock_house=True)
            + '</head><body><div id="babyz-start" data-babyz-stock-house="true"></div>'
            + '<p>babyz</p>' * 250 + '</body></html>'
        ).encode('utf-8')
        (house / 'index.html').write_bytes(html)
        (house / HOUSE_MARKER).write_text(hashlib.sha256(html).hexdigest(), encoding='ascii')
        sidecars = self.root / 'babyz-sidecars'
        prepare(house, sidecars, 'babyz', brotli=None)
        sidecars.rename(house / 'http-compression')
        before = tree(house)
        web = self.root / 'web'
        web.mkdir()

        def base_for(url):
            return development.handler_for(
                SimpleNamespace(breeds={}, scenes={}, resource_root=self.root),
                audio_root=self.root / 'audio', texture_root=self.root / 'textures',
                font_packet_path=self.root / 'fonts.json', web_root=web, runtime_config={},
                crash_report_config=CrashReportConfig(enabled=False, directory=self.root / 'reports'),
                public_url=url, game_chooser=True, babyz_house_root=house, babyz_enabled=True,
            )

        # Development server: raw when unset, rewritten with og:url and full og:image when set.
        dev_unset = self.serve(base_for(''))
        self.assertEqual(dev_unset('/babyz/')[2], html)
        dev_set = self.serve(base_for(PUBLIC))
        expected = with_public_url(html, PUBLIC, '/babyz/')
        self.assertNotEqual(expected, html)
        self.assertEqual(dev_set('/babyz/')[2], expected)
        self.assertEqual((preview(expected)['og:url'], preview(expected)['og:image'], preview(expected)['theme-color']),
                         ('https://reframed.example/babyz/', 'https://reframed.example/babyz/icons/icon-512.png', '#ffd5ba'))

        # Production server: prepared sidecar when unset, dynamic gzip and distinct validators when set.
        prod_unset = self.serve(production.production_handler(base_for(''), babyz_house_dir=house), production.GameServer)
        prepared_gz = gzip_bytes(html)
        status, headers, body = prod_unset('/babyz/', **{'Accept-Encoding': 'gzip'})
        self.assertEqual((status, body, headers['Content-Encoding'], headers['Cache-Control']),
                         (200, prepared_gz, 'gzip', 'no-cache'))
        self.assertEqual(headers['ETag'], '"' + hashlib.sha256(prepared_gz).hexdigest() + '"')

        prod_set = self.serve(production.production_handler(base_for(PUBLIC), babyz_house_dir=house), production.GameServer)
        status, plain_headers, plain_body = prod_set('/babyz/')
        self.assertEqual((status, plain_body), (200, expected))
        self.assertNotIn('Content-Encoding', plain_headers)
        self.assertEqual(plain_headers['ETag'], '"' + hashlib.sha256(expected).hexdigest() + '"')
        status, gz_headers, gz_body = prod_set('/babyz/', **{'Accept-Encoding': 'gzip, br'})
        self.assertEqual((status, gzip.decompress(gz_body), gz_headers['Content-Encoding']), (200, expected, 'gzip'))
        self.assertEqual(gz_headers['ETag'], '"' + hashlib.sha256(gz_body).hexdigest() + '"')
        self.assertNotEqual(gz_headers['ETag'], plain_headers['ETag'])
        self.assertEqual(prod_set('/babyz/', **{'Accept-Encoding': 'gzip, br', 'If-None-Match': gz_headers['ETag']})[0], 304)
        self.assertEqual(prod_set('/babyz/', **{'Accept-Encoding': 'gzip;q=0, identity;q=0'})[0], 406)
        self.assertEqual(tree(house), before)

    def test_an_invalid_address_stops_the_production_server_with_a_message(self):
        errors = io.StringIO()
        with patch.dict(os.environ, {'PETZ_PUBLIC_URL': 'https://user:secret@reframed.example', 'PETZ_LOG_DIR': ''}), \
                patch.object(production, 'load_project_assets', return_value=SimpleNamespace(breeds={}, scenes={}, resource_root=self.root)), \
                patch.object(production, 'verify_bundle'), \
                patch('sys.argv', ['deploy.server', '--assets-dir', str(self.root), '--port', '0']), \
                contextlib.redirect_stderr(errors), contextlib.redirect_stdout(io.StringIO()), self.assertRaises(SystemExit) as stopped:
            production.main()
        self.assertEqual(stopped.exception.code, 1)
        self.assertRegex(errors.getvalue(), r'^Cannot start game backend: PETZ_PUBLIC_URL must be the site\'s public address')
        self.assertNotIn('secret', errors.getvalue())


if __name__ == '__main__':
    unittest.main()
