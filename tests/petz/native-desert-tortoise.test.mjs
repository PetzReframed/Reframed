import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeOberonStorage} from '../../web/petz/native-oberon-construction.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createNativeDesertTortoise,nativeDesertTortoiseView,NATIVE_DESERT_TORTOISE_SHA256,NATIVE_TORTOISE_ANGLES,isNativeDesertTortoiseFilmTable} from '../../web/petz/native-desert-tortoise.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,...createNativeApplicationSplashCrt().hostServices,getNativeDesertTortoiseStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)},module={container:'Toyz/Desert Tortoise.toy',sha256:NATIVE_DESERT_TORTOISE_SHA256},actor=nativeDesertTortoiseView(createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3c94),'alpo')),s=actor.execution,calls=[],groups=[],chances=[],reset=[],rect={field0:10,field4:20,field8:30,fieldc:40},shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764))),bytes=heap.bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 Object.assign(shell.field2ac,{left:0,top:0,right:100,bottom:100});shell.field2f8=1000;shell.field2fc=1000;
 const film=name=>{const descriptor=new Uint8Array(24),d=new DataView(descriptor.buffer);d.setUint16(8,20,true);d.setUint16(10,20,true);return{fieldc:1,field112:0,field114:{field90:0,field98:0},field148:{field88:1,field84:[{field14:0,field1c:1,field18:descriptor}]},name};};
 s.field0={module};s.field3c80=film('left');s.field3c84=film('right');s.field3c24=s.field3c80;s.field3c60=null;world.global66a810=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));const area=heap.registerStaticStorage(new Uint8Array(0x118)),areaView=createNativeHeapRecordViews(heap,area);areaView.pointers.add(0x110);const scene=areaView.record(0,0x118);scene.field110=null;scene.field114=0;world.global66a810.field4.fieldc=scene;world.getShlGlobals=()=>shell;world.nextRandom=()=>0;world.selectNativeTortoiseGroup=(f,n)=>groups.push(n);world.resetNativeTortoiseFilm=(f,n)=>{assert.equal(n,0);reset.push(f);};
 const dispatch=(a,t,slot,...args)=>{assert.equal(a,actor);calls.push({t,slot,args});if(slot===0x28)return rect;if(slot===0x21c)return null;if(slot===0x2b8){assert.ok(chances.length,'unexpected chance');return chances.shift();}if(slot===0x280)data.setFloat64(0x3bd0,args[0],true);if(slot===0x288)data.setFloat64(0x3bd8,args[0],true);};
 return{heap,world,module,actor,s,calls,groups,chances,reset,rect,shell,data,dispatch,api:()=>createNativeDesertTortoise(world,dispatch),run:()=>createNativeDesertTortoise(world,dispatch).runUpdate(actor,()=>calls.push({slot:'base'}))};
}
test('constructor and properties retain exact first/restore RNG and module fields',()=>{const f=fixture();f.world.nextRandom=()=>76;f.api().tail(f.actor);assert.equal(f.s.field3c68,39);assert.equal(f.s.field3c6c,5);assert.equal(f.s.flag3664,1);assert.equal(f.s.flag365d,0);assert.equal(f.data.getFloat64(0x3c78,true),0);let n=0;f.world.nextRandom=()=>++n*4;f.api().properties(f.actor,0);assert.equal(n,0);f.api().properties(f.actor,1);assert.deepEqual(f.calls.map(c=>c.args),[[2,69],[6,9],[7,12],[8,100],[9,36],[10,32],[19,23]]);});
test('all native state branches use actual groups and chance ordering',()=>{
 for(const [state,draws,expected,next]of[[1,[],'Walk',2],[2,[1],'WalkToStand',4],[2,[0,0],'Walk',2],[2,[0,1],'In',0],[3,[1],'Look',3],[3,[0,1],'ToWalk',1],[3,[0,0,1],'In',0],[3,[0,0,0],'Stand',3],[4,[],'Stand',5],[5,[1],'Look',3],[5,[0,1],'ToWalk',1],[5,[0,0,1],'In',0],[5,[0,0,0],'Stand',5]]){const f=fixture();f.s.field3c6c=state;f.chances.push(...draws);f.api().changeState(f.actor);assert.deepEqual(f.groups,[expected],[state,draws]);assert.equal(f.s.field3c6c,next);assert.equal(f.chances.length,0);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('hiding countdown and post-drop recovery preserve holding and ground-contact gates',()=>{
 const f=fixture();f.s.field3c6c=0;f.s.field3c68=0;f.api().changeState(f.actor);assert.equal(f.s.field3c68,-1);assert.deepEqual(f.groups,[]);f.api().changeState(f.actor);assert.deepEqual(f.groups,['Out']);assert.equal(f.s.field3c6c,5);
 for(const [speed,contact,expected]of[[0,1,0],[NaN,1,0],[0,0,6],[1,1,6]]){const f=fixture();f.s.field3c6c=6;f.s.flag3669=1;f.s.field3c10=contact;f.data.setFloat64(0x3bd0,speed,true);f.api().changeState(f.actor);assert.equal(f.s.field3c6c,expected);assert.equal(f.s.flag3669,expected===0?0:1);}
});
test('outside viewport reverses direction, but below-bottom deletion still continues native state handling',()=>{
 const f=fixture();f.s.field3c6c=7;f.data.setFloat64(0x3c78,NATIVE_TORTOISE_ANGLES.left,true);f.rect.field0=100;f.api().changeState(f.actor);assert.equal(f.data.getFloat64(0x3c78,true),NATIVE_TORTOISE_ANGLES.right);assert.equal(f.s.field3c24,f.s.field3c84);
 f.rect.field4=101;f.api().changeState(f.actor);assert.ok(f.calls.some(c=>c.slot===0x6c&&c.args[0]===1));assert.equal(f.reset.length,2);
});
test('real scene query filters unavailable actors and overlapping pet hides the tortoise with balanced owners',()=>{
 for(const unavailable of[0,1]){const f=fixture(),pet=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x5bc14),'alpo');pet.execution.field0={address:0x5b7e28};pet.execution.flag1c8=unavailable;[pet.execution.field140,pet.execution.field144,pet.execution.field148,pet.execution.field14c]=[15,25,35,45];const scene=f.world.global66a810.field4.fieldc,rows=f.heap.registerStaticStorage(new Uint8Array(4));f.heap.writePointer(rows,0,pet);scene.field110=rows;scene.field114=1;f.s.field3c6c=2;f.s.field3c24.field114.field90=2;const before=f.heap.diagnostics().heapAllocations;f.run();assert.equal(f.s.field3c6c,unavailable?2:0);assert.deepEqual(f.groups,unavailable?[]:['In']);assert.equal(f.calls.at(-1).slot,0x1f8);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,before);}
});
test('walking sets speed and direction only after ordinary base update and completed-state transition',()=>{const f=fixture();f.s.field3c6c=1;f.data.setFloat64(0x3c78,NATIVE_TORTOISE_ANGLES.left,true);f.run();assert.equal(f.calls[0].slot,'base');assert.equal(f.s.field3c6c,2);assert.deepEqual(f.calls.filter(c=>[0x280,0x288,0x2c8].includes(c.slot)).map(c=>[c.slot,...c.args]),[[0x280,1],[0x288,NATIVE_TORTOISE_ANGLES.left],[0x2c8,1,NATIVE_TORTOISE_ANGLES.left]]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('native base failure frees pending snapshot vector; pending continuation retains its frame',()=>{
 const f=fixture(),before=f.heap.diagnostics().heapAllocations,error=Object.assign(Error('base'),{nativeCode:7});assert.throws(()=>f.api().runUpdate(f.actor,()=>{throw error;}),e=>e===error);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
 const task=f.api().runUpdateTask(f.actor,function*(){yield{kind:'test-boundary'};f.s.field3c6c=7;});assert.equal(task.next().done,false);assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(task.next().done,true);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,before);
});
test('two directional strips retain native initial-selection-before-random-heading order',()=>{const f=fixture(),trace=[],text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));f.s.field4=null;f.world.global663324=[{}];f.world.loadNativeStarterToyString=(_m,_id,out)=>out.set(new TextEncoder().encode('Tort_X1\0'));f.world.constructNativePetz5Filmstrip=r=>r;f.world.loadNativePetz5Filmstrip=(_f,p)=>trace.push(text(p));f.world.loadNativeStarterToySounds=(_a,p)=>trace.push(text(p));f.world.loadNativeStarterToyBanner=(_a,_m,_t,p)=>trace.push(text(p));f.chances.push(1);f.api().resources(f.actor);
 assert.deepEqual(trace,['\\Art\\Sprites\\Toyz\\Tort_X1\\Tort_X1.spr','\\Art\\Sprites\\Toyz\\Tort_X1\\Tort_X1_Right.spr','\\Art\\Sprites\\Toyz\\Tort_X1\\Sounds_Tort_X1.txt','\\Art\\Sprites\\Toyz\\Tort_X1\\BEvent_Tort_X1.txt']);assert.equal(f.s.field3c24,f.s.field3c84);assert.equal(f.data.getFloat64(0x3c78,true),NATIVE_TORTOISE_ANGLES.left);assert.equal(f.s.flag3669,0);assert.ok(isNativeDesertTortoiseFilmTable(f.s.field3c80.field0));assert.equal(isNativeDesertTortoiseFilmTable({...f.s.field3c80.field0}),false);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('owned directional films detach main alias before destruction; native failure still destroys base',()=>{
 for(const failing of[false,true]){const f=fixture(),root={},host={},member={},head={},destroyed=[],error=Object.assign(Error('film'),{nativeCode:7});f.s.field130={field4:0x3b58};Object.defineProperty(f.s,'field3c88',{value:{field0:null},configurable:true});let base=0;f.world.destroyNativeTortoiseFilm=(film)=>{assert.equal(f.s.field3c24,null);destroyed.push(film.name);if(failing)throw error;};const run=()=>f.api().destroy(f.actor,{root,host,member,head},()=>{base++;assert.equal(f.heap.stackDiagnostics().frames,1);});if(failing)assert.throws(run,e=>e===error);else run();assert.equal(base,1);assert.deepEqual(destroyed,failing?['left']:['left','right']);assert.equal(f.heap.stackDiagnostics().frames,0);}
});


test('direct and Host hiding reload Reset after speed callback; state change keeps its captured Reset',()=>{
 for(const mode of['direct','mouse','state']){
  const f=fixture(),trace=[];f.s.field3c6c=2;f.shell.field2f8=15;f.shell.field2fc=25;f.world.wasNativeTortoiseClicked=()=>1;
  f.world.resetNativeTortoiseFilm=()=>trace.push('initial');
  const api=createNativeDesertTortoise(f.world,(a,t,slot,...args)=>{const result=f.dispatch(a,t,slot,...args);if(slot===0x280)f.world.resetNativeTortoiseFilm=()=>trace.push('replacement');return result;});
  if(mode==='direct')api.hide(f.actor);else if(mode==='mouse')api.runUpdate(f.actor,()=>{});else{f.chances.push(0,1);api.changeState(f.actor);}
  assert.deepEqual(trace,mode==='state'?['initial','initial']:['replacement'],mode);
  assert.equal(f.s.field3c6c,0);assert.deepEqual(f.groups,['In']);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('native Host unwind clears automatic vector pointer after free; normal inline cleanup retains token',()=>{
 for(const failing of[false,true]){
  const f=fixture(),error=Object.assign(Error('native base'),{nativeCode:7});let frameBytes,atFree;
  f.s.field3c6c=7;f.world.getNativeDesertTortoiseStackBytes=(_a,n)=>{const bytes=new Uint8Array(n);frameBytes??=bytes;return bytes;};
  const free=f.world.freeNativePetConstruction;f.world.freeNativePetConstruction=p=>{atFree=new DataView(frameBytes.buffer).getUint32(4,true);return free(p);};
  const before=f.heap.diagnostics().heapAllocations;
  const run=()=>f.api().runUpdate(f.actor,()=>{if(failing)throw error;});if(failing)assert.throws(run,e=>e===error);else run();
  assert.ok(atFree>0);assert.equal(new DataView(frameBytes.buffer).getUint32(4,true),failing?0:atFree);
  assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});


test('second film failure frees only unconstructed allocation; published films remain owned on load failure',()=>{
 for(const stage of['construct','load']){
  const f=fixture(),error=Object.assign(Error(stage),{nativeCode:9}),pending=[],freed=[];let constructed=0,loaded=0;
  f.s.field4=null;f.world.global663324=[{}];f.world.loadNativeStarterToyString=(_m,_id,out)=>out.set(new TextEncoder().encode('Tort_X1\0'));
  const allocate=f.world.allocateNativePetConstruction,free=f.world.freeNativePetConstruction;
  f.world.allocateNativePetConstruction=n=>{const p=allocate(n);pending.push(p);return p;};
  f.world.freeNativePetConstruction=p=>{freed.push(p);return free(p);};
  f.world.constructNativePetz5Filmstrip=r=>{if(++constructed===2&&stage==='construct')throw error;return r;};
  f.world.loadNativePetz5Filmstrip=()=>{if(++loaded===2&&stage==='load')throw error;};
  assert.throws(()=>f.api().resources(f.actor),e=>e===error);
  assert.equal(f.s.field3c80,pending[0]);assert.equal(f.s.field3c24,pending[0]);
  assert.deepEqual(freed,stage==='construct'?[pending[1]]:[]);
  if(stage==='load')assert.equal(f.s.field3c84,pending[1]);
  assert.equal(f.heap.stackDiagnostics().frames,0);
  for(const p of pending)if(!freed.includes(p))free(p);
 }
});


test('canonical Shell embedded viewport retains held facing inside and preserves strict original boundary turns',()=>{
 for(const leftEdge of[-100,40])for(const heading of['left','right'])for(const [kind,relative,turn,retire]of[
  ['inside',[10,10,30,30],false,false],['partial',[-10,10,10,30],false,false],
  ['touch-left',[-20,10,0,30],true,false],['touch-right',[100,10,120,30],true,false],
  ['touch-top',[10,-20,30,0],true,false],['touch-bottom',[10,100,30,120],true,false],
  ['below',[10,101,30,121],false,true]]){
  const f=fixture(),shell=createNativeShellStorage(f.heap.registerStaticStorage(new Uint8Array(0x764)));
  Object.assign(shell.field2ac,{left:leftEdge,top:50,right:leftEdge+100,bottom:150});
  shell.field2f8=1000;shell.field2fc=1000;f.world.getShlGlobals=()=>shell;
  [f.rect.field0,f.rect.field4,f.rect.field8,f.rect.fieldc]=relative.map((n,i)=>n+(i%2?50:leftEdge));
  f.s.field3c6c=7;f.s.field3c24=heading==='left'?f.s.field3c80:f.s.field3c84;f.data.setFloat64(0x3c78,NATIVE_TORTOISE_ANGLES[heading],true);
  f.world.nextRandom=()=>{throw Error('unexpected RNG');};
  for(let i=0;i<4;i++){
   f.run();const expected=turn&&i%2===0?(heading==='left'?'right':'left'):heading;
   assert.equal(f.data.getFloat64(0x3c78,true),NATIVE_TORTOISE_ANGLES[expected],kind);
   assert.equal(f.s.field3c24,expected==='left'?f.s.field3c80:f.s.field3c84,kind);
  }
  assert.equal(f.calls.filter(c=>c.slot===0x6c).length,retire?4:0,kind);assert.equal(f.reset.length,4);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
