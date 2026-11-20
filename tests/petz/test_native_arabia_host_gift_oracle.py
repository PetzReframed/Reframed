import unittest,copy,struct,json
from tests.petz.test_native_arabia_contained_persistence import fixture
from tests.petz.native_arabia_host_gift_oracle import restored,selected,exited,committed

def data():
 p,raw,live=fixture();r=raw[0];r[:260]=bytes(260);r[:11]=b'ScarabA.toy';row=p['rows'][0];row['raw']=list(r);row['index']=3
 for x in [row['initial'],*row['stages'],row['beforeParent'],row['afterParent'],live[0]]:x['module']='Toyz/ScarabA.toy'
 p['rows']=[row];return p,r,live[0]
def control():
 return dict(name='ScarabA',fault=None,removed=True,owned=False,attempt=dict(completed=True,hostCreated=True,rolls=[dict(name='goal',roll=50,natural=False,effective=True),dict(name='gift',roll=50,natural=True,effective=True)],choice=dict(draw=5,rolled=5,selected=4),attachment=dict(module='Toyz/ScarabA.toy',ball=3,hostBall=3,giftBall=-1,root=True,forward=True,reciprocal=True,ballReference=True,inHost=True,registered=True,saveable=True,flags=0),goalRequest=dict(id=42,priority=99,firstIsGift=True,secondIsCursor=True)),exit=dict(completed=True,sameGiftOwner=True,sameHostOwner=True,sameAreaOwner=True,hostLinked=True,hostCleared=True,detached=True,registered=True,currentArea=10,giftParent=10))
class Oracle(unittest.TestCase):
 def test_each_original_gift_and_mismatched_selection(self):
  for index,name in enumerate(['Ruby','Diamond','Emerald','Sapphire','ScarabA','ScarabB']):
   c=control();c['name']=name;c['attempt']['choice']['selected']=index;c['attempt']['attachment']['module']=f'Toyz/{name}.toy'
   with self.subTest(gift=name):
    selected(c)
    wrong=copy.deepcopy(c);wrong['attempt']['choice']['selected']=(index+1)%6
    with self.assertRaises(AssertionError):selected(wrong)
    wrong=copy.deepcopy(c);wrong['attempt']['attachment']['module']='Toyz/Unknown.toy'
    with self.assertRaises(AssertionError):selected(wrong)
  c=control();c['name']='Unknown'
  with self.assertRaises(AssertionError):selected(c)
 def test_committed_exact_row_among_other_rows_and_corruption_rejected(self):
  def make():
   p,r,l=data();gift=copy.deepcopy(p['rows'][0]['initial']);gift['module']='Toyz/ScarabA.toy'
   unrelated=bytes(692);rows=unrelated+bytes(r)
   values=[dict(name="HOST ARABIA'S ALPOINFO",type=3,bytes=list(rows)),dict(name="HOST ARABIA'S LISTSIZE",type=3,bytes=list(struct.pack('<i',2)))]
   stored=json.dumps({'entries':[['x:80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00',json.dumps({'values':values})]]})
   return dict(fault=None,overflow=False,commit=dict(gift=gift,namespace='Arabia',stored=stored)),r,values
  p,r,_=make();self.assertEqual(committed(p,100,200),(bytes(r),'Arabia'))
  for kind in ['rect','token','area','missing','fault','overflow']:
   p,r,values=make()
   if kind=='rect':p['commit']['gift']['rect']=[1,2,3,4]
   if kind=='token':p['commit']['gift']['token']=999
   if kind=='area':p['commit']['gift']['host']=999
   if kind=='missing':p['commit']['stored']=json.dumps({'entries':[]})
   if kind=='fault':p['fault']='late fault'
   if kind=='overflow':p['overflow']=True
   with self.subTest(kind=kind),self.assertRaises(AssertionError):committed(p,100,200)
 def test_nonzero_row_and_later_geometry_change_pass(self):
  p,r,l=data();restored(p,r,'Arabia',l)
 def test_wrong_saved_input_preinit_identity_and_ancestor_reject(self):
  for kind in ['raw','preinit','namespace','owner','ancestor','fault','overflow']:
   p,r,l=data()
   if kind=='raw':r[0x210]^=1
   if kind=='preinit':p['rows'][0]['stages'][1]['rect']=[1,2,3,4]
   if kind=='namespace':p['rows'][0]['namespace']='Family Room'
   if kind=='owner':l['owner']=999
   if kind=='ancestor':p['loads'][0]['completed']=False
   if kind=='fault':p['fault']='observer fault'
   if kind=='overflow':p['overflow']=True
   with self.subTest(kind=kind),self.assertRaises(AssertionError):restored(p,r,'Arabia',l)
 def test_signed_allocator(self):
  p,r,l=data();struct.pack_into('<H',r,0x20c,0x8001);row=p['rows'][0];row['raw']=list(r);row['identity'].update(before=0x8001,collision=False,minimum=-3);row['identity']['allocated']['start']=-3
  restored(p,r,'Arabia',l);row['identity']['allocated']['start']=0x8001
  with self.assertRaises(AssertionError):restored(p,r,'Arabia',l)
 def test_full_parent_and_reciprocal_attachment_required(self):
  exited(control())
  for kind in ['parent','ball','reciprocal','goal','exit','owner','area','hostOwner','areaOwner','fault']:
   c=control()
   if kind=='parent':c['attempt']['completed']=False
   if kind=='ball':c['attempt']['attachment']['ballReference']=False
   if kind=='reciprocal':c['attempt']['attachment']['reciprocal']=False
   if kind=='goal':c['attempt']['goalRequest']['firstIsGift']=False
   if kind=='exit':c['exit']['completed']=False
   if kind=='owner':c['exit']['sameGiftOwner']=False
   if kind=='area':c['exit']['giftParent']=11
   if kind=='hostOwner':c['exit']['sameHostOwner']=False
   if kind=='areaOwner':c['exit']['sameAreaOwner']=False
   if kind=='fault':c['fault']='late observer failure'
   with self.subTest(kind=kind),self.assertRaises(AssertionError):exited(c)
if __name__=='__main__':unittest.main()
