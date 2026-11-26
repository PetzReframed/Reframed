"""Production HTTP caching contracts with synthetic, asset-free resources."""
from contextlib import contextmanager
from hashlib import sha256
import os
from pathlib import Path
import tempfile
import threading
from types import SimpleNamespace
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen

os.environ.setdefault('PETZ_ENV_FILE', '')  # a developer's private .env never reaches the tests (server/shared/runtime_config.py)
from deploy.server import GameServer, production_handler
from server.shared.browser_i18n import IMPORT
from server.shared.crash_reports import CrashReportConfig
from server.shared.server import STATIC, handler_for


FAVICON = b'\x00\x00\x01\x00synthetic icon'

@contextmanager
def fixture(production=True):
    with tempfile.TemporaryDirectory() as directory:
        root = Path(directory)
        web = root / 'web'
        web.mkdir()
        for route, body in {
            '/petz/': b'<!doctype html><title>Cache fixture</title>',
            '/petz/app.js': b'export const revision=1;',
            '/petz/browser-native-application-worker.js': b'export const worker=true;',
            '/petz/native-wasm-kernels.wasm': b'\x00asm\x01\x00\x00\x00',
        }.items():
            (web / STATIC[route][0]).parent.mkdir(parents=True, exist_ok=True)
            (web / STATIC[route][0]).write_bytes(body)
        (web / 'icons').mkdir()
        (web / STATIC['/favicon.ico'][0]).write_bytes(FAVICON)
        (web / 'content').mkdir()
        (web / 'shared').mkdir(exist_ok=True)
        (web / 'content/ui-en.json').write_text('{"hello":"First"}', encoding='utf-8')
        (web / 'shared' / 'browser-i18n.js').write_text(IMPORT + '\nexport default english;\n', encoding='utf-8')
        bundle = root / 'native-application'
        bundle.mkdir()
        (bundle / 'manifest.json').write_bytes(b'{"revision":1}')
        packets = {}
        for extension, body in (('json', b'{"synthetic":true}'), ('bin', b'synthetic\x00bytes')):
            name = sha256(body).hexdigest() + '.' + extension
            (bundle / name).write_bytes(body)
            packets['/api/native-application/' + name] = body
        base = handler_for(
            SimpleNamespace(breeds={}, scenes={}, resource_root=root),
            audio_root=root / 'audio', texture_root=root / 'textures',
            font_packet_path=root / 'fonts.json', application_bundle_root=bundle,
            runtime_config={'hidden': [], 'disabled': []}, voice_root=root / 'voice',
            web_root=web, content_images=web / 'content/images',
            crash_report_config=CrashReportConfig(enabled=False, directory=root / 'reports'))
        server = GameServer(('127.0.0.1', 0), production_handler(base) if production else base)
        thread = threading.Thread(target=server.serve_forever, kwargs={'poll_interval': .02}, daemon=True)
        thread.start()
        origin = f'http://127.0.0.1:{server.server_port}'

        def request(path, headers=None, data=None):
            try:
                response = urlopen(Request(origin + path, headers=headers or {}, data=data), timeout=5)
            except HTTPError as error:
                response = error
            with response:
                return response.status, response.headers, response.read()

        try:
            yield web, packets, request
        finally:
            server.shutdown()
            server.server_close()
            thread.join(5)
            if thread.is_alive():
                raise AssertionError('Owned cache test server did not stop')


class CacheTests(unittest.TestCase):
    def test_site_icon_is_served_and_revalidated_and_unknown_routes_still_fail(self):
        with fixture() as (_, _, request):
            status, headers, body = request('/favicon.ico')
            self.assertEqual((status, body), (200, FAVICON))
            self.assertEqual(headers['Content-Type'], 'image/x-icon')
            self.assertEqual(headers['Cache-Control'], 'no-cache')
            self.assertEqual(headers['ETag'], '"' + sha256(FAVICON).hexdigest() + '"')
            self.assert_security(headers)
            for path in ('/unknown.ico', '/favicon.ico/unknown', '/missing.js'):
                with self.subTest(path=path):
                    status, headers, body = request(path)
                    self.assertEqual(status, 404)
                    self.assertTrue(body)
                    self.assertEqual(headers['Cache-Control'], 'no-store')

    def assert_security(self, headers):
        self.assertEqual(headers['Cross-Origin-Opener-Policy'], 'same-origin')
        self.assertEqual(headers['Cross-Origin-Embedder-Policy'], 'require-corp')
        self.assertEqual(headers['X-Content-Type-Options'], 'nosniff')
        self.assertIn("'wasm-unsafe-eval'", headers['Content-Security-Policy'])
        self.assertNotIn("'unsafe-eval'", headers['Content-Security-Policy'])
        self.assertEqual(headers['Permissions-Policy'], 'microphone=(self)')

    def test_content_addressed_packets_are_immutable(self):
        with fixture() as (_, packets, request):
            for path, expected in packets.items():
                with self.subTest(path=path):
                    status, headers, body = request(path)
                    self.assertEqual(status, 200)
                    self.assertEqual(body, expected)
                    self.assertEqual(headers['Cache-Control'], 'public, max-age=31536000, immutable')
                    self.assert_security(headers)
                    self.assertIsNotNone(headers['ETag'])
                    status, cached, body = request(path, {'If-None-Match': headers['ETag']})
                    self.assertEqual((status, body), (304, b''))
                    self.assertEqual(cached['Cache-Control'], headers['Cache-Control'])
                    self.assertEqual(cached['ETag'], headers['ETag'])
                    self.assert_security(cached)

    def test_bundle_manifest_is_kept_and_revalidated(self):
        with fixture() as (_, packets, request):
            route = '/api/native-application/manifest.json'
            status, headers, body = request(route)
            self.assertEqual((status, headers['Cache-Control']), (200, 'no-cache'))
            self.assertEqual(headers['ETag'], '"' + sha256(body).hexdigest() + '"')
            status, cached, body = request(route, {'If-None-Match': headers['ETag']})
            self.assertEqual((status, body, cached['ETag']), (304, b'', headers['ETag']))
            self.assertEqual(request(route, {'If-None-Match': '"' + '0' * 64 + '"'})[0], 200)

    def test_mutable_apis_errors_and_reports_are_not_cached(self):
        with fixture() as (_, packets, request):
            cases = [('/api/runtime-config', None), ('/api/health', None),
                     ('/.env', None), ('/api/native-application/' + '0' * 64 + '.bin', None),
                     (next(iter(packets)) + '?unexpected=1', None),
                     ('/api/crash-reports', b'{}')]
            with self.assertLogs('petz', 'WARNING') as logged:  # the two refused packet requests each leave a warning
                for path, data in cases:
                    with self.subTest(path=path):
                        status, headers, body = request(path, {'If-None-Match': '*'}, data)
                        self.assertNotEqual(status, 304)
                        self.assertTrue(body)
                        self.assertEqual(headers['Cache-Control'], 'no-store')
                        self.assertIsNone(headers['ETag'])
            self.assertEqual(logged.output, ['WARNING:petz:Asset request failed: Native application resources are missing; run python -m server.petz.native_application_bundle',
                                             'WARNING:petz:Invalid request: Invalid native application resource name'])

    def test_static_responses_revalidate_with_security_headers(self):
        with fixture() as (_, _, request):
            for path in ('/petz/', '/petz/app.js', '/petz/browser-native-application-worker.js', '/petz/native-wasm-kernels.wasm'):
                with self.subTest(path=path):
                    status, headers, body = request(path)
                    self.assertEqual(status, 200)
                    self.assertTrue(body)
                    self.assertEqual(headers['Cache-Control'], 'no-cache')
                    self.assertRegex(headers['ETag'], r'^"[^"\r\n]+"$')
                    self.assert_security(headers)
                    status, cached, body = request(path, {'If-None-Match': headers['ETag']})
                    self.assertEqual(status, 304)
                    self.assertEqual(body, b'')
                    self.assertIsNone(cached['Content-Length'])
                    self.assertEqual(cached['ETag'], headers['ETag'])
                    self.assertEqual(cached['Cache-Control'], 'no-cache')
                    self.assert_security(cached)

    def test_if_none_match_weak_list_wildcard_and_nonmatch(self):
        with fixture() as (_, _, request):
            _, original, expected = request('/petz/app.js')
            tag = original['ETag']
            self.assertIsNotNone(tag)
            for value in (tag, 'W/' + tag, '"other", W/' + tag + ', "last"', '*'):
                with self.subTest(value=value):
                    status, _, body = request('/petz/app.js', {'If-None-Match': value})
                    self.assertEqual(status, 304)
                    self.assertEqual(body, b'')
            self.assertNotEqual(tag.upper(), tag)
            for value in ('"other", W/"last"', tag.upper(), 'prefix' + tag,
                          tag + ', invalid', 'w/' + tag, '*, ' + tag):
                with self.subTest(nonmatching=value):
                    status, headers, body = request('/petz/app.js', {'If-None-Match': value})
                    self.assertEqual(status, 200)
                    self.assertEqual(body, expected)
                    self.assertEqual(headers['ETag'], tag)

    def test_same_size_and_mtime_source_change_invalidates_validator(self):
        with fixture() as (web, _, request):
            _, first, before = request('/petz/app.js')
            source = web / 'petz' / 'app.js'
            stat = source.stat()
            replacement = before.replace(b'=1', b'=2')
            self.assertNotEqual(replacement, before)
            self.assertEqual(len(replacement), len(before))
            source.write_bytes(replacement)
            os.utime(source, ns=(stat.st_atime_ns, stat.st_mtime_ns))
            self.assertEqual(source.stat().st_mtime_ns, stat.st_mtime_ns)
            status, headers, body = request('/petz/app.js', {'If-None-Match': first['ETag']})
            self.assertEqual(status, 200)
            self.assertEqual(body, replacement)
            self.assertNotEqual(headers['ETag'], first['ETag'])

    def test_materialized_i18n_catalog_changes_validator(self):
        with fixture() as (web, _, request):
            module = (web / 'shared' / 'browser-i18n.js').read_bytes()
            _, first, before = request('/shared/browser-i18n.js')
            self.assertIn(b'First', before)
            self.assertNotIn(IMPORT.encode(), before)
            (web / 'content/ui-en.json').write_text('{"hello":"Later"}', encoding='utf-8')
            status, headers, body = request('/shared/browser-i18n.js', {'If-None-Match': first['ETag']})
            self.assertEqual(status, 200)
            self.assertIn(b'Later', body)
            self.assertNotEqual(headers['ETag'], first['ETag'])
            self.assertEqual((web / 'shared' / 'browser-i18n.js').read_bytes(), module)
            status, _, body = request('/shared/browser-i18n.js', {'If-None-Match': headers['ETag']})
            self.assertEqual((status, body), (304, b''))

    def test_development_handler_retains_no_store(self):
        with fixture(production=False) as (_, packets, request):
            for path in ('/petz/', '/petz/app.js', '/shared/browser-i18n.js', '/api/native-application/manifest.json', *packets):
                with self.subTest(path=path):
                    status, headers, body = request(path, {'If-None-Match': '*'})
                    self.assertEqual(status, 200)
                    self.assertTrue(body)
                    self.assertEqual(headers['Cache-Control'], 'no-store')
                    self.assertIsNone(headers['ETag'])


if __name__ == '__main__':
    unittest.main()
