import copy,unittest
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from tests.petz.native_filled_vase_case_return_acceptance import accepted_retirement

def rows():
 def r(i,k,identity=None,end=None,**kw):return dict(index=i,kind=k,identity=identity,completed=True,endIndex=i+1 if end is None else end,**kw)
 return [r(0,'admit','vase',2),r(1,'remove','vase',argument=1,before={'deleted':0},after={'deleted':1}),r(2,'delete','vase',7),r(3,'save','vase',6,argument=0,before={'children':1,'shutdown':0,'persist':0,'retained':False}),r(4,'removeOption',name="Host Vase 130's ListSize"),r(5,'removeOption',name="Host Vase 130's AlpoInfo"),r(6,'remove','flower',argument=1,before={'deleted':0},after={'deleted':1}),r(7,'delete','flower')]
class Acceptance(unittest.TestCase):
 def test_original_nested_retirement(self):self.assertTrue(accepted_retirement(rows()))
 def test_missing_or_canceled_original_remove_rejected(self):
  for key,value in [('completed',False),('before',{'deleted':1}),('argument',0),('after',{'deleted':0})]:
   with self.subTest(key=key):
    x=rows();x[1][key]=value
    with self.assertRaises(AssertionError):accepted_retirement(x)
 def test_wrong_callback_ancestry_or_order_rejected(self):
  for index,key,value in [(0,'endIndex',1),(2,'endIndex',4),(3,'endIndex',7),(7,'index',5),(4,'index',8)]:
   with self.subTest(index=index,key=key):
    x=rows();x[index][key]=value
    with self.assertRaises(AssertionError):accepted_retirement(x)
 def test_duplicate_delete_or_persistent_save_rejected(self):
  x=rows();x.append(copy.deepcopy(x[-1]))
  with self.assertRaises(AssertionError):accepted_retirement(x)
  x=rows();x[3]['argument']=1
  with self.assertRaises(AssertionError):accepted_retirement(x)
if __name__=='__main__':unittest.main()
