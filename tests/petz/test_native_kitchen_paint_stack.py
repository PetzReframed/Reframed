import unittest
from tests.petz.native_kitchen_paint_stack import paint_color,projected_away,nearest_empty,ensured_id
from tests.petz.native_kitchen_paint_stack import instrument
from pathlib import Path
class Oracles(unittest.TestCase):
 def test_explicit_zero_is_not_absent(self):
  self.assertEqual(paint_color(lambda *_:bytes(4),'x','Can',0),bytes(4))
  for raw in [None,b'',b'\0',bytes([1,0,0,0])]:
   with self.assertRaises(AssertionError):paint_color(lambda *_:raw,'x','Can',0)
 def test_projection_includes_jitter_bottom_and_clamp(self):
  self.assertEqual(projected_away([10,20,70,80],[-5,-10,15,30],[2,-5]),[32,35,52,75])
  self.assertEqual(projected_away([10,20,70,80],[0,0,60,40],[2,-5]),[10,35,70,75])
 def test_nearest_ignores_occupied_and_keeps_original_tie_order(self):
  cells=[{'rect':[0,0,10,10],'occupied':True},{'rect':[10,0,20,10],'occupied':False},{'rect':[20,0,30,10],'occupied':False}]
  self.assertEqual(nearest_empty([15,0,25,10],cells),1)
class SourceGuards(unittest.TestCase):
 def test_original_calls_retained_once_and_drift_rejected(self):
  source=(Path(__file__).resolve().parents[2]/'web/petz/native-host-saved-objects.js').read_text()
  patched=instrument(source)
  for call in ["parent(receiver,actor);","actor.execution.field3694=savedIdentity.id;"]:
   self.assertEqual(patched.count(call),source.count(call))
  with self.assertRaises(AssertionError):instrument(source.replace('},nested);});parent(receiver,actor);','},nested);}); parent(receiver,actor);'))
 def test_identity_collision_skips_registered_and_reserved_ids(self):
  r={'before':{'id':120},'minimumId':100,'registry':[{'self':False,'id':120,'unavailable':False},{'self':False,'id':121,'unavailable':False}],'reserved':[122]}
  self.assertEqual(ensured_id(r),123)
  r['before']['id']=124;self.assertEqual(ensured_id(r),124)
class RawLoadOracle(unittest.TestCase):
 def fixture(self):
  import struct
  from tests.petz.check_browser_native_kitchen_paint_stack import decode
  raw=bytearray(0x2b4);raw[:len(b'Paint Can.toy')]=b'Paint Can.toy';struct.pack_into('<H',raw,0x20c,120);struct.pack_into('<i',raw,0x208,1);struct.pack_into('<37i',raw,0x220,*range(37));parsed=decode(raw)
  record={'hostName':'Paint Can 123','readHostName':'Paint Can 119','raw':list(raw),'before':{'id':120},'minimumId':100,'registry':[],'reserved':[],'ensuredId':120,'beforeParent':parsed.copy(),'after':parsed.copy()}
  return bytes(raw),record
 def test_exact_consumption_and_default_replacement_rejected(self):
  from tests.petz.check_browser_native_kitchen_paint_stack import verify_load
  raw,record=self.fixture();expected={'Paint Can 119':[raw]}
  self.assertEqual(len(verify_load(expected,{'rows':[record],'overflow':0})),1)
  with self.assertRaises(AssertionError):verify_load(expected,{'rows':[],'overflow':0})
  record['beforeParent']['properties']=[6]*37
  with self.assertRaises(AssertionError):verify_load(expected,{'rows':[record],'overflow':0})
 def test_same_decoded_fields_do_not_waive_changed_raw_bytes(self):
  from tests.petz.check_browser_native_kitchen_paint_stack import verify_load
  raw,record=self.fixture();record['raw'][0x100]=99
  with self.assertRaises(AssertionError):verify_load({'Paint Can 119':[raw]},{'rows':[record],'overflow':0})
class SaveProjection(unittest.TestCase):
 def test_live_treat_retained_but_original_save_flag_excludes_it(self):
  from tests.petz.native_kitchen_paint_stack import saved_projection
  r={'module':'Toyz/Chicken Treat Box.toy','kind':'treat','root':0x351c,'selector':1,'parentModule':'Toyz/Chicken Treat Box.toy','parentRoot':0x3870,'caseToy':True,'flags':{'deleted':0,'saveable':0,'loadFlags':0}}
  rows=[r];saved,excluded=saved_projection(rows);self.assertEqual(saved,[]);self.assertEqual(excluded,[r]);self.assertEqual(rows,[r])
  import copy
  for change in [{'module':'Toyz/Paint Can.toy'},{'selector':0},{'root':0x3870},{'caseToy':False},{'flags':{'deleted':0,'saveable':1,'loadFlags':0x200}}]:
   bad=copy.deepcopy(r);bad.update(change)
   with self.assertRaises(AssertionError):saved_projection([bad])
 def test_eligible_brush_must_remain_in_saved_projection(self):
  from tests.petz.native_kitchen_paint_stack import saved_projection
  r={'module':'Toyz/Paint Can.toy','root':0x356c,'selector':1,'caseToy':True,'flags':{'deleted':0,'saveable':1,'loadFlags':0}}
  self.assertEqual(saved_projection([r]),([r],[]))
class RetirementSourceGuard(unittest.TestCase):
 def test_exact_insertion_retains_body_and_rejects_drift(self):
  from tests.petz.native_kitchen_paint_stack import instrument_retirement
  source=(Path(__file__).resolve().parents[2]/'web/petz/native-alpo-destruction.js').read_text()
  patched=instrument_retirement(source)
  self.assertEqual(patched.split('\n',1)[1].replace('auditHostRetirement(world,actor,host);',''),source)
  self.assertEqual(patched.count('auditHostRetirement(world,actor,host);'),1)
  with self.assertRaises(AssertionError):instrument_retirement(source.replace(' function destroyHost(actor,host,explicitHead=null){',' function destroyHost(actor,host,explicitHead=null) {'))
if __name__=='__main__':unittest.main()
