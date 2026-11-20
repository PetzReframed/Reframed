import unittest,copy
from tests.petz.native_back_yard_leaf_oracle import episode
class Oracle(unittest.TestCase):
 def sample(self):
  start={'kind':'play','completed':True,'after':{'tick':10},'arg':3}
  draws=[{'kind':'draw','completed':True,'before':{'tick':11+i,'frame':i},'after':{'tick':11+i,'frame':i,'rect':[0,0,10,10]},'arg':{'bounds':[0,0,10,10],'clip':[0,0,100,100],'viewport':[0,0,100,100]}}for i in range(2)]
  return {'rows':[start,*draws],'current':{'tick':15,'inArea':True,'queue':3,'position':3},'error':None,'nativeFault':None,'overflow':False,'ambiguous':False}
 def test_complete_same_episode_and_negative_gates(self):
  t=self.sample();self.assertEqual(episode(t)['count'],3)
  for field in ['ambiguous']:
   q=copy.deepcopy(t);q[field]=True;self.assertIsNone(episode(q))
  q=copy.deepcopy(t);q['current']['position']=2;self.assertIsNone(episode(q))
  q=copy.deepcopy(t);q['rows'][2]['before']['frame']=0;q['rows'][2]['after']['frame']=0;self.assertIsNone(episode(q))
  q=copy.deepcopy(t);q['rows'][2]['after']['frame']=9;self.assertIsNone(episode(q))
  q=copy.deepcopy(t);q['rows'][0]['completed']=False;self.assertIsNone(episode(q))
  q=copy.deepcopy(t);q['rows'][1]['completed']=False;self.assertIsNone(episode(q))
  q=copy.deepcopy(t);q['nativeFault']='late';self.assertRaises(AssertionError,episode,q)
