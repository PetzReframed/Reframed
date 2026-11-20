import unittest
from tests.petz.native_selected_box_helpers import acceptance_status
class SelectedAcceptance(unittest.TestCase):
 def test_accepts_completed_callback_with_healthy_bounded_continuation(self):
  self.assertEqual(acceptance_status([{}],40,{'overflow':False,'error':None},60,1200),'passed')
 def test_missing_callback_or_short_continuation_is_incomplete(self):
  for matched,count in [([],40),([{}],39)]:
   self.assertEqual(acceptance_status(matched,count,{'overflow':False,'error':None},5,100),'incomplete')
 def test_poll_overshoot_does_not_pass(self):
  for seconds,updates in [(60.001,1200),(60,1201)]:
   self.assertEqual(acceptance_status([{}],40,{'overflow':False,'error':None},seconds,updates),'incomplete')
 def test_late_observer_fault_or_overflow_fails(self):
  for trace in [{'overflow':True,'error':None},{'overflow':False,'error':'late failure'}]:
   with self.assertRaises(AssertionError):acceptance_status([{}],40,trace,5,100)
if __name__=='__main__':unittest.main()
