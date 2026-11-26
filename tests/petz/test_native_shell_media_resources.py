import unittest
from pathlib import Path
import os
import tempfile
from base64 import b64decode
from hashlib import sha256
from types import SimpleNamespace
from unittest.mock import patch

from server.petz import native_shell_media_resources as shell_media
from server.petz.assets import AssetStore,AssetError,PeFile
from server.petz.native_shell_media_resources import extract_shell_media_resources,decode_shell_media_resources,native_shell_media_sources,_SOURCES
from tests.petz.fixtures.application_ui_pe import payload
from tests.petz.fixtures.resource_pe import resource_pe


class AuthoredShellMediaTests(unittest.TestCase):
    def test_shell_bitmaps_survive_portable_export(self):
        bitmaps = {(2, name): payload(2, name) for name in (504, 505, 506)}
        image, manifest = resource_pe(bitmaps)
        digest = sha256(image).hexdigest()
        header = b"P5SHELLMEDIA\x01" + bytes.fromhex(digest)
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            executable = root / "Petz 5.exe"
            executable.write_bytes(image)
            store = SimpleNamespace(root=root, pe=PeFile)
            with self.assertRaisesRegex(AssetError, "requires the verified original executable"):
                extract_shell_media_resources(store)

            with patch.multiple(shell_media, ORIGINAL_SHA256=digest, _HEADER=header, _SOURCES=manifest):
                bundle = extract_shell_media_resources(store)
                packet = native_shell_media_sources(store)
                self.assertEqual((packet["format"], packet["source"], packet["sourceSha256"]),
                                 ("petz-native-shell-media-v1", "Petz 5.exe", digest))
                self.assertEqual([row["name"] for row in packet["resources"]], ["504", "505", "506"])
                self.assertEqual(decode_shell_media_resources(bundle), tuple(bitmaps.values()))
                for row, (kind, name, offset, size, checksum, path) in zip(packet["resources"], manifest):
                    self.assertEqual((row["kind"], row["language"], row["offset"], row["size"], row["sha256"], row["path"]),
                                     (kind, "1033", offset, size, checksum, path))
                    self.assertEqual(b64decode(row["encoded"], validate=True), bitmaps[int(kind), int(name)])

                kind, name, offset, size, checksum, path = manifest[0]
                shifted = ((kind, name, offset + 1, size, checksum, path), *manifest[1:])
                with patch.object(shell_media, "_SOURCES", shifted):
                    with self.assertRaisesRegex(AssetError, "resource identity mismatch: 2/504"):
                        extract_shell_media_resources(store)

                executable.unlink()
                portable = root / shell_media.SHELL_MEDIA_BUNDLE_FILE
                portable.write_bytes(bundle)
                self.assertEqual(native_shell_media_sources(store), packet)
                portable.write_bytes(bundle[:-1] + bytes([bundle[-1] ^ 1]))
                with self.assertRaisesRegex(AssetError, "resource checksum mismatch: 2/506"):
                    native_shell_media_sources(store)


class ShellMediaTests(unittest.TestCase):
 def test_original_resources_and_corruption(self):
  root=os.environ.get('PETZ_GAME_DIR')
  if not root:self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(root));bundle=extract_shell_media_resources(assets);rows=decode_shell_media_resources(bundle)
  self.assertEqual(len(rows),3)
  for row,expected in zip(rows,_SOURCES):self.assertEqual(sha256(row).hexdigest(),expected[4])
  self.assertEqual(len(native_shell_media_sources(assets)['resources']),3)
  for offset in [0,len(bundle)-1]:
   changed=bytearray(bundle);changed[offset]^=1
   with self.assertRaises(AssetError):decode_shell_media_resources(bytes(changed))
