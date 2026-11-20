import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError
from server.petz.native_font_transport import load_native_font_packet


class NativeFontTransportTests(unittest.TestCase):
    def test_preconverted_data_is_portable_and_invalid_packets_fail_explicitly(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "native-fonts.json"
            with self.assertRaisesRegex(AssetError, "missing"):
                load_native_font_packet(path)
            packet = {"format": "petz-gdi-font-v1", "fonts": [{"size": 1}], "coverageLevels": [0, 255], "channelTransfer": "owned-data"}
            path.write_text(json.dumps(packet), encoding="utf-8")
            self.assertEqual(load_native_font_packet(path), packet)
            with patch("server.petz.native_font_transport.MAX_FONT_PACKET_BYTES", 4):
                with self.assertRaisesRegex(AssetError, "size limit"):
                    load_native_font_packet(path)
            for invalid in (b"not-json", b"null", b"[]", b'{"format":"other"}'):
                path.write_bytes(invalid)
                with self.assertRaisesRegex(AssetError, "Invalid"):
                    load_native_font_packet(path)
