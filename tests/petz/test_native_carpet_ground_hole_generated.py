import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
import unittest,subprocess,tempfile
from pathlib import Path
from tests.petz.native_carpet_ground_hole_source import transformed,ROOT
HERE=Path(__file__).resolve().parent
class ExactServed(unittest.TestCase):
 def test_actual_component_uses_transformed_source_and_observer(self):
  temporary=tempfile.TemporaryDirectory();self.addCleanup(temporary.cleanup);generated=Path(temporary.name)
  module=generated/'generated-carpet.mjs';test=generated/'generated-component.test.mjs'
  s=transformed().replace("from './","from '"+(ROOT/'web'/'petz').as_uri()+"/").replace("from '../shared/","from '"+(ROOT/'web'/'shared').as_uri()+"/").replace("'/tests/petz/native-carpet-ground-hole-observer.mjs'",repr((HERE/'native-carpet-ground-hole-observer.mjs').as_uri()))
  module.write_text(s,encoding='utf-8')
  t=(ROOT/'tests/petz/native-carpet-hole-interaction.test.mjs').read_text(encoding='utf-8').replace("from '../../web/", "from '"+(ROOT/'web').as_uri()+"/")
  t=t.replace((ROOT/'web/petz/native-sprite-carpet.js').as_uri(),module.as_uri())
  needle=' return{heap,world,carpet,hole,items,host,close()'
  assert t.count(needle)==1
  t=t.replace(needle," globalThis.__carpetHoleProof={world,carpet,hole,rows:[],active:null,snapshot:a=>({token:heap.token(a)})};\n"+needle)
  needle="assert.equal(f.hole.execution.field3c58,overlap?null:f.carpet);"
  assert t.count(needle)==1
  t=t.replace(needle,needle+"const proof=globalThis.__carpetHoleProof;assert.equal(proof.observerError,undefined);assert.equal(proof.rows.filter(r=>r.kind==='used'&&r.completed).length,overlap?1:0);assert.equal(proof.rows[0].completed,true);")
  test.write_text(t,encoding='utf-8')
  r=subprocess.run(['node','--test',str(test)],cwd=ROOT,capture_output=True,text=True,encoding='utf-8');self.assertEqual(r.returncode,0,r.stdout+r.stderr)
if __name__=='__main__':unittest.main()
