"""Complete original P4 Easter pair: owned bodies, named ABI mapping and retained art."""
import hashlib,os,struct,unittest,json
from pathlib import Path
import pefile
from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip,legacy_filmstrip_sprite
from tools.petz.assets.source import game_file
ROOT=Path(__file__).resolve().parents[2]
P4=Path(os.environ.get('PETZ4_GAME_DIR',''))/'Petz 4.exe'
P5=Path(os.environ.get('PETZ_GAME_DIR',''))/'Petz 5.exe'
ORIGINALS=P4.exists() and P5.exists(),'Set PETZ4_GAME_DIR and PETZ_GAME_DIR for original evidence'
SHA={'Easter Basket':'00d9a19cbb441e49e642c6868f09e58de2c9b3f47866eeafb3d83509ac92f639','Easter Egg':'97c15252a6a6a5e171bc58d668e3e2fa6feb2753afbf25a1ef4ed727bf9fc0a3'}
BODIES={'Easter Basket': {'0x10e0': [233, 'c1bb1dbc9ff07592116ade2b30234c7443e78b85e3ca9347f025665778c356de'], '0x11d0': [19, 'dc64435ccbf5edf471f925f674dc6dfe3cd63274e511b540a64b7c0b3a65a435'], '0x11f0': [43, 'd0c5000ed2d61794913e759114f8ac429face0cebcbac892d01b851cccc13f20'], '0x1220': [148, '2da791a4a84a232836e6a56d0b870311363801bb4a816cad6dbad5010e189c34'], '0x12c0': [6, '5cdea259133eaf71c04a84326fd36608851a1483724d1ee769f9403ff80b4eea'], '0x12d0': [257, '7c59721e0ab28ff73c80c48fe2d8e7c2aa5eeed596d3bb79b1e5a7483231c544'], '0x13e0': [141, '34c2249ab3df39f4d6fabd7886bca2a211b0cec14fbef51a34f8d96b66860377'], '0x1470': [107, 'd95edf95889da9dc67562c9aab6e6af1d8abaee78dfd2038077c76a11b3a2a1c'], '0x14e0': [125, 'eb8ff6eeb5efd27ce9560d1a2a943625b333d3998e8bceeae6a88d2a10b126d8'], '0x1560': [159, '3d63ed6b94de6d8724040b7e52cde2f90cd6151e1f322ced5e8f6af37715b18a'], '0x1600': [433, '7e601dd6a939ce24d42609f139d05ce645861737b928e1ac1839e0e700d0c70a'], '0x17c0': [44, '69eb24b056116038d3955420ae98dca45c3db797cd2bd2f73cb13962817efc32'], '0x17f0': [158, 'cc2ef32129afed1ba88081ce06c6ffe7002469da9f93ebe040b15906b6322ffe'], '0x18d0': [33, 'd0938975f57db6cf88586d4efeb82c01f179eda082df9a4a2f38415183403e4b'], '0x1910': [6, 'e462265235c868ce3f6989298e15a531e80bed7d022dbf931aff128398e93d19']}, 'Easter Egg': {'0x10e0': [249, 'd0687a372c3c05588cc230d31d17e9e787088a3ae7b27035469677d51d159f81'], '0x11e0': [19, 'dc64435ccbf5edf471f925f674dc6dfe3cd63274e511b540a64b7c0b3a65a435'], '0x1200': [43, '94b300a99faa2fecad9c867341bc8bf2deaec964e016b91cd0ecb662a7aa97af'], '0x1230': [194, 'f31e7902d1b39a067fe44780ff2873bb2f21e46a822ca343809043833bbabbf1'], '0x1300': [86, 'c3b0fae3e61044667f711dbd121a854e75bd351a0cf36f8a1cdaba33fa45abcb'], '0x1360': [757, 'fe720f3b302b672c4197541459773d770ea59d9368f96c89ca395684d4bd6b36'], '0x1660': [234, '05f70a89ad7e8d84f666029fea8edefe1870e862f6ca28f95972de0fe1711867'], '0x1750': [407, '36a0afd57f9657fe48f2cee1580c62eafb4eb046c740b9a200446a8ec031b383'], '0x18f0': [221, '3f94b77d44b743d3f43e623cadb47b89d7416f5ab6640071f6967ffa008a1e4e'], '0x19d0': [356, '35f5a4e84a93ce0edfd3a1550254a153f97f39eeac7a863d12f57d806f1fe1f8'], '0x1b40': [385, 'dda349af74febe7922eb2372ff8033dbf739746430d0cb15c6b431775cf86288'], '0x1cd0': [32, 'eb0e5cdf242eaa19d447d62619a30652c9490337627bae78063e3a7d1adfa923'], '0x1cf0': [19, '2b679ab3891b37c67373114ff058801da24f7404d28ea5405d7ec329a519e79a'], '0x1d10': [44, '1820b1612b10c685b86ee504e2c377744bc3ee78673ba5773f24e90dc360a51e'], '0x1d40': [158, 'c35523e543cf295fadc939f04af567f6d3a7f8e413c61beae30510da62b7c9fb'], '0x1e20': [33, 'e276825d6b0412e62270db02db2f096b4e1ee5709dd348d86ef7f9cb61033f54'], '0x1e60': [6, '4550c7685ecefb7f31ee6ce39b1f9c2a1bab4bb9459fea0098235634414a0dd2'], '0x1ec0': [361, '33aae662cc323f425b575603b0754394f2290cafee25f0b7846a14a864c1c2c4']}}
EH={'Easter Basket': {'0x3988': [[429065504, 1, 268450216], [4294967295, 268443552]], '0x39b0': [[429065504, 1, 268450256], [4294967295, 268443600]], '0x39d8': [[429065504, 2, 268450296], [4294967295, 268443632, 0, 268443640]]}, 'Easter Egg': {'0x3a80': [[429065504, 1, 268450464], [4294967295, 268445648]], '0x3aa8': [[429065504, 1, 268450504], [4294967295, 268445696]], '0x3ad0': [[429065504, 2, 268450544], [4294967295, 268445728, 0, 268445736]], '0x3b00': [[429065504, 1, 268450592], [4294967295, 268445760]], '0x3b28': [[429065504, 1, 268450632], [4294967295, 268445792]]}}

class LegacyEasterSource(unittest.TestCase):
 def pe(self,name):return pefile.PE(data=(game_file('Resource/Toyz')/(name+'.toy')).read_bytes())
 def test_complete_owned_bodies_and_module_identity(self):
  for name,entries in BODIES.items():
   p=self.pe(name);self.assertEqual(hashlib.sha256((game_file('Resource/Toyz')/(name+'.toy')).read_bytes()).hexdigest(),SHA[name])
   for address,(size,sha)in entries.items():
    with self.subTest(module=name,body=address):self.assertEqual(hashlib.sha256(p.get_data(int(address,16),size)).hexdigest(),sha)
 def test_all_constructor_destructor_vector_and_resource_unwind_maps(self):
  for name,entries in EH.items():
   p=self.pe(name)
   for address,(info,rows)in entries.items():
    self.assertEqual(list(struct.unpack('<3I',p.get_data(int(address,16),12))),info)
    self.assertEqual(list(struct.unpack('<'+str(len(rows))+'I',p.get_data(info[2]-0x10000000,len(rows)*4))),rows)
 def test_original_factory_layouts_and_owned_slot_targets(self):
  for name,root,head,vb,aux,slots in [
   ('Easter Basket',0x3448,0x33f4,0x3740,0x374c,{0:0x11f0,0x1a8:0x1470,0x1b0:0x1600,0x208:0x11d0,0x2e8:0x12d0,0x2ec:0x13e0}),
   ('Easter Egg',0x3480,0x342c,0x3778,0x37c8,{0:0x1200,0x1a0:0x18f0,0x208:0x11e0,0x2ac:0x1300,0x2e4:0x1b40,0x2e8:0x19d0,0x2ec:0x1cf0})]:
   p=self.pe(name)
   for slot,target in slots.items():self.assertEqual(struct.unpack('<I',p.get_data(root+slot,4))[0],0x10000000+target)
   self.assertEqual(struct.unpack('<2i',p.get_data(vb,8)),(-0x130,0x3c80-0x130))
   self.assertEqual(struct.unpack('<2i',p.get_data(vb-8,8)),(-4,0x3c80-0x3434))
   factory=0x180e if name.endswith('Basket')else 0x1d5e;self.assertEqual(p.get_data(factory,5),bytes.fromhex('688c3c0000'))
   self.assertEqual(p.get_data(aux,4)!=b'\0'*4,True)
 @unittest.skipUnless(*ORIGINALS)
 def test_named_p4_imports_translate_to_exact_p5_virtual_slots(self):
  p4=pefile.PE(str(P4));p5=pefile.PE(str(P5));exports4={x.ordinal:x.name.decode()for x in p4.DIRECTORY_ENTRY_EXPORT.symbols if x.name};exports5={x.name.decode():0x400000+x.address for x in p5.DIRECTORY_ENTRY_EXPORT.symbols if x.name}
  for name,root in [('Easter Basket',0x3448),('Easter Egg',0x3480)]:
   p=self.pe(name);imports={x.address:(x.name.decode()if x.name else exports4[x.ordinal])for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports}
   for old,new in [(0x178,0x178),(0x18c,0x18c),(0x190,0x190),(0x1e4,0x1e0),(0x1fc,0x1f8),(0x20c,0x208),(0x220,0x21c),(0x230,0x22c),(0x23c,0x238),(0x240,0x23c),(0x278,0x274),(0x280,0x27c),(0x288,0x284),(0x2a8,0x2a4),(0x2dc,0x2d8)]:
    target=struct.unpack('<I',p.get_data(root+old,4))[0];thunk=p.get_data(target-0x10000000,6);self.assertEqual(thunk[:2],b'\xff\x25');native=imports[struct.unpack('<I',thunk[2:])[0]]
    self.assertEqual(struct.unpack('<I',p5.get_data(0x5ab954-0x400000+new,4))[0],exports5[native])
 def test_exact_pair_dependency_groups_and_collision_constants(self):
  basket=self.pe('Easter Basket');egg=self.pe('Easter Egg');self.assertEqual(basket.get_data(0x4198,30).split(b'\0')[0],b'\\Resource\\Toyz\\Easter Egg.toy')
  for address,name in [(0x521c,b'Smash'),(0x5224,b'Trans'),(0x522c,b'RestingA'),(0x5238,b'DroppedA')]:self.assertEqual(egg.get_data(address,len(name)+1),name+b'\0')
  for address,value in [(0x3418,256),(0x3780,.707),(0x3788,0),(0x3790,3)]:self.assertEqual(struct.unpack('<d',egg.get_data(address,8))[0],value)
  for name,count,total in [('Easter Basket',2,31),('Easter Egg',10,260)]:
   p=PeFile(game_file('Resource/Toyz')/(name+'.toy'));films=[r for r in p.resources if r.kind=='FLH'];self.assertEqual(len(films),count);self.assertEqual(sum(len(decode_legacy_filmstrip(p.get('FLH',r.name),p.get('FLM',r.name))['frames'])for r in films),total)
  p=PeFile(game_file('Resource/Toyz/Easter Egg.toy'));self.assertEqual([r.name for r in p.resources if r.kind=='WAV'],['EGGBREAK1','EGGBREAK2','EGGBREAK3','EGGBREAK4','EGGBREAK5'])
 def test_candidate_retains_every_original_resource_and_verifies_each_derived_sprite(self):
  rows=json.loads((ROOT/'tests/petz/fixtures/legacy-easter-candidates/inventory.json').read_text());self.assertEqual([len(r['resources'])for r in rows],[11,40])
  self.assertEqual(sum(r['size']for m in rows for r in m['resources']),2696875)
  for row in rows:
   p=PeFile(game_file('Resource')/row['container']);self.assertEqual(hashlib.sha256(p.data).hexdigest(),row['sha256'])
   originals=[r for r in row['resources']if 'conversion'not in r];self.assertEqual(len(originals),len(p.resources))
   for r in row['resources']:
    if 'conversion'in r:
     self.assertEqual(r['conversion'],'flh101-flm-to-spr-v1');data=legacy_filmstrip_sprite(p.get('FLH',r['name']),p.get('FLM',r['name']))
     self.assertEqual(r['offset'],next(x.offset for x in p.resources if x.kind=='FLH'and x.name==r['name']))
    else:data=p.data[r['offset']:r['offset']+r['size']]
    self.assertEqual(len(data),r['size']);self.assertEqual(hashlib.sha256(data).hexdigest(),r['sha256'])
 @unittest.skipUnless(*ORIGINALS)
 def test_legacy_history_and_film_index_are_separately_translated(self):
  p4=pefile.PE(str(P4));p5=pefile.PE(str(P5))
  self.assertEqual(p5.get_data(0x20790,7),bytes.fromhex('8a819e3b0000c3'))
  self.assertEqual(p4.get_data(0x8e5e0,7),bytes.fromhex('8a816a360000c3')) #GetSaveable
  self.assertEqual(p5.get_data(0x20680,7),bytes.fromhex('8a816a360000c3'))
  self.assertEqual(self.pe('Easter Egg').get_data(0x11ac,6),bytes.fromhex('889e6a360000')) #BL=0: original loose Eggs are not saved
  # P4 Alpo's vector constructor receives +3ba4; P5 explicitly uses +3ba0.
  self.assertEqual(p4.get_data(0xa21f1,6),bytes.fromhex('8d8ea43b0000'))
  self.assertIn(bytes.fromhex('a03b0000'),p5.get_data(0xa6470,1800))
  # P4 initializes current frame WORD+1a=-1; P5 initializes WORD+112=0.
  self.assertEqual(p4.get_data(0x60fd0,4),bytes.fromhex('6689461a'))
  self.assertEqual(p5.get_data(0x34a28,7),bytes.fromhex('66899e12010000'))
  self.assertEqual(hashlib.sha256(p4.get_data(0x99ef0,144)).hexdigest(),'4273ee3cedf353501d8954f0a489c5036a7c720e360ec1f4751a1edacde95b5c')
 @unittest.skipUnless(*ORIGINALS)
 def test_original_refill_drop_recenter_explains_nine_pixel_descent(self):
  p4=pefile.PE(str(P4))
  # Original Toy release passes false to Reset; false Update preserves bbox centre.
  self.assertEqual(hashlib.sha256(p4.get_data(0x618e0,25)).hexdigest(),'b2b4f4f5b31af9f9636f8a04c9b022ffd75ddfcd36df5c60e3794983a3e41ce6')
  self.assertEqual(hashlib.sha256(p4.get_data(0xe6480,130)).hexdigest(),'096031633e92b5ee235365378d0d5ec5f81c9fc354301bdbdf4b20a1bd239211')
  self.assertEqual(hashlib.sha256(p4.get_data(0x61920,460)).hexdigest(),'02ba8796040d73c7df0733330b6af8010904c61f6cb567854ba8817d7beafb69')
  self.assertEqual(p4.get_data(0xe64bf,7),bytes.fromhex('6a00e81ab4f7ff'))
  p=PeFile(game_file('Resource/Toyz/Easter Basket.toy'))
  frames=decode_legacy_filmstrip(p.get('FLH','EBASKET_X1'),p.get('FLM','EBASKET_X1'))['frames']
  self.assertEqual([(i,f['name'])for i,f in enumerate(frames)if f['name']],[(0,'DroppedA'),(15,'GrabbedA'),(25,'RestingA')])
  resting,dropped=frames[25],frames[0]
  self.assertEqual((resting['top']+resting['bottom'])//2-(dropped['top']+dropped['bottom'])//2,9)
 @unittest.skipUnless(*ORIGINALS)
 def test_original_saved_rectangle_precedes_resource_frame_zero_and_resting_origin(self):
  from capstone import Cs,CS_ARCH_X86,CS_MODE_32
  p=pefile.PE(str(P4));md=Cs(CS_ARCH_X86,CS_MODE_32)
  def asm(address,size):return {i.address:(i.mnemonic,i.op_str)for i in md.disasm(p.get_data(address-p.OPTIONAL_HEADER.ImageBase,size),address)}
  load=asm(0x4bddbe,0x58)
  self.assertEqual(load[0x4bddc9],('call','dword ptr [edx + 0x2c]'))
  self.assertEqual(load[0x4bddf7],('call','dword ptr [edx + 0x2dc]'))
  self.assertEqual(load[0x4bde09],('call','dword ptr [eax + 0xc]'))
  self.assertEqual(load[0x4bde13],('call','dword ptr [edx + 0x14]'))
  resources=asm(0x4e62c8,0x1c)
  self.assertEqual(resources[0x4e62c8],('call','0x461270'))
  self.assertEqual(resources[0x4e62de],('mov','word ptr [eax + 0x1a], 0'))
  source=PeFile(game_file('Resource/Toyz/Easter Basket.toy'))
  frames=decode_legacy_filmstrip(source.get('FLH','EBASKET_X1'),source.get('FLM','EBASKET_X1'))['frames']
  first,rest=frames[0],next(f for f in frames if f['name']=='RestingA')
  self.assertEqual(tuple(first[k]for k in ('left','top','right','bottom')),(213,300,393,426))
  self.assertEqual(tuple(rest[k]for k in ('left','top','right','bottom')),(214,310,393,435))
  # Origin-preserving transition misinterprets saved resting bounds by this exact delta.
  self.assertEqual((rest['left']-first['left'],rest['top']-first['top']),(1,10))
 def test_both_original_host_rtti_are_non_area_toys(self):
  expected=['ToySprite','AlpoSprite','ScriptSprite','XSprite','XSound','XDownload','XSmartObject','XDLink','Host','XSmartObject','XDLink','BannerAble']
  for name,root,own in [('Easter Basket',0x3448,'Sprite_EBasket_X1'),('Easter Egg',0x3480,'Sprite_Easter_Egg_X1')]:
   p=self.pe(name);base=p.OPTIONAL_HEADER.ImageBase
   def u(a):return struct.unpack('<I',p.get_data(a-base,4))[0]
   col=u(base+root-4);hierarchy=u(col+16);count=u(hierarchy+8);array=u(hierarchy+12);names=[]
   self.assertEqual(count,13)
   for i in range(count):
    descriptor=u(array+i*4);type_info=u(descriptor);names.append(p.get_data(type_info-base+8,100).split(b'\0')[0].decode()[4:-2])
    if i==9:self.assertEqual(struct.unpack('<3i',p.get_data(descriptor-base+8,12)),(0x3430,-1,0))
   self.assertEqual(names,[own]+expected)
if __name__=='__main__':unittest.main()
