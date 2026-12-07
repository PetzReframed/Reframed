import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createNativeCoal} from '../../web/petz/native-coal.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeFamilyRoomBackground} from '../../web/petz/native-family-room-background.js';
import {NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
const ints=(...values)=>{const b=new Uint8Array(values.length*4),d=new DataView(b.buffer);values.forEach((x,i)=>d.setInt32(i*4,x,true));return b;};
const text=b=>typeof b==='string'?b:String.fromCharCode(...b.subarray(0,b.indexOf(0)));
test('placement candidate geometry accepts real Family background and rejects a cloned table',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},module={container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256},actor=createNativeFamilyRoomBackground(world).construct(world.allocateNativePetConstruction(0x3c9c),module,'background');
 [actor.execution.field140,actor.execution.field144,actor.execution.field148,actor.execution.field14c]=[1,2,3,4];
 const invoke=createNativeToyUpdateVirtuals(world),rect=invoke(actor,actor.execution.field0,0x28);assert.deepEqual([rect.field0,rect.field4,rect.field8,rect.fieldc],[1,2,3,4]);actor.execution.field140=8;assert.equal(rect.field0,8);
 assert.throws(()=>invoke(actor,{...actor.execution.field0},0x28),/invokeUnknownNativeToyUpdateVirtual/);
});
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,...createNativeApplicationSplashCrt().hostServices},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3c7c),'alpo'),s=actor.execution,views=createNativeHeapRecordViews(heap,actor),size=views.record(0x3c68,4);
 Object.defineProperty(s,'field3c68',{get:()=>size.field0,set:x=>{size.field0=x;}});s.field0={};heap.bytes(actor,0x3696,5).set(Uint8Array.from('Coal\0',c=>c.charCodeAt(0)));
 const shell={flag2c:1,field30:1,flag2d:1},options=new Map(),trace=[];let draws=0;
 Object.assign(world,{global6658d0:{},getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),getNativeCoalStackBytes:(_a,n)=>new Uint8Array(n).fill(0xcc),nextRandom:()=>++draws*4});
 world.readNativeCoalOption=(_o,key,out,n,type,last)=>{assert.equal(type,3);assert.equal(last,0);trace.push(['read',text(key)]);const b=options.get(text(key));if(b)out.set(b.subarray(0,n));return!!b;};
 world.writeNativeCoalOption=(_o,key,out,n,type)=>{assert.equal(type,3);trace.push(['write',text(key)]);options.set(text(key),out.slice(0,n));};
 world.removeNativeCoalOption=(_o,key)=>{trace.push(['remove',text(key)]);options.delete(text(key));};
 const invoke=(a,t,slot,...args)=>{trace.push(['virtual',slot,t]);const state=a.execution;
  if(slot===0x34){args[0].field0=state.field140;args[0].field4=state.field144;return args[0];}
  if(slot===0x28)return{field0:state.field140,field4:state.field144,field8:state.field148,fieldc:state.field14c};
  if(slot===0x178)return state.flag366a;if(slot===0x174){state.flag3669=args[0];return;}if(slot===0x17c){state.flag366a=args[0];return;}
  if(slot===0x190){state['field'+(0x3ac4+args[0]*4).toString(16)]=args[1];return;}if(slot===0x2a8){trace.push(['sound',...args]);return;}throw Error('Unexpected virtual '+slot.toString(16));};
 const api=()=>createNativeCoal(world,invoke);api().tail(actor);return{heap,world,actor,s,shell,options,trace,invoke,api,draws:()=>draws};
}
test('Coal first random draw precedes live size and root reads',()=>{
 const f=fixture(),replacement={};let calls=0;f.world.nextRandom=()=>{calls++;if(calls===1){f.s.field3c68=2;f.s.field0=replacement;}return calls*4;};f.api().properties(f.actor,1);
 assert.equal(calls,4);assert.deepEqual([2,6,7,8,9,10,12,26].map(i=>f.s['field'+(0x3ac4+i*4).toString(16)]),[46,1,24,21,7,31,10,14]);assert.equal(f.trace.filter(r=>r[0]==='virtual'&&r[1]===0x190)[3][2],replacement);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Coal restoration consumes sequential counters and marks final total minus one',()=>{
 const f=fixture();f.s.field140=10;f.options.set('Coal IDCurrent Key',ints(2));f.options.set('Coal IDTotal Key',ints(3));f.options.set("Coal 2's Physical",new Uint8Array([0]));f.options.set("Coal 2's Size",ints(1));f.api().properties(f.actor,0);
 assert.equal(f.s.field3c68,1);assert.equal(f.s.flag3669,0);assert.equal(f.s.flag366a,1);assert.equal(f.s.field3b6c,-50000);assert.equal(f.draws(),0);assert.deepEqual(f.options.get('Coal IDCurrent Key'),ints(3));assert.deepEqual(f.options.get('Coal IDTotal Key'),ints(-1));assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Coal persistence writes size and physical state before resetting consumption counters',()=>{
 const f=fixture();f.s.flag366a=1;f.s.flag3669=0;f.s.field3c68=2;f.options.set('Coal IDTotal Key',ints(-1));let base=0;f.api().saveDecoration(f.actor,()=>{base++;assert.equal(f.heap.stackDiagnostics().frames,1);});
 assert.equal(base,1);assert.deepEqual(f.options.get("Coal 0's Size"),ints(2));assert.deepEqual(f.options.get("Coal 0's Physical"),new Uint8Array([0]));assert.deepEqual(f.options.get('Coal IDCurrent Key'),ints(0));assert.deepEqual(f.options.get('Coal IDTotal Key'),ints(1));assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Coal persistence removes its size, physical and color records on original session and physical gates',()=>{
 for(const gate of['session','physical']){const f=fixture();f.s.flag366a=1;f.s.flag3669=0;f.options.set('Coal IDTotal Key',ints(2));f.options.set("Coal 2's Physical",new Uint8Array([0]));f.options.set("Coal 2's Size",ints(1));if(gate==='session')f.shell.flag2d=0;else f.s.flag3669=1;f.api().saveDecoration(f.actor);assert.deepEqual(f.trace.filter(r=>r[0]==='remove'),[['remove',"Coal 2's Physical"],['remove',"Coal 2's Size"],['remove',"Coal 2's Color"]]);assert.deepEqual(f.options.get('Coal IDTotal Key'),ints(2));assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('Coal native write failure runs base destruction inside its frame, diagnostics retain evidence',()=>{
 for(const native of[true,false]){const f=fixture();f.s.flag366a=1;f.s.flag3669=0;let base=0;const error=Object.assign(Error('write'),native?{nativeCode:7}:{});f.world.writeNativeCoalOption=()=>{throw error;};assert.throws(()=>f.api().saveDecoration(f.actor,()=>{base++;assert.equal(f.heap.stackDiagnostics().frames,1);}),e=>e===error);assert.equal(base,native?1:0);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}
});
function placementFixture(rect){
 const f=fixture();[f.s.field140,f.s.field144,f.s.field148,f.s.field14c]=rect;f.s.field3c68=1;const raw=f.world.allocateNativePetConstruction(16);f.heap.bytes(raw).set(ints(10,20,30,40));const region={field0:raw,field4:1,field2c:null};
 Object.assign(f.world,{global66a820:{field0:{address:0x5b590c},field114:0},global66a338:{},global66acf8:{},invokeNativeCoalAreaVirtual:(_a,_t,slot,index)=>{assert.equal(slot,0xb0);assert.equal(index,11);return region;},notifyNativeCoalEvent:(...a)=>f.trace.push(['event',...a]),releaseNativeCoalToy:(_a,...names)=>f.trace.push(['release',...names])});
 new DataView(f.heap.bytes(f.actor).buffer,f.heap.bytes(f.actor).byteOffset).setFloat64(0x3bd0,1.5,true);return f;
}
test('Coal placement requires both corners inside inclusive bounds and balances its real query owners',()=>{
 for(const[rect,expected]of[[[10,20,30,40],true],[[10,20,31,40],false],[[9,20,30,40],false]]){
  const f=placementFixture(rect),before=f.heap.diagnostics();f.api().dropped(f.actor);assert.equal(f.s.flag366a,Number(expected));assert.equal(f.s.flag3669,Number(!expected));assert.equal(f.s.field3b6c,expected?-50000:0);
  assert.deepEqual(f.trace.filter(r=>r[0]==='release'),[expected?['release','RestingB','RestingB']:['release','DroppedB','RestingB']]);assert.equal(f.trace.some(r=>r[0]==='event'),expected);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('Coal unordered speed passes original x87 placement test; speed above1.5 fails',()=>{
 for(const[speed,expected]of[[NaN,1],[1.5001,0]]){const f=placementFixture([12,22,28,38]);new DataView(f.heap.bytes(f.actor).buffer,f.heap.bytes(f.actor).byteOffset).setFloat64(0x3bd0,speed,true);f.api().dropped(f.actor);assert.equal(f.s.flag366a,expected);}
});

test('Coal decoration size/physical bytes survive actual native registry writing and fresh-owner restoration',()=>{
 const stored=new Map(),storage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,String(v)),removeItem:k=>stored.delete(k)};
 function owner(){const f=fixture(),platform=createBrowserOptionPlatform({storage,namespace:'coal-persistence'});Object.assign(f.world,platform.hostServices,{getNativeModulePathBuffer:()=>new Uint8Array(260)});f.shell.field38='C:\\Petz';
  for(const name of ['readNativeCoalOption','writeNativeCoalOption','removeNativeCoalOption'])delete f.world[name];
  const options=createNativeOptionStorage(f.world);f.world.global6658d0=options.initialize(f.heap.registerStaticStorage(new Uint8Array(0x3000)));return {...f,platform,options};}
 const first=owner();first.s.flag366a=1;first.s.flag3669=0;first.s.field3c68=2;first.api().saveDecoration(first.actor);
 const second=owner();second.s.field140=10;second.api().properties(second.actor,0);
 assert.equal(second.s.field3c68,2);assert.equal(second.s.flag3669,0);assert.equal(second.s.flag366a,1);assert.equal(second.s.field3b6c,-50000);assert.equal(second.draws(),0);
 const current=new Uint8Array(4),total=new Uint8Array(4);assert.ok(second.options.read(second.world.global6658d0,'Coal IDCurrent Key',current,4,3,0));assert.ok(second.options.read(second.world.global6658d0,'Coal IDTotal Key',total,4,3,0));assert.deepEqual(current,ints(1));assert.deepEqual(total,ints(-1));
 for(const f of [first,second]){assert.equal(f.heap.stackDiagnostics().frames,0);assert.deepEqual(f.platform.diagnostics(),{openKeys:0});}
});
