import base64
from dataclasses import replace
from hashlib import sha256
import os
from pathlib import Path
import struct
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from server.petz import native_state_name_resources as state_names
from server.petz.assets import AssetError, AssetStore
from server.petz.native_state_name_resources import (
    STATE_NAME_BUNDLE_FILE, decode_state_name_resources, extract_state_name_resources,
    native_state_name_sources, MOUSE_STATE_NAME_SOURCES,
)
from server.petz.native_application_string_inventory import APPLICATION_STRING_SOURCES
from tests.petz.fixtures.resource_pe import resource_pe
from tools.petz.assets.kinds import Entry
from tools.petz.assets.pe import read_pe, resource_section


def fixture_store(root: Path) -> AssetStore:
    for relative in ("Catz/Fixture.cat", "Area/Fixture.env"):
        path = root / "Resource" / relative
        path.parent.mkdir(parents=True)
        path.write_bytes(b"Unused inventory fixture")
    return AssetStore(root)


class StateNameBundleValidationTests(unittest.TestCase):
    def test_invalid_header_length_and_provenance(self):
        for data in (b"", b"P5STATENAMES\x01", bytes(3419), b"MZ" + bytes(3417)):
            with self.subTest(length=len(data)), self.assertRaises(AssetError):
                decode_state_name_resources(data)

    def test_missing_sources_fail_explicitly(self):
        with tempfile.TemporaryDirectory() as directory:
            with self.assertRaisesRegex(AssetError, "--state-names-only"):
                native_state_name_sources(fixture_store(Path(directory)))

    def test_extraction_rejects_unverified_executable_before_resource_access(self):
        with tempfile.TemporaryDirectory() as directory:
            store = fixture_store(Path(directory))
            with patch.object(AssetStore, "pe", return_value=SimpleNamespace(data=b"MZ")):
                with self.assertRaisesRegex(AssetError, "verified original executable"):
                    extract_state_name_resources(store)

    def test_authored_state_and_string_rows_survive_each_bundle_version(self):
        def string_block(*strings):
            return b"".join(struct.pack("<H", len(text)) + text.encode("utf-16le")
                            for text in (*strings, *([""] * (16 - len(strings)))))

        rows = (
            ("STBL", "1000", b"FixtureIdle\0FixturePlay\0\0\r\n"),
            ("STBL", "3000", b"++FixtureGlobal\0\0"),
            (6, 9, string_block("Fixture menu", "")),
            (6, 13, string_block("", "Fixture café")),
            ("STBL", "2000", b"FixtureMouseMove\0\0"),
            ("STBL", "4000", b"++FixtureMousePause\0\0"),
        )
        template, _ = resource_pe({(10, 1): bytes(2048)})
        module = read_pe(template)
        section = module.sections[module.resource_section]
        entries = [Entry(kind, name, 1033, data=data, rva=section.rva + 512 + index * 256)
                   for index, (kind, name, data) in enumerate(rows)]
        image = template[:section.offset] + resource_section(
            entries, section, module.resource_rva, [], {entry: entry.data for entry in entries}
        )
        digest = sha256(image).hexdigest()
        headers = tuple(b"P5STATENAMES" + bytes([version]) + bytes.fromhex(digest) for version in (1, 2, 3))
        sources = tuple((str(entry.type), str(entry.name), section.offset + entry.rva - section.rva,
                         len(entry.data), sha256(entry.data).hexdigest()) for entry in entries)
        payloads = tuple(row[2] for row in rows)
        with tempfile.TemporaryDirectory() as directory, patch.multiple(
            state_names, ORIGINAL_SHA256=digest, _HEADER=headers[0], _HEADER_V2=headers[1], _HEADER_V3=headers[2],
            _SOURCES=sources[:2], APPLICATION_STRING_SOURCES=sources[2:4], MOUSE_STATE_NAME_SOURCES=sources[4:],
        ):
            root = Path(directory)
            store = fixture_store(root)
            executable = root / "Petz 5.exe"
            executable.write_bytes(image)
            bundle = extract_state_name_resources(store)
            self.assertEqual(bundle, headers[2] + b"".join(payloads))
            extracted = native_state_name_sources(store)

            executable.unlink()
            portable = root / STATE_NAME_BUNDLE_FILE
            with patch.object(AssetStore, "pe", side_effect=AssertionError("Unexpected executable access")):
                for version, count in ((1, 2), (2, 4), (3, 6)):
                    packet_bytes = headers[version - 1] + b"".join(payloads[:count])
                    portable.write_bytes(packet_bytes)
                    packet = native_state_name_sources(store)
                    with self.subTest(version=version):
                        self.assertEqual((packet["format"], packet["source"], packet["sourceSha256"]),
                                         (f"petz-native-state-names-v{version}", "Petz 5.exe", digest))
                        self.assertEqual(decode_state_name_resources(packet_bytes), payloads[:2])
                        self.assertEqual([
                            (row["kind"], row["name"], row["language"], row["offset"], row["size"], row["sha256"],
                             base64.b64decode(row["encoded"], validate=True)) for row in packet["resources"]
                        ], [(*source[:2], "1033", *source[2:], payload)
                            for source, payload in zip(sources[:count], payloads[:count])])
                self.assertEqual(packet, extracted)

                for index in (0, 2, 4):
                    offset = len(headers[2]) + sum(map(len, payloads[:index]))
                    portable.write_bytes(bundle[:offset] + bytes([bundle[offset] ^ 1]) + bundle[offset + 1:])
                    kind, name = sources[index][:2]
                    with self.subTest(resource=name), self.assertRaisesRegex(AssetError, f"checksum mismatch: {kind}/{name}"):
                        native_state_name_sources(store)


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original state-name evidence")
class OriginalStateNameBundleTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.store = AssetStore(Path(os.environ["PETZ_GAME_DIR"]))
        cls.bundle = extract_state_name_resources(cls.store)

    def test_original_raw_nul_names_and_complete_resource_hashes(self):
        local, global_names = decode_state_name_resources(self.bundle)
        self.assertEqual((len(local), len(global_names), len(self.bundle)), (2249, 1125, 125034))
        self.assertEqual(sha256(local).hexdigest(),
                         "e223d20f75f8a62943ae24d4e8bbb40e3e2ad394dedf3f263fbe131eb0ed6511")
        self.assertEqual(sha256(global_names).hexdigest(),
                         "482f76d4ad375bfe7759eb227f867af4523aed17c50d62e326ae0a28fda3ad91")
        self.assertEqual(local.split(b"\0")[:2], [b"eCatState_NOTASTATE", b"eCatState_preStalking"])
        self.assertEqual(local.split(b"\0")[85:87], [b"eCatState_jumpInFunnel", b"eCatState_singASong"])
        self.assertEqual(local.split(b"\0")[101:], [b"eCatState_frozenStill", b"", b"\r\n"])
        self.assertEqual(global_names.split(b"\0")[:3],
                         [b"++++++++++eCatGS_NOTASTATE", b"++++++++++eCatGS_attacking", b"+++++++++eCatGS_hasVictim"])
        self.assertEqual(global_names.split(b"\0")[43:], [b"++++++++++eCatGS_frozen", b"", b""])

    def test_corruption_or_truncation_never_yields_a_partial_bundle(self):
        for offset in (0, 13, 45, 45 + 2249, len(self.bundle) - 1):
            modified = bytearray(self.bundle)
            modified[offset] ^= 1
            with self.subTest(offset=offset), self.assertRaises(AssetError):
                decode_state_name_resources(bytes(modified))
        for data in (self.bundle[:-1], self.bundle + b"\0"):
            with self.assertRaises(AssetError):
                decode_state_name_resources(data)

    def test_missing_duplicate_or_wrong_resource_metadata_is_rejected(self):
        pe = self.store.pe(self.store.root / "Petz 5.exe")
        selected = next(r for r in pe.resources if r.kind == "STBL" and r.name == "1000")
        variants = [
            [r for r in pe.resources if r is not selected],
            [*pe.resources, selected],
        ]
        for mutation in (dict(offset=selected.offset + 1), dict(size=selected.size - 1),
                         dict(language="0"), dict(name="1001"), dict(kind="STRING")):
            variants.append([replace(r, **mutation) if r is selected else r for r in pe.resources])
        for resources in variants:
            with self.subTest(resources=len(resources)):
                with patch.object(AssetStore, "pe", return_value=SimpleNamespace(data=pe.data, resources=resources)):
                    with self.assertRaisesRegex(AssetError, "identity mismatch"):
                        extract_state_name_resources(self.store)

    def test_imported_packet_needs_no_executable_and_preserves_exact_metadata(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / STATE_NAME_BUNDLE_FILE).write_bytes(self.bundle)
            with patch.object(AssetStore, "pe", side_effect=AssertionError("No executable access")):
                packet = native_state_name_sources(fixture_store(root))
            self.assertEqual(packet["format"], "petz-native-state-names-v3")
            self.assertEqual(packet["source"], "Petz 5.exe")
            self.assertEqual(packet["sourceSha256"],
                             "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
            self.assertEqual([(r["kind"], r["name"], r["language"], r["offset"], r["size"])
                              for r in packet["resources"][:2]],
                             [("STBL", "1000", "1033", 2487392, 2249), ("STBL", "3000", "1033", 2490096, 1125)])
            for resource, original in zip(packet["resources"], decode_state_name_resources(self.bundle)):
                decoded = base64.b64decode(resource["encoded"], validate=True)
                self.assertEqual(decoded, original)
                self.assertEqual(sha256(decoded).hexdigest(), resource["sha256"])

    def test_original_store_and_imported_bundle_produce_the_same_packet(self):
        packet = native_state_name_sources(self.store)
        self.assertEqual(tuple(base64.b64decode(r["encoded"]) for r in packet["resources"][:2]),
                         decode_state_name_resources(self.bundle))

    def test_full_string_inventory_matches_every_original_block_and_legacy_bundle_remains_valid(self):
        pe = self.store.pe(self.store.root / 'Petz 5.exe')
        original = [row for row in pe.resources if row.kind == '6']
        self.assertEqual(len(original), 97)
        self.assertEqual(sum(row.size for row in original), 120972)
        packet = native_state_name_sources(self.store)
        self.assertEqual(len(packet['resources']), 101)
        for row, expected in zip(packet['resources'][2:], APPLICATION_STRING_SOURCES):
            kind, name, offset, size, checksum = expected
            source = pe.get(kind, name)
            self.assertEqual(base64.b64decode(row['encoded']), source)
            self.assertEqual((row['offset'], row['size'], row['sha256']), (offset, size, checksum))
            self.assertEqual(sha256(source).hexdigest(), checksum)
        for row, expected in zip(packet['resources'][-2:], MOUSE_STATE_NAME_SOURCES):
            kind, name, offset, size, checksum = expected
            self.assertEqual(base64.b64decode(row['encoded']), pe.get(kind, name))
            self.assertEqual((row['offset'], row['size'], row['sha256']), (offset, size, checksum))
        previous = bytearray(self.bundle[:-643]); previous[12] = 2
        self.assertEqual(decode_state_name_resources(bytes(previous)), decode_state_name_resources(self.bundle))
        legacy = bytearray(self.bundle[:3419]); legacy[12] = 1
        self.assertEqual(decode_state_name_resources(bytes(legacy)), decode_state_name_resources(self.bundle))


if __name__ == "__main__":
    unittest.main()
