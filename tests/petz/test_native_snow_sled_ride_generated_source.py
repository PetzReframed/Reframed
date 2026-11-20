"""Exact served-source execution and negative Sled ride-oracle cases."""
import copy,re,subprocess,tempfile,unittest
from pathlib import Path
from tests.petz.check_browser_native_snow_sled_ride import ROOT,observed_source,accepted_ride,case_parking_x,Incomplete

ACTIVE_TEST=r"""
test('exact served goal and plan wrappers observe real native continuation without extra RNG',()=>{
 const f=fixture(),plan={field4:1,field34:0,field38:0,field14:f.sled},goal={field4:7,field34:3,field40:plan};
 f.s.field3d50.field14=[goal];f.sled.execution.field3c24={field112:0};
 const p=globalThis.__sledRideProbe={world:f.w,pet:f.pet,sled:f.sled,rows:[],approach:[],history:[],firstObservedLoss:null,selected:true,goalId:7,error:null,overflow:false};
 const scoped=new Proxy(f.w,{get(target,name,receiver){if(name===Symbol.for('petz.native.scopedWorldTarget'))return target;return Reflect.get(target,name,receiver);}});
 const api=createNativeSledBehavior(scoped);
 f.w.nextRandom=()=>assert.fail('no extra RNG');
 api.executeGoal(f.descriptors.goal,f.pet,goal);assert.equal(goal.field34,5);
 let resumed=0;f.answers.set(0x6b8,function*(){yield {kind:'approach'};resumed++;plan.field4=2;});
 const task=api.executePlanTask(f.descriptors.plan,f.pet,plan);assert.equal(task.next().value.kind,'approach');assert.equal(p.approach.at(-1).completed,false);
 assert.equal(task.next().done,true);assert.equal(resumed,1);assert.equal(p.approach.at(-1).completed,true);
 assert.deepEqual(p.approach.map(r=>r.kind),['goal','plan']);assert.equal(p.error,null);balanced(f);delete globalThis.__sledRideProbe;
});
"""
class GeneratedTests(unittest.TestCase):
 def test_public_case_parking_avoids_recorded_occlusion_and_drop(self):
  self.assertEqual(case_parking_x([700,400,830,630],[746,551,896,619]),20)
  self.assertEqual(case_parking_x([20,400,150,630],[746,551,896,619]),20)
  self.assertEqual(case_parking_x([700,400,830,630],[20,551,170,619]),700)
  with self.assertRaises(Incomplete):case_parking_x([0,0,900,230],[0,400,1024,500])

 def test_actual_generated_state_keeps_factory_dispatch(self):
  with tempfile.TemporaryDirectory(prefix='petz-sled-observer-') as folder:
   generated=Path(folder)/'sled.mjs'
   def source_import(m):
    p=Path(__file__).with_name('native-snow-sled-ride-fixture.mjs')if m[2]=='/__sled-ride-fixture.mjs'else ROOT/'web'/m[2].lstrip('./')
    return m[1]+p.resolve().as_uri()+m[3]
   generated.write_text(re.sub(r"(from\s*['\"])([^'\"]+)(['\"])",source_import,observed_source().decode()),encoding='utf-8')
   original=ROOT/'tests/petz/native-sled-behavior.test.mjs'
   def test_import(m):
    if m[2].startswith('node:'):return m[0]
    p=(original.parent/m[2]).resolve()
    if p==ROOT/'web/petz/native-sled-behavior.js':p=generated
    return m[1]+p.as_uri()+m[3]
   check=Path(folder)/'sled.test.mjs';check.write_text(re.sub(r"(from\s*['\"])([^'\"]+)(['\"])",test_import,original.read_text())+ACTIVE_TEST,encoding='utf-8')
   result=subprocess.run(['node','--test',str(check)],cwd=ROOT,capture_output=True,text=True,encoding='utf-8',timeout=45)
   self.assertEqual(result.returncode,0,result.stdout+'\n'+result.stderr)
 def test_ride_requires_cue_motion_cleanup_and_departed_state(self):
  rows=[]
  for i in range(3):
   rows.append({'completed':True,'exit':0,'before':{'tick':i,'cues':0,'riding':i!=0},'after':{'state':86,'cues':1 if i==0 else 0,'riding':True,'target':True,'speed':20,'sledRect':[i,0,i+10,10],'petRect':[i,0,i+20,20]}})
  rows.append({'completed':True,'exit':1,'before':{'tick':3,'cues':0,'riding':False},'after':{'cues':0,'riding':False,'target':True,'relativeTarget':False,'drawFlag':1}})
  trace={'rows':rows,'error':None,'overflow':False,'stateId':86,'current':{'state':1}}
  self.assertIsNotNone(accepted_ride(trace))
  for name,change in [('no cue',lambda t:t['rows'][0]['after'].update(cues=0)),('stale already riding',lambda t:t['rows'][0]['before'].update(riding=True)),('no actual launch',lambda t:t['rows'][0]['after'].update(riding=False)),('zero launch speed',lambda t:t['rows'][0]['after'].update(speed=0)),('foreign state launch flag',lambda t:t['rows'][0]['after'].update(state=35)),('foreign state ride flag',lambda t:t['rows'][1]['after'].update(state=35)),('wrong target',lambda t:t['rows'][0]['after'].update(target=False)),('no sled movement',lambda t:[r['after'].update(sledRect=[0,0,10,10])for r in t['rows'][:3]]),('no exit cleanup',lambda t:t['rows'][-1]['after'].update(relativeTarget=True)),('still riding state',lambda t:t['current'].update(state=86)),('unfinished exit',lambda t:t['rows'][-1].update(completed=False))]:
   with self.subTest(name=name):
    bad=copy.deepcopy(trace);change(bad);self.assertIsNone(accepted_ride(bad))
  for key,value in [('error','observer failed'),('overflow',True)]:
   bad=copy.deepcopy(trace);bad[key]=value
   with self.assertRaises(AssertionError):accepted_ride(bad)

if __name__=='__main__':unittest.main()
