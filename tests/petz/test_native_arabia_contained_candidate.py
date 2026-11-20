import unittest,copy
from tests.petz.native_arabia_contained_oracle import retained_exit
from tests.petz.native_arabia_contained_source import sources,OLD
class Contracts(unittest.TestCase):
 def test_exact_original_body_retained(self):
  text=sources()['native-arabia-lifecycle.js'];self.assertIn(OLD.replace('function killTemp(area)','function killTempOriginal(area)'),text);self.assertEqual(text.count('()=>killTempOriginal(area)'),1)
 def test_container_only_completed_same_link(self):
  state=dict(token=1,area=2,host=3,linked=True,id=131);good=dict(fault=None,rows=[dict(completed=True,before=state,after=state.copy())]);retained_exit(good,1,2,3)
  for change in [dict(host=2),dict(linked=False),dict(token=4),dict(id=132)]:
   bad=copy.deepcopy(good);bad['rows'][0]['after'].update(change)
   with self.assertRaises(AssertionError):retained_exit(bad,1,2,3)
  for key,value in [('completed',False),('error','original failure')]:
   bad=copy.deepcopy(good);bad['rows'][0][key]=value
   with self.assertRaises(AssertionError):retained_exit(bad,1,2,3)
if __name__=='__main__':unittest.main()
