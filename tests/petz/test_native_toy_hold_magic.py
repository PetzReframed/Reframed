"""Original GetHoldMagic overrides that AlpoSprite::GetHoldPoint uses for a held toy.

GetHoldPoint (P5 4a8180, P4 4a3ae0) is the draw point plus the toy's own
GetHoldMagic (P5 slot +204, P4 slot +208) minus the centre of the current
frame's rectangle. AlpoSprite's GetHoldMagic answers (128,90).
"""
import os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from tools.petz.assets.source import game_file
TOYZ=game_file('Resource/Toyz')
EXES={'P3':Path(os.environ.get('PETZ3_GAME_DIR',''))/'Petz 3.exe','P4':Path(os.environ.get('PETZ4_GAME_DIR',''))/'Petz 4.exe','P5':Path(os.environ.get('PETZ_GAME_DIR',''))/'Petz 5.exe'}
MAGIC=lambda x,y:['mov eax, dword ptr [esp + 4]',f'mov ecx, 0x{x:x}',f'mov edx, 0x{y:x}' if y!=x else 'mov edx, ecx','mov dword ptr [eax], ecx','mov dword ptr [eax + 4], edx','ret 4']
# (module, primary table RVA, GetHoldMagic slot, local body RVA or None for an import, the answer).
OWN=[('Dogbed',0x44c0,0x208,0x11c0,(300,300)),('Easter Basket',0x3448,0x208,0x11d0,(300,300)),('Easter Egg',0x3480,0x208,0x11e0,(300,300)),
     ('Feeder',0x3430,0x208,0x1210,(300,300)),('Snow Globe',0x4874,0x208,0x1d30,(300,300)),('Vacuum',0x3450,0x208,0x11d0,(300,300)),
     ('Blue Balloon',0x2490,0x204,0x1210,(64,164)),('Confetti Ball',0x34f0,0x204,0x12a0,(154,90)),('Blue Carpet',0x2494,0x204,0x1310,(151,93))]
# (module, table, slot, exe, import ordinal) for classes that keep an EXE GetHoldMagic.
IMPORTED=[('Red Balloon',0x24a0,0x204,'P5',419),('Green Balloon',None,0x204,'P5',419),('Skateboard',0x4508,0x208,'P4',4450),('Exotic Seeds I',0x3498,0x208,'P4',4450),
          ('Exotic Seeds II',0x3838,0x208,'P4',4450),('Sunflower Seeds',0x34e4,0x200,'P3',4450),('Sunflower Seeds',0x3844,0x200,'P3',4450)]
md=Cs(CS_ARCH_X86,CS_MODE_32)
def asm(code,at):return[f'{i.mnemonic} {i.op_str}'.strip()for i in md.disasm(code,at)]
def exports(name):
 path=EXES[name]
 if not path.exists():raise unittest.SkipTest(f'{path} is not installed')
 pe=pefile.PE(str(path));return pe,{s.ordinal:s for s in pe.DIRECTORY_ENTRY_EXPORT.symbols}
def table_of(pe,name):
 # The primary vtable of the module's one Sprite_* class with a hold override.
 img=pe.get_memory_mapped_image();ib=pe.OPTIONAL_HEADER.ImageBase
 for r in range(0,len(img)-20,4):
  sig,off,_cd,td,ch=struct.unpack_from('<IIIII',img,r)
  if sig==0 and off==0 and ib<=td<ib+len(img) and ib<=ch<ib+len(img) and img[td-ib+8:td-ib+12]==b'.?AV' and name in img[td-ib+8:td-ib+80]:
   for v in range(0,len(img)-4,4):
    if struct.unpack_from('<I',img,v)[0]==ib+r:return v+4
 raise AssertionError(name)
class ToyHoldMagic(unittest.TestCase):
 def test_alpo_default_and_hold_point_slot(self):
  for name,hold,slot in(('P5',0x4a8180,0x204),('P4',0x4a3ae0,0x208)):
   pe,ex=exports(name)
   with self.subTest(exe=name):
    self.assertEqual(ex[4450].name,b'?GetHoldMagic@AlpoSprite@@UBE?AU?$XTPoint@H@@XZ');self.assertEqual(asm(pe.get_data(ex[4450].address,24),0)[:5],MAGIC(128,90)[:3]+['mov dword ptr [eax], ecx','mov dword ptr [eax + 4], edx'])
    self.assertEqual(ex[4452].name,b'?GetHoldPoint@AlpoSprite@@UBE?AU?$XTPoint@H@@XZ');self.assertEqual(ex[4452].address+0x400000,hold)
    self.assertIn(f'call dword ptr [edx + 0x{slot:x}]',asm(pe.get_data(hold-0x400000,0x130),hold))
  pe,ex=exports('P3');self.assertEqual(ex[4450].name,b'?GetHoldMagic@AlpoSprite@@UBE?AU?$XTPoint@H@@XZ')
 def test_modules_with_their_own_hold_magic(self):
  for module,table,slot,body,(x,y)in OWN:
   with self.subTest(module=module):
    pe=pefile.PE(data=(TOYZ/f'{module}.toy').read_bytes(),fast_load=True)
    self.assertEqual(pe.get_dword_at_rva(table+slot),0x10000000+body);self.assertEqual(asm(pe.get_data(body,24),0x10000000+body)[:6],MAGIC(x,y))
 def test_modules_that_keep_an_exe_hold_magic(self):
  for module,table,slot,exe,ordinal in IMPORTED:
   with self.subTest(module=module,table=table):
    pe=pefile.PE(data=(TOYZ/f'{module}.toy').read_bytes());table=table or table_of(pe,b'Sprite_Blln')
    thunk=pe.get_dword_at_rva(table+slot)-0x10000000;self.assertEqual(pe.get_data(thunk,2),b'\xff\x25')
    iat=struct.unpack('<I',pe.get_data(thunk+2,4))[0];imports={i.address:i for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
    self.assertEqual(imports[iat].ordinal,ordinal)
  _pe,ex=exports('P5');self.assertEqual(ex[419].name,b'?GetHoldMagic@Sprite_Balloon@@UBE?AU?$XTPoint@H@@XZ');self.assertEqual(asm(_pe.get_data(ex[419].address,24),0)[:3],MAGIC(128,172)[:3])
 def test_named_petz3_modules_keep_alpo_hold_magic(self):
  for module in('Menorah','Roach Motel'):
   with self.subTest(module=module):
    pe=pefile.PE(data=(TOYZ/f'{module}.toy').read_bytes());thunk=pe.get_dword_at_rva(0x242c+0x200)-0x10000000;iat=struct.unpack('<I',pe.get_data(thunk+2,4))[0]
    imports={i.address:i for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports};self.assertEqual(imports[iat].name,b'?GetHoldMagic@AlpoSprite@@UBE?AU?$XTPoint@H@@XZ')
if __name__=='__main__':unittest.main()
