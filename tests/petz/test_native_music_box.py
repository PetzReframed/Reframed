import os,re,hashlib,struct,unittest
from pathlib import Path
import pefile,capstone
from server.petz.native_family_room_toy_inventory import INVENTORY
from server.petz.native_enchanted_box_inventory import FILE_INVENTORY
from server.petz.ballz_version_conversion import ballz_version15

GAME=os.environ.get('PETZ_GAME_DIR')
MD=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)

def module(name):
    return pefile.PE(str(Path(GAME)/'Resource/Toyz'/(name+'.toy')))

def imports(p):
    e=pefile.PE(str(Path(GAME)/'Petz 5.exe'),fast_load=True);e.parse_data_directories([pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_EXPORT']])
    exports={s.ordinal:s.address+0x400000 for s in e.DIRECTORY_ENTRY_EXPORT.symbols}
    return {s.address:exports[s.ordinal] for entry in p.DIRECTORY_ENTRY_IMPORT for s in entry.imports if s.name is None and s.ordinal in exports}

def slot(p,table,offset):
    return struct.unpack('<I',p.get_data(table+offset,4))[0]

def thunk(p,iat,address):
    """EXE function behind a module table entry (a jmp [iat] thunk), or None for module code."""
    row=list(MD.disasm(p.get_data(address-0x10000000,6),address))
    if row and row[0].mnemonic=='jmp' and '[' in row[0].op_str:
        return iat.get(int(row[0].op_str.split('[')[1].split(']')[0],16))
    return None

def normalized(p,start,end):
    """Instruction text with module-internal addresses masked."""
    return [(i.mnemonic,re.sub(r'0x100[0-9a-f]{5}','MOD',i.op_str)) for i in MD.disasm(p.get_data(start,end-start),0x10000000+start)]

def instructions(p,start,end):
    return list(MD.disasm(p.get_data(start,end-start),0x10000000+start))

@unittest.skipUnless(GAME,'original installation required')
class MusicBoxEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.p=module('Music Box');cls.iat=imports(cls.p)

    def test_module_bodies_are_pinned(self):
        self.assertEqual(hashlib.sha256(self.p.__data__).hexdigest(),'45bdbd508ef248243bb832af7bddb459cd7db3ca657f8dd84447dab43045c517')
        for start,end,digest in [
            (0x1110,0x128f,'3a96ff5bd35ef790561a6230d42e23ce9a9d1859d200cb86346df07eacbb6792'),  # constructor
            (0x1290,0x12a8,'11688a936bef016a8dd1edea2c6c2b9f1227f27c3bdfd14a285fef9a6eb078cc'),  # +1b0
            (0x12b0,0x12b7,'178e1f749e1ac681b8c979f32d47b7a7b32baa18d9e7533dadc2e32873b37b08'),  # +2ec
            (0x12c0,0x12dd,'99fccc64279057d3f656f5707426e81a199f7f4ade47f3279bc77faa31327d5d'),  # +268
            (0x12e0,0x130b,'a3c85325af63765ee839859761d09be08ca5501a4d264af1ebb7cfba343d6ae3'),  # deleting destructor
            (0x1310,0x140f,'07a586439d56a286bd43d58d392aa17128824b9955a879606552fbca4402f2bf'),  # destructor
            (0x1410,0x1836,'eacc6990cbc765318d5e452e12134c31f5957cfac97bf2889021c1934f00c65b'),  # +2e4
            (0x1a10,0x1cf0,'59155e4e91f5ae67c225962fab1e0b268fe3ec7f4665507cf03b8cf308b10f1a'),  # Host RunClicks
            (0x1cf0,0x20ad,'4404c8c541669f80976f80cecb58f05c609842be50d28bdb8972822e063cdf49'),  # Host RunUpdate
            (0x20b0,0x20ce,'0383213f82a7e807863903df7fdcbac1443a7245dd14c9efca387fa608643e16'),  # +198
            (0x20d0,0x212e,'6db9434b2f38098ff6f446f44d7864e36e89848c35e9a5b7cc31df93c540d8d5'),  # +19c
            (0x2130,0x22fe,'8f2363f7f654f2f819fe8b65af6708a864c8c4dc5cbef02c41f4d199431f1153'),  # +1ac
            (0x2300,0x232e,'71736541f00b34f34949b242ef75eb8f84cd8eb357301f1471d0c722cf933bba'),  # +274
            (0x2330,0x23a3,'7a5861bf98a8c5e23566cc0dbd4c057a5a70330e6301cd2a2ced2d66dbb8d2d8'),  # +2f0
            (0x23b0,0x2431,'60b4a65ff5c9024b686bf03b63131ca2c7a8b4832d8dc3bcd1447065f9cdc353'),  # +1fc
            (0x2440,0x24bd,'dbdc6f1a28c84c9a051d8551f68db1ea1a2e6b55452ab5334a88e5e3498931fa'),  # +74
            (0x24c0,0x2688,'70de3ce28c968a874db4f217924558f062a9402d760b69c278b406f5b930869c'),  # +1ec
            (0x2b10,0x2c46,'1f183b6b162b40a3d6ba9f1ec125ae35216a66256f4640d95dd008eaae66da43'),  # goal Execute
            (0x35f0,0x3ac1,'489037aefd407dfbd6240e65430b6c11fabab2f5bc26eff98e303a8c31ab36ed'),  # plan Execute
            (0x3af0,0x3beb,'8858f54dee8638fdb9e49c694236dae1d219889ff22bf732a75e7959a3882ba0'),  # plan +c
            (0x3bf0,0x3ceb,'22b984496c6867bfa2ce3d962632f167aa4c9835f61f74d4637c680620f5e41e'),  # plan +10
            (0x3cf0,0x3de4,'bb104cc56b6e23df6130feb9512abfe0198e84c307c7b1c1c943846d0931187c'),  # plan +14
            (0x3e30,0x4034,'593aa07949efe996bd254705ff0fd4c27af28853c9ab6d5a3fef2c2400b15221'),  # state Execute
            (0x4070,0x410e,'4e60dc4a90851671a1d7f0328fda8c67a1759cba377b435cf5e3eeb5b7d2c8d3')]: # GetSprite
            self.assertEqual(hashlib.sha256(self.p.get_data(start,end-start)).hexdigest(),digest,hex(start))

    def test_get_sprite_and_constructor_layout(self):
        rows=instructions(self.p,0x4070,0x410e)
        self.assertIn(('push','0x3cf4'),[(i.mnemonic,i.op_str) for i in rows])
        self.assertEqual(self.p.get_string_at_rva(0x816c),b'Sprite_MBox_H1')
        ctor=[(i.mnemonic,i.op_str) for i in instructions(self.p,0x1110,0x128f)]
        for store in ['dword ptr [esi + 0x130], 0x10006894','dword ptr [esi + 0x3434], 0x1000688c','dword ptr [esi], 0x10006598','dword ptr [esi + 0x3430], 0x10006564','dword ptr [esi + 0x364c], 0x10006554','dword ptr [ecx + esi + 0x130], 0x10006544','dword ptr [esi + 0x366c], 5']:
            self.assertIn(('mov',store),ctor)
        self.assertIn(('lea','eax, [esi + 0x3ce8]'),ctor)
        self.assertEqual(self.iat[0x10006344],0x4eb7d0)  # ToySprite::ToySprite
        self.assertEqual(self.iat[0x10006340],0x463f60)  # PetzNew (the song vector at 3cb4)
        self.assertEqual(slot(self.p,0x6894,4),0x3bb8);self.assertEqual(slot(self.p,0x688c,4),0x8b4)

    def test_tables_differ_from_the_brush_only_in_module_slots(self):
        brush=module('Blue Dog Brush');biat=imports(brush)
        own,different=[],[]
        for offset in range(4,0x2ec,4):
            a=thunk(self.p,self.iat,slot(self.p,0x6598,offset));b=thunk(brush,biat,slot(brush,0x249c,offset))
            if a is None:own.append(offset)
            if a!=b:different.append(offset)
        self.assertEqual(own,[0x74,0x198,0x19c,0x1ac,0x1b0,0x1ec,0x1fc,0x268,0x274,0x2e4])
        self.assertEqual(different,[0x74,0x198,0x19c,0x1ac,0x1b0,0x1ec,0x1fc,0x268,0x274,0x2a8])
        self.assertEqual(thunk(self.p,self.iat,slot(self.p,0x6598,0x2a8)),0x4a8ce0)  # PlayFoleySound
        self.assertEqual(thunk(self.p,self.iat,slot(self.p,0x6598,0x2e0)),0x4eb900)  # ToySprite::InitToyResources
        self.assertEqual([slot(self.p,0x6598,o) for o in (0x2ec,0x2f0)],[0x100012b0,0x10002330])  # module virtuals past ToySprite
        self.assertEqual([slot(self.p,0x6564,o) for o in (0,8)],[0x10001a10,0x10001cf0])

    def test_properties_songs_and_registrations(self):
        body=[(i.mnemonic,i.op_str) for i in instructions(self.p,0x1410,0x1836)]
        for value in ['0x11','0xd','0x70','0x61fd','0x4e93']:self.assertIn(('push',value),body)
        self.assertEqual(self.p.get_string_at_rva(0x869c),b'PushA')
        self.assertEqual(self.p.get_string_at_rva(0x8694),b'*.wav')
        self.assertEqual(self.p.get_string_at_rva(0x6508),b'\\Resource\\Songz\\')
        self.assertEqual(self.p.get_string_at_rva(0x8664),b'\\Art\\Sprites\\Toyz\\MBox_H1\\Sounds_MBox_H1.txt')
        self.assertEqual(self.p.get_string_at_rva(0x8654),b'MusicBox_plan')
        self.assertEqual(self.p.get_string_at_rva(slot(self.p,0x8144,0)-0x10000000),b'MusicBox_behavior')
        for iat,target in [(0x100063ac,0x478420),(0x100063a0,0x4784a0),(0x1000639c,0x4785a0),(0x1000636c,0x478450),(0x10006394,0x48ba90),(0x1000638c,0x50bf60),(0x10006380,0x50c030),(0x10006374,0x50be90)]:
            self.assertEqual(self.iat[iat],target)
        # Every *.wav in Resource\Songz is mounted, in the installed directory's name order.
        names=sorted((p.name for p in (Path(GAME)/'Resource/Songz').iterdir() if p.suffix.lower()=='.wav'),key=str.upper)
        self.assertEqual([row['relativePath'] for row in FILE_INVENTORY],['Songz/'+name for name in names])

    def test_clicks_update_and_songs(self):
        clicks=[(i.mnemonic,i.op_str) for i in instructions(self.p,0x1a10,0x1cf0)]
        update=[(i.mnemonic,i.op_str) for i in instructions(self.p,0x1cf0,0x20ad)]
        for body in (clicks,update):
            self.assertIn(('mov','ecx, 0xe1'),body);self.assertIn(('push','0x11'),body)
        self.assertIn(('add','edx, 0x2a3'),clicks);self.assertIn(('push','0xd'),clicks)
        self.assertIn(('mov','ecx, 0x3c'),update);self.assertIn(('push','0xd'),update)
        for iat,target in [(0x100063cc,0x48c680),(0x100063c4,0x48c040),(0x100063d0,0x4cefd0),(0x10006350,0x48c930),(0x100063c0,0x4a7070),(0x100063e4,0x4a7670),(0x100063d4,0x66a098)]:
            self.assertEqual(self.iat[iat],target)
        for rva,name in [(0x86bc,b'ShutA'),(0x86c4,b'OpenA'),(0x86cc,b'SpinA'),(0x86d4,b'GrabbedA'),(0x86e0,b'GrabbedB'),(0x86ec,b'DroppedA'),(0x86f8,b'DroppedB'),(0x8704,b'RestingA'),(0x8710,b'RestingB')]:
            self.assertEqual(self.p.get_string_at_rva(rva),name)
        love=[(i.mnemonic,i.op_str) for i in instructions(self.p,0x2330,0x23a3)]
        for c in ['0x5c','0x4c','0x6c','0x4f','0x6f','0x56','0x76','0x45','0x65']:self.assertTrue(any(op.endswith(c) for _,op in love),c)

    def test_song_owner_word_and_the_shared_sound_cache(self):
        # Original defect behind "a shut Music Box keeps playing": each of the three song starts passes owner 0 (a zeroed
        # register, the first of the four pushes), the cache hit compares that owner word and never the row's mixer, and
        # XSoundStopMine stops only rows of the caller's mixer. The port passes the box's own mixer as the owner word.
        rows={i.address:(i.mnemonic,i.op_str) for body in ((0x1a10,0x1cf0),(0x1cf0,0x20ad)) for i in instructions(self.p,*body)}
        for zero,push,call in [(0x10001bed,0x10001bf0,0x10001c33),(0x10001d08,0x10001d6b,0x10001d92),(0x10001d08,0x10001eeb,0x10001f1b)]:
            register=rows[push][1];self.assertEqual(rows[push][0],'push');self.assertEqual(rows[zero],('xor',f'{register}, {register}'))
            self.assertEqual(rows[call],('call','dword ptr [0x100063cc]'))
            self.assertEqual(len([a for a in rows if push<=a<call and rows[a][0]=='push']),4,'owner, effects, file name, result')
        self.assertEqual(self.iat[0x100063cc],0x48c680);self.assertEqual(self.iat[0x10006350],0x48c930)
        exe=pefile.PE(str(Path(GAME)/'Petz 5.exe'));body=lambda start,end:{i.address:(i.mnemonic,i.op_str) for i in MD.disasm(exe.get_data(start-0x400000,end-start),start)}
        hit=body(0x42f520,0x42f744)  # CDxSound::PlayCachedSound
        self.assertEqual([hit[a] for a in (0x42f584,0x42f589,0x42f58c,0x42f58f,0x42f591)],[('mov','edi, 0x65b4cc'),('mov','eax, dword ptr [ebp + 0x14]'),('mov','ecx, dword ptr [edi + 0x18]'),('cmp','eax, ecx'),('jne','0x42f5f2')])
        self.assertFalse(any('0x65b4e8' in operands for _,operands in hit.values()),'a hit never reads the mixer of the row')
        stop=body(0x4315a0,0x43168f)  # CDxSound::StopMySounds
        self.assertEqual([stop[a] for a in (0x4315a9,0x4315c5,0x4315ca,0x4315ce,0x4315d0,0x4315d2)],[('mov','dword ptr [esp + 8], ecx'),('mov','edi, 0x65b4e8'),('mov','eax, dword ptr [esp + 0x10]'),('mov','ecx, dword ptr [edi]'),('cmp','eax, ecx'),('jne','0x431669')])

    def test_original_double_click_is_separate_from_music_box_left_edge(self):
        exe=pefile.PE(str(Path(GAME)/'Petz 5.exe'))
        # WM_LBUTTONDBLCLK replaces the ordinary down state with a separate pulse.
        self.assertEqual(exe.get_dword_at_rva(0x429c+(0x203-0x201)*4),0x403ce5)
        self.assertEqual(exe.get_data(0x3d0b,8),bytes.fromhex('c6462e01c6462c00'))
        sampled={i.address:(i.mnemonic,i.op_str)for i in MD.disasm(exe.get_data(0x3370,0x216),0x403370)}
        self.assertEqual(sampled[0x403484],('mov','cl, byte ptr [esi + 0x2e]'))
        self.assertEqual(sampled[0x403487],('mov','byte ptr [eax + 0x2ee], cl'))
        self.assertEqual(sampled[0x4034cf],('mov','byte ptr [esi + 0x2e], bl'))
        clicks=instructions(self.p,0x1a10,0x1cf0);by_address={i.address:(i.mnemonic,i.op_str)for i in clicks}
        self.assertEqual(by_address[0x10001a8b],('mov','cl, byte ptr [eax + 0x2da]'))
        self.assertEqual(by_address[0x10001a93],('je','0x10001ce1'))
        self.assertEqual(by_address[0x10001a9b],('mov','cl, byte ptr [eax + 0x2db]'))
        self.assertEqual(by_address[0x10001aa3],('jne','0x10001ce1'))
        self.assertFalse(any('0x2ee' in i.op_str or '0x2ef' in i.op_str for i in clicks))

    def test_behaviour_copies_are_the_enchanted_box_bodies(self):
        box=module('Enchanted Box')
        for mine,theirs in [((0x26e0,0x2b0a),(0x2610,0x2a3a)),((0x2c50,0x2d1b),(0x2b80,0x2c4b)),((0x2d20,0x3517),(0x2c50,0x3447))]:
            self.assertEqual(normalized(self.p,*mine),normalized(box,*theirs))
        self.assertEqual([slot(self.p,0x68a0,o) for o in range(0,0x18,4)],[0x100018b0,0x10002b10,0x10001850,0x100026e0,0x10002c50,0x10002d20])
        self.assertEqual([slot(self.p,0x68cc,o) for o in range(0,0x18,4)],[0x10001940,0x100035f0,0x100018e0,0x10003af0,0x10003bf0,0x10003cf0])
        self.assertEqual([slot(self.p,0x68bc,o) for o in range(0,0xc,4)],[0x100019f0,0x10003e30,0x10001990])
        # The Respond body and its unwind funclets name the Music Box's own reference tables.
        raw=' '.join(i.op_str for i in instructions(self.p,0x2d20,0x35b0))
        self.assertIn('0x100068e8',raw);self.assertIn('0x100068fc',raw)

    def test_enchanted_box_copies_of_execute_plan_and_state(self):
        # The Enchanted Box registers the same goal, plan and state; their bodies sit 0xd0 lower.
        box=module('Enchanted Box')
        for start,end in [(0x2b10,0x2c46),(0x35f0,0x3ac1),(0x3af0,0x3de4),(0x3e30,0x4034)]:
            self.assertEqual(normalized(self.p,start,end),normalized(box,start-0xd0,end-0xd0),hex(start))
        self.assertEqual(list(box.get_data(0x3adc-0xd0,13)),list(self.p.get_data(0x3adc,13)))
        self.assertEqual([slot(box,0x3ac4-0xd0,o) for o in range(0,24,4)],[slot(self.p,0x3ac4,o)-0xd0 for o in range(0,24,4)])
        self.assertEqual([slot(box,0x68dc,o) for o in (4,0xc,0x10,0x14)],[0x10002a40,0x10002610,0x10002b80,0x10002c50])
        self.assertEqual([slot(box,0x6908,4),slot(box,0x68f8,4)],[0x10003520,0x10003d60])

    def test_patch_matches_the_catz_plush_with_its_own_fields(self):
        mine=normalized(self.p,0x24c0,0x2688);plush=normalized(module('Catz Plush'),0x1a70,0x1c38)
        self.assertEqual(len(mine),len(plush))
        changed=[(a[1],b[1]) for a,b in zip(mine,plush) if a!=b]
        self.assertEqual(changed,[('eax, dword ptr [edi + esi*4 + 0x3cc0]','eax, dword ptr [edi + esi*4 + 0x3c7c]'),('dword ptr [edi + esi*4 + 0x3cc0], edx','dword ptr [edi + esi*4 + 0x3c7c], edx'),('dword ptr [edi + 0x3ce0], ebx','dword ptr [edi + 0x3c9c], ebx'),('dword ptr [edi + 0x3ce4], esi','dword ptr [edi + 0x3ca0], esi')])
        self.assertEqual(self.iat[0x10006404],0x47d2f0)

    def test_goal_plan_and_state_constants(self):
        goal=[(i.mnemonic,i.op_str) for i in instructions(self.p,0x2b10,0x2c46)]
        self.assertIn(('cmp','edx, 0x1e'),goal);self.assertIn(('cmp','eax, 0x11'),goal);self.assertIn(('cmp','dword ptr [edi + 0x38], 0x62'),goal)
        self.assertEqual(self.p.get_string_at_rva(0x87b4),b'\\ptzfiles\\dog\\_dog_mbox_h1\\_dog_mbox_h1.scp')
        self.assertEqual(self.p.get_string_at_rva(0x8788),b'\\ptzfiles\\cat\\_cat_mbox_h1\\_cat_mbox_h1.scp')
        plan=[(i.mnemonic,i.op_str) for i in instructions(self.p,0x35f0,0x3ac1)]
        for base in ['0x186a9','0x186a6','0x186ac','0x186ab','0x186af']:self.assertIn(('add','eax, '+base),plan)
        for value in ['0x59','0x1d']:self.assertIn(('push',value),plan)
        self.assertEqual(list(self.p.get_data(0x3adc,13)),[0,5,5,5,1,2,5,5,3,5,5,5,4])  # phases 8,12,13,16,20
        self.assertEqual([slot(self.p,0x3ac4,o) for o in range(0,24,4)],[0x10003669,0x100036fe,0x1000394a,0x10003a41,0x10003a6b,0x100036ba])
        for body,cat in [((0x3af0,0x3beb),0x8c0),((0x3bf0,0x3ceb),0x8c4)]:
            self.assertIn(('call','dword ptr [edx + %s]'%hex(cat)),[(i.mnemonic,i.op_str) for i in instructions(self.p,*body)])
        self.assertEqual(self.iat[0x1000644c],0x4d32f0)  # PetSprite::NewState
        state=[(i.mnemonic,i.op_str) for i in instructions(self.p,0x3e30,0x4034)]
        for value in ['5','4','6']:self.assertIn(('push',value),state)
        self.assertIn(('push','0x14'),state)
        for iat,target in [(0x10006458,0x47e620),(0x10006454,0x490bc0),(0x10006450,0x490760),(0x1000645c,0x469cd0),(0x1000641c,0x4ba5a0)]:
            self.assertEqual(self.iat[iat],target)

    def test_dog_dance_frames_are_version_14_and_the_exe_wants_15(self):
        # Original bug: dogs never dance. Execute 2b10 passes the dog byte to +1ec, so
        # LoadDownloadedScripts (47d2f0) loads _DOG_MBOX_H1 frames first (LoadBreedFrames
        # 4534e0). The module's BHD/BDT are still version 14 (Petz 3); _LoadBallzHeader and
        # GetRawFramePtr require 15, the load throws code 9, the catch unloads the scripts and
        # +1ec returns false. Cats load no frames (byte 0) and dance.
        res={}
        for t in self.p.DIRECTORY_ENTRY_RESOURCE.entries:
            for n in t.directory.entries:
                l=n.directory.entries[0];res[(str(t.name),str(n.name))]=self.p.get_data(l.data.struct.OffsetToData,l.data.struct.Size)
        bhd,bdt=res[('BHD','_DOG_MBOX_H1')],res[('BDT','_DOG_MBOX_H10')]
        self.assertEqual(struct.unpack_from('<4h',bhd,0),(0xc66,14,14,67))  # header size, frame size, VERSION 14, 67 balls
        self.assertEqual(struct.unpack_from('<ih',bdt,0),(len(bdt),14))
        self.assertTrue(bdt[6:].startswith(b'PFM_[V3.014] (c) 1997 PF.Magic'))
        exe=pefile.PE(str(Path(GAME)/'Petz 5.exe'),fast_load=True);base=exe.OPTIONAL_HEADER.ImageBase
        self.assertEqual(exe.get_data(0x451ae5-base,10).hex(),'668b4304663d0f00746a')  # BHD: cmp word [ebx+4],15 / je
        self.assertEqual(exe.get_data(0x452242-base,10).hex(),'668b4204663d0f00746c')  # BDT (GetRawFramePtr): the same test
        self.assertEqual(exe.get_data(0x451b1f-base,10).hex(),'c705c096660009000000')  # error code 9
        self.assertEqual(exe.get_string_at_rva(0x63fbb8-base),b'###ERROR!  File %s is corrupt.  Verison number is %ld and should be %ld')
        # The scripts themselves are sound: 18 new dog actions cover every id PushDogAction asks for.
        magic=len(b'PFM_[V2.001] (c) 1997 PF. Magic, Inc. Lets not talk about me.')+1
        for name,count,new,asked in [('_DOG_MBOX_H1',19,18,[100006,100009,100011,100012,100015]),('_CAT_MBOX_H1',16,14,[100003,100006,100008,100009,100012])]:
            d=res[('SCP',name)];self.assertEqual(struct.unpack_from('<i',d,magic+16)[0],count)
            ids=[struct.unpack_from('<i',d,magic+20+i*32)[0] for i in range(count)]
            self.assertEqual(sum(i>=100000 for i in ids),new);self.assertTrue(all(a<100000+new for a in asked),name)
        self.assertEqual(struct.unpack_from('<i',res[('SCP','_DOG_MBOX_H1')],magic+12)[0],1)  # one downloaded pose: the dog script needs its frames

    def test_plan_visibility_reads_rect_edges_and_requires_thirty_pixel_overlap(self):
        rows={i.address:(i.mnemonic,i.op_str) for i in instructions(self.p,0x3991,0x3a3f)}
        expected={0x1000399d:('add','ebp, 0x2ac'),
                  0x100039a3:('call','dword ptr [eax + 0x28]'),
                  0x100039a6:('mov','edx, dword ptr [ebp]'),
                  0x100039b4:('mov','ecx, dword ptr [ebp + 4]'),
                  0x100039c6:('mov','ebx, dword ptr [ebp + 8]'),
                  0x100039cf:('mov','ebp, dword ptr [ebp + 0xc]'),
                  0x10003a15:('cmp','eax, 0x1e'),
                  0x10003a18:('jl','0x10003a25'),
                  0x10003a1c:('cmp','ecx, 0x1e'),
                  0x10003a1f:('jge','0x100036ba'),
                  0x10003a25:('mov','byte ptr [edi + 0x6c], 1'),
                  0x10003a2f:('push','8'),
                  0x10003a34:('call','dword ptr [edx + 0x68]')}
        self.assertEqual({address:rows[address] for address in expected},expected)

    def test_inventory_rows_come_from_the_module(self):
        row=next(r for r in INVENTORY if r['container']=='Toyz/Music Box.toy')
        data=(Path(GAME)/'Resource/Toyz/Music Box.toy').read_bytes()
        self.assertEqual((row['size'],row['sha256']),(len(data),hashlib.sha256(data).hexdigest()))
        names=[]
        for t in self.p.DIRECTORY_ENTRY_RESOURCE.entries:
            for n in t.directory.entries:
                for l in n.directory.entries:names.append(((str(t.name) if t.name else str(t.id)),(str(n.name) if n.name else str(n.id)),l.data.struct.OffsetToData,l.data.struct.Size))
        # The dog dance frames travel converted to version 15 (bug fix): same source rows, new bytes.
        converted={('BDT','_DOG_MBOX_H10'),('BHD','_DOG_MBOX_H1')}
        self.assertEqual({(r['type'],r['name']) for r in row['resources'] if 'conversion' in r},converted)
        self.assertTrue(all(r['conversion']=='bhd14-to-bhd15-v1' for r in row['resources'] if 'conversion' in r))
        sizes={(t,n):s for t,n,_,s in names}
        self.assertEqual([(r['type'],r['name'],r['offset'],sizes[(r['type'],r['name'])] if (r['type'],r['name']) in converted else r['size']) for r in row['resources']],names)
        for r in row['resources']:
            source=data[r['offset']:r['offset']+sizes[(r['type'],r['name'])]]
            if (r['type'],r['name']) in converted:source=ballz_version15(r['type'],source)
            self.assertEqual(hashlib.sha256(source).hexdigest(),r['sha256']);self.assertEqual(len(source),r['size'])

if __name__=='__main__':unittest.main()
