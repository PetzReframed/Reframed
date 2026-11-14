"""Scarab host-gift source reachability, and the gift gates of the four host rooms the port's Arabia gift rate rests on;
no claim of observed spontaneous gifts."""
import os, struct, unittest
from pathlib import Path
from hashlib import sha256
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

class ArabiaScarabEvidence(unittest.TestCase):
 def test_original_gates_named_downloads_and_scarab_assets(self):
  for version,table,start,rand_iat,digest in [
   (4,0x4154,0x1c0a,0x10003008,'7b2e6f94ae311c38dbb97b4cae8a24048c922c7cc38064ea11aad9fbc9aae6ba'),
   (5,0x6158,0x1dca,0x10004008,'2fb85d035cd03e9f726e352b93f74701a840df33407f3d59a82095ea8aa31809')]:
   with self.subTest(version=version):
    root=Path(os.environ.get('PETZ4_GAME_DIR' if version==4 else 'PETZ_GAME_DIR',f'D:/Others/Petz {version}'))
    if not (root/'Resource/Area/Arabia.env').is_file():self.skipTest(f'Original Petz {version} required')
    data=(root/'Resource/Area/Arabia.env').read_bytes();self.assertEqual(sha256(data).hexdigest(),digest)
    env=pefile.PE(data=data);md=Cs(CS_ARCH_X86,CS_MODE_32)
    imports={i.address:(d.dll.lower(),i.name) for d in env.DIRECTORY_ENTRY_IMPORT for i in d.imports}
    self.assertEqual(imports[rand_iat],(b'msvcrt.dll',b'rand'))
    code={i.address-0x10000000:(i.mnemonic,i.op_str) for i in md.disasm(env.get_data(start,0x5a),0x10000000+start)}
    for offset in [0,0x16]:
     for delta,expected in [(0,('call','ebx')),(2,('sar','eax, 2')),(6,('mov','ecx, 0x64')),(11,('idiv','ecx')),(13,('cmp','edx, 1'))]:self.assertEqual(code[start+offset+delta],expected)
     self.assertEqual(code[start+offset+16][0],'jge')
    self.assertEqual(code[start+0x2c],('call','ebx'))
    self.assertEqual(code[start+0x33],('mov','ecx, 6'))
    self.assertEqual(code[start+0x38],('div','ecx'))
    self.assertEqual(code[start+0x49],('mov',f'edx, dword ptr [edx*4 + {hex(0x10000000+table)}]'))
    paths=[env.get_data(struct.unpack('<I',env.get_data(table+4*i,4))[0]-0x10000000,80).split(b'\0')[0].decode() for i in range(6)]
    self.assertEqual(paths,['\\Resource\\Toyz\\'+n+'.toy' for n in ['Ruby','Diamond','Emerald','Sapphire','ScarabA','ScarabB']])
    exe=pefile.PE(str(root/f'Petz {version}.exe'));exports={e.ordinal:e.name for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
    constructor=0x49e830 if version==4 else 0x4a2dc0
    body=[(i.mnemonic,i.op_str) for i in md.disasm(exe.get_data(constructor-0x400000,0xcc),constructor)]
    self.assertIn(('mov','ebx, 1'),body)
    self.assertIn(('mov','byte ptr [esi + 0x365d], bl'),body) # inherited caseable flag
    for index,name in enumerate(['ScarabA','ScarabB'],1):
     toy=pefile.PE(str(root/f'Resource/Toyz/{name}.toy'))
     self.assertTrue({b'GetLoadInfo',b'GetSprite',b'GetFilmstrip'} <= {e.name for e in toy.DIRECTORY_ENTRY_EXPORT.symbols})
     self.assertIn(b'??0Sprite_Shel@@QAE@XZ',[exports.get(i.ordinal) for d in toy.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.ordinal])
     resources={(str(t.name or t.id),str(n.name or n.id)):n.directory.entries[0].data.struct for t in toy.DIRECTORY_ENTRY_RESOURCE.entries for n in t.directory.entries}
     for kind in (['SPR'] if version==5 else ['FLH','FLM']):
      for suffix in ['', '_AWAY']:self.assertIn((kind,f'SHEL_S{index}{suffix}'),resources)
     r=resources['10','1003'];info=toy.get_data(r.OffsetToData,r.Size)
     self.assertEqual(len(info),76);self.assertEqual(struct.unpack_from('<I',info)[0],1)
     self.assertEqual(info[4:36].split(b'\0')[0],f'Sprite_Shel_S{index}'.encode())
     self.assertEqual(info[36:68].split(b'\0')[0],name.encode())
     self.assertEqual(struct.unpack_from('<II',info,68),(10164+index,1))
     r=resources['6','63'];strings=toy.get_data(r.OffsetToData,r.Size);offset=0
     for slot in range(10):
      length=struct.unpack_from('<H',strings,offset)[0];offset+=2
      value=strings[offset:offset+length*2].decode('utf-16le');offset+=length*2
     self.assertEqual(value,name) # STRING1001 must match the named download basename

 def test_both_one_percent_gates_allow_each_six_way_result(self):
  # Explicit CRT states before the two gates. These prove mathematical source
  # reachability, not a natural host visit or its preceding random sequence.
  for expected,initial in enumerate([9298,369800,162009,167031,10758,31684]):
   values=[];state=initial
   for _ in range(3):
    state=(state*214013+2531011)&0xffffffff;values.append(((state>>16)&32767)>>2)
   self.assertEqual([v%100 for v in values[:2]],[0,0]);self.assertEqual(values[2]%6,expected)

 def test_the_other_host_rooms_gate_the_same_steps_far_wider_and_the_port_gives_arabia_the_south_seas_gift_rate(self):
  # MakeHostCharacter of every host room: call ebx (rand), sar eax,2 / cdq / mov ecx,100 / idiv ecx / cmp edx,N / jge,
  # twice, 0x16 apart: the goal toward the player, then the gift. (version, file, the goal gate's call, goal N, gift N)
  gate=bytes.fromhex('ffd3c1f80299b964000000f7f983fa');seen={}
  for version,name,start,goal,gift in [(4,'Arabia',0x1c0a,1,1),(5,'Arabia',0x1dca,1,1),(4,'South Seas Island',0x2459,50,10),(5,'South Seas',0x2299,50,10),
    (4,'Gypsy Circus',0x401b,30,20),(5,'Circus',0x40db,30,20),(4,'Wild West',0x414a,50,20)]:
   with self.subTest(version=version,name=name):
    root=Path(os.environ.get('PETZ4_GAME_DIR' if version==4 else 'PETZ_GAME_DIR',f'D:/Others/Petz {version}'));path=root/'Resource/Area'/(name+'.env')
    if not path.is_file():self.skipTest(f'Original Petz {version} required')
    env=pefile.PE(str(path));md=Cs(CS_ARCH_X86,CS_MODE_32)
    for at,limit in [(start,goal),(start+0x16,gift)]:
     code=env.get_data(at,22);self.assertEqual(code[:15],gate);self.assertEqual(code[15],limit)
     self.assertEqual([i.mnemonic for i in md.disasm(code[13:],0x10000000+at+13)][:2],['cmp','jge'])
    seen[(version,name)]=goal*gift
  if len(seen)==7:
   # Gifts per 10,000 host creations: Arabia 1; the others 500, 600 and 1,000. The South Seas' is the lowest of them.
   self.assertEqual(sorted(set(seen.values())),[1,500,600,1000]);self.assertEqual(seen[(5,'South Seas')],min(v for k,v in seen.items() if k[1]!='Arabia'))
  web=Path(__file__).resolve().parents[1]/'web'
  arabia=(web/'native-arabia-lifecycle.js').read_text(encoding='utf-8');south=(web/'native-south-seas-lifecycle.js').read_text(encoding='utf-8')
  # The port's Arabia: the goal gate 5 and the gift gate 100 (always), so 5 * 100 = 500 gifts per 10,000 host creations,
  # the South Seas' own rate (50 * 10; its statements unchanged), with a tenth of its walk-ups.
  for text,goal,gift,giver in [(arabia,5,100,'giveGem(host,GEMS[(rand()>>>0)%6])'),(south,50,10,'giveGift(host,GIFTS[(rand()>>>0)%7])')]:
   self.assertEqual(text.count(f'  if(rand()%100>={goal})return;let toy=null;'),1);self.assertEqual(text.count(f'  if(rand()%100<{gift})toy={giver};'),1)
  if len(seen)==7:self.assertEqual(5*100,seen[(5,'South Seas')])
  self.assertNotIn('rand()%100>=1)',arabia);self.assertNotIn('rand()%100<1)',arabia);self.assertIn('Port deviation (owner decisions 2026-11-13 and 2026-11-14; bug-fixes.md',arabia)

if __name__=='__main__':unittest.main()
