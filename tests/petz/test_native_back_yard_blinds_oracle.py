import unittest
from tests.petz.native_back_yard_blinds_oracle import episode
def trace():
    def s(**kw):return dict(host='Back Yard',hold=0,finishing=0,variant=0,frame=1,tick=10,**kw)
    rows=[]
    def add(kind,before,after=None,parent=None,**kw):
        r=dict(id=len(rows),kind=kind,before=before,after=after or before,completed=True,parent=parent,**kw)
        if kind=='draw':r['arg']={k:[0,0,100,100] for k in ['clip','bounds','viewport']}
        rows.append(r);return r
    a=s();a.update(host='Crib');b=s();b['hold']=300;add('start',a,b,arg=1)
    for f in [1,2]:v=s();v['frame']=f;add('draw',v)
    a=s();a['hold']=300;b=s();b['hold']=299;add('update',a,b)
    b=s();b['finishing']=1;add('update',s(),b)
    for f in [3,4]:v=s();v.update(frame=f,finishing=1);add('draw',v)
    p=add('update',b,b);after=s();after['host']='Crib';add('reset',b,after,parent=p['id'])
    return dict(rows=rows,error=None,nativeFault=None,overflow=False)
class Oracle(unittest.TestCase):
    def test_complete(self):self.assertEqual(episode(trace())['hold'],300)
    def test_parent_fault(self):
        t=trace();t['rows'][-2]['completed']=False
        with self.assertRaises(AssertionError):episode(t)
    def test_wrong_return_or_no_advance(self):
        for mutation in ['return','draw']:
            t=trace()
            if mutation=='return':t['rows'][-1]['after']['host']='Elsewhere'
            else:
                for r in t['rows']:
                    if r['kind']=='draw':r['before']['frame']=1
            with self.assertRaises(AssertionError):episode(t)
    def test_observer_failure(self):
        t=trace();t['error']='metadata'
        with self.assertRaises(AssertionError):episode(t)
    def test_offscreen_draws_rejected(self):
        t=trace()
        for r in t['rows']:
            if r['kind']=='draw':r['arg']['clip']=[200,200,250,250]
        with self.assertRaises(AssertionError):episode(t)
if __name__=='__main__':unittest.main()
