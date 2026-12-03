import assert from 'node:assert/strict';
import {test} from 'node:test';
import {controlledRoomReplay} from './controlled-room-replay.mjs';
import {TEST_PETS} from './test-pets.js';

test('Case admissions use distinct slots on frozen updates and both actors must reach the room',async()=>{
 const files=[TEST_PETS.maleCat,TEST_PETS.femaleCat].map((spec,i)=>({
  name:spec.name+'.pet',command:3000+i,encoded:'AA==',stat:{ctime:1,mtime:1}
 }));
 const replay=controlledRoomReplay(files,112);
 const area={field32a:new TextEncoder().encode('Family Room\0')};
 const state={field3d98:{fieldc:null},field3da8:{fieldc:null}};
 const shell={field368:0,field540:{}},world={global66ab54:{execution:state},global66a820:area,getShlGlobals:()=>shell};
 const manager={actors:[],actorCount:0};
 let running=true;
 function postMessageA(hwnd,message,command){
  assert.equal(running,false);
  assert.equal(hwnd,shell.field540);
  assert.equal(message,273);
  const actor={execution:{field3694:command,field3b58:{fieldc:area}}};
  manager.actors.push(actor);
  manager.actorCount++;
  [state.field3d98,state.field3da8][state.field3dc0].fieldc=actor;
  return true;
 }
 const runtime={owners:{manager,messages:{hostServices:{postMessageA}}},stop(){running=false;},start(){running=true;}};
 for(const update of [3,41]){
  shell.field368=update;
  await replay.boundary(runtime,world,update,()=>50*update);
  assert.ok(running);
 }
 assert.deepEqual(replay.admissions.map(a=>[a.update,a.tick,a.virtual,a.command,a.slot]),
  [[3,3,150,3000,0],[41,41,2050,3001,1]]);
 replay.boundary(runtime,world,112,()=>5600);
 manager.actors[1].execution.field3b58.fieldc=null;
 assert.throws(()=>replay.boundary(runtime,world,113,()=>5650),/Both generated pets/);
 const [first]=await replay.store.loadFiles();
 await replay.store.commit({name:first.name,expectedId:first.id,stat:first.stat,bytes:Uint8Array.of(23)});
 const saved=await replay.saved();
 assert.deepEqual(saved.map(row=>row.writes),[1,0]);
 assert.notEqual(saved[0].sha256,saved[1].sha256);
});
