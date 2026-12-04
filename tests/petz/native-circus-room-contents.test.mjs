import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {nativeCircusAreaTables,NATIVE_CIRCUS_MODULE_SHA256} from '../../web/petz/native-circus-area-construction.js';
import {createNativeCircusRoomContents} from '../../web/petz/native-circus-room-contents.js';
import {createNativeCircusProps} from '../../web/petz/native-circus-props.js';
import {createNativeCircusPump} from '../../web/petz/native-circus-pump.js';
import {createNativeCircusWagonShelves} from '../../web/petz/native-circus-wagon-shelves.js';
import {nativeKitchenPropKind} from '../../web/petz/native-kitchen-prop-tables.js';

const module={container:'Area/Circus.env',sha256:NATIVE_CIRCUS_MODULE_SHA256};
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,
  getNativeCircusContentsStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeCircusPumpStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),
  getNativeCircusWagonStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),
  getRawMemoryErrorState:()=>({}),reportRawMemoryDiagnostic(){},global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1})};
 const raw=world.allocateNativePetConstruction(0xcc8);raw.fill(0);const area=createNativeAreaStorage(heap,raw,'circus');area.field0=nativeCircusAreaTables(module).root;area.fieldaec={originalLibrary:true};
 const api=createNativeCircusRoomContents(world),calls=[];
 const observe=(actor,depth,library,file,group,point,...rest)=>{calls.push({actor,kind:nativeKitchenPropKind(actor.execution.field0),depth,library,file,group,point:[point.field0,point.field4],rest,frameBytes:heap.stackDiagnostics().bytes});};
 world.initializeNativeCircusRoomArt=observe;world.initializeNativeCircusRoomProp=observe;
 function clean(){
  for(const offset of[0xcb8,0xc8c,0xc90,0xc94,0xc88,0xc98,0xc9c,0xca0,0xca4,0xca8,0xcac,0xcb0,0xcb4]){const key='field'+offset.toString(16),actor=area[key];if(!actor)continue;const kind=nativeKitchenPropKind(actor.execution.field0);if(kind==='circuswagon')createNativeCircusWagonShelves(world).deleteActor(actor);else if(kind==='circuspump')createNativeCircusPump(world).deleteActor(actor);else createNativeCircusProps(world).deleteActor(actor);area[key]=null;}
  world.freeNativePetConstruction(raw);assert.equal(heap.stackDiagnostics().frames,0);assert.equal(heap.diagnostics().heapAllocations,0);
 }
 return{heap,world,area,api,calls,clean};
}

test('restored Gypsy Circus places both dials and the handle at their earlier depths and points',()=>{
 const f=fixture();f.world.restoredRoomSet={'Gypsy Circus':{}};f.api.makeMachine(f.area);
 assert.deepEqual(f.calls.slice(1).map(c=>[c.file,c.depth,c.point]),[
  ['Dial01.spr',-50000,[452,301]],['Dial02.spr',-50000,[382,240]],['Handle.spr',-50000,[266,267]]]);f.clean();
});
test('band constructs all eight original actors, groups, sounds and intrusive parent links with exactly two draws',()=>{
 const f=fixture(),draws=[199*4,49*4],library=f.area.fieldaec;f.world.nextRandom=()=>{assert.ok(draws.length);return draws.shift();};f.api.makeBand(f.area);
 assert.deepEqual(f.calls.map(c=>[c.group,...c.point]),[['Band',421,637],['Bell',509,616],['Cymbal',355,588],['Drum',444,626],['Horns',324,671],['SnareDrum',419,527],['Tuba',479,526],['Xylophone',374,679]]);
 assert.deepEqual(f.calls.map(c=>c.rest),[[null,-1,0],['\\Art\\Sprites\\Area\\Circus\\Sounds_Area_Circus_Bell.txt',12,1],['\\Art\\Sprites\\Area\\Circus\\Sounds_Area_Circus_Cymbals.txt',10,4],['\\Art\\Sprites\\Area\\Circus\\Sounds_Area_Circus_Drum.txt',5,1],['\\Art\\Sprites\\Area\\Circus\\Sounds_Area_Circus_Trumpet.txt',3,2],['\\Art\\Sprites\\Area\\Circus\\Sounds_Area_Circus_SDrum.txt',2,4],['\\Art\\Sprites\\Area\\Circus\\Sounds_Area_Circus_Tuba.txt',5,1],['\\Art\\Sprites\\Area\\Circus\\Sounds_Area_Circus_Xyl.txt',5,1]]);
 assert.ok(f.calls.every(c=>c.kind==='circusart'&&c.depth===0&&c.file==='Band_X1.spr'&&c.library===library&&c.frameBytes===20));assert.equal(draws.length,0);
 const band=f.area.fieldc98,head=band.execution.field3c70;let count=0;for(let ref=head.field4;ref!==head;ref=ref.field4){assert.ok(count<8,'band reference list must terminate');assert.equal(ref.fieldc,band);count++;}assert.equal(count,7);
 for(const c of f.calls.slice(1)){assert.equal(c.actor.execution.field3b7c.fieldc,band);assert.equal(c.actor.execution.field3b8c,2);}f.clean();
});

test('band initialization publishes each part before callback and reloads parent after callback',()=>{
 const f=fixture();f.world.nextRandom=()=>0;const observe=f.world.initializeNativeCircusRoomArt;let savedBand;
 f.world.initializeNativeCircusRoomArt=(actor,...args)=>{observe(actor,...args);if(args[3]==='Band'){assert.equal(f.heap.token(f.area.fieldc98),f.heap.token(actor));savedBand=actor;}if(args[3]==='Bell'){assert.equal(f.heap.token(f.area.fieldc9c),f.heap.token(actor));f.area.fieldc98=null;}};
 f.api.makeBand(f.area);for(const c of f.calls.slice(1)){assert.equal(c.actor.execution.field3b7c.fieldc,null);assert.equal(c.actor.execution.field3b8c,-1);}f.area.fieldc98=savedBand;f.clean();
});

test('band captures RNG before library access and keeps its module identity across both draws',()=>{
 const f=fixture(),library=f.area.fieldaec,root=f.area.field0;let draws=0;
 f.world.nextRandom=()=>{draws++;f.area.field0={module:{wrong:true}};return 0;};
 Object.defineProperty(f.area,'fieldaec',{configurable:true,get(){f.world.nextRandom=()=>assert.fail('RNG import was already captured');return library;}});
 f.api.makeBand(f.area);assert.equal(draws,2);assert.ok(f.calls.every(c=>c.actor.execution.field0.module===module));f.area.field0=root;f.clean();
});

test('machine owns body, two dials and handle at original depth/points; handle borrows captured dial owners',()=>{
 const f=fixture(),library=f.area.fieldaec;f.world.nextRandom=()=>assert.fail('machine does not draw RNG');f.api.makeMachine(f.area);
 assert.deepEqual(f.calls.map(c=>[c.kind,c.depth,c.file,c.group,c.point,c.rest]),[
  ['circusart',-50010,'Blln_M1.spr','Machine',[376,249],[null,-1,0]],['circusprop',-49950,'Dial01.spr','Turn',[452,301],[]],
  ['circusprop',-49900,'Dial02.spr','Turn',[382,240],[]],['circuspump',-49950,'Handle.spr','Pump',[294,268],[]]]);
 assert.ok(f.calls.every(c=>c.library===library&&c.frameBytes===32));assert.deepEqual([f.area.fieldc88,f.area.fieldc90,f.area.fieldc94,f.area.fieldc8c].map(a=>f.heap.token(a)),f.calls.map(c=>f.heap.token(c.actor)));
 assert.equal(f.area.fieldc8c.execution.field3c64,f.area.fieldc90);assert.equal(f.area.fieldc8c.execution.field3c68,f.area.fieldc94);assert.equal(f.area.fieldc8c.execution.field3c70,20);f.clean();
});

test('machine preserves captured library and allocator for first two objects, then reloads allocation service',()=>{
 const f=fixture(),allocate=f.world.allocateNativePetConstruction,library=f.area.fieldaec,events=[];let switched=false;
 f.world.allocateNativePetConstruction=function(n){if(n===0x3c7c||n===0x3c6c)events.push(['captured',n]);return allocate(n);};const observe=f.world.initializeNativeCircusRoomArt;
 f.world.initializeNativeCircusRoomArt=(...a)=>{observe(...a);f.area.fieldaec={replacement:true};f.world.allocateNativePetConstruction=n=>{events.push(['new',n]);return allocate(n);};switched=true;};
 f.api.makeMachine(f.area);assert.ok(switched);assert.deepEqual(events.filter(e=>[0x3c7c,0x3c6c,0x3c84].includes(e[1])),[['captured',0x3c7c],['captured',0x3c6c],['new',0x3c6c],['new',0x3c84]]);assert.ok(f.calls.every(c=>c.library===library));f.clean();
});

test('native part constructor failure frees only pending allocation; published prefix survives initializer failure',()=>{
 for(const constructorFailure of[true,false]){const f=fixture(),error={nativeCode:7},before=f.heap.diagnostics().heapAllocations;
  if(constructorFailure)f.world.constructNativeCircusRoomArt=()=>{throw error;};else f.world.initializeNativeCircusRoomArt=()=>{throw error;};
  assert.throws(()=>f.api.makeMachine(f.area),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,0);
  if(constructorFailure){assert.equal(f.area.fieldc88,null);assert.equal(f.heap.diagnostics().heapAllocations,before);}else{assert.ok(f.area.fieldc88);assert.equal(f.area.fieldc90,null);}f.clean();
 }
});

test('InitTemp uses exact shelf bounds/name/id with captured root; branch occurs after shelves publish',()=>{
 for(const random of[49,50]){const f=fixture(),events=[];let originalRoot;
  f.world.mapNativeLoadInfoId=n=>{assert.equal(n,3000);events.push('id');return 3007;};
  f.world.initializeNativeCircusRoomWagon=(a,t,id,rect,name,library,cols,rows)=>{originalRoot=t;assert.equal(t,a.execution.field0);assert.equal(id,3007);assert.deepEqual([rect.field0,rect.field4,rect.field8,rect.fieldc],[682,130,898,230]);assert.equal(Buffer.from(name).toString(),'Circus_Shelves A\0');assert.equal(library,f.area.fieldaec);assert.deepEqual([cols,rows],[4,2]);assert.equal(f.area.fieldcb8,null);events.push('shelves');};
  f.world.nextRandom=()=>{assert.ok(f.area.fieldcb8);events.push('random');return random*4;};f.world.makeNativeCircusBand=a=>{assert.equal(a,f.area);events.push('band');};f.world.makeNativeCircusMachine=a=>{assert.equal(a,f.area);events.push('machine');};
  f.api.initTemp(f.area);assert.ok(originalRoot);assert.deepEqual(events,['id','shelves','random',random===49?'band':'machine']);f.clean();
 }
});

test('returning to an existing band or machine recreates shelves without another layout draw',()=>{
 for(const mode of['band','machine']){const f=fixture();f.world.nextRandom=()=>0;if(mode==='band')f.api.makeBand(f.area);else f.api.makeMachine(f.area);const original=mode==='band'?f.area.fieldc98:f.area.fieldc88;
  f.world.mapNativeLoadInfoId=()=>3000;f.world.initializeNativeCircusRoomWagon=()=>{};f.world.nextRandom=()=>assert.fail('existing layout must not reroll');f.api.initTemp(f.area);assert.equal(mode==='band'?f.area.fieldc98:f.area.fieldc88,original);f.clean();
 }
});

test('InitTemp captures shelf root before session-ID callback and does not publish a failed initializer',()=>{
 const f=fixture(),original=createNativeCircusWagonShelves(f.world),error={nativeCode:9};let actor,table;
 f.world.constructNativeCircusRoomWagon=(raw,m)=>{actor=original.construct(raw,m);table=actor.execution.field0;return actor;};
 f.world.mapNativeLoadInfoId=()=>{actor.execution.field0={changed:true};return 3010;};
 f.world.initializeNativeCircusRoomWagon=(a,t)=>{assert.equal(a,actor);assert.equal(t,table);throw error;};
 assert.throws(()=>f.api.initTemp(f.area),e=>e===error);assert.equal(f.area.fieldcb8,null);assert.equal(f.heap.stackDiagnostics().frames,0);
 // Source InitTemp has retired its constructor guard before calling +2d8.
 assert.ok(f.heap.bytes(actor).length===0x3cac);actor.execution.field0=table;original.deleteActor(actor);f.clean();
});

test('cleanupBand clears slots after successful deletion and stops at the failing child',()=>{
 const f=fixture();f.world.nextRandom=()=>0;f.api.makeBand(f.area);const band=f.area.fieldc98,bell=f.area.fieldc9c,error={nativeCode:3},deleted=[];
 f.world.deleteNativeCircusRoomPart=(a,t)=>{assert.equal(t,a.execution.field0);if(a===bell)throw error;deleted.push(a);createNativeCircusProps(f.world).deleteActor(a);};
 assert.throws(()=>f.api.cleanupBand(f.area),e=>e===error);assert.deepEqual(deleted,[band]);assert.equal(f.area.fieldc98,null);assert.equal(f.area.fieldc9c,bell);assert.equal(bell.execution.field3b7c.fieldc,null);f.clean();
});
