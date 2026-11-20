"""Original-code evidence for the Catz, Dogz and Parrot Plush modules (web/petz/native-toy-plush.js, native-plush-behavior.js)."""
import os
import re
import struct
import unittest

import capstone
from pathlib import Path

IMAGE = 0x10000000
EXE = 0x400000
# name: (size, head, root/Host/member/head tables, vbtables, XDownload table, filmstrip prefix)
LAYOUTS = {
    "Catz Plush": (0x3CB4, 0x3CA8, [0x5568, 0x5534, 0x5524, 0x5514], [0x585C, 0x5854], 0x58DC, "Sprite_Chew_C1"),
    "Dogz Plush": (0x3CAC, 0x3CA0, [0x4548, 0x4514, 0x4504, 0x44F4], [0x483C, 0x4834], 0x48A4, "Sprite_Chew_D1"),
    "Parrot Plush": (0x3CAC, 0x3CA0, [0x4548, 0x4514, 0x4504, 0x44F4], [0x483C, 0x4834], 0x48A4, "Sprite_Chew_P1"),
}
# name: (adjective 2, adjective 6, goal code, goal name, plan code, plan name, goal/plan/state tables,
#        countdown table, filmstrip groups, script stem, first-field offset after +3c68)
MODULES = {
    "Catz Plush": (38, 8, 0x4E8F, "catPlushToy_behavior", 0x6E, "catPlushToy_plan", (0x5868, 0x5894, 0x5884),
                   (0x54D8, [50, 30, 35, 35, 20, 20]), (0x7144, ["ChewA", "ChewB", "ChewC"]), "c1"),
    "Dogz Plush": (39, 9, 0x4E90, "dogPlushToy_behavior", 0x6F, "DogPlushToy_plan", (0x4848, 0x4864, None),
                   (0x44B8, [65, 20, 35, 45, 15, 45]), (0x6144, ["ChewA", "ChewB", "ChewC"]), "d1"),
    "Parrot Plush": (71, 5, 0x4E95, "parrotPlushToy_behavior", 0x72, "parrotPlushToy_plan", (0x4848, 0x4864, None),
                     (0x44B8, [50, 50, 55, 25, 25, 50]),
                     (0x6144, ["DroppedA", "BlinkLeft", "BlinkStraight", "TurnLeft", "TurnRight", "TurnRight", "LeanLeft",
                               "DroppedA", "LeanRight", "LeanRight", "SquawkLeft"]), "p1"),
}
ROW = re.compile(
    rb"\x6a(?P<v>[\x00-\x7f])\x6a(?P<i>[\x00-\x7f])(?:\x8b\xce)?\xff[\x90\x92\x93]\x90\x01\x00\x00"
    rb"|\xb9(?P<d>.)\x00\x00\x00\xf7\xf9(?:\x8b\xce)?\x83\xc2(?P<b>[\x00-\x7f])(?:\x8b\xce)?\x52(?:\x6a(?P<j>[\x00-\x7f])|\x51)(?:\x8b\xce)?\xff\x95\x90\x01\x00\x00",
    re.S,
)


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for local-asset integration tests")
class NativePlushToyEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import pefile
        root = Path(os.environ["PETZ_GAME_DIR"])
        cls.toys = {name: pefile.PE(str(root / "Resource" / "Toyz" / f"{name}.toy")) for name in LAYOUTS}
        cls.box = pefile.PE(str(root / "Resource" / "Toyz" / "Enchanted Box.toy"))
        cls.exe = pefile.PE(str(root / "Petz 5.exe"))
        cls.ordinals = {e.ordinal: e.address + EXE for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        cls.names = {}
        for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols:
            cls.names.setdefault(e.address + EXE, []).append((e.name or b"").decode())

    def dword(self, pe, address, base=IMAGE):
        return struct.unpack("<I", pe.get_data(address - base, 4))[0]

    def imports(self, pe):
        return {i.address: i.name.decode() if i.name else self.ordinals[i.ordinal] for e in pe.DIRECTORY_ENTRY_IMPORT for i in e.imports}

    def slot(self, pe, table, offset):
        value = self.dword(pe, IMAGE + table + offset)
        code = pe.get_data(value - IMAGE, 6)
        return self.imports(pe)[struct.unpack("<I", code[2:])[0]] if code[:2] == b"\xff\x25" else value

    def text(self, pe, address):
        return pe.get_data(address - IMAGE, 80).split(b"\0")[0].decode()

    def references(self, pe, start, end):
        imports, out = self.imports(pe), []
        for block in pe.DIRECTORY_ENTRY_BASERELOC:
            for entry in block.entries:
                if entry.type and start <= entry.rva < end:
                    target = struct.unpack("<I", pe.get_data(entry.rva, 4))[0]
                    raw = pe.get_data(target - IMAGE, 48).split(b"\0")[0]
                    out.append((entry.rva, imports[target] if target in imports else raw.decode() if raw and all(0x20 <= c < 0x7F for c in raw) else target))
        return [value for _, value in sorted(out)]

    def masked(self, pe, start, length):
        code = bytearray(pe.get_data(start, length))
        for block in pe.DIRECTORY_ENTRY_BASERELOC:
            for entry in block.entries:
                if entry.type and start <= entry.rva < start + length:
                    code[entry.rva - start:entry.rva - start + 4] = b"\0\0\0\0"
        return bytes(code)

    def body(self, pe, table, offset, length):
        return pe.get_data(self.slot(pe, table, offset) - IMAGE, length)

    def test_getsprite_layout_tables_and_filmstrip(self):
        for name, (size, head, tables, vb, xdownload, film) in LAYOUTS.items():
            pe = self.toys[name]
            exports = {e.name.decode(): e.address for e in pe.DIRECTORY_ENTRY_EXPORT.symbols}
            code = pe.get_data(exports["GetSprite"], 0x180)
            self.assertIn(b"\x68" + struct.pack("<I", size), code, name)
            self.assertIn(b"\x8d\x86" + struct.pack("<I", head), code, name)  # lea eax,[esi+head]
            self.assertIn(0x495910, self.references(pe, exports["GetSprite"], exports["GetSprite"] + 0x180), name)  # Sprite_Chew
            for rva in tables[:3]:
                self.assertIn(struct.pack("<I", IMAGE + rva), code, name)
            self.assertEqual([self.dword(pe, IMAGE + vb[0] + 4), self.dword(pe, IMAGE + vb[1] + 4)], [head - 0x130, head - 0x3434], name)
            col = self.dword(pe, IMAGE + xdownload - 4)
            self.assertEqual(self.text(pe, self.dword(pe, col + 12) + 8), ".?AVXDownload@@", name)
            self.assertIn(film.encode() + b"\0", pe.get_memory_mapped_image(), name)
            # Construction tail: counters zero, sound index -1 (Dogz/Parrot shifted down four bytes).
            low = 0x3C70 if name == "Catz Plush" else 0x3C6C
            self.assertIn(b"\xc7\x86" + struct.pack("<I", low + 8) + b"\xff\xff\xff\xff", code, name)
            # The module's own slots against Sprite_Chew; Host +8 replaces ToySprite 58bd00.
            own = [s for s in range(0, 0x2EC, 4) if self.slot(pe, tables[0], s) != self.dword(self.exe, 0x5AD220 + s, EXE)]
            self.assertEqual(own, [0, 0x1EC, 0x274, 0x2A8, 0x2E4], name)
            self.assertEqual([self.slot(pe, tables[1], s) for s in (0, 4, 0xC)], [self.dword(self.exe, 0x5AD1EC + s, EXE) for s in (0, 4, 0xC)], name)
            self.assertNotEqual(self.slot(pe, tables[1], 8), 0x58BD00, name)

    def test_property_rows_and_behavior_registration(self):
        for name, (adj2, adj6, goal, goal_name, plan, plan_name, (goal_table, plan_table, state_table), *_rest) in MODULES.items():
            pe, root = self.toys[name], LAYOUTS[name][2][0]
            start = self.slot(pe, root, 0x2E4) - IMAGE
            code = pe.get_data(start, 0x280)
            code = code[:code.index(b"\xc2\x08\x00") + 3]
            rows = [[m["i"][0], m["v"][0], 0] if m["v"] is not None else [m["j"][0] if m["j"] is not None else m["d"][0], m["b"][0], m["d"][0]] for m in ROW.finditer(code)]
            self.assertEqual(rows, [[2, adj2, 0], [6, adj6, 0], [7, 10, 0], [8, 65, 11], [9, 65, 11], [10, 28, 5], [11, 65, 11], [19, 90, 11], [23, 55, 11], [24, 55, 11], [26, 25, 11]], name)
            refs = self.references(pe, start, start + len(code))
            expected = [0x51B000, 0x50BF60, 0x51AF50]
            if state_table:
                expected += [0x524A40, 0x50C030, 0x5B9CC0]
            expected += [0x51AE60, 0x50BE90, 0x51AF50]
            self.assertEqual([r for r in refs if r in (0x51B000, 0x50BF60, 0x51AF50, 0x524A40, 0x50C030, 0x5B9CC0, 0x51AE60, 0x50BE90)], expected, name)
            self.assertIn(plan_name, refs, name)
            self.assertIn(b"\x68\x20\x46\x45\x44", code, name)  # 'DEF ' tag
            self.assertIn(b"\x6a" + bytes([plan]) + b"\x8d", code, name)
            self.assertIn(b"\x68" + struct.pack("<I", goal), code, name)
            self.assertIn(b"\x89\x86\x68\x3c\x00\x00", code, name)  # plan registry index -> +3c68
            statics = [r for r in refs if isinstance(r, int) and IMAGE + 0x6000 <= r < IMAGE + pe.OPTIONAL_HEADER.SizeOfImage]
            self.assertIn(goal_name, [self.text(pe, self.dword(pe, r)) for r in statics], name)  # Goal name through a static pointer
            if state_table:
                self.assertIn(b"\x68\xfe\x61\x00\x00", code, name)
                self.assertIn(b"\x89\x86\x6c\x3c\x00\x00", code, name)  # state registry index -> +3c6c
            # Descriptor vtables carry the module RTTI names.
            image = pe.get_memory_mapped_image()
            for table, prefix in ((goal_table, "Goal"), (plan_table, "Plan"), (state_table, "State")):
                if table is None:
                    continue
                col = self.dword(pe, IMAGE + table - 4)
                descriptor = self.dword(pe, col + 12)
                self.assertTrue(self.text(pe, descriptor + 8).startswith(f".?AV{prefix}"), (name, prefix))
            self.assertEqual(state_table is not None, b".?AVStateCatPlushToyDropSprite@@" in image, name)

    def test_goal_execute_is_the_plus_1ec_caller_and_publishes_the_registered_plan(self):
        # No EXE instruction calls a +1ec slot; AlpoSprite::PatchDownloadedScripts (4207a0) is "return false".
        text = next(s for s in self.exe.sections if s.Name.startswith(b".text")).get_data()
        self.assertEqual(len(re.findall(rb"\xff[\x90-\x93\x95-\x97]\xec\x01\x00\x00", text)), 0)
        self.assertIn("?PatchDownloadedScripts@AlpoSprite@@UAE_NPAVPetSprite@@PBD_N@Z", self.names[0x4207A0])
        self.assertEqual(self.dword(self.exe, 0x5AB954 + 0x1EC, EXE), 0x4207A0)
        self.assertEqual(self.exe.get_data(0x4207A0 - EXE, 5), b"\x32\xc0\xc2\x0c\x00")
        for name, (adj2, _6, _g, _gn, _p, _pn, (goal_table, plan_table, _s), _c, _f, stem) in MODULES.items():
            pe = self.toys[name]
            execute = self.slot(pe, goal_table, 4) - IMAGE
            code = pe.get_data(execute, 0x120)
            call = code.index(b"\xff\x92\xec\x01\x00\x00")  # token+14 target->+1ec(pet, script, 0)
            self.assertEqual(code[call - 9:call], b"\x8b\x4e\x14\x6a\x00\x50\x57\x8b\x11", name)
            refs = self.references(pe, execute, execute + 0x120)
            self.assertIn(f"\\ptzfiles\\dog\\_dog_chew_{stem}\\_dog_chew_{stem}.scp", refs, name)
            self.assertIn(f"\\ptzfiles\\cat\\_cat_chew_{stem}\\_cat_chew_{stem}.scp", refs, name)
            self.assertIn(b"\x83\xf8" + bytes([adj2]), code, name)
            self.assertIn(b"\x8b\x88\x68\x3c\x00\x00\x89\x4e\x44", code, name)  # token+44 = target+3c68
            self.assertIn(b"\x83\xfa\x32", code, name)  # rand%100 < 50 tries the follow-up first
            self.assertIn(b"\x83\x7e\x38\x62", code, name)  # only for the cursor priority 0x62
            # +1ec: PetzMatch scan, four pet gates, timeGetTime/17 + 180, then LoadDownloadedScripts.
            patch = self.slot(pe, LAYOUTS[name][2][0], 0x1EC) - IMAGE
            refs = self.references(pe, patch, patch + 0x1C8)
            for item in (0x5A76E0, "timeGetTime", 0x47D2F0):
                self.assertIn(item, refs, name)
            body = pe.get_data(patch, 0x1C8)
            for pattern in (b"\x39\xab\x8c\x33\x00\x00",b"\xff\x92\x34\x01\x00\x00", b"\x8a\x83\x0c\x3e\x00\x00", b"\x8a\x48\x20", b"\x05\xb4\x00\x00\x00", b"\xb8\xf1\xf0\xf0\xf0", b"\x83\xfe\x08"):
                self.assertIn(pattern, body, name)

    def test_filter_and_willingness_match_the_music_box_with_three_constants(self):
        box_filter = self.box.get_data(0x2610, 0x42A)
        box_willing = self.masked(self.box, 0x2B80, 0xCA)
        for name, (adj2, *_rest) in MODULES.items():
            pe, goal_table = self.toys[name], MODULES[name][6][0]
            self.assertEqual(self.masked(pe, self.slot(pe, goal_table, 0x10) - IMAGE, 0xCA), box_willing, name)
            filt = pe.get_data(self.slot(pe, goal_table, 0xC) - IMAGE, 0x440)
            self.assertIn(b"\x83\xf8" + bytes([adj2]), filt, name)
            self.assertIn(b"\x83\xf8\x11", box_filter)
            # Priority: cursor 0x62, otherwise 0x4b for events 20/5/6/21/4/13 (the Music Box writes 0x62).
            self.assertIn(b"\x2b\xc2\xf7\xd8\x1b\xc0\x24\xe9\x83\xc0\x62", filt, name)
            self.assertIn(b"\xb8\x62\x00\x00\x00", box_filter)
            # History window: ftol(difftime * 1/60) < 1 (the Music Box: ftol(difftime) < 30).
            constant = struct.unpack("<I", filt[filt.index(b"\xdc\x0d") + 2:][:4])[0]
            self.assertEqual(struct.unpack("<d", pe.get_data(constant - IMAGE, 8))[0], 1 / 60, name)
            self.assertIn(b"\x83\xf8\x01\x7d", filt, name)
            self.assertIn(b"\x83\xf8\x1e\x7d", box_filter)
            for shared in (b"\x83\xfa\x5f", b"\x8d\x84\x02\xe8\x03\x00\x00"):  # 95% history refusal, 1000 + attitude/3
                self.assertIn(shared, filt, name)
        self.assertEqual(self.box.get_data(0x2B80, 2), b"\x56\x8b")

    def test_followup_goals_and_plan_phases(self):
        react = None
        for name, item in MODULES.items():
            pe, (goal_table, plan_table, state_table) = self.toys[name], item[6]
            start = self.slot(pe, goal_table, 0x14)
            body = pe.get_data(start - IMAGE, 0x76A)
            listing = [f"{i.mnemonic} {re.sub(r'0x1000[0-9a-f]{4}', 'MODULE', i.op_str)}" for i in self.disassembler.disasm(body, start)]
            react = react or listing
            self.assertEqual(listing, react, name)  # the same instructions in all three modules
            goals = [m.group(1)[0] for m in re.finditer(rb"\x50\x6a(.)\x88\x9c\x24\x98\x01\x00\x00", body, re.S)]
            self.assertEqual(goals, [0x51, 0x5B, 0x60, 0x09, 0x0E, 0x07, 0x46], name)
            self.assertIn(b"\xff\x92\x34\x08\x00\x00", body)  # FindAFoodProp
            plan = self.slot(pe, plan_table, 4) - IMAGE
            code = pe.get_data(plan, 0x300)
            table = code.index(b"\xff\x24\x8d")
            phases = struct.unpack("<I", code[table - 4:table])[0]  # mov cl,[eax+map]; jmp [ecx*4+table]
            self.assertEqual(list(pe.get_data(phases - IMAGE, 17)), [0, 6, 6, 6, 1, 6, 2, 6, 3, 6, 6, 6, 4, 6, 6, 6, 5], name)
            actions = [struct.unpack("<I", m.group(1))[0] for m in re.finditer(rb"\x68([\xa0-\xa2]\x86\x01\x00)", code)]
            self.assertEqual(actions, [0x186A1, 0x186A2 if name == "Parrot Plush" else 0x186A0], name)
            self.assertIn(b"\x68\x61\x04\x00\x00", code, name)
            self.assertIn(b"\x68\x7d\x04\x00\x00", code, name)
            for slot in (0x740, 0x6B8, 0x3C8, 0x8A8, 0x6D4, 0x6D8, 0x2EC, 0x33C):  # pet virtuals, any register
                self.assertRegex(code, rb"\xff[\x90-\x97]" + re.escape(struct.pack("<I", slot)), (name, hex(slot)))
            # Phase 0: Catz drops through its own plan +c, the others through DropSprite2 (+678).
            if state_table:
                self.assertIn(b"\x6a\x00\x6a\x4e\x50\x56\x8b\xcb\xff\x52\x0c", code)
                plus_c = pe.get_data(self.slot(pe, plan_table, 0xC) - IMAGE, 0x98)
                self.assertIn(b"\x8b\x80\x6c\x3c\x00\x00", plus_c)  # NewState(toy+3c6c)
                self.assertIn(b"\xb8\x19\x00\x00\x00", plus_c)  # or 25 without a toy
                self.assertEqual(self.references(pe, plan + 0x310, plan + 0x3A8)[-1:], [0x4D32F0])
            else:
                self.assertRegex(code, rb"\x6a\x00\x6a\x4e\x8b\xce\xff[\x90-\x97]\x78\x06\x00\x00", name)
        self.assertEqual(self.names[0x4F4120][0], "?DropSprite2@PetSprite@@UAEXW4UAction@@PAVAlpoSprite@@@Z")

    def test_catz_state_is_drop_sprite_without_its_sound(self):
        pe = self.toys["Catz Plush"]
        state = self.slot(pe, 0x5884, 4) - IMAGE
        refs = self.references(pe, state, state + 0x130)
        self.assertEqual([r for r in refs if isinstance(r, int) and r < 0x700000], [0x66A810, 0x47E620])
        code = pe.get_data(state, 0x130)
        for pattern in (b"\x66\x39\x9d\x94\x36\x00\x00", b"\xc7\x86\x30\x4b\x00\x00\x4f\x00\x00\x00", b"\xff\x90\xb8\x08\x00\x00", b"\xff\x92\xa0\x04\x00\x00",
                        b"\xff\x92\x00\x01\x00\x00", b"\xff\x90\x38\x07\x00\x00", b"\x68\x9a\x02\x00\x00\x6a\xff", b"\xff\x50\x14", b"\x6a\x03"):
            self.assertIn(pattern, code)
        self.assertNotIn(b"\xa4\x02\x00\x00", code)  # no +2a4 drop sound
        exe = self.exe.get_data(0x4FCFA0 - EXE, 0x185)
        self.assertIn(b"\xff\x95\xa4\x02\x00\x00", exe)

    def test_toy_update_sound_and_used_bodies(self):
        for name, item in MODULES.items():
            pe, root, host = self.toys[name], LAYOUTS[name][2][0], LAYOUTS[name][2][1]
            countdown, groups = item[7], item[8]
            self.assertEqual(list(struct.unpack("<6i", pe.get_data(countdown[0], 24))), countdown[1], name)
            self.assertEqual([self.text(pe, self.dword(pe, IMAGE + groups[0] + 4 * i)) for i in range(len(groups[1]))], groups[1], name)
            update = self.slot(pe, host, 8) - IMAGE
            refs = self.references(pe, update, update + 0x270)
            self.assertEqual(refs[1:3], [0x463F60, 0x58BD00], name)  # after the EH handler
            for item_ref in (0x5A79B8, 0x66A810, 0x4EACE0, 0x4CEFD0):
                self.assertIn(item_ref, refs, name)
            code = pe.get_data(update, 0x270)
            self.assertIn(b"\x83\xf8\x0e\x7d", code, name)  # 14 matching scans before it fires
            self.assertIn(b"\x6a\x0d\xff\x15", code, name)  # PushEventToAllPetz(13, toy, Empty, 0)
            used = pe.get_data(self.slot(pe, root, 0x274) - IMAGE, 0x9D)
            sound = pe.get_data(self.slot(pe, root, 0x2A8) - IMAGE, 0x98)
            self.assertIn(b"\x6a\x14", sound, name)  # percentChance(20)
            self.assertIn(b"\xb9\x06\x00\x00\x00", sound, name)
            if name == "Catz Plush":
                self.assertIn(b"\xff\x52\x1c", code)  # AreWeAsleep for an adjective-0 sprite
                self.assertIn(b"\x6a\x04", code)
                self.assertIn(b"\xb9\x03\x00\x00\x00", used)
            elif name == "Dogz Plush":
                self.assertNotIn(b"\xff\x52\x1c", code)
                self.assertIn(b"\x83\xe8\x04\x74", code)
                self.assertIn(b"\xb9\x03\x00\x00\x00", used)
            else:
                self.assertIn(b"\x6a\x0a\x8b\xcd\xff\x90\xb8\x02\x00\x00", code)  # percentChance(10)
                self.assertIn(b"\x83\xf8\x3f", code)
                self.assertIn(b"\xb9\x06\x00\x00\x00", code)
                self.assertIn(b"\xb9\x0b\x00\x00\x00", code)
                self.assertNotIn(b"\xc7\x83\x44\x08\x00\x00\xff\xff\xff\xff", code)  # no parting sound reset
                self.assertIn(b"\x6a\x28\x8b\xce\xff\x90\xb8\x02\x00\x00", used)  # percentChance(40)
                self.assertIn(b"\xb9\x0b\x00\x00\x00", used)

    def test_percent_chance_slot_and_registration_frame(self):
        # Toy +2b8 is the imported AlpoSprite::percentChance (420b90): rand >> 2, % 100, setl.
        self.assertEqual(self.exe.get_data(0x420B90 - EXE, 0x1C)[6:], bytes.fromhex("c1f80299b964000000f7f98b4c240433c03bd10f9cc0"))
        for name, (_, _, tables, *_rest) in LAYOUTS.items():
            pe = self.toys[name]
            self.assertEqual(self.slot(pe, tables[0], 0x2B8), 0x420B90, name)
            # Imported EXE bodies the port shares with the Family Room toys once a pet catches,
            # carries, tugs or draws a plush (GetIsPetz/Mice/Toyz, IsThisAPet/Mouse, GetGrabable,
            # GetAdjValue, Get/SetControlSprite, EndControlSprite, GetGrabbing, SetGrabbing,
            # SetSpeed, SetAngle, GetFreeBallToAttachTo, GetDrawRect, both SetDirty, Get/SetHoldPoint,
            # Shift, DrawStacked and the 4b2670 "false" at +240).
            shared = {0x10: 0x4B2670, 0x1C: 0x4B2670, 0x20: 0x4CFDB0, 0x26C: 0x420B10, 0x270: 0x420B30, 0x214: 0x420940,
                      0x18C: 0x4206C0, 0x100: 0x420D10, 0xFC: 0x47F200, 0x104: 0x47F3A0, 0x21C: 0x420960, 0x220: 0x4A86E0,
                      0x280: 0x420B60, 0x288: 0x420B80, 0x2B0: 0x4CFDC0, 0x28: 0x420C10, 0x44: 0x420840, 0x48: 0x4207B0,
                      0x3C: 0x4A8180, 0x40: 0x4A82B0, 0x10C: 0x47F510, 0x70: 0x48D230, 0x240: 0x4B2670}
            self.assertEqual({slot: self.slot(pe, tables[0], slot) for slot in shared}, shared, name)
            # 12b0 reserves 0x44 bytes after the SEH frame; Catz saves EBP/ESI/EDI, Dogz and Parrot EBX too,
            # so the Plan temporary sits at ESP+0c (Catz) or ESP+10 and the Goal at ESP+24 or ESP+28.
            code = pe.get_data(0x12B0, 0x30)
            self.assertEqual(code[0x19:0x1C], bytes.fromhex("83ec44"), name)
            pushes = [ins.mnemonic + " " + ins.op_str for ins in self.disassembler.disasm(code[0x1C:0x28], IMAGE + 0x12CC) if ins.mnemonic == "push"]
            self.assertEqual(pushes, ["push ebp", "push esi", "push edi"] if name == "Catz Plush" else ["push ebx", "push ebp", "push esi", "push edi"], name)
            tail = pe.get_data(0x1400, 0x120)
            plan, goal = ("8d54240c", "8d4c2424") if name == "Catz Plush" else ("8d542410", "8d4c2428")
            self.assertIn(bytes.fromhex(plan), tail, name)
            self.assertIn(bytes.fromhex(goal), tail, name)


if __name__ == "__main__":
    unittest.main()
