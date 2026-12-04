import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createNativeCarrotSeed} from '../../web/petz/native-carrot-seed.js';
import {withPrivateGardenPlant} from '../../web/petz/native-saved-toy-read-identity.js';
import {nativeBackYardTables,NATIVE_BACK_YARD_MODULE_SHA256} from '../../web/petz/native-back-yard-construction.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeFamilyRoomToyDestruction} from '../../web/petz/native-family-room-toy-destruction.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';

const text=b=>typeof b==='string'?b:String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const ints=(...values)=>{const b=new Uint8Array(values.length*4),d=new DataView(b.buffer);values.forEach((v,i)=>d.setInt32(i*4,v,true));return b;};
function fixture(){
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),w={...h.hostServices,...createNativeApplicationSplashCrt().hostServices},raw=w.allocateNativePetConstruction(0x3ca4),a=createNativeActorStorage(h,raw,'alpo'),s=a.execution,v=createNativeHeapRecordViews(h,raw);
 for(let o=0x3c64;o<0x3c98;o+=4){const r=v.record(o,4);Object.defineProperty(s,'field'+o.toString(16),{get:()=>r.field0,set:x=>{r.field0=x;}});}
 for(const o of[0x3c68,0x3c70,0x3c94]){const r=v.record(o,4);Object.defineProperty(s,'flag'+o.toString(16),{get:()=>r.flag0,set:x=>{r.flag0=x;}});}
 s.field0={address:0x1234};s.field140=0;s.field144=0;s.field148=0;s.field14c=0;s.field39a8=0;s.flag3669=1;s.flag3c68=1;s.flag3c70=0;s.flag366a=1;
 h.bytes(a,0x3696,8).set(Uint8Array.from('Carrot\0',c=>c.charCodeAt(0)));
 const options=new Map(),trace=[],shell={flag2c:1,field30:1,flag2d:1};let draws=0;
 w.global6658d0={};w.getShlGlobals=()=>shell;w.getNativeShellGlobalStorage=()=>({global668a84:{flag10:0}});
 w.getNativeCarrotSeedStackBytes=(_a,n)=>new Uint8Array(n).fill(0xcc);w.nextRandom=()=>++draws*4;
 w.readNativeCarrotOption=(_owner,key,out,n,type,last)=>{assert.equal(type,3);assert.equal(last,0);trace.push(['read',text(key),n]);const data=options.get(text(key));if(data)out.set(data.subarray(0,n));return!!data;};
 w.writeNativeCarrotOption=(_owner,key,out,n,type)=>{assert.equal(type,3);trace.push(['write',text(key),n]);options.set(text(key),out.slice(0,n));};
 w.selectNativeToyFilmstrip4351a0=(_f,name)=>trace.push(['group',name]);
 const invoke=(actor,table,slot,...args)=>{trace.push(['virtual',slot,table]);if(slot===0x34){args[0].field0=s.field140;args[0].field4=s.field144;return args[0];}if(slot===0x2fc)return createNativeCarrotSeed(w,invoke).restored(a);if(slot===0x190){s['field'+(0x3ac4+args[0]*4).toString(16)]=args[1];return;}if(slot===0x38){[s.field140,s.field144]=args.slice(1);return args[0];}if(slot===0x178)return s.flag366a;throw Error('Unexpected virtual '+slot.toString(16));};
 return{h,w,a,s,options,trace,shell,invoke,api:()=>createNativeCarrotSeed(w,invoke),draws:()=>draws};
}
test('Carrot constructor tail preserves base seed fields and initializes the larger orientation tail',()=>{
 const f=fixture();f.s.field3c6c=2;f.s.field3c84=389;f.api().tail(f.a);
 assert.equal(f.s.field3c90,-1);assert.equal(f.s.flag3c94,1);assert.equal(f.h.bytes(f.a)[0x3c95],0xa5);
 assert.equal(f.s.field3c6c,2);assert.equal(f.s.field3c84,389);assert.deepEqual([f.s.flag3661,f.s.flag3662,f.s.flag3669,f.s.flag366a],[1,1,1,0]);
});
test('new Carrot uses exact adjective draw count and fixes base seed variety independently of orientation',()=>{
 const f=fixture();f.api().tail(f.a);f.api().properties(f.a,1,null);
 assert.equal(f.draws(),5);assert.deepEqual([9,10,11,26].map(i=>f.s['field'+(0x3ac4+i*4).toString(16)]),[11,30,28,19]);
 assert.equal(f.s.field3c90,5);assert.equal(f.s.field3c6c,0);assert.equal(f.s.field3ae4,20);assert.equal(f.h.stackDiagnostics().frames,0);
});
test('matching saved position restores physical state and preserves original orientation-zero special group',()=>{
 const f=fixture();f.api().tail(f.a);f.s.field140=25;f.s.field144=-9;
 f.options.set('Carrot IDTotal Key',ints(2));f.options.set("Carrot 0's Location",ints(20,-9));f.options.set("Carrot 1's Location",ints(25,-9));
 f.options.set("Carrot 1's Physical",new Uint8Array([0]));f.options.set("Carrot 1's Orientation",ints(0));
 f.api().properties(f.a,0,null);
 assert.ok(f.trace.some(r=>r[0]==='group'&&r[1]==='UsedBE'));assert.equal(f.draws(),0);
 assert.deepEqual([f.s.flag3c68,f.s.flag3c70,f.s.flag3669,f.s.flag366a,f.s.flag3667,f.s.flag3665],[0,0,0,1,1,1]);
 assert.equal(f.s.field3b6c,-50000);assert.equal(f.s.flag3b78,1);assert.equal(f.s.field3c90,0);assert.equal(f.h.stackDiagnostics().frames,0);
});
test('a private garden carrot ignores an overlapping Snow decoration and a rooted carrot leaves Snow ordinals untouched',()=>{
 const f=fixture();f.api().tail(f.a);f.s.field140=25;f.s.field144=-9;
 f.options.set('Carrot IDTotal Key',ints(1));f.options.set("Carrot 0's Location",ints(25,-9));
 const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/Carrot Seeds.toy');
 const seed=createNativeFamilyRoomToyConstruction(f.w).construct(f.w.allocateNativePetConstruction(0x3ca4),module,true);
 f.s.field0=seed.execution.field0;f.s.field3c74=5;f.s.field3c24=null;
 const invoke=(actor,table,slot,...args)=>slot===0x2f0?createNativeToyUpdateVirtuals(f.w)(actor,table,slot,...args):f.invoke(actor,table,slot,...args);
 withPrivateGardenPlant(f.a,()=>createNativeCarrotSeed(f.w,invoke).properties(f.a,0,null));
 assert.ok(!f.trace.some(([op])=>op==='read'));
 assert.equal(f.s.flag3c70,1);assert.equal(f.s.field3c7c,80);
 f.s.field3b64={field0:nativeBackYardTables({container:'Area/Back Yard.env',sha256:NATIVE_BACK_YARD_MODULE_SHA256}).root};
 f.api().saveDecoration(f.a);
 assert.ok(!f.trace.some(([op])=>op==='write'));
});
test('Carrot persistence uses current native rectangle signed midpoint and appends actual option rows',()=>{
 const f=fixture();f.api().tail(f.a);f.api().restored(f.a);f.s.field3c90=4;
 [f.s.field140,f.s.field144,f.s.field148,f.s.field14c]=[-10,-8,3,1];f.options.set('Carrot IDTotal Key',ints(2));
 f.api().saveDecoration(f.a);
 assert.deepEqual(f.trace.filter(r=>r[0]==='write').map(r=>r[1]),["Carrot 2's Physical","Carrot 2's Orientation","Carrot 2's Location",'Carrot IDCurrent Key','Carrot IDTotal Key']);
 assert.deepEqual(f.options.get("Carrot 2's Location"),ints(-3,-3));assert.deepEqual(f.options.get('Carrot IDCurrent Key'),ints(0));assert.deepEqual(f.options.get('Carrot IDTotal Key'),ints(3));assert.equal(f.h.stackDiagnostics().frames,0);
});
test('nonphysical and fresh-seed Carrots do not persist decoration rows',()=>{
 for(const gate of['shell','physical','seed','unavailable']){const f=fixture();f.api().tail(f.a);f.api().restored(f.a);
  if(gate==='shell')f.shell.flag2c=0;if(gate==='physical')f.s.flag366a=0;if(gate==='seed')f.s.flag3c68=1;if(gate==='unavailable')f.s.field39a8=0x200;
  f.api().saveDecoration(f.a);assert.equal(f.options.size,0);assert.equal(f.h.stackDiagnostics().frames,0);
 }
});
test('native option failure retires Carrot automatic frame while host diagnostics retain it',()=>{
 for(const native of[true,false]){const f=fixture();f.api().tail(f.a);f.api().restored(f.a);const error=Object.assign(Error('option failure'),native?{nativeCode:9}:{});f.w.readNativeCarrotOption=()=>{throw error;};
  assert.throws(()=>f.api().saveDecoration(f.a),e=>e===error);assert.equal(f.h.stackDiagnostics().frames,native?0:1);
 }
});
function dropFixture(){
 const f=fixture(),{w,h,s,a,trace}=f;f.api().tail(a);f.api().restored(a);s.field140=20;s.field144=30;s.field3c90=0;
 new DataView(h.bytes(a).buffer,h.bytes(a).byteOffset).setFloat64(0x3bd0,1.5,true);
 w.global66a820={field0:{address:0x5b590c},field114:0};w.global66acf8={};w.global66a338={};
 const rectangles=list=>{const storage=w.allocateNativePetConstruction(Math.max(1,list.length*16));list.forEach((r,i)=>h.bytes(storage,i*16,16).set(ints(...r)));return{field0:storage,field4:list.length,field2c:null};};
 f.regions=[rectangles([[0,0,100,100]]),rectangles([[0,0,100,100]])];
 w.invokeNativeCarrotAreaVirtual=(_a,_t,slot,index)=>{assert.equal(slot,0xb0);trace.push(['region',index]);return f.regions[index-11];};
 w.notifyNativeCarrotEvent=(...args)=>trace.push(['event',...args]);w.releaseNativeCarrotToy=(_a,first,second)=>trace.push(['release',first,second]);
 const previous=f.invoke;f.invoke=(actor,table,slot,...args)=>{if(slot===0x28){trace.push(['rect',actor]);return{field0:actor.execution.field140,field4:actor.execution.field144,field8:actor.execution.field148,fieldc:actor.execution.field14c};}
  if([0x174,0x17c,0x148,0x2a8].includes(slot)){trace.push(['state',slot,...args]);return;}return previous(actor,table,slot,...args);};
 f.api=()=>createNativeCarrotSeed(w,f.invoke);f.rectangles=rectangles;return f;
}
test('actual empty scene query plants Carrot in half-open region11 and chooses correct region12 orientation family',()=>{
 const f=dropFixture(),before=f.h.diagnostics();f.api().dropped(f.a,'ignored1','ignored2');
 assert.equal(f.s.field3c90,4);assert.equal(f.draws(),1);assert.equal(f.s.field3acc,47);assert.equal(f.s.field3b6c,-50000);
 assert.deepEqual(f.trace.filter(r=>r[0]==='release'),[['release','UsedBE','UsedBE']]);
 assert.deepEqual(f.trace.filter(r=>r[0]==='region'),[['region',11],['region',12]]);
 const event=f.trace.findIndex(r=>r[0]==='event'),sound=f.trace.findIndex(r=>r[0]==='state'&&r[1]===0x2a8),released=f.trace.findIndex(r=>r[0]==='release');assert.ok(event>=0&&event<sound&&sound<released);
 assert.deepEqual(f.h.diagnostics(),before);assert.equal(f.h.stackDiagnostics().frames,0);
});
test('Carrot speed above1.5 and half-open region edge retain loose plant behavior, but NaN follows original x87 unordered branch',()=>{
 for(const [speed,x,decorated]of[[1.50001,20,false],[1.5,100,false],[NaN,20,true]]){
  const f=dropFixture();f.s.field140=x;new DataView(f.h.bytes(f.a).buffer,f.h.bytes(f.a).byteOffset).setFloat64(0x3bd0,speed,true);
  f.api().dropped(f.a,null,null);assert.equal(f.s.field3acc,decorated?47:31);assert.equal(f.s.field3b6c,decorated?-50000:0);
  assert.deepEqual(f.trace.filter(r=>r[0]==='release')[0],decorated?['release','UsedBE','UsedBE']:['release','GrabbedB','RestingB']);assert.equal(f.h.stackDiagnostics().frames,0);
 }
});
test('Carrot real query returns a candidate whose rectangle prevents placement',()=>{
 const f=dropFixture(),{w,h}=f,other=createNativeActorStorage(h,w.allocateNativePetConstruction(0x3ca4),'alpo');
 other.execution.field0={address:0x5b88c0};other.execution.flag1c8=0;[other.execution.field140,other.execution.field144,other.execution.field148,other.execution.field14c]=[10,20,30,40];
 w.isNativeSceneActorUnavailable=a=>a.execution.flag1c8;
 const rows=w.allocateNativePetConstruction(4);h.writePointer(rows,0,other);w.global66a820.field110=rows;w.global66a820.field114=1;
 f.api().dropped(f.a,null,null);assert.equal(f.s.field3acc,31);assert.deepEqual(f.trace.filter(r=>r[0]==='release'),[['release','GrabbedB','RestingB']]);assert.equal(f.h.stackDiagnostics().frames,0);
});
test('still-seed drop forwards incoming names and releases its real zero-size vector without querying regions',()=>{
 const f=dropFixture();f.s.flag3c68=1;const before=f.h.diagnostics();f.api().dropped(f.a,'GivenDrop','GivenRest');
 assert.deepEqual(f.trace.filter(r=>r[0]==='release'),[['release','GivenDrop','GivenRest']]);assert.ok(!f.trace.some(r=>r[0]==='region'));assert.deepEqual(f.h.diagnostics(),before);
});
test('canonical Carrot factory constructs actual Seed base with the larger module tail and independent seed-box class',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,nextRandom:()=>8},module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/Carrot Seeds.toy');
 const api=createNativeFamilyRoomToyConstruction(world),seed=api.construct(world.allocateNativePetConstruction(0x3ca4),module,true),box=api.construct(world.allocateNativePetConstruction(0x3c84),module);
 assert.equal(nativeFamilyRoomToyKind(seed.execution.field0),'seed');assert.equal(nativeFamilyRoomToyKind(box.execution.field0),'tbox');
 assert.deepEqual([seed.execution.field0.rva,seed.execution.field3430.field0.rva,seed.execution.field3c98.field0.rva],[0x35b8,0x3584,0x3564]);
 assert.deepEqual([box.execution.field0.rva,box.execution.field3430.field0.rva,box.execution.field3c78.field0.rva],[0x3964,0x3930,0x3910]);
 assert.equal(seed.execution.field3c90,-1);assert.equal(seed.execution.flag3c94,1);assert.equal(seed.execution.field3c84,162);assert.equal(seed.execution.field3c6c,2);
 assert.equal(heap.bytes(seed)[0x3c95],0xa5);assert.equal(heap.stackDiagnostics().frames,0);
});
test('canonical Carrot deletion keeps its automatic persistence frame through base destruction then releases the correct head',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0},module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/Carrot Seeds.toy');
 const actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3ca4),module,true);
 world.getNativeCarrotSeedStackBytes=(_a,n)=>new Uint8Array(n);world.getShlGlobals=()=>null;let calls=0;
 world.destroyNativeFamilyToyAlpo=()=>{calls++;assert.equal(heap.stackDiagnostics().frames,1);assert.equal(actor.execution.field0.address,0x5ab954);};
 createNativeFamilyRoomToyDestruction(world).deleteActor(actor,1);assert.equal(calls,1);assert.equal(heap.stackDiagnostics().frames,0);assert.throws(()=>heap.bytes(actor),/freed/);
});

test('canonical Carrot initializer reaches actual inherited draw-point and native adjective writes',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0},module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/Carrot Seeds.toy');
 const actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3ca4),module,true),s=actor.execution;
 world.getNativeCarrotSeedStackBytes=(_a,n)=>new Uint8Array(n);
 createNativeFamilyRoomToyInitialization(world).properties(actor,s.field0,1,null);
 assert.equal(s.field3c90,0);assert.equal(s.field3c6c,0);assert.equal(s.field3acc,31);assert.equal(s.field3ae4,20);assert.equal(s.field3b34,100);
 assert.equal(heap.stackDiagnostics().frames,0);
});

test('canonical Carrot placement and persistence dispatch exact inherited low-byte flags',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0},module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/Carrot Seeds.toy');
 const actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3ca4),module,true),s=actor.execution,invoke=createNativeToyUpdateVirtuals(world);
 assert.equal(invoke(actor,s.field0,0x170),1);assert.equal(invoke(actor,s.field0,0x178),0);
 invoke(actor,s.field0,0x174,256);invoke(actor,s.field0,0x17c,257);invoke(actor,s.field0,0x148,257);
 assert.equal(invoke(actor,s.field0,0x170),0);assert.equal(invoke(actor,s.field0,0x178),1);assert.equal(heap.bytes(actor)[0x365d],1);
 assert.equal(heap.stackDiagnostics().frames,0);
});
