import copy,unittest
from tests.petz.native_tortoise_facing_oracle import stationary_window
class StationaryOracle(unittest.TestCase):
 def rows(self):return[{'tick':i,'mouse':[2,50],'viewport':[0,0,100,100],'tortoise':{'sameOriginalOwner':True,'token':123,'module':'Toyz/Desert Tortoise.toy','rva':0x3830,'held':True,'state':7,'rect':[-8,40,12,60],'heading':2.9670597283903604,'film':20,'left':20,'right':21}}for i in range(12)]
 def accept(self,rows):return stationary_window(rows,token=123,rva=0x3830,mouse=[2,50])
 def test_partial_overlap_accepted(self):self.assertEqual(self.accept(self.rows())['samples'],12)
 def test_held_hiding_state_is_diagnostic(self):
  rows=self.rows()
  for row in rows:row['tortoise']['state']=0
  self.assertEqual(self.accept(rows)['samples'],12)
 def test_canonical_rect_projection_accepted(self):
  rows=self.rows()
  for r in rows:r['viewport'][0]={'left':0,'top':0,'right':100,'bottom':100}
  self.accept(rows)
 def test_exact_edge_or_outside_rejects(self):
  for box in [[-20,40,0,60],[100,40,120,60],[10,-20,30,0],[10,100,30,120]]:
   rows=self.rows();rows[4]['tortoise']['rect']=box
   with self.assertRaisesRegex(AssertionError,'intersection'):self.accept(rows)
 def test_heading_and_film_independently_must_stay_constant(self):
  for key,value in [('heading',0.17453292519943295),('film',21)]:
   rows=self.rows();rows[4]['tortoise'][key]=value
   with self.assertRaisesRegex(AssertionError,'both remain constant'):self.accept(rows)
 def test_owner_reuse_release_state_and_identity_rejected(self):
  for key,value in [('sameOriginalOwner',False),('token',124),('held',False),('rva',1)]:
   rows=self.rows();rows[4]['tortoise'][key]=value
   with self.assertRaises(AssertionError):self.accept(rows)
 def test_unsettled_native_cursor_and_duplicate_tick_rejected(self):
  for key,value in [('mouse',[3,50]),('tick',3)]:
   rows=self.rows();rows[4][key]=value
   with self.assertRaises(AssertionError):self.accept(rows)
 def test_short_window_and_nan_rejected(self):
  with self.assertRaises(AssertionError):self.accept(self.rows()[:-1])
  rows=self.rows();rows[2]['tortoise']['heading']=float('nan')
  with self.assertRaises(AssertionError):self.accept(rows)
if __name__=='__main__':unittest.main()
