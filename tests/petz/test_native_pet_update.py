"""Read-only original evidence for per-pet scheduling and state dispatch."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original actor evidence")
class NativePetUpdateEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Actor update evidence requires the verified original executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_original_actor_and_state_bodies(self):
        for address, size, digest in (
            (0x4D2D90, 1284, "5da35d57ed58df97f2a9e4e50d22f9a40c8f8215375b4d5e0fe8c66ba32e12c8"),
            (0x4A7670, 122, "d8467457b1ad18df258dc551ae068ac71c4d981c47a0f166277daaebe3ed1376"),
            (0x48FD00, 14, "b2f3464f308a615bed2dbade0b68085585731b5f26ede002e7bcf4185f864b11"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_all_pet_update_interfaces_use_adjusted_receiver_and_distinct_phases(self):
        for table in (0x5B7DF4, 0x5B888C, 0x5B92A4):
            self.assertEqual(struct.unpack("<3I", self.read(table, 12)),
                             (0x4D2860, 0x4A7500, 0x4D2D90))
        self.assertEqual(self.read(0x4D2DB6, 13), bytes.fromhex("8db7d0cbffff8bcee8ade4ffff"))

    def test_input_events_and_manager_order_are_not_a_direct_animation_tick(self):
        self.assertEqual(self.read(0x4D315B, 70), bytes.fromhex(
            "8b168bceff92f40400008b068bceff900c0500008b168bceff92fc050000"
            "8b068bceff90000500008b168bceff92040500008b068bceff90fc040000"
            "8b168bceff9294070000"))
        self.assertEqual(self.read(0x4D31AC, 37), bytes.fromhex(
            "8b8f200900008b11ff52148b8f180900008b01ff50108b97d00800008d8fd0080000ff5210"))

    def test_state_update_forwards_exit_then_entry_byte_and_native_empty_sound_is_real(self):
        self.assertEqual(self.read(0x48FD00, 14), bytes.fromhex("8a51418b01528a514052ff5004c3"))
        for table in (0x5B88C0, 0x5B92D8):
            self.assertEqual(struct.unpack("<I", self.read(table + 0x2BC, 4))[0], 0x405CE0)
        self.assertEqual(self.read(0x405CE0, 1), b"\xc3")

    def test_emotion_manager_constructor_storage_and_update_slot(self):
        self.assertEqual(self.read(0x4D11C3, 15), bytes.fromhex("e8f8e00200eb0233c08986543d0000"))
        self.assertEqual(self.read(0x4D31A1, 11), bytes.fromhex("8b8f240900008b01ff5008"))
        self.assertEqual(struct.unpack("<I", self.read(0x5BE078 + 8, 4))[0], 0x4FF4C0)
