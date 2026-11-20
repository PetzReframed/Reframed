import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativePrairieDogView,NATIVE_PRAIRIE_DOG_TABLES} from '../../web/petz/native-mini-game-prairie-dog-storage.js';
import {NATIVE_PRAIRIE_DOG_CHILD_TABLES,nativePrairieDogChildView} from '../../web/petz/native-mini-game-prairie-dog-children-storage.js';
import {createNativePrairieDogGameplay} from '../../web/petz/native-prairie-dog-gameplay.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativePrairieDogGameplayStackBytes:(_a,n)=>new Uint8Array(n),getNativePrairieDogRulesStackBytes:(_a,n)=>new Uint8Array(n),nextRandom:()=>4,getLocalTime:b=>b.fill(7)},actor=nativePrairieDogView(world.allocateNativePetConstruction(0x4534)),s=actor.execution,children=[],calls=[];s.field0=NATIVE_PRAIRIE_DOG_TABLES.root;
 for(let off=0x4280;off<=0x4314;off+=4){const a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3c80),'alpo');a.execution.field0={};a.execution.field3c24={field114:{field90:0,field98:0}};const b=heap.bytes(a);Object.defineProperty(a.execution,'flag3c64',{configurable:true,get:()=>b[0x3c64],set:n=>{b[0x3c64]=n;}});s['field'+off.toString(16)]=a;children.push(a);}
 const scene=world.allocateNativePetConstruction(0x118),views=createNativeHeapRecordViews(heap,scene);views.pointers.add(0x110);world.global66a820=views.record(0,0x118);world.global66a820.field110=null;world.global66a820.field114=0;
 world.global66a338=world.allocateNativePetConstruction(4);world.invokeNativePrairieDogChildMethod=(a,address,...args)=>calls.push({a,address,args});world.invokeNativePrairieDogGameplayVirtual=(a,t,slot,...args)=>{calls.push({a,t,slot,args});if(a===actor&&slot!==0x2a4&&slot!==0x308&&slot!==0x31c)return api.invoke(a,t,slot,...args);};const api=createNativePrairieDogGameplay(world),d=new DataView(heap.bytes(actor).buffer,heap.bytes(actor).byteOffset);
 function board(values){for(let i=0;i<9;i++){if(values)s['field'+(0x431c+i*4).toString(16)]=values[i];}return Array.from({length:9},(_,i)=>s['field'+(0x431c+i*4).toString(16)]);}
 function pet(){const a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b7e28};a.execution.flag1c8=0;const info=world.allocateNativePetConstruction(0x5bc80);a.execution.field4b64=info;const rows=world.allocateNativePetConstruction(4);heap.writePointer(rows,0,a);world.global66a820.field110=rows;world.global66a820.field114=1;return a;}
 board(Array(9).fill(2));return{heap,world,actor,s,api,calls,children,d,board,pet};}
test('opening waits for both original films before board reset and raw-bit starting side',()=>{const f=fixture();f.s.field3c6c=0;f.s.field4280.execution.field3c24.field114.field90=1;f.api.update(f.actor);assert.equal(f.calls.filter(c=>c.address).length,0);f.s.field4280.execution.field3c24.field114.field90=0;f.api.update(f.actor);assert.equal(f.s.field3c6c,1);assert.deepEqual(f.calls.filter(c=>c.address).map(c=>[c.address,...c.args]),[[0x58a850,0],[0x58a070]]);f.api.update(f.actor);assert.equal(f.s.field3c6c,13);assert.deepEqual(f.board(),Array(9).fill(2));f.world.nextRandom=()=>1;f.api.update(f.actor);assert.equal(f.s.field3c6c,3);assert.equal(f.s.field4464,1);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('original single-pet query drives pickup then release then half-open placement on following update',()=>{const f=fixture(),pet=f.pet();const original=f.world.invokeNativePrairieDogGameplayVirtual;f.world.invokeNativePrairieDogGameplayVirtual=(a,t,slot,...args)=>{if(a===pet){if(slot===0x21c)return pet.execution.field3c38;if(slot===0x34){args[0].field0=25;args[0].field4=25;return args[0];}}return original(a,t,slot,...args);};for(let i=0;i<9;i++){const x=(i%3)*20,y=Math.trunc(i/3)*20;[x,y,x+20,y+20].forEach((n,k)=>f.d.setInt32(0x4494+i*16+k*4,n,true));}f.s.field3c6c=3;pet.execution.field3c38=f.world.global66a338;const owners=f.heap.diagnostics().heapAllocations;f.api.update(f.actor);assert.equal(f.s.flag4480,1);assert.equal(f.s.flag4481,0);pet.execution.field3c38=null;f.api.update(f.actor);assert.equal(f.s.flag4481,1);assert.deepEqual(f.board(),Array(9).fill(2));f.api.update(f.actor);assert.equal(f.s.field4474,4);assert.equal(f.board()[4],1);assert.equal(f.s.field3c6c,14);f.api.update(f.actor);assert.equal(f.s.field3c6c,4);assert.equal(f.s.field4294.execution.flag3c64,1);assert.equal(f.heap.diagnostics().heapAllocations,owners);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('computer chooses source win before block and animation returns to captured gopher',()=>{const f=fixture();f.s.field3c6c=11;f.board([0,0,2,1,1,2,2,2,2]);f.world.nextRandom=()=>100;f.api.update(f.actor);assert.equal(f.s.field4478,2);assert.equal(f.s.field3c6c,12);f.api.update(f.actor);f.api.update(f.actor);f.api.update(f.actor);assert.equal(f.s.field3c6c,4);assert.equal(f.calls.filter(c=>c.address===0x58a070).at(-1).a,f.s.field4280);assert.equal(f.s.field4464,1);});
test('player win delivers one prize and increments borrowed pet stats; repeated finish does not replay',()=>{const f=fixture(),pet=f.pet(),info=pet.execution.field4b64,data=new DataView(f.heap.bytes(info).buffer,f.heap.bytes(info).byteOffset);f.board([1,1,1,0,0,2,2,2,2]);f.s.field3c6c=4;f.api.update(f.actor);assert.equal(f.s.field3c6c,7);const owners=f.heap.diagnostics().heapAllocations;f.api.update(f.actor);assert.equal(f.calls.filter(c=>c.slot===0x308).length,1);assert.equal(data.getInt32(0x5bc5c,true),1);assert.equal(data.getInt32(0x5bc60,true),1);assert.equal(f.s.flag427c,1);f.api.update(f.actor);assert.equal(f.calls.filter(c=>c.slot===0x308).length,1);assert.equal(f.calls.filter(c=>c.slot===0x31c).length,1);assert.equal(f.heap.diagnostics().heapAllocations,owners);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('zero-pet input enters tie state and native query failure balances automatic ownership',()=>{const f=fixture();f.s.field3c6c=3;f.api.update(f.actor);assert.equal(f.s.field3c6c,8);const error={nativeCode:9},before=f.heap.diagnostics().heapAllocations;f.pet();const withPet=f.heap.diagnostics().heapAllocations;f.world.invokeNativePrairieDogGameplayVirtual=()=>{throw error;};assert.throws(()=>f.api.input(f.actor),e=>e===error);assert.equal(f.heap.diagnostics().heapAllocations,withPet);assert.equal(f.heap.stackDiagnostics().frames,0);assert.ok(withPet>before);});

test('sound events select their original automatic 20-byte output and ignore unknown events',()=>{
 const f=fixture(),buffers=[],offsets=[],original=f.world.invokeNativePrairieDogGameplayVirtual;f.world.invokeNativePrairieDogGameplayVirtual=(a,t,slot,...args)=>{if(slot===0x2a4)offsets.push(f.heap.bytes(args[0]).byteOffset-buffers.at(-1).byteOffset);return original(a,t,slot,...args);};f.world.getNativePrairieDogGameplayStackBytes=(_a,n)=>{const b=new Uint8Array(n);buffers.push(b);return b;};
 for(let i=0;i<6;i++)f.api.sound(f.actor,i);f.api.sound(f.actor,-1);f.api.sound(f.actor,6);
 const played=f.calls.filter(c=>c.slot===0x2a4);assert.deepEqual(played.map(c=>c.args.slice(1)),[12,14,10,1,13,2].map(n=>[n,0,100,0,0]));
 for(let i=0;i<6;i++){assert.equal(buffers[i].length,120);assert.equal(offsets[i],i*20);}
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('terminal vector cleanup differs for completed win, loss, and native failure',()=>{
 for(const mode of['win','loss','native-error']){
  const f=fixture();f.pet();const frames=[];f.world.getNativePrairieDogGameplayStackBytes=(_a,n)=>{const b=new Uint8Array(n);frames.push(b);return b;};
  const before=f.heap.diagnostics().heapAllocations,original=f.world.invokeNativePrairieDogGameplayVirtual,error={nativeCode:88};
  if(mode==='native-error')f.world.invokeNativePrairieDogGameplayVirtual=(a,t,slot,...args)=>{if(slot===0x308)throw error;return original(a,t,slot,...args);};
  if(mode==='native-error')assert.throws(()=>f.api.finish(f.actor,true),e=>e===error);else f.api.finish(f.actor,mode==='win');
  const pointer=new DataView(frames[0].buffer).getUint32(0,true);assert.equal(pointer===0,mode!=='win');
  assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
  assert.equal(f.s.flag4482,1);assert.equal(f.calls.filter(c=>c.slot===0x308).length,mode==='win'?1:0);
 }
});
test('final stop may delete the game while borrowed query vector still retires safely',()=>{
 const f=fixture();f.pet();f.s.flag4482=1;const original=f.world.invokeNativePrairieDogGameplayVirtual,before=f.heap.diagnostics().heapAllocations;
 f.world.invokeNativePrairieDogGameplayVirtual=(a,t,slot,...args)=>{if(slot===0x31c){f.world.freeNativePetConstruction(f.heap.owner(a));return;}return original(a,t,slot,...args);};
 f.api.finish(f.actor,true);assert.equal(f.heap.diagnostics().heapAllocations,before-1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('placement follows the returned point and excludes the rectangle right edge',()=>{
 const f=fixture(),pet=f.pet(),original=f.world.invokeNativePrairieDogGameplayVirtual;f.s.flag4481=1;f.s.flag4480=1;
 for(let i=0;i<9;i++)[0,0,20,20].forEach((n,k)=>f.d.setInt32(0x4494+i*16+k*4,n,true));
 f.world.invokeNativePrairieDogGameplayVirtual=(a,t,slot,...args)=>{if(a===pet&&slot===0x21c)return null;if(a===pet&&slot===0x34){args[0].field0=10;args[0].field4=10;return{field0:20,field4:10};}return original(a,t,slot,...args);};
 f.api.input(f.actor);assert.equal(f.s.field4474,-1);assert.equal(f.s.flag4481,0);assert.equal(f.s.flag4480,0);assert.deepEqual(f.board(),Array(9).fill(2));assert.equal(f.calls.filter(c=>c.slot===0x300).at(-1).args[0],5);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('default opening invokes canonical Grid and Gopher film behavior without direct-method overrides',()=>{
 const f=fixture(),groups=[];delete f.world.invokeNativePrairieDogChildMethod;
 for(const[k,offset]of[['gopher',0x4280],['grid',0x4314]]){const t=NATIVE_PRAIRIE_DOG_CHILD_TABLES[k],a=nativePrairieDogChildView(f.world.allocateNativePetConstruction(t.size),k);a.execution.field0=t.root;a.execution.field3c24={field114:{field90:0,field98:0}};f.s['field'+offset.toString(16)]=a;}
 f.world.getNativePrairieDogChildBehaviorStackBytes=(_a,n)=>new Uint8Array(n);f.world.resetNativePrairieDogChildFilm=()=>{};f.world.selectNativePrairieDogChildGroup=(_film,name)=>groups.push(name);f.world.getNativePrairieDogChildNamedBounds=(_film,out)=>Object.assign(out,{field0:1,field4:2,field8:3,fieldc:4});f.world.invokeNativePrairieDogChildVirtual=(_a,_t,slot)=>assert.ok([0x2c,0x1f8].includes(slot));
 f.api.opening(f.actor);assert.deepEqual(groups,['DrawGridanim','PDArriveanim']);assert.equal(f.s.field3c6c,1);assert.equal(f.s.flag4482,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('state update retains the pushed receiver until native starting-side overwrites that slot',()=>{
 const f=fixture(),frames=[],original=f.world.invokeNativePrairieDogGameplayVirtual;f.world.getNativePrairieDogGameplayStackBytes=(_a,n)=>{const b=new Uint8Array(n);frames.push(b);return b;};
 f.s.field3c6c=0;f.world.invokeNativePrairieDogGameplayVirtual=(a,t,slot,...args)=>{if(slot===0x2d8)assert.equal(f.heap.readPointer(frames[0],0),f.actor);return original(a,t,slot,...args);};f.api.update(f.actor);
 f.s.field3c6c=13;f.world.nextRandom=()=>1;f.api.update(f.actor);assert.equal(new DataView(frames.at(-1).buffer).getInt32(0,true),1);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('default pet midpoint bridge writes native output for placement without injected pet virtuals',()=>{
 const f=fixture(),pet=f.pet();delete f.world.invokeNativePrairieDogGameplayVirtual;f.s.flag4481=1;
 Object.assign(pet.execution,{field140:20,field144:20,field148:30,field14c:30,field3c38:null});
 for(let i=0;i<9;i++){const x=(i%3)*20,y=Math.trunc(i/3)*20;[x,y,x+20,y+20].forEach((n,k)=>f.d.setInt32(0x4494+i*16+k*4,n,true));}
 f.api.input(f.actor);assert.equal(f.s.field4474,4);assert.equal(f.board()[4],1);assert.equal(f.s.field3c6c,14);assert.equal(f.heap.stackDiagnostics().frames,0);
});
