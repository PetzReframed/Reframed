import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {registerNativeSceneAreaTables} from '../../web/petz/native-scene-area-tables.js';
import {createNativeSceneAreaVirtuals} from '../../web/petz/native-scene-area-virtuals.js';

const visits = [
  ['ArabiaTrn','Arabia',0xf0,12], ['Gypsy CircusTrn','Circus',0xf0,12],
  ['Snow SceneTrn','Snow Scene',0xf2,18], ['South Seas IslandTrn','South Seas',0xf0,10],
  ['Wild WestTrn','Wild West',0xf0,25],
];
function fixture(name) {
  const heap = createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
  const allocate = heap.hostServices.allocateNativePetConstruction;
  const shell = allocate(0x800), area = createNativeAreaStorage(heap,allocate(0xc90),'restoredTransition');
  const table = registerNativeSceneAreaTables(name,{root:{},download:{},banner:{}}).root;
  area.field0=table;
  area.field32a.set(new TextEncoder().encode(name));
  heap.bytes(shell)[0x3ed]=1;
  heap.bytes(shell)[0x3ef]=3;
  const recordings=[], requests=[], moves=[];
  const world = {...heap.hostServices,global66a820:area,global66a810:{},global66ac48:null,
    getShlGlobals:()=>shell,getScriptCallbackGlobals:()=>shell,nextRandom:()=>112,
    getNativeDownloadAreaSoundStackBytes:n=>new Uint8Array(n),
    playNativeDownloadAreaSound48c040:(_owner,_out,id,fx)=>recordings.push([id,fx.field0]),
    requestNativeOberonArea4ceb10:(_manager,name)=>requests.push(name),
    findNativeArea4ced30:(_manager,name)=>name,
    moveNativeActorToArea:(_manager,actor,target,index)=>moves.push([actor,target,index])};
  return {heap,area,table,world,api:createNativeSceneAreaVirtuals(world),recordings,requests,moves};
}

test('each travel scene plays one native sound per visit and hands over only after its tick limit',()=>{
  for(const [name,destination,first,count] of visits) {
    const f=fixture(name);
    assert.equal(f.api.overrides(f.table,0xdc),true);
    assert.equal(f.api.invoke(f.area,f.table,0xdc),0);
    assert.equal(f.api.invoke(f.area,f.table,0x54),2);
    for(const limit of [80,40]) {
      f.area.fieldc70=0; f.area.fieldc7c=limit;
      const before=f.recordings.length;
      f.requests.length=0;
      for(let tick=1;tick<=limit+1;tick++) {
        const task=f.api.runUpdateTask(f.area,function*(_area,slot){assert.equal(slot,8);yield 'host';});
        assert.equal(task.next().value,'host');
        assert.equal(task.next().done,true);
        assert.equal(f.area.fieldc70,tick);
        assert.deepEqual(f.requests,tick<=limit?[]:[destination]);
      }
      assert.deepEqual(f.recordings.slice(before),[[first+(28%count),100]]);
      assert.equal(f.area.flag68c,3);
      f.world.global66ac48={};
      f.api.invoke(f.area,f.table,0x7c);
      assert.deepEqual(f.moves.at(-1),[f.world.global66ac48,'Crib',-1]);
      assert.equal(f.area.flagc80,0);
    }
    assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
  }
});
