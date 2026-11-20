import copy,unittest
from tests.petz.native_filled_chest_refresh_acceptance import committed,fresh
class Oracle(unittest.TestCase):
 def capture(self):
  return dict(complete=True,row=dict(epoch='old',scene='South Seas',themeOverrideAbsent=True,closed=True,released=True,ballParent=30,chestHost=30,childCount=1,chestId=104,ballId=105),areaIds=[],childIds=[105],childModules=['Toyz/Jingle Ball.toy'],stored='committed',stableStored='committed')
 def new(self):
  return dict(epoch='new',scene='South Seas',canonicalArea=True,themeOverrideAbsent=True,areaLoadComplete=True,initTempComplete=True,themeToken=104,createdThemeToken=104,themeOwnerCurrent=True,shipOwnerCurrent=True,savedTrackedLoads=[],nonreciprocalParentTokens=[],themeModule='Toyz/Jingle Ball.toy',themeChildren=0,themeNestedLoad=False)
 def test_retained_unreachable_child_and_new_ball_are_allowed(self):
  c=self.capture();self.assertTrue(committed(c));self.assertTrue(fresh(c,self.new()))
 def test_area_parent_or_child_rows_reject(self):
  for value in [104,105]:
   c=self.capture();c['areaIds']=[value]
   with self.assertRaises(AssertionError):committed(c)
 def test_old_observer_fault_or_overflow_rejects(self):
  for key in ['error','overflow']:
   c=self.capture();c[key]=True
   with self.assertRaises(AssertionError):committed(c)
 def test_generation_drift_rejects(self):
  c=self.capture();c['stableStored']='later'
  with self.assertRaises(AssertionError):committed(c)
 def test_saved_child_or_nonreciprocal_owner_rejects(self):
  for key in ['savedTrackedLoads','nonreciprocalParentTokens']:
   r=self.new();r[key]=[105]
   with self.assertRaises(AssertionError):fresh(self.capture(),r)
 def test_fresh_chest_requires_no_nested_load_or_child(self):
  for key,value in [('themeChildren',1),('themeNestedLoad',True)]:
   r=self.new();r['themeModule']='Toyz/Treasure Chest.toy';r[key]=value
   with self.assertRaises(AssertionError):fresh(self.capture(),r)
 def test_incomplete_original_initialization_cannot_pass(self):
  r=self.new();r['initTempComplete']=False
  with self.assertRaises(AssertionError):fresh(self.capture(),r)
if __name__=='__main__':unittest.main()
