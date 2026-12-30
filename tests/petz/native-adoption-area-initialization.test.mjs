import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeDownloadAreaConstruction} from '../../web/petz/native-download-area-construction.js';
import {constructNativeAdoptionReference} from '../../web/petz/native-adoption-sprite-construction.js';
import {createNativeAdoptionAreaInitialization} from '../../web/petz/native-adoption-area-initialization.js';
const module={container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'};
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),frames=[];
 const shell={field4fc:3,field368:0x7fffffff,field288:0,field28c:0,field290:1024,field294:768};
 const world={...heap.hostServices,getScriptCallbackGlobals:()=>shell,getShell:()=>shell,getNativeAreaConstructionScratch:()=>new Uint8Array(52).fill(0xa5),
 getNativeRegionAddStackBytes:n=>new Uint8Array(n).fill(0xa5),getNativeAdoptionAreaScratch:(_area,n)=>{const raw=heap.registerStackStorage(new Uint8Array(n).fill(0xa5));frames.push(raw);return raw;}};
 constructNativeAdoptionReference(heap,heap.registerStaticStorage(new Uint8Array(16)),world);
 const area=createNativeDownloadAreaConstruction(world).constructAdoption(world.allocateNativePetConstruction(0xc84),module);
 return {heap,world,area,frames,api:createNativeAdoptionAreaInitialization(world)};
}
test('ENV region override appends original rectangles to real Area regions through native union',()=>{
 const f=fixture();f.api.configureRegions(f.area);
 const views=createNativeHeapRecordViews(f.heap,f.area.field668);
 for(const [offset,bounds] of [[0xd0,[0,306,1024,768]],[0x104,[35,430,950,594]],[0x16c,[337,504,745,765]],[0x1d4,[830,310,831,311]]]){
  views.pointers.add(offset);views.pointers.add(offset+12);const r=views.record(offset,52);assert.ok(r.field4>0);assert.equal(r.field4,r.field10);
  const bytes=f.heap.bytes(r.field0),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const rows=Array.from({length:r.field4},(_,i)=>Array.from({length:4},(_,j)=>data.getInt32(i*16+j*4,true)));
  assert.deepEqual([Math.min(...rows.map(x=>x[0])),Math.min(...rows.map(x=>x[1])),Math.max(...rows.map(x=>x[2])),Math.max(...rows.map(x=>x[3]))],bounds);
 }
 assert.equal(views.record(0,52).field4,0);for(const raw of f.frames)f.heap.releaseStackStorage(raw);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('OnceOnly mode selects native toys and points with captured table and reused automatic point',()=>{
 for(const mode of [0,1,2,3]){const f=fixture(),calls=[],changed={};let point;
 f.world.invokeUnknownNativeAdoptionAreaVirtual=(area,table,slot,name,zero,p)=>{assert.equal(area,f.area);assert.equal(slot,0x20);assert.equal(zero,0);if(point)assert.equal(p,point);point=p;calls.push([Buffer.from(name.subarray(0,name.indexOf(0))).toString(),p.field0,p.field4,table]);area.field0=changed;};
 f.world.initializeNativeHostToy=(area,name,zero,point)=>f.world.invokeUnknownNativeAdoptionAreaVirtual(area,area.field0,0x20,name,zero,point);
 const original=f.area.field0;f.api.onceOnly(f.area,mode,123);
 const expected=mode===0?[['Milk Bottle',112,315],['Yarn Ball',495,435]]:mode===1?[['Bone',200,415],['Rubber Star Ball',85,338]]:mode===2?[['Milk Bottle',112,315],['Yarn Ball',495,435],['Bone',200,415],['Rubber Star Ball',85,338]]:[];
 assert.deepEqual(calls.map(r=>r.slice(0,3)),expected);if(calls.length){assert.equal(calls[0][3],original);for(const c of calls.slice(1))assert.equal(c[3],changed);}
 }
});
test('Ledge constructor preserves aliasing, native flags, empty owned vector and padding',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(48),rect=createNativeHeapRecordViews(f.heap,raw).record(8,16);
 rect.field0=10;rect.field4=20;rect.field8=30;rect.fieldc=40;
 const ledge=f.api.constructLedge(raw,rect,1,0);
 // Initial head writes overwrite aliased source before sequential copies.
 assert.equal(ledge.fieldc,f.heap.token(ledge)|0);assert.equal(ledge.field10,ledge.fieldc);assert.equal(ledge.field14,ledge.fieldc);assert.equal(ledge.field18,ledge.fieldc);
 assert.equal(ledge.field4,ledge);assert.equal(ledge.field8,ledge);assert.equal(ledge.field0.address,0x5b6ffc);
 assert.equal(ledge.flag28,1);assert.equal(ledge.flag29,0);assert.equal(raw[42],0xa5);assert.equal(raw[43],0xa5);assert.equal(f.heap.bytes(ledge.field1c).length,1);
});

test('ENV outer runs base then real derived publication, scene transfer, RNG/timer and owned Ledge append',()=>{
 for(const sample of [99,100]){
  const f=fixture(),events=[];
  Object.assign(f.world,{global66a810:{field4:{fieldc:null}},getAlpoInitializationRegistry:()=>({actors:[],count:0,minimumId:100}),getReservedAlpoInitializationIds:()=>({entries:[],count:0}),
   resolveReferenceLinkHead:(actor,offset)=>actor.execution[`field${offset.toString(16)}`],
   initializeNativeAdoptionDownloadArea:area=>{assert.equal(area,f.area);events.push('base');},
   initializeNativeAdoptionSprite:(actor,id)=>{assert.equal(f.world.global66aacc,actor);assert.equal(id,1000);events.push('adpt');},
   notifyNativeSceneMembership:(scene,slot)=>{assert.equal(scene,f.area);assert.equal(slot,0x28);events.push('scene');},
   nextRandom:()=>{assert.equal(f.world.global66aacc.execution.field3b64,f.area);events.push('random');return sample;}
  });
  f.api.initialize(f.area);
  assert.deepEqual(events,['base','adpt','scene','random']);assert.equal(f.area.flagc6c,Number(sample===99));assert.equal(f.area.fieldc70,(0x7fffffff+2400)|0);
  assert.equal(f.area.field65c,1);assert.equal(f.area.field660,1);
  const ledge=f.heap.pointerWords(f.area.field658)[0];
  assert.equal(ledge.field0.module,module);assert.equal(ledge.field0.rva,0x5e04);assert.equal(ledge.field0.address,undefined);
  assert.deepEqual([ledge.fieldc,ledge.field10,ledge.field14,ledge.field18],[720,191,975,193]);
  assert.equal(ledge.flag28,1);assert.equal(ledge.flag29,1);assert.equal(ledge.field20,0);assert.equal(ledge.field24,0);assert.equal(ledge.field2c,0);
  assert.equal(f.area.fieldc78.field4,f.world.global66aacc.execution.field3b58);
 }
});
test('native failure in child initialization preserves published actor and stops before RNG and Ledge',()=>{
 const f=fixture(),error=Object.assign(new Error('native'),{nativeCode:7});
 Object.assign(f.world,{initializeNativeAdoptionDownloadArea:()=>{},getAlpoInitializationRegistry:()=>({actors:[],count:0,minimumId:100}),getReservedAlpoInitializationIds:()=>({entries:[],count:0}),initializeNativeAdoptionSprite:()=>{throw error;},nextRandom:()=>assert.fail('not reached')});
 assert.throws(()=>f.api.initialize(f.area),e=>e===error);assert.ok(f.world.global66aacc);assert.equal(f.area.field65c,0);
});

test('GetSprite selector zero constructs the actual ENV owner and returns its secondary interface',()=>{
 const f=fixture(),loadInfo=createNativeHeapRecordViews(f.heap,f.world.allocateNativePetConstruction(0x430)).record(0,0x430);
 loadInfo.field308=0;
 Object.assign(f.world,{global663324:['original-module'],
  getNativeDownloadAreaLoadingScratch:(_area,n)=>f.heap.registerStackStorage(new Uint8Array(n)),
  loadNativeDownloadAreaString:(_module,_id,out)=>{out.set([65,100,112,116,0]);return 4;},
  invokeNativeDownloadAreaLoadingVirtual:(area,table,slot)=>{assert.equal(slot,0x30);assert.equal(table.module,module);assert.equal(area.fieldaec,null);}
 });
 const member=f.api.getSprite(module,loadInfo,null),owner=f.heap.owner(member);
 assert.equal(f.heap.bytes(member).byteOffset-f.heap.bytes(owner).byteOffset,0xae8);
 assert.equal(member.field0.rva,0x5cb4);assert.equal(member.field0.module,module);
 loadInfo.field308=-1;assert.equal(f.api.getSprite(module,loadInfo,null),null);
});

test('Ledge allocation failure unwinds the completed native intrusive base',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(48),rect=createNativeHeapRecordViews(f.heap,f.heap.registerStackStorage(new Uint8Array(16))).record(0,16),error=Object.assign(new Error('allocation'),{nativeCode:1});
 f.world.allocateNativePetConstruction=()=>{throw error;};
 assert.throws(()=>f.api.constructLedge(raw,rect,1,1),e=>e===error);
 const view=createNativeHeapRecordViews(f.heap,raw);view.pointers.add(0);view.pointers.add(4);view.pointers.add(8);const ledge=view.record(0,48);
 assert.equal(ledge.field0.address,0x5a76ac);assert.equal(f.heap.token(ledge.field4),f.heap.token(ledge));assert.equal(f.heap.token(ledge.field8),f.heap.token(ledge));
});

test('restored Adoption Center appends the earlier floor regions around the board',()=>{
 const f=fixture();f.world.restoredRoomSet={'Adoption Center':{}};f.api.configureRegions(f.area);
 const v=createNativeHeapRecordViews(f.heap,f.area.field668);
 for(const [region,present] of [[0,true],[2,true],[4,false],[8,true],[9,true]]){
  const offset=region*52;v.pointers.add(offset);v.pointers.add(offset+12);
  const r=v.record(offset,52);assert.equal(r.field4>0,present);
  if(region===0||region===2||region===8){
   const bytes=f.heap.bytes(r.field0),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
   const rows=Array.from({length:r.field4},(_,i)=>Array.from({length:4},(_,j)=>data.getInt32(i*16+j*4,true)));
   for(const [x0,y0,x1,y1] of rows)assert.equal(x0<824&&x1>680&&y0<368&&y1>320,false);
  }
 }
});
test('Adoption automatic regions and once-only frames have native lifetimes',()=>{const f=fixture();f.world.getNativeAdoptionAreaScratch=(_a,n)=>new Uint8Array(n);f.api.configureRegions(f.area);assert.equal(f.heap.stackDiagnostics().frames,0);f.world.initializeNativeHostToy=()=>{throw Object.assign(Error('native toy'),{nativeCode:4});};assert.throws(()=>f.api.onceOnly(f.area,2,0),e=>e.nativeCode===4);assert.equal(f.heap.stackDiagnostics().frames,0);});
