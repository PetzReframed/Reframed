import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {nativeBackYardTables,NATIVE_BACK_YARD_MODULE_SHA256} from '../../web/petz/native-back-yard-construction.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {isNativeBackyardAntCarried} from '../../web/petz/native-backyard-ant-food.js';
import {createNativeBackyardAnts} from '../../web/petz/native-backyard-ants.js';
import {BACKYARD_ANT_SPRAY_DETERRENCE_TICKS} from '../../web/petz/backyard-ant-group.js';

const copyRect=r=>({field0:r.field0,field4:r.field4,field8:r.field8,fieldc:r.fieldc});
const fullClip={field0:-1000,field4:-1000,field8:1000,fieldc:1000};

function fixture({loadModel,topDown=true}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const tables=nativeBackYardTables({container:'Area/Back Yard.env',sha256:NATIVE_BACK_YARD_MODULE_SHA256});
 const map=heap.hostServices.allocateNativePetConstruction(32),columns=heap.hostServices.allocateNativePetConstruction(80);
 const header=new DataView(heap.bytes(map).buffer,heap.bytes(map).byteOffset,32);
 header.setInt32(0x10,20,true);header.setInt32(0x14,10,true);heap.writePointer(map,0x18,columns);
 const horizons=new DataView(heap.bytes(columns).buffer,heap.bytes(columns).byteOffset,80);
 for(let i=0;i<20;i++)horizons.setInt32(i*4,30,true);
 const area={field0:tables.root,field110:null,field114:0,fieldc28:map};
 const shell={flag2c:0,flag2d:1,field30:1,field368:0,field2f8:-1,field2fc:-1,
  field2ac:{left:0,top:0,right:200,bottom:160}};
 const motion=[];
 const world={...heap.hostServices,nextRandom:()=>0,getShlGlobals:()=>shell,getShell:()=>shell,
  getScriptCallbackGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),
  global66a094:null,global66ab54:null,global66a810:{field4c:null,field50:0},global66a338:{},global66a820:area,
  resolveReferenceLinkHead:(actor,offset)=>actor.execution[`field${offset.toString(16)}`],
  nativeFrameMotion:{before(ant,destination,r){motion.push({kind:'before',ant,destination,rect:copyRect(r)});},
   after(ant,destination,r,bounds){motion.push({kind:'after',ant,destination,rect:copyRect(r),bounds:copyRect(bounds)});}}
 };
 const toy=inventory.find(entry=>entry.container==='Toyz/Cheese.toy');
 const actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c7c),
  {container:toy.container,sha256:toy.sha256},true),s=actor.execution;
 createNativeFamilyRoomToyInitialization(world).invoke(actor,s.field0,0x2e4,1,null);
 Object.assign(s,{field3b64:area,field140:74,field144:76,field148:86,field14c:84,flag3b68:0});
 area.field110=world.allocateNativePetConstruction(4);area.field114=1;heap.writePointer(area.field110,0,actor);
 const head=world.resolveReferenceLinkHead(actor,s.field130.field4+0x130);
 const destination={},handle={},info={width:200,height:160,stride:600,bitsPerPixel:24,topDown};
 const pixels=new Uint8Array(info.height*info.stride),origin={x:0,y:0},frames=[];
 const image={width:2,height:2,anchorX:1,anchorY:1,mouthX:4,mouthY:1,
  rgba:new Uint8ClampedArray([10,20,30,255,100,110,120,128,200,210,220,0,40,50,60,255])};
 const model={frame(id,options){frames.push({id,...options});return image;}};
 const surface={bitmapForSurface(value){assert.ok(value===destination);return handle;},
  describeBitmap(value){assert.ok(value===handle);return info;},bitmapPixels:()=>pixels,bitmapOriginForSurface:()=>origin};
 const api=createNativeBackyardAnts(world,{surface,loadModel:loadModel??(()=>model)});
 function step(count=1){for(let i=0;i<count;i++)api.update(area);}
 function until(predicate,maximum=500){for(let i=0;i<maximum&&!predicate();i++)step();assert.ok(predicate(),'condition reached within bounded native updates');}
 function draw(clips=[fullClip]){const pass=api.beginDraw(destination,clips);pass?.finish();return pass;}
 function dirty(){const rows=[];api.dirty(r=>rows.push(copyRect(r)));return rows;}
 return{heap,world,shell,area,actor,head,api,model,image,frames,motion,info,pixels,origin,destination,step,until,draw,dirty};
}

test('the Back Yard loading gate shares one pending model and native updates spawn exactly four visitors',async()=>{
 let resolve,calls=0;
 const f=fixture({loadModel:()=>{calls++;return new Promise(done=>{resolve=done;});}});
 assert.equal(f.api.sceneGate({field0:NATIVE_AREA_TABLES.root}),null);
 const gate=f.api.sceneGate(f.area);assert.ok(gate===f.api.sceneGate(f.area));
 assert.equal(gate.kind,'assets');assert.ok(Object.isFrozen(gate));
 assert.equal(typeof gate.then,'undefined');assert.ok(f.api.ownsAssetWait(gate));
 assert.equal(f.api.ownsAssetWait({...gate}),false);
 f.step(200);assert.equal(f.api.ants.length,0);
 await Promise.resolve();assert.equal(calls,0,'the native gate only describes its wait');
 const wait=f.api.resolveAssetWait(gate);assert.ok(wait===f.api.resolveAssetWait(gate));
 await Promise.resolve();assert.equal(calls,1);resolve(f.model);assert.equal(await wait,true);
 assert.equal(f.api.sceneGate(f.area),null);
 f.step(100);assert.equal(f.api.ants.length,0);f.step();
 assert.deepEqual(f.api.ants.map(ant=>ant.id),[0,1,2,3]);
 assert.equal(f.shell.field368,0,'the companion never advances the native clock');
 assert.ok(f.api.ants.every(ant=>ant.y>=32&&ant.y<160));
 f.api.dispose();
});

test('a failed model fetch can be retried by a later room loading gate',async()=>{
 let calls=0,f;
 f=fixture({loadModel:()=>{if(++calls===1)throw Error('temporary model fetch failure');return f.model;}});
 await assert.rejects(f.api.resolveAssetWait(f.api.sceneGate(f.area)),/temporary model fetch failure/);
 await f.api.resolveAssetWait(f.api.sceneGate(f.area));
 assert.equal(calls,2);f.step(101);assert.equal(f.api.ants.length,4);f.api.dispose();
});

test('both old and new bounds stay dirty and smooth presentation keeps stable ant identities',async()=>{
 const f=fixture();await f.api.resolveAssetWait(f.api.sceneGate(f.area));f.step(121);
 const first=f.dirty();assert.equal(first.length,4);const identities=f.api.ants.slice();
 f.draw();assert.equal(f.motion.length,8);
 for(let i=0;i<4;i++){
  assert.ok(f.motion[i*2].ant===identities[i]);assert.ok(f.motion[i*2+1].ant===identities[i]);
  assert.deepEqual([f.motion[i*2].kind,f.motion[i*2+1].kind],['before','after']);
 }
 f.step();const second=f.dirty();assert.equal(second.length,8);
 assert.deepEqual(second.slice(0,4),first);assert.notDeepEqual(second.slice(4),first);
 f.draw();for(let i=0;i<4;i++)assert.ok(f.motion[8+i*2].ant===identities[i]);
 f.api.reset();assert.deepEqual(f.dirty(),second.slice(4));
 assert.equal(f.draw(),null);assert.deepEqual(f.dirty(),[]);f.api.dispose();
});

test('RGBA composition respects world origin, dirty clips, bitmap bounds and both native row directions',async()=>{
 for(const topDown of [true,false]){
  const f=fixture({topDown});await f.api.resolveAssetWait(f.api.sceneGate(f.area));f.step(101);
  Object.assign(f.info,{width:4,height:4,stride:12});f.pixels.fill(8);
  const r=f.dirty()[0];Object.assign(f.origin,{x:-r.field0,y:-r.field4});
  const clip={field0:r.field0+1,field4:r.field4,field8:r.field0+2,fieldc:r.field4+1};
  f.draw([clip,clip]);
  const expected=new Uint8Array(f.pixels.length).fill(8),at=(topDown?0:3)*12+3;
  expected.set([64,59,54],at);
  assert.deepEqual(f.pixels,expected,'one half-alpha pixel blends once at the translated BGR location');
  f.pixels.fill(8);f.origin.x=-1000;f.draw();assert.ok(f.pixels.every(value=>value===8));
  f.api.dispose();
 }
});

test('ant draws are interleaved with native actors by ground depth before the pass finishes',async()=>{
 const f=fixture();await f.api.resolveAssetWait(f.api.sceneGate(f.area));f.step(101);
 const pass=f.api.beginDraw(f.destination,[fullClip]);
 const bounds=f.dirty().slice(0,2),foreground={field3c10:1,field140:Math.min(...bounds.map(r=>r.field0)),
  field144:Math.min(...bounds.map(r=>r.field4)),field148:Math.max(...bounds.map(r=>r.field8)),
  field14c:Math.max(...bounds.map(r=>r.fieldc)),field3b6c:0};
 pass.beforeActor({execution:{...foreground,field3b6c:-10000}});assert.equal(f.motion.length,0);
 pass.beforeActor({execution:foreground});assert.equal(f.motion.length,4);
 assert.deepEqual(f.motion.filter(row=>row.kind==='before').map(row=>row.ant.id),[0,1]);
 pass.finish();assert.equal(f.motion.length,8);f.api.dispose();
});

test('an unrelated high-depth actor cannot place ants behind a later overlapping background actor',async()=>{
 const f=fixture();f.image.height=12;f.image.anchorY=6;f.image.rgba=new Uint8ClampedArray(2*12*4).fill(255);
 await f.api.resolveAssetWait(f.api.sceneGate(f.area));f.step(101);
 const pass=f.api.beginDraw(f.destination,[fullClip]);
 // Native relative ordering can place a foreground actor before a lower-depth
 // actor elsewhere. Only their overlap with an ant constrains its insertion.
 pass.beforeActor({execution:{field3c10:1,field140:100,field144:0,field148:120,field14c:150,field3b6c:0}});
 assert.equal(f.motion.length,0,'the unrelated foreground actor must not flush the ant queue');
 const r=f.dirty()[0],ant=f.api.ants[0],bottom=ant.y-3;
 assert.ok(r.field4<bottom&&bottom<ant.y);
 pass.beforeActor({execution:{field3c10:1,field140:r.field0,field144:r.field4-5,field148:r.field8,field14c:bottom,field3b6c:0}});
 assert.equal(f.motion.length,0,'the ant still belongs in front of the overlapping lower-depth actor');
 pass.beforeActor({execution:{field3c10:1,field140:r.field0,field144:r.field4,field148:r.field8,field14c:ant.y+1,field3b6c:0}});
 assert.equal(f.motion.length,2,'the ant draws between its overlapping background and foreground actors');
 assert.ok(f.motion[0].ant===ant);
 pass.finish();assert.equal(f.motion.length,8);f.api.dispose();
});

test('room exit and resizing release actual carried food without removing or repositioning it',async()=>{
 for(const reason of ['exit','resize']){
  const f=fixture();await f.api.resolveAssetWait(f.api.sceneGate(f.area));f.step(101);f.until(()=>isNativeBackyardAntCarried(f.actor));
  const s=f.actor.execution,before=[s.field140,s.field144,s.field148,s.field14c];
  assert.notEqual(f.head.field4,f.head);
  if(reason==='exit'){
   const next={field0:NATIVE_AREA_TABLES.root};f.world.global66a820=next;f.api.update(next);
  }else{f.shell.field2ac.right=400;f.step();}
  assert.equal(f.api.ants.length,0);assert.equal(isNativeBackyardAntCarried(f.actor),false);
  assert.ok(f.head.field4===f.head&&f.head.field8===f.head);assert.ok(s.field3b64===f.area);
  assert.equal(s.flag1c8,0);assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],before);
  f.api.dispose();
 }
});

test('a real food item departs beyond the expanded room edge and releases its native claim',async()=>{
 const f=fixture();f.shell.field2ac.right=400;Object.assign(f.actor.execution,{field140:314,field148:326});
 await f.api.resolveAssetWait(f.api.sceneGate(f.area));f.step(101);
 assert.ok(f.api.ants.every(ant=>ant.x>400));f.until(()=>f.actor.execution.flag1c8!==0);
 assert.ok(f.actor.execution.field140>400);assert.equal(isNativeBackyardAntCarried(f.actor),false);
 assert.ok(f.head.field4===f.head&&f.head.field8===f.head);f.until(()=>f.api.ants.length===0);
 f.api.dispose();
});

test('only mist touching an opaque ant pixel in the active room makes all four flee',async()=>{
 const f=fixture();await f.api.resolveAssetWait(f.api.sceneGate(f.area));f.step(101);f.until(()=>f.api.ants[0].x>=8);
 const r=f.dirty()[0],source={execution:{field3b64:f.area}},pixel=(x,y)=>({field0:x,field4:y,field8:x+1,fieldc:y+1});
 const opaque=pixel(r.field0,r.field4),transparent=pixel(r.field0,r.field4+1);
 assert.equal(f.api.spray(source,transparent),false);
 assert.equal(f.api.spray({execution:{field3b64:{}}},opaque),false);
 assert.ok(f.api.ants.every(ant=>ant.mode==='enter'));
 assert.equal(f.api.spray(source,opaque),true);
 assert.ok(f.api.ants.every(ant=>ant.mode==='exit'));
 const before=f.api.ants.map(ant=>ant.x);f.step();
 assert.ok(f.api.ants[0].x<=before[0]-4);
 assert.ok(f.api.ants.every((ant,i)=>ant.x<=before[i]),'followers already beyond the exit remain outside');
 f.until(()=>f.api.ants.length===0);assert.equal(f.actor.execution.flag1c8,0);f.api.dispose();
});

test('spraying a carrier releases the real food and the escaping group cannot take it again',async()=>{
 const f=fixture();await f.api.resolveAssetWait(f.api.sceneGate(f.area));f.until(()=>isNativeBackyardAntCarried(f.actor));
 const carrier=f.api.ants.find(ant=>ant.mode==='carry'),left=Math.round(carrier.x-f.image.anchorX),top=Math.round(carrier.y-f.image.anchorY);
 const s=f.actor.execution,before=[s.field140,s.field144,s.field148,s.field14c];
 assert.equal(f.api.spray({execution:{field3b64:f.area}},{field0:left,field4:top,field8:left+1,fieldc:top+1}),true);
 assert.equal(isNativeBackyardAntCarried(f.actor),false);assert.ok(f.head.field4===f.head);
 assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],before);
 f.until(()=>f.api.ants.length===0);assert.equal(s.flag1c8,0);assert.ok(s.field3b64===f.area);
 assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],before);f.api.dispose();
});

test('an opaque spray hit deters new visitors across travel and resizing while native updates expire the timer',async()=>{
 const f=fixture();await f.api.resolveAssetWait(f.api.sceneGate(f.area));f.step(101);f.until(()=>f.api.ants[0].x>=8);
 const r=f.dirty()[0],source={execution:{field3b64:f.area}},contact={field0:r.field0,field4:r.field4,field8:r.field0+1,fieldc:r.field4+1};
 assert.equal(f.api.spray(source,contact),true);assert.ok(f.api.ants.every(ant=>ant.mode==='exit'));
 const position=[f.actor.execution.field140,f.actor.execution.field144,f.actor.execution.field148,f.actor.execution.field14c];
 const elsewhere={field0:NATIVE_AREA_TABLES.root};f.world.global66a820=elsewhere;
 for(let tick=0;tick<400;tick++)f.api.update(elsewhere);
 assert.equal(f.api.ants.length,0);assert.ok(f.head.field4===f.head);
 f.api.reset();f.shell.field2ac.right=400;f.world.global66a820=f.area;
 f.step(BACKYARD_ANT_SPRAY_DETERRENCE_TICKS-400+100);
 assert.equal(f.api.ants.length,0);assert.equal(f.actor.execution.flag1c8,0);
 assert.deepEqual([f.actor.execution.field140,f.actor.execution.field144,f.actor.execution.field148,f.actor.execution.field14c],position);
 f.step();assert.equal(f.api.ants.length,4);assert.ok(f.api.ants.every(ant=>ant.mode==='enter'));f.api.dispose();
});

// Port addition: Scene > Disable Ants (world.nativeGameplay.disableAnts).
test('Disable Ants keeps the ants away, and ants that are out drop the food and run out of the room',async()=>{
 const f=fixture(),gameplay={disableAnts:true};f.world.nativeGameplay=gameplay;await f.api.resolveAssetWait(f.api.sceneGate(f.area));
 f.step(300);assert.equal(f.api.ants.length,0,'none come while it is on');assert.deepEqual(f.dirty(),[]);
 gameplay.disableAnts=false;f.until(()=>isNativeBackyardAntCarried(f.actor));
 const s=f.actor.execution,before=[s.field140,s.field144,s.field148,s.field14c];
 gameplay.disableAnts=true;f.step();
 assert.equal(f.api.ants.length,4);assert.ok(f.api.ants.every(ant=>ant.mode==='exit'));
 assert.equal(isNativeBackyardAntCarried(f.actor),false);assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],before,'the food stays where it was dropped');
 f.until(()=>f.api.ants.length===0);f.step(300);assert.equal(f.api.ants.length,0);assert.equal(s.flag1c8,0);
 // Switched back, they come as they come to a room they have just entered.
 gameplay.disableAnts=false;f.step(100);assert.equal(f.api.ants.length,0);f.step();assert.equal(f.api.ants.length,4);f.api.dispose();
});

test('the ants visit the Back Yard and no other room',()=>{
 const f=fixture();
 assert.equal(f.api.visits(f.area),true);assert.equal(f.api.visits({field0:NATIVE_AREA_TABLES.root}),false);assert.equal(f.api.visits(null),false);
});
