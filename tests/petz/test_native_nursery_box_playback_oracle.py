import copy,unittest
from tests.petz.native_nursery_box_playback_oracle import acceptance
def trace():
 handle=[2,4,1,0,77];song={'handle':handle[:],'buffer':99}
 def row(i,kind,parent=None,**kw):return dict(id=i,kind=kind,parent=parent,completed=True,before={'open':0,'pending':0,'debounce':15},after={'open':0,'pending':0,'debounce':15},**kw)
 rows=[row(0,'input'),row(1,'update',groups=['OpenA']),row(2,'sound',1,sound=4,loop=0),row(3,'named',1,handle=handle,loop=1,path='original.wav'),row(4,'update',groups=['SpinA']),row(5,'input'),row(6,'update',groups=['CloseA']),row(7,'stop',6,buffers=[dict(token=99,slot=0x48,result=0),dict(token=99,slot=0x34,result=0)]),row(8,'sound',6,sound=1,loop=0),row(9,'update',groups=['RestA'])]
 for i in [0,5]:rows[i]['after'].update(pending=1,debounce=0)
 rows[1]['after']['open']=1;rows[3]['after'].update(song=copy.deepcopy(song),mixer=77)
 rows[6]['before']['open']=1
 rows[7]['before']['song']=copy.deepcopy(song);rows[7]['after']['song']=copy.deepcopy(song)
 return dict(error=None,nativeFault=None,overflow=False,expectedSong='original.wav',rows=rows)
class Oracle(unittest.TestCase):
 def test_complete_native_cycle(self):self.assertEqual(acceptance(trace())['song']['path'],'original.wav')
 def test_generation_owner_parent_or_missing_completed_stage_rejected(self):
  changes=[lambda t:t['rows'][3].update(path='different.wav'),lambda t:t.update(nativeFault='late'),lambda t:t.update(overflow=True),lambda t:t['rows'][3].update(parent=4),lambda t:t['rows'][3]['after'].update(mixer=78),lambda t:t['rows'][7]['before']['song']['handle'].__setitem__(1,5),lambda t:t['rows'][7]['buffers'].reverse(),lambda t:t['rows'][7]['buffers'][0].update(token=100),lambda t:t['rows'][6].update(completed=False),lambda t:t['rows'][9].update(groups=['SpinA']),lambda t:t['rows'][0]['before'].update(debounce=14)]
  for change in changes:
   t=trace();change(t)
   with self.assertRaises(AssertionError):acceptance(t)
if __name__=='__main__':unittest.main()
