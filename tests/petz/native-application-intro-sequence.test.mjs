import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeShellStorage,createNativeShellOptionsStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {initializeNativeApplicationRegistrationGlobals} from '../../web/petz/native-application-registration.js';
import {initializeNativeApplicationIntroGlobals,createNativeApplicationIntroSequence,NATIVE_INTRO_DIALOG} from '../../web/petz/native-application-intro-sequence.js';
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=n=>heap.registerStaticStorage(new Uint8Array(n)),shell=createNativeShellStorage(alloc(0x764)),options=createNativeShellOptionsStorage(alloc(0x18c)),events=[],module={},strings=new Map([[1000,'(c) 2002 Ubi Soft Entertainment, Inc.'],[1004,'50']]),world={...createNativeApplicationSplashCrt().hostServices};
 initializeNativeApplicationRegistrationGlobals(world,heap);initializeNativeApplicationIntroGlobals(world,heap);shell.field278=2;shell.field540={window:true};options.field5c=module;
 for(let id=1005;id<=1013;id++)strings.set(id,'40 41 50');
 Object.assign(world,{getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>options,getNativeApplicationIntroStackBytes:n=>new Uint8Array(n).fill(0xa5),loadStringA:(m,id,b,n)=>{events.push(['load',m,id]);assert.equal(n,256);const s=strings.get(id)??'';b.set(ansi(s));return s.length;},loadCursorA:(m,id)=>{events.push(['cursor',m,id]);return {cursor:true};},setCursor:cursor=>events.push(['setCursor',cursor]),findResourceA:(m,id,type)=>{events.push(['find',m,id,type]);return id===65535?null:{id};},dialogBoxParamA:(...args)=>{events.push(['dialog',...args]);return 10002;}});
 return{heap,shell,options,world,events,module,strings,api:createNativeApplicationIntroSequence(world,heap)};
}
test('hidden order page is left out of the Startup Screens sequence',()=>{
 const f=fixture();f.world.hideIntroOrderPage=true;
 const pages=[];
 f.world.dialogBoxParamA=(_module,id,_owner,_entry,flags)=>{pages.push([id,flags]);return flags&1?10002:10001;};
 assert.equal(f.api.run(2,1,0),10002);
 assert.deepEqual(pages.map(([id])=>id),[40,41]);
});
test('Startup Screens skips Great Gifts on Next and Previous and respects order-page visibility',()=>{
 for(const hidden of [false,true]){
  const f=fixture(),seen=[];
  f.world.hideIntroOrderPage=hidden;
  f.strings.set(1013,'2006 2007 50');
  const results=hidden?[10002]:[10001,10000,10002];
  f.world.dialogBoxParamA=(_module,id,_owner,_entry,flags)=>{seen.push([id,flags]);return results.shift();};
  assert.equal(f.api.run(2,1,0),10002);
  assert.deepEqual(seen,hidden?[[2006,3]]:[[2006,2],[50,8],[2006,2]]);
 }
});
test('all original mode/species branches select exact lists and low-byte flags',()=>{
 for(const species of[0,1,2])for(const mode of[0,1,2,3,4]){
  const f=fixture();f.shell.field278=species;assert.equal(f.api.run(mode,257,258),10002);
  const ids=f.events.filter(e=>e[0]==='load').map(e=>e[2]),base=species===0?1006:species===1?1005:1007;
  assert.deepEqual(ids,[1004,...(mode<=2?[base+[3,0,6][mode]]:[]),1000,...(mode>=3?[65535-65536]:[])]);
  const dialog=f.events.find(e=>e[0]==='dialog');assert.deepEqual(dialog,['dialog',f.module,mode<=2?40:50,f.shell.field540,NATIVE_INTRO_DIALOG,mode<=2?2:mode===3?10:14]);
  assert.equal(f.world.global658988,1);assert.equal(f.world.global658df8,2);assert.equal(f.shell.field550,0);assert.equal(f.options.field34,1);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('absent Intro owner and module return before platform calls; copyright mismatch preserves modal counters',()=>{
 for(const absentOwner of[true,false]){const f=fixture();if(absentOwner)f.world.getNativeApplicationGlobals=()=>null;else f.options.field5c=null;assert.equal(f.api.run(1,1,0),1);assert.deepEqual(f.events,[]);assert.equal(f.heap.stackDiagnostics().frames,0);}
 const f=fixture();f.strings.set(1000,'different');f.world.global6587ec=5;assert.equal(f.api.run(1,1,0),10001);assert.equal(f.options.field34,0);assert.equal(f.world.global6587ec,5);assert.equal(f.events.some(e=>e[0]==='dialog'),false);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('next/back/stay actions preserve native dialog order and test the following resource',()=>{
 const f=fixture(),results=[1,10000,10001,0,10002],seen=[];
 f.world.dialogBoxParamA=(...a)=>{seen.push(a);return results.shift();};assert.equal(f.api.run(1,1,0),10002);
 assert.deepEqual(seen.map(a=>[a[1],a[4]]),[[40,2],[41,0],[40,2],[41,0],[41,0]]);assert.equal(f.options.field34,5);
 assert.deepEqual(f.events.filter(e=>e[0]==='find').map(e=>e[2]),[41,50,41,50,50]);
});
test('missing next template/string marks the final page and special-page bit remains distinct',()=>{
 const f=fixture();f.strings.set(1007,'40');assert.equal(f.api.run(1,0,0),10002);assert.equal(f.events.find(e=>e[0]==='dialog')[5],3);
 const g=fixture();g.strings.set(1007,'50');assert.equal(g.api.run(1,0,0),10002);assert.equal(g.events.find(e=>e[0]==='dialog')[5],10);
});
test('resource callbacks may change the live next-page cell before string fallback',()=>{
 const f=fixture();let scratch;f.world.getNativeApplicationIntroStackBytes=n=>(scratch=new Uint8Array(n));f.world.findResourceA=()=>{new DataView(scratch.buffer).setInt32(0x1c,42,true);return null;};f.strings.set(42,'template alias');
 assert.equal(f.api.run(1,1,0),10002);assert.ok(f.events.some(e=>e[0]==='load'&&e[2]===42));assert.equal(f.events.find(e=>e[0]==='dialog')[5],2);
});
test('failed dialog uses numeric string alias and preserves module/parent captured before counter callback',()=>{
 const f=fixture(),seen=[];f.strings.set(40,'70001');f.world.dialogBoxParamA=(...a)=>{seen.push(a);return seen.length===1?-1:10002;};
 assert.equal(f.api.run(1,1,0),10002);assert.deepEqual(seen.map(a=>[a[1],a[4]]),[[40,2],[70001&65535,2]]);assert.equal(f.options.field34,2);
 for(const value of['','not an alias']){const g=fixture();g.strings.set(40,value);g.world.dialogBoxParamA=()=>-1;assert.equal(g.api.run(1,0,0),10001);assert.equal(g.shell.field550,0);assert.equal(g.heap.stackDiagnostics().frames,0);}
});
test('async modal suspension retains automatic storage and guard until the actual platform result arrives',async()=>{
 const f=fixture();let resolve,request;f.world.dialogBoxParamA=(...a)=>{request=a;return new Promise(r=>{resolve=r;});};
 const pending=f.api.runAsync(1,1,0);assert.equal(f.shell.field550,1);assert.equal(f.options.field34,1);assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(request[3],NATIVE_INTRO_DIALOG);
 await Promise.resolve();assert.equal(f.heap.stackDiagnostics().frames,1);resolve(10002);assert.equal(await pending,10002);assert.equal(f.shell.field550,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('native modal rejection releases the frame without inventing normal-exit stores; host rejection preserves prefix',async()=>{
 for(const native of[true,false]){const f=fixture(),error=Error('modal failure');if(native)error.nativeCode=9;f.world.dialogBoxParamA=async()=>{throw error;};await assert.rejects(f.api.runAsync(1,1,0),e=>e===error);assert.equal(f.shell.field550,1);assert.equal(f.options.field34,1);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}
});
test('ten-field decimal scans retain untouched native cells after partial/failed conversion and signed wrap',()=>{
 const scan=createNativeApplicationSplashCrt().hostServices.sscanf,outputs=Array.from({length:10},()=>new Uint8Array(4).fill(0xa5)),values=()=>outputs.map(b=>new DataView(b.buffer).getInt32(0,true)),format=ansi('%d %d %d %d %d %d %d %d %d %d');
 assert.equal(scan(ansi('  40\t-1 4294967297 x'),format,...outputs),3);assert.deepEqual(values().slice(0,4),[40,-1,1,-1515870811]);assert.equal(scan(ansi(' '),format,...outputs),-1);assert.equal(scan(ansi('x'),format,...outputs),0);assert.deepEqual(values().slice(0,4),[40,-1,1,-1515870811]);
});
