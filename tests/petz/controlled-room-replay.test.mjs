import assert from 'node:assert/strict';
import {test} from 'node:test';
import {controlledRoomReplay} from './controlled-room-replay.mjs';
import {TEST_PETS} from './test-pets.js';

for(const count of [8,12])test('restored yard identifies '+count+' generated actors through the extended Case targets',async()=>{
 const roles=['maleCat','femaleCat','olderMaleCat','youngMaleCat','secondMaleCat','femaleShorthair','maleDog','femaleDog'];
 if(count===12)roles.push('secondFemaleCat','newCalico','newScottie','lazyCat');
 const travel=3+count*38,first=travel+72;
 const files=roles.map((role,i)=>({name:TEST_PETS[role].name+'.pet',command:3070+i,encoded:'AA==',stat:{ctime:1,mtime:1}}));
 const replay=controlledRoomReplay(files,first,'restored-yard-'+count);
 const room={field32a:new TextEncoder().encode('Family Room\0')};
 const rows=files.map((f,i)=>{
  const b=new Uint8Array(0x430);new DataView(b.buffer).setUint16(0,3090+i,true);
  b.set(new TextEncoder().encode(f.name.slice(0,-4)),2);return b;
 }).reverse();
 const targets=Array(count).fill(null),state={},shell={field368:0},manager={actors:[],actorCount:0};
 const world={global66ab54:{execution:state},global66aa04:rows.length,global66a820:room,restoredRoomSet:{'Back Yard':{},'Family Room':{}},getShlGlobals:()=>shell,
  nativeCaseSlots:{max:count,firstEmpty:s=>{assert.equal(s,state);return targets.indexOf(null);},target:(s,i)=>targets[i]}};
 let running=true;
 const runtime={stop(){running=false;},start(){running=true;},owners:{manager,heap:{bytes:(_p,at)=>rows[at/0x430],token:a=>a},messages:{hostServices:{postMessageA(_hwnd,msg,id){
  assert.equal(running,false);assert.equal(msg,273);
  targets[state.field3dc0]={execution:{field3694:id,field3b58:{fieldc:room}}};
  manager.actors.push(targets[state.field3dc0]);manager.actorCount++;return true;
 }}}}};
 // The live workload checks pets already out before posting a command. The
 // native Case rejects a duplicate ID even if other slots are still empty.
 targets[count-1]={execution:{field3694:3090+count-1,field3b58:{fieldc:room}}};
 manager.actors.push(targets[count-1]);manager.actorCount++;
 for(let i=0;i<files.length;i++){
  shell.field368=3+38*i;await replay.boundary(runtime,world,shell.field368,()=>shell.field368*50);
  assert.equal(replay.admissions[i].slot,i);assert.equal(replay.admissions[i].command,3090+i);
 }
 assert.equal(replay.admissions[count-1].alreadyOut,true);assert.equal(manager.actorCount,count);
 replay.boundary(runtime,world,travel,()=>50*travel);
 room.field32a=new TextEncoder().encode('Back Yard\0');
 replay.boundary(runtime,world,first,()=>50*first);
 assert.deepEqual(replay.effective,{room:'Back Yard',roomSet:'restored',petCount:count});
 delete world.restoredRoomSet['Back Yard'];
 assert.throws(()=>replay.boundary(runtime,world,first+1,()=>50*(first+1)),/restored=false/);
});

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
 assert.throws(()=>replay.boundary(runtime,world,113,()=>5650),/2 generated pets/);
 const [first]=await replay.store.loadFiles();
 await replay.store.commit({name:first.name,expectedId:first.id,stat:first.stat,bytes:Uint8Array.of(23)});
 const saved=await replay.saved();
 assert.deepEqual(saved.map(row=>row.writes),[1,0]);
 assert.notEqual(saved[0].sha256,saved[1].sha256);
});
