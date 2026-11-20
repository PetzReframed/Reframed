"""Original MiniGame sound ownership and exact dedicated filename namespace.

This proves category metadata, not execution of the still-unported games.
"""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.native_sound_inventory import INVENTORY

NAMES = ['Ahh1','Ahh2','Buzz1','Clap1','Clap2','Clap3','Monkey1','Monkey2',
 'MoveCompleted1','MoveCompleted2','popout','Victory1','WW_JingleStart',
 'WW_Jinglewin','WW_pdogburrow','FC_jinglestart','FC_jinglewin','FC_armorarmdown',
 'FC_armorvisoropen','FC_pageruffle01','FC_pageruffle02','FC_pageruffle03',
 'FC_tingselecticon','HM_jinglestart','HM_jinglewin','HM_so','HM_fa','HM_la',
 'HM_mi','HM_re','HM_do','AT_jinglestart','AT_jinglewin','AT_gongselectitem',
 'AR_jinglestart','AR_jinglewin','AR_scarabpoof01','AR_scarabpoof02','AR_lidpopup',
 'AR_snakehiss01','GenS_awelose','GenS_applausewinall','GenS_tringreward']

class MiniGameSoundCategorySource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.root=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))
  if not (cls.root/'Petz 5.exe').is_file():raise unittest.SkipTest('Original Petz 5 executable/resources required')
  cls.exe=pefile.PE(str(cls.root/'Petz 5.exe'));cls.rez=pefile.PE(str(cls.root/'Resource/Petz 5 Rez.dll'));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def body(self,va,size):return self.exe.get_data(va-0x400000,size)
 def asm(self,va,size):return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.body(va,size),va)]
 def test_dedicated_global_sound_list_loader_and_playback_virtual(self):
  for va,size,digest in [(0x593b50,30,'2601e0809b99581f68c8d1887a54097ce13f38d8201027270a908bc2dc341ab8'),(0x593cc0,72,'8c7e1bec7c6d91af8872ab2fb767d920a35a3739cef9641bd261deef342a22c6')]:
   self.assertEqual(hashlib.sha256(self.body(va,size)).hexdigest(),digest)
  load=self.asm(0x593b50,30)
  for line in ['mov al, byte ptr [0x66c0a8]','push 0x65848c','mov ecx, 0x66bf70','call 0x48ba90','mov byte ptr [0x66c0a8], al']:self.assertIn(line,load)
  self.assertEqual(self.exe.get_string_at_rva(0x25848c),b'\\Art\\Sprites\\MiniGames\\Sounds_MiniGame.txt')
  play=self.asm(0x593cc0,72)
  for line in ['push 0','mov ecx, 0x66bf70','call 0x48c040','ret 0x18']:self.assertIn(line,play)
  for table in [0x5c75c0,0x5c7970,0x5c7d20,0x5c80d0,0x5c8480,0x5c8838]:
   self.assertEqual(struct.unpack('<I',self.body(table+0x2a4,4))[0],0x593cc0)
 def test_all43_list_paths_use_the_dedicated_sounds_directory_and_existing_wave_assets(self):
  rows=[n for t in self.rez.DIRECTORY_ENTRY_RESOURCE.entries if str(t.name)=='TXT' for n in t.directory.entries if str(n.name)=='SOUNDS_MINIGAME']
  self.assertEqual(len(rows),1);d=rows[0].directory.entries[0].data.struct;raw=self.rez.get_data(d.OffsetToData,d.Size)
  self.assertEqual((len(raw),hashlib.sha256(raw).hexdigest()),(1995,'8fc70daf6f59e943652383188807891e79c434cb1e3b5acf7aa8a4598194c851'))
  lines=[x for x in raw.decode('ascii').splitlines() if x];self.assertEqual(lines[0],'Sounds root path=.')
  expected=['art\\sprites\\minigames\\sounds\\'+n.lower()+'.wav' for n in NAMES]
  self.assertEqual([x.lower() for x in lines[1:]],expected);self.assertEqual(len(expected),43)
  waves={r['name'].upper() for modules in INVENTORY.values() for module in modules for r in module['resources'] if r['type']=='WAV'}
  self.assertTrue({n.upper() for n in NAMES}<=waves)
 def test_controller_marks_active_and_constructs_five_game_types(self):
  self.assertEqual(hashlib.sha256(self.body(0x593400,328)).hexdigest(),'129e4c360038894de607cefe64c6aa2da0d966e8b6a0e23cc47bcd40efd0a4b5')
  body=self.asm(0x593400,328)
  self.assertIn('mov byte ptr [esi + 0x14], 1',body)
  for target in ['0x58fae0','0x58d820','0x592470','0x5909a0','0x58e940']:self.assertIn('call '+target,body)
  # Category routing must use the dedicated sound filename namespace or this
  # sound receiver, not generic MiniGames artwork used by ordinary Salon props.

if __name__=='__main__':unittest.main()
