import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeTumbleweed,nativeTumbleweedView,nativeTumbleweedFilmTables,isNativeTumbleweedFilmTable,NATIVE_TUMBLEWEED_SHA256} from '../../web/petz/native-tumbleweed.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),module={container:'Toyz/Tumbleweedz.toy',sha256:NATIVE_TUMBLEWEED_SHA256},world={...heap.hostServices,...createNativeApplicationSplashCrt().hostServices,getNativeTumbleweedStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)},actor=nativeTumbleweedView(createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3c7c),'alpo')),s=actor.execution,calls=[],groups=[],rect={field0:10,field4:20,field8:30,fieldc:40},shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));
 Object.assign(shell.field2ac,{left:0,top:0,right:100,bottom:100});
 s.field0={module};s.field3c60=null;s.field3c24={field114:{field90:0,field98:0}};const bytes=heap.bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),chances=[];world.getShlGlobals=()=>shell;world.nextRandom=()=>0;world.selectNativeTumbleweedGroup=(film,name)=>groups.push(name);
 const dispatch=(a,t,slot,...args)=>{assert.equal(a,actor);calls.push({t,slot,args});if(slot===0x21c)return null;if(slot===0x28)return rect;if(slot===0x2b8){assert.ok(chances.length,'unexpected chance');return chances.shift();}if(slot===0x280)data.setFloat64(0x3bd0,args[0],true);if(slot===0x288)data.setFloat64(0x3bd8,args[0],true);};
 return{heap,world,module,actor,s,calls,groups,rect,shell,data,chances,dispatch,api:()=>createNativeTumbleweed(world,dispatch),run:()=>createNativeTumbleweed(world,dispatch).runUpdate(actor,()=>calls.push({slot:'base'}))};
}
test('constructor disables interaction/save flags; restored properties still choose direction and mark3c6c',()=>{
 const f=fixture();for(const n of[0x365d,0x365c,0x365e,0x3660,0x3663,0x366a])f.s['flag'+n.toString(16)]=1;f.api().tail(f.actor);assert.equal(f.s.flag366a,0);assert.equal(f.s.flag365d,0);
 f.world.nextRandom=()=>12;f.api().properties(f.actor,0);assert.equal(f.calls.length,0);assert.equal(f.s.field3c68,1);assert.equal(f.s.flag3c6c,1);
 let draw=0;f.world.nextRandom=()=>++draw*4;f.api().properties(f.actor,1);assert.deepEqual(f.calls.map(c=>c.args),[[2,73],[6,9],[7,12],[8,100],[9,16],[10,20],[26,17],[27,93]]);assert.equal(draw,4);assert.equal(f.s.field3c68,0);
});
test('rolling start selects actual direction, speed12..19, primary sound and optional extra sound',()=>{
 for(const left of[0,1]){const f=fixture();f.chances.push(left,1);const draws=[28,16,4];f.world.nextRandom=()=>draws.shift();f.api().startRolling(f.actor);assert.equal(f.s.flag3669,0);assert.equal(f.s.field3c68,left);assert.deepEqual(f.groups,[left?'RollingLeft':'RollingRight']);assert.equal(f.data.getFloat64(0x3bd8,true),left?Math.PI:0);assert.equal(f.data.getFloat64(0x3bd0,true),19);assert.deepEqual(f.calls.filter(c=>c.slot===0x2a4).map(c=>c.args.slice(1)),[[4,0,100,0,0],[6,0,100,0,0]]);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('stationary chance waits for finished film; x87 unordered speed takes the same start branch as zero',()=>{
 for(const speed of[0,NaN,1]){const f=fixture();f.s.flag3669=1;f.data.setFloat64(0x3bd0,speed,true);f.chances.push(1);if(speed===0||Number.isNaN(speed))f.chances.push(0,0);f.run();assert.equal(f.groups.length,speed===1?0:1);assert.equal(f.calls.at(-1).slot,0x1f8);assert.equal(f.heap.stackDiagnostics().frames,0);}
 const f=fixture();f.s.flag3669=1;f.s.field3c24.field114.field90=1;f.run();assert.equal(f.calls.filter(c=>c.slot===0x2b8).length,0);
});
test('nonphysical rolling moves before viewport check, repeats group on50 percent and becomes physical otherwise',()=>{
 for(const repeat of[0,1]){const f=fixture();f.s.flag3669=0;f.s.field3c68=1;f.data.setFloat64(0x3bd0,17,true);f.data.setFloat64(0x3bd8,Math.PI,true);f.chances.push(repeat);f.run();assert.deepEqual(f.calls.map(c=>c.slot),[0x21c,'base',0x2c8,0x28,0x2b8,...(repeat?[0x2a4]:[]),0x1f8]);assert.deepEqual(f.calls.find(c=>c.slot===0x2c8).args,[17,Math.PI]);assert.equal(f.s.flag3669,repeat?0:1);assert.deepEqual(f.groups,repeat?['RollingLeft']:[]);}
});
test('edge-touch outside viewport uses20 percent native removal and still executes final1f8',()=>{
 const f=fixture();f.s.flag3669=0;f.rect.field0=100;f.chances.push(1);f.run();assert.equal(f.s.flag3669,1);assert.deepEqual(f.calls.slice(-3).map(c=>[c.slot,...c.args]),[[0x2b8,20],[0x6c,1],[0x1f8]]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('holding restores physics before base update; no fabricated finish when base continuation is pending',()=>{
 const f=fixture(),events=[];let resume;const api=createNativeTumbleweed(f.world,(a,t,slot,...args)=>slot===0x21c?{}:f.dispatch(a,t,slot,...args));const task=api.runUpdateTask(f.actor,function*(){events.push(f.s.flag3669);yield{kind:'test-boundary'};f.s.field3c24.field114.field90=1;});
 assert.deepEqual(task.next().value,{kind:'test-boundary'});assert.deepEqual(events,[1]);assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(task.next().done,true);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.calls.at(-1).slot,0x1f8);
});
test('Foley0/1/4 draws three sounds without a surface sound and captures root before rand',()=>{
 for(const event of[0,1,4]){const f=fixture(),initial=f.s.field0;f.world.nextRandom=()=>{f.s.field0={};return 8;};f.api().foley(f.actor,event,-1);assert.deepEqual(f.calls.map(c=>c.slot),[0x2a4]);assert.equal(f.calls[0].t,initial);assert.equal(f.calls[0].args[1],2);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('resources load only main film, then sounds and banner with original formats and owned module tables',()=>{
 const f=fixture(),trace=[],text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));f.s.field4=null;f.world.global663324=[{}];f.world.loadNativeStarterToyString=(_m,id,out,n)=>{assert.equal(id,1002);assert.equal(n,256);out.set(new TextEncoder().encode('Ball_T2\0'));};
 f.world.constructNativePetz5Filmstrip=(raw,lib)=>{assert.equal(lib,null);return raw;};f.world.loadNativePetz5Filmstrip=(film,path)=>trace.push(['film',text(path)]);f.world.loadNativeStarterToySounds=(_a,path)=>{trace.push(['sounds',text(path)]);assert.equal(f.s.field3b6c,-50000);};f.world.loadNativeStarterToyBanner=(_a,_m,_t,path)=>trace.push(['banner',text(path)]);
 f.api().resources(f.actor);assert.deepEqual(trace,[['film','\\Art\\Sprites\\Toyz\\Ball_T2\\Ball_T2.spr'],['sounds','\\Art\\Sprites\\Toyz\\Ball_T2\\Sounds_Ball_T2.txt'],['banner','\\Art\\Sprites\\Toyz\\Ball_T2\\BEvent_Ball_T2.txt']]);assert.equal(f.s.field3c60,null);assert.equal(f.s.field3c24.field112,0);assert.ok(isNativeTumbleweedFilmTable(f.s.field3c24.field0));assert.equal(isNativeTumbleweedFilmTable({...f.s.field3c24.field0}),false);assert.throws(()=>nativeTumbleweedFilmTables({...f.module,sha256:'bad'}),/original module/);assert.equal(f.heap.stackDiagnostics().frames,0);
});


test('rolling keeps captured CRT callback but reloads root before each later random draw',()=>{
 const f=fixture(),roots=[f.s.field0,{},{},{}];let n=0;
 f.chances.push(0,1);f.world.nextRandom=()=>{const i=n++;f.s.field0=roots[i+1];f.world.nextRandom=()=>{throw Error('must retain captured rand');};return 4*(i+1);};
 f.api().startRolling(f.actor);const calls=f.calls.filter(c=>[0x280,0x2a4].includes(c.slot));
 assert.equal(n,3);assert.deepEqual(calls.map(c=>c.t),roots.slice(0,3));assert.deepEqual(calls.map(c=>c.slot===0x280?c.args[0]:c.args[1]),[13,2,6]);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('film construction native exception frees pending allocation before retiring automatic frame',()=>{
 const f=fixture(),error=Object.assign(Error('film ctor'),{nativeCode:5}),freed=[];let pending;
 f.s.field4=null;f.world.global663324=[{}];f.world.loadNativeStarterToyString=(_m,_id,out)=>out.set(new TextEncoder().encode('Ball_T2\0'));
 const free=f.world.freeNativePetConstruction;f.world.freeNativePetConstruction=p=>{assert.equal(f.heap.stackDiagnostics().frames,1);freed.push(p);return free(p);};
 f.world.constructNativePetz5Filmstrip=p=>{pending=p;throw error;};const previous=f.s.field3c24,before=f.heap.diagnostics().heapAllocations;
 assert.throws(()=>f.api().resources(f.actor),e=>e===error);assert.deepEqual(freed,[pending]);assert.equal(f.s.field3c24,previous);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
});

for(const left of[0,-90,160])test(`canonical Shell viewport controls rolling continuation and retirement at left ${left}`,()=>{
 for(const direction of[0,1])for(const chance of[0,1])for(const [bounds,inside]of [[[left+10,20,left+30,40],true],[[left-10,20,left+1,40],true],[[left-10,20,left,40],false],[[left+100,20,left+110,40],false],[[left+10,-10,left+30,0],false],[[left+10,100,left+30,110],false]]){
  const f=fixture(),shell=createNativeShellStorage(f.heap.registerStaticStorage(new Uint8Array(0x764)));
  shell.field2ac.left=left;shell.field2ac.top=0;shell.field2ac.right=left+100;shell.field2ac.bottom=100;f.world.getShlGlobals=()=>shell;
  Object.assign(f.rect,Object.fromEntries(['field0','field4','field8','fieldc'].map((k,i)=>[k,bounds[i]])));
  f.s.flag3669=0;f.s.field3c68=direction;f.chances.push(chance);let draws=0;f.world.nextRandom=()=>{draws++;return 8;};f.run();
  assert.deepEqual(f.calls.filter(c=>c.slot===0x2b8).map(c=>c.args[0]),[inside?50:20]);
  assert.equal(f.calls.filter(c=>c.slot===0x6c).length,!inside&&chance?1:0);assert.deepEqual(f.groups,inside&&chance?[direction?'RollingLeft':'RollingRight']:[]);assert.equal(draws,inside&&chance?1:0);assert.equal(f.s.flag3669,inside&&chance?0:1);
  assert.deepEqual(f.calls.slice(0,4).map(c=>c.slot),[0x21c,'base',0x2c8,0x28]);assert.equal(f.calls.at(-1).slot,0x1f8);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});
