"""Synthetic immutable-release validation, retention and filesystem boundaries."""
import copy
import gzip
import hashlib
from http.client import HTTPConnection
import json
import os
from pathlib import Path
import tempfile
import threading
from types import SimpleNamespace
import unittest
from unittest.mock import patch

os.environ.setdefault('PETZ_ENV_FILE', '')  # a developer's private .env never reaches the tests (server/shared/runtime_config.py)
from deploy.web_releases import WebReleases, load_release
from deploy.compression import CompressionIndex
from deploy.server import GameServer, production_handler
from server.shared.crash_reports import CrashReportConfig
from server.shared.server import handler_for
from tools.shared.prepare_http_compression import prepare


def make_image(root, revision='first', mutate=None, raw_manifest=None, oddballz=False):
    entries = {'app': 'app.js', 'worker': 'worker.js', 'voiceWorker': 'voice.js',
               'voiceWorklet': 'worklet.js', 'style': 'style.css'}
    if oddballz:
        entries.update(oddballzApp='oddballz-app.js', oddballzStyle='oddballz-style.css')
    bodies = {name: (revision + ':' + name).encode() for name in entries.values()}
    bodies['browser-rehome-network-worker.js'] = b'/* authored Rehome network worker */'
    bodies['module.js.map'] = b'{"version":3}'
    bodies['library.LICENSE'] = b'synthetic license'
    rows = [{'path': name, 'size': len(body), 'sha256': hashlib.sha256(body).hexdigest()}
            for name, body in bodies.items()]
    manifest = {'format': 'petz-web-release-v1', 'entries': entries, 'files': rows}
    if mutate:
        mutate(manifest)
    raw = raw_manifest if raw_manifest is not None else json.dumps(manifest).encode()
    identifier = hashlib.sha256(raw).hexdigest()
    directory = root / 'releases' / identifier
    directory.mkdir(parents=True)
    for name, body in bodies.items():
        (directory / name).write_bytes(body)
    (directory / 'manifest.json').write_bytes(raw)
    (root / 'current.json').write_text(json.dumps({'format': 'petz-web-current-v1', 'release': identifier}))
    (root / 'index.html').write_text(f'<link href="/releases/{identifier}/style.css"><script type="module" src="/releases/{identifier}/app.js"></script>')
    if oddballz:
        (root / 'oddballz.html').write_text(f'<link href="/releases/{identifier}/oddballz-style.css"><script type="module" src="/releases/{identifier}/oddballz-app.js"></script>')
    return identifier, directory, bodies


class WebReleaseTests(unittest.TestCase):
    def test_valid_release_resolves_only_manifest_files_and_exact_voice_worker(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            identifier, _, bodies = make_image(root)
            releases = WebReleases(root)
            for name, body in bodies.items():
                selected = releases.resolve(f'/releases/{identifier}/{name}')
                self.assertEqual(selected[0].read(selected[1])[0], body)
            self.assertTrue(releases.voice_worker(f'/releases/{identifier}/voice.js'))
            self.assertFalse(releases.voice_worker(f'/releases/{identifier}/worker.js'))
            for tail in ('missing.js', 'manifest.json', '../app.js', '%2e%2e/app.js', 'app.js?x=1'):
                self.assertIsNone(releases.resolve(f'/releases/{identifier}/{tail}'))

    def test_oddballz_entries_come_together_with_a_page_that_selects_the_release(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            make_image(root / 'petz')
            self.assertIsNone(WebReleases(root / 'petz').oddballz_index)
            identifier, _, bodies = make_image(root / 'both', oddballz=True)
            releases = WebReleases(root / 'both')
            self.assertEqual(releases.oddballz_index_path, root / 'both' / 'oddballz.html')
            self.assertIn(f'/releases/{identifier}/oddballz-app.js'.encode(), releases.oddballz_index)
            selected = releases.resolve(f'/releases/{identifier}/oddballz-app.js')
            self.assertEqual(selected[0].read(selected[1])[0], bodies['oddballz-app.js'])
            for key in ('oddballzApp', 'oddballzStyle'):
                lone, directory, _ = make_image(root / key, oddballz=True, mutate=lambda m: m['entries'].pop(key))
                with self.subTest(missing=key), self.assertRaisesRegex(ValueError, 'Incomplete'):
                    load_release(directory, lone)
            (root / 'both' / 'oddballz.html').write_text('<script type="module" src="/oddballz/app.js"></script>')
            with self.assertRaisesRegex(ValueError, 'Index'): WebReleases(root / 'both')
            (root / 'both' / 'oddballz.html').unlink()
            with self.assertRaises(OSError): WebReleases(root / 'both')

    def test_manifest_tampering_and_duplicate_keys_are_rejected(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            identifier, directory, _ = make_image(root / 'tampered')
            (directory / 'manifest.json').write_bytes(b'{}')
            with self.assertRaisesRegex(ValueError, 'checksum'): load_release(directory, identifier)
            identifier, directory, _ = make_image(root / 'duplicate', raw_manifest=b'{"format":"x","format":"y"}')
            with self.assertRaisesRegex(ValueError, 'Duplicate'): load_release(directory, identifier)

    def test_invalid_descriptors_inventory_and_traversal_are_rejected(self):
        changes = [lambda m: m['files'][0].update(path='../outside.js'),
                   lambda m: m['files'][0].update(path='C:\\outside.js'),
                   lambda m: m['files'][0].update(path='.hidden.js'),
                   lambda m: m['files'][0].update(size=True),
                   lambda m: m['files'][0].update(size=257 * 1024 * 1024),
                   lambda m: m['files'][0].update(sha256='0'),
                   lambda m: m['files'].append(copy.deepcopy(m['files'][0])),
                   lambda m: m['entries'].update(app='missing.js'),
                   lambda m: m['entries'].pop('worker')]
        with tempfile.TemporaryDirectory() as temporary:
            for index, change in enumerate(changes):
                identifier, directory, _ = make_image(Path(temporary) / str(index), mutate=change)
                with self.subTest(index=index), self.assertRaises(ValueError):
                    load_release(directory, identifier)
            extra = [{'path': f'chunk-{i}.js', 'size': 2, 'sha256': hashlib.sha256(b'{}').hexdigest()} for i in range(600)]
            def add_chunks(manifest):
                manifest['files'].extend(extra)
            identifier, directory, _ = make_image(Path(temporary) / 'many', mutate=add_chunks)
            for row in extra:
                (directory / row['path']).write_bytes(b'{}')
            self.assertGreater(len(load_release(directory, identifier).files), 512)
            overflow = [{'path': f'over-{i}.js', 'size': 2, 'sha256': hashlib.sha256(b'{}').hexdigest()} for i in range(1025)]
            identifier, directory, _ = make_image(Path(temporary) / 'overflow', mutate=lambda m: m['files'].extend(overflow))
            with self.assertRaisesRegex(ValueError, 'Invalid release inventory'):
                load_release(directory, identifier)

    def test_payload_tampering_after_startup_is_rejected(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            _, directory, bodies = make_image(root)
            releases = WebReleases(root)
            (directory / 'app.js').write_bytes(b'x' * len(bodies['app.js']))
            with self.assertRaisesRegex(ValueError, 'changed'): releases.current.read('app.js')

    def test_release_size_check_uses_the_metadata_from_the_link_check(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            _, directory, _ = make_image(root)
            release = WebReleases(root).current
            target = directory / 'app.js'
            original = Path.lstat

            def metadata(path):
                current = original(path)
                if path == target:
                    return SimpleNamespace(st_mode=current.st_mode, st_size=current.st_size + 1)
                return current

            with patch.object(Path, 'lstat', metadata), patch.object(Path, 'open', side_effect=AssertionError('opened')):
                with self.assertRaisesRegex(ValueError, 'changed'):
                    release.read('app.js')

    def test_oversized_payload_rejected_before_unbounded_read(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            _, directory, _ = make_image(root)
            releases = WebReleases(root)
            target = directory / 'app.js'
            target.write_bytes(b'oversized' * 100)
            with patch.object(Path, 'read_bytes', side_effect=AssertionError('unbounded read')):
                with self.assertRaisesRegex(ValueError, 'changed'): releases.current.read('app.js')

    def test_unlisted_files_and_wrong_current_index_are_rejected(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            _, directory, _ = make_image(root)
            extra = directory / 'unlisted.js'
            extra.write_text('extra')
            with self.assertRaisesRegex(ValueError, 'Unexpected'): WebReleases(root)
            extra.unlink()
            (root / 'index.html').write_text('<script src="/petz/app.js"></script>')
            with self.assertRaisesRegex(ValueError, 'Index'): WebReleases(root)

    def test_reparse_paths_are_rejected_for_metadata_payload_and_archive(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            _, directory, _ = make_image(root / 'image')
            archive = root / 'archive'
            archive.mkdir()
            original = Path.lstat
            for target in (root / 'image/current.json', directory, directory / 'manifest.json', directory / 'app.js', archive):
                def metadata(path, *args, **kwargs):
                    stat = original(path, *args, **kwargs)
                    if path == target:
                        return SimpleNamespace(st_file_attributes=1024, st_mode=stat.st_mode)
                    return stat
                with self.subTest(path=str(target)), patch.object(Path, 'lstat', metadata):
                    with self.assertRaisesRegex(ValueError, 'reparse'):
                        WebReleases(root / 'image', archive)

    def test_retention_preserves_prior_release_and_unrelated_reports(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            archive = root / 'persistent'
            reports = archive / 'reports'
            reports.mkdir(parents=True)
            (reports / 'report.log').write_bytes(b'leave this report alone')
            invalid = archive / ('f' * 64)
            invalid.mkdir()
            (invalid / 'foreign.txt').write_bytes(b'leave invalid directory alone')
            ids = []
            for number in range(3):
                image = root / f'image-{number}'
                identifier, _, _ = make_image(image, str(number))
                ids.append(identifier)
                releases = WebReleases(image, archive, keep=2)
                if number:
                    self.assertEqual(releases.releases[ids[number - 1]].read('app.js')[0], f'{number - 1}:app.js'.encode())
                # NTFS rounds adjacent nanoseconds to the same timestamp, making the digest break the tie.
                stamp = (number + 1) * 1_000_000_000
                os.utime(archive / identifier, ns=(stamp, stamp))
            self.assertEqual(set(releases.releases), set(ids[-2:]))
            self.assertFalse((archive / ids[0]).exists())
            self.assertEqual((reports / 'report.log').read_bytes(), b'leave this report alone')
            self.assertEqual((invalid / 'foreign.txt').read_bytes(), b'leave invalid directory alone')
            self.assertFalse(any(p.name.startswith('.pending-') for p in archive.iterdir()))

    def test_corrupt_existing_archive_is_not_overwritten(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            identifier, _, _ = make_image(root / 'image')
            WebReleases(root / 'image', root / 'archive')
            payload = root / 'archive' / identifier / 'app.js'
            payload.write_bytes(b'corrupt')
            with self.assertRaises(ValueError): WebReleases(root / 'image', root / 'archive')
            self.assertEqual(payload.read_bytes(), b'corrupt')

    def test_retention_bounds_and_invalid_current_identifier(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            make_image(root)
            for keep in (0, 11, True, 1.5):
                with self.subTest(keep=keep), self.assertRaises(ValueError): WebReleases(root, keep=keep)
            (root / 'current.json').write_text(json.dumps({'format': 'petz-web-current-v1', 'release': '../outside'}))
            with self.assertRaisesRegex(ValueError, 'identifier'): WebReleases(root)


class ReleaseHTTPTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        root = Path(self.temporary.name)
        image = root / 'image'
        identifier, self.directory, self.bodies = make_image(image, 'compressible' * 1000)
        (image / 'shared').mkdir(exist_ok=True)
        (image / 'shared/browser-rehome-network-worker.js').write_bytes(b'/* authored source worker */')
        self.prefix = f'/releases/{identifier}/'
        self.releases = WebReleases(image)
        prepare(image, root / 'gzip', 'engine')
        compressed = CompressionIndex(image, root / 'gzip', 'engine')
        base = handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=root),
                           audio_root=root / 'audio', texture_root=root / 'textures',
                           font_packet_path=root / 'fonts.json', web_root=image,
                           runtime_config={}, crash_report_config=CrashReportConfig(enabled=False, directory=root / 'reports'))
        self.server = GameServer(('127.0.0.1', 0), production_handler(base, releases=self.releases, compression=(compressed,)))
        self.thread = threading.Thread(target=self.server.serve_forever, kwargs={'poll_interval': .01}, daemon=True)
        self.thread.start()
        self.addCleanup(self.close)

    def close(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(3)
        self.assertFalse(self.thread.is_alive())

    def get(self, path, headers=None):
        connection = HTTPConnection('127.0.0.1', self.server.server_port, timeout=5)
        try:
            connection.request('GET', path, headers=headers or {})
            response = connection.getresponse()
            return response.status, dict(response.getheaders()), response.read()
        finally:
            connection.close()

    def test_release_gzip_immutable_and_representation_304(self):
        route = self.prefix + 'app.js'
        status, raw_headers, raw = self.get(route)
        self.assertEqual((status, raw), (200, self.bodies['app.js']))
        status, headers, body = self.get(route, {'Accept-Encoding': 'gzip'})
        self.assertEqual(status, 200)
        self.assertEqual(gzip.decompress(body), raw)
        self.assertEqual(headers['Cache-Control'], 'public, max-age=31536000, immutable')
        self.assertEqual(headers['Vary'], 'Accept-Encoding')
        self.assertNotEqual(headers['ETag'], raw_headers['ETag'])
        status, cached, body = self.get(route, {'Accept-Encoding': 'gzip', 'If-None-Match': headers['ETag']})
        self.assertEqual((status, body), (304, b''))
        self.assertNotIn('Content-Length', cached)
        for key in ('ETag', 'Vary', 'Cache-Control', 'Cross-Origin-Opener-Policy', 'Cross-Origin-Embedder-Policy', 'Content-Security-Policy'):
            self.assertEqual(cached[key], headers[key])
        self.assertEqual(self.get(route, {'Accept-Encoding': 'gzip', 'If-None-Match': raw_headers['ETag']})[0], 200)

    def test_selected_index_and_voice_worker_csp(self):
        status, headers, body = self.get('/petz/', {'Accept-Encoding': 'gzip'})
        self.assertEqual(status, 200)
        self.assertEqual(headers['Cache-Control'], 'no-cache')
        self.assertEqual(gzip.decompress(body), self.releases.index)
        self.assertIn((self.prefix + 'app.js').encode(), gzip.decompress(body))
        for name in ('app.js', 'worker.js', 'voice.js', 'worklet.js', 'browser-rehome-network-worker.js'):
            status, headers, _ = self.get(self.prefix + name)
            self.assertEqual(status, 200)
            self.assertEqual("'unsafe-eval'" in headers['Content-Security-Policy'], name == 'voice.js')
            self.assertEqual("connect-src 'self' http: https:" in headers['Content-Security-Policy'], name == 'browser-rehome-network-worker.js')
        self.assertNotIn("connect-src 'self' http: https:", self.get('/petz/')[1]['Content-Security-Policy'])
        missing = self.get('/releases/' + '0' * 64 + '/browser-rehome-network-worker.js')
        self.assertEqual(missing[0], 404)
        self.assertNotIn("connect-src 'self' http: https:", missing[1]['Content-Security-Policy'])
        status, headers, _ = self.get('/shared/browser-rehome-network-worker.js')
        self.assertEqual(status, 200)
        self.assertIn("connect-src 'self' http: https:", headers['Content-Security-Policy'])

    def test_legacy_petz_entry_routes_redirect_with_the_original_query(self):
        for alias in ('/index.html', '/petz'):
            for query in ('', '?runtime=main&from=%2Fgames%2F&from=a+b'):
                path = alias + query
                with self.subTest(path=path):
                    status, headers, body = self.get(path)
                    self.assertEqual((status, headers['Location'], body), (308, '/petz/' + query, b''))
                    self.assertEqual(self.get(headers['Location'])[::2], (200, self.releases.index))

    def test_root_redirects_to_game_chooser_with_the_original_query(self):
        for query in ('', '?runtime=main&from=%2Fgames%2F&from=a+b'):
            with self.subTest(query=query):
                status, headers, body = self.get('/' + query)
                self.assertEqual((status, headers['Location'], body), (307, '/games/' + query, b''))
                self.assertEqual(headers['Cache-Control'], 'no-store')

    def test_changed_release_fails_closed_and_unknown_routes_stay_404(self):
        (self.directory / 'app.js').write_bytes(b'changed')
        status, headers, _ = self.get(self.prefix + 'app.js', {'Accept-Encoding': 'gzip'})
        self.assertEqual(status, 503)
        self.assertEqual(headers['Cache-Control'], 'no-store')
        self.assertNotIn('ETag', headers)
        for path in (self.prefix + 'unknown.js', self.prefix + '../app.js', '/releases/' + '0' * 64 + '/app.js'):
            self.assertEqual(self.get(path)[0], 404)


class OddballzReleaseHTTPTests(unittest.TestCase):
    def serve(self, chooser):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        root = Path(temporary.name)
        image = root / 'image'
        identifier, _, bodies = make_image(image, 'compressible' * 1000, oddballz=True)
        releases = WebReleases(image)
        prepare(image, root / 'gzip', 'engine')
        compressed = CompressionIndex(image, root / 'gzip', 'engine')
        base = handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=root),
                           audio_root=root / 'audio', texture_root=root / 'textures',
                           font_packet_path=root / 'fonts.json', web_root=image, game_chooser=chooser,
                           runtime_config={}, crash_report_config=CrashReportConfig(enabled=False, directory=root / 'reports'))
        server = GameServer(('127.0.0.1', 0), production_handler(base, releases=releases, compression=(compressed,)))
        thread = threading.Thread(target=server.serve_forever, kwargs={'poll_interval': .01}, daemon=True)
        thread.start()

        def close():
            server.shutdown()
            server.server_close()
            thread.join(3)
            self.assertFalse(thread.is_alive())
        self.addCleanup(close)

        def get(path, headers=None):
            connection = HTTPConnection('127.0.0.1', server.server_port, timeout=5)
            try:
                connection.request('GET', path, headers=headers or {})
                response = connection.getresponse()
                return response.status, dict(response.getheaders()), response.read()
            finally:
                connection.close()
        return get, releases, f'/releases/{identifier}/', bodies

    def test_oddballz_page_and_files_come_from_the_release_with_the_chooser_on(self):
        get, releases, prefix, bodies = self.serve(True)
        status, headers, body = get('/oddballz/')
        self.assertEqual((status, body), (200, releases.oddballz_index))
        self.assertEqual(headers['Cache-Control'], 'no-cache')
        self.assertEqual(get('/oddballz/', {'If-None-Match': headers['ETag']})[0], 304)
        for name in ('oddballz-app.js', 'oddballz-style.css'):
            status, headers, body = get(prefix + name, {'Accept-Encoding': 'gzip'})
            self.assertEqual((status, gzip.decompress(body)), (200, bodies[name]))
            self.assertEqual(headers['Cache-Control'], 'public, max-age=31536000, immutable')
            self.assertNotIn("'unsafe-eval'", headers['Content-Security-Policy'])
        self.assertEqual(get('/petz/')[::2], (200, releases.index))

    def test_oddballz_release_files_are_absent_with_the_chooser_off(self):
        get, releases, prefix, bodies = self.serve(False)
        for path in ('/oddballz/', prefix + 'oddballz-app.js', prefix + 'oddballz-style.css'):
            status, headers, _ = get(path)
            self.assertEqual((status, headers['Cache-Control']), (404, 'no-store'), path)
        self.assertEqual(get(prefix + 'app.js')[::2], (200, bodies['app.js']))
        self.assertEqual(get('/petz/')[::2], (200, releases.index))


if __name__ == '__main__': unittest.main()
