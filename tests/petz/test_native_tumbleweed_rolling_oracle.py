import unittest
from tests.petz.native_tumbleweed_rolling_oracle import accepted
class Oracle(unittest.TestCase):
 def trace(self):
  return dict(rows=[dict(tick=i,token=1,rect=[i,0,i+10,10])for i in range(20)],decisions=[dict(tick=19,token=1,rect=[19,0,29,10],viewport=[0,0,100,100],percent=50,value=1)],continuations=[dict(tick=19,token=1,physical=0,completed=True)])
 def test_accepts_motion_and_native_success(self):self.assertTrue(accepted(self.trace()))
 def test_rejects_no_completed_continuation_and_wrong_identity(self):
  t=self.trace();t['continuations'][0]['completed']=False;self.assertFalse(accepted(t));t=self.trace();t['continuations']=[];self.assertFalse(accepted(t));t=self.trace();t['continuations'][0]['token']=2;self.assertFalse(accepted(t))
 def test_rejects_wrong_viewport_branch_and_fault(self):
  t=self.trace();t['decisions'][0]['percent']=20
  with self.assertRaises(AssertionError):accepted(t)
  t=self.trace();t['error']='probe failure';self.assertFalse(accepted(t))
if __name__=='__main__':unittest.main()
