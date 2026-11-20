import copy,unittest
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from tests.petz.native_filled_chest_room_exit_acceptance import accepted_retirement,accepted_carry

def rows():
 def r(i,k,identity=None,end=None,**kw):return dict(index=i,kind=k,identity=identity,completed=True,endIndex=i+1 if end is None else end,**kw)
 return [r(0,'kill','chest',2,before={'direct':True,'themeLinked':True},after={'themeLinked':False}),r(1,'remove','chest',argument=1,before={'deleted':0},after={'deleted':1}),r(2,'delete','chest',7),r(3,'save','chest',6,argument=0,before={'children':1,'shutdown':0,'persist':0,'retained':False}),r(4,'removeOption',name="Host Treasure Chest 130's ListSize"),r(5,'removeOption',name="Host Treasure Chest 130's AlpoInfo"),r(6,'remove','ball',argument=1,before={'deleted':0},after={'deleted':1}),r(7,'delete','ball')]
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
 def test_held_or_unlinked_theme_and_uncleared_link_rejected(self):
  for phase,key,value in [('before','direct',False),('before','themeLinked',False),('after','themeLinked',True)]:
   with self.subTest(phase=phase,key=key):
    x=rows();x[0][phase][key]=value
    with self.assertRaises(AssertionError):accepted_retirement(x)
 def test_native_hold_and_draw_points_allow_changing_art_but_not_wrong_motion(self):
  before={'chest':{'token':1,'hostToken':3,'held':True,'state':0,'holdPoint':[335,540],'rect':[276,494,394,561]},'ball':{'token':2,'parentToken':3,'drawPoint':[336,527]}}
  after={'chest':{'token':1,'hostToken':3,'held':True,'state':0,'holdPoint':[639,528],'rect':[579,481,699,546]},'ball':{'token':2,'parentToken':3,'drawPoint':[640,515]}}
  self.assertEqual(accepted_carry(before,after),[304,-12])
  bad=copy.deepcopy(after);bad['ball']['drawPoint'][0]-=1
  with self.assertRaises(AssertionError):accepted_carry(before,bad)
  bad=copy.deepcopy(after);bad['ball']['token']=9
  with self.assertRaises(AssertionError):accepted_carry(before,bad)
  bad=copy.deepcopy(before);bad['chest']['held']=False
  with self.assertRaises(AssertionError):accepted_carry(bad,after)
if __name__=='__main__':unittest.main()
