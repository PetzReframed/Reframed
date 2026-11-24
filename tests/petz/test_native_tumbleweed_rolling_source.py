from pathlib import Path
import subprocess,unittest
from tests.petz.native_tumbleweed_rolling_source import ROOT,observed_source
class Generated(unittest.TestCase):
 def test_actual_transformed_module_and_original_contracts(self):
  here=Path(__file__).parent
  module=here/'native_tumbleweed_served_test.mjs';suite=here/'native_tumbleweed_served_contracts.test.mjs'
  module.write_text(observed_source().replace("from './","from '../../web/petz/").replace("from '../shared/","from '../../web/shared/"))
  source=(ROOT/'tests/petz/native-tumbleweed.test.mjs').read_text().replace("from '../../web/petz/native-tumbleweed.js'","from './native_tumbleweed_served_test.mjs'")
  source+='''\ntest('passive decision preserves returned chance and completed original continuation',()=>{const events=[];globalThis.__tumbleProbe={sample(){events.push('sample');},decision(a,w,r,s,p,n){events.push([p,n]);return 0;},continued(){events.push('continued');},completed(){events.push('completed');}};try{const f=fixture();f.s.flag3669=0;f.chances.push(1);f.run();assert.deepEqual(events,['sample',[50,1],'continued','completed']);assert.equal(f.groups.length,1);assert.equal(f.heap.stackDiagnostics().frames,0);}finally{delete globalThis.__tumbleProbe;}});\n'''
  source+="""
test('later native failure cannot report completed update',()=>{let continued=0,completed=0;globalThis.__tumbleProbe={sample(){},decision(){},continued(){continued++;},completed(){completed++;}};try{const f=fixture(),error=Object.assign(Error('final host failure'),{nativeCode:5});f.s.flag3669=0;f.chances.push(1);const api=createNativeTumbleweed(f.world,(a,t,slot,...args)=>{if(slot===0x1f8)throw error;return f.dispatch(a,t,slot,...args);});assert.throws(()=>api.runUpdate(f.actor,()=>{}),e=>e===error);assert.equal(continued,1);assert.equal(completed,0);assert.equal(f.heap.stackDiagnostics().frames,0);}finally{delete globalThis.__tumbleProbe;}});
"""
  suite.write_text(source)
  try:
   # Node writes UTF-8 (its report marks); the default text decoding of the machine may not read it.
   result=subprocess.run(['node','--test',str(suite)],cwd=ROOT,capture_output=True,encoding='utf-8',errors='replace')
   self.assertEqual(result.returncode,0,result.stdout+result.stderr)
  finally:module.unlink();suite.unlink()
if __name__=='__main__':unittest.main()
