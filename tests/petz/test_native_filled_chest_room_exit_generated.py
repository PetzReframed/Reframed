import unittest,subprocess,tempfile,json
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from tests.petz.native_filled_chest_room_exit_source import ROOT,HERE,transformed
EXTRA={
'native-treasure-chest.test.mjs':'''test('served Chest deletion observes actual canonical owner once before free',()=>{const f=fixture(),{world,heap,s}=f;Object.assign(world,{getShlGlobals:()=>({flag2d:1}),global66a094:null,global66a810:{field4c:null,field50:0}});s.field3c24=null;const owner=heap.owner(f.actor);let reads=0;const p={world,rows:[],retired:new Set(),identify:(a,k)=>k==='delete'&&heap.owner(a)===owner?'chest':null,tick:()=>1,snapshot:()=>{reads++;return{size:heap.bytes(f.actor).length};}};globalThis.__chestExit=p;try{createNativeActorDeletion(world).invoke(f.actor,s.field0,0,1);assert.equal(reads,1);assert.equal(p.rows.length,1);assert.equal(p.rows[0].completed,true);assert.equal(p.retired.has('chest'),true);assert.equal(p.error,undefined);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);}finally{delete globalThis.__chestExit;}});''',
'native-adoption-toy-destruction.test.mjs':'''test('served JingleBall deletion clears actual reference and observes canonical owner once',()=>{const f=fixture('star'),{world,heap}=f;f.api.invoke(f.actor,f.actor.execution.field0,0,1);const source=NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container==='Toyz/Jingle Ball.toy'),actor=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(0x3c7c),'star',source),owner=heap.owner(actor),link=constructNativeSpriteReference({});link.fieldc=actor;createNativeReferenceLink(world).link(link,actor.execution.field3c70);let reads=0;const p={world,rows:[],retired:new Set(),identify:(a,k)=>k==='delete'&&heap.owner(a)===owner?'ball':null,tick:()=>1,snapshot:()=>{reads++;return{size:heap.bytes(actor).length};}};globalThis.__chestExit=p;try{f.api.invoke(actor,actor.execution.field0,0,1);assert.equal(reads,1);assert.equal(link.fieldc,null);assert.equal(p.rows.length,1);assert.equal(p.rows[0].completed,true);assert.equal(p.retired.has('ball'),true);assert.equal(p.error,undefined);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);}finally{delete globalThis.__chestExit;}});'''}
class ExactServed(unittest.TestCase):
 def test_actual_source_graph(self):
  with tempfile.TemporaryDirectory()as directory:
   out=Path(directory);mapping={}
   for name,s in transformed().items():
    target=out/name;target.write_text(s.replace("from './","from '"+(ROOT/'web'/'petz').as_uri()+"/").replace("from '../shared/","from '"+(ROOT/'web'/'shared').as_uri()+"/").replace("'/__chest/observer.mjs'",repr((HERE/'native-filled-chest-room-exit-observer.mjs').as_uri())),encoding='utf8');mapping[(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).as_uri()]=target.as_uri()
   loader=out/'loader.mjs';loader.write_text("import {readFile} from 'node:fs/promises';const map="+json.dumps(mapping)+";export async function load(url,c,next){if(map[url])return{format:'module',shortCircuit:true,source:await readFile(new URL(map[url]),'utf8')};return next(url,c);}",encoding='utf8')
   for name in ['native-treasure-chest.test.mjs','native-adoption-toy-destruction.test.mjs','native-south-seas-area.test.mjs','native-host-object-saving.test.mjs']:
    s=(ROOT/'tests'/'petz'/name).read_text(encoding='utf8').replace("'../../web/","'"+(ROOT/'web').as_uri()+"/")
    target=out/name;target.write_text(s+'\n'+EXTRA.get(name,''),encoding='utf8');p=subprocess.run(['node','--experimental-loader',loader.as_uri(),'--test',str(target)],cwd=ROOT,capture_output=True,text=True,encoding='utf8',timeout=40);self.assertEqual(p.returncode,0,p.stdout+p.stderr)
 def test_served_syntax(self):
  with tempfile.TemporaryDirectory()as d:
   for n,s in transformed().items():
    p=Path(d)/n;p.write_text(s,encoding='utf8');r=subprocess.run(['node','--check',str(p)],capture_output=True,text=True);self.assertEqual(r.returncode,0,r.stderr)
if __name__=='__main__':unittest.main()
