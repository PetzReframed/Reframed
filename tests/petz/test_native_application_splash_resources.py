from types import SimpleNamespace
import os,tempfile,unittest
from pathlib import Path
from hashlib import sha256
from base64 import b64decode
from unittest.mock import patch
from tests.petz.fixtures.application_ui_pe import payload
from tests.petz.fixtures.resource_pe import resource_pe
from server.petz import native_application_splash_resources as splash
from server.petz.assets import AssetStore,AssetError,PeFile
from server.petz.native_application_splash_resources import extract_application_splash_resources,decode_application_splash_resources,native_application_splash_sources,APPLICATION_SPLASH_BUNDLE_FILE


class AuthoredApplicationSplashTests(unittest.TestCase):
    def test_embedded_and_loose_sources_survive_portable_export(self):
        embedded = {key: payload(*key) for key in [(2, 501), (2, 502), (2, 503), (5, 174)]}
        image, manifest = resource_pe(embedded)
        digest = sha256(image).hexdigest()
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / 'Resource').mkdir()
            executable = root / 'Petz 5.exe'
            executable.write_bytes(image)
            expected = list(embedded.values())
            for name in ('petzsplash.txt', 'catzsplash.txt', 'dogzsplash.txt'):
                source = f'Fixture tip for {name}\r\n'.encode('ascii')
                path = 'Resource/' + name
                (root / path).write_bytes(source)
                expected.append(source)
                manifest += (('file', name, 0, len(source), sha256(source).hexdigest(), path),)

            self.assertEqual([(r[0], r[1], r[-1]) for r in manifest],
                             [(r[0], r[1], r[-1]) for r in splash._SOURCES])
            with patch.multiple(splash, ORIGINAL_SHA256=digest, _SOURCES=manifest,
                                _HEADER=b'P5APPSPLASH\x01' + bytes.fromhex(digest)):
                store = SimpleNamespace(root=root, pe=PeFile)
                bundle = extract_application_splash_resources(store)
                packet = native_application_splash_sources(store)
                self.assertEqual([b64decode(row['encoded']) for row in packet['resources']], expected)
                self.assertEqual([row['language'] for row in packet['resources']], ['1033'] * 4 + [''] * 3)
                # Changing a single loose source must fail even with the expected executable.
                (root / manifest[-1][-1]).write_bytes(b'X' + expected[-1][1:])
                with self.assertRaisesRegex(AssetError, 'checksum mismatch: file/dogzsplash.txt'):
                    extract_application_splash_resources(store)
                executable.unlink()
                (root / APPLICATION_SPLASH_BUNDLE_FILE).write_bytes(bundle)
                self.assertEqual(native_application_splash_sources(store), packet)


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original game required')
class ApplicationSplashResources(unittest.TestCase):
 def test_original_and_portable_graph(self):
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));bundle=extract_application_splash_resources(assets);payload=native_application_splash_sources(assets);self.assertEqual(len(payload['resources']),7)
  with tempfile.TemporaryDirectory() as name:
   root=Path(name);(root/APPLICATION_SPLASH_BUNDLE_FILE).write_bytes(bundle);self.assertEqual(native_application_splash_sources(SimpleNamespace(root=root)),payload)
  changed=bytearray(bundle);changed[-1]^=1
  with self.assertRaises(AssetError):decode_application_splash_resources(bytes(changed))
