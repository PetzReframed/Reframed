import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {markNativePersistentRetirement} from '../../web/petz/native-persistent-retirement.js';
import {withNativeSavedToyReadIdentity} from '../../web/petz/native-saved-toy-read-identity.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeSpriteCarpet,nativeSpriteCarpetView} from '../../web/petz/native-sprite-carpet.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeCarpetStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)},owners=[],events=[],sprites=[];
 const allocate=n=>{const raw=world.allocateNativePetConstruction(n);owners.push(raw);return raw;};
 const actor=nativeSpriteCarpetView(allocate(0x3c84)),s=actor.execution;s.field0={carpet:true};s.field3c6c=5;s.field3c70=0;
 const bounds={field0:100,field4:100,field8:200,fieldc:200};actor.bounds=bounds;
 s.field3c24={field114:{field90:0,field98:0}};
 world.selectNativeCarpetGroup=(_film,name)=>events.push(['group',name]);
 world.enumerateNativeCarpetActors=(_area,out)=>{world.freeNativePetConstruction(out.field0);out.field0=world.allocateNativePetConstruction(Math.max(1,sprites.length*4));out.field4=sprites.length;out.field8=sprites.length;sprites.forEach((a,i)=>heap.writePointer(out.field0,i*4,a));};
 const child=(rectangle,toy=true)=>{const a=nativeSpriteCarpetView(allocate(0x3c84));a.execution.field0={child:true};a.bounds=rectangle;a.toy=toy;sprites.push(a);return a;};
 const dispatch=(a,t,slot,...args)=>{events.push([slot,a,...args]);if(world.dispatch)return world.dispatch(a,t,slot,...args);if(slot===0x28)return a.bounds;if(slot===0x20)return+a.toy;};
 const close=()=>{for(const raw of owners.reverse())world.freeNativePetConstruction(raw);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);};
 return{heap,world,actor,s,bounds,events,sprites,child,allocate,dispatch,close,api:createNativeSpriteCarpet(world,dispatch)};
}

test('carpet projection preserves native tail bytes and survives saved raw-pointer identity',()=>{
 const f=fixture(),slot=f.allocate(4),raw=f.heap.owner(f.actor);f.heap.writePointer(slot,0,raw);const read=f.heap.readPointer(slot,0);assert.equal(read.execution,f.s);assert.equal(nativeSpriteCarpetView(read),f.actor);assert.equal(f.heap.bytes(f.actor,0x3c74,1)[0],0xa5);f.close();
});
test('fixed hold point and drop start original animation while disabling pickup',()=>{
 const f=fixture(),out={};assert.equal(f.api.holdPoint(f.actor,out),out);assert.deepEqual(out,{field0:151,field4:93});f.s.flag3667=1;f.api.dropped(f.actor);assert.deepEqual(f.events,[['group','DroppedA']]);assert.equal(f.s.field3c6c,0);assert.equal(f.s.flag3667,0);f.close();
});
test('unrolled carpet handles its click without inherited pickup and rolls before becoming grabbable',()=>{
 const f=fixture();let base=0;f.s.field3c6c=1;f.world.wasNativeCarpetClicked=()=>0;f.api.runClicks(f.actor,()=>base++);assert.equal(base,0);f.world.wasNativeCarpetClicked=()=>1;f.api.runClicks(f.actor,()=>base++);assert.equal(f.s.field3c6c,2);assert.deepEqual(f.events,[['group','Roll']]);f.api.runClicks(f.actor,()=>base++);assert.equal(base,1);f.close();
});
test('Host update waits for inherited suspension and queued animation before completing roll or float',()=>{
 const f=fixture();f.s.field3c6c=2;f.s.flag3667=0;f.s.field3b6c=-50000;f.s.field3c24.field114.field90=1;
 const task=f.api.runUpdateTask(f.actor,function*(){yield 'pending';});assert.equal(task.next().value,'pending');assert.equal(f.events.length,0);assert.equal(task.next().done,true);assert.equal(f.s.field3c6c,2);assert.deepEqual(f.events.map(e=>e[0]),[0x1f8]);
 f.s.field3c24.field114.field90=0;f.api.runUpdate(f.actor,()=>{});assert.equal(f.s.field3c6c,5);assert.equal(f.s.flag3667,1);assert.equal(f.s.field3b6c,0);assert.deepEqual(f.events.slice(-2).map(e=>e[0]),[0x4c,0x1f8]);
 f.s.field3c6c=4;f.api.runUpdate(f.actor,()=>{});assert.equal(f.s.field3c6c,1);assert.deepEqual(f.events.slice(-2).map(e=>e.slice(0,2)),[['group','Float'],[0x1f8,f.actor]]);f.close();
});
test('Genie floating requires unrolled state and rejects any overlapping actor but permits edge contact',()=>{
 for(const[rectangle,expected]of[[{field0:199,field4:100,field8:201,fieldc:110},0],[{field0:200,field4:100,field8:220,fieldc:110},1],[{field0:50,field4:200,field8:110,fieldc:220},1]]){
  const f=fixture();f.sprites.push(f.actor);f.child(rectangle,false);assert.equal(f.api.floatCarpet(f.actor),0);assert.equal(f.events.length,0);f.s.field3c6c=1;assert.equal(f.api.floatCarpet(f.actor),expected);assert.equal(f.s.field3c6c,expected?4:1);f.close();
 }
});
test('floating stops inspecting later actors after an obstruction and frees borrowed vector on native failure',()=>{
 const f=fixture();f.s.field3c6c=1;const first=f.child(f.bounds),second=f.child(f.bounds);f.world.dispatch=(a,_t,slot)=>{assert.notEqual(a,second);if(slot===0x28)return a.bounds;};assert.equal(f.api.floatCarpet(f.actor),0);
 const error=Object.assign(Error('native rectangle'),{nativeCode:7});f.world.dispatch=(a,_t,slot)=>{if(a===first)throw error;if(slot===0x28)return a.bounds;};assert.throws(()=>f.api.floatCarpet(f.actor),e=>e===error);f.close();
});
test('unroll overlap collection finishes before callbacks and notifies only overlapping toys',()=>{
 const f=fixture(),a=f.child(f.bounds),b=f.child({...f.bounds,field0:101});f.child(f.bounds,false);f.child({field0:200,field4:100,field8:300,fieldc:200});let started=false;
 f.world.dispatch=(target,_t,slot)=>{if(slot===0x28){assert.equal(started,false);return target.bounds;}if(slot===0x20)return+target.toy;if(slot===0x274){started=true;if(target===a)b.bounds={field0:999,field4:999,field8:1000,fieldc:1000};}};
 f.api.affectOverlapping(f.actor,f.bounds);assert.deepEqual(f.events.filter(e=>e[0]===0x274).map(e=>[e[1],e[2]]),[[a,0],[b,0]]);f.close();
});
test('native SetUsed failure unwinds both automatic scope and selected pointer vector',()=>{
 const f=fixture();f.child(f.bounds);const error=Object.assign(Error('SetUsed failed'),{nativeCode:4});f.world.dispatch=(a,_t,slot)=>{if(slot===0x20)return 1;if(slot===0x28)return a.bounds;if(slot===0x274)throw error;};assert.throws(()=>f.api.affectOverlapping(f.actor,f.bounds),e=>e===error);f.close();
});
function carpetFilm(f){
 const rows=entries=>{const bytes=new Uint8Array(entries.length*24),data=new DataView(bytes.buffer);entries.forEach(([x,y,w,h],i)=>{data.setInt16(i*24,x,true);data.setInt16(i*24+2,y,true);data.setUint16(i*24+8,h,true);data.setUint16(i*24+10,w,true);});return bytes;};
 f.s.field3c24={fieldc:1,field112:2,field114:{field90:0,field98:0},field148:{field88:2,field84:[{field10:'Unroll',field14:0,field1c:2,field18:rows([[0,0,120,130],[-40,-20,220,180]])},{field10:'RestingA',field14:2,field1c:1,field18:rows([[10,20,100,100]])}]}};
 f.s.field3b64={host:true};f.world.castNativeCarpetArea=()=>({field0:{area:true}});
}
test('placement translates the final Unroll frame and queries both upper corners before affecting toys',()=>{
 const f=fixture();carpetFilm(f);const points=[];f.world.getNativeCarpetSurface=(_a,_t,p)=>{assert.equal(f.heap.stackDiagnostics().bytes,88);points.push([p.field0,p.field4]);return 0;};const toy=f.child({field0:50,field4:60,field8:60,fieldc:70});f.api.unroll(f.actor);assert.deepEqual(points,[[50,60],[270,60]]);assert.equal(f.s.field3c6c,1);assert.equal(f.s.field3b6c,-50000);assert.equal(f.s.flag3b78,1);assert.deepEqual(f.events.filter(e=>e[0]==='group'),[['group','Unroll']]);assert.deepEqual(f.events.filter(e=>e[0]===0x274).map(e=>e[1]),[toy]);f.close();
});
test('invalid surface13 or14 at either upper corner retains rolled pickup state without querying toys',()=>{
 for(const[types,count]of[[[13],1],[[14],1],[[0,13],2],[[0,14],2]]){const f=fixture();carpetFilm(f);f.s.flag3667=0;let calls=0;f.world.getNativeCarpetSurface=()=>types[calls++];f.world.enumerateNativeCarpetActors=()=>{throw Error('must not enumerate rejected placement');};f.api.unroll(f.actor);assert.equal(calls,count);assert.equal(f.s.field3c6c,5);assert.equal(f.s.flag3667,1);assert.deepEqual(f.events.filter(e=>e[0]==='group'),[['group','RestingA']]);f.close();}
});
test('carpet option is read on every InitToy and traits use captured RNG and roots',()=>{
 const f=fixture();f.world.sprintf=createNativeApplicationSplashCrt(f.world).hostServices.sprintf;f.s.field3694=65535;f.heap.bytes(f.actor,0x3696,12).set(new TextEncoder().encode('Blue Carpet\0')); let reads=0;
 f.world.readNativeCarpetOption=(_store,key,data,size,category,flag)=>{assert.equal(new TextDecoder().decode(key).split('\0')[0],"Blue Carpet -1's rolled");assert.deepEqual([size,category,flag],[4,3,0]);new DataView(data.buffer,data.byteOffset,4).setInt32(0,2,true);reads++;};
 f.api.properties(f.actor,0,null,5);assert.equal(reads,1);assert.equal(f.s.field3c6c,1);assert.equal(f.s.field3b6c,-50000);assert.equal(f.events.length,0);
 const roots=[];let n=0;f.world.nextRandom=()=>{roots.push(f.s.field0);f.s.field0={changed:++n};f.world.nextRandom=()=>{throw Error('RNG reloaded');};return n*4;};const captured=[];f.world.dispatch=(_a,t,slot,index,value)=>{if(slot===0x190){captured.push(t);}};f.api.properties(f.actor,1,null,5);assert.equal(reads,2);assert.deepEqual(f.events.map(e=>e.slice(2)),[[2,68],[6,5],[24,50],[8,100],[9,51],[10,92]]);assert.deepEqual(captured.slice(4),roots);f.close();
});

test('restored carpet reads saved identity while keeping the live ID',()=>{const f=fixture();f.s.field3694=133;f.heap.bytes(f.actor,0x3696).set(Buffer.from('Live Carpet\0'));const keys=[];f.world.sprintf=createNativeApplicationSplashCrt().hostServices.sprintf;f.world.readNativeCarpetOption=(_o,key,d)=>{keys.push(Buffer.from(key.subarray(0,key.indexOf(0))).toString('latin1'));new DataView(d.buffer,d.byteOffset,4).setInt32(0,2,true);return 1;};withNativeSavedToyReadIdentity(f.actor,{name:'Saved Carpet',id:131},()=>f.api.baseProperties(f.actor));assert.deepEqual(keys,["Saved Carpet 131's rolled"]);assert.equal(f.s.field3c70,2);assert.equal(f.s.field3694,133);f.api.baseProperties(f.actor);assert.equal(keys[1],"Live Carpet 133's rolled");f.close();});

test('persistent retirement writes rolled state before base without overriding save exclusion',()=>{for(const marked of[false,true])for(const excluded of[false,true]){const f=fixture(),seen=[],shell={flag2c:1,flag2d:0,field30:1};f.s.field130={field4:0x3c78-0x130};Object.defineProperty(f.s,'field3c78',{value:createNativeHeapRecordViews(f.heap,f.actor).record(0x3c78,12),configurable:true});f.s.field3694=133;f.s.field39a8=excluded?0x200:0;f.s.flag366a=1;f.s.field3c6c=5;f.heap.bytes(f.actor,0x3696).set(Buffer.from('Carpet\0'));Object.assign(f.world,createNativeApplicationSplashCrt().hostServices);f.world.getShlGlobals=()=>shell;f.world.getNativeShellGlobalStorage=()=>({global668a84:{flag10:0}});f.world.writeNativeCarpetOption=(_o,k,b)=>seen.push(['write',Buffer.from(k).toString().split('\0')[0],new DataView(b.buffer,b.byteOffset,4).getInt32(0,true)]);f.world.removeNativeCarpetOption=(_o,k)=>seen.push(['remove',Buffer.from(k).toString().split('\0')[0]]);if(marked)markNativePersistentRetirement(f.actor);f.api.destroy(f.actor,()=>seen.push(['base']));assert.deepEqual(seen,[...(excluded?[]:marked?[["write","Carpet 133's rolled",1]]:[["remove","Carpet 133's rolled"]]),['base']]);assert.equal(shell.flag2d,0);f.close();}});
