import unittest
from tests.petz.native_case_clear_subject import free_left
class Intervals(unittest.TestCase):
 def test_left_subject_right_basket_and_real_normal_width(self):
  x=free_left(1024,130,[[62,591,96,636],[617,568,769,608]],20)
  self.assertTrue(x>=104 and x+130<=609 or x>=777 and x+130<=1024)
 def test_overlapping_blocks_and_edge_clipping(self):
  self.assertEqual(free_left(500,100,[[-10,0,90,20],[80,0,200,20],[400,0,550,20]],0),292)
 def test_no_free_interval_fails_without_retry(self):
  with self.assertRaises(AssertionError):free_left(300,130,[[0,0,100,20],[200,0,300,20]],0)
if __name__=='__main__':unittest.main()
