import re,subprocess,tempfile,unittest
from pathlib import Path
from tests.petz.native_snow_selected_slide_source import ROOT,sources,source_path
HERE=Path(__file__).resolve().parent
# A patched module's relative imports resolve from the folder its original lives in (web/petz or web/shared), and an
# import that reaches the original of a patched module is sent to the patched copy, so the original suites run against
# the served (patched) modules as the check's page does.
def patched(path,mapping):return path.name in mapping and path==source_path(path.name)
ACTIVE=r'''
test('actual served RunAndSlide filter/goal preserves native reference normalization with passive observer active',async()=>{
 const {createProbe}=await import(OBSERVER_URI),f=fixture();f.w.global66acf8=f.empty;f.w.evaluateNativeSocialGoalTrait530a80=()=>100;
 const p=globalThis.__snowSlideProbe=createProbe(f.w,f.pet,f.target),scope=new Proxy(f.w,{get:(w,k)=>k===Symbol.for('petz.native.scopedWorldTarget')?w:w[k]});
 try{const api=createNativeSnowSceneRunAndSlide(scope),rank={field0:0};assert.equal(api.filter(f.descriptors.goal,f.pet,0,13,rank,f.first,f.second),100);assert.equal(rank.field0,98);assert.equal(f.first.fieldc,f.target);assert.equal(f.second.fieldc,f.empty);
 f.target.execution.field3c60=55;f.target.execution.field3c64=88;const token={field34:0,field14:f.target,field40:{field8:f.ref(f.empty)}};api.executeGoal(f.descriptors.goal,f.pet,token);
 assert.equal(token.field44,55);assert.equal(token.field68,460);assert.equal(token.field40.field8.fieldc,f.target);assert.equal(p.rows[0].completed,true);assert.equal(p.rows[0].output.second,'empty');assert.equal(p.rows[1].output.plan,55);assert.equal(p.error,null);assert.equal(f.h.stackDiagnostics().frames,0);
 }finally{delete globalThis.__snowSlideProbe;}
});

test('active served plan preserves suspended native frame and active state fault cannot complete',async()=>{
 const {createProbe}=await import(OBSERVER_URI),f=fixture();f.w.global66acf8=f.empty;
 const p=globalThis.__snowSlideProbe=createProbe(f.w,f.pet,f.target),plan={field4:55,field34:0,field30:0,field38:0,field14:f.target};
 f.target.execution.field3c60=55;f.target.execution.field3c64=88;
 try{
  f.w.nextRandom=()=>assert.fail('observer must not draw');
  f.w.invokeNativeSnowRunAndSlideManagerVirtual=function*(a,m,t,slot,actual,to){assert.equal(actual,plan);assert.equal(to,4);yield {kind:'native-jump'};};
  const iterator=f.api.executePlanTask(f.descriptors.plan,f.pet,plan);
  assert.deepEqual(iterator.next(),{value:{kind:'native-jump'},done:false});
  assert.equal(f.h.stackDiagnostics().frames,1);assert.equal(p.rows[0].completed,false);
  assert.equal(iterator.next().done,true);assert.equal(p.rows[0].completed,true);
  assert.equal(p.rows[0].input.registeredPlan,55);assert.equal(p.rows[0].input.registeredState,88);
  const error={nativeCode:99};let calls=0;f.w.invokeNativeSnowRunAndSlideVirtual=()=>{calls++;throw error;};
  assert.throws(()=>f.api.executeState(f.descriptors.state,f.pet,0,0),e=>e===error);
  assert.equal(calls,1);assert.equal(p.rows.at(-1).kind,'state');assert.equal(p.rows.at(-1).completed,false);
  assert.deepEqual(p.depth,[]);assert.equal(p.error,null);assert.deepEqual(f.h.stackDiagnostics(),{frames:0,bytes:0});
 }finally{delete globalThis.__snowSlideProbe;}
});


test('real phase8 completion retires tracked goal only at completed original terminal, faults cannot complete',async()=>{
 const {createProbe}=await import(OBSERVER_URI),{deletionBoundary}=await import(TRACKING_URI);
 for(const throws of[false,true]){const f=fixture(),p=globalThis.__snowSlideProbe=createProbe(f.w,f.pet,f.target),fault={nativeCode:91};
 const goal={field4:73,field8:{fieldc:f.target},field14:f.target},empty=()=>({field4:-1,field8:{fieldc:null}});
 f.s.field3d50.field10=f.pet;f.s.field3d50.field14=Array.from({length:10},(_,i)=>i===0?goal:empty());p.episode={generation:1,goal:73};p.episodes=[p.episode];
 f.w.global66acf8=f.empty;f.target.execution.field3c60=55;f.target.execution.field3c64=88;f.w.nextRandom=()=>0;
 f.w.invokeNativeSnowRunAndSlideManagerVirtual=(a,m,t,slot)=>{if(slot===12)return goal;if(slot===0x54){deletionBoundary(f.w,m,0);m.field14[0]=empty();if(throws)throw fault;}};
 f.w.invokeNativeSnowRunAndSlideVirtual=()=>0;
 try{const call=()=>f.api.executePlan(f.descriptors.plan,f.pet,{field4:55,field34:1,field38:8,field50:7,field14:f.target});if(throws)assert.throws(call,e=>e===fault);else call();
 assert.equal(p.loss,null);assert.equal(p.episode.terminalCompleted,throws?undefined:true);assert.equal(p.rows[0].completed,!throws);assert.equal(p.rows.some(r=>r.kind==='manager'&&r.input.terminal&&r.completed),!throws);assert.equal(p.error,null);assert.deepEqual(f.h.stackDiagnostics(),{frames:0,bytes:0});
 }finally{delete globalThis.__snowSlideProbe;}}
});

'''
class Generated(unittest.TestCase):
 def test_exact_served_factory_original_suite_and_active_scoped_probe(self):
  with tempfile.TemporaryDirectory(prefix='petz-slide-')as tmp:
   d=Path(tmp);pattern=r"(from\s*['\"])([^'\"]+)(['\"])"
   def imports(s,origin):
    def sub(m):
     if m[2].startswith(('node:','${')):return m[0]
     p=HERE/'native-snow-selected-slide-observer.mjs'if m[2]=='/__snow-slide/observer.mjs'else(origin/m[2]).resolve()
     return m[1]+p.as_uri()+m[3]
    return re.sub(pattern,sub,s).replace("new URL('../../web/", "new URL('"+(ROOT/'web').as_uri()+"/")
   module=d/'slide.mjs';module.write_text(imports(sources()['native-snow-scene-run-and-slide.js'],source_path('native-snow-scene-run-and-slide.js').parent),encoding='utf8')
   original=ROOT/'tests/petz/native-snow-scene-run-and-slide.test.mjs';s=imports(original.read_text(),original.parent).replace((ROOT/'web/petz/native-snow-scene-run-and-slide.js').as_uri(),module.as_uri())
   active=(ACTIVE+(HERE/'native-snow-selected-slide-exit-extra.txt').read_text(encoding='utf8')).replace('OBSERVER_URI',repr((HERE/'native-snow-selected-slide-observer.mjs').as_uri())).replace('TRACKING_URI',repr((HERE/'native-snow-selected-slide-tracking.mjs').as_uri())).replace('ORIGINAL_URI',repr((ROOT/'web/petz/native-snow-scene-run-and-slide.js').as_uri()))
   test=d/'slide.test.mjs';test.write_text(s+active,encoding='utf8');result=subprocess.run(['node','--test',str(test)],cwd=ROOT,capture_output=True,text=True,encoding='utf8',timeout=30);self.assertEqual(result.returncode,0,result.stdout+result.stderr)
 def test_composed_original_request_queue_lifetimes(self):
  mapping=sources();pattern=r"(from\s*['\"])([^'\"]+)(['\"])"
  with tempfile.TemporaryDirectory(prefix='slide-chain-')as tmp:
   folder=Path(tmp)
   def rewrite(s,origin):
    def sub(m):
     if m[2].startswith(('node:','${')):return m[0]
     path=HERE/'native-snow-selected-slide-observer.mjs'if m[2]=='/__snow-slide/observer.mjs'else(origin/m[2]).resolve()
     if patched(path,mapping):path=folder/path.name
     return m[1]+path.as_uri()+m[3]
    return re.sub(pattern,sub,s).replace("new URL('../../web/", "new URL('"+(ROOT/'web').as_uri()+"/")
   for name,content in mapping.items():(folder/name).write_text(rewrite(content,source_path(name).parent),encoding='utf8')
   original=ROOT/'tests/petz/native-goal-manager-candidates.test.mjs'
   text=rewrite(original.read_text(encoding='utf8'),original.parent)+rewrite((HERE/'native-snow-selected-slide-composed-extra.txt').read_text(encoding='utf8'),HERE)
   target=folder/'chain.test.mjs';target.write_text(text,encoding='utf8')
   r=subprocess.run(['node','--test',str(target)],cwd=ROOT,capture_output=True,text=True,encoding='utf8',timeout=30);self.assertEqual(r.returncode,0,r.stdout+r.stderr)
 def test_actual_lifecycle_queue_dispatch_source_chain(self):
  mapping=sources();pattern=r"(from\s*['\"])([^'\"]+)(['\"])"
  with tempfile.TemporaryDirectory(prefix='slide-lifecycle-')as tmp:
   folder=Path(tmp)
   def rewrite(s,origin):
    def sub(m):
     if m[2].startswith(('node:','${')):return m[0]
     path=HERE/'native-snow-selected-slide-observer.mjs'if m[2]=='/__snow-slide/observer.mjs'else(origin/m[2]).resolve()
     if patched(path,mapping):path=folder/path.name
     return m[1]+path.as_uri()+m[3]
    return re.sub(pattern,sub,s).replace("new URL('../../web/", "new URL('"+(ROOT/'web').as_uri()+"/")
   for name,content in mapping.items():(folder/name).write_text(rewrite(content,source_path(name).parent),encoding='utf8')
   original=ROOT/'tests/petz/native-snow-scene-act-cold.test.mjs';base=original.read_text(encoding='utf8').split("test('controlled Snow update queues")[0]
   base=base.replace("import('../../web/petz/native-trait-mapping.js')","import("+repr((ROOT/'web/petz/native-trait-mapping.js').as_uri())+")")
   text=rewrite(base,original.parent)+rewrite((HERE/'native-snow-selected-slide-lifecycle-extra.txt').read_text(encoding='utf8'),HERE)
   target=folder/'lifecycle.test.mjs';target.write_text(text,encoding='utf8')
   r=subprocess.run(['node','--test',str(target)],cwd=ROOT,capture_output=True,text=True,encoding='utf8',timeout=30);self.assertEqual(r.returncode,0,r.stdout+r.stderr)
 def test_transform_syntax(self):
  with tempfile.TemporaryDirectory(prefix='petz-slide-syntax-')as tmp:
   for name,source in sources().items():
    p=Path(tmp)/(name+'.mjs');p.write_text(source,encoding='utf8');r=subprocess.run(['node','--check',str(p)],capture_output=True,text=True,encoding='utf8',timeout=10);self.assertEqual(r.returncode,0,r.stderr)
if __name__=='__main__':unittest.main()
