import unittest,subprocess,tempfile,json
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from tests.petz.native_filled_vase_case_return_source import ROOT,HERE,transformed
class ExactServed(unittest.TestCase):
 def test_original_graph_and_actual_owner_deletion(self):
  with tempfile.TemporaryDirectory()as directory:
   out=Path(directory);mapping={}
   for name,s in transformed().items():
    target=out/name;target.write_text(s.replace("from './","from '"+(ROOT/'web'/'petz').as_uri()+"/").replace("from '../shared/","from '"+(ROOT/'web'/'shared').as_uri()+"/").replace("'/__vase/observer.mjs'",repr((HERE/'native-filled-vase-case-return-observer.mjs').as_uri())),encoding='utf8');mapping[(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).as_uri()]=target.as_uri()
   loader=out/'loader.mjs';loader.write_text("import {readFile} from 'node:fs/promises';const map="+json.dumps(mapping)+";export async function load(url,c,next){if(map[url])return{format:'module',shortCircuit:true,source:await readFile(new URL(map[url]),'utf8')};return next(url,c);}",encoding='utf8')
   name='native-marble-vase-construction.test.mjs';s=(ROOT/'tests'/'petz'/name).read_text(encoding='utf8').replace("'../../web/","'"+(ROOT/'web').as_uri()+"/").replace("'./fixtures/marble-vase-candidate/loader.mjs'",repr((ROOT/'tests/petz/fixtures/marble-vase-candidate/loader.mjs').as_uri()))
   s+='''\ntest('served deletion observer follows actual canonical owner and never rereads freed actor',()=>{for(const name of ['Toyz/Marble Vase.toy','Toyz/Flowers.toy']){const f=fixture(),a=f.api.getSprite(inventory.find(m=>m.container===name),f.info,null),owner=f.heap.owner(a);let reads=0;const p={world:f.world,rows:[],retired:new Set(),identify:(x,k)=>k==='delete'&&f.heap.owner(x)===owner?'vase':null,tick:()=>1,snapshot:()=>{reads++;return{size:f.heap.bytes(a).length};}};globalThis.__vaseReturn=p;try{createNativeActorDeletion(f.world).invoke(a,a.execution.field0,0,1);assert.equal(reads,1);assert.equal(p.rows.length,1);assert.equal(p.rows[0].completed,true);assert.equal(p.retired.has('vase'),true);assert.equal(p.error,undefined);f.world.freeNativePetConstruction(f.info);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);}finally{delete globalThis.__vaseReturn;}}});'''
   target=out/name;target.write_text(s,encoding='utf8');p=subprocess.run(['node','--experimental-loader',loader.as_uri(),'--test',str(target)],cwd=ROOT,capture_output=True,text=True,encoding='utf8',timeout=40);self.assertEqual(p.returncode,0,p.stdout+p.stderr)
 def test_served_syntax(self):
  with tempfile.TemporaryDirectory()as d:
   for n,s in transformed().items():
    p=Path(d)/n;p.write_text(s,encoding='utf8');r=subprocess.run(['node','--check',str(p)],capture_output=True,text=True);self.assertEqual(r.returncode,0,r.stderr)
if __name__=='__main__':unittest.main()
