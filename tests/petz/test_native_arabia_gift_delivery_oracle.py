import unittest,copy
from tests.petz.native_arabia_gift_delivery_oracle import offered,pickup
class Oracle(unittest.TestCase):
 def fixture(self):
  before=dict(plan=22,planPhase=4,planMode=1,tokenMatches=True,sameOwners=True,tick=4,state=25,event3=True,held=True,inHost=True)
  after=dict(state=25,sameOwners=True,held=False,inHost=False,inArea=True)
  return dict(fault=None,overflow=False,skipped=False,lost=False,offered=True,rows=[dict(id=i,parents=[],branches=[dict(kind='action78' if k=='plan' else 'event3',snapshot=copy.deepcopy(before))],kind=k,completed=True,before=copy.deepcopy(before),after=copy.deepcopy(after))for i,k in enumerate(['plan','state'])])
 def test_complete_offer(self):self.assertEqual(offered(self.fixture())['kind'],'state')
 def test_no_stitch_or_exit_drop(self):
  for key in ['lost','skipped','overflow','fault']:
   p=self.fixture();p[key]=True
   with self.assertRaises(AssertionError):offered(p)
  for index,key,value in [(0,'planMode',0),(0,'tokenMatches',False),(0,'sameOwners',False),(1,'held',False),(1,'plan',31)]:
   p=self.fixture();p['rows'][index]['before'][key]=value
   with self.assertRaises(AssertionError):offered(p)
  for index in [0,1]:
   p=self.fixture();p['rows'][index]['branches']=[]
   with self.assertRaises(AssertionError):offered(p)
  p=self.fixture();p['rows'][1]['parents']=[99]
  with self.assertRaises(AssertionError):offered(p)
  p=self.fixture();p['rows'][1]['completed']=False
  with self.assertRaises(AssertionError):offered(p)
 def test_exact_pickup_owner(self):
  row=dict(sameOwner=True,registered=True,held=True);pickup(row)
  for key in row:
   bad={**row,key:False}
   with self.assertRaises(AssertionError):pickup(bad)
