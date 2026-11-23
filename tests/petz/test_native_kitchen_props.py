"""Byte evidence for Kitchen.env's window/handle and sink sprites (InitTempAlpo 10002dd0)."""
import hashlib, os, struct, unittest
import capstone, pefile
from server.petz.import_assets import load_project_assets

BASE = 0x10000000
# (rva, size, sha256) of every local body these classes reach.
BODIES = [
    (0x1110, 0xec, '46e332d6ab83d6e84fd6f64d2d2d101e5e122ec2355473df2b1d55fdcf7e2958'),  # window ctor
    (0x1200, 0x5, '0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),   # +188 mov ax,0xd1
    (0x1210, 0x7, 'b803a63196143941133bc5e7b6e88b31b18d58e065b1283881b4884c5981cb59'),   # +1e4 GetActive (+3c60)
    (0x1220, 0xd, '1002ae778f3f052cb33538ca6a7661558927a795ef016da743b425f1008bce78'),   # +2dc SetActive
    (0x1230, 0xd, '37e91cb85fc6d911364f8af3364cdd8622fda9abc7ad4cb5f8b37f0c6d59370f'),   # +2e0 handle flag (+3c6c)
    (0x1240, 0x2b, '0a91dd127425fd7b3276dd1a1d70eb30d34da6c7ac34a745029b77a00f484e28'),  # window deleting body
    (0x1270, 0xc2, 'e823368d9271982a005f702889cabbbf708b39e790ead6bf8413333a8892649e'),  # window destructor
    (0x1340, 0x293, '4f3eef0bd9b668eab2f8c777e9bf2d00dfd8f3a4241c95628c6a18259d17f3e6'), # InitWind
    (0x15e0, 0x20, 'b8c0f4bafdc247be6fbafb4dc9c8404dbcfdb66f2b88d9557025c038810394f2'),  # filmstrip deleting body
    (0x1600, 0x282, '0befd35b9f67197476a294753849721c0cb2759e9cf98a1ff8435ea6986066df'), # window RunClicks (Host+0)
    (0x1890, 0x15d, 'a15dbb70b8e45fdc56f5cb9cc55030b23a0c3fb1e586ed259f0c76db64d56702'), # window RunUpdate (Host+8)
    (0x19f0, 0x1d, '237adb62673597dad71aaa91684a227d18b676ed1ae066926d33afc8ec2acd46'),  # window Draw -> Alpo 4ac7e0
    (0x1a10, 0x140, '99f2f57be425d516450c92e5a00b93ea7dd628f3255c4ac7a7918ef2cae7ce40'), # sink ctor
    (0x1b50, 0x5, '0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),   # +188 mov ax,0xd1
    (0x1b60, 0x7, '58ffb0843f7d6163b3992d909a13016e9358279edc736802b373a1c2086195f7'),   # +1e4 GetActive (+3c62)
    (0x1b70, 0x2b, '9e511bf15f1c3649976ef80d91cc1234191209ad9a1c734e89393d4902af8541'),  # sink deleting body
    (0x1ba0, 0xff, 'bf8cadbf7fcca214b3dfbf17163c4e5b082b8529181a9ae8ec4843bfb94fb675'),  # sink destructor
    (0x1ca0, 0x211, 'f70bd32059cd0a06350fb136a26b4a71319adb897fff1cf5c64f41c073f823cb'), # InitSink
    (0x1ed0, 0x39c, 'd23d6e7c3bee12393f8765c0eff09904ce43380fcc524fb03f745efcf8382dc6'), # sink RunUpdate (Host+8)
    (0x2270, 0x27, '4c1e54b35ba2bd3191fac1b56203789e761ec4e5b77a43fbd655021a4e7c1d0d'),  # sink +1ac
    (0x22a0, 0x61, '40ab32028c3773577a51975b3aa808ca98282c4f8af096c608da5a5c85fd3099'),  # sink Draw
    (0x35b0, 0x8, '3f3c2688567ab99601596770ae321c4663e525bf4f6b8004e7ea44f320df8ceb'),   # texture deleting thunk
    (0x35c0, 0xb, '13f41770a3aefa0627e3e82547f9d412016b8856e5384385cc06045af7e01f7f'),   # sink +364c deleting thunk
    (0x35d0, 0xb, 'd1eb2439f5b447c32a691842e88336b1aec6f7dc43fe6f0f3cc929343bf59600'),   # sink head deleting thunk
]
WINDOW_LOCAL = {0: 0x1240, 0x74: 0x19f0, 0x188: 0x1200, 0x1e4: 0x1210, 0x2d8: 0x1340, 0x2dc: 0x1220, 0x2e0: 0x1230}
SINK_LOCAL = {0: 0x1b70, 0x74: 0x22a0, 0x188: 0x1b50, 0x1ac: 0x2270, 0x1e4: 0x1b60, 0x2d8: 0x1ca0}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class KitchenPropEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        a = load_project_assets()
        raw = a.pe(a.resource_root / 'Area/Kitchen.env').data
        assert hashlib.sha256(raw).hexdigest() == '809e31bd1088d43b273eb05dd6be84c4f171544735530b17c5867d728ba0b6e2'
        cls.env = pefile.PE(data=raw)
        cls.nursery = pefile.PE(data=a.pe(a.resource_root / 'Area/Nursery.env').data)
        cls.exe = pefile.PE(os.path.join(os.environ['PETZ_GAME_DIR'], 'Petz 5.exe'))
        exports = {e.ordinal: e.address + 0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.imports = {}
        for pe in (cls.env, cls.nursery):
            cls.imports[id(pe)] = {i.address: exports.get(i.ordinal) for m in pe.DIRECTORY_ENTRY_IMPORT if m.dll == b'*invalid*' for i in m.imports}
        cls.md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def word(self, pe, rva):
        return struct.unpack('<I', pe.get_data(rva, 4))[0]

    def resolve(self, pe, table, slot):
        target = self.word(pe, table + slot)
        code = pe.get_data(target - BASE, 6)
        if code[:2] == b'\xff\x25':
            return self.imports[id(pe)][struct.unpack('<I', code[2:])[0]]
        return target

    def calls(self, rva, size):
        out = []
        for ins in self.md.disasm(self.env.get_data(rva, size), BASE + rva):
            if ins.mnemonic == 'call' and ins.op_str.startswith('dword ptr [0x'):
                out.append(self.imports[id(self.env)].get(int(ins.op_str[11:-1], 16)))
        return out

    def test_complete_local_bodies(self):
        for rva, size, digest in BODIES:
            self.assertEqual(hashlib.sha256(self.env.get_data(rva, size)).hexdigest(), digest, hex(rva))
        self.assertEqual(self.env.get_data(0x3530, 11), bytes.fromhex('81e94c360000e905ddffff'))  # window +364c thunk
        self.assertEqual(self.env.get_data(0x3540, 11), bytes.fromhex('81e9703c0000e9f5dcffff'))  # window head thunk

    def test_root_tables_match_the_nursery_window_except_the_local_slots(self):
        for table, local, end in ((0x56b0, WINDOW_LOCAL, 0x2e4), (0x5a2c, SINK_LOCAL, 0x2dc)):
            for slot in range(0, end, 4):
                target = self.resolve(self.env, table, slot)
                if slot in local:
                    self.assertEqual(target, BASE + local[slot], hex(slot))
                elif slot != 0x1ac:
                    self.assertEqual(target, self.resolve(self.nursery, 0x4650, slot), hex(slot))
        self.assertEqual(self.resolve(self.env, 0x56b0, 0x1ac), 0x4ad580)
        self.assertEqual(self.exe.get_data(0x4ad580 - 0x400000, 3), bytes.fromhex('c20400'))

    def test_host_member_head_and_virtual_base_tables(self):
        self.assertEqual([self.resolve(self.env, 0x567c, s) for s in (0, 4, 8)], [BASE + 0x1600, 0x4a7500, BASE + 0x1890])
        self.assertEqual([self.resolve(self.env, 0x59f8, s) for s in (0, 4, 8)], [0x4a7070, 0x4a7500, BASE + 0x1ed0])
        for slot in range(0xc, 0x30, 4):
            self.assertEqual(self.resolve(self.env, 0x567c, slot), self.resolve(self.nursery, 0x461c, slot))
            self.assertEqual(self.resolve(self.env, 0x59f8, slot), self.resolve(self.nursery, 0x461c, slot))
        self.assertEqual(self.word(self.env, 0x566c), BASE + 0x3530)
        self.assertEqual(self.word(self.env, 0x565c + 8), BASE + 0x3540)
        self.assertEqual(self.word(self.env, 0x59e8), BASE + 0x35c0)
        self.assertEqual(self.word(self.env, 0x59d8 + 8), BASE + 0x35d0)
        signed = lambda rva: struct.unpack('<2i', self.env.get_data(rva, 8))
        self.assertEqual(signed(0x599c), (-0x130, 0x3b40))
        self.assertEqual(signed(0x5994), (-4, 0x83c))
        self.assertEqual(signed(0x5d10), (-0x130, 0x3b60))
        self.assertEqual(signed(0x5d08), (-4, 0x85c))
        # Filmstrips use the module's own deleting body and the exe bounds body.
        self.assertEqual(self.word(self.env, 0x59cc), BASE + 0x15e0)
        self.assertEqual(self.word(self.env, 0x59a8), BASE + 0x35b0)
        self.assertEqual(self.resolve(self.env, 0x59a8, 0xc), 0x439490)

    def test_constructors_store_tables_and_the_sink_rolls_its_drip_delay(self):
        window = self.env.get_data(0x1110, 0xec)
        for value in (0x100056b0, 0x1000567c, 0x1000566c, 0x1000565c, 0x1000599c, 0x10005994):
            self.assertIn(struct.pack('<I', value), window)
        self.assertEqual(self.calls(0x1110, 0xec), [0x4a6700])
        sink = self.env.get_data(0x1a10, 0x140)
        for value in (0x10005a2c, 0x100059f8, 0x100059e8, 0x100059d8, 0x10005d10, 0x10005d08):
            self.assertIn(struct.pack('<I', value), sink)
        self.assertIn(bytes.fromhex('c686633c000001'), sink)          # mov byte [esi+3c63],1
        self.assertIn(bytes.fromhex('81c2c8000000'), sink)            # add edx,0xc8 after rand()>>2 %100
        self.assertEqual(self.calls(0x1a10, 0x140)[0], 0x4a6700)

    def test_initializers_load_strips_sounds_and_options(self):
        # LoadInfo, +1f4, PetzNew and three Petz5Filmstrip ctors (LoadFilmstrip/GetCommentIndex via ebx/ebp), JumpCut,
        # GetBounds(OpenA), XSoundInit, sprintf, GetInstData, Oberon::AddAlpo.
        self.assertEqual(self.calls(0x1340, 0x293), [0x4c8f70, None, 0x463f60, 0x434980, 0x434fe0, 0x434980, 0x434980, 0x4391e0, 0x48ba90, None, 0x477e40, 0x4cdca0])
        strings = lambda rva: self.env.get_data(rva - BASE, 64).split(b'\0')[0]
        body = self.env.get_data(0x1340, 0x293)
        for va, text in ((0x10008860, b'Window'), (0x1000880c, b'\\Art\\Sprites\\Area\\Kitchen\\Kitchen_HandleA.spr'), (0x100087dc, b'\\Art\\Sprites\\Area\\Kitchen\\Kitchen_HandleB.spr'), (0x1000883c, b'OpenA'), (0x100087a0, b'\\Art\\Sprites\\Area\\Kitchen\\Sounds_Area_Kitchen_Window.txt'), (0x100055d8, b"%s %d's Open")):
            self.assertIn(struct.pack('<I', va), body)
            self.assertEqual(strings(va), text)
        body = self.env.get_data(0x1ca0, 0x211)
        for va, text in ((0x100088f8, b'Sink'), (0x100088cc, b'\\Art\\Sprites\\Area\\Kitchen\\Kitchen_Sink.spr'), (0x100088c4, b'SinkA'), (0x1000888c, b'\\Art\\Sprites\\Area\\Kitchen\\Sounds_Area_Kitchen_Sink.txt'), (0x100055e8, b"%s %d's WarmPour"), (0x100055fc, b"%s %d's ColdPour")):
            self.assertIn(struct.pack('<I', va), body)
            self.assertEqual(strings(va), text)
        sink_calls = [c for c in self.calls(0x1ca0, 0x211) if c]
        self.assertEqual(sink_calls, [0x4c8f70, 0x463f60, 0x434980, 0x434c40, 0x434fe0, 0x4351a0, 0x4391e0, 0x48ba90, 0x4cdca0, 0x477e40, 0x477e40])
        self.assertIn(bytes.fromhex('ff92dc020000'), body)            # handle +2dc SetActive
        self.assertEqual(self.calls(0x1270, 0xc2)[-1], 0x4a6bf0)
        self.assertEqual([c for c in self.calls(0x1ba0, 0xff) if c], [0x4a6bf0])
        self.assertIn(bytes.fromhex('8b2d44530010'), self.env.get_data(0x1ba0, 0xff))  # ebp = CDataFile::SetInstData, called for WarmPour and ColdPour
        self.assertEqual(self.imports[id(self.env)][0x10005344], 0x477ab0)

    def test_original_window_destructor_leaks_both_owned_handle_filmstrips(self):
        # InitWind owns three distinct films. Its derived destructor and deleting
        # wrapper never visit either auxiliary owner; Alpo only deletes +3c24.
        md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        md.detail = True
        def instructions(pe, rva, size, base):
            rows = list(md.disasm(pe.get_data(rva, size), base + rva))
            self.assertEqual(rows[-1].address + rows[-1].size, base + rva + size)
            self.assertEqual(rows[-1].mnemonic, 'ret')
            return rows
        init = instructions(self.env, 0x1340, 0x293, BASE)
        by_address = {i.address: (i.mnemonic, i.op_str) for i in init}
        for address, offset in [(0x10001435, 0x3c24), (0x100014bd, 0x3c64), (0x10001513, 0x3c68)]:
            self.assertEqual(by_address[address], ('mov', f'dword ptr [esi + {hex(offset)}], ecx'))
        self.assertEqual(sum(i.mnemonic == 'push' and i.op_str == '0x150' for i in init), 3)
        self.assertEqual(self.calls(0x1340, 0x293).count(0x434980), 3)
        for rva, size in [(0x1240, 0x2b), (0x1270, 0xc2)]:
            for instruction in instructions(self.env, rva, size, BASE):
                for operand in instruction.operands:
                    if operand.type == capstone.x86.X86_OP_MEM:
                        self.assertNotIn(operand.mem.disp, [0x3c64, 0x3c68], hex(instruction.address))
        self.assertEqual(self.imports[id(self.env)][0x10005340], 0x4a6bf0)
        base = self.exe.get_data(0x4a6bf0 - 0x400000, 486)
        self.assertEqual(hashlib.sha256(base).hexdigest(), 'bf084abab0c3f9088e764ef3228948d02965a9531e836d3fa52cab4d6e4940e4')
        rows = instructions(self.exe, 0x4a6bf0 - 0x400000, 486, 0x400000)
        body = {i.address: (i.mnemonic, i.op_str) for i in rows}
        self.assertEqual(body[0x4a6c75], ('mov', 'ecx, dword ptr [esi + 0x3c24]'))
        self.assertEqual(body[0x4a6c83], ('call', 'dword ptr [edx]'))
        self.assertEqual(body[0x4a6c85], ('mov', 'dword ptr [esi + 0x3c24], ebx'))
        for instruction in rows:
            for operand in instruction.operands:
                if operand.type == capstone.x86.X86_OP_MEM:
                    self.assertNotIn(operand.mem.disp, [0x3c64, 0x3c68], hex(instruction.address))

    def test_window_phases(self):
        clicks = self.env.get_data(0x1600, 0x282)
        self.assertEqual([c for c in self.calls(0x1600, 0x282) if c], [0x4a7070, 0x4eace0, 0x4cefd0, 0x4eace0, 0x4cefd0])  # GetBounds/+2a4 go through ebx/vtables
        self.assertIn(bytes.fromhex('6a0e'), clicks)                   # close sound 14
        self.assertIn(bytes.fromhex('6a0d'), clicks)                   # open sound 13
        self.assertIn(bytes.fromhex('6a12'), clicks)                   # event 0x12
        self.assertIn(bytes.fromhex('6a11'), clicks)                   # event 0x11
        self.assertIn(bytes.fromhex('c78014050000 0a000000'.replace(' ', '')), clicks)  # Shell+514 = 10
        self.assertIn(bytes.fromhex('8a863c080000'), clicks)           # handle flag +3c6c gate
        self.assertEqual(clicks.count(struct.pack('<I', 0x10008868)), 4)  # ClosedA bounds, twice per handle
        update = self.env.get_data(0x1890, 0x15d)
        self.assertEqual(self.calls(0x1890, 0x15d)[0], 0x4a7670)
        for push in ('6a1e', '6a5a', '6a03'):
            self.assertIn(bytes.fromhex(push), update)
        self.assertEqual(update.count(bytes.fromhex('8a8632080000')), 2)  # ambient gated twice by +3c62
        self.assertIn(bytes.fromhex('b90d000000'), update)              # rand % 13
        self.assertEqual(self.calls(0x19f0, 0x1d), [0x4ac7e0])

    def test_sink_phases(self):
        update = self.env.get_data(0x1ed0, 0x39c)
        imports = [c for c in self.calls(0x1ed0, 0x39c) if c]
        self.assertEqual(imports[0], 0x4a7670)
        for expected in (0x42eb80, 0x48c810, 0x4eace0, 0x4cefd0, 0x4351a0):
            self.assertIn(expected, imports)
        for va, text in ((0x10008918, b'PourA'), (0x10008910, b'PourB'), (0x10008908, b'DripA'), (0x10008900, b'PourC')):
            self.assertIn(struct.pack('<I', va), update)
            self.assertEqual(self.env.get_data(va - BASE, 8).split(b'\0')[0], text)
        for snippet in ('83c002', '83c004', '83c20a', '83c00c', '83c102', '81c2c8000000', '6a018d4424286a01'):
            self.assertIn(bytes.fromhex(snippet), update)
        draw = self.env.get_data(0x22a0, 0x61)
        self.assertEqual([c for c in self.calls(0x22a0, 0x61) if c], [0x435010, 0x435080, 0x4ac7e0])
        self.assertIn(bytes.fromhex('663bf8'), draw)                    # cmp di,ax: skip the SinkA frame
        moved = self.env.get_data(0x2270, 0x27)
        self.assertIn(bytes.fromhex('ff9038020000'), moved)              # +238 GetMoved
        self.assertIn(bytes.fromhex('ff923c020000'), moved)              # +23c SetMoved(0)
        self.assertEqual(self.exe.get_data(0x420aa0 - 0x400000, 7), bytes.fromhex('8a81cc3b0000c3'))


if __name__ == '__main__':
    unittest.main()
