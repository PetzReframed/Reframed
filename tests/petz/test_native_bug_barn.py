"""Exact Bug Barn/P3 Roach bodies and explicit compatible ABI evidence."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from tools.petz.assets.source import game_file
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class BugBarnSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.bug=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz/Bug Barn.toy'))
  cls.roach=pefile.PE(data=game_file('Resource/Toyz/Roach Motel.toy').read_bytes())
  cls.exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,p,r,n):return {i.address-0x10000000:(i.mnemonic+' '+i.op_str).strip() for i in self.md.disasm(p.get_data(r,n),0x10000000+r)}
 def test_complete_property_update_and_destructor_bodies(self):
  for p,rows in [(self.bug,[(0x1110,224,'ea08202af10a54736c2b3a7c22f7ac5be5ce24f6dfc81a7fdd4c3f053754cc32'),(0x1220,148,'36f18b68dd4219946071bb93bb2b17141c0b6dcbcfb4379499cdd418f8bea2db'),(0x12c0,300,'b39fe0830efcb1ca61fe333fcd4b70b17626bed8080cd9d1c51501edba5d4076'),(0x13f0,117,'f13ace751a6e3fc269eff0cb69ec8811b0f735bdd0fbd23e530e70e0a7fa748f'),(0x14a0,297,'c03feb72a7600328fbf4e81e73e86c8fc360b02e01962fb3fe70604bf23ec362')]),(self.roach,[(0x1110,148,'3436d2576558d4b704fca655e04239a789ef1b696b9c3162116cfd5c2f0d3b37'),(0x11b0,300,'d55e502a6cef3c51ab6a2fe4dc7bed77ea1dc239707f20abcfc5fd1f9b14f8a7'),(0x12e0,117,'da1b44a9ba13f36b8ec0f006ba54d34d9bb57e8c678a372db287c1f6d3c58dd2'),(0x1390,487,'65b59aa5ee62fda12e90159b5065121270b1c2d88702d7b967d8d4c94bcb9cc9')])]:
   for r,n,h in rows:
    code=p.get_data(r,n);self.assertEqual(hashlib.sha256(code).hexdigest(),h);last=list(self.md.disasm(code,0x10000000+r))[-1];self.assertEqual(last.mnemonic,'ret');self.assertEqual(last.address+last.size,0x10000000+r+n)
 def test_distinct_layouts_tables_flags_and_cadence(self):
  for p,root,host,props,update,threshold in [(self.bug,0x2490,0x245c,0x2e4,0x13f0,20),(self.roach,0x242c,0x23f4,0x2dc,0x12e0,14)]:
   self.assertEqual(p.get_dword_at_rva(host+8),0x10000000+update);self.assertEqual(p.get_dword_at_rva(root+props),0x100012c0 if p is self.bug else 0x100011b0);a=self.asm(p,update,117);self.assertEqual(a[update+24],f'cmp eax, {hex(threshold)}');self.assertIn('cmp esi, 0x50',a.values());self.assertEqual(sum('push 0x64'==x for x in a.values()),1)
  self.assertEqual(self.asm(self.bug,0x14c7,5)[0x14c7],'push 0x3c7c');self.assertEqual(self.asm(self.roach,0x13cd,5)[0x13cd],'push 0x3b6c')
  self.assertEqual(self.asm(self.bug,0x11d7,10)[0x11d7],'mov dword ptr [esi + 0x3c68], 0');self.assertEqual(self.asm(self.roach,0x147e,10)[0x147e],'mov dword ptr [esi + 0x3b58], 0')
 def test_named_mouse_global_and_base_update_map_to_existing_p5_services(self):
  names={e.ordinal:(e.name,e.address+0x400000) for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  b={i.address:names[i.ordinal] for d in self.bug.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.ordinal in names}
  r={i.address:i.name for d in self.roach.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  self.assertEqual(b[0x10002370],(r[0x1000235c],0x66a7c0));self.assertEqual(b[0x10002374],(r[0x10002360],0x58bd00))
  a=self.asm(self.bug,0x13f0,117);self.assertEqual(a[0x1428],'mov cl, byte ptr [eax + 0x3d5c]');self.assertEqual(a[0x1432],'mov eax, dword ptr [eax + 0x3d4c]');self.assertEqual(a[0x1443],'mov eax, dword ptr [0x10002370]');self.assertEqual(a[0x1450],'mov ecx, dword ptr [edx + 0x3d4c]')

 def test_inherited_routes_have_matching_named_p3_and_p5_imports(self):
  exports={e.ordinal:e.name for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols};old={i.address:i.name for d in self.roach.DIRECTORY_ENTRY_IMPORT for i in d.imports};new={i.address:exports.get(i.ordinal) for d in self.bug.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  def name(p,imports,address):
   code=p.get_data(address-0x10000000,6)
   return imports.get(struct.unpack('<I',code[2:])[0]) if code[:2]==b'\xff\x25' else None
  old_names={name(self.roach,old,self.roach.get_dword_at_rva(0x242c+i*4)) for i in range(185)}
  for slot in [0x6c,0x70,0x74,0x1a0,0x1ac,0x1b0,0x1bc,0x1f8,0x204,0x224,0x274,0x2a4,0x2a8,0x2d8,0x2e0]:
   target=name(self.bug,new,self.bug.get_dword_at_rva(0x2490+slot));self.assertIsNotNone(target,hex(slot));self.assertIn(target,old_names,hex(slot))
 def test_retained_legacy_art_has_four_real_edge_pixels_not_a_stock_alias(self):
  from server.petz.import_assets import load_project_assets
  from server.petz.legacy_filmstrip import legacy_filmstrip_sprite
  from server.petz.ui_assets import decode_ui_sprite
  assets=load_project_assets();old=assets.pe(assets.resource_root/'Toyz/Roach Motel.toy');new=assets.pe(assets.resource_root/'Toyz/Bug Barn.toy')
  def pixels(frame):return {(frame['left']+i%frame['width'],frame['top']+i//frame['width']):v for i,v in enumerate(frame['indices']) if v is not None}
  differences=[]
  for resource,count in [('BUGS_X1',22),('BUGS_X1_AWAY',5)]:
   a=decode_ui_sprite(legacy_filmstrip_sprite(old.get('FLH',resource),old.get('FLM',resource)));b=decode_ui_sprite(new.get('SPR',resource));self.assertEqual(list(a),list(b));left=[f for group in a.values() for f in group];right=[f for group in b.values() for f in group];self.assertEqual(len(left),count);self.assertEqual(len(right),count)
   for i,(x,y) in enumerate(zip(left,right)):
    px,py=pixels(x),pixels(y);delta={k for k in px.keys()|py.keys() if px.get(k)!=py.get(k)}
    if delta:differences.append((resource,i,len(delta)));self.assertTrue(all(k in px and k not in py for k in delta))
  self.assertEqual(differences,[('BUGS_X1',2,1),('BUGS_X1',12,1),('BUGS_X1',19,1),('BUGS_X1',21,1)])
