"""Original Circus Area inventory, selection gates and lifetime contracts.

Addresses are from PE tables/exports, not the stale cached Ghidra labels.
These tests inspect originals read-only; they do not claim browser coverage.
"""
import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

BASE = 0x10000000
GAME = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
BODIES = {
    0x2de0: (269, "f2ebf67babc730727d5d7a270114d6e4ee91b1f8535301121623643f8bd874f0"),
    0x2f50: (404, "2cac6a877a6bbd651b0d4a28662150b821dd815a92851d96e6793dc9b5590c64"),
    0x3160: (175, "818819292845e63b654050f64f9dc89feb8f3fbcc28ef793c4255b1b1a136291"),
    0x3210: (274, "ce159ee7662c35cbd918b3b5812c07b2621c426a9b18f86782d1a80a3f7c6010"),
    0x3330: (27, "92d0801c4fd5edc684330a6d0f6b9bfa0d805e7695355f0cf97b50e827f25964"),
    0x3350: (68, "ce537204b9633415e880d7bc878af05db02cb5a9bd0147f7923916cad537058e"),
    0x33a0: (21, "201f28908e20513489f62728c563fab5b8b39294f65a9e46d47cc678092c46e7"),
    0x33c0: (255, "62da3dc134bbde72a7788f60733bbcc42c1a834a916466ddd8199def783f3c19"),
    0x34c0: (775, "ba719a9219febc574943edb3d2146c669357d5d32f8252a59c75adc7d490a9fc"),
    0x37d0: (1592, "2e5da18e3e3bb213d5e141bbe54ae5e4b8e26c5c1becac38998ace6072b868f7"),
    0x3e10: (185, "e22173f3e7afa83c2f0b4b665d908d8e581d5adabd0c555d4224b7ac3b0dbcfb"),
    0x3ed0: (31, "d5b3020f4f066e93216fdd1b0bd0bc23232a83fa52f8d0548d8bad47f4e1c9b8"),
    0x3ef0: (260, "af3a59c928c75851fa5a2b44f19755d0bc1c4fd5b8c674418705cf538091281f"),
    0x4000: (861, "c0f89d7824df0de2e3417810bce02cb9ac719f598b47c9c22c345e587518fd9b"),
    0x43f0: (141, "6dc1a8cd548f8a8e01ad02ebca7ccbcaa43c13a08f71376109232706e517da88"),
    0x4480: (140, "787ac7ae2e32a7b4c9f21ec8e44cd8e9c0c22e1a969c6397c2d5b8c73bcddefe"),
    0x4540: (167, "c1a06cd1da9ad3de4637ee95d2145d87a846d430136adb209e0ca82a1720a478"),
    0x1f90: (93, "6939d87e2dccd6ffbad87c11d6ac6ffddb5b351ff81584189fdbbb04c7c9f69a"),
    0x2770: (178, "86c44e3a44c96add7b8b7e3e5bc109d15be36dbee3b83822b41b01159a3cde14"),
}


class CircusAreaSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.path = GAME / 'Resource/Area/Circus.env'
        if not cls.path.is_file():
            raise unittest.SkipTest('Original Circus.env required')
        cls.pe = pefile.PE(str(cls.path))
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def asm(self, start):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(
            self.pe.get_data(start, BODIES[start][0]), BASE + start)]

    def word(self, rva):
        return struct.unpack('<I', self.pe.get_data(rva, 4))[0]

    def test_complete_original_bodies_and_factory_exports(self):
        self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),
                         '3e38b03c3bc5c99e71a8027bbc93da3d1759b0eeafd5387427b52cfdcd632768')
        for rva, (size, digest) in BODIES.items():
            with self.subTest(rva=hex(rva)):
                raw = self.pe.get_data(rva, size)
                self.assertEqual(hashlib.sha256(raw).hexdigest(), digest)
                self.assertEqual(list(self.md.disasm(raw, BASE+rva))[-1].mnemonic, 'ret')
        exports = {s.name: s.address for s in self.pe.DIRECTORY_ENTRY_EXPORT.symbols}
        self.assertEqual(exports, {b'GetLoadInfo':0x4510, b'GetSprite':0x4540,
                                   b'GetFilmstrip':0x4620, b'GetDLLVersion':0x4670})
        factory = self.asm(0x4540)
        for line in ['mov eax, dword ptr [edi + 0x308]', 'push 0xcc8',
                     'call 0x10002de0', 'lea esi, [eax + 0xae8]']:
            self.assertIn(line, factory)

    def test_canonical_area_slots_and_constructor_owners(self):
        for slot, body in {8:0x3160, 0x1c:0x3ef0, 0x30:0x3350, 0x7c:0x33a0,
                           0x8c:0x33c0, 0x90:0x3ed0, 0xcc:0x2ef0, 0xe8:0x2f00,
                           0xf0:0x3330, 0xf4:0x3210, 0xf8:0x43f0,
                           0x138:0x4000, 0x13c:0x4480}.items():
            self.assertEqual(self.word(0x736c + slot), BASE + body)
        ctor = self.asm(0x2de0)
        for offset in range(0xc88, 0xcbc, 4):
            self.assertIn(f'mov dword ptr [esi + {hex(offset)}], edi', ctor)
        for rva in [0x2ef0, 0x2f00]:
            self.assertEqual(self.pe.get_data(rva, 3), bytes.fromhex('32c0c3'))

    def test_inherited_area_entry_exit_movement_and_mode_exports(self):
        exe = pefile.PE(str(GAME/'Petz 5.exe'))
        exports = {s.ordinal: s.address+exe.OPTIONAL_HEADER.ImageBase for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        imports = {i.address: i.ordinal for d in self.pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
        expected = {0x3c:0x4cfdb0, 0x40:0x4cfdb0, 0x54:0x4932b0,
                    0x70:0x4ad4b0, 0x74:0x4ad4c0, 0x78:0x4aefd0,
                    0x84:0x4af810, 0xe4:0x4b2670}
        for slot, address in expected.items():
            thunk = self.pe.get_data(self.word(0x736c+slot)-BASE, 6)
            self.assertEqual(thunk[:2], b'\xff\x25')
            self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]]], address)
        for address, body in [(0x4cfdb0,'b001c3'),(0x4932b0,'b802000000c3'),
                              (0x4ad4b0,'8b01ff6078'),(0x4ad4c0,'8b01ff607c'),(0x4b2670,'32c0c3')]:
            self.assertEqual(exe.get_data(address-exe.OPTIONAL_HEADER.ImageBase,len(bytes.fromhex(body))),bytes.fromhex(body))

    def test_each_entry_shelves_then_first_choice_only(self):
        a = self.asm(0x33c0)
        for line in ['push 0x3cac', 'call 0x10001110', 'push 2', 'push 4',
                     'push 0x1000982c', 'push 0xbb8',
                     'mov dword ptr [esp + 0x24], 0x2aa',
                     'mov dword ptr [esp + 0x28], 0x82',
                     'mov dword ptr [esp + 0x2c], 0x382',
                     'mov dword ptr [esp + 0x30], 0xe6']:
            self.assertIn(line, a)
        self.assertLess(a.index('call dword ptr [ebx + 0x2d8]'),
                        a.index('mov eax, dword ptr [esi + 0xc98]'))
        self.assertEqual(a.count('call dword ptr [0x10006008]'), 1)
        for line in ['mov eax, dword ptr [esi + 0xc98]', 'mov eax, dword ptr [esi + 0xc88]',
                     'sar eax, 2', 'mov ecx, 0x64', 'cmp edx, 0x32',
                     'jge 0x100034a9', 'call 0x100037d0', 'call 0x100034c0']:
            self.assertIn(line, a)
        self.assertEqual(a.count('jne 0x100034ae'), 2)

    def test_local_art_and_pump_refresh_inherit_empty_fix_rects(self):
        exe = pefile.PE(str(GAME/'Petz 5.exe'))
        exports = {s.ordinal:s.address+exe.OPTIONAL_HEADER.ImageBase for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        imports = {i.address:i.ordinal for d in self.pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
        for root in (0x6994,0x7054,0x6d0c):
            thunk = self.pe.get_data(self.word(root+0x1ac)-BASE,6)
            self.assertEqual(thunk[:2],b'\xff\x25')
            self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]]],0x4ad580)
        self.assertEqual(exe.get_data(0x4ad580-exe.OPTIONAL_HEADER.ImageBase,3),bytes.fromhex('c20400'))
        for root in (0x6650,0x6994,0x7054,0x6d0c):
            for slot,address in [(0x10,0x4b2670),(0x1c,0x4b2670),(0x20,0x4b2670),(0x1b0,0x4098f0)]:
                thunk=self.pe.get_data(self.word(root+slot)-BASE,6)
                self.assertEqual(thunk[:2],b'\xff\x25')
                self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]]],address)
        self.assertEqual(exe.get_data(0x4098f0-exe.OPTIONAL_HEADER.ImageBase,1),b'\xc3')

    def test_first_fill_reads_viewport_dwords_before_floor_and_explicit_gate(self):
        a = self.asm(0x3ef0)
        # Shell+2ac is the numeric left DWORD, not the RECT object itself.
        reads = ['mov ecx, dword ptr [eax + 0x2ac]',
                 'mov edx, dword ptr [eax + 0x2b4]',
                 'mov ebx, dword ptr [eax + 0x2b0]',
                 'mov edi, dword ptr [eax + 0x2b8]']
        indices = [a.index(line) for line in reads]
        self.assertEqual(indices, sorted(indices))
        floor = a.index('call dword ptr [eax + 0xbc]')
        self.assertLess(indices[-1], a.index('lea eax, [edx + ecx]'))
        self.assertLess(a.index('lea eax, [edx + ecx]'), floor)
        self.assertLess(a.index('lea eax, [ebx + edi]'), floor)
        self.assertLess(floor, a.index('test al, al'))
        self.assertLess(a.index('test al, al'),
                        a.index('mov dword ptr [esp + 0x18], 0x320'))

    def test_first_fill_cannon_and_five_shelf_toys_ignore_mode(self):
        a = self.asm(0x3ef0)
        for line in ['mov al, byte ptr [esp + 0x1c]', 'jne 0x10003feb',
                     'mov dword ptr [esp + 0x18], 0x320',
                     'mov dword ptr [esp + 0x1c], 0x1f4',
                     'call dword ptr [edx + 0x20]', 'call dword ptr [edx + 0x4c]']:
            self.assertIn(line, a)
        self.assertEqual(self.pe.get_string_at_rva(0x9a44), b'Circus Cannon')
        shelves = self.asm(0x1f90)
        self.assertIn('mov al, byte ptr [esp + 8]', shelves)
        self.assertIn('jne 0x10001fe9', shelves)
        self.assertEqual(sum('call dword ptr' in s for s in shelves), 5)
        for cell, rva, name in [(2,0x967c,b'Gold Hoop'), (5,0x9670,b'Short Stool'),
                                (6,0x9654,b'Red And Yellow Circus Ball'),
                                (3,0x9644,b'Confetti Ball'), (4,0x9644,b'Confetti Ball')]:
            i = shelves.index(f'push {cell}')
            self.assertEqual(shelves[i+1:i+3], ['push 0', f'push {hex(BASE+rva)}'])
            self.assertEqual(self.pe.get_string_at_rva(rva), name)
        self.assertNotIn('call dword ptr [0x10006008]', a + shelves)

    def test_band_eight_parts_share_only_two_random_offsets(self):
        a = self.asm(0x37d0)
        self.assertEqual(a.count('call ebx'), 2)
        self.assertEqual(a.count('push 0x3c7c'), 8)
        self.assertEqual(a.count('call 0x10002c90'), 8)
        self.assertEqual(a.count('push 0x10009a30'), 8)
        for line in ['sar ebp, 2', 'sar eax, 2', 'mov ecx, 0x32',
                     'mov ecx, 0xc8', 'add ebx, 0x226', 'add ebp, 0xdc']:
            self.assertIn(line, a)
        for offset in range(0xc98, 0xcb8, 4):
            self.assertTrue(any(f'[esi + {hex(offset)}]' in line and line.startswith('mov dword') for line in a))
        for rva, name in [(0x9a3c,b'Band'),(0x99f0,b'Bell'),(0x99b0,b'Cymbal'),
                          (0x9970,b'Drum'),(0x9930,b'Horns'),(0x98ec,b'SnareDrum'),
                          (0x98ac,b'Tuba'),(0x986c,b'Xylophone')]:
            self.assertEqual(self.pe.get_string_at_rva(rva), name)
            self.assertIn(f'push {hex(BASE+rva)}', a)

    def test_machine_four_parts_and_three_balloon_resources(self):
        a = self.asm(0x34c0)
        self.assertEqual(a.count('push 0x3c7c'), 1)
        self.assertEqual(a.count('push 0x3c6c'), 2)
        self.assertEqual(a.count('push 0x3c84'), 1)
        for rva, name in [(0x9858,b'Blln_M1.spr'),(0x9864,b'Machine'),(0x984c,b'Dial01.spr'),
                          (0x9840,b'Dial02.spr'),(0x9790,b'Turn'),(0x9740,b'Handle.spr'),(0x974c,b'Pump')]:
            self.assertEqual(self.pe.get_string_at_rva(rva), name)
        for i, color in enumerate(['Red', 'Green', 'Blue']):
            self.assertEqual(self.pe.get_string_at_rva(self.word(0x9144+i*4)-BASE),
                             f'\\Resource\\Toyz\\{color} Balloon.toy'.encode())
        balloon = self.asm(0x2770)
        for line in ['sar eax, 2', 'mov ecx, 3', 'idiv ecx',
                     'mov edx, dword ptr [edx*4 + 0x10009144]',
                     'call dword ptr [0x100063dc]', 'call dword ptr [0x1000634c]']:
            self.assertIn(line, balloon)

    def test_exit_keeps_band_machine_until_area_destruction(self):
        kill = self.asm(0x3ed0)
        self.assertEqual(sum(line.startswith('call ') for line in kill), 1)
        self.assertIn('mov ecx, dword ptr [esi + 0xcb8]', kill)
        self.assertIn('mov dword ptr [esi + 0xcb8], 0', kill)
        destructor = self.asm(0x2f50)
        for offset in range(0x1a0, 0x1c4, 4):
            self.assertIn(f'mov ecx, dword ptr [esi + {hex(offset)}]', destructor)
        self.assertEqual(destructor.count('call 0x10004c30'), 3)
        self.assertIn('call dword ptr [0x100064f0]', destructor)
        # Complete code-section scan, not a claim about arbitrary external callers.
        direct_callers = []
        for section in self.pe.sections:
            if section.Characteristics & 0x20:
                md = Cs(CS_ARCH_X86, CS_MODE_32)
                md.skipdata = True
                direct_callers.extend(i.address for i in md.disasm(section.get_data(), BASE+section.VirtualAddress)
                                      if i.mnemonic in ('call','jmp') and i.op_str == '0x10003e10')
        self.assertEqual(direct_callers, [])
        self.assertEqual(self.pe.get_data(0x7eb0,16), bytes.fromhex('ffffffffe058001000000000e9580010'))
        # State1 cleanup receives the +ae8 subobject and unlinks +184=c6c;
        # state0 invokes the complete DownloadArea destructor, not child loops.
        self.assertEqual(self.pe.get_data(0x58e0,9), bytes.fromhex('8b4df0ff25f0640010'))
        self.assertEqual(self.pe.get_data(0x58e9,9), bytes.fromhex('8b4df081c184010000'))

    def test_composition_automatic_storage_and_machine_coordinates(self):
        entry, machine, band = (self.asm(rva) for rva in (0x33c0, 0x34c0, 0x37d0))
        self.assertEqual(self.pe.get_string_at_rva(0x982c), b'Circus_Shelves A')
        self.assertIn('sub esp, 0x14', entry)
        self.assertIn('sub esp, 0x20', machine)
        self.assertIn('sub esp, 0x14', band)
        self.assertLess(entry.index('mov ebx, dword ptr [edi]'), entry.index('call dword ptr [0x10006508]'))
        self.assertLess(entry.index('mov eax, dword ptr [esi + 0xc98]'), entry.index('mov dword ptr [esi + 0xcb8], edi'))
        for line in ['push 0xffff3ca6', 'push 0xffff3ce2', 'push 0xffff3d14',
                     'mov dword ptr [esp + 0x40], 0x178', 'mov dword ptr [esp + 0x44], 0xf9',
                     'mov dword ptr [esp + 0x2c], 0x1c4', 'mov dword ptr [esp + 0x30], 0x12d',
                     'mov dword ptr [esp + 0x2c], 0x17e', 'mov dword ptr [esp + 0x30], 0xf0',
                     'mov dword ptr [esp + 0x3c], 0x126', 'mov dword ptr [esp + 0x40], 0x10c',
                     'mov dword ptr [eax + 0x3c64], esi', 'mov dword ptr [eax + 0x3c68], edi']:
            self.assertIn(line, machine)
        self.assertEqual(machine.count('call esi'), 2)
        self.assertEqual(machine.count('call dword ptr [0x10006338]'), 2)
        self.assertEqual(machine.count('call 0x100022c0'), 3)
        self.assertNotIn('call 0x10002600', machine)

    def test_band_import_capture_and_parent_reload_order(self):
        a = self.asm(0x37d0)
        self.assertLess(a.index('mov ebx, dword ptr [0x10006008]'), a.index('mov edi, dword ptr [esi + 0xaec]'))
        i = a.index('call 0x10004700')
        self.assertEqual(a[i+1], 'mov edx, dword ptr [esp + 0x14]')
        self.assertIn('mov dword ptr [edx + 0x3b8c], edi', a[i+1:i+9])
        # The final Xylophone keeps its child in ESI rather than reloading the
        # pending automatic pointer used by the preceding six instruments.
        i = a.index('mov esi, dword ptr [esi + 0xcb4]')
        self.assertEqual(a[i-1], 'mov edi, dword ptr [esi + 0xc98]')
        self.assertIn('mov dword ptr [esi + 0x3b8c], eax', a[i:])

    def test_host_cadence_gift_thresholds_and_native_retirement(self):
        update = self.asm(0x3160)
        self.assertEqual(update.count('mov ecx, 0x14'), 2)
        for line in ['mov byte ptr [eax + 1], 0', 'call dword ptr [0x100064f4]',
                     'cmp dword ptr [eax + 0x368], 0x32', 'call dword ptr [edx + 0x138]',
                     'cmp edx, 1', 'add eax, 0xf0']:
            self.assertIn(line, update)
        host = self.asm(0x4000)
        for line in ['cmp edx, 0x50', 'jl 0x10004344', 'push 0x3fa', 'push 0x3f1',
                     'cmp edx, 0x1e', 'cmp edx, 0x14', 'and eax, 1',
                     'mov eax, dword ptr [eax*4 + 0x10009150]', 'push 0x63', 'push 0x2a']:
            self.assertIn(line, host)
        for i, name in enumerate(['Striped Circus Ball','Red and Yellow Circus Ball']):
            self.assertEqual(self.pe.get_string_at_rva(self.word(0x9150+i*4)-BASE),
                             f'\\Resource\\Toyz\\{name}.toy'.encode())
        retire = self.asm(0x4480)
        for line in ['push 0x29a','push 5','call dword ptr [eax + 0x3a0]',
                     'call dword ptr [edx + 0x6c]', 'mov byte ptr [esi + 0xc84], 0']:
            self.assertIn(line, retire)

    def test_regions_boundary_and_no_own_realinit_lair_allocations(self):
        regions = self.asm(0x3210)
        self.assertEqual(regions.count('call edi'), 5)
        self.assertEqual(regions.count('add ecx, 0xd0'), 3)
        self.assertIn('add ecx, 0x208', regions)
        self.assertIn('add ecx, 0x1d4', regions)
        self.assertIn('call dword ptr [0x10006500]', self.asm(0x3350))
        self.assertNotIn('call dword ptr [0x10006338]', self.asm(0x3350))
        self.assertIn('call dword ptr [0x10006504]', self.asm(0x33a0))

    def test_deleting_head_adjustor_scalar_flags_and_shelf_dimensions(self):
        self.assertEqual(self.word(0x7340+8), BASE+0x4cf0)
        self.assertEqual(self.word(0x7360), BASE+0x2f10)
        self.assertEqual(self.pe.get_data(0x4cf0,11), bytes.fromhex('81e9d4010000e915e2ffff'))
        scalar = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(0x2f10,53),BASE+0x2f10)]
        self.assertEqual(scalar, ['push esi','lea esi, [ecx - 0xae8]',
            'lea ecx, [esi + 0xae8]','call 0x10002f50','lea ecx, [esi + 0xcbc]',
            'call dword ptr [0x10006334]','test byte ptr [esp + 8], 1','je 0x10002f3f',
            'push esi','call dword ptr [0x10006348]','add esp, 4','mov eax, esi','pop esi','ret 4'])
        self.assertEqual(self.word(0x6650+0x2d8), BASE+0x1370)
        dimensions = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(0x1416,0x145d-0x1416),BASE+0x1416)]
        for line in ['mov ebx, dword ptr [esp + 0x464]', 'mov ebp, dword ptr [esp + 0x468]',
                     'imul ecx, ebp','mov dword ptr [esi + 0x3c70], ebx',
                     'mov dword ptr [esi + 0x3c74], ebp','idiv ebx','idiv ebp']:
            self.assertIn(line, dimensions)


if __name__ == '__main__':
    unittest.main()
