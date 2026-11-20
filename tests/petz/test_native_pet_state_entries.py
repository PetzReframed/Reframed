"""Read-only original-byte evidence for how the last four undispatched pet states
can be entered.

Pet states are entered only through PetSprite::NewState (4d32f0, export 5591),
which calls the embedded state machine's +14. The scans below cover every
NewState call in Petz 5.exe and in all 392 area, breed, toy and clothes modules,
plus the Pet virtuals that wrap each state.

- State 29 StateLeanOnLedge (5bdfec, execute 4fdaa0..4fdcdb) is reachable: Pet
  +6b0 LeanOnLedge2 (4f48b0) enters it, and Plan CaptureSprite (554e7e) and Plan
  PickUpSprite (563372) call +6b0. It is ported in
  web/petz/native-pet-state-lean-on-ledge.js.
- State 27 StateRegrabSprite (5bdfcc, 4fd380) is entered only by Pet +6f0
  RegrabSprite1 (4f51d0), and nothing calls +6f0.
- State 70 StateSniffer (5bdecc, 4fabd0) has no NewState(0x46) anywhere.
- State 85 StateFailSafeState (5be118, 5051f0) is entered only by Pet +904
  FailSafe (57e550). Its one caller is PetModule::DoDrawFrame's catch handler
  (4f3612), for error 7: a .bdt frame-group load that failed.
"""

from hashlib import sha256
import glob
import os
from pathlib import Path
import re
import struct
import unittest

import capstone
import pefile

PET_TABLES = (0x5B7E28, 0x5B88C0, 0x5B92D8)
NEW_STATE = 0x4D32F0
# NewState call sites whose argument is computed. neg/sbb/add gives base or base-1
# (83/82, 77/76, 74/73, 74/73); the two compares pass only 75 and 78.
COMPUTED = {0x4F3F44: "add eax, 0x53", 0x4F4C04: "add eax, 0x4d", 0x4F5A64: "add eax, 0x4a",
            0x52F49D: "add ecx, 0x4a", 0x582148: "cmp eax, 0x4b", 0x52EFAD: "cmp edi, 0x4e",
            0x521771: None}  # State 43: the +528 next state (524460 writes 0x2c or 0x2f) or 0
UNDISPATCHED = {27: (0x5BDFCC, 0x4FD380, b".?AVStateRegrabSprite@@"),
                29: (0x5BDFEC, 0x4FDAA0, b".?AVStateLeanOnLedge@@"),
                70: (0x5BDECC, 0x4FABD0, b".?AVStateSniffer@@"),
                85: (0x5BE118, 0x5051F0, b".?AVStateFailSafeState@@")}
# Exports a module would need to enter one of the four states.
ORDINALS = {5591: "NewState", 5807: "RegrabSprite1", 5385: "LeanOnLedge2", 3878: "FailSafe", 2764: "BaseNewState"}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original state entry evidence")
class NativePetStateEntryEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(os.environ["PETZ_GAME_DIR"])
        data = (cls.game / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("State entry evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.image = cls.pe.get_memory_mapped_image()
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        cls.code = [(s.VirtualAddress, s.VirtualAddress + s.Misc_VirtualSize)
                    for s in cls.pe.sections if s.Characteristics & 0x20000000]

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def body(self, start, end):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(start, end - start), start)]

    def digest(self, start, end):
        return sha256(self.read(start, end - start)).hexdigest()

    def rtti_name(self, table):
        descriptor = self.dword(self.dword(table - 4) + 12)
        return self.read(descriptor + 8, 40).split(b"\0")[0]

    def relative_calls(self, targets):
        """Every E8/E9 rel32 in the exe's code that lands on one of targets."""
        found = []
        for start, end in self.code:
            for match in re.finditer(b"[\xe8\xe9]", self.image[start:end - 4], re.S):
                at = start + match.start()
                target = (at + 0x400005 + struct.unpack("<i", self.image[at + 1:at + 5])[0]) & 0xFFFFFFFF
                if target in targets:
                    found.append((at + 0x400000, target))
        return found

    def displacement_uses(self, image, base, code, displacement):
        """Instructions in code that use [reg + displacement] with a 32-bit displacement."""
        found = []
        for start, end in code:
            data = image[start:end]
            for match in re.finditer(re.escape(struct.pack("<I", displacement)), data):
                for back in (2, 3):
                    item = next(self.disassembler.disasm(data[match.start() - back:match.start() + 8],
                                                         base + start + match.start() - back), None)
                    if item and item.size == back + 4 and f"+ {hex(displacement)}]" in item.op_str:
                        found.append((item.address, item.mnemonic, item.op_str))
        return found

    def test_descriptors_and_bodies(self):
        for state, (table, execute, name) in UNDISPATCHED.items():
            with self.subTest(state=state):
                self.assertEqual(self.dword(table + 4), execute)
                self.assertEqual(self.rtti_name(table), name)
        for start, end, digest in ((0x4FDAA0, 0x4FDCDC, "1cc59ed710ed81fc4492d24c6ef9dc4fe88f0822c9f4b544e47f0eaf9aa8094b"),
                                   (0x4FD380, 0x4FD451, "d91c87898f0a47d619b55aa95a412b25306d8a140261fa0ff92ad02b326d8242"),
                                   (0x4FABD0, 0x4FAD50, "9818512c386a7933468ec0e83b3c0a980f46b40c029aafc2693883436f202a52"),
                                   (0x5051F0, 0x505278, "a023a74d01d7c501ffdd20d7a0e12842c15f441993d5b38f77fbc4595d372350")):
            self.assertEqual(self.digest(start, end), digest, hex(start))
        # Each constructor registers State(id, 'DEF '), and only the registry builder 5177b0 calls it.
        for ctor, state in ((0x4FD2E0, 0x1B), (0x4FDA00, 0x1D), (0x4FAB30, 0x46), (0x505150, 0x55)):
            self.assertEqual(self.body(ctor, ctor + 0xF)[1:4], [("push", "0x44454620"), ("mov", "esi, ecx"), ("push", hex(state))])
        self.assertEqual(sorted(self.relative_calls({0x4FD2E0, 0x4FDA00, 0x4FAB30, 0x505150})),
                         [(0x518520, 0x4FD2E0), (0x518572, 0x4FDA00), (0x518C03, 0x4FAB30), (0x518E6A, 0x505150)])

    def test_state29_lean_on_ledge_body(self):
        body = self.body(0x4FDAA0, 0x4FDCDC)
        self.assertEqual(body[-1], ("ret", "0xc"))
        self.assertEqual([op for name, op in body if name == "call"], [
            "0x59430c", "dword ptr [edx + 0x3ac]", "dword ptr [eax + 0x8c4]", "dword ptr [edx + 0x4a0]", "0x47e620",
            "dword ptr [edi + 0xe8]", "dword ptr [edi + 0x38c]", "dword ptr [edi + 0xe8]", "dword ptr [edi + 0x394]",
            "dword ptr [edx + 0x274]", "dword ptr [edi + 0xe8]", "dword ptr [edi + 0xf8]", "dword ptr [edx + 0x328]",
            "dword ptr [edx + 0x3ac]", "dword ptr [edx + 0x8c4]", "dword ptr [eax + 0x5c]", "edi", "edi",
            "dword ptr [edx + 0x8c4]", "dword ptr [eax + 0x8c4]", "dword ptr [edx + 0x4a0]", "dword ptr [edx + 0x5c]"])
        # Actions 0x355 (entry), 0x63f (reached), 0x63e and 0x63d; mouth ball 3 within 0x46.
        for item in [("push", "0x355"), ("push", "0x63f"), ("push", "0x63e"), ("push", "0x63d"), ("push", "0x46"),
                     ("push", "2"), ("lea", "edi, [eax - 0xa]"), ("lea", "ebx, [eax + 0xa]"), ("lea", "ebp, [eax - 0x1e]"),
                     ("add", "eax, 0x46"), ("cmp", "edx, 0x50"), ("add", "ebx, 3"), ("push", "4")]:
            self.assertIn(item, body)
        # LeanOnLedge2 links the target into +4b10, resets the script stack (+84(0, 5)) and enters State 29.
        self.assertEqual(self.digest(0x4F48B0, 0x4F491D), "6480ede79b8ab71e2487c34e49ce6bf1bfb0a3a5ac02bac74c2b7f9962cf5580")
        self.assertEqual(self.body(0x4F48B0, 0x4F491D)[-6:-3], [("push", "0x1d"), ("mov", "ecx, esi"), ("call", hex(NEW_STATE))])

    def test_new_state_call_sites(self):
        calls = self.relative_calls({NEW_STATE})
        self.assertEqual(len(calls), 131)
        immediate, computed = {}, {}
        for at, _ in calls:
            # Decode the longest run that lands on the call; the argument is its last push.
            for back in range(96, 1, -1):
                items = list(self.disassembler.disasm(self.read(at - back, back + 5), at - back))
                if items and items[-1].address == at:
                    break
            push = next(i for i in reversed(items[-14:-1]) if i.mnemonic == "push")
            if push.op_str.startswith(("0x", "1", "2", "3", "4", "5", "6", "7", "8", "9")):
                immediate.setdefault(int(push.op_str, 0), []).append(at)
            else:
                computed[at] = [f"{i.mnemonic} {i.op_str}" for i in items[-14:-1]]
        self.assertEqual(set(computed), set(COMPUTED))
        self.assertEqual(immediate[0x1B], [0x4F5233])   # RegrabSprite1 only
        self.assertEqual(immediate[0x1D], [0x4F4913])   # LeanOnLedge2 only
        self.assertEqual(immediate[0x55], [0x57E5AE])   # FailSafe only
        self.assertNotIn(0x46, immediate)
        for at, operation in COMPUTED.items():
            if operation:
                self.assertIn(operation, computed[at])
        # State 43's next state comes from Pet +528 (524460 in every Pet table): 0x2c, 0x2f, or the 0 it starts as.
        for table in PET_TABLES:
            self.assertEqual(self.dword(table + 0x528), 0x524460)
        self.assertEqual(sorted({op for name, op in self.body(0x524460, 0x52454E) if name == "mov" and op.startswith("dword ptr [ecx], ")}),
                         ["dword ptr [ecx], 0x2c", "dword ptr [ecx], 0x2f"])
        self.assertIn(("mov", "dword ptr [esp + 8], 0"), self.body(0x5215E0, 0x521610))
        # Only the two NewState wrappers call the state machine's +14 (lea ecx, [reg + 0x3d00]; call [reg + 0x14]).
        sites = [m.start() for start, end in self.code
                 for m in re.finditer(b"\x8d[\x88-\x8f]\x00\x3d\x00\x00.{0,3}\xff[\x50-\x57]\x14", self.image[start:end], re.S)]
        self.assertEqual(len(sites), 2)

    def test_wrapper_virtual_callers(self):
        for table in PET_TABLES:
            self.assertEqual([self.dword(table + slot) for slot in (0x6F0, 0x6B0, 0x904)], [0x4F51D0, 0x4F48B0, 0x57E550])
        uses = {slot: [use for use in self.displacement_uses(self.image, 0x400000, self.code, slot) if use[1] in ("call", "jmp")]
                for slot in (0x6F0, 0x6B0, 0x904)}
        self.assertEqual(uses[0x6F0], [])
        self.assertEqual(uses[0x6B0], [(0x554E7E, "call", "dword ptr [edx + 0x6b0]"), (0x563372, "call", "dword ptr [edx + 0x6b0]")])
        self.assertEqual(uses[0x904], [(0x4F3720, "call", "dword ptr [edx + 0x904]")])
        self.assertEqual(self.relative_calls({0x4F51D0, 0x4F48B0, 0x57E550}), [])
        # 554e7e is Plan CaptureSprite phase 44 and 563372 Plan PickUpSprite phase 44; both pass the plan's +c0 ledge and its target.
        self.assertEqual(self.dword(0x5BEB98 + 4), 0x554AC0)

    def test_fail_safe_only_from_frame_error_catch(self):
        # FailSafe: +918 and GoalManager +2c(0). Outside the pet-door States 14 and 15 it resets the
        # frame (4512b0), drops with +3a0(-1, 666), calls the machine's +1c and enters State 85;
        # in them it clears the +3b7c link, sets +3b8c to -1 and calls +3a4.
        self.assertEqual(self.digest(0x57E550, 0x57E5FE), "707ae3a031f54445ed6ea80b36bce9a9eef3c58ca2a0bd13ae1d191cc6f6de91")
        body = self.body(0x57E550, 0x57E5FE)
        self.assertEqual(body[body.index(("push", "0x55")):][:3], [("push", "0x55"), ("mov", "ecx, esi"), ("call", hex(NEW_STATE))])
        for item in [("cmp", "eax, 0xe"), ("cmp", "eax, 0xf"), ("call", "0x4512b0"), ("push", "0x29a"),
                     ("call", "dword ptr [eax + 0x1c]"), ("call", "dword ptr [eax + 0x3a4]")]:
            self.assertIn(item, body)
        catch = self.body(0x4F3612, 0x4F3756)
        self.assertEqual(catch[0], ("cmp", "dword ptr [0x6696c0], 7"))
        # The pet whose ballz data (+3080) failed to load (6631c0) gets FailSafe, then the error clears.
        for item in [("mov", "esi, dword ptr [0x6631c0]"), ("cmp", "esi, dword ptr [edi + 0x3080]"),
                     ("call", "dword ptr [edx + 0x904]"), ("mov", "dword ptr [0x6631c0], ebx"), ("mov", "dword ptr [0x6696c0], ebx")]:
            self.assertIn(item, catch)
        # 6631c0 is set only by the raw frame cache's .bdt load catch (4524a0); 452080 and the catch clear it.
        stores = []
        for start, end in self.code:
            for match in re.finditer(re.escape(struct.pack("<I", 0x6631C0)), self.image[start:end]):
                for back in (1, 2):
                    at = start + match.start() - back
                    item = next(self.disassembler.disasm(self.image[at:at + 10], at + 0x400000), None)
                    if item and item.op_str.startswith("dword ptr [0x6631c0], "):
                        stores.append(item.address)
        self.assertEqual(sorted(set(stores)), [0x452080, 0x4524A0, 0x4F372B])

    def test_modules_never_enter_the_four_states(self):
        names = {s.ordinal: (s.name or b"").decode() for s in self.pe.DIRECTORY_ENTRY_EXPORT.symbols}
        state_exports = {o for o, n in names.items()
                         if re.search(r"State(RegrabSprite|LeanOnLedge|Sniffer|FailSafeState)@@", n)}
        self.assertEqual(len(state_exports), 24)
        register = next(o for o, n in names.items() if n.startswith("?RegisterState@SBehaviorRegistry@@"))
        state_ctor = next(o for o, n in names.items() if n == "??0State@@QAE@FK@Z")
        modules = []
        for folder, pattern in (("Area", "*.env"), ("Catz", "*.cat"), ("Dogz", "*.dog"), ("Toyz", "*.toy"), ("Clothes", "*")):
            modules += sorted(glob.glob(str(self.game / "Resource" / folder / pattern)))
        self.assertEqual(len(modules), 392)
        callers, arguments, tags = [], set(), set()
        for path in modules:
            module = pefile.PE(path, fast_load=True)
            module.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY["IMAGE_DIRECTORY_ENTRY_IMPORT"]])
            image, base = module.get_memory_mapped_image(), module.OPTIONAL_HEADER.ImageBase
            code = [(s.VirtualAddress, s.VirtualAddress + s.Misc_VirtualSize) for s in module.sections if s.Characteristics & 0x20000000]
            imports = {imp.address: imp.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for imp in d.imports if imp.ordinal}
            name = Path(path).name
            self.assertFalse(state_exports & set(imports.values()), name)
            for slot in (0x6F0, 0x6B0, 0x904):
                self.assertEqual([u for u in self.displacement_uses(image, base, code, slot) if u[1] in ("call", "jmp")], [], name)
            new_state = None
            for iat, ordinal in imports.items():
                if ordinal not in ORDINALS:
                    continue
                pointer = struct.pack("<I", iat)
                calls = [m.start() for start, end in code for m in re.finditer(b"\xff\x15" + re.escape(pointer), image[start:end])]
                thunk = image.find(b"\xff\x25" + pointer)
                rel = [m.start() for start, end in code for m in re.finditer(b"[\xe8\xe9]", image[start:end - 4], re.S)
                       if start + m.start() + 5 + struct.unpack("<i", image[start + m.start() + 1:start + m.start() + 5])[0] == thunk]
                self.assertEqual(rel, [], name)
                if ordinal == 5591:
                    new_state = iat
                else:
                    # Breed modules only list the wrapper in a vtable: one data reference, never called.
                    self.assertEqual(calls, [], name)
                    self.assertEqual(len(re.findall(re.escape(struct.pack("<I", thunk + base)), image)), 1, name)
            if new_state is None:
                continue
            callers.append(name)
            items = [i for start, end in code for i in self.disassembler.disasm(image[start:end], base + start)]
            fields = set()
            for k, item in enumerate(items):
                if item.mnemonic != "call":
                    continue
                if item.op_str == f"dword ptr [{hex(new_state)}]":
                    # push reg; the reg holds 1, 0x19, or a field loaded just before.
                    p = next(j for j in range(k - 1, k - 4, -1) if items[j].mnemonic == "push")
                    source = next(i for i in reversed(items[p - 3:p]) if i.mnemonic == "mov" and i.op_str.startswith(items[p].op_str + ","))
                    value = source.op_str.split(", ", 1)[1]
                    if value.startswith("dword ptr"):
                        fields.add(int(value.split("+ ")[1].rstrip("]"), 16))
                    else:
                        arguments.add(int(value, 16))
                if imports.get(int(item.op_str[11:-1], 16) if item.op_str.startswith("dword ptr [0x") else 0) == state_ctor:
                    # A module's own state: State(tag, 'DEF '), the tag pushed or read from .data.
                    window = items[k - 6:k]
                    self.assertIn("push 0x44454620", [f"{i.mnemonic} {i.op_str}" for i in window], name)
                    source = [i for i in window if (i.mnemonic == "push" and i.op_str.startswith("0x61"))
                              or (i.mnemonic == "mov" and i.op_str.startswith(("ax, word ptr [0x", "dx, word ptr [0x")))][-1]
                    if source.mnemonic == "push":
                        tags.add(int(source.op_str, 16))
                    else:
                        at = int(source.op_str.split("[")[1].rstrip("]"), 16) - base
                        tags.add(struct.unpack("<H", image[at:at + 2])[0])
            # Every dword store to those fields takes RegisterState's result; byte stores write bl (0 or 1).
            register_iat = next(a for a, o in imports.items() if o == register)
            for k, item in enumerate(items):
                if item.mnemonic == "mov" and any(f"+ {hex(field)}]," in item.op_str for field in fields):
                    if item.op_str.startswith("byte ptr"):
                        self.assertTrue(item.op_str.endswith(", bl"), (name, hex(item.address)))
                    elif item.op_str.startswith("dword ptr"):
                        self.assertIn(f"call dword ptr [{hex(register_iat)}]", [f"{i.mnemonic} {i.op_str}" for i in items[k - 4:k]],
                                      (name, hex(item.address)))
            self.assertTrue(fields <= {0x3C64, 0x3C6C, 0x4BE0}, name)
        self.assertEqual(callers, ["Snow Scene.env", "Pig.dog", "Catz Plush.toy", "Enchanted Box.toy", "Haunted Box.toy",
                                   "Music Box.toy", "Sled.toy"])
        self.assertEqual(arguments, {1, 0x19})
        # 25000+ tags past the built-in inline ones (25003..25012), so RegisterState appends new ids after the 86.
        self.assertEqual(sorted(tags), [0x61FD, 0x61FE, 0x6200, 0x6201, 0x6202])

if __name__ == "__main__":
    unittest.main()
