"""Read-only original-byte evidence for plan batch J and its Pet helper bodies."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile

PLANS = {  # id: (descriptor, execute, end, name, sha256)
    23: (0x5BEAB8, 0x558C10, 0x558D56, b"eatCapturedSprite", "841a4b22efac39822d55895a5de9ed8cb4a86430d86324da059dc651cd1b729a"),
    32: (0x5BEC48, 0x55B8B0, 0x55BAA5, b"goToOpenArea", "41f1b50489e3e4f87229aa6d87ba979bfda94b8aaa166b30f2be68ca44beb9cd"),
    35: (0x5BEC78, 0x55C240, 0x55C36C, b"groomCapturedSprite", "b237ae10b0c9616aa57d07cfe09bbd22fd18f6503eec1e8b78906e2f48f0a9a3"),
    36: (0x5BEC88, 0x55C3E0, 0x55C52E, b"guardSprites", "7012d14c3ecad477c5aecfec5e7cc813381ca9b94dd648e159b38299f581481c"),
    38: (0x5BECA8, 0x55C850, 0x55CB97, b"hideBehindSprite", "2bdcd4a84fa4f8fedb6ff7be7ad8efa7bda2d728e4116f820f9c05bbfa062e74"),
    39: (0x5BECB8, 0x55CC00, 0x55CD43, b"hoardSprites", "af22ad3e9c1a461f95cfd0bf42c3c12112b5efb99810fda386b406b5fe885a55"),
    44: (0x5BED08, 0x55E470, 0x55E53C, b"jumpToCeiling", "b87cda80a617824b68bc35bae875f397a2496f36d4a769afc409b21939ce0778"),
    68: (0x5BEE88, 0x5649A0, 0x564B80, b"potatoBug", "ecf8d3ec4a38968f9e06b5d00829e95ac0f4f8a3deff26bd6f20e97cfbf22e21"),
    71: (0x5BEEB8, 0x565640, 0x565813, b"reactToSound", "bfe38d2a623f225db58107aadb58261248308008b4e3853d3d5dbf5a6cc16054"),
    93: (0x5BF018, 0x56B430, 0x56B688, b"stealToy", "8835ffe57cefddbd81fdab407b85ece3ba017a4230454320bccfe9fd04807eef"),
}
MAPS = {
    35: (0x55C384, [0, 4, 4, 4, 1, 4, 4, 4, 2, 4, 4, 4, 3]),
    36: (0x55C544, [0, 4, 4, 4, 1, 4, 2, 4, 1, 4, 4, 4, 3]),
    68: (0x564B9C, [0, 5, 5, 5, 1, 5, 2, 5, 3, 5, 5, 5, 4]),
    71: (0x56582C, [0, 4, 4, 4, 1, 4, 4, 4, 2, 4, 3]),
    93: (0x56B6B8, [0, 1, 2, 10, 3, 10, 4, 5, 10, 10, 10, 10, 6, 10, 10, 7, 8, 10, 10, 10, 9]),
}
HELPERS = {  # Pet slot: (body, end, sha256, entered state or None)
    0x69C: (0x4F4370, 0x4F43DD, "98f88037c614f285b2577395e02e5f6a26e933a06c5fba25dad5348e1f59f2e3", 0x32),
    0x67C: (0x4F41A0, 0x4F41BA, "74bdee36374f227c0dc96c8bfc193a61a94e86b9b2b4100044237ab27fc562ed", 0x24),
    0x658: (0x4F3D70, 0x4F3E2A, "877de320a7e61027aa1ae62caa409c7402202afa6b1346a98060a70df2dd2caf", 0x13),
    0x704: (0x4F5500, 0x4F5569, "06dd8e56ed2128c376c655b92fe660aff0f958bfb97dbea6792a6e41e22f37ae", 0x39),
    0x750: (0x4F61A0, 0x4F6235, "c000d7cc0c3b9b8df78a231cb13b1edc8d5d202ce060bed44b0736d6321657a2", 0x41),
    0x6C4: (0x4F4A50, 0x4F4B15, "118e441588eca6ff6c91b0b991d9375825633d106f0730eadabb90afe1c7470a", None),
    0x40C: (0x4B8AD0, 0x4B8B3F, "5748ccd4141e7e6d231d60958eec2b091899e52f517ad47a603dfa221ac8a161", None),
    0x3C0: (0x4B7530, 0x4B754F, "63857b11f9a4e11ff4025818cf9337be789cc6634766537b303e6f7f1ba5cca5", None),
}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original plan batch J evidence")
class NativePlanBatchJEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Plan batch J evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_descriptors_names_and_bodies(self):
        for pid, (table, execute, end, name, digest) in PLANS.items():
            with self.subTest(plan=pid):
                self.assertEqual(self.dword(table + 4), execute)
                self.assertEqual(self.read(self.dword(0x651088 + (pid + 1) * 4), len(name) + 1), name + b"\0")
                self.assertEqual(sha256(self.read(execute, end - execute)).hexdigest(), digest)
        for pid, (address, expected) in MAPS.items():
            with self.subTest(map=pid):
                self.assertEqual(list(self.read(address, len(expected))), expected)

    def test_pet_helpers_and_their_state_entries(self):
        for slot, (body, end, digest, state) in HELPERS.items():
            with self.subTest(slot=hex(slot)):
                for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
                    self.assertEqual(self.dword(table + slot), body)
                self.assertEqual(sha256(self.read(body, end - body)).hexdigest(), digest)
                instructions = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(body, end - body), body)]
                if state is not None:
                    self.assertIn(("push", hex(state)), instructions)
                    self.assertIn(("call", "0x4d32f0"), instructions)
        # +750's phase statics are pi and pi/2, copied by 4f3820/4f3840.
        self.assertEqual(struct.unpack("<dd", self.read(0x5BDD10, 16)), (3.141592653589793, 1.5707963267948966))
        self.assertEqual(struct.unpack("<d", self.read(0x5AEE20, 8))[0], 0.75)
        self.assertEqual(struct.unpack("<d", self.read(0x5A9580, 8))[0], 2.2)

    def test_hoard_target_search_and_distance(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.dword(table + 0x940), 0x57FED0)
            self.assertEqual(self.dword(table + 0x944), 0x57FE10)
        self.assertEqual(sha256(self.read(0x57FED0, 0x580424 - 0x57FED0)).hexdigest(), "28f1c2cdcbba11ea3e37514715c4ec40a2d658b9e2fdce56b197eebb4b03f352")
        self.assertEqual(sha256(self.read(0x57FE10, 0x57FED0 - 0x57FE10)).hexdigest(), "3b5b2afd74e3036e1d61d7fd9c044ddb9f169a0b36ba18fb3c0b09f2daa6df0d")
        self.assertEqual(self.dword(0x5B7DA8), 150)
        body = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x57FED0, 0x580424 - 0x57FED0), 0x57FED0)]
        calls = [op for name, op in body if name == "call"]
        for callee in ("0x4e0950", "0x4c0c90", "0x41b990", "dword ptr [eax + 0x350]", "dword ptr [edx + 0x2b8]",
                       "dword ptr [eax + 0x35c]", "dword ptr [ebp + 0x318]", "dword ptr [ebp + 0x944]"):
            self.assertIn(callee, calls)
        for store in ("dword ptr [esp + 0x14], 0x1b", "dword ptr [esp + 0x10], 0x10", "dword ptr [esp + 0x14], 0x63", "dword ptr [esp + 0x20], 6"):
            self.assertIn(("mov", store), body)
        self.assertIn(("cmp", "eax, dword ptr [0x5b7da8]"), body)


if __name__ == "__main__":
    unittest.main()
