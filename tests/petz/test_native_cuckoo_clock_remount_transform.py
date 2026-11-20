import subprocess,unittest
from pathlib import Path
from tests.petz.native_cuckoo_clock_remount_source import transformed,HERE
class ExactTransform(unittest.TestCase):
 def test_exact_served_syntax_and_drop_body(self):
  out=HERE.parents[1]/'local/cuckoo-clock-remount-generated';out.mkdir(exist_ok=True)
  for name,body in transformed().items():
   path=out/name;path.write_text(body,encoding='utf8');subprocess.run(['node','--check',str(path)],check=True,capture_output=True)
  s=transformed()['native-toy-update-virtuals.js'];start=s.index('if(slot===0x19c){return observeDrop(world,actor,()=>{');end=s.index('});}',start)+4
  branch=s[start:end]
  js="""import assert from 'node:assert/strict';
import {observe} from '../../tests/petz/native-cuckoo-clock-remount-observer.mjs';
const run=new Function('world','actor','args','slot','observeDrop','createNativeSimpleClock','nativeRuntimeMemoryFor',BRANCH);
for(const throwing of [false,true]){
 const world={},actor={},bytes=new Uint8Array(0x3d00),view=new DataView(bytes.buffer);view.setInt16(0x3c7c,8,true);
 const p={world,actor,rows:[],snapshot:()=>({overlay:view.getInt16(0x3c7c,true)})},fault={};let calls=0;
 const drop=(a,...args)=>{calls++;assert.equal(a,actor);assert.deepEqual(args,[12,13]);view.setInt16(0x3c7c,7,true);if(throwing)throw fault;};
 const call=()=>run(world,actor,[12,13],0x19c,(w,a,f)=>observe(p,w,a,f),()=>({dropped:drop}),()=>({bytes:()=>bytes}));
 if(throwing){assert.throws(call,e=>e===fault);assert.equal(view.getInt16(0x3c7c,true),7);assert.equal(p.rows[0].complete,false);}
 else{assert.equal(call(),undefined);assert.equal(p.rows[0].before.overlay,8);assert.equal(p.rows[0].after.overlay,0);assert.equal(p.rows[0].complete,true);}
 assert.equal(calls,1);
}
"""
  import json
  path=out/'branch.mjs';path.write_text(js.replace('BRANCH',json.dumps(branch)),encoding='utf8');subprocess.run(['node',str(path)],check=True,capture_output=True)
if __name__=='__main__':unittest.main()
