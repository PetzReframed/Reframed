import unittest
from tests.petz.native_pig_rooting_natural_oracle import classify,final_status
class CapacityTests(unittest.TestCase):
 def test_capacity_overrides_existing_proof(self):
  s={'proof':{'generation':1},'enabled':False,'overflow':True,'capacity':{'reason':'plan-rows'}}
  self.assertEqual(classify(s),'incomplete');self.assertEqual(final_status('passed',s),'incomplete')
 def test_native_and_metadata_faults_remain_failed(self):
  for key in ['error','nativeFault']:
   s={'proof':{'generation':1},'overflow':True,key:'original fault'}
   self.assertEqual(classify(s),'failed');self.assertEqual(final_status('passed',s),'failed')
 def test_cleanup_failure_cannot_be_downgraded(self):
  self.assertEqual(final_status('failed',{'overflow':True}),'failed')
 def test_no_overflow_without_proof_cannot_pass(self):
  self.assertEqual(classify({'enabled':False,'proof':None}),'incomplete')
if __name__=='__main__':unittest.main()
