import os,re,hashlib,struct,unittest
from pathlib import Path
import pefile,capstone

GAME=os.environ.get('PETZ_GAME_DIR')
MD=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)

def module(name):
    return pefile.PE(str(Path(GAME)/'Resource/Toyz'/(name+'.toy')))

def exports():
    e=pefile.PE(str(Path(GAME)/'Petz 5.exe'),fast_load=True);e.parse_data_directories([pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_EXPORT']])
    return {s.ordinal:s.address+0x400000 for s in e.DIRECTORY_ENTRY_EXPORT.symbols}

def imports(p,ex):
    return {s.address:ex[s.ordinal] for entry in p.DIRECTORY_ENTRY_IMPORT for s in entry.imports if s.name is None and s.ordinal in ex}

def u32(p,va):
    return struct.unpack('<I',p.get_data(va-0x10000000,4))[0]

def target(p,iat,address):
    """EXE function behind a table entry (a jmp [iat] thunk), else the module address."""
    row=list(MD.disasm(p.get_data(address-0x10000000,6),address))
    if row and row[0].mnemonic=='jmp' and '[' in row[0].op_str:
        return iat.get(int(row[0].op_str.split('[')[1].split(']')[0],16))
    return ('module',address)

def text(p,va):
    return p.get_data(va-0x10000000,64).split(b'\0')[0].decode('latin1')

def body(p,start,end):
    """Instructions with module addresses replaced by the strings they name (or MOD)."""
    out=[]
    for i in MD.disasm(p.get_data(start-0x10000000,end-start),start):
        op=i.op_str
        for m in re.findall(r'0x100[0-9a-f]{5}',op):
            a=int(m,16);d=p.get_data(a-0x10000000,4) if 0x10008000<=a<0x10009000 else b''
            op=op.replace(m,'"%s"'%text(p,a) if d and all(32<=c<127 for c in d) else 'MOD')
        out.append((i.mnemonic,op))
    return out

def ops(p,start,end):
    return [(i.mnemonic,i.op_str) for i in MD.disasm(p.get_data(start-0x10000000,end-start),start)]

@unittest.skipUnless(GAME,'original installation required')
class HauntedBoxEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        ex=exports();cls.p=module('Haunted Box');cls.e=module('Enchanted Box');cls.pi=imports(cls.p,ex);cls.ei=imports(cls.e,ex)

    def test_module_identity_and_class(self):
        self.assertEqual(hashlib.sha256(self.p.__data__).hexdigest(),'c241fcacac1126ecbdb8a8052532ec81a84784877b284d704aace63a7696d883')
        self.assertEqual(text(self.p,0x1000816c),'Sprite_HBox_A1')
        self.assertIn(('push','0x3cec'),ops(self.p,0x10004500,0x1000459e))
        self.assertIn(('call','0x100016e0'),ops(self.p,0x10004500,0x1000459e))

    def test_tables_match_the_enchanted_box_except_its_own_slots(self):
        own={0x0,0x40,0x74,0x198,0x19c,0x1ac,0x1b0,0x1ec,0x1fc,0x200,0x274,0x2cc,0x2e0,0x2e4,0x2ec}
        for off in range(0,0x2f0,4):
            a=target(self.p,self.pi,u32(self.p,0x1000696c+off));b=target(self.e,self.ei,u32(self.e,0x100065a8+off))
            if off in own:continue
            self.assertEqual(a,b,hex(off))
        # Plan8 sends SetVelocity before SetUsed to either canonical Box.
        self.assertEqual(target(self.p,self.pi,u32(self.p,0x1000696c+0x298)),0x4a89e0)
        self.assertEqual(target(self.e,self.ei,u32(self.e,0x100065a8+0x298)),0x4a89e0)
        # +40 is AlpoSprite::SetHoldPoint here, the Enchanted Box has its own 100012a0.
        self.assertEqual(target(self.p,self.pi,u32(self.p,0x1000696c+0x40)),0x4a82b0)
        self.assertEqual(target(self.p,self.pi,u32(self.p,0x1000696c+0x268)),0x4b2670)
        self.assertEqual(u32(self.p,0x1000696c+0x2f0),0xfffffffc)  # the table ends at +2ec
        for off,ha,ea in [(0,0x10006938,0x10006574),(8,0x10006938,0x10006574)]:
            self.assertEqual(target(self.p,self.pi,u32(self.p,ha+off))[0],'module')
        self.assertEqual(u32(self.p,0x10006938),0x100021f0);self.assertEqual(u32(self.p,0x10006938+8),0x100022f0)

    def test_shared_bodies_are_the_enchanted_box_bodies(self):
        # (Haunted Box start, end, Enchanted Box start, end): +74, +1ac, +200, +274, +2ec, +1b0 and the
        # Music Box behaviour (filter, Execute, IsWilling, Respond, plan helpers, state).
        for hs,he,es,ee in [(0x100028d0,0x1000293b,0x10002370,0x100023db),(0x10002690,0x1000285e,0x10002130,0x100022fe),
                            (0x100022d0,0x100022e8,0x10001e40,0x10001e58),(0x10002860,0x10002863,0x10002300,0x10002303),
                            (0x10001860,0x10001867,0x10001350,0x10001357),(0x10001850,0x10001851,0x10001340,0x10001341),
                            (0x10002b70,0x10002f9e,0x10002610,0x10002a3e),(0x10002fa0,0x100030dd,0x10002a40,0x10002b7d),
                            (0x100030e0,0x100031a9,0x10002b80,0x10002c49),(0x100031b0,0x100039a6,0x10002c50,0x10003446),
                            (0x10003f80,0x1000407b,0x10003a20,0x10003b1b),(0x100042c0,0x100044c4,0x10003d60,0x10003f64)]:
            self.assertEqual(body(self.p,hs,he),body(self.e,es,ee),hex(hs))

    def test_bodies_that_differ_only_in_names_or_offsets(self):
        def diff(hs,he,es,ee):
            a,b=body(self.p,hs,he),body(self.e,es,ee);self.assertEqual(len(a),len(b),hex(hs))
            return [(x,y) for x,y in zip(a,b) if x!=y]
        self.assertEqual(diff(0x10001da0,0x1000201b,0x100018f0,0x10001b6b),[  # +2e4: its closed still for RestA
            (('push','"hauntedboxclosedstill"'),('push','"RestA"'))]*2)
        self.assertEqual([d[0][1] for d in diff(0x10002870,0x100028cb,0x10002310,0x1000236b)],['"hauntedboxopenanim"'])  # +1fc
        self.assertEqual([d[0][1] for d in diff(0x10002630,0x1000268e,0x100020d0,0x1000212e)],  # +19c groups
                         ['ecx, "hauntedboxdropopenedanim"','ecx, "hauntedboxdropanim"','eax, "hauntedboxopenedstill"','eax, "hauntedboxclosedstill"'])
        d=diff(0x100018a0,0x100019d9,0x10001390,0x100014c9)  # destructor: the vector at +3cd0
        self.assertEqual([x[0][1] for x in d],['eax, dword ptr [esi + 0x3cd0]','dword ptr [esi + 0x3cd0], 0'])

    def test_constructor_layout(self):
        c=ops(self.p,0x100016e0,0x1000184b)
        for store in ['dword ptr [esi + 0x130], 0x10006c64','dword ptr [esi + 0x3434], 0x10006c5c','dword ptr [esi], 0x1000696c','dword ptr [esi + 0x3430], 0x10006938',
                      'dword ptr [esi + 0x364c], 0x10006928','dword ptr [ecx + esi + 0x130], 0x10006918','dword ptr [esi + 0x3cd0], eax','dword ptr [esi + 0x366c], 5','dword ptr [esi + 0x3ccc], 0x10008994']:
            self.assertIn(('mov',store),c)
        self.assertIn(('lea','eax, [esi + 0x3ce0]'),c)
        for o in [0x3c94,0x3c98,0x3c9c,0x3ca0,0x3ca4,0x3ca8,0x3cac,0x3cb0,0x3cb8,0x3cbc,0x3cc0]:
            self.assertIn(('mov','dword ptr [esi + 0x%x], ebx'%o),c)
        self.assertEqual([struct.unpack('<i',self.p.get_data(a-0x10000000,4))[0] for a in (0x10006c64,0x10006c68,0x10006c5c,0x10006c60)],[-0x130,0x3bb0,-4,0x8ac])
        # +3ccc is written and never read.
        self.assertEqual(sum(1 for i in MD.disasm(self.p.get_data(0x1000,0x4962),0x10001000) if '0x3ccc' in i.op_str or '+ 0x89c]' in i.op_str),1)

    def test_resources_init_and_properties(self):
        b=body(self.p,0x100019e0,0x10001d5d)
        for s in ['"HBox_A1"','"%s%s\\%s.spr"','"%s%s\\%s_Away.spr"','"%s%s\\Sounds_%s.txt"','"%s%s\\BEvent_%s.txt"','"TYhbox_tune.wav"','"\\Resource\\Songz\\"']:
            self.assertTrue(any(s in o for _,o in b),s)
        self.assertEqual(target(self.p,self.pi,0x100063fc+0) if False else self.pi[0x10006400],0x4784a0)  # FindFiles::Find
        p=ops(self.p,0x10001da0,0x1000201b)
        self.assertEqual(p[p.index(('push','0x4e'))+1],('push','2'))  # adjective 2 = 78, as the Enchanted Box
        for rva in (0x10006c70,0x10006c9c,0x10006c8c):self.assertEqual(target(self.p,self.pi,u32(self.p,rva))[0],'module')

    def test_run_update_lid_tune_and_ghosts(self):
        b=body(self.p,0x100022f0,0x1000260a);o=[x[1] for x in b]
        for s in ['eax, "hauntedboxopenanim"','eax, "hauntedboxcloseanim"','"hauntedboxclosedstill"']:
            self.assertTrue(any(s in x for x in o),s)
        self.assertIn(('push','0x3c94'),b)  # new Sprite_Ghost
        self.assertIn(('cmp','dword ptr [MOD], 3'),b)  # fewer than three living ghosts
        self.assertIn(('push','3'),b)  # percentChance(3)
        self.assertIn(('push','0xfa0'),b)  # GetNewSessionID(4000)
        for n in ('5','6','7','8'):self.assertIn(('push',n),b)
        table=[u32(self.p,0x1000260c+4*i) for i in range(4)]
        self.assertEqual(table,[0x10002578,0x10002587,0x10002599,0x100025a8])
        # The group name copied at the top is never compared (the Enchanted Box tests "SpinA").
        self.assertFalse(any('SpinA' in x for x in o))
        self.assertEqual(ops(self.p,0x10002620,0x1000262e)[0],('push','0x100087fc'));self.assertEqual(text(self.p,0x100087fc),'GrabbedA')

    def test_ghost_class(self):
        self.assertEqual(text(self.p,0x10008558),'.?AVSprite_Ghost@@')
        c=ops(self.p,0x10001110,0x10001207)
        for store in ['dword ptr [esi + 0x130], 0x100068dc','dword ptr [esi + 0x3434], 0x100068d4','dword ptr [esi], 0x100065f8','dword ptr [esi + 0x3430], 0x100065c4','dword ptr [esi + 0x364c], 0x100065b4','dword ptr [ecx + esi + 0x130], 0x100065a4']:
            self.assertIn(('mov',store),c)
        self.assertIn(('lea','eax, [esi + 0x3c88]'),c);self.assertIn(('inc','eax'),c)
        self.assertEqual(u32(self.p,0x100065f8+0x2d8),0x10001260);self.assertEqual(u32(self.p,0x100065c4+8),0x10001400)
        i=body(self.p,0x10001260,0x100013d7)
        for s in ['"Ghost"','"\\Art\\Sprites\\Toyz\\Ghost.spr"']:self.assertTrue(any(s in x for _,x in i),s)
        st=body(self.p,0x10001580,0x100016d2)
        for s in ['"GhostAAnim"','"GhostBAnim"','"GhostCAnim"']:self.assertTrue(any(s in x for _,x in st),s)
        self.assertIn(('mov','dword ptr [ebp + 0x3b6c], 0x4e20'),st);self.assertEqual(sum(1 for x in st if x==('sub',x[1]) and '0x7d0' in x[1]),4)
        u=ops(self.p,0x10001400,0x10001564)
        for row in [('cmp','eax, 0x352'),('cmp','eax, -0x46'),('push','0x14'),('push','0x32'),('add','eax, 4'),('dec','ecx')]:self.assertIn(row,u)
        # The destructor does not lower the count; only a finished flight does.
        self.assertFalse(any('0x10008990' in x for _,x in ops(self.p,0x10001220,0x1000124b)))

if __name__=='__main__':unittest.main()
