import re,subprocess,tempfile,unittest
from pathlib import Path
from tests.petz.native_nursery_box_playback_source import ROOT,sources
HERE=Path(__file__).resolve().parent
class SourceParity(unittest.TestCase):
 def test_exact_served_original_box_suites_and_active_observer(self):
  pattern=r"(from\s*['\"])([^'\"]+)(['\"])"
  with tempfile.TemporaryDirectory(prefix='nursery-box-') as tmp:
   folder=Path(tmp);changed=sources();targets={name:folder/name.replace('.js','.mjs') for name in changed}
   def rewrite(text,base):
    def sub(m):
     name=m[2]
     if name.startswith('node:'):return m[0]
     path=HERE/'native-nursery-box-playback-observer.mjs' if name=='/__nursery-box/observer.mjs' else (base/name).resolve()
     if path.parent==ROOT/'web' and path.name in targets:path=targets[path.name]
     return m[1]+path.as_uri()+m[3]
    return re.sub(pattern,sub,text)
   for name,body in changed.items():targets[name].write_text(rewrite(body,ROOT/'web'),encoding='utf8')
   files=[]
   for name in ['native-enchanted-box-phases.test.mjs','native-enchanted-box-input.test.mjs','native-enchanted-box-destruction.test.mjs']:
    body=(ROOT/'tests'/'petz'/name).read_text(encoding='utf8')
    if name=='native-enchanted-box-phases.test.mjs':body+=r'''
import {createNativeSoundBufferPool} from '../../web/petz/native-sound-mixer.js';
import {install,read,remove,boxTask,boxCall,boxGroup} from '/__nursery-box/observer.mjs';
function observed(){const f=updateFixture(),a=f.actor,area={},shell={field368:1,field540:1};a.execution.field3b64=area;a.execution.field28=f.world.allocateNativePetConstruction(0x29c);Object.assign(f.world,{global66a820:area,global66a088:{fieldc:null},global66a098:{fieldc:null},global66ab54:{execution:{field140:100,field144:100,field148:200,field14c:200}},getShlGlobals:()=>shell,getNativeSoundMixerGlobals:()=>({field65b4c0:createNativeSoundBufferPool(f.heap.registerStaticStorage(new Uint8Array(80*0x15c)))})});install({owners:{world:f.world,heap:f.heap,manager:{actors:[a],actorCount:1},windows:{clientElement:()=>({clientWidth:100,clientHeight:100,getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})})}}});return f;}
test('selected actual update records original OpenA and sound4 once',()=>{const f=observed();try{f.actor.execution.flag3c90=1;f.world.playNativeEnchantedBoxNamedSound=()=>{};f.api.update(f.actor);const t=read();assert.equal(t.error,null);assert.equal(t.rows[0].kind,'update');assert.equal(t.rows[0].completed,true);assert.deepEqual(t.rows[0].groups,['OpenA']);const sounds=t.rows.filter(r=>r.kind==='sound');assert.equal(sounds.length,1);assert.equal(sounds[0].sound,4);assert.equal(sounds[0].parent,t.rows[0].id);assert.equal(sounds[0].completed,true);}finally{remove();}});
test('yielded observation preserves value/throw and excludes between-yield ancestry',()=>{const f=observed(),fault={nativeCode:8},log=[];try{const task=boxTask(f.world,f.actor,'update',function*(){try{boxGroup(f.world,f.actor,'SpinA',()=>log.push('group'));yield 'wait';}finally{log.push('cleanup');}});assert.deepEqual(task.next(),{done:false,value:'wait'});boxCall(f.world,f.actor,'input',()=>log.push('between'));assert.equal(read().rows[1].parent,null);assert.throws(()=>task.throw(fault),e=>e===fault);assert.deepEqual(log,['group','between','cleanup']);assert.equal(read().rows[0].completed,false);assert.ok(read().nativeFault);}finally{remove();}});
test('abandoned update and foreign actor never fabricate completed selected rows',()=>{const f=observed();try{let calls=0;const task=boxTask(f.world,f.actor,'update',function*(){try{yield 1;}finally{calls++;}});task.next();task.return(7);assert.equal(calls,1);assert.equal(read().rows[0].completed,false);assert.equal(boxCall(f.world,{},'input',()=>++calls),2);assert.equal(read().rows.length,1);}finally{remove();}});
'''
    target=folder/name;target.write_text(rewrite(body,ROOT/'tests'),encoding='utf8');files.append(str(target))
   result=subprocess.run(['node','--test',*files],capture_output=True,text=True,encoding='utf8',timeout=45)
   (ROOT/'local/nursery-box-source-parity-results.txt').write_text(result.stdout+result.stderr,encoding='utf8')
   self.assertEqual(result.returncode,0,result.stdout+result.stderr)
if __name__=='__main__':unittest.main()
