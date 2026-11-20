"""Pure dictionary/byte oracles: no browser, server, assets or native runtime."""
import copy,struct,unittest
from tests.petz.native_arabia_contained_oracle import committed,restored,clamp

def fixture():
    raws=[];rows=[];live=[];snaps=[]
    for i,module in enumerate(['Wicker Basket.toy','Olive Treat Dish.toy']):
        raw=bytearray(0x2b4);raw[:len(module)]=module.encode();struct.pack_into('<iH',raw,0x208,0,131+i)
        rect=[10,20,50,60];struct.pack_into('<4i',raw,0x210,*rect)
        snap=dict(module='Toyz/'+module,id=131+i,selector=0,properties=[0]*37,rect=rect,owner=10+i,token=100+i,host=200 if i==0 else 300,ownHost=300+i,registered=True,saveable=True,flags=0)
        snaps.append(copy.deepcopy(snap));resolved=dict(snap,name='resolved',id=231+i);pre=dict(resolved,name='beforeInit')
        after=dict(pre);row=dict(index=0,raw=list(raw),namespace='Arabia' if i==0 else 'Wicker Basket 131',load=i,completed=True,initial=snap,identity=dict(before=131+i,collision=True,minimum=200,allocated=dict(start=200,value=231+i)),stages=[resolved,pre],beforeParent=dict(pre),afterParent=after,parentHost=snap['host'])
        if i:row['basketBand']=[0,0,100,100];after['rect']=clamp(rect,row['basketBand'])
        current=dict(after,rect=[150,150,190,190]);live.append(current);rows.append(row);raws.append(raw)
    proof=dict(fault=None,overflow=False,commit=dict(parent=snaps[0],child=snaps[1]),rows=rows,loads=[dict(completed=True,parent=None),dict(completed=True,parent=0)])
    return proof,raws,live

class Persistence(unittest.TestCase):
    def check(self,p,r,l):return restored(p,*r,'Arabia','Wicker Basket 131',l)
    def test_exact_commit_then_collision_clamp_and_later_animation(self):
        p,r,l=fixture();committed(p,*r);self.check(p,r,l)
    def test_signed_saved_id_and_signed_minimum_follow_native_allocator(self):
        for minimum in [-3,200]:
            p,r,l=fixture();struct.pack_into('<H',r[0],0x20c,0x8001)
            row=p['rows'][0];row['raw']=list(r[0]);row['initial']['id']=0x8001
            row['identity'].update(before=0x8001,collision=False,minimum=minimum)
            row['identity']['allocated']['start']=max(-32767,minimum)
            self.check(p,r,l)
            row['identity']['allocated']['start']=0x8001
            with self.assertRaises(AssertionError):self.check(p,r,l)
    def test_saved_or_before_init_rect_corruption_rejected(self):
        p,r,l=fixture();r[1][0x210]^=1
        with self.assertRaises(AssertionError):committed(p,*r)
        with self.assertRaises(AssertionError):self.check(p,r,l)
        p,r,l=fixture();p['rows'][1]['stages'][1]['rect']=[1,2,3,4]
        with self.assertRaises(AssertionError):self.check(p,r,l)
    def test_wrong_saved_namespace_failed_parent_and_allocator_rejected(self):
        for kind in ['namespace','parent','ancestor','allocator','owner','clamp','fault','overflow']:
            p,r,l=fixture()
            if kind=='namespace':p['rows'][1]['namespace']='Wicker Basket 231'
            elif kind=='parent':p['rows'][1]['completed']=False
            elif kind=='ancestor':p['loads'][0]['completed']=False
            elif kind=='allocator':p['rows'][1]['identity']['allocated']['value']=999
            elif kind=='owner':l[1]['owner']=999
            elif kind=='clamp':p['rows'][1]['afterParent']['rect']=[1,2,3,4]
            elif kind=='fault':p['fault']='metadata error'
            else:p['overflow']=True
            with self.subTest(kind=kind),self.assertRaises((AssertionError,StopIteration)):self.check(p,r,l)
if __name__=='__main__':unittest.main()
