import contextlib
import gzip
import hashlib
import io
import json
import os
from http.client import HTTPConnection
from pathlib import Path
import tempfile
import threading
from types import SimpleNamespace
import unittest
import unittest.mock

os.environ.setdefault('PETZ_ENV_FILE', '')  # a developer's private .env never reaches the tests (server/shared/runtime_config.py)
from server.shared.crash_reports import CrashReportConfig
from tools.shared.prepare_http_compression import prepare


from deploy import compression
from server.shared import server as base_module
from server.petz import voice_engine
from deploy import server as production


class HTTPTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name); self.web = root / 'web'; (self.web / 'petz').mkdir(parents=True)
        self.raw = b'export const content="' + b'code' * 1000 + b'";'
        (self.web/'petz'/'app.js').write_bytes(self.raw)
        prepare(self.web, root / 'gzip', 'engine')
        index = compression.CompressionIndex(self.web, root / 'gzip', 'engine')
        bundle = root / 'native-application'; bundle.mkdir()
        self.packet_raw = b'{"packet":"' + b'original bytes ' * 300 + b'"}'
        packet_hash = hashlib.sha256(self.packet_raw).hexdigest()
        packet_name = packet_hash + '.json'; (bundle / packet_name).write_bytes(self.packet_raw)
        self.packet_route = '/api/native-application/' + packet_name
        descriptor = {'file': packet_name, 'size': len(self.packet_raw), 'sha256': packet_hash}
        (bundle / 'manifest.json').write_text(json.dumps({'format':'petz-native-application-v1',
             'strings':descriptor, 'entries':[{'key':'case', **descriptor}]}))
        prepare(bundle, root / 'packet-gzip', 'bundle')
        packet_index = compression.CompressionIndex(bundle, root / 'packet-gzip', 'bundle')
        store = SimpleNamespace(breeds={}, scenes={}, resource_root=root)
        base = base_module.handler_for(store, root/'audio', root/'textures', web_root=self.web,
                 font_packet_path=root/'native-fonts.json', runtime_config={},
                 crash_report_config=CrashReportConfig(enabled=False, directory=root/'reports'))
        self.base = base
        self.server = production.GameServer(('127.0.0.1', 0), production.production_handler(base, compression=(index, packet_index)))
        self.thread = threading.Thread(target=self.server.serve_forever, kwargs={'poll_interval': .01}, daemon=True); self.thread.start()
        self.addCleanup(self.close)

    def close(self):
        self.server.shutdown(); self.server.server_close(); self.thread.join(2)

    def get(self, path='/petz/app.js', **headers):
        connection = HTTPConnection('127.0.0.1', self.server.server_port, timeout=5)
        try:
            connection.request('GET', path, headers=headers)
            response = connection.getresponse()
            return response.status, dict(response.getheaders()), response.read()
        finally: connection.close()

    def refused(self, path, why):
        # A request the server answers 400: the one warning it writes for it is taken here, not printed.
        with self.assertLogs('petz', 'WARNING') as logged:
            self.assertEqual(self.get(path)[0], 400)
        self.assertEqual(logged.output, ['WARNING:petz:Invalid request: ' + why])

    def test_representation_specific_etag_and_vary_on_304(self):
        status, raw_headers, raw = self.get()
        self.assertEqual(status, 200); self.assertEqual(raw, self.raw)
        self.assertEqual(raw_headers['Vary'], 'Accept-Encoding')
        status, encoded_headers, encoded = self.get(**{'Accept-Encoding':'gzip'})
        self.assertEqual(status, 200); self.assertEqual(gzip.decompress(encoded), self.raw)
        self.assertEqual(encoded_headers['Content-Encoding'], 'gzip')
        self.assertEqual(int(encoded_headers['Content-Length']), len(encoded))
        self.assertNotEqual(raw_headers['ETag'], encoded_headers['ETag'])
        status, headers, body = self.get(**{'Accept-Encoding':'gzip', 'If-None-Match': encoded_headers['ETag']})
        self.assertEqual(status, 304); self.assertEqual(body, b'')
        self.assertNotIn('Content-Length', headers)
        for key in ('Vary', 'ETag', 'Cache-Control', 'Cross-Origin-Opener-Policy', 'Cross-Origin-Embedder-Policy', 'Content-Security-Policy'):
            self.assertEqual(headers[key], encoded_headers[key])
        self.assertEqual(self.get(**{'Accept-Encoding':'gzip', 'If-None-Match': raw_headers['ETag']})[0], 200)

    def test_q_zero_and_mutation_fallback(self):
        self.assertEqual(self.get(**{'Accept-Encoding':'gzip;q=0'})[2], self.raw)
        status, headers, body = self.get(**{'Accept-Encoding':'*;q=0'})
        self.assertEqual(status, 406); self.assertEqual(headers['Cache-Control'], 'no-store')
        self.assertEqual(headers['Vary'], 'Accept-Encoding')
        stamp = (self.web/'petz'/'app.js').stat()
        changed = b'x' * len(self.raw); (self.web/'petz'/'app.js').write_bytes(changed)
        os.utime(self.web/'petz'/'app.js', ns=(stamp.st_atime_ns, stamp.st_mtime_ns))
        status, headers, body = self.get(**{'Accept-Encoding':'gzip'})
        self.assertEqual(status, 200); self.assertEqual(body, changed); self.assertNotIn('Content-Encoding', headers)
        self.assertEqual(self.get(**{'Accept-Encoding':'gzip,identity;q=0'})[0], 406)

    def test_immutable_packet_encoding_preserves_decoded_hash_and_conditional_headers(self):
        status, headers, encoded = self.get(self.packet_route, **{'Accept-Encoding':'gzip'})
        self.assertEqual(status, 200)
        self.assertEqual(gzip.decompress(encoded), self.packet_raw)
        self.assertEqual(headers['Cache-Control'], 'public, max-age=31536000, immutable')
        self.assertEqual(headers['ETag'], '"' + hashlib.sha256(encoded).hexdigest() + '"')
        status, conditional, body = self.get(self.packet_route, **{
            'Accept-Encoding':'gzip', 'If-None-Match':'W/' + headers['ETag']})
        self.assertEqual(status, 304); self.assertEqual(body, b'')
        self.assertEqual(conditional['Vary'], 'Accept-Encoding')
        status, manifest, body = self.get('/api/native-application/manifest.json', **{'Accept-Encoding':'gzip'})
        self.assertEqual(status, 200); self.assertEqual(manifest['Cache-Control'], 'no-cache')
        self.assertEqual(manifest['Content-Encoding'], 'gzip')

    def test_development_file_hook_stays_raw_and_no_store(self):
        self.server.RequestHandlerClass = self.base
        status, headers, body = self.get(**{'Accept-Encoding':'gzip'})
        self.assertEqual(status, 200); self.assertEqual(body, self.raw)
        self.assertEqual(headers['Cache-Control'], 'no-store')
        self.assertNotIn('Content-Encoding', headers)
        self.assertNotIn('ETag', headers)

    def test_config_errors_and_unlisted_routes_do_not_gain_encoding(self):
        for path, status in [('/api/runtime-config', 200), ('/not-found', 404)]:
            code, headers, body = self.get(path, **{'Accept-Encoding':'gzip'})
            self.assertEqual(code, status); self.assertEqual(headers['Cache-Control'], 'no-store')
            self.assertNotIn('Content-Encoding', headers)


class PreparedPacketTests(HTTPTests):
    """Bundle files and the help packet: brotli when accepted, no hashing per request, ?nostore, help caching."""
    def setUp(self):
        super().setUp()
        root = Path(self.temp.name)
        # A stand-in brotli file: the server serves the recorded representation, it never decodes one.
        manifest_path = root / 'packet-gzip' / compression.MANIFEST; manifest = json.loads(manifest_path.read_text())
        self.packed = b'stand-in for a brotli stream'
        digest = hashlib.sha256(self.packed).hexdigest()
        manifest['entries'][0].update(br=digest + '.br', brSize=len(self.packed), brSha256=digest)
        (root / 'packet-gzip' / (digest + '.br')).write_bytes(self.packed); manifest_path.write_text(json.dumps(manifest))
        helps = root / 'help'; helps.mkdir(); self.help_raw = b'{"topics":"' + b'help ' * 2000 + b'"}'
        (helps / 'petz5-help.json').write_bytes(self.help_raw)
        prepare(helps, root / 'packet-gzip' / 'help', 'help')
        indexes = (compression.CompressionIndex(self.web, root / 'gzip', 'engine'),
                   compression.CompressionIndex(root / 'native-application', root / 'packet-gzip', 'bundle'),
                   compression.CompressionIndex(helps, root / 'packet-gzip' / 'help', 'help'))
        self.server.RequestHandlerClass = production.production_handler(self.base, compression=indexes, help_packet=helps / 'petz5-help.json')

    def test_brotli_is_served_when_accepted_with_its_own_validator(self):
        status, headers, body = self.get(self.packet_route, **{'Accept-Encoding': 'gzip, deflate, br'})
        self.assertEqual((status, body), (200, self.packed))
        self.assertEqual(headers['Content-Encoding'], 'br'); self.assertEqual(headers['Vary'], 'Accept-Encoding')
        self.assertEqual(headers['ETag'], '"' + hashlib.sha256(self.packed).hexdigest() + '"')
        self.assertEqual(headers['Cache-Control'], 'public, max-age=31536000, immutable')
        status, gz, body = self.get(self.packet_route, **{'Accept-Encoding': 'gzip'})
        self.assertEqual(gzip.decompress(body), self.packet_raw); self.assertEqual(gz['Content-Encoding'], 'gzip')
        status, plain, body = self.get(self.packet_route)
        self.assertEqual(body, self.packet_raw); self.assertNotIn('Content-Encoding', plain)
        self.assertEqual(plain['ETag'], '"' + hashlib.sha256(self.packet_raw).hexdigest() + '"')
        self.assertEqual(len({headers['ETag'], gz['ETag'], plain['ETag']}), 3)
        self.assertEqual(self.get(self.packet_route, **{'Accept-Encoding': 'br', 'If-None-Match': headers['ETag']})[0], 304)
        self.assertEqual(self.get(self.packet_route, **{'Accept-Encoding': 'br;q=0,gzip;q=0,identity;q=0'})[0], 406)

    def test_bundle_files_are_not_hashed_on_each_request(self):
        calls = []
        real = hashlib.sha256
        with unittest.mock.patch.object(compression.hashlib, 'sha256', side_effect=lambda *a: calls.append(1) or real(*a)):
            for accept in ('br', 'gzip', 'identity'):
                self.assertEqual(self.get(self.packet_route, **{'Accept-Encoding': accept})[0], 200)
            self.assertEqual(calls, [])
            self.assertEqual(self.get(**{'Accept-Encoding': 'gzip'})[0], 200)  # an engine file is still checked against its bytes
            self.assertNotEqual(calls, [])

    def test_a_packet_changed_after_the_start_is_served_as_the_plain_file(self):
        path = Path(self.temp.name) / 'native-application' / self.packet_route.rsplit('/', 1)[1]
        changed = b'y' * len(self.packet_raw); path.write_bytes(changed)
        status, headers, body = self.get(self.packet_route, **{'Accept-Encoding': 'br, gzip'})
        self.assertEqual((status, body), (200, changed)); self.assertNotIn('Content-Encoding', headers)
        self.assertEqual(headers['ETag'], '"' + hashlib.sha256(changed).hexdigest() + '"')

    def test_nostore_query_serves_the_same_representation_uncached(self):
        status, headers, body = self.get(self.packet_route + '?nostore', **{'Accept-Encoding': 'br'})
        self.assertEqual((status, body), (200, self.packed)); self.assertEqual(headers['Content-Encoding'], 'br')
        self.assertEqual(headers['Cache-Control'], 'no-store'); self.assertNotIn('ETag', headers)
        # The browser keeps no second copy, but a CDN in front may keep the content-addressed file.
        self.assertEqual(headers['CDN-Cache-Control'], 'public, max-age=31536000, immutable'); self.assertIn('Accept-Encoding', headers['Vary'])
        self.assertNotIn('CDN-Cache-Control', self.get(self.packet_route)[1])
        self.assertNotIn('CDN-Cache-Control', self.get('/api/native-application/manifest.json')[1])
        self.refused(self.packet_route + '?other', 'Invalid native application resource name')
        self.refused('/api/native-application/manifest.json?nostore', 'Invalid native application resource name')

    def test_help_packet_is_compressed_and_revalidated(self):
        status, headers, body = self.get('/api/native-help', **{'Accept-Encoding': 'gzip'})
        self.assertEqual(status, 200); self.assertEqual(gzip.decompress(body), self.help_raw)
        self.assertEqual(headers['Content-Encoding'], 'gzip'); self.assertEqual(headers['Vary'], 'Accept-Encoding')
        self.assertEqual(headers['Cache-Control'], 'no-cache'); self.assertEqual(headers['Content-Type'], 'application/json')
        self.assertEqual(headers['ETag'], '"' + hashlib.sha256(body).hexdigest() + '"')
        status, cached, body = self.get('/api/native-help', **{'Accept-Encoding': 'gzip', 'If-None-Match': headers['ETag']})
        self.assertEqual((status, body), (304, b''))
        status, plain, body = self.get('/api/native-help')
        self.assertEqual(body, self.help_raw); self.assertNotEqual(plain['ETag'], headers['ETag'])
        self.refused('/api/native-help?x=1', 'Native help does not accept query parameters')

    def test_manifest_is_compressed_and_revalidated(self):
        path = Path(self.temp.name) / 'native-application' / 'manifest.json'; raw = path.read_bytes(); route = '/api/native-application/manifest.json'
        status, headers, body = self.get(route, **{'Accept-Encoding': 'gzip, br'})
        self.assertEqual(status, 200); self.assertEqual(gzip.decompress(body), raw)
        self.assertEqual((headers['Content-Encoding'], headers['Vary'], headers['Cache-Control']), ('gzip', 'Accept-Encoding', 'no-cache'))
        self.assertEqual(headers['ETag'], '"' + hashlib.sha256(body).hexdigest() + '"')
        status, cached, body = self.get(route, **{'Accept-Encoding': 'gzip, br', 'If-None-Match': headers['ETag']})
        self.assertEqual((status, body, cached['ETag']), (304, b'', headers['ETag']))
        status, plain, body = self.get(route)
        self.assertEqual(body, raw); self.assertNotIn('Content-Encoding', plain); self.assertNotEqual(plain['ETag'], headers['ETag'])
        self.assertEqual(self.get(route, **{'Accept-Encoding': 'identity;q=0'})[0], 406)
        # An asset build writes a new manifest: the kept copy's validator no longer matches.
        path.write_bytes(raw + b' ')
        status, changed, body = self.get(route, **{'Accept-Encoding': 'gzip', 'If-None-Match': headers['ETag']})
        self.assertEqual((status, gzip.decompress(body)), (200, raw + b' ')); self.assertNotEqual(changed['ETag'], headers['ETag'])

    def test_transfer_sizes_follow_the_request_coding(self):
        route = '/api/native-application/sizes.json'; name = self.packet_route.rsplit('/', 1)[1]
        prepared = json.loads((Path(self.temp.name) / 'packet-gzip' / compression.MANIFEST).read_text())['entries'][0]
        for accept, coding, size in ((None, 'identity', len(self.packet_raw)), ('gzip', 'gzip', prepared['gzipSize']), ('gzip, br', 'br', len(self.packed))):
            with self.subTest(accept=accept):
                status, headers, body = self.get(route, **({'Accept-Encoding': accept} if accept else {}))
                self.assertEqual((status, headers['Cache-Control'], headers['Vary']), (200, 'no-cache', 'Accept-Encoding'))
                self.assertEqual(headers.get('Content-Encoding'), 'gzip' if accept else None)
                self.assertEqual(json.loads(gzip.decompress(body) if accept else body),
                                 {'format': 'petz-native-application-sizes-v1', 'coding': coding, 'files': {name: size}})
                self.assertEqual(self.get(route, **{'If-None-Match': headers['ETag'], **({'Accept-Encoding': accept} if accept else {})})[0], 304)
        self.refused(route + '?x=1', 'Invalid native application resource name')
        # A server without bundle sidecars has no sizes to tell: the reader keeps the manifest's raw sizes.
        self.server.RequestHandlerClass = production.production_handler(self.base)
        self.assertEqual(self.get(route)[0], 404)


class VoiceFileTests(unittest.TestCase):
    """/voice/: the files a browser keeps (Vosk, the dictionary) come from the voice folder, with the prepared
    representations that folder has, and are never cached by HTTP; Moonshine as before."""
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name); self.voice, self.moonshine_root = root / 'data' / 'voice', root / 'assets-voice'; (root / 'web').mkdir()
        model = 'vosk/model/' + voice_engine.VOSK_MODEL_NAME + '/'
        self.graph_raw, self.module_raw = b'graph arcs ' * 2000, b'export default function LoadVosk(){}\n' * 200
        self.table, self.moonshine = b'\x1f\x8b fixture sound table', b'export default 1;\n' * 200
        kept = {**{model + name: b'%d' % number for number, name in enumerate(voice_engine.VOSK_MODEL_FILES)}, model + 'graph/Gr.fst': self.graph_raw,
                'vosk/engine/' + voice_engine.VOSK_ENGINE[0]: self.module_raw, 'dictionary/' + voice_engine.DICTIONARY_TABLE: self.table}
        for name, body in {**kept, **{name: b'licence' for name in voice_engine.kept_licence_files()}}.items():
            (self.voice / name).parent.mkdir(parents=True, exist_ok=True); (self.voice / name).write_bytes(body)
        for name, body in {'engine/moonshine.mjs': self.moonshine, **{'engine/' + name: b'licence' for name in voice_engine.MOONSHINE_LICENSE_FILES}}.items():
            (self.moonshine_root / name).parent.mkdir(parents=True, exist_ok=True); (self.moonshine_root / name).write_bytes(body)
        # The list of kept files, as server/petz/voice_engine_files.py holds it for the real ones.
        listed = {name: (len(body), hashlib.sha256(body).hexdigest()) for name, body in kept.items()}
        patcher = unittest.mock.patch.object(voice_engine, 'kept_files', lambda: listed); patcher.start(); self.addCleanup(patcher.stop)
        self.graph = '/voice/' + model + 'graph/Gr.fst'; self.module = '/voice/vosk/engine/' + voice_engine.VOSK_ENGINE[0]
        self.small = '/voice/' + model + 'conf/mfcc.conf'; self.dictionary = '/voice/dictionary/' + voice_engine.DICTIONARY_TABLE
        # The folder's own http-compression/: the module and the graph get gzip; the graph also a stand-in brotli
        # file (the server never decodes one).
        self.sidecars = self.voice / 'http-compression'
        manifest = prepare(self.voice, root / 'made', 'voice')
        self.assertEqual([entry['path'] for entry in manifest['entries']], [self.module[7:], self.graph[7:]])
        self.packed = b'stand-in for a brotli stream'; digest = hashlib.sha256(self.packed).hexdigest()
        manifest['entries'][1].update(br=digest + '.br', brSize=len(self.packed), brSha256=digest)
        (root / 'made' / (digest + '.br')).write_bytes(self.packed); (root / 'made' / compression.MANIFEST).write_text(json.dumps(manifest))
        (root / 'made').rename(self.sidecars)
        self.base = self.handler(self.voice)
        index = production.voice_compression(self.voice)
        self.assertEqual((index.kind, len(index.records)), ('voice', 2))
        self.server = production.GameServer(('127.0.0.1', 0), production.production_handler(self.base, compression=(index,)))
        self.thread = threading.Thread(target=self.server.serve_forever, kwargs={'poll_interval': .01}, daemon=True); self.thread.start()
        self.addCleanup(self.close)

    def handler(self, kept):
        root = Path(self.temp.name)
        return base_module.handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=root), root/'audio', root/'textures', web_root=root/'web',
                 font_packet_path=root/'native-fonts.json', runtime_config={}, voice_root=self.moonshine_root, kept_voice_root=kept,
                 crash_report_config=CrashReportConfig(enabled=False, directory=root/'reports'))

    def close(self):
        self.server.shutdown(); self.server.server_close(); self.thread.join(2)

    def get(self, path, method='GET', **headers):
        connection = HTTPConnection('127.0.0.1', self.server.server_port, timeout=5)
        try:
            connection.request(method, path, headers=headers)
            response = connection.getresponse()
            return response.status, dict(response.getheaders()), response.read()
        finally: connection.close()

    def engine(self):
        status, _, body = self.get('/api/voice-engine')
        self.assertEqual(status, 200)
        return json.loads(body)['engines']['vosk']

    def test_vosk_file_is_sent_as_brotli_gzip_or_plain_as_the_request_accepts(self):
        status, br, body = self.get(self.graph, **{'Accept-Encoding': 'gzip, deflate, br, zstd'})
        self.assertEqual((status, body), (200, self.packed))
        self.assertEqual((br['Content-Encoding'], br['Content-Type'], int(br['Content-Length'])), ('br', 'application/octet-stream', len(self.packed)))
        status, gz, zipped = self.get(self.graph, **{'Accept-Encoding': 'gzip'})
        self.assertEqual((status, gzip.decompress(zipped), gz['Content-Encoding']), (200, self.graph_raw, 'gzip'))
        status, plain, body = self.get(self.graph)
        self.assertEqual((status, body), (200, self.graph_raw)); self.assertNotIn('Content-Encoding', plain)
        self.assertEqual(self.get(self.graph, **{'Accept-Encoding': 'br;q=0, gzip;q=0'})[2], self.graph_raw)
        self.assertEqual(self.get(self.graph, **{'Accept-Encoding': 'br, identity;q=0'})[2], self.packed)
        self.assertEqual(self.get(self.graph, **{'Accept-Encoding': 'identity;q=0'})[0], 406)
        # The browser keeps the file in its own store: HTTP keeps no copy and nothing is revalidated.
        for headers in (br, gz, plain):
            self.assertEqual((headers['Cache-Control'], headers['Vary']), ('no-store', 'Accept-Encoding'))
            self.assertNotIn('ETag', headers); self.assertNotIn('CDN-Cache-Control', headers)
        self.assertEqual(self.get(self.graph, **{'Accept-Encoding': 'br', 'If-None-Match': '*'})[::2], (200, self.packed))
        # The module is a script: gzip only here, with the same rule.
        status, headers, body = self.get(self.module, **{'Accept-Encoding': 'gzip, br'})
        self.assertEqual((status, gzip.decompress(body), headers['Content-Encoding']), (200, self.module_raw, 'gzip'))
        self.assertEqual((headers['Content-Type'], headers['Cache-Control'], headers['Vary']), ('text/javascript; charset=utf-8', 'no-store', 'Accept-Encoding'))
        self.assertNotIn("'unsafe-eval'", headers['Content-Security-Policy'])

    def test_the_answer_lists_the_rows_a_browser_keeps(self):
        engine = self.engine()
        self.assertTrue(engine['available'])
        self.assertEqual(sorted(row['path'] for row in engine['store']), sorted(voice_engine.kept_file_names()))
        graph = next(row for row in engine['store'] if '/voice/' + row['path'] == self.graph)
        self.assertEqual((graph['size'], graph['sha256']), (len(self.graph_raw), hashlib.sha256(self.graph_raw).hexdigest()))

    def test_prepared_vosk_files_are_not_hashed_on_each_request(self):
        calls = []
        real = hashlib.sha256
        with unittest.mock.patch.object(compression.hashlib, 'sha256', side_effect=lambda *a: calls.append(1) or real(*a)):
            for accept in ('br', 'gzip', 'identity'):
                self.assertEqual(self.get(self.graph, **{'Accept-Encoding': accept})[0], 200)
            self.assertEqual(calls, [])

    def test_other_bytes_of_the_listed_size_are_sent_as_they_are_never_as_the_old_representation(self):
        # The server does not hash on a request: the browser refuses the file. What it must never get is the
        # representation prepared from the bytes that were there at the start.
        changed = bytes(reversed(self.graph_raw)); (self.voice / self.graph[7:]).write_bytes(changed)
        status, headers, body = self.get(self.graph, **{'Accept-Encoding': 'br, gzip'})
        self.assertEqual((status, body, headers['Cache-Control']), (200, changed, 'no-store')); self.assertNotIn('Content-Encoding', headers)
        self.assertTrue(self.engine()['available'])

    def test_a_file_of_another_size_or_missing_makes_the_engine_not_installed(self):
        target = self.voice / self.graph[7:]
        for change in (lambda: target.write_bytes(self.graph_raw[:-1]), target.unlink):
            change()
            engine = self.engine()
            self.assertEqual((engine['available'], engine['store']), (False, []))
            status, headers, body = self.get(self.graph, **{'Accept-Encoding': 'br, gzip'})
            self.assertEqual((status, json.loads(body), headers['Cache-Control']), (404, {'error': 'Voice engine file not found'}, 'no-store'))
            self.assertNotIn('Content-Encoding', headers)
            self.assertEqual(self.get(self.small)[0], 200)

    def test_an_absent_folder_or_none_is_not_installed_and_no_error(self):
        for kept in (Path(self.temp.name) / 'data' / 'absent', self.voice / 'dictionary' / 'LICENSE'):
            with self.subTest(kept=kept.name):
                self.server.RequestHandlerClass = production.production_handler(self.handler(kept), compression=(production.voice_compression(self.voice),))
                engine = self.engine()
                self.assertEqual((engine['available'], engine['store']), (False, []))
                for route in (self.graph, self.module, self.dictionary):
                    self.assertEqual(self.get(route, **{'Accept-Encoding': 'br, gzip'})[0], 404)
        self.assertIsNone(production.voice_compression(None))
        self.assertIsNone(production.voice_compression(Path(self.temp.name) / 'data' / 'absent'))

    def test_a_file_the_list_does_not_name_is_never_served(self):
        model = self.voice / 'vosk' / 'model' / voice_engine.VOSK_MODEL_NAME
        (model / 'graph' / 'words.txt').write_bytes(b'unlisted'); (self.voice / 'vosk' / 'notes.txt').write_bytes(b'unlisted')
        for route in ('/voice/vosk/model/' + voice_engine.VOSK_MODEL_NAME + '/graph/words.txt', '/voice/vosk/notes.txt', '/voice/vosk/engine/COPYING',
                      '/voice/vosk/model/LICENSE.txt', '/voice/dictionary/LICENSE', '/voice/http-compression/http-compression.json',
                      '/voice/vosk/../http-compression/http-compression.json'):
            with self.subTest(route=route):
                self.assertEqual(self.get(route, **{'Accept-Encoding': 'br, gzip'})[0], 404)

    def test_files_without_representations_are_sent_plain(self):
        for route, raw, kind in ((self.dictionary, self.table, 'application/gzip'), (self.small, b'6', 'application/octet-stream')):
            with self.subTest(route=route):
                status, headers, body = self.get(route, **{'Accept-Encoding': 'gzip, br'})
                self.assertEqual((status, body, headers['Content-Type'], headers['Cache-Control']), (200, raw, kind, 'no-store'))
                self.assertNotIn('Content-Encoding', headers); self.assertNotIn('ETag', headers)

    def test_a_folder_without_representations_is_served_plain(self):
        for name in sorted(self.sidecars.iterdir()): name.unlink()
        self.sidecars.rmdir()
        self.assertIsNone(production.voice_compression(self.voice))
        self.server.RequestHandlerClass = production.production_handler(self.base)
        status, headers, body = self.get(self.graph, **{'Accept-Encoding': 'gzip, br'})
        self.assertEqual((status, body), (200, self.graph_raw)); self.assertNotIn('Content-Encoding', headers)
        self.assertEqual((headers['Cache-Control'], headers['Vary']), ('no-store', 'Accept-Encoding'))
        self.assertTrue(self.engine()['available'])

    def test_unusable_representations_are_a_warning_and_the_files_go_plain(self):
        entries = json.loads((self.sidecars / compression.MANIFEST).read_text())['entries']
        for label, damage in (('a representation that is not there', lambda: (self.sidecars / entries[0]['gzip']).unlink()),
                              ('an index that is no JSON', lambda: (self.sidecars / compression.MANIFEST).write_bytes(b'{half a copy')),
                              ('an index of another kind', lambda: (self.sidecars / compression.MANIFEST).write_text(json.dumps({'format': 'petz-http-compression-v1', 'kind': 'bundle', 'entries': []})))):
            with self.subTest(label=label):
                damage()
                with self.assertLogs(level='WARNING') as logged:
                    self.assertIsNone(production.voice_compression(self.voice))
                self.assertIn('Voice engine files are served uncompressed', logged.output[0])
        # Representations of other raw bytes than the folder holds are refused as a whole too.
        (self.sidecars / compression.MANIFEST).write_text(json.dumps({'format': 'petz-http-compression-v1', 'kind': 'voice', 'entries': entries[1:]}))
        (self.voice / self.graph[7:]).write_bytes(bytes(reversed(self.graph_raw)))
        with self.assertLogs(level='WARNING'):
            self.assertIsNone(production.voice_compression(self.voice))

    def test_moonshine_errors_range_and_head_are_as_before(self):
        status, headers, body = self.get('/voice/engine/moonshine.mjs', **{'Accept-Encoding': 'gzip, br', 'If-None-Match': '*'})
        self.assertEqual((status, body, headers['Cache-Control']), (200, self.moonshine, 'no-store'))
        for name in ('Content-Encoding', 'ETag', 'Vary'): self.assertNotIn(name, headers)
        self.assertIn("'unsafe-eval'", headers['Content-Security-Policy'])
        for route in (self.graph + '?nostore', '/voice/vosk/engine/COPYING', '/voice/vosk/model/other/graph/Gr.fst', '/voice/vosk/../dictionary/LICENSE'):
            with self.subTest(route=route):
                status, headers, body = self.get(route, **{'Accept-Encoding': 'gzip, br', 'If-None-Match': '*'})
                self.assertEqual((status, headers['Cache-Control']), (404, 'no-store')); self.assertNotIn('ETag', headers)
        # No range support and no HEAD, as on every other route: a range request gets the whole representation.
        status, headers, body = self.get(self.graph, Range='bytes=0-9')
        self.assertEqual((status, body), (200, self.graph_raw)); self.assertNotIn('Content-Range', headers); self.assertNotIn('Accept-Ranges', headers)
        self.assertEqual(self.get(self.graph, 'HEAD')[0], 501)

    def test_development_server_sends_the_plain_file_uncached(self):
        self.server.RequestHandlerClass = self.base
        for route, raw in ((self.graph, self.graph_raw), (self.module, self.module_raw), (self.dictionary, self.table), ('/voice/engine/moonshine.mjs', self.moonshine)):
            with self.subTest(route=route):
                status, headers, body = self.get(route, **{'Accept-Encoding': 'gzip, br', 'If-None-Match': '*'})
                self.assertEqual((status, body, headers['Cache-Control']), (200, raw, 'no-store'))
                for name in ('Content-Encoding', 'ETag', 'Vary'): self.assertNotIn(name, headers)

    def start(self, voice_dir, damage=None):
        """deploy.server's start up to the handler: the indexes it made and the folders it gave the game handler."""
        root = Path(self.temp.name); assets = root / 'assets'; bundle = assets / 'native-application'
        if not bundle.is_dir():
            bundle.mkdir(parents=True)
            raw = b'{"packet":"' + b'original bytes ' * 300 + b'"}'; name = hashlib.sha256(raw).hexdigest() + '.json'; (bundle / name).write_bytes(raw)
            descriptor = {'file': name, 'size': len(raw), 'sha256': name[:64]}
            (bundle / 'manifest.json').write_text(json.dumps({'format': 'petz-native-application-v1', 'strings': descriptor, 'entries': [{'key': 'case', **descriptor}]}))
            (assets / 'help').mkdir(); (assets / 'help' / 'petz5-help.json').write_bytes(b'{"topics":"' + b'help ' * 400 + b'"}')
            prepare(bundle, root / 'context', 'bundle'); prepare(assets / 'help', root / 'context' / 'help', 'help')
        seen = {}
        def made(*args, **options):
            seen['folders'] = (options.get('voice_root'), options.get('kept_voice_root')); return self.base
        def stop(base, proxy_host='', compression=(), **others):
            seen['indexes'] = [(index.kind, len(index.records)) for index in compression]; raise ValueError('seen')
        if damage: damage()
        environment = {'PETZ_LOG_DIR': '', 'PETZ_CRASH_REPORTS_ENABLED': 'false', 'PETZ_REHOMING_ENABLED': 'false', **({'PETZ_VOICE_ENGINE_DIR': str(voice_dir)} if voice_dir else {})}
        with unittest.mock.patch.dict(os.environ, environment), \
                unittest.mock.patch.object(production, 'load_project_assets', return_value=SimpleNamespace(breeds={}, scenes={}, resource_root=root)), \
                unittest.mock.patch.object(production, 'verify_bundle'), unittest.mock.patch.object(production, 'production_handler', side_effect=stop), \
                unittest.mock.patch.object(production, 'handler_for', side_effect=made), \
                unittest.mock.patch('sys.argv', ['deploy.server', '--assets-dir', str(assets), '--asset-compression-dir', str(root / 'context'), '--port', '0']), \
                contextlib.redirect_stderr(io.StringIO()), contextlib.redirect_stdout(io.StringIO()), self.assertRaises(SystemExit):
            production.main()
        return seen, assets

    def test_the_server_start_reads_the_voice_folder_named_by_the_setting(self):
        seen, assets = self.start(self.voice)
        self.assertEqual(seen['indexes'], [('bundle', 1), ('help', 1), ('voice', 2)])
        self.assertEqual(seen['folders'], (assets / 'voice', self.voice))
        # Without the setting an imported asset directory's own voice folder is the one (none here).
        seen, assets = self.start(None)
        self.assertEqual((seen['indexes'], seen['folders']), ([('bundle', 1), ('help', 1)], (assets / 'voice', assets / 'voice')))

    def test_an_unusable_voice_folder_never_stops_the_start(self):
        for damage in (lambda: (self.sidecars / compression.MANIFEST).write_bytes(b'{half a copy'), lambda: (self.voice / self.graph[7:]).unlink()):
            with self.assertLogs(level='WARNING'):
                seen, _ = self.start(self.voice, damage)
            self.assertEqual(seen['indexes'], [('bundle', 1), ('help', 1)])
        seen, _ = self.start(Path(self.temp.name) / 'data' / 'absent')
        self.assertEqual(seen['indexes'], [('bundle', 1), ('help', 1)])


class BabyzPageTests(unittest.TestCase):
    """/babyz/: the prepared page and its text files go as brotli, gzip or plain from the prepared directory's own
    http-compression/ (tools/babyz/hosted_nursery.py writes it), from the startup check; its recordings stay plain."""
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name); self.page = root / 'babyz'; (self.page / 'assets').mkdir(parents=True)
        self.module_raw, self.song = b'export const babble = "' + b'ba ' * 1000 + b'";\n', b'RIFF' + bytes(4000)
        self.module = hashlib.sha256(self.module_raw).hexdigest() + '.mjs'; song = hashlib.sha256(self.song).hexdigest() + '.wav'
        self.html = (f'<script type="module" src="./assets/{self.module}"></script>'
                     f'<script type="application/json" id="audio">{{"clips":["./assets/{song}"]}}</script>' + '<p>nursery</p>' * 400).encode()
        (self.page / 'index.html').write_bytes(self.html); (self.page / 'assets' / self.module).write_bytes(self.module_raw)
        (self.page / 'assets' / song).write_bytes(self.song)
        self.song_route = '/babyz/assets/' + song
        manifest = prepare(self.page, root / 'made', 'babyz')
        self.assertEqual([entry['path'] for entry in manifest['entries']], ['assets/' + self.module, 'index.html'])
        # A stand-in brotli file for the page (the server never decodes one).
        self.packed = b'stand-in for a brotli stream'; digest = hashlib.sha256(self.packed).hexdigest()
        manifest['entries'][1].update(br=digest + '.br', brSize=len(self.packed), brSha256=digest)
        (root / 'made' / (digest + '.br')).write_bytes(self.packed); (root / 'made' / compression.MANIFEST).write_text(json.dumps(manifest))
        (root / 'made').rename(self.page / 'http-compression')
        self.indexes = production.babyz_compression(self.page)
        self.assertEqual([(index.kind, len(index.records)) for index in self.indexes], [('babyz', 2)])
        self.base = base_module.handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=root), runtime_config={}, web_root=self.page,
                                            crash_report_config=CrashReportConfig(enabled=False, directory=root / 'reports'))
        self.routes = production.load_babyz_nursery(self.page)
        self.server = production.GameServer(('127.0.0.1', 0), production.production_handler(self.base, compression=self.indexes, babyz_nursery=self.routes))
        self.thread = threading.Thread(target=self.server.serve_forever, kwargs={'poll_interval': .01}, daemon=True); self.thread.start()
        self.addCleanup(self.close)

    def close(self):
        self.server.shutdown(); self.server.server_close(); self.thread.join(2)

    def get(self, path, **headers):
        connection = HTTPConnection('127.0.0.1', self.server.server_port, timeout=5)
        try:
            connection.request('GET', path, headers=headers)
            response = connection.getresponse()
            return response.status, dict(response.getheaders()), response.read()
        finally: connection.close()

    def test_the_page_is_sent_as_brotli_gzip_or_plain_each_with_its_own_validator(self):
        status, br, body = self.get('/babyz/', **{'Accept-Encoding': 'gzip, deflate, br, zstd'})
        self.assertEqual((status, body, br['Content-Encoding'], br['Vary']), (200, self.packed, 'br', 'Accept-Encoding'))
        self.assertEqual((br['Content-Type'], br['Cache-Control']), ('text/html; charset=utf-8', 'no-cache'))
        status, gz, zipped = self.get('/babyz/', **{'Accept-Encoding': 'gzip'})
        self.assertEqual((status, gzip.decompress(zipped), gz['Content-Encoding']), (200, self.html, 'gzip'))
        status, plain, body = self.get('/babyz/')
        self.assertEqual((status, body), (200, self.html)); self.assertNotIn('Content-Encoding', plain)
        self.assertEqual(plain['ETag'], '"' + hashlib.sha256(self.html).hexdigest() + '"')
        self.assertEqual(gz['ETag'], '"' + hashlib.sha256(zipped).hexdigest() + '"')
        self.assertEqual(len({br['ETag'], gz['ETag'], plain['ETag']}), 3)
        status, cached, body = self.get('/babyz/', **{'Accept-Encoding': 'br', 'If-None-Match': br['ETag']})
        self.assertEqual((status, body, cached['Vary']), (304, b'', 'Accept-Encoding'))
        self.assertEqual(self.get('/babyz/', **{'Accept-Encoding': 'identity;q=0'})[0], 406)
        self.assertIn('Content-Security-Policy', br)

    def test_a_replacement_index_keeps_the_house_loaded_at_startup(self):
        (self.page / 'index.html').write_bytes(b'<p>Another house</p>')
        status, headers, body = self.get('/babyz/', **{'Accept-Encoding': 'br, gzip'})
        self.assertEqual((status, body, headers['ETag']), (200, self.html, self.routes['/babyz/'][2]))
        self.assertNotIn('Content-Encoding', headers)
        self.assertEqual((headers['Vary'], headers['Cache-Control']), ('Accept-Encoding', 'no-cache'))
        self.assertEqual(self.get('/babyz/', **{'If-None-Match': headers['ETag']})[0], 304)
        self.assertEqual(self.get('/babyz/', **{'Accept-Encoding': 'gzip, identity;q=0'})[0], 406)

    def test_a_removed_house_still_serves_its_page_and_referenced_module(self):
        (self.page / 'index.html').unlink()
        (self.page / 'assets' / self.module).unlink()
        for path, expected in (('/babyz/', self.html), ('/babyz/assets/' + self.module, self.module_raw)):
            with self.subTest(path=path):
                status, headers, body = self.get(path, **{'Accept-Encoding': 'gzip'})
                self.assertEqual((status, body, headers['ETag']), (200, expected, self.routes[path][2]))
                self.assertNotIn('Content-Encoding', headers)

    def test_a_module_gets_gzip_and_stays_immutable(self):
        status, headers, body = self.get('/babyz/assets/' + self.module, **{'Accept-Encoding': 'gzip, br'})
        self.assertEqual((status, gzip.decompress(body), headers['Content-Encoding']), (200, self.module_raw, 'gzip'))
        self.assertEqual((headers['Content-Type'], headers['Cache-Control']), ('text/javascript', 'public, max-age=31536000, immutable'))
        self.assertEqual(headers['ETag'], '"' + hashlib.sha256(body).hexdigest() + '"')

    def test_prepared_files_are_not_hashed_on_each_request(self):
        calls = []
        real = hashlib.sha256
        with unittest.mock.patch.object(compression.hashlib, 'sha256', side_effect=lambda *a: calls.append(1) or real(*a)):
            for accept in ('br', 'gzip', 'identity'):
                self.assertEqual(self.get('/babyz/', **{'Accept-Encoding': accept})[0], 200)
            self.assertEqual(calls, [])

    def test_a_recording_stays_plain_and_answers_its_byte_ranges(self):
        status, headers, body = self.get(self.song_route, **{'Accept-Encoding': 'gzip, br'})
        self.assertEqual((status, body, headers['Content-Type']), (200, self.song, 'audio/wav')); self.assertNotIn('Content-Encoding', headers)
        status, headers, body = self.get(self.song_route, Range='bytes=0-3', **{'Accept-Encoding': 'gzip, br'})
        self.assertEqual((status, body, headers['Content-Range']), (206, b'RIFF', f'bytes 0-3/{len(self.song)}'))

    def test_the_folder_of_the_representations_is_never_served(self):
        for route in ('/babyz/http-compression/http-compression.json', '/babyz/assets/../http-compression/http-compression.json'):
            with self.subTest(route=route):
                self.assertEqual(self.get(route, **{'Accept-Encoding': 'gzip, br'})[0], 404)

    def test_a_directory_without_representations_is_served_plain(self):
        for name in sorted((self.page / 'http-compression').iterdir()): name.unlink()
        (self.page / 'http-compression').rmdir()
        self.assertEqual(production.babyz_compression(self.page), ())
        self.server.RequestHandlerClass = production.production_handler(self.base, babyz_nursery=production.load_babyz_nursery(self.page))
        status, headers, body = self.get('/babyz/', **{'Accept-Encoding': 'gzip, br'})
        self.assertEqual((status, body, headers['ETag']), (200, self.html, '"' + hashlib.sha256(self.html).hexdigest() + '"'))
        self.assertNotIn('Content-Encoding', headers)

    def test_damaged_representations_stop_the_start(self):
        (self.page / 'http-compression' / compression.MANIFEST).write_bytes(b'{half a copy')
        with self.assertRaises(ValueError):
            production.babyz_compression(self.page)


if __name__ == '__main__': unittest.main()
