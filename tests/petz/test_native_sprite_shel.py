"""Byte evidence for the EXE Sprite_Shel and the six gem modules Arabia's host may carry.

Arabia MakeHostCharacter (10001cf0) loads one of Ruby, Diamond, Emerald,
Sapphire, ScarabA and ScarabB behind two 1% draws. Each module builds the EXE
Sprite_Shel (4a2dc0) and overrides InitToy, PlayFoleySound and (the jewels)
the Host RunUpdate."""
import os, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

GAME = os.environ.get('PETZ_GAME_DIR')
if not GAME:  # the module reads the original program as it is imported
    raise unittest.SkipTest('Set PETZ_GAME_DIR for original evidence')
BASE = 0x10000000
MD = Cs(CS_ARCH_X86, CS_MODE_32)
EXE = pefile.PE(os.path.join(GAME, 'Petz 5.exe'))
EXPORTS = {e.ordinal: e.address + 0x400000 for e in EXE.DIRECTORY_ENTRY_EXPORT.symbols}
GEMS = {'Ruby': (0x4a, 2, 'J3'), 'Diamond': (0x1a, 0, 'J1'), 'Emerald': (0x4a, 3, 'J2'), 'Sapphire': (0x4a, 5, 'J4'), 'ScarabA': (0x4c, 4, 'S1'), 'ScarabB': (0x4c, 4, 'S2')}


def load(name):
    pe = pefile.PE(os.path.join(GAME, 'Resource', 'Toyz', name + '.toy'))
    imports = {i.address: EXPORTS.get(i.ordinal) for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}
    return pe, imports


def asm(pe, rva, length):
    return [f'{i.mnemonic} {i.op_str}' for i in MD.disasm(pe.get_data(rva, length), BASE + rva)]


def slot(pe, imports, table, offset):
    target = struct.unpack('<I', pe.get_data(table + offset, 4))[0]
    code = pe.get_data(target - BASE, 6)
    return imports[struct.unpack('<I', code[2:])[0]] if code[:2] == b'\xff\x25' else target


def exe_word(address):
    return struct.unpack('<I', EXE.get_data(address - 0x400000, 4))[0]


class SpriteShelEvidence(unittest.TestCase):
    def test_exe_class(self):
        ctor = [f'{i.mnemonic} {i.op_str}' for i in MD.disasm(EXE.get_data(0x4a2dc0 - 0x400000, 0xce), 0x4a2dc0)]
        for line in ['mov ebx, 1', 'call 0x4eb7d0', 'mov dword ptr [esi], 0x5b31c8', 'mov dword ptr [esi + 0x3430], 0x5b3194', 'mov dword ptr [esi + 0x364c], 0x5b3184',
                     'mov dword ptr [ecx + esi + 0x130], 0x5b3174', 'mov byte ptr [esi + 0x365c], bl', 'mov byte ptr [esi + 0x365d], bl', 'mov byte ptr [esi + 0x365e], bl',
                     'mov byte ptr [esi + 0x3660], bl', 'mov dword ptr [esi + 0x366c], 5']:
            self.assertIn(line, ctor)
        # Only the destructor differs from ToySprite.
        for offset in range(4, 0x2ec, 4):
            self.assertEqual(exe_word(0x5b31c8 + offset), exe_word(0x5ab954 + offset), hex(offset))
        self.assertEqual(exe_word(0x5b31c8 + 0x2b8), 0x420b90)

    def test_gem_modules(self):
        for name, (adjective2, adjective6, suffix) in GEMS.items():
            pe, imports = load(name)
            scarab = name.startswith('Scarab')
            getsprite = asm(pe, 0x1270 if scarab else 0x1310, 0x90)
            for line in ['push 0x3c74', 'mov dword ptr [esi + 0x130], 0x10002790', 'mov dword ptr [esi], 0x1000249c', 'mov dword ptr [esi + 0x3430], 0x10002468']:
                self.assertIn(line, getsprite, name)
            self.assertIn(0x4a2dc0, imports.values())
            own = {0x2a8: BASE + (0x11c0 if scarab else 0x1250), 0x2e4: BASE + 0x1110}
            for offset in range(4, 0x2ec, 4):
                self.assertEqual(slot(pe, imports, 0x249c, offset), own.get(offset, exe_word(0x5b31c8 + offset)), (name, hex(offset)))
            self.assertEqual(slot(pe, imports, 0x2468, 8), 0x58bd00 if scarab else BASE + 0x11e0, name)
            init = ' '.join(asm(pe, 0x1110, 0xc8 if scarab else 0xc5))
            self.assertIn(f'push {hex(adjective2)} push 2', init)
            self.assertIn(f'push {adjective6} push 6', init)
            self.assertEqual('push 0x1a' in init, not scarab, name)
            prefix = struct.unpack('<I', pe.get_data(0x3030, 4))[0]
            self.assertEqual(pe.get_data(prefix - BASE, 16).split(b'\0')[0], b'Sprite_Shel_' + suffix.encode())
            foley = ' '.join(asm(pe, 0x11c0 if scarab else 0x1250, 0x60 if scarab else 0x69))
            self.assertIn('call dword ptr [edx + 0x2ac]', foley)
            if scarab:
                self.assertNotIn('rand', foley)
                self.assertNotIn('idiv', foley)
            else:
                self.assertIn('mov ecx, 3', foley)
                self.assertEqual('inc edx' in foley, name != 'Diamond', name)
            if not scarab:
                update = asm(pe, 0x11e0, 0x64)
                for line in ['push 1', 'push 0xa', 'call dword ptr [edx + 0x2b8]', 'push 0x10003064']:
                    self.assertIn(line, update)
                self.assertNotIn('call dword ptr [eax + 0x1f8]', update)
                self.assertEqual(pe.get_data(0x3064, 8), b'HiLiteA\0')

    def test_arabia_gem_branch(self):
        pe = pefile.PE(os.path.join(GAME, 'Resource', 'Area', 'Arabia.env'))
        imports = {i.address: EXPORTS.get(i.ordinal) for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}
        text = asm(pe, 0x1dc3, 0xb8)
        for line in ['mov ecx, 6', 'div ecx', 'push 2', 'call dword ptr [edx + 0x2d8]', 'push 3', 'call dword ptr [ebp + 0xe8]', 'call dword ptr [ebp + 0x394]', 'call dword ptr [eax + 0x274]']:
            self.assertIn(line, text)
        self.assertEqual(imports[0x10004494], 0x463600)  # XDownload::DLLNew
        self.assertEqual(imports[0x1000448c], 0x4cdec0)  # Oberon::MoveAlpoToHere

    def test_no_host_on_a_gifts_path_steps_a_jewels_strip(self):
        # petz/world/bugs/original/entry-doubloons-and-gifted-jewels-are-invisible.md: a jewel's own update never calls +1f8 (UpdateFilmstripAndRect), the
        # step that gives a toy its rectangle. ToySprite's other callers do not come on a gift's path: AddInHostExtraCode
        # steps only for a Host whose type (+10c) is not 3, and the Crib, rooms and pets are all type 3; RunClicksGrabbed
        # needs a grab made inside the toy's own RunClicks (the cursor's), which a toy without a rectangle cannot get.
        code = lambda a, n: [f'{i.mnemonic} {i.op_str}' for i in MD.disasm(EXE.get_data(a - 0x400000, n), a)]
        self.assertEqual(code(0x4c080a, 4) + code(0x4c081e, 6), ['mov edx, dword ptr [esp + 0x18]', 'mov dword ptr [ebx + 0x10c], edx'])  # InitHost: type = EOpen
        self.assertEqual(code(0x4ad79e, 13), ['push 0', 'push 0', 'push 3', 'mov ecx, esi', 'call 0x4c0790'])  # Area::RealInitArea
        self.assertEqual(code(0x4b0250, 11), ['push ebx', 'push ebx', 'push 3', 'mov ecx, esi', 'call 0x4c0790'])  # DownloadArea::RealInitArea
        between = list(MD.disasm(EXE.get_data(0x4b00c0 - 0x400000, 0x190), 0x4b00c0))
        self.assertEqual((between[0].mnemonic, between[0].op_str, between[-1].address + between[-1].size), ('xor', 'ebx, ebx', 0x4b0250))
        self.assertFalse([i for i in between[1:] if i.op_str.startswith('ebx') and i.mnemonic not in ('cmp', 'test', 'push')])
        self.assertEqual(EXE.get_data(0x646f44 - 0x400000, 5), b'Crib\0')
        self.assertEqual(code(0x4cd1a5, 5) + code(0x4cd1cf, 5), ['mov edi, 0x646f44', 'call 0x4ad790'])  # Area_Crib::RealInitArea
        self.assertEqual(code(0x4d1a9f, 17), ['push 1', 'push 1', 'push 3', 'lea ecx, [esi + 0x3430]', 'call 0x4c0790'])  # InitPetSprite
        self.assertEqual(code(0x4ebdb2, 4) + code(0x4ebdf4, 0x13), ['mov edi, dword ptr [esp + 0xc]', 'cmp dword ptr [edi + 0x10c], 3', 'je 0x4ebe07',
                                                                   'mov eax, dword ptr [esi]', 'mov ecx, esi', 'call dword ptr [eax + 0x1f8]'])
        self.assertIn('call dword ptr [edx + 0x1f8]', code(0x4ebad0, 0x7e))  # ToySprite::RunClicksGrabbed
        # The gift's hosts: InitToy puts it in the "Crib" (Oberon::AddAlpo, MoveAlpoToHost), MoveAlpoToHere in the room,
        # AttachSprite in the pet's Host (+3430), DetachSprites back in the room.
        self.assertEqual(code(0x4eb8d5, 11), ['push esi', 'mov ecx, 0x66a810', 'call 0x4cdca0'])
        self.assertEqual(code(0x4cdcb9, 5) + code(0x4cdd5e, 11), ['mov edi, 0x646f44', 'push -1', 'push eax', 'push ebx', 'mov ecx, ebp', 'call 0x4cdf00'])
        self.assertEqual(code(0x4b6ea3, 0x14), ['add edi, 0x3430', 'push 0', 'push edi', 'push esi', 'mov ecx, 0x66a810', 'call 0x4cdf00'])
        self.assertEqual(code(0x4b7002, 5), ['call 0x4cdec0'])
        # South Seas MakeHostCharacter's gift (ebx = 0 from 100022d3): InitToy(1, 0), MoveAlpoToHere, the host's +e8(3)
        # ball, AttachSprite (+394), SetUsed(host) (+274).
        pe = pefile.PE(os.path.join(GAME, 'Resource', 'Area', 'South Seas.env'))
        imports = {i.address: EXPORTS.get(i.ordinal) for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}
        self.assertEqual(asm(pe, 0x22d3, 2), ['xor ebx, ebx'])
        self.assertEqual(asm(pe, 0x2304, 0x44), ['mov edx, dword ptr [esi]', 'push ebx', 'push 1', 'mov ecx, esi', 'call dword ptr [edx + 0x2d8]', 'mov ecx, dword ptr [0x10004380]',
                                                 'push -1', 'push esi', 'call dword ptr [0x100043ac]', 'mov ebp, dword ptr [edi]', 'push ebx', 'push 1', 'push ebx', 'push -1', 'push ebx',
                                                 'push 3', 'mov ecx, edi', 'call dword ptr [ebp + 0xe8]', 'push eax', 'push esi', 'mov ecx, edi', 'call dword ptr [ebp + 0x394]',
                                                 'mov eax, dword ptr [esi]', 'push edi', 'mov ecx, esi', 'call dword ptr [eax + 0x274]'])
        self.assertEqual((imports[0x10004380], imports[0x100043ac]), (0x66a810, 0x4cdec0))  # g_Oberon, MoveAlpoToHere
        # RunClicks remembers the holder (+808, i.e. +3c38) in +80c before its click code; GetGrabbed is a holder with
        # nothing remembered (+3c48), so only a grab made in between (the cursor's) calls RunClicksGrabbed (+198).
        self.assertEqual(code(0x4a70b3, 0x14), ['mov eax, dword ptr [ebx + 0x808]', 'lea esi, [ebx + 0x80c]', 'push eax', 'mov ecx, esi', 'call 0x481e80'])
        self.assertEqual(code(0x420713, 0x1b), ['mov eax, dword ptr [esi]', 'call dword ptr [eax + 0x21c]', 'test eax, eax', 'je 0x420730', 'mov eax, dword ptr [esi + 0x3c48]',
                                                'test eax, eax', 'jne 0x420730', 'mov eax, 1'])
        from pathlib import Path
        from server.petz.assets import PeFile
        for name in ('Ruby', 'Diamond', 'Emerald', 'Sapphire'):  # no "UsedA": a holder's SetUsed leaves a pending drop (4a88f0)
            self.assertNotIn(b'UsedA', PeFile(Path(GAME, 'Resource', 'Toyz', name + '.toy')).get('SPR', 'SHEL_' + GEMS[name][2]), name)


if __name__ == '__main__':
    unittest.main()
