"""Read-only original-byte evidence for goal batch 2 execute bodies."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile

# (descriptor table, execute start, pinned byte range, sha256). Ranges start at
# the execute body and may run a few bytes into the following function.
BODIES = (
    (0x5be2cc, 0x53B5B0, 167, "16e5a83a96265db675a0690d051be9055ababeee5b0a681db7aae011e8af349a"),
    (0x5be664, 0x5435B0, 180, "1d70e9f299c3ed90f1990ce6648b36fe70e5a55a9d14962b9bf49ce18e693ee4"),
    (0x5be59c, 0x542010, 181, "71d1c711a46c284503c4020f21145ec875dc76179f8a9a4cfbb13a484b788c0f"),
    (0x5be678, 0x543940, 184, "ecb82f857f5a601ef74acae082f19de43d0fdb09b681de73fea083486e7b63aa"),
    (0x5be6dc, 0x544B40, 186, "a00c356823134dfc32a6cb5c00822db69ce7a14052e9a4928b976802d8b1eba4"),
    (0x5be880, 0x54AB50, 187, "39c32eaf0a660825f1e855caab8011a67bacda620cdac37569841b40641f5d03"),
    (0x5be7e0, 0x5485C0, 188, "c29e951dea9247f1a5542d7bb852917b7cce0419faf56334199f62152d6ed4f5"),
    (0x5be740, 0x545990, 213, "f243551d2b95068179e727c40b3cf016ac70b3bd6acf7bf348164c21dc86cd5a"),
    (0x5be3a8, 0x537C70, 217, "f996d1525dbded726f744e1f46c502c847442c596ae0d45b7956ebed483db935"),
    (0x5be448, 0x5364A0, 248, "de597578007e6a9e63c08ee01dde7ce15464dde58f65cf4da0787318a2c417e7"),
    (0x5be7cc, 0x547E30, 259, "a2c989e2858287a5099cbcf2ae0495edac75a4aee2954805045226325c1cab64"),
    (0x5be77c, 0x546B40, 263, "07612d29a7873e4e9ab9b886f846d2ba4c8a43a068b6350fea04ee25b9e3f147"),
    (0x5be6c8, 0x5448B0, 267, "57bb34561aeda70aa6dbcb79a5cfd51a577cea21f4d8c5e33e1a3789c969f041"),
    (0x5bea10, 0x551290, 279, "27d7c5fe736dc36510587bbfdc6ad1b1204ddabcd50adadaa04d9427ece67c95"),
    (0x5be45c, 0x53E730, 282, "b4373ae29ad18023fb0a6fd4632781b0d1836cb8ffea85d7cfec42454ba4be33"),
    (0x5be920, 0x54D1C0, 311, "4c5be696c88761d0f660f916a5b593c2bfc2d3a06f7fb5f0b49652149169d31d"),
    (0x5be998, 0x54EA30, 316, "038a2281f3cb5164f932e1659e8ca4654a3875548818412590fd41b482262ed4"),
    (0x5be68c, 0x543A20, 318, "1973e056e1675ce6136bd338bbc400fd9b0318797a3dd6852e4e74d9b94638fc"),
)
NAMES = {0x5BE2CC: "comfortPet", 0x5BE664: "mothering", 0x5BE59C: "jumpThroughHoop", 0x5BE678: "motheringGroom",
         0x5BE6DC: "nipAtPet", 0x5BE880: "sinkDrink", 0x5BE7E0: "rideOnSprite", 0x5BE740: "playFetch",
         0x5BE3A8: "bringToyInShame", 0x5BE448: "actNeglected", 0x5BE7CC: "reactToYesNo", 0x5BE77C: "propUsed",
         0x5BE6C8: "newbornWriggle", 0x5BEA10: "watchObject", 0x5BE45C: "goToSprite", 0x5BE920: "spraySprite",
         0x5BE998: "switchSprite", 0x5BE68C: "mountSprite"}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original goal batch 2 evidence")
class NativeGoalBatch2EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Goal batch 2 evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def test_descriptors_bind_the_pinned_bodies(self):
        for table, start, size, digest in BODIES:
            with self.subTest(goal=NAMES[table]):
                self.assertEqual(struct.unpack("<I", self.read(table + 4, 4))[0], start)
                self.assertEqual(sha256(self.read(start, size)).hexdigest(), digest)

    def test_constructors_name_each_goal(self):
        text = next(s for s in self.pe.sections if s.Name.startswith(b".text"))
        data, base = text.get_data(), 0x400000 + text.VirtualAddress
        for table, name in NAMES.items():
            at = data.find(b"\xc7\x06" + struct.pack("<I", table))
            window = [i for i in self.disassembler.disasm(data[at - 0x20:at], base + at - 0x20)]
            slot = next(int(i.op_str.split("[")[1].rstrip("]"), 16) for i in window if i.mnemonic == "mov" and i.op_str.startswith("eax, dword ptr [0x"))
            pointer = struct.unpack("<I", self.read(slot, 4))[0]
            with self.subTest(goal=name):
                self.assertEqual(self.read(pointer, len(name) + 1), name.encode() + b"\0")

    def test_helpers_used_by_the_batch(self):
        self.assertEqual(self.read(0x575010, 3), bytes.fromhex("33c0c3"))  # newborn age bound: xor eax,eax; ret
        for slot, body in ((0x808, 0x5516F0), (0x3BC, 0x4B7510), (0x920, 0x57F9B0), (0x33C, 0x4B5F20), (0x6C0, 0x4F4A30)):
            for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
                self.assertEqual(struct.unpack("<I", self.read(table + slot, 4))[0], body)


if __name__ == "__main__":
    unittest.main()
