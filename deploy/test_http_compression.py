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

os.environ.setdefault('PETZ_ENV_FILE', '')  # a developer's private .env never reaches the tests (petz/runtime_config.py)
from petz.crash_reports import CrashReportConfig
from tools.prepare_http_compression import prepare


from deploy import compression
from petz import server as base_module
from petz import voice_engine
from deploy import server as production


class HTTPTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name); self.web = root / 'web'; self.web.mkdir()
        self.raw = b'export const content="' + b'code' * 1000 + b'";'
        (self.web / 'app.js').write_bytes(self.raw)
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

    def get(self, path='/app.js', **headers):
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
        stamp = (self.web/'app.js').stat()
        changed = b'x' * len(self.raw); (self.web/'app.js').write_bytes(changed)
        os.utime(self.web/'app.js', ns=(stamp.st_atime_ns, stamp.st_mtime_ns))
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
    """/voice/: Vosk with its prepared representations and the dictionary are kept and revalidated; Moonshine as before."""
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name); self.voice = root / 'voice'; (root / 'web').mkdir()
        model = 'vosk/model/' + voice_engine.VOSK_MODEL_NAME + '/'
        self.graph_raw, self.module_raw = b'graph arcs ' * 2000, b'export default function LoadVosk(){}\n' * 200
        self.table, self.moonshine = b'\x1f\x8b fixture sound table', b'export default 1;\n' * 200
        files = {**{model + name: b'%d' % number for number, name in enumerate(voice_engine.VOSK_MODEL_FILES)}, model + 'graph/Gr.fst': self.graph_raw,
                 'vosk/engine/' + voice_engine.VOSK_ENGINE[0]: self.module_raw, **{'vosk/engine/' + name: b'licence' for name in voice_engine.VOSK_LICENSE_FILES},
                 'dictionary/' + voice_engine.DICTIONARY_TABLE: self.table, 'dictionary/LICENSE': b'licence',
                 'engine/moonshine.mjs': self.moonshine, **{'engine/' + name: b'licence' for name in voice_engine.MOONSHINE_LICENSE_FILES}}
        for name, body in files.items():
            (self.voice / name).parent.mkdir(parents=True, exist_ok=True); (self.voice / name).write_bytes(body)
        self.graph = '/voice/' + model + 'graph/Gr.fst'; self.module = '/voice/vosk/engine/' + voice_engine.VOSK_ENGINE[0]
        self.small = '/voice/' + model + 'conf/mfcc.conf'; self.dictionary = '/voice/dictionary/' + voice_engine.DICTIONARY_TABLE
        # The module and the graph get gzip; the graph also a stand-in brotli file (the server never decodes one).
        manifest = prepare(self.voice, root / 'sidecars', 'voice')
        self.assertEqual([entry['path'] for entry in manifest['entries']], [self.module[7:], self.graph[7:]])
        self.packed = b'stand-in for a brotli stream'; digest = hashlib.sha256(self.packed).hexdigest()
        manifest['entries'][1].update(br=digest + '.br', brSize=len(self.packed), brSha256=digest)
        (root / 'sidecars' / (digest + '.br')).write_bytes(self.packed); (root / 'sidecars' / compression.MANIFEST).write_text(json.dumps(manifest))
        self.base = base_module.handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=root), root/'audio', root/'textures', web_root=root/'web',
                 font_packet_path=root/'native-fonts.json', runtime_config={}, voice_root=self.voice,
                 crash_report_config=CrashReportConfig(enabled=False, directory=root/'reports'))
        index = compression.CompressionIndex(self.voice, root / 'sidecars', 'voice')
        self.server = production.GameServer(('127.0.0.1', 0), production.production_handler(self.base, compression=(index,)))
        self.thread = threading.Thread(target=self.server.serve_forever, kwargs={'poll_interval': .01}, daemon=True); self.thread.start()
        self.addCleanup(self.close)

    def close(self):
        self.server.shutdown(); self.server.server_close(); self.thread.join(2)

    def get(self, path, method='GET', **headers):
        connection = HTTPConnection('127.0.0.1', self.server.server_port, timeout=5)
        try:
            connection.request(method, path, headers=headers)
            response = connection.getresponse()
            return response.status, dict(response.getheaders()), response.read()
        finally: connection.close()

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
        # Kept by the browser and revalidated; a shared cache keys on the request's Accept-Encoding and gets no rule of its own.
        for headers, sent in ((br, self.packed), (gz, zipped), (plain, self.graph_raw)):
            self.assertEqual((headers['Cache-Control'], headers['Vary']), ('no-cache', 'Accept-Encoding'))
            self.assertEqual(headers['ETag'], '"' + hashlib.sha256(sent).hexdigest() + '"')
            self.assertNotIn('CDN-Cache-Control', headers)
        # The module is a script: gzip only here, with the same rule.
        status, headers, body = self.get(self.module, **{'Accept-Encoding': 'gzip, br'})
        self.assertEqual((status, gzip.decompress(body), headers['Content-Encoding']), (200, self.module_raw, 'gzip'))
        self.assertEqual((headers['Content-Type'], headers['Cache-Control'], headers['Vary']), ('text/javascript; charset=utf-8', 'no-cache', 'Accept-Encoding'))
        self.assertNotIn("'unsafe-eval'", headers['Content-Security-Policy'])

    def test_conditional_request_is_answered_304_per_representation(self):
        for accept in ('br', 'gzip', 'identity'):
            with self.subTest(accept=accept):
                status, first, body = self.get(self.graph, **{'Accept-Encoding': accept})
                status, cached, body = self.get(self.graph, **{'Accept-Encoding': accept, 'If-None-Match': first['ETag']})
                self.assertEqual((status, body), (304, b'')); self.assertNotIn('Content-Length', cached)
                for key in ('ETag', 'Cache-Control', 'Vary', 'Cross-Origin-Embedder-Policy'):
                    self.assertEqual(cached[key], first[key])
                other = self.get(self.graph, **{'Accept-Encoding': 'gzip' if accept != 'gzip' else 'br'})[1]['ETag']
                self.assertNotEqual(other, first['ETag'])
                self.assertEqual(self.get(self.graph, **{'Accept-Encoding': accept, 'If-None-Match': other})[0], 200)

    def test_prepared_vosk_files_are_not_hashed_on_each_request(self):
        calls = []
        real = hashlib.sha256
        with unittest.mock.patch.object(compression.hashlib, 'sha256', side_effect=lambda *a: calls.append(1) or real(*a)):
            for accept in ('br', 'gzip', 'identity'):
                self.assertEqual(self.get(self.graph, **{'Accept-Encoding': accept})[0], 200)
            self.assertEqual(calls, [])

    def test_a_file_changed_after_the_start_is_sent_plain_with_a_new_validator(self):
        kept = self.get(self.graph, **{'Accept-Encoding': 'br, gzip'})[1]['ETag']
        changed = b'new arcs ' * 3000; (self.voice / self.graph[7:]).write_bytes(changed)
        status, headers, body = self.get(self.graph, **{'Accept-Encoding': 'br, gzip', 'If-None-Match': kept})
        self.assertEqual((status, body), (200, changed)); self.assertNotIn('Content-Encoding', headers)
        self.assertEqual((headers['ETag'], headers['Cache-Control']), ('"' + hashlib.sha256(changed).hexdigest() + '"', 'no-cache'))

    def test_files_without_representations_are_kept_and_revalidated_plain(self):
        for route, raw, kind in ((self.dictionary, self.table, 'application/gzip'), (self.small, b'6', 'application/octet-stream')):
            with self.subTest(route=route):
                status, headers, body = self.get(route, **{'Accept-Encoding': 'gzip, br'})
                self.assertEqual((status, body, headers['Content-Type']), (200, raw, kind)); self.assertNotIn('Content-Encoding', headers)
                self.assertEqual((headers['Cache-Control'], headers['ETag']), ('no-cache', '"' + hashlib.sha256(raw).hexdigest() + '"'))
                self.assertEqual(self.get(route, **{'If-None-Match': headers['ETag']})[::2], (304, b''))

    def test_a_server_without_voice_representations_still_keeps_and_revalidates(self):
        self.server.RequestHandlerClass = production.production_handler(self.base)
        status, headers, body = self.get(self.graph, **{'Accept-Encoding': 'gzip, br'})
        self.assertEqual((status, body), (200, self.graph_raw)); self.assertNotIn('Content-Encoding', headers)
        self.assertEqual((headers['Cache-Control'], headers['Vary']), ('no-cache', 'Accept-Encoding'))
        self.assertEqual(self.get(self.graph, **{'If-None-Match': headers['ETag']})[::2], (304, b''))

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

    def test_the_server_start_reads_the_help_and_voice_indexes_beside_the_bundle_index(self):
        root = Path(self.temp.name); assets = root / 'assets'; bundle = assets / 'native-application'; bundle.mkdir(parents=True)
        raw = b'{"packet":"' + b'original bytes ' * 300 + b'"}'; name = hashlib.sha256(raw).hexdigest() + '.json'; (bundle / name).write_bytes(raw)
        descriptor = {'file': name, 'size': len(raw), 'sha256': name[:64]}
        (bundle / 'manifest.json').write_text(json.dumps({'format': 'petz-native-application-v1', 'strings': descriptor, 'entries': [{'key': 'case', **descriptor}]}))
        (assets / 'help').mkdir(); (assets / 'help' / 'petz5-help.json').write_bytes(b'{"topics":"' + b'help ' * 400 + b'"}')
        self.voice.rename(assets / 'voice')
        prepare(bundle, root / 'context', 'bundle'); prepare(assets / 'help', root / 'context' / 'help', 'help'); prepare(assets / 'voice', root / 'context' / 'voice', 'voice')
        seen = []
        def stop(base, proxy_host='', compression=(), **others):
            seen.extend((index.kind, len(index.records)) for index in compression); raise ValueError('seen')
        with unittest.mock.patch.dict(os.environ, {'PETZ_LOG_DIR': '', 'PETZ_CRASH_REPORTS_ENABLED': 'false', 'PETZ_REHOMING_ENABLED': 'false'}), \
                unittest.mock.patch.object(production, 'load_project_assets', return_value=SimpleNamespace(breeds={}, scenes={}, resource_root=root)), \
                unittest.mock.patch.object(production, 'verify_bundle'), unittest.mock.patch.object(production, 'production_handler', side_effect=stop), \
                unittest.mock.patch('sys.argv', ['deploy.server', '--assets-dir', str(assets), '--asset-compression-dir', str(root / 'context'), '--port', '0']), \
                contextlib.redirect_stderr(io.StringIO()), contextlib.redirect_stdout(io.StringIO()), self.assertRaises(SystemExit):
            production.main()
        self.assertEqual(seen, [('bundle', 1), ('help', 1), ('voice', 2)])


if __name__ == '__main__': unittest.main()
