import base64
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
            manifest = export_application_bundle({'breeds': [{'encoded': base64.b64encode(bytes(300)).decode()}]}, root)
            with patch('petz.server.ScriptLibrary'), patch('petz.server.SoundLibrary'), \
                    patch('petz.server.TextureLibrary'), patch('petz.server.ToolboxAssets'), \
                    patch('petz.server.CursorAssets'):
                server = PetzHTTPServer(('127.0.0.1', 0), handler_for(TestStore(), application_bundle_root=root))
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            origin = f'http://127.0.0.1:{server.server_port}/api/native-application/'
            try:
                for name, kind in [('manifest.json', 'application/json'), (manifest['entries'][0]['file'], 'application/json'),
                                   (manifest['bytes']['parts'][0]['file'], 'application/octet-stream')]:
                    with urlopen(origin + name) as response:
                        self.assertEqual(response.read(), (root / name).read_bytes())
                        self.assertEqual(response.headers['Content-Type'], kind)
                for name, status in [('manifest.json?x=1', 400), ('../secret.json', 400), ('%2e%2e/secret.json', 400),
                                     ('a' * 64 + '.json', 422), ('a' * 64 + '.bin', 422), ('manifest.bin', 400)]:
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

    def test_canonical_resource_text_travels_once_as_bytes(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            first, second = bytes(range(256)) * 2 + bytes(2), b'' * 400
            text = base64.b64encode(first).decode()
            noncanonical = text[:-3] + 'B=='  # nonzero unused bits stay text for the loaders to reject
            self.assertEqual(base64.b64decode(noncanonical), first)
            manifest = export_application_bundle({
                'breeds': [{'encoded': text, 'note': text}, {'encoded': text}],
                'files': [{'encoded': base64.b64encode(second).decode()}, {'encoded': noncanonical}],
                'ui': {'encoded': text}}, root)
            table = (root / manifest['bytes']['parts'][0]['file']).read_bytes()
            self.assertEqual(table, first + second)
            self.assertEqual(manifest['bytes'], {'size': len(table), 'parts': [{'file': sha256(table).hexdigest() + '.bin', 'size': len(table),
                                                                                  'sha256': sha256(table).hexdigest()}]})
            packets = {entry['key']: json.loads((root / entry['file']).read_bytes()) for entry in manifest['entries']}
            identity = sha256(text.encode()).hexdigest()
            self.assertEqual(packets['breeds'], [{'encoded': {'$nativeBytes': [0, 514]}, 'note': {'$nativeString': identity}},
                                                 {'encoded': {'$nativeBytes': [0, 514]}}])
            self.assertEqual(packets['files'], [{'encoded': {'$nativeBytes': [514, 400]}},
                                                {'encoded': {'$nativeString': sha256(noncanonical.encode()).hexdigest()}}])
            self.assertEqual(packets['ui'], {'encoded': {'$nativeString': identity}})
            self.assertNotIn('bytes', export_application_bundle({'ui': {'encoded': text}}, root))
            with self.assertRaisesRegex(ValueError, 'Reserved'):
                export_application_bundle({'bad': {'$nativeBytes': [0, 1]}}, root)

    def test_byte_table_is_published_in_ordered_parts(self):
        with tempfile.TemporaryDirectory() as directory, patch('petz.native_application_bundle.BYTE_PART_SIZE', 300):
            root = Path(directory)
            first, second = bytes(range(256)) * 2, bytes(reversed(range(256)))
            manifest = export_application_bundle({'files': [{'encoded': base64.b64encode(first).decode()},
                                                            {'encoded': base64.b64encode(second).decode()}]}, root)
            parts = manifest['bytes']['parts']
            self.assertEqual([part['size'] for part in parts], [300, 300, 168])
            self.assertEqual(manifest['bytes']['size'], 768)
            for part in parts:
                data = (root / part['file']).read_bytes()
                self.assertEqual(part, {'file': sha256(data).hexdigest() + '.bin', 'size': len(data), 'sha256': sha256(data).hexdigest()})
            self.assertEqual(b''.join((root / part['file']).read_bytes() for part in parts), first + second)
            packet = json.loads((root / manifest['entries'][0]['file']).read_bytes())
            self.assertEqual(packet, [{'encoded': {'$nativeBytes': [0, 512]}}, {'encoded': {'$nativeBytes': [512, 256]}}])
