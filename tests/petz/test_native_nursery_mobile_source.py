"""Existing real-heap component cases plus selected-observer transparency."""
import re,subprocess,tempfile,unittest
from pathlib import Path
from tests.petz.native_nursery_mobile_source import ROOT,sources
HERE=Path(__file__).resolve().parent
class SourceParity(unittest.TestCase):
 def test_exact_served_components_and_active_observer(self):
  pattern=r"(from\s*['\"])([^'\"]+)(['\"])"
  with tempfile.TemporaryDirectory(prefix='nursery-mobile-') as tmp:
   folder=Path(tmp);changed=sources();targets={name:folder/name.replace('.js','.mjs') for name in changed}
   observer=HERE/'native-nursery-mobile-observer.mjs'
   def rewrite(text,base):
    def sub(m):
     name=m[2]
     if name.startswith('node:'):return m[0]
     path=observer if name=='/__nursery-mobile/observer.mjs' else (base/name).resolve()
     if path.parent==ROOT/'web' and path.name in targets:path=targets[path.name]
     return m[1]+path.as_uri()+m[3]
    return re.sub(pattern,sub,text)
   for name,body in changed.items():targets[name].write_text(rewrite(body,ROOT/'web'),encoding='utf8')
   body=(ROOT/'tests/petz/native-nursery-props.test.mjs').read_text(encoding='utf8')
   body+=r'''
import {createNativeSoundBufferPool} from '../../web/petz/native-sound-mixer.js';
import {createNativeSoundStartup} from '../../web/petz/native-sound-startup.js';
import {install,read,remove,mobileUpdate,mobileCall,mobileSound,mobileGroup,mobileDestroy} from '/__nursery-mobile/observer.mjs';
function selected(){const f=initializerFixture('mobile');createNativeNurseryProps(f.world).initializeMobile(f.actor,123,null);const area={fieldc70:f.actor},s=f.actor.execution;s.field28=f.alloc(0x6c);s.field3b64=area;const shell={field368:1,field540:1};Object.assign(f.world,{global66a820:area,global66ab54:{execution:{field140:100,field144:100,field148:200,field14c:200}},getShlGlobals:()=>shell,getNativeSoundMixerGlobals:()=>({field65b4c0:createNativeSoundBufferPool(f.heap.registerStaticStorage(new Uint8Array(80*0x15c)))})});install({owners:{world:f.world,heap:f.heap,windows:{clientElement:()=>({clientWidth:100,clientHeight:100,getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})})}}});return f;}
test('selected yielded update preserves values, forwarding and per-yield ancestry',()=>{const f=selected(),result={},log=[];try{const task=mobileUpdate(f.world,f.actor,'mobile',function*(){log.push('begin');mobileGroup(f.world,f.actor,'TurnA',()=>log.push('group'));const sent=yield 'wait';log.push(sent);return result;});assert.deepEqual(task.next(),{done:false,value:'wait'});mobileCall(f.world,f.actor,'mobile','click',()=>log.push('between'));assert.equal(read().rows[1].parent,null);assert.deepEqual(task.next(7),{done:true,value:result});assert.deepEqual(log,['begin','group','between',7]);assert.equal(read().rows[0].completed,true);assert.deepEqual(read().rows[0].groups,['TurnA']);}finally{remove();}});
test('selected native fault/abandon never completes parent and preserves original cleanup',()=>{for(const mode of ['throw','return']){const f=selected(),fault={nativeCode:7},log=[];try{const task=mobileUpdate(f.world,f.actor,'mobile',function*(){try{yield 'wait';}finally{log.push('cleanup');}});task.next();if(mode==='throw')assert.throws(()=>task.throw(fault),e=>e===fault);else task.return(3);assert.deepEqual(log,['cleanup']);assert.equal(read().rows[0].completed,false);assert.equal(!!read().nativeFault,mode==='throw');}finally{remove();}}});
test('scoped destructor wrapper forwards exact throw once and rejects another native allocation',()=>{const f=selected(),fault={nativeCode:9},scoped=Object.create(f.world);try{let calls=0;const foreign=f.alloc(0x3c74);assert.equal(mobileDestroy(scoped,foreign,()=>++calls),1);assert.equal(read().rows.length,0);assert.throws(()=>mobileDestroy(scoped,f.heap.owner(f.actor),()=>{calls++;throw fault;}),e=>e===fault);assert.equal(calls,2);assert.equal(read().rows[0].completed,false);assert.equal(read().retired,false);assert.ok(read().nativeFault);}finally{remove();}});
test('selected exact served input records completed canonical click once',()=>{const f=selected(),s=f.actor.execution;try{delete f.world.invokeNativeNurseryPropVirtual;const shell=f.world.getShlGlobals();Object.assign(shell,{flag2da:1,flag2db:0,field2f8:0,field2fc:6});f.world.runNativeNurseryPropBaseInput=()=>{};createNativeNurseryPropPhases(f.world).invokeHost(f.actor,nativeNurseryPropTables(s.field0.module).mobile.host,0);const rows=read().rows;assert.equal(rows.length,1);assert.equal(rows[0].completed,true);assert.equal(rows[0].before.mode,0);assert.equal(rows[0].after.mode,1);assert.deepEqual(rows[0].groups,['StartA']);}finally{remove();}});
test('actual raw receiver scoped-world destructor retires captured actor, film and mixer exactly once',()=>{const f=selected(),s=f.actor.execution,old=s.field28;f.world.freeNativePetConstruction(old);const globals={field662060:0,field65b390:0,field6620b0:null,field662058:null,field662070:{},field65b4c0:createNativeSoundBufferPool(f.heap.registerStaticStorage(new Uint8Array(80*0x15c)))};f.world.getNativeSoundMixerGlobals=()=>globals;f.world.coUninitialize=()=>{};s.field28=createNativeSoundStartup(f.actor,f.world).constructMixer(f.alloc(0x29c));remove();const area={fieldc70:f.actor};s.field3b64=area;f.world.global66a820=area;const windows={clientElement:()=>({clientWidth:100,clientHeight:100,getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})})};install({owners:{world:f.world,heap:f.heap,windows}});try{s.field3c60=2;s.field3b64=null;Object.assign(f.world,{global66a094:null,global66a810:{field4c:null,field50:0},global66a85c:[],global66a860:0,resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)]});f.world.getShlGlobals().flag2d=0;const scoped=Object.create(f.world),raw=f.heap.owner(f.actor),result=createNativeNurseryProps(scoped).destroyActor(raw,1);assert.equal(result,f.actor);const trace=read();assert.equal(trace.error,null);assert.equal(trace.nativeFault,null);assert.equal(trace.retired,true);const rows=trace.rows.filter(r=>r.kind==='destroy');assert.equal(rows.length,1);assert.equal(rows[0].completed,true);assert.deepEqual(rows[0].retired.map(r=>[r.kind,r.freed]),[['actor',true],['film',true],['mixer',true]]);assert.equal(f.heap.stackDiagnostics().frames,0);}finally{remove();}});
'''
   target=folder/'components.test.mjs';target.write_text(rewrite(body,ROOT/'tests'),encoding='utf8')
   result=subprocess.run(['node','--test',str(target)],capture_output=True,text=True,encoding='utf8',timeout=40)
   output=ROOT/'local/nursery-mobile-generated';output.mkdir(parents=True,exist_ok=True)
   (output/'source-parity-results.txt').write_text(result.stdout+result.stderr,encoding='utf8')
   self.assertEqual(result.returncode,0,result.stdout+result.stderr)
if __name__=='__main__':unittest.main()
