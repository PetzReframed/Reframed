"""BHD/BDT ballz animations -> animations/<NAME>.bhd|.bdt, byte for byte."""
import os
from pathlib import Path
import struct
import tempfile
import unittest

from server.petz.assets import AssetError, AssetStore
from tests.petz.asset_kind_roundtrip import SKIP, round_trip, summary
from tests.petz.fixtures.resource_pe import resource_pe
from tools.petz.assets.kinds import Entry, animations, roundtrip


class AnimationsTests(unittest.TestCase):
    def test_authored_species_orientation_reads_signed_channels_in_directory_order(self):
        # One entry in animation zero, then three in animation one. The second
        # frame is first and last in animation one, as in a looping sequence.
        directory = bytearray(48)
        struct.pack_into("<4H", directory, 0, 48, 0, 15, 2)
        struct.pack_into("<5H", directory, 38, 15, 27, 2, 1, 4)
        directory += struct.pack("<4I", 6, 42, 6, 42)

        def frame(first, second):
            point = struct.pack("<3h", 11, -23, 45)
            return bytes(14) + point + first + point + second + bytes(2)

        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            resources = root / "Resource"
            for file in ("Catz/Ink.cat", "Dogz/Fern.dog", "Area/Desk.env"):
                path = resources / file
                path.parent.mkdir(parents=True)
                path.touch()
            common = bytes.fromhex("ff 02 80 fe")
            cases = [
                ("cat", "Ink", "Catz 5 Rez.dll", bytes.fromhex("80 7f ff ea"), [-128, 127, -1], 234),
                ("dog", "Fern", "Dogz 5 Rez.dll", bytes.fromhex("7f 80 00 91"), [127, -128, 0], 145),
            ]
            for species, name, container, special, signed, tail in cases:
                frames = frame(bytes(4), common) + frame(bytes.fromhex("01 02 03 04"), special)
                data = struct.pack("<IH", 6 + len(frames), 15) + frames
                idle = frame(bytes(4), bytes.fromhex("01 01 01 00"))
                pe, _ = resource_pe({("BHD", species.upper()): bytes(directory),
                                     ("BDT", species.upper() + "0"): struct.pack("<IH", 6 + len(idle), 15) + idle,
                                     ("BDT", species.upper() + "1"): data})
                (resources / container).write_bytes(pe)
            store = AssetStore(root)
            self.addCleanup(AssetStore.pe.cache_clear)
            for species, name, container, _, signed, tail in cases:
                with self.subTest(species=species):
                    key = next(key for key, (kind, _) in store.breeds.items() if kind == species)
                    result = store.orientation(key, 1, 1)
                    self.assertEqual(store.orientation(key, 0, 1)["rotations"], [[1, 1, 1]])
                    self.assertEqual((result["breed"], result["animationCount"], result["ball"]), (name, 2, 1))
                    self.assertEqual(result["rotations"], [signed, [-1, 2, -128], signed])
                    self.assertEqual(result["trailingBytes"], [tail, 254, tail])
                    self.assertEqual(result["source"], {"container": container, "resource": species.upper() + "1",
                                                        "pointStride": 10, "rotationOffset": 6})
                    for animation, ball in ((-1, 0), (2, 0), (1, -1), (1, 2), (True, 0), (1, 1.0)):
                        with self.assertRaises(AssetError):
                            store.orientation(key, animation, ball)

    def test_files_carry_the_game_names_and_exact_bytes(self):
        entries = [Entry("BHD", "CAT", 1033, 0, b"\x66\x0c\x0e\x00\x0f\x00"),
                   Entry("BDT", "CAT0", 1033, 0, b"\x02\x39\x00\x00\x0f\x00")]
        for entry in entries:
            entry.module_entries = entries
        files = animations.to_files(entries)
        self.assertEqual(sorted(files), ["animations/CAT.bhd", "animations/CAT0.bdt"])
        self.assertEqual([files[entry.file] for entry in entries], [entry.data for entry in entries])
        self.assertEqual(roundtrip(animations, entries), [])


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), SKIP)
class OriginalAnimationsTests(unittest.TestCase):
    def test_every_resource_round_trips(self):
        rows, failures = round_trip(animations)
        print(summary(animations, rows))
        self.assertEqual(failures, [])
        self.assertEqual(sum(count for _, _, count, _ in rows), 2012)
