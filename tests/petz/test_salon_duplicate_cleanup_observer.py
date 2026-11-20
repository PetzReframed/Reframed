import copy,unittest
from tests.petz.check_browser_native_salon_duplicate_cleanup import one_pair,MODULES
class PairOracle(unittest.TestCase):
 def test_requires_live_direct_canonical_pair(self):
  rows=[{'module':m,'token':i+1,'direct':True,'deleted':0} for i,m in enumerate(MODULES)]
  value={'salon':True,'tools':rows,'canonical':copy.deepcopy(rows)};one_pair(value)
  for change in ('extra','replaced','deleted','nested'):
   bad=copy.deepcopy(value)
   if change=='extra':bad['tools'].append(dict(rows[0],token=3))
   elif change=='replaced':bad['tools'][0]['token']=3
   elif change=='deleted':bad['tools'][0]['deleted']=1
   else:bad['tools'][0]['direct']=False
   with self.subTest(change=change),self.assertRaises(AssertionError):one_pair(bad)
if __name__=='__main__':unittest.main()
