import unittest
from tests.petz.native_nursery_window_oracle import restored_group,within_stage,restored_box
class WindowGates(unittest.TestCase):
 def trace(self):return {'error':None,'nativeFault':None,'overflow':False,'current':{'key':"Window -7's Open",'open':1},'rows':[{'kind':'update','completed':True,'after':1,'group':'OpenA'}]}
 def test_exact_name_signed_id_required_despite_same_open(self):
  self.assertTrue(restored_group(self.trace(),1,"Window -7's Open",10))
  for key in ["Window 7's Open","Mobile -7's Open"]:
   with self.assertRaises(AssertionError):restored_group(self.trace(),1,key,1)
 def test_slow_query_cannot_return_late_success(self):
  with self.assertRaises(AssertionError):restored_group(self.trace(),1,"Window -7's Open",10.001)
  with self.assertRaises(AssertionError):within_stage(10.001)
 def test_incomplete_update_wrong_group_and_native_fault_reject(self):
  for field,value in [('completed',False),('group','ClosedA')]:
   t=self.trace();t['rows'][0][field]=value;self.assertFalse(restored_group(t,1,"Window -7's Open",1))
  t=self.trace();t['nativeFault']='fault'
  with self.assertRaises(AssertionError):restored_group(t,1,"Window -7's Open",1)
class BoxGates(unittest.TestCase):
 def fixture(self):
  saved={'id':125,'module':'Toyz/Enchanted Box.toy','selector':0,'rect':[1,2,3,4],'properties':[6,7]}
  row={**saved,'token':99};loaded={'epoch':'new','error':None,'loads':[{'completed':True,'rows':[row]}]};live={**row,'rect':[9,10,11,12]}
  return saved,loaded,live
 def test_load_position_is_exact_while_later_live_movement_is_allowed(self):
  saved,loaded,live=self.fixture();self.assertEqual(restored_box(loaded,'old',saved,live)['rect'],saved['rect'])
  loaded['loads'][0]['rows'][0]['rect']=[9,10,11,12]
  with self.assertRaises(AssertionError):restored_box(loaded,'old',saved,live)
 def test_prior_failed_load_cannot_be_filtered_away(self):
  for failure in [{'completed':False,'rows':[]},{'completed':True,'nativeFault':'fault','rows':[]}]:
   saved,loaded,live=self.fixture();loaded['loads'].insert(0,failure)
   with self.assertRaises(AssertionError):restored_box(loaded,'old',saved,live)
 def test_same_epoch_wrong_live_identity_or_properties_reject(self):
  for field,value in [('token',100),('properties',[0,0]),('id',126)]:
   saved,loaded,live=self.fixture();live[field]=value
   with self.assertRaises(AssertionError):restored_box(loaded,'old',saved,live)
  saved,loaded,live=self.fixture()
  with self.assertRaises(AssertionError):restored_box(loaded,'new',saved,live)
if __name__=='__main__':unittest.main()
