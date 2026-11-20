"""RT_VERSION -> version.json -> the same bytes."""
import json
import os
import struct
import unittest

from tests.petz.asset_kind_roundtrip import SKIP, round_trip, summary
from tools.petz.assets.kinds import Entry, roundtrip, version


def node(key: str, kind: int, value_length: int, value: bytes, *children: bytes, extra_length: int = 0) -> bytes:
    out = bytearray(6) + key.encode("utf-16-le") + b"\0\0"
    out += bytes((-len(out)) % 4) + value
    for child in children:
        out += bytes((-len(out)) % 4) + child
    struct.pack_into("<HHH", out, 0, len(out) + extra_length, value_length, kind)
    return bytes(out)


def info(company: bytes, company_length: int) -> bytes:
    fixed = struct.pack("<13I", 0xFEEF04BD, 0x10000, 0x50000, 1, 0x50000, 1, 0x3F, 0, 0x40004, 1, 0, 0, 0)
    strings = node("040904b0", 1, 0, b"", node("CompanyName", 1, company_length, company),
                   node("PrivateBuild", 1, 0, b""))
    var = node("VarFileInfo", 1, 0, b"", node("Translation", 0, 4, struct.pack("<HH", 1033, 1200)))
    return node("VS_VERSION_INFO", 0, 52, fixed, node("StringFileInfo", 1, 0, b"", strings), var)


class VersionInfoTests(unittest.TestCase):
    def test_compiler_layout_is_plain_json(self):
        entries = [Entry(16, 1, 1033, 0, info("PF.Magic\0".encode("utf-16-le"), 9))]
        entries[0].module_entries = entries
        data = json.loads(version.to_files(entries)["version.json"])
        self.assertEqual(data["fixed"]["fileVersion"], "5.0.0.1")
        self.assertEqual(data["StringFileInfo"], {"040904b0": {"CompanyName": "PF.Magic", "PrivateBuild": ""}})
        self.assertEqual(data["VarFileInfo"], {"Translation": [[1033, 1200]]})
        self.assertEqual(roundtrip(version, entries), [])

    def test_extra_nuls_and_trailing_bytes_rebuild_exactly(self):
        entries = [Entry(16, 1, 1033, 0, info("PF.Magic\0\0".encode("utf-16-le"), 9) + b"\0" * 8)]
        entries[0].module_entries = entries
        data = json.loads(version.to_files(entries)["version.json"])
        self.assertEqual(data["StringFileInfo"]["040904b0"]["CompanyName"],
                         {"text": "PF.Magic", "extra": "0000", "valueLength": 9})
        self.assertEqual(data["trailing"], "00" * 8)
        self.assertEqual(roundtrip(version, entries), [])


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), SKIP)
class OriginalVersionInfoTests(unittest.TestCase):
    def test_version_info_round_trips_as_json(self):
        rows, failures = round_trip(version)
        print(summary(version, rows))
        self.assertEqual(failures, [])
        self.assertEqual([(install, counts["json"]) for _, install, _, counts in rows], [("Petz 5.exe", 1)])
