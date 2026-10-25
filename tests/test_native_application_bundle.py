from hashlib import sha256
import json
from pathlib import Path
import tempfile
import threading
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import urlopen

from petz.native_application_bundle import export_application_bundle
from petz.server import handler_for, PetzHTTPServer
from tests.test_server import TestStore


class NativeApplicationBundleTests(unittest.TestCase):
    def test_content_addressed_publication_repairs_damage_and_keeps_prior_packet(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            payload = {'breeds': [{'name': 'Café'}], 'commands': [1, 2, 3]}
            manifest = export_application_bundle(payload, root)
            self.assertEqual(json.loads((root / 'manifest.json').read_text()), manifest)
            for entry in manifest['entries']:
                raw = (root / entry['file']).read_bytes()
                self.assertEqual(len(raw), entry['size'])
                self.assertEqual(sha256(raw).hexdigest(), entry['sha256'])
                self.assertEqual(json.loads(raw), payload[entry['key']])
            first = root / manifest['entries'][0]['file']
            first.write_bytes(b'damaged')
            self.assertEqual(export_application_bundle(payload, root), manifest)
            self.assertEqual(json.loads(first.read_bytes()), payload['breeds'])
            export_application_bundle({'breeds': []}, root)
            self.assertTrue(first.is_file())  # A client holding the old manifest can finish.

    def test_routes_serve_only_prepared_packets_and_never_invoke_conversion(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            manifest = export_application_bundle({'breeds': []}, root)
            with patch('petz.server.ScriptLibrary'), patch('petz.server.SoundLibrary'), \
                    patch('petz.server.TextureLibrary'), patch('petz.server.ToolboxAssets'), \
                    patch('petz.server.CursorAssets'):
                server = PetzHTTPServer(('127.0.0.1', 0), handler_for(TestStore(), application_bundle_root=root))
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            origin = f'http://127.0.0.1:{server.server_port}/api/native-application/'
            try:
                for name in ['manifest.json', manifest['entries'][0]['file']]:
                    with urlopen(origin + name) as response:
                        self.assertEqual(response.read(), (root / name).read_bytes())
                        self.assertEqual(response.headers['Content-Type'], 'application/json')
                for name, status in [('manifest.json?x=1', 400), ('../secret.json', 400),
                                     ('%2e%2e/secret.json', 400), ('a' * 64 + '.json', 422)]:
                    with self.subTest(name=name), self.assertRaises(HTTPError) as caught:
                        urlopen(origin + name)
                    self.assertEqual(caught.exception.code, status)
            finally:
                server.shutdown()
                server.server_close()
                thread.join(5)

    def test_repeated_resource_strings_have_one_transport_owner(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            value = 'original resource' * 100
            manifest = export_application_bundle({'breeds': [{'encoded': value}] * 32,
                                                  'family': {'encoded': value}}, root)
            strings = json.loads((root / manifest['strings']['file']).read_bytes())
            identity = sha256(value.encode()).hexdigest()
            self.assertEqual(strings, {identity: value})
            breeds = json.loads((root / manifest['entries'][0]['file']).read_bytes())
            self.assertEqual(breeds, [{'encoded': {'$nativeString': identity}}] * 32)
            with self.assertRaisesRegex(ValueError, 'Reserved'):
                export_application_bundle({'bad': {'$nativeString': 'untrusted'}}, root)
