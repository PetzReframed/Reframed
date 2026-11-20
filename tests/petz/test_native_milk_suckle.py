import os,struct,hashlib,unittest
from pathlib import Path
import pefile

# The Milk Bottle is the suckle target: the suckle filter (54ebc0) accepts only
# adjective 2 = 18, which the Milk Bottle module sets. Plan 94 and State 67 then
# read its EdibleSprite +304 (4ed570) and +308 (4ed620), and its held update
# (4ec930) aligns it to the drinking pet once State 67 has stored the pet at 3ca0.
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original binaries')
class MilkSuckleEvidence(unittest.TestCase):
 def setUp(self):
  self.root=Path(os.environ['PETZ_GAME_DIR']);self.exe=pefile.PE(str(self.root/'Petz 5.exe'),fast_load=True)
  self.slot=lambda table,offset:struct.unpack('<I',self.exe.get_data(table-0x400000+offset,4))[0]
  self.code=lambda va,n:self.exe.get_data(va-0x400000,n).hex()
 def test_suckle_filter_and_milk_adjective_two(self):
  # 54ebc0: first target's +18c(2) must be 18.
  self.assertIn(bytes.fromhex('8b4f0c6a028b11ff928c01000083f812'),self.exe.get_data(0x54ebc0-0x400000,0x200))
  milk=pefile.PE(str(self.root/'Resource/Toyz/Milk Bottle.toy'))
  # Module +2e4 10001110: InitToyLnzAndScp first, then adjectives 2 = 18, 6 = 0, 7 = 4.
  self.assertEqual(milk.get_data(0x1110,0x47).hex(),'568bf16a0068b43c00008b066864300010ff90180300008a44240884c00f840c0100008b1653576a126a028bceff92900100008b066a006a068bceff90900100008b166a046a07')
 def test_milk_edible_slots_and_pet_sprintf_contrast(self):
  self.assertEqual([self.slot(0x5b0e28,o) for o in range(0x2f0,0x318,4)],[0x4ecc30,0x4ed080,0x4ed1c0,0x4ed290,0x4ed340,0x4ed570,0x4ed620,0x4ed6c0,0x4ed740,0x4edbc0])
  # A Pet's +308 is the sprintf body; the bottle's is a distance.
  for table in (0x5b7e28,0x5b88c0,0x5b92d8):self.assertEqual(self.slot(table,0x308),0x535400)
 def test_hand_distance_and_drinking_held_branch(self):
  # 4ed620: mouse point (4783f0 +2f8/+2fc) first, then +314, the pet's +e8 and +28, GetBallOffset, truncated length.
  self.assertEqual(self.code(0x4ed620,0x9e),'83ec0c535556578bf9e8c2adf8ff8b98f80200008b7424208bcf8ba8fc0200008b86803000008b16894424108b0789542420ff90140300008b542420508bceff92e8000000508b068bceff502881c6b8310000508d4c241c56518b4c2420e8bd7af6ff8b5424148b4424182bd32bc589542420db44242089442420db442420d9c0d8c9d9c2d8cbdec1d9fadddaddd8e84c6c0a005f5e5d5b83c40cc20400')
  # 4ec970: aim targets 3c84/3c90/3c78; byte 3c70 set -> +310 with profile bytes +0, +1 and +c set, +d clear,
  # selectors and cap -1, aims -129; otherwise +300(pet) and +2f8(pet). Both end with +208.
  self.assertEqual(self.code(0x4ec970,0x111),'8b86843c00008d8ee81d000050e85ed2f7ff8b8e903c0000518d8ea01e0000e84cd2f7ff8b96783c00008d8e581f000052e83ad2f7ff8a86703c000084c00f84a50000008b168b2fb87fffffff83c9ff8944242c89442430894424348b8780300000bb01000000894c2420894c2424894c2438885c241d885c241c885c24288bcec644242900894424108d9fb8310000ff9214030000508bcfff95e8000000508b078bcfff5028508d4c241c53518b4c2420e81987f6ff8b3e8d54241c52e8bdb9f8ff05f80200008bce508d44241c5053ff97100300008b068bceff90080200005f5d5b5e83c42cc38b16578bceff92000300008b06578bceff90f80200008b068bceff90080200005f5d5b5e83c42cc3')
 def test_state67_and_plan94_read_the_target_distances(self):
  # State 67 578240: the target's +308(pet) each update; Plan 94 phases 5/21 the target's +304(pet).
  self.assertIn(bytes.fromhex('8b8e8c4a0000568b01ff9008030000'),self.exe.get_data(0x578240-0x400000,0x4ca))
  self.assertRegex(self.exe.get_data(0x56b710-0x400000,0x43e),rb'\xff[\x90-\x97]\x04\x03\x00\x00')

 def disasm(self,va,n):
  import capstone
  return [(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(self.exe.get_data(va-0x400000,n),va)]
 def test_social_awareness_offers_the_held_sprite_as_event_20(self):
  # 576cd0: every fifth update (3e1c % 5) the event is 0x14 and the cursor's held
  # sprite (66a094) is a candidate; each candidate goes to Pet +790(event, sprite, cursor 4ba5a0).
  self.assertEqual(self.exe.get_data(0x577173-0x400000,8).hex(),'c744241014000000')
  self.assertEqual(self.exe.get_data(0x577169-0x400000,6).hex(),'8b3d94a06600')
  self.assertEqual(self.exe.get_data(0x5774f6-0x400000,0x1c).hex(),'894c2418e8a130f4ff8b542418508b44241452508bceff9390070000')
 def test_state68_body(self):
  # Descriptor 5bf6c4 (state 68) executes 5787b0..578a28.
  self.assertEqual(self.slot(0x5bf6c4,4),0x5787b0)
  self.assertEqual(hashlib.sha256(self.exe.get_data(0x5787b0-0x400000,633)).hexdigest(),'e7a3c8b94938a328867dce4a905170fdc78a4255b141e956c3375360e36ae887')
  body=self.disasm(0x5787b0,633);calls=[op for m,op in body if m=='call']
  self.assertEqual(calls[:9],['0x59430c','dword ptr [eax + 0x3ac]','dword ptr [edx + 0xe8]','0x456ff0','0x456ff0','dword ptr [edx + 0x2a8]','dword ptr [eax + 0x8b8]','dword ptr [edx + 0x3a0]','dword ptr [eax + 0xe8]'])
  for row in [('push','0x11a'),('push','0x29a'),('cmp','eax, 0x5f'),('cmp','eax, 0x1e'),('cmp','edx, 0x14'),('mov','ecx, 0xa'),('call','dword ptr [edx + 0x330]'),('call','dword ptr [edx + 0x4d8]')]:self.assertIn(row,body)
 def test_state67_hands_a_released_bottle_to_state68(self):
  # 578240: a cat (adjective 1 = 0) whose bottle the cursor no longer holds (+330) picks it up (+394) and enters 68.
  body=self.disasm(0x578240,0x4cb)
  self.assertIn(('call','dword ptr [edi + 0x394]'),body);self.assertIn(('push','0x44'),body)
 def test_edible_put_in_mouth_turn_and_align_bodies(self):
  for va,n,digest in [(0x4ed1c0,200,'bc58ecdc6ad425b8f1668d2f1764754ae3c661fb8115123bdd8d9800f0002aef'),(0x4ed340,549,'4da8d49138a884f7dd3750c186f440670b897c79cd77a4e3e407125461fe3b1d'),(0x4ecc30,1092,'8c9d689fd61e795ebb3af8df27cf358856c33bccabcf807b98804ff94ca65dbd')]:
   self.assertEqual(hashlib.sha256(self.exe.get_data(va-0x400000,n)).hexdigest(),digest)
  # +300 and AlignToPet mode 3: cosine table 669474 (490590) by the toy's 31f8, /5, atan2 *256/2pi, round half away.
  for va,n in [(0x4ed340,549),(0x4ecc30,1092)]:
   body=self.disasm(va,n)
   for row in [('mov','eax, 0x66666667'),('fpatan',''),('fmul','qword ptr [0x5a7678]'),('fdiv','qword ptr [0x66ad58]'),('fcomp','qword ptr [0x5a9570]'),('call','0x469be0')]:self.assertIn(row,body)
  self.assertEqual([struct.unpack('<d',self.exe.get_data(a-0x400000,8))[0] for a in (0x5a7678,0x5a9570,0x5a9578)],[256.0,0.5,0.0])
  align=self.disasm(0x4ecc30,1092)
  for row in [('cmp','eax, 2'),('cmp','eax, 3'),('push','0x15'),('push','0xc'),('push','0x40'),('mov','ebp, 0x29a'),('call','0x490760'),('call','dword ptr [edx + 0x110]'),('call','dword ptr [eax + 0x2f8]'),('call','dword ptr [ebx + 0x48]'),('call','dword ptr [eax + 0x44]')]:self.assertIn(row,align)
 def test_pet_update_aligns_a_carried_type6_subtype100_sprite(self):
  # PetSprite::RunUpdate 4d31fe..4d3273: carried sprite with adjective 0 = 6 and 5 = 100 gets +2f0(pet, enabled, mouth ball, 496c).
  self.assertEqual(hashlib.sha256(self.exe.get_data(0x4d31fe-0x400000,118)).hexdigest(),'e718b1420c5b52c695c13564abdf7d62b64605c70e39046c4a6b99316734268d')
  body=self.disasm(0x4d31fe,118)
  for row in [('cmp','eax, 6'),('cmp','eax, 0x64'),('cmp','eax, 0x18'),('cmp','eax, 0x1b'),('call','dword ptr [edx + 0x2f0]')]:self.assertIn(row,body)
 def test_edible_modules_import_the_shared_bodies(self):
  exports={e.ordinal:e.address+0x400000 for e in pefile.PE(str(self.root/'Petz 5.exe')).DIRECTORY_ENTRY_EXPORT.symbols}
  brush=0x5acb30
  for name,root in [('Milk Bottle',0x24dc),('Bone',0x24cc),('Stick',0x24e4),('Tug Toy',0x24dc)]:
   m=pefile.PE(str(self.root/'Resource/Toyz'/(name+'.toy')));imports={i.address:i for d in m.DIRECTORY_ENTRY_IMPORT for i in d.imports}
   def body(slot):
    thunk=struct.unpack('<I',m.get_data(root+slot,4))[0]-0x10000000;self.assertEqual(m.get_data(thunk,2),bytes.fromhex('ff25'))
    return exports[imports[struct.unpack('<I',m.get_data(thunk+2,4))[0]].ordinal]
   self.assertEqual([body(s) for s in (0x2f0,0x2f8,0x300)],[0x4ecc30,0x4ed1c0,0x4ed340],name)
   # The goal-target, attachment, shift-sprite and draw slots are the Brush's bodies.
   for s in (0x10,0x1c,0x20,0x26c,0x270,0x214,0x220,0x280,0x288,0xfc,0x104,0x10c,0x28,0x3c,0x40,0x44,0x48,0x70):self.assertEqual(body(s),self.slot(brush,s),(name,hex(s)))

if __name__=='__main__':unittest.main()
