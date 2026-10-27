"""Read-only original-byte evidence for twenty small goal execute bodies."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile

# table: (execute, size, sha256, selected plan or None, name)
GOALS = {
    0x5BE240: (0x559CD0, 0x03, "1d10894625976bca9d8906f3ecf1e766b94e9219ec3bf1c30e02feea5e18e45a", None, "exploreOceanWaves"),
    0x5BE768: (0x559CD0, 0x03, "1d10894625976bca9d8906f3ecf1e766b94e9219ec3bf1c30e02feea5e18e45a", None, "postMating"),
    0x5BE290: (0x53BFB0, 0x36, "bf65c921ed3e0468f64a004ab4e6cb66ffcbeaeedd527ef178fe519188963a09", 21, "digUpSprite"),
    0x5BE2A4: (0x53BA40, 0x37, "0927129f755852b6457e09ce0d69cf9803f0385aa8443c9bc0334ea1dcad1708", 20, "defendToy"),
    0x5BE7F4: (0x548A40, 0x37, "4d178fa363d4bbcfaab7c995c850e40b75cadf26d87a2dd22ac74044e56420cb", 73, "rollOnGround"),
    0x5BE808: (0x548F80, 0x37, "cf3027abb4f6327c0c4d2950625551afc4f77f16738238c93980a9164b5c09d3", 74, "runAround"),
    0x5BE984: (0x54E5B0, 0x37, "a711600f9cc2debbc52ec51b73b4222fb4a3d7be1a1d9c210e544f5e0e7e106b", 95, "sunYourself"),
    0x5BE9FC: (0x550B00, 0x37, "a0f7374660d2efa5b1eae6fd7e4da80c7f6631744bf52d57544974363224852b", 108, "watchClouds"),
    0x5BE1DC: (0x53E6A0, 0x3C, "7d58ea355f511ae8afc36e52445564d22bbad57afaf8abe9f51e9b02e7364449", 33, "goToOpenFullscreenArea"),
    0x5BE844: (0x549D10, 0x3D, "3c5b000e2b0914efaf4ca4c655a2fbf23e2f20208ac70d88c0d7d9f1a2f39334", 77, "scarePet"),
    0x5BE22C: (0x53CFD0, 0x43, "ba8c902d42c6453670a979d88cfbf023f6bdeaacbb328d026a2e00053e0e8849", 28, "fierceInfant"),
    0x5BE90C: (0x54CB80, 0x43, "112b035bbe78acf9e90fa34cab3715ae537e5435d36b208cea6827598421a6f6", 88, "sprayed"),
    0x5BE8E4: (0x54C580, 0x30, "a7eb551a6c1722c77a931949e2f8b5d189aeab38639054ab345eab7fca491275", 85, "sniffSprite"),
    0x5BE9AC: (0x54F260, 0x30, "500e401a62525f3d15c715287839f95d73d2df6c840749a2c5d2e76b918d6d50", 94, "suckleSprite"),
    0x5BE650: (0x543270, 0x68, "2b1372bbd49ab56792c29d98b6f4ec6345846f786b629272906bc61bf4479024", 53, "metascript"),
    0x5BE718: (0x545080, 0x6E, "37795d9913dc243dc5ea2f56750d41b9500e45c0673c93d63fd29138cc70f501", 63, "painted"),
    0x5BE380: (0x538620, 0x40, "c05ad4fbf58e8f7a9bbf5b2191d4125287d76415756d18c9187431268f954c5b", 10, "carryPet"),
    0x5BE484: (0x53F350, 0x7B, "3753dffeea7ff9bb86fa7e71cffc5b2e3723926872c8b27ab5aaddf077f7ff14", 53, "greetNewSpecies"),
    0x5BE704: (0x544FA0, 0x8C, "8700e15722469db2233b21bb502ef1aa4891e81b6e0f626ead8f122b2efd945b", 62, "nurse"),
    0x5BE2F4: (0x53B1A0, 0x91, "5d891b5bbd23e8227d3bf20ec31a07d16d8fbf549cb7c42e1953585ce52c3964", 18, "climbWall"),
}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original small-goal evidence")
class NativeGoalBatchSmallEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Small-goal evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_tables_bind_pinned_execute_bodies_and_plans(self):
        for table, (execute, size, digest, plan, name) in GOALS.items():
            with self.subTest(name=name):
                self.assertEqual(self.dword(table + 4), execute)
                self.assertEqual(sha256(self.read(execute, size)).hexdigest(), digest)
                body = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(execute, size), execute)]
                self.assertEqual(body[-1], ("ret", "8"))
                if plan is not None:
                    self.assertTrue(any(op.endswith(f"+ 0x44], {hex(plan)}") for _, op in body), name)

    def test_goal_names_come_from_constructor_name_slots(self):
        text = next(s for s in self.pe.sections if s.Name.startswith(b".text"))
        base, data = 0x400000 + text.VirtualAddress, text.get_data()
        for table, (*_, name) in GOALS.items():
            index = data.find(b"\xc7\x06" + struct.pack("<I", table))
            window = data[index - 0x30:index]
            slot = struct.unpack("<I", window[window.rfind(b"\xa1") + 1:][:4])[0]
            self.assertTrue(self.read(self.dword(slot), 40).startswith(name.encode() + b"\0"), name)

    def test_special_bodies_keep_their_owner_and_manager_calls(self):
        calls = lambda execute, size: [i.op_str for i in self.disassembler.disasm(self.read(execute, size), execute) if i.mnemonic == "call"]
        self.assertEqual(calls(0x543270, 0x68), ["0x59430c", "dword ptr [edx + 0xc]"])
        self.assertEqual(calls(0x545080, 0x6E), ["0x59430c", "dword ptr [edx + 0x47c]"])
        self.assertEqual(calls(0x53F350, 0x7B), ["0x59430c", "dword ptr [edx + 0x3a0]"])
        self.assertEqual(calls(0x544FA0, 0x8C), ["0x59430c", "dword ptr [edx + 0xc]", "dword ptr [eax + 0x47c]"])
        self.assertEqual(calls(0x53B1A0, 0x91), ["0x59430c", "dword ptr [edx + 0xc]", "dword ptr [eax + 0x14]"])
        self.assertEqual(self.read(0x53F395, 5), b"\x68\x9a\x02\x00\x00")


if __name__ == "__main__":
    unittest.main()
