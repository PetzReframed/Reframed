import copy,unittest
from tests.petz.native_nursery_mobile_oracle import assert_cycle,assert_retirement
def trace():
    def row(i,kind,before,after,parent=None,**kw):return dict(id=i,kind=kind,before={'mode':before},after={'mode':after},parent=parent,completed=True,**kw)
    handle=[2,3,1,0,5];loop={'handle':handle,'buffer':99}
    rows=[row(0,'click',0,1,groups=['StartA']),row(1,'update',1,2,groups=['TurnA']),row(2,'sound',2,2,1,sound=0,loop=0,handle=[1,2,1,0,5]),row(3,'sound',2,2,1,sound=1,loop=1,handle=handle),row(4,'click',2,3,groups=['EndA']),row(5,'update',3,0),row(6,'stop',0,0,5,buffers=[dict(token=99,slot=0x48,result=0),dict(token=99,slot=0x34,result=0)]),row(7,'sound',0,0,5,sound=3,loop=0)]
    rows[3]['after']['loop']=copy.deepcopy(loop)
    rows[6]['before']['loop']=copy.deepcopy(loop);rows[6]['after']['loop']=copy.deepcopy(loop)
    return dict(error=None,nativeFault=None,overflow=False,rows=rows)
class Oracle(unittest.TestCase):
    def test_completed_same_parent_sound_start_and_stop(self):assert_cycle(trace())
    def test_fault_wrong_parent_or_wrong_buffer_cannot_pass(self):
        for mutate in [lambda t:t.update(nativeFault='late'),lambda t:t.update(overflow=True),lambda t:t['rows'][1].update(completed=False),lambda t:t['rows'][3].update(parent=0),lambda t:t['rows'][6]['buffers'][0].update(token=100),lambda t:t['rows'][6]['buffers'][0].update(result=-1),lambda t:t['rows'][4].update(groups=['StartA'])]:
            t=trace();mutate(t)
            with self.assertRaises(AssertionError):assert_cycle(t)
    def test_exact_owner_retirement_while_running(self):
        t=dict(error=None,nativeFault=None,overflow=False,retired=True,current=None,rows=[dict(kind='destroy',completed=True,before={'mode':2},retired=[dict(kind=k,freed=True) for k in ['actor','film','mixer']])])
        assert_retirement(t)
        for mutate in [lambda x:x['rows'][0].update(completed=False),lambda x:x['rows'][0]['before'].update(mode=0),lambda x:x['rows'][0]['retired'][2].update(freed=False)]:
            bad=copy.deepcopy(t);mutate(bad)
            with self.assertRaises(AssertionError):assert_retirement(bad)
    def test_reused_buffer_with_changed_handle_generation_rejected(self):
        t=trace();t['rows'][3]['after']['loop']['handle'][1]+=1
        with self.assertRaises(AssertionError):assert_cycle(t)
        t=trace()
        for phase in ['before','after']:t['rows'][6][phase]['loop']['handle'][1]+=1
        with self.assertRaises(AssertionError):assert_cycle(t)
if __name__=='__main__':unittest.main()
