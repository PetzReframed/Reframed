"""Original Box factories are two concrete actors each, not TreatBox aliases."""
import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


MODULES = [
    dict(name='Xmas Ornament Box', sha='7fc3c66d61cc42389b14d792f2cc597ee2b6dd3be9da8977e9f835446d96bb96',
         text_size=11234, text_sha='96016b47457b1d6125e8efd4d298cb7810b20a96eb0e7894346a01e1016e2778',
         factory=0x2780, jump=0x2908, branches=(0x27a7,0x282b,0x28ac,0x28ac,0x28cd),
         box=(0x3ccc,0x3cc0,0x4fd0,0x4f9c,0x52cc,0x1d20),
         decoration=(0x3c7c,0x3c70,0x4c74,0x4c40,0x4f70,0x1110),
         box_slots={0:0x2970,0x1a4:0x1f10,0x1a8:0x1e10,0x1ac:0x2080,0x2e4:0x23f0,0x2e8:0x1ef0,0x2ec:0x23a0,0x2f0:0x2920},
         decoration_slots={0:0x29a0,0x19c:0x17f0,0x1a4:0x17c0,0x200:0x1780,0x2a8:0x1c80,0x2e0:0x1470,0x2e4:0x1660,0x2ec:0x11f0,0x2f0:0x1200},
         box_host={0:0x24f0,0x14:0x1ff0},decoration_host={}),
    dict(name='Xmas Light Box', sha='4876e7e0221b4435d069f5fc28499119ab27db958d101b082daf24e238e521be',
         text_size=12818, text_sha='694ca87a87d1b497e56d6cc406dc4c10418a2e4d80638653433ac52b785bbab0',
         factory=0x2d20, jump=0x2ea8, branches=(0x2d47,0x2dcb,0x2e4c,0x2e4c,0x2e6d),
         box=(0x3cdc,0x3cd0,0x5fec,0x5fb8,0x62e8,0x2250),
         decoration=(0x3c84,0x3c78,0x5c88,0x5c54,0x5f8c,0x1110),
         box_slots={0:0x2f10,0x1a4:0x2440,0x1a8:0x2340,0x1ac:0x25b0,0x2e4:0x29b0,0x2e8:0x2420,0x2ec:0x2960,0x2f0:0x2ec0},
         decoration_slots={0:0x2f40,0x19c:0x1880,0x1a4:0x1850,0x200:0x1810,0x2a8:0x21d0,0x2e0:0x14b0,0x2e4:0x16d0,0x2ec:0x1210,0x2f0:0x1220,0x2f4:0x1230,0x2f8:0x1240},
         box_host={0:0x2ab0,0x14:0x2520},decoration_host={8:0x2080}),
]


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class XmasDecorationSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        game=Path(os.environ['PETZ_GAME_DIR'])
        cls.modules=[(meta,pefile.PE(str(game/'Resource/Toyz'/(meta['name']+'.toy')))) for meta in MODULES]
        cls.md=Cs(CS_ARCH_X86,CS_MODE_32)

    def test_full_original_modules_and_complete_code(self):
        for meta,pe in self.modules:
            with self.subTest(module=meta['name']):
                self.assertEqual(hashlib.sha256(pe.__data__).hexdigest(),meta['sha'])
                self.assertEqual(hashlib.sha256(pe.get_data(0x1000,meta['text_size'])).hexdigest(),meta['text_sha'])

    def test_shared_routes_are_original_imports_for_both_final_classes(self):
        game=Path(os.environ['PETZ_GAME_DIR'])
        exe=pefile.PE(str(game/'Petz 5.exe'))
        exports={e.ordinal:e.address+0x400000 for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for meta,pe in self.modules:
            imports={i.address:exports.get(i.ordinal) for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports}
            def target(table,slot):
                pointer=struct.unpack('<I',pe.get_data(table+slot,4))[0]
                thunk=pe.get_data(pointer-0x10000000,6)
                self.assertEqual(thunk[:2],b'\xff\x25')
                return imports[struct.unpack('<I',thunk[2:])[0]]
            for name in ('box','decoration'):
                root,host=meta[name][2:4]
                for slot,address in {0x3c:0x4a8180,0x40:0x4a82b0,0x70:0x48d230,
                                     0x74:0x4ac7e0,0x1a0:0x4a7780,0x1bc:0x4a7bb0,0x1fc:0x4ebdb0}.items():
                    self.assertEqual(target(root,slot),address)
                for slot,address in {4:0x4a7500,0xc:0x4c15d0,0x10:0x4c18d0,
                                     0x1c:0x519180,0x28:0x4a7e00,0x2c:0x4a7e00}.items():
                    self.assertEqual(target(host,slot),address)
                if name=='box' or meta['name']=='Xmas Ornament Box':
                    self.assertEqual(target(host,8),0x58bd00)
                if name=='decoration':
                    self.assertEqual(target(root,0x1ac),0x4ad580)
                    self.assertEqual(target(host,0x14),0x4c1c60)

    def test_all_christmas_roots_inherit_use_and_physics_and_real_art_has_no_used_group(self):
        from server.petz.assets import PeFile
        game=Path(os.environ['PETZ_GAME_DIR'])
        exe=pefile.PE(str(game/'Petz 5.exe'))
        exports={e.ordinal:e.address+0x400000 for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for name,roots in [('Xmas Ornament Box',(0x4fd0,0x4c74)),('Xmas Light Box',(0x5fec,0x5c88)),('Xmas Tree',(0x4560,))]:
            path=game/'Resource/Toyz'/(name+'.toy');pe=pefile.PE(str(path));imports={i.address:exports.get(i.ordinal)for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports}
            for root in roots:
                for offset,target in [(0x274,0x4a88f0),(0x220,0x4a86e0),(0x2c0,0x4a9ac0)]:
                    pointer=pe.get_dword_at_rva(root+offset);thunk=pe.get_data(pointer-0x10000000,6)
                    self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(imports[struct.unpack('<I',thunk[2:])[0]],target)
            resources=PeFile(path)
            for resource in resources.resources:
                if resource.kind!='SPR':continue
                data=resources.get(resource.kind,resource.name);count=struct.unpack_from('<I',data)[0];base=4+4*count;names=[]
                for offset in struct.unpack_from('<'+'I'*count,data,4):
                    at=base+offset;length=data[at];names.append(data[at+1:at+1+length].decode('ascii'))
                self.assertNotIn('UsedA',names,(name,resource.name))
                self.assertIn('AwayA' if resource.name.endswith('_AWAY') else 'RestingA',names)
        # Actual no-UsedA arm clears the holder with the source, then gates foley on speed.
        body=exe.get_data(0xa88f0,0x9c)
        self.assertEqual(hashlib.sha256(body).hexdigest(), 'b2c5460660b3233a9de6a9b6e88abf1df9f159b66aa65837c98a914aaf5962db')
        asm={i.address:(i.mnemonic,i.op_str)for i in self.md.disasm(body,0x4a88f0)}
        for address,expected in [(0x4a8956,('mov','eax, dword ptr [esp + 8]')),(0x4a895c,('push','eax')),(0x4a895d,('push','0')),(0x4a8961,('call','dword ptr [edx + 0x220]')),(0x4a8967,('fld','qword ptr [esi + 0x3bd0]')),(0x4a8982,('call','dword ptr [edx + 0x2a8]'))]:self.assertEqual(asm[address],expected)
        self.assertEqual(struct.unpack('<d',exe.get_data(0x1b5490,8))[0],30.0)

    def test_box_and_decoration_embedded_hosts_have_no_area_base(self):
        for meta,pe in self.modules:
            base=pe.OPTIONAL_HEADER.ImageBase
            u=lambda rva:struct.unpack('<I',pe.get_data(rva,4))[0]
            for kind in ('box','decoration'):
                host=meta[kind][3]
                col=u(host-4)-base
                self.assertEqual(u(col+4),0x3430)
                hierarchy=u(col+16)-base
                array=u(hierarchy+12)-base
                names=[]
                for i in range(u(hierarchy+8)):
                    descriptor=u(array+i*4)-base
                    name=u(descriptor)-base
                    names.append(pe.get_data(name+8,100).split(b'\0')[0])
                self.assertIn(b'.?AVHost@@',names)
                self.assertIn(b'.?AVToySprite@@',names)
                self.assertIn(b'.?AVAlpoSprite@@',names)
                self.assertNotIn(b'.?AVArea@@',names)

    def test_light_update_keeps_original_signed_thresholds_double_steps_and_group_spelling(self):
        pe=self.modules[1][1]
        asm=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(pe.get_data(0x2080,335),0x10002080)]
        self.assertEqual(asm[-1],'ret ')
        self.assertIn('call dword ptr [0x100053ec]',asm)
        self.assertIn('lea ecx, [eax + 1]',asm)
        self.assertIn('lea eax, [ecx + 1]',asm)
        self.assertIn('lea ecx, [eax - 1]',asm)
        self.assertIn('lea eax, [ecx - 1]',asm)
        self.assertIn('jge 0x100021ba',asm)
        self.assertIn('jle 0x100021ba',asm)
        self.assertEqual(asm.count('call dword ptr [edx + 0x1f8]'),2)
        for rva,value in [(0x8744,b'BlinkOnA'),(0x8738,b'HangingB'),(0x872c,b'BlickOffA'),(0x86f0,b'HangingA')]:
            self.assertEqual(pe.get_data(rva,32).split(b'\0')[0],value)

    def test_decoration_sound_frames_and_light_captured_root_survive_pan_then_chance(self):
        ornament=self.modules[0][1];light=self.modules[1][1]
        sound=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(ornament.get_data(0x1c80,147),0x10001c80)]
        self.assertIn('sub esp, 0x28',sound)
        self.assertIn('lea ecx, [esp + 0x18]',sound)
        self.assertIn('lea edx, [esp + 0x2c]',sound)
        sound=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(light.get_data(0x21d0,113),0x100021d0)]
        self.assertIn('sub esp, 0x14',sound)
        self.assertLess(sound.index('mov edi, dword ptr [esi]'),sound.index('call dword ptr [0x100053f0]'))
        self.assertLess(sound.index('call dword ptr [0x100053f0]'),sound.index('call dword ptr [edx + 0x2b8]'))
        self.assertLess(sound.index('call dword ptr [edx + 0x2b8]'),sound.index('call dword ptr [edi + 0x2a4]'))

    def test_factory_selector_zero_is_box_one_is_real_decoration(self):
        for meta,pe in self.modules:
            with self.subTest(module=meta['name']):
                self.assertEqual(struct.unpack('<5I',pe.get_data(meta['jump'],20)),tuple(0x10000000+a for a in meta['branches']))
                code=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(pe.get_data(meta['factory'],392),0x10000000+meta['factory'])]
                for kind in ['box','decoration']:
                    size,head,root,host,vb,ctor=meta[kind]
                    self.assertIn(f'push {size:#x}',code)
                    self.assertIn(f'call {0x10000000+ctor:#x}',code)
                    self.assertIn(f'mov dword ptr [esi], {0x10000000+root:#x}',code)
                    self.assertIn(f'mov dword ptr [esi + 0x3430], {0x10000000+host:#x}',code)
                    self.assertEqual(struct.unpack('<2i',pe.get_data(vb,8)),(-0x130,head-0x130))

    def test_exact_specialized_box_and_decoration_methods(self):
        for meta,pe in self.modules:
            for kind in ['box','decoration']:
                root=meta[kind][2]
                for offset,target in meta[kind+'_slots'].items():
                    with self.subTest(module=meta['name'],kind=kind,slot=hex(offset)):
                        self.assertEqual(struct.unpack('<I',pe.get_data(root+offset,4))[0],0x10000000+target)
                host=meta[kind][3]
                for offset,target in meta[kind+'_host'].items():
                    self.assertEqual(struct.unpack('<I',pe.get_data(host+offset,4))[0],0x10000000+target)

    def test_box_replenishment_recreates_its_own_selector_one(self):
        for meta,pe in self.modules:
            helper=meta['box_slots'][0x2f0]
            code=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(pe.get_data(helper,42),0x10000000+helper)]
            self.assertIn('push 1',code)
            self.assertIn('push 2',code)
            # The original factory helper performs real XDownload DLLNew and RTTI,
            # not a synthesized decoration or a forced successful dynamic cast.
            self.assertEqual(sum(i.startswith('call dword ptr') for i in code),1)
            self.assertEqual(sum(i.startswith('call 0x') for i in code),1)

    def test_complete_drop_bodies_and_native_owned_snapshot_unwind(self):
        cases=[(0,0x17f0,1156,'fb0dadec89643208332cbe47a364e2253ca2e1c6a564182bfa159ac1d64e4a38',0xa8,0x58d0,[-1,0,1,2,0,4,5,6,4,8,9,4,11,12]),
               (1,0x1880,2021,'9508dd1420e583a8b93273d08997e61c5fd5074c3ff9473462e9b7ddcc6ba42e',0xd0,0x6878,[-1,0,1,2,0,4,5,6,4,8,9,10,11,4,13,14,0,16,17])]
        for index,rva,size,digest,frame,eh,states in cases:
            pe=self.modules[index][1];body=pe.get_data(rva,size)
            self.assertEqual(hashlib.sha256(body).hexdigest(),digest)
            code=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(body,0x10000000+rva)]
            self.assertEqual(code[-1],'ret 8')
            self.assertIn(f'sub esp, {frame:#x}',code)
            self.assertIn('call dword ptr [edx + 0x1a4]',code)
            self.assertIn('call dword ptr [eax + 0x170]',code)
            magic,count,unwind=struct.unpack('<3I',pe.get_data(eh,12))
            self.assertEqual((magic,count),(0x19930520,len(states)))
            self.assertEqual([struct.unpack('<i',pe.get_data(unwind-0x10000000+i*8,4))[0] for i in range(count)],states)

    def test_light_wall_path_uses_actual_cursor_speed_and_summed_extended_rectangle(self):
        pe=self.modules[1][1]
        code=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(pe.get_data(0x1c28,0x1ed7-0x1c28),0x10001c28)]
        self.assertIn('add eax, 7',code)
        self.assertIn('call dword ptr [0x100053d0]',code) # Get_g_CursorSprite
        self.assertEqual(struct.unpack('<d',pe.get_data(0x58c0,8))[0],1)
        self.assertIn('test ah, 0x41',code) # NaN also follows the non-fast branch
        self.assertIn('call dword ptr [edx + 0xb0]',code)
        self.assertIn('imul ecx, edx',code)
        self.assertIn('add eax, ecx',code)
        self.assertIn('jge 0x10001d87',code)
        self.assertIn('mov dword ptr [esi + 0x3b6c], 0xffff3cb0',code)
        self.assertEqual(pe.get_data(0x2070,1),b'\xc3') # original diagnostic is RET

    def test_box_full_constructor_geometry_and_distinct_input_bodies(self):
        cases=[(0,[(0x1d20,233,'4e8eb4b9ff22901a716924e7e14c8bfe8ab17052740c7a858fd90c72a924a05a'),(0x2080,789,'f9ae5b6ce9003aa8607eb1319ef7baa2d6b1e087489cb922b91ab96d206e1022'),(0x24f0,595,'4c42d415228a4e129fd7e828bc3d602e80e34e19faa7032ade28fb214b71bc0a')]),
               (1,[(0x2250,233,'ac4757f1c9679e0e64d0df550ba6f747b9775b05ea666e81680f477367b57fbe'),(0x25b0,930,'a95dd462ca0e85dcf94a71f2236f183138bb0ec34b4d69e12b2b14dbc2eafb7e'),(0x2ab0,565,'40a13d90cb5b9d1a1d591953946ac4aacd89a2edb38dbf291d1cd910bd578f02')])]
        for index,rows in cases:
            pe=self.modules[index][1]
            for rva,size,digest in rows:
                body=pe.get_data(rva,size);self.assertEqual(hashlib.sha256(body).hexdigest(),digest)
                self.assertEqual(list(self.md.disasm(body,0x10000000+rva))[-1].mnemonic,'jmp' if rva in [0x2080,0x25b0] else 'ret')
            rva,size,_=rows[2];code=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(pe.get_data(rva,size),0x10000000+rva)]
            self.assertIn('sub esp, 0x10' if index else 'sub esp, 0x14',code)
            self.assertIn('call dword ptr [eax + 0x21c]',code)
            self.assertIn('mov dword ptr [eax + 0x514], 0xa',code)
            self.assertIn('push 0xd',code)
            # Ornament checks Case geometry after the rising edge; Light compares
            # its parent to Case before any mouse-state reads and has no EH frame.
            self.assertEqual('call dword ptr [edx + 0x28]' in code,index==0)
            self.assertEqual(any('fs:[0]' in instruction for instruction in code),index==0)


if __name__=='__main__':
    unittest.main()
