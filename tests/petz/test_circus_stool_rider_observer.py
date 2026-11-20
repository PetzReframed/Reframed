import unittest
from copy import deepcopy
from tests.petz.check_browser_native_circus_stool_rider import rider_matches,ledges_offscreen
class RiderOracle(unittest.TestCase):
 def test_exact_actual_reciprocal_ledge_required(self):
  stool={'token':100,'boundaries':[{'token':200},{'token':201}]};ball={'token':101,'ledge':201,'rider':100,'holder':100,'held':False}
  self.assertTrue(rider_matches(stool,ball,100,101))
  for key,value in [('token',102),('ledge',202),('rider',0),('holder',101),('held',True)]:
   changed=deepcopy(ball);changed[key]=value
   with self.subTest(key=key):self.assertFalse(rider_matches(stool,changed,100,101))
  self.assertFalse(rider_matches(stool,ball,999,101))
 def test_both_exact_original_ledges_must_move_offscreen(self):
  s={'boundaries':[{'token':200,'rect':[999,717,1000,718]},{'token':201,'rect':[999,717,1000,718]}]}
  self.assertTrue(ledges_offscreen(s,[0,0,1000,718],[200,201]))
  for change in ['rectangle','token','missing']:
   x=deepcopy(s)
   if change=='rectangle':x['boundaries'][1]['rect'][0]=998
   elif change=='token':x['boundaries'][1]['token']=202
   else:x['boundaries'].pop()
   self.assertFalse(ledges_offscreen(x,[0,0,1000,718],[200,201]))

import unittest
from tests.petz.check_browser_native_circus_stool_rider import release_geometry_valid as valid
class ReleasePrerequisite(unittest.TestCase):
 def test_retained_failed_trial_rejected_before_release(self):
  self.assertFalse(valid([498,485,520,507],352,[482,529,537,541],[0,0,1020,718]))
 def test_source_compatible_horizon_straddling_seat(self):
  self.assertTrue(valid([498,307,520,329],352,[482,330,537,342],[0,0,1020,718]))
 def test_strict_horizon_and_ledge_edges(self):
  bounds=[0,0,1020,718];ledge=[482,330,537,342]
  self.assertFalse(valid([498,330,520,352],352,ledge,bounds))
  self.assertFalse(valid([498,281,520,303],352,ledge,bounds))
  self.assertFalse(valid([477,307,499,329],352,ledge,bounds))
  self.assertFalse(valid([498,307,520,329],352,ledge,[0,310,1020,718]))




import unittest
from tests.petz.check_browser_native_circus_stool_rider import release_geometry_valid,rectangles_disjoint
class FullPlacementPrerequisite(unittest.TestCase):
 def test_retained_second_attempt_overlaps_actual_stool_body(self):
  r=[498,299,520,321];seat=[482,315,537,327];body=[462,315,557,390]
  self.assertTrue(release_geometry_valid(r,344,seat,[0,0,1020,718]))
  self.assertFalse(rectangles_disjoint(r,body))
 def test_one_pixel_above_actual_seat_is_visible_eligible_and_body_disjoint(self):
  r=[498,292,520,314];seat=[482,315,537,327];body=[462,315,557,390]
  self.assertTrue(release_geometry_valid(r,344,seat,[0,0,1020,718]));self.assertTrue(rectangles_disjoint(r,body))
 def test_edge_and_overlapping_body_have_distinct_native_overlap_results(self):
  body=[462,315,557,390]
  self.assertTrue(rectangles_disjoint([498,293,520,315],body))
  self.assertFalse(rectangles_disjoint([498,294,520,316],body))
if __name__=='__main__':unittest.main()
