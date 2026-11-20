"""Recorded occlusion geometry and mocked public input; no browser."""
import copy,unittest
from unittest.mock import Mock
from tests.petz.native_arabia_contained_case_parking import origin,park_case,overlaps

def sample():
 return {'viewport':[0,0,1024,718],'case':{'token':1,'sameOwner':True,'rect':[20,435,327,633],'grab':[133,435,213,460],'size':1,'held':False,'holder':0},'theme':{'token':2,'rect':[224,590,358,645]},'basket':{'token':3,'band':[619,568,771,608]},'remembered':{'sameOwner':True}}
def states():
 first=sample();collapsed=copy.deepcopy(first);collapsed['case'].update(rect=[20,435,133,633],grab=[36,435,116,460],size=0)
 held=copy.deepcopy(collapsed);held['case'].update(held=True,holder=4)
 after=copy.deepcopy(collapsed);x,y=origin(collapsed['case'],collapsed['viewport'],[collapsed['theme']['rect'],collapsed['basket']['band']]);after['case']['rect']=[x,y,x+113,y+198]
 return first,collapsed,held,after,copy.deepcopy(after)
class Parking(unittest.TestCase):
 def test_recorded_full_case_cannot_fit_but_collapsed_interval_clears_both(self):
  a,b,_,_,_=states();protected=[a['theme']['rect'],a['basket']['band']]
  self.assertIsNone(origin(a['case'],a['viewport'],protected));p=origin(b['case'],b['viewport'],protected);self.assertIsNotNone(p)
  self.assertTrue(all(not overlaps([*p,p[0]+113,p[1]+198],r) for r in protected))
 def test_public_collapse_handle_release_and_actual_settled_proof(self):
  rows=states();state=Mock(side_effect=rows);mouse=Mock();collapse=Mock();result=park_case(state,Mock(),Mock(),mouse,collapse,Mock())
  collapse.assert_called_once();mouse.down.assert_called_once();mouse.up.assert_called_once();self.assertEqual(result,rows[-1])
 def test_drop_clamping_or_owner_change_cannot_pass_requested_destination(self):
  for kind in ['occluded','owner','held','moving']:
   rows=list(states())
   if kind=='occluded':rows[3]['case']['rect']=sample()['case']['rect']
   elif kind=='owner':rows[3]['case']['sameOwner']=False
   elif kind=='held':rows[2]['case']['held']=False
   else:rows[4]['case']['rect'][0]+=1
   mouse=Mock()
   with self.subTest(kind=kind),self.assertRaises(AssertionError):park_case(Mock(side_effect=rows),Mock(),Mock(),mouse,Mock(),Mock())
   mouse.up.assert_called_once()
 def test_no_interval_fails_without_blind_drag(self):
  a=sample();a['case']['size']=0;a['theme']['rect']=[0,0,1024,718];mouse=Mock()
  with self.assertRaisesRegex(AssertionError,'parking interval'):park_case(lambda:a,Mock(),Mock(),mouse,Mock(),Mock())
  mouse.down.assert_not_called()
if __name__=='__main__':unittest.main()
