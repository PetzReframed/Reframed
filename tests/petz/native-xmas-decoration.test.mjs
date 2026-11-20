import {markNativePersistentRetirement} from '../../web/petz/native-persistent-retirement.js';
import {withNativeSavedToyReadIdentity} from '../../web/petz/native-saved-toy-read-identity.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeXmasDecorationView,createNativeXmasDecoration,NATIVE_XMAS_DECORATION_MODULES,nativeXmasDecorationFilmTables} from '../../web/petz/native-xmas-decoration.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeXmasTreeView} from '../../web/petz/native-xmas-tree.js';

function fixture(light){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeXmasDecorationStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),nextRandom:()=>0},raw=world.allocateNativePetConstruction(light?0x3c84:0x3c7c),actor=nativeXmasDecorationView(raw,light),s=actor.execution,calls=[];s.field0={root:1};s.field3c68=0;s.flag3c6c=0;s.field3c24={field114:{field90:0,field98:0}};const dispatch=(a,t,slot,...args)=>{calls.push({a,t,slot,args});};return{heap,world,actor,s,raw,calls,dispatch,api:()=>createNativeXmasDecoration(world,dispatch),close(){world.freeNativePetConstruction(raw);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);}};}

test('concrete decorations retain original untouched state while Light initializes only its native random delay',()=>{
 for(const light of[false,true]){const f=fixture(light);f.world.nextRandom=()=>16;const before=f.heap.bytes(f.actor,0x3c70,4).slice();f.api().tail(f.actor);assert.equal(f.raw.execution,f.s);assert.equal(f.s.flag366a,0);assert.equal(f.s.flag365e,1);assert.equal(f.s.flag3669,1);assert.equal(f.s.flag3c6c,0);assert.deepEqual(f.heap.bytes(f.actor,0x3c70,4),before);if(light)assert.equal(f.s.field3c74,5);f.close();}
});

test('decoration construction projects saved-this before base and Light random-tail native failure destroys completed base',()=>{
 for(const light of[false,true])for(const fail of[false,true]){const f=fixture(light),container=`Toyz/Xmas ${light?'Light':'Ornament'} Box.toy`,module={container,sha256:NATIVE_XMAS_DECORATION_MODULES[container].sha256},offset=light?0x3c78:0x3c70,tables={root:{},host:{},member:{},head:{},vb:{field4:offset-0x130},hostVb:{}},trace=[],error=Object.assign(Error('native constructor'),{nativeCode:63});
  const base=(a,virtual)=>{trace.push('base');assert.equal(a,f.actor);assert.equal(virtual,0);assert.equal(f.raw.execution,a.execution);assert.equal(f.heap.resolvePointer(f.heap.token(a)),a);if(fail&&!light)throw error;return {};};f.world.randomNativeXmasLightRange=(low,high)=>{assert.deepEqual([low,high],[1,5]);assert.equal(f.s.field0,tables.root);trace.push('random');if(fail)throw error;return 4;};
  if(fail){assert.throws(()=>f.api().construct(f.raw,module,tables,base,()=>trace.push('base destroy')),e=>e===error);assert.deepEqual(trace,light?['base','random','base destroy']:['base']);assert.equal(f.s['field'+offset.toString(16)].field4,f.s['field'+offset.toString(16)]);}
  else{assert.equal(f.api().construct(f.raw,module,tables,base,()=>{throw Error('unexpected unwind');}),f.actor);assert.equal(f.s.field0,tables.root);if(light)assert.equal(f.s.field3c74,4);}
  f.close();
 }
});

test('decorations use native color-dependent traits and captured RNG/root ordering for every initial property draw',()=>{
 for(const light of[false,true]){const f=fixture(light);f.s.field3c68=1;let draws=0;const roots=[];f.world.nextRandom=()=>{roots.push(f.s.field0);f.s.field0={after:++draws};f.world.nextRandom=()=>{throw Error('reread RNG');};return draws*4;};f.api().properties(f.actor,1);assert.deepEqual(f.calls.filter(c=>c.slot===0x190).map(c=>c.args),light?[[2,43],[6,5],[7,8],[8,15],[9,11],[12,0],[10,32],[28,83],[23,14],[26,15]]:[[2,42],[6,10],[7,8],[8,15],[9,16],[10,27],[28,83],[12,0],[23,14],[26,30]]);assert.deepEqual(f.calls.filter(c=>[9,10,28,23,26].includes(c.args[0])).map(c=>c.t),roots);f.calls.length=0;f.api().properties(f.actor,256);assert.equal(f.calls.length,0);f.close();}
});

test('Light Host update awaits actual base continuation and obeys original signed counters and film-idle gate',()=>{
 const f=fixture(true),groups=[];f.s.flag3c6c=1;f.s.field3c74=2;f.s.field3c70=0;f.world.selectNativeXmasDecorationGroup=(film,name)=>groups.push(name);const task=f.api().runLightUpdateTask(f.actor,function*(host){assert.equal(host,f.s.field3430);yield 'base wait';});assert.deepEqual(task.next(),{value:'base wait',done:false});assert.equal(f.s.field3c70,0);assert.deepEqual(task.next(),{value:undefined,done:true});assert.deepEqual(groups,['BlinkOnA']);assert.equal(f.s.field3c70,-1);assert.equal(f.calls.at(-1).slot,0x1f8);
 f.api().runLightUpdate(f.actor,()=>{});assert.deepEqual(groups,['BlinkOnA','BlickOffA']);assert.equal(f.s.field3c70,0);
 f.s.field3c70=7;f.s.field3c24.field114.field90=1;f.api().runLightUpdate(f.actor,()=>{});assert.equal(f.s.field3c70,7);assert.equal(groups.length,2);
 f.s.field3c24.field114.field90=0;f.s.field3c74=0;f.s.field3c70=4;f.api().runLightUpdate(f.actor,()=>{});assert.equal(f.s.field3c70,6);f.s.field3c70=-4;f.api().runLightUpdate(f.actor,()=>{});assert.equal(f.s.field3c70,-6);f.close();
});

test('Ornament Foley replaces native drop/contact sounds, while Light adds its contact sound before inherited Foley',()=>{
 for(const light of[false,true]){const f=fixture(light),original=f.s.field0,afterPan={},afterChance={},base=[];f.world.nextRandom=()=>{f.s.field0=afterPan;return 4;};f.world.playNativeXmasDecorationBaseFoley=(_a,e)=>base.push(e);const api=createNativeXmasDecoration(f.world,(a,t,slot,...args)=>{f.dispatch(a,t,slot,...args);if(slot===0x2b8){assert.equal(t,afterPan);f.s.field0=afterChance;return 1;}if(slot===0x2a4){assert.equal(t,original);assert.equal(f.heap.stackDiagnostics().bytes,light?20:40);assert.deepEqual(args.slice(1),light?[0,0,100,90,0]:[1,0,100,0,0]);}});api.foley(f.actor,5,0);assert.deepEqual(base,light?[5]:[]);assert.equal(f.calls.at(-1).slot,0x2a4);f.close();}
});

test('physical unmounted Light skips blink reads yet still performs inherited final update; mounted removal uses HangingA',()=>{
 const f=fixture(true);f.s.flag3c6c=0;f.s.field3c70=123;const api=createNativeXmasDecoration(f.world,(a,t,slot,...args)=>{f.dispatch(a,t,slot,...args);if(slot===0x170)return 1;});api.runLightUpdate(f.actor,()=>{});assert.deepEqual(f.calls.map(c=>c.slot),[0x170,0x1f8]);assert.equal(f.s.field3c70,123);let result;f.world.removeNativeXmasDecorationBase=(_a,h,first,second)=>{result=[h,first,second];};api.removed(f.actor,'host');assert.deepEqual(result,['host','GrabbedA','RestingA']);f.s.flag3c6c=1;api.removed(f.actor,'host');assert.deepEqual(result,['host','HangingA','HangingA']);f.close();
});

const ansi=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
test('decoration resources read saved hung/color/physics before selecting exact original film and preserve allocated owner',()=>{
 for(const light of[false,true]){
  const f=fixture(light),prefix=light?'Light':'Ornament',module={container:`Toyz/Xmas ${light?'Light':'Ornament'} Box.toy`,sha256:NATIVE_XMAS_DECORATION_MODULES[`Toyz/Xmas ${light?'Light':'Ornament'} Box.toy`].sha256},trace=[],wrongOwner={};Object.assign(f.world,createNativeApplicationSplashCrt().hostServices);f.s.field3694=65534;f.s.flag366a=0;f.world.global6658d0={};
  const reader=(_o,key,out,n,type,missing)=>{trace.push(['read',ansi(key),n]);assert.equal(type,3);assert.equal(missing,0);if(ansi(key).endsWith('HungKey'))out[0]=1;else if(ansi(key).endsWith('ColorKey'))new DataView(out.buffer,out.byteOffset,n).setInt32(0,2,true);else out[0]=0;f.world.readNativeXmasDecorationOption=()=>{throw Error('read import replacement');};};f.world.readNativeXmasDecorationOption=reader;
  f.world.constructNativePetz5Filmstrip=(raw,_library)=>{assert.equal(f.heap.stackDiagnostics().bytes,0x304);trace.push(['construct',raw]);return wrongOwner;};f.world.loadNativePetz5Filmstrip=(raw,path)=>{trace.push(['film',raw,path]);};f.world.loadNativeStarterToySounds=(_a,path)=>trace.push(['sounds',path]);f.world.loadNativeStarterToyBanner=(_a,_m,_t,path,out)=>{assert.equal(f.heap.bytes(out).length,12);trace.push(['banner',path]);};
  const api=createNativeXmasDecoration(f.world,(a,t,slot,...args)=>{f.dispatch(a,t,slot,...args);if(slot===0x2b8)return 0;});api.resources(f.actor,module);const film=f.s.field3c24;assert.notEqual(film,wrongOwner);assert.equal(film.field0,nativeXmasDecorationFilmTables(module).root);assert.equal(film.field112,0);assert.equal(f.s.flag366a,1);assert.equal(f.s.field3c68,2);if(light)assert.equal(f.s.field3c70,-1);
  assert.deepEqual(trace.slice(0,3),[['read',`${prefix} -2's HungKey`,1],['read',`${prefix} -2's ColorKey`,4],['read',`${prefix} -2's PhysicalKey`,1]]);assert.equal(trace[4][2],`\\Art\\NewDownloads\\Toyz\\Xmas_O${light?2:1}\\Xmas_${light?'L':'B'}3.spr`);assert.equal(trace[5][1],`\\Art\\NewDownloads\\Toyz\\Xmas_O${light?2:1}\\Sounds_Xmas_${light?'L':'B'}1.txt`);assert.equal(trace[6][1],`\\Art\\NewDownloads\\Toyz\\Xmas_O${light?2:1}\\BEvent_Xmas_${light?'L':'B'}1.txt`);assert.equal(f.heap.diagnostics().heapAllocations,2,'one live actor and one main film; no Away film');f.world.freeNativePetConstruction(film);f.close();
 }
});

test('decoration destructor writes or removes exact signed-ID keys with captured callbacks before native base cleanup',()=>{
 for(const light of[false,true])for(const [saving,marked] of[[false,false],[true,false],[false,true]]){
  const f=fixture(light),prefix=light?'Light':'Ornament',trace=[],tables={root:{},host:{},member:{},head:{}},offset=light?0x3c78:0x3c70,views=createNativeHeapRecordViews(f.heap,f.actor);Object.defineProperty(f.s,'field'+offset.toString(16),{value:views.record(offset,12),configurable:true});f.s.field130={field4:offset-0x130};if(marked)markNativePersistentRetirement(f.actor);f.s.field3694=65535;f.s.field39a8=0;f.s.flag366a=1;f.s.flag3c6c=1;f.s.field3c68=2;f.s.flag3669=0;
  Object.assign(f.world,createNativeApplicationSplashCrt().hostServices,{global6658d0:{},getShlGlobals:()=>({flag2c:1,flag2d:+saving,field30:1}),getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}})});
  f.world.writeNativeXmasDecorationOption=(_o,key,b,n,type)=>{assert.equal(type,3);trace.push(['write',ansi(key),[...b.subarray(0,n)]]);f.world.writeNativeXmasDecorationOption=()=>{throw Error('changed write');};};f.world.removeNativeXmasDecorationOption=(_o,key)=>{trace.push(['remove',ansi(key)]);f.world.removeNativeXmasDecorationOption=()=>{throw Error('changed remove');};};
  createNativeXmasDecoration(f.world,(a,t,slot,...args)=>slot===0x178?f.s.flag366a:f.dispatch(a,t,slot,...args)).destroy(f.actor,tables,(_a,inline)=>{assert.equal(inline,true);assert.equal(f.heap.stackDiagnostics().bytes,0x304);trace.push(['base']);});
  assert.deepEqual(trace,(saving||marked)?[['write',`${prefix} -1's HungKey`,[1]],['write',`${prefix} -1's ColorKey`,[2,0,0,0]],['write',`${prefix} -1's PhysicalKey`,[0]],['base']]:[['remove',`${prefix} -1's ColorKey`],['remove',`${prefix} -1's HungKey`],['remove',`${prefix} -1's PhysicalKey`],['base']]);f.close();
 }
});

test('native film construction failure frees the pending allocation and releases the decoration resource frame',()=>{
 const f=fixture(false),error=Object.assign(Error('native film construction'),{nativeCode:19});Object.assign(f.world,createNativeApplicationSplashCrt().hostServices);f.world.readNativeXmasDecorationOption=()=>false;f.world.constructNativePetz5Filmstrip=()=>{throw error;};const old=f.s.field3c24,before=f.heap.diagnostics().heapAllocations;
 const api=createNativeXmasDecoration(f.world,(a,t,slot,...args)=>slot===0x170?1:f.dispatch(a,t,slot,...args));assert.throws(()=>api.resources(f.actor),e=>e===error);assert.equal(f.s.field3c24,old);assert.equal(f.heap.diagnostics().heapAllocations,before);f.close();
});

function dropFixture({blocked=false,physical=false,light=false}={}){
 const f=fixture(light),treeRaw=f.world.allocateNativePetConstruction(0x3d84),tree=nativeXmasTreeView(treeRaw),otherRaw=f.world.allocateNativePetConstruction(light?0x3c7c:0x3c84),other=nativeXmasDecorationView(otherRaw,!light),list=f.world.allocateNativePetConstruction(12),trace=[];
 tree.execution.field0={tree:true};other.execution.field0={light:true};f.s.flag3669=1;f.s.flag3c6c=1;
 const types=new Map([[tree,44],[f.actor,light?43:42],[other,light?42:43]]),rects=new Map([[tree,{field0:0,field4:0,field8:100,fieldc:100}],[f.actor,{field0:30,field4:30,field8:40,fieldc:40}],[other,{field0:blocked?35:40,field4:30,field8:50,fieldc:40}]]);
 [tree,f.actor,other].forEach((actor,i)=>f.heap.writePointer(list,i*4,actor));f.world.global66a820={field114:3,field110:list,flag109:0};
 f.world.releaseNativeXmasDecorationBase=(actor,a,b)=>trace.push(['release',actor,a,b]);
 const dispatch=(actor,table,slot,...args)=>{trace.push([slot,actor,table,...args]);if(slot===0x68)return 0;if(slot===0x18c)return types.get(actor);if(slot===0x170)return f.s.flag3669;if(slot===0x28)return rects.get(actor);if(slot===0x1a4){assert.equal(actor,tree);if(!physical)f.s.flag3669=0;return 2;}if(slot===0x2a8){assert.equal(f.s.flag3c6c,1);return;}throw Error(`unexpected drop slot${slot.toString(16)}`);};
 f.world.invokeNativeAdjectivePredicateActorVirtual=dispatch;f.world.isNativeSceneActorUnavailable=a=>dispatch(a,a.execution.field0,0x68);
 return{...f,tree,other,list,trace,rects,dispatch,api:createNativeXmasDecoration(f.world,dispatch),close(){for(const raw of[list,treeRaw,otherRaw])f.world.freeNativePetConstruction(raw);f.close();}};
}

test('Ornament drop uses real scene predicates, Tree admission and half-open overlap before selecting hung or caller groups',()=>{
 for(const options of[{},{blocked:true},{physical:true}]){const f=dropFixture(options),before=f.heap.diagnostics().heapAllocations;f.api.droppedOrnament(f.actor,'DropCustom','RestCustom');const attached=!options.blocked&&!options.physical;assert.equal(f.s.flag3c6c,+attached);assert.deepEqual(f.trace.filter(row=>row[0]==='release').map(row=>row.slice(2)),[attached?['HungA','HangingA']:['DropCustom','RestCustom']]);assert.equal(f.trace.filter(row=>row[0]===0x2a8).length,+attached);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);if(attached){const geometry=f.trace.filter(row=>row[0]===0x28).map(row=>row[1]);assert.deepEqual(geometry,[f.actor,f.tree,f.other,f.actor]);}f.close();}
});

test('Ornament drop retains the selected tree vector entry across its own rectangle callback',()=>{
 const f=dropFixture(),original=f.dispatch;let replacement=false;const api=createNativeXmasDecoration(f.world,(a,t,slot,...args)=>{if(a===f.actor&&slot===0x28&&!replacement){replacement=true;f.heap.writePointer(f.list,0,f.other);}return original(a,t,slot,...args);});api.droppedOrnament(f.actor,'Drop','Rest');assert.equal(f.s.flag3c6c,1);assert.equal(f.trace.find(row=>row[0]===0x28&&row[1]!==f.actor)[1],f.tree,'native query owns a pointer snapshot independent of the live Area list');f.close();
});

test('Ornament drop native failure unwinds both predicates and three borrowed vectors without deleting actors',()=>{
 const f=dropFixture(),before=f.heap.diagnostics().heapAllocations,error=Object.assign(Error('native rectangle'),{nativeCode:31});const api=createNativeXmasDecoration(f.world,(a,t,slot,...args)=>{if(slot===0x28)throw error;return f.dispatch(a,t,slot,...args);});assert.throws(()=>api.droppedOrnament(f.actor,'Drop','Rest'),e=>e===error);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.trace.filter(row=>row[0]==='release').length,0);f.close();
});

test('Light tree attachment uses event5 and resets its blink counter without testing wall regions',()=>{
 const f=dropFixture({light:true});f.s.field3c70=17;f.world.getNativeXmasDecorationRegion=()=>{throw Error('unexpected wall region');};f.api.dropped(f.actor,'Drop','Rest');assert.equal(f.s.flag3c6c,1);assert.equal(f.s.field3c70,0);assert.deepEqual(f.trace.filter(row=>row[0]===0x2a8).map(row=>row.slice(3)),[[5,-1]]);assert.deepEqual(f.trace.filter(row=>row[0]==='release').map(row=>row.slice(2)),[['HungA','HangingA']]);f.close();
});

function wallFixture(){
 const f=fixture(true),list=f.world.allocateNativePetConstruction(8),cells=f.world.allocateNativePetConstruction(32),trace=[],cursor={execution:{field0:{cursor:true}}},area={field0:{area:true}},bounds={field0:10,field4:10,field8:20,fieldc:20},region={field0:cells,field4:2,field1c:0,field20:0,field24:100,field28:100,field2c:null,field30:0};
 f.heap.writePointer(list,0,f.actor);f.heap.writePointer(list,4,cursor);const scene={field114:2,field110:list,flag109:0};f.world.global66a820=scene;f.world.global66a338=cursor;f.s.flag3669=1;f.s.field3c70=19;f.s.field3b6c=123;f.s.field3b64={};f.s.flag3b78=0;new DataView(f.heap.bytes(f.actor,0x3bd0,8).buffer,f.heap.bytes(f.actor,0x3bd0,8).byteOffset,8).setFloat64(0,1,true);
 const rectangles=createNativeHeapRecordViews(f.heap,cells);for(const[i,r]of[[0,[10,10,20,18]],[1,[10,18,20,27]]]){const out=rectangles.record(i*16,16);[out.field0,out.field4,out.field8,out.fieldc]=r;}
 f.world.castNativeXmasDecorationArea=host=>{assert.equal(host,f.s.field3b64);return area;};f.world.getNativeXmasDecorationRegion=(a,t)=>{assert.equal(a,area);assert.equal(t,area.field0);return region;};f.world.releaseNativeXmasDecorationBase=(_a,a,b)=>trace.push(['release',a,b]);
 const dispatch=(a,t,slot,...args)=>{trace.push([slot,a,t,...args]);if(slot===0x68)return 0;if(slot===0x18c)return a===f.actor?43:0;if(slot===0x28){assert.equal(a,f.actor);return bounds;}if(slot===0x174){f.s.flag3669=args[0];return;}if(slot===0x17c){f.s.flag366a=args[0];return;}if(slot===0x2a8)return;throw Error('unexpected wall slot'+slot.toString(16));};
 f.world.invokeNativeAdjectivePredicateActorVirtual=dispatch;f.world.isNativeSceneActorUnavailable=a=>dispatch(a,a.execution.field0,0x68);
 return{...f,list,cells,trace,scene,region,bounds,dispatch,api:createNativeXmasDecoration(f.world,dispatch),close(){f.world.freeNativePetConstruction(list);f.world.freeNativePetConstruction(cells);f.close();}};
}

test('Light wall placement requires complete seven-pixel-extended rectangle coverage and preserves native depth/flags',()=>{
 for(const covered of[true,false]){const f=wallFixture(),before=f.heap.diagnostics().heapAllocations;if(!covered)createNativeHeapRecordViews(f.heap,f.cells).record(16,16).fieldc=26;f.api.dropped(f.actor,'Fall','Rest');assert.equal(f.s.flag3669,+!covered);assert.equal(f.s.flag366a,+covered);assert.equal(f.s.flag3c6c,0);assert.equal(f.s.field3c70,0);assert.equal(f.s.field3b6c,covered?-50000:0);assert.equal(f.s.flag3b78,+covered);assert.deepEqual(f.trace.filter(row=>row[0]==='release'),[covered?['release','HungA','HangingA']:['release','Fall','Rest']]);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);f.close();}
});

test('Light wall placement retains original speed threshold and manager virtual coverage contract',()=>{
 for(const speed of[1,1.01,NaN]){const f=wallFixture();const bytes=f.heap.bytes(f.actor,0x3bd0,8);new DataView(bytes.buffer,bytes.byteOffset,8).setFloat64(0,speed,true);let calls=0;const table={},manager={field0:table};f.region.field2c=manager;f.region.field30=77;f.world.invokeNativeXmasDecorationRegionVirtual=(m,t,slot,id,r)=>{calls++;assert.equal(m,manager);assert.equal(t,table);assert.equal(slot,0);assert.equal(id,77);assert.deepEqual([r.field0,r.field4,r.field8,r.fieldc],[10,10,20,27]);return 1;};f.api.dropped(f.actor,'Fall','Rest');assert.equal(calls,speed>1?0:1);assert.equal(f.s.flag3669,+(speed>1));f.close();}
});

test('Light wall-region native failure unwinds its extra snapshot and retired Match along with Tree predicates',()=>{
 const f=wallFixture(),before=f.heap.diagnostics().heapAllocations,error=Object.assign(Error('native region'),{nativeCode:41});f.world.getNativeXmasDecorationRegion=()=>{throw error;};assert.throws(()=>f.api.dropped(f.actor,'Fall','Rest'),e=>e===error);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.trace.filter(row=>row[0]==='release').length,0);f.close();
});

test('both decoration resource readers use saved ID without changing their fixed prefixes',()=>{for(const light of[false,true]){const f=fixture(light),keys=[],error={nativeCode:72};f.s.field3694=133;f.world.sprintf=createNativeApplicationSplashCrt().hostServices.sprintf;f.world.readNativeXmasDecorationOption=(_o,key)=>{keys.push(Buffer.from(key.subarray(0,key.indexOf(0))).toString('latin1'));if(keys.length%3===0)throw error;return 1;};const run=()=>f.api().resources(f.actor,{});assert.throws(()=>withNativeSavedToyReadIdentity(f.actor,{name:'Unrelated saved display name',id:131},run),e=>e===error);const prefix=light?'Light':'Ornament';assert.deepEqual(keys,['Hung','Color','Physical'].map(k=>`${prefix} 131's ${k}Key`));assert.equal(f.s.field3694,133);assert.equal(f.heap.stackDiagnostics().frames,0);assert.throws(run,e=>e===error);assert.deepEqual(keys.slice(3),['Hung','Color','Physical'].map(k=>`${prefix} 133's ${k}Key`));f.close();}});
