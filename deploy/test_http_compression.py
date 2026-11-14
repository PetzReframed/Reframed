import gzip
import hashlib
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
        self.assertEqual(self.get(self.packet_route + '?other')[0], 400)
        self.assertEqual(self.get('/api/native-application/manifest.json?nostore')[0], 400)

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
        self.assertEqual(self.get('/api/native-help?x=1')[0], 400)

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
        self.assertEqual(self.get(route + '?x=1')[0], 400)
        # A server without bundle sidecars has no sizes to tell: the reader keeps the manifest's raw sizes.
        self.server.RequestHandlerClass = production.production_handler(self.base)
        self.assertEqual(self.get(route)[0], 404)


if __name__ == '__main__': unittest.main()
