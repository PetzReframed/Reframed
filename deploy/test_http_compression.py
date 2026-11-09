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
        self.assertEqual(status, 200); self.assertEqual(manifest['Cache-Control'], 'no-store')
        self.assertNotIn('Content-Encoding', manifest)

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


if __name__ == '__main__': unittest.main()
