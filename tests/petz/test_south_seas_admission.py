import copy,unittest,json,subprocess
from unittest.mock import Mock,patch
from tests.petz import check_browser_native_south_seas_host_gift as m
from tests.petz.built_pets import names
DOG=names()['maleDog']  # the admitted dog carries the test male dog's name, as the check's built dog does
class Gates(unittest.TestCase):
 def setUp(self):
  self.v={'rect':[20,400,327,632],'held':False,'pointer':[84,502],'buttons':[{}, {'rect':[30,491,138,513],'enabled':1,'state':1}]};self.g=[self.v['rect'],self.v['buttons'][1]['rect'],1,{'x':174,'y':566}]
 def test_pointer_requires_processed_tick_and_exact_stable_target(self):
  self.assertTrue(m.pointer_ready(self.v,22,21,1,[84,502],self.g))
  self.assertFalse(m.pointer_ready(self.v,21,21,1,[84,502],self.g))
  for key,value in [('pointer',[83,502]),('held',True),('rect',[21,400,328,632])]:
   v=copy.deepcopy(self.v);v[key]=value;self.assertFalse(m.pointer_ready(v,22,21,1,[84,502],self.g))
 def test_press_requires_real_state_enabled_and_same_geometry(self):
  m.pressed(self.v,1,[84,502],self.g)
  for key,value in [('state',0),('enabled',0),('rect',[30,492,138,514])]:
   v=copy.deepcopy(self.v);v['buttons'][1][key]=value
   with self.assertRaises(AssertionError):m.pressed(v,1,[84,502],self.g)
 def test_native_pointer_truncates_positive_and_negative_halves(self):
  transform={'left':10,'top':20,'sx':2,'sy':2}
  self.assertEqual(m.native_pointer({'x':13,'y':17},transform),[1,-1])
  self.assertEqual(m.native_pointer({'x':15,'y':15},transform),[2,-2])
 def test_absent_or_held_slot_rejected(self):
  for index,point in [(None,{'x':1,'y':1}),(1,None)]:
   with self.assertRaises(AssertionError):m.geometry(self.v,index,point)
  v=copy.deepcopy(self.v);v['held']=True
  with self.assertRaises(AssertionError):m.geometry(v,1,{'x':1,'y':1})
class AdmissionFlow(unittest.TestCase):
 def run_flow(self,popup_failure=False):
  session=Mock();session.tick.side_effect=range(100,1000)
  transient={'id':9,'adopted':True,'inCurrentArea':True,'state':0,'host':'Door'}
  arrived={'id':3000,'adopted':True,'inCurrentArea':True,'state':0,'host':'Family Room'}
  transform={'left':90,'top':64,'sx':1,'sy':1}
  session.state.side_effect=[{'pets':[transient]},{'transform':transform},{'pets':[arrived]}]
  choice=Mock();choice.get_attribute.return_value='3000';choice.is_enabled.return_value=True;choice.inner_text.return_value=DOG+' the Scottie'
  commands=session.page.locator.return_value;commands.count.return_value=1;commands.nth.return_value=choice
  if popup_failure:session.poll.side_effect=AssertionError('popup failed')
  def observed(page,expression):
   if expression==m.CASE_ROSTER:return {'descriptors':[{'id':3000,'name':DOG,'path':'/Resource/Dogz/Scottie.dog'}],'slots':([{'id':3000,'name':DOG,'path':'/Resource/Dogz/Scottie.dog','registered':True,'inCurrentArea':True}] if choice.click.called else [{'id':9,'name':'Transient','path':'Transient.dog','registered':True,'inCurrentArea':True}])}
   if expression==m.CASE_SLOT:return {'x':174,'y':566}
   if expression==m.SLOT_INDEX:return 1
   self.assertEqual(expression,m.STATE)
   return {'rect':[20,400,327,632],'held':False,'pointer':[84,502],'buttons':[{}, {'rect':[30,491,138,513],'enabled':1,'state':1 if session.page.mouse.down.called else 0}]}
  records=[]
  with patch.object(m,'native',side_effect=observed):
   if popup_failure:
    with self.assertRaisesRegex(AssertionError,'popup failed'):m.admit_dog(session,lambda name,data:records.append((name,data)),DOG)
   else:self.assertEqual(m.admit_dog(session,lambda name,data:records.append((name,data)),DOG),[arrived])
  session.page.mouse.down.assert_called_once();session.page.mouse.up.assert_called_once();session.poll.assert_called_once()
  self.assertEqual([x[1]['pets'] for x in records if x[0]=='admission-pet-state'][:2],([[]] if popup_failure else [[],[arrived]]))
  if popup_failure:choice.click.assert_not_called()
  else:choice.click.assert_called_once();session.wait.assert_called_once_with(20)
 def test_transient_then_empty_gets_one_click_and_arrival(self):self.run_flow()
 def test_failed_popup_is_not_retried(self):self.run_flow(True)

class Identity(unittest.TestCase):
 def test_exact_attempt3_native_breed_path_is_valid(self):
  identity={'descriptors':[{'id':3000,'name':DOG,'path':r'\Resource\Dogz\Scottie.dog'}],'slots':[{'slot':0,'token':2147515191,'id':3000,'name':DOG,'path':r'\Resource\Dogz\Scottie.dog','registered':True,'inCurrentArea':False}]}
  self.assertEqual(m.dog_roster(identity,DOG),(3000,identity['slots']))
  identity['slots'][0]['path']='/RESOURCE/DOGZ/SCOTTIE.DOG'
  self.assertEqual(m.dog_roster(identity,DOG,3000)[0],3000)
 def test_wrong_id_or_path_cannot_confirm_the_dog(self):
  base={'descriptors':[{'id':3000,'name':DOG,'path':'/Resource/Dogz/Scottie.dog'}],'slots':[{'id':9,'name':DOG,'path':'/Resource/Dogz/Scottie.dog','registered':True,'inCurrentArea':True}]}
  self.assertEqual(m.dog_roster(base,DOG),(3000,[]))
  with self.assertRaises(AssertionError):m.dog_roster(base,DOG,3001)
  base['slots'][0]['id']=3000;base['slots'][0]['path']='Other.pet'
  with self.assertRaises(AssertionError):m.dog_roster(base,DOG)

class ActualObserver(unittest.TestCase):
 def test_non_area_parent_has_no_name_read(self):
  anchor="const{nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js');"
  self.assertEqual(m.CASE_ROSTER.count(anchor),1)
  observer=m.CASE_ROSTER.replace(anchor,"const nativeLoadInfoRows=value=>value;")
  script=r"""
const text=s=>Uint8Array.from([...s].map(c=>c.charCodeAt(0)).concat(0)),NAME=process.argv[2];
const parent={get field32a(){throw Error('non-Area parent name read');}};
const area={};
const actor={execution:{field3694:3000,field3696:text(NAME),field3896:text('\\Resource\\Dogz\\Scottie.dog'),field3d04:13,field39a8:0,field3b58:{fieldc:parent}}};
const state={field3d98:{fieldc:actor},field3da8:{fieldc:null}};
const world={global66ab54:{execution:state},global66aa00:[{field0:3000,field2:text(NAME),field202:text('\\Resource\\Dogz\\Scottie.dog')}],global66aa04:1,global66a810:{actors:[actor],actorCount:1},global66a820:area};
const heap={token:p=>p===actor?101:p===parent?202:(()=>{throw Error('unknown token');})()};
const observe=eval('('+process.argv[1]+')');
const first=await observe({owners:{world,heap}});
world.nativeCaseSlots={max:3,target:(_,i)=>i===2?actor:null};
const extended=await observe({owners:{world,heap}});
console.log(JSON.stringify({first,extended}));
"""
  result=subprocess.run(['node','--input-type=module','-e',script,observer,DOG],capture_output=True,text=True,check=True,timeout=15)
  rows=json.loads(result.stdout);expected={'slot':0,'token':101,'id':3000,'name':DOG,'path':r'\Resource\Dogz\Scottie.dog','state':13,'flags':0,'parentArea':{'token':202},'registered':True,'inCurrentArea':False}
  self.assertEqual(rows['first']['slots'],[expected])
  self.assertEqual(rows['extended']['slots'],[{**expected,'slot':2}])
  self.assertEqual(rows['first']['descriptors'],[{'id':3000,'name':DOG,'path':expected['path']}])

if __name__=='__main__':unittest.main()
