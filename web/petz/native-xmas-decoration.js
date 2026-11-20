import {nativePersistentRetirement} from './native-persistent-retirement.js';
import {nativeSavedToyReadIdentity} from './native-saved-toy-read-identity.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeAlpoDropTargets} from './native-alpo-drop-targets.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {resolveNativeTaskResultTask,runNativeSynchronousTask} from './native-runtime-continuation.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeCaseOptions} from './native-case-options.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeWorldFrameOutput,NATIVE_WORLD_OUTPUT_PREDICATE} from './native-world-frame-output.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeReferenceHeadDestruction,NATIVE_REFERENCE_HEAD_VTABLE} from './native-reference-head-destruction.js';

export const NATIVE_XMAS_DECORATION_MODULES=Object.freeze({
 'Toyz/Xmas Ornament Box.toy':Object.freeze({sha256:'7fc3c66d61cc42389b14d792f2cc597ee2b6dd3be9da8977e9f835446d96bb96',light:false,film:[0x48ac,0x4888]}),
 'Toyz/Xmas Light Box.toy':Object.freeze({sha256:'4876e7e0221b4435d069f5fc28499119ab27db958d101b082daf24e238e521be',light:true,film:[0x58b4,0x5890]}),
});
const films=new WeakMap();
export function nativeXmasDecorationFilmTables(module){const d=NATIVE_XMAS_DECORATION_MODULES[module?.container];if(!d||module.sha256!==d.sha256)throw Error('Native Xmas decoration requires original module.');if(!films.has(module))films.set(module,Object.freeze({root:Object.freeze({module,rva:d.film[0]}),member:Object.freeze({module,rva:d.film[1]})}));return films.get(module);}
export const isNativeXmasDecorationFilmTable=table=>!!table?.module&&films.get(table.module)?.root===table;

const projected=new WeakMap();
// Concrete secondary actors, not their containing Box. Source setters/getters
// access color3c68, hung3c6c and Light-only counter3c70/delay3c74.
export function nativeXmasDecorationView(raw,light=false){const heap=nativeRuntimeMemoryFor(raw),owner=heap.owner(raw),actor=createNativeActorStorage(heap,owner,'alpo');if(projected.has(actor)){if(projected.get(actor)!==light)throw Error('Native Xmas decoration kind changed.');return actor;}const bytes=heap.bytes(owner),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),s=actor.execution;
 if(bytes.length<(light?0x3c84:0x3c7c))throw Error('Native Xmas decoration requires its original allocation.');
 if(owner instanceof Uint8Array&&!owner.execution)for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(owner,key,Object.getOwnPropertyDescriptor(actor,key));
 for(const offset of light?[0x3c68,0x3c70,0x3c74]:[0x3c68])Object.defineProperty(s,'field'+offset.toString(16),{configurable:true,get:()=>data.getInt32(offset,true),set:n=>data.setInt32(offset,n,true)});
 const head=light?0x3c78:0x3c70,views=createNativeHeapRecordViews(heap,owner);for(const o of[head,head+4,head+8])views.pointers.add(o);Object.defineProperty(s,'field'+head.toString(16),{configurable:true,value:views.record(head,12)});
 Object.defineProperty(s,'flag3c6c',{configurable:true,get:()=>data.getUint8(0x3c6c),set:n=>data.setUint8(0x3c6c,n)});projected.set(actor,light);return actor;}

export const NATIVE_XMAS_DECORATION_SLOTS=Object.freeze([0x19c,0x1a4,0x200,0x2a8,0x2e0,0x2e4,0x2ec,0x2f0,0x2f4,0x2f8]);
export function createNativeXmasDecoration(world,dispatch){
 const fail=n=>{throw Error(`Native Xmas decoration requires ${n}.`);},call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const value=world[n].call(world,...args);if(value?.then)fail(`synchronous ${n}`);return value;};
 const v=(a,slot,...args)=>{if(typeof dispatch!=='function')fail('native virtual dispatch');return dispatch(a,a.execution.field0,slot,...args);};
 const random=fn=>{if(typeof fn!=='function')fail('nextRandom');const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('raw CRT rand');return n>>2;};
 const light=a=>{if(!projected.has(a))fail('projected concrete decoration');return projected.get(a);};
 const readFn=()=>world.readNativeXmasDecorationOption??((...a)=>createNativeOptionStorage(world).read(...a)),writeFn=()=>world.writeNativeXmasDecorationOption??((...a)=>createNativeOptionWriting(world).write(...a)),removeFn=()=>world.removeNativeXmasDecorationOption??((...a)=>createNativeCaseOptions(world).removeOption(...a));
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 function frame(actor,n,body){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeXmasDecorationStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);try{const result=body(heap,raw,views);heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}}
 function tail(actor){const s=actor.execution;s.flag365e=1;s.flag366a=0;s.flag3669=1;s.field366c=5;s.flag3c6c=0;if(light(actor))s.field3c74=world.randomNativeXmasLightRange===undefined?1+random(world.nextRandom)%5:call('randomNativeXmasLightRange',1,5);return actor;}
 // Both1110 constructors own the virtual head. Light additionally owns its
 // completed Toy base while rand2 executes; Ornament has no throwing tail.
 function construct(raw,module,tables,base,destroyBase,virtualBase=1){const d=NATIVE_XMAS_DECORATION_MODULES[module?.container];if(!d||module.sha256!==d.sha256)fail('original module');const actor=nativeXmasDecorationView(raw,d.light);return frame(actor,8,(heap,automatic,views)=>{
  const s=actor.execution,headOffset=d.light?0x3c78:0x3c70,mask=views.record(0,4);mask.field0=0;heap.writePointer(automatic,4,actor);let baseReady=false;
  if(virtualBase!==0){s.field130=tables.vb;s.field3434=tables.hostVb;const head=s['field'+headOffset.toString(16)];mask.field0=1;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_REFERENCE_HEAD_VTABLE;}
  try{base(actor,0);baseReady=true;const vb=s.field130;s.field0=tables.root;s.field3430.field0=tables.host;s.field364c.field0=tables.member;s['field'+(vb.field4+0x130).toString(16)].field0=tables.head;return tail(actor);}
  catch(error){if(Number.isInteger(error?.nativeCode)){if(d.light&&baseReady)destroyBase(actor);if(mask.field0&1)createNativeReferenceHeadDestruction(world).destroy(s['field'+headOffset.toString(16)]);}throw error;}
 });}
 // Ornament1470 / Light14b0: three saved attributes precede the original
 // color-specific film. No Away film is allocated for these secondary actors.
 function resources(actor,module=actor.execution.field0.module){return frame(actor,0x304,(heap,raw,views)=>{
  const s=actor.execution,saved=nativeSavedToyReadIdentity(actor),isLight=light(actor),prefix=isLight?'Light':'Ornament',format=world.sprintf;if(typeof format!=='function')fail('sprintf');const keys=[4,0x104,0x204].map(o=>heap.bytes(raw,o,256));for(let i=0;i<3;i++)format.call(world,keys[i],`${prefix} %d's ${['Hung','Color','Physical'][i]}Key`,saved?.id??((s.field3694<<16)>>16));
  const firstOwner=world.global6658d0,read=readFn();for(const[i,offset,n]of[[0,0x3c6c,1],[1,0x3c68,4],[2,0x3669,1]])read.call(world,i===0?firstOwner:world.global6658d0,keys[i],heap.bytes(actor,offset,n),n,3,0);
  if(s.flag3c6c||(Number(v(actor,0x170))&255)===0){v(actor,0x190,4,100);const table=s.field0;s.flag366a=1;if(isLight){s.field3c70=(Number(dispatch(actor,table,0x2b8,50))&255)?0:-1;v(actor,0x190,28,0);}else dispatch(actor,table,0x190,28,0);}
  const allocated=call('allocateNativePetConstruction',0x150);heap.writePointer(raw,0,allocated);let strip=null;
  if(allocated!==null&&allocated!==0){try{use('constructNativePetz5Filmstrip',(r,l)=>createNativeFilmstripLoading(world).construct(r,l),allocated,s.field4);const tables=nativeXmasDecorationFilmTables(module);allocated.field0=tables.root;allocated.field8=tables.member;strip=allocated;}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',heap.readPointer(raw,0));throw error;}}
  const color=s.field3c68;s.field3c24=strip;const folder=isLight?'Xmas_O2':'Xmas_O1',name=isLight?'L':'B';if((color>>>0)<(isLight?4:3))use('loadNativePetz5Filmstrip',(f,p)=>createNativeFilmstripLoading(world).load(f,p),strip,`\\Art\\NewDownloads\\Toyz\\${folder}\\Xmas_${name}${color+1}.spr`);
  s.field3c24.field112=0;use('loadNativeStarterToySounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,`\\Art\\NewDownloads\\Toyz\\${folder}\\Sounds_Xmas_${name}1.txt`);
  const member=s.field364c;use('loadNativeStarterToyBanner',(a,m,t,p,o)=>createNativeBannerLoading(world).loadNativeBreedBanner(a,m,t,p,o),actor,member,member.field0,`\\Art\\NewDownloads\\Toyz\\${folder}\\BEvent_Xmas_${name}1.txt`,createNativeHeapRecordViews(heap,actor).record(0x3650,12));
 });}
 // Ornament1240 / Light1280: the common three keys use signed live IDs,
 // captured imports and independent write/delete order before Toy destruction.
 function destroy(actor,tables,base){return frame(actor,0x304,(heap,raw)=>{const s=actor.execution;heap.writePointer(raw,0,actor);const vb=s.field130;s.field0=tables.root;s.field3430.field0=tables.host;s.field364c.field0=tables.member;s['field'+(vb.field4+0x130).toString(16)].field0=tables.head;
  try{const getShell=world.getShlGlobals;if(typeof getShell!=='function')fail('getShlGlobals');const shell=()=>getShell.call(world),nil=x=>x===null||x===0;
   if(!nil(shell())&&shell().flag2c&&(nil(shell())||shell().field30!==0)&&!call('getNativeShellGlobalStorage').global668a84.flag10&&(Number(v(actor,0x178))&255)&&!(s.field39a8&0x200)){
    const format=world.sprintf;if(typeof format!=='function')fail('sprintf');const prefix=light(actor)?'Light':'Ornament',keys=[0x104,4,0x204].map(o=>heap.bytes(raw,o,256));for(let i=0;i<3;i++)format.call(world,keys[i],`${prefix} %d's ${['Hung','Color','Physical'][i]}Key`,(s.field3694<<16)>>16);
    if(shell().flag2d||nativePersistentRetirement(actor)){const write=writeFn();for(const[i,offset,n]of[[0,0x3c6c,1],[1,0x3c68,4],[2,0x3669,1]])write.call(world,world.global6658d0,keys[i],heap.bytes(actor,offset,n),n,3);}
    else{const remove=removeFn();for(const i of[1,0,2])remove.call(world,world.global6658d0,keys[i]);}
   }
  }catch(error){if(Number.isInteger(error?.nativeCode))base(actor,false);throw error;}return base(actor,true);
 });}
 // Ornament1660 / Light16d0. Every root precedes its random draw; the random
 // import itself is captured once, after the fixed type/color/size traits.
 function properties(actor,first){if(!(Number(first)&255))return;const isLight=light(actor),s=actor.execution;v(actor,0x190,2,isLight?43:42);const color=s.field3c68,colors=isLight?[2,5,4,3]:[2,10,3];if((color>>>0)<colors.length)v(actor,0x190,6,colors[color]);v(actor,0x190,7,8);v(actor,0x190,8,15);const rng=world.nextRandom;
  const draw=(trait,base,mod)=>{const table=s.field0,n=random(rng);dispatch(actor,table,0x190,trait,base+n%mod);};
  draw(9,isLight?10:15,11);if(isLight)v(actor,0x190,12,0);draw(10,isLight?30:25,5);draw(28,80,11);if(!isLight)v(actor,0x190,12,0);draw(23,10,11);draw(26,isLight?10:25,11);
 }
 function dropTest(actor,target){if(v(target,0x18c,2)===44)return 0;return world.testNativeXmasDecorationBaseDrop===undefined?createNativeAlpoDropTargets(world,dispatch).accept(actor,target):call('testNativeXmasDecorationBaseDrop',actor,target);}
 function removed(actor,host){const hung=actor.execution.flag3c6c,first=hung?'HangingA':'GrabbedA',second=hung?'HangingA':'RestingA';return world.removeNativeXmasDecorationBase===undefined?createNativeToySceneMembership(world).removed(actor,host,first,second):call('removeNativeXmasDecorationBase',actor,host,first,second);}
 // Ornament17f0: trees receive their native DropTest first. Only the resulting
 // nonphysical ornament can attach, and an overlapping decoration blocks it.
 // The two queries append to their vectors; neither the second predicate nor
 // its output is reset when another tree is visited.
 function dropped(actor,first,second){const isLight=light(actor),layout=isLight?{unused:0x48,treePredicate:0x8c,otherPredicate:0x58,trees:0x30,others:0x3c,treeCount:0x54,otherCount:0x10,index:4}:{unused:0x2c,treePredicate:0x74,otherPredicate:0x40,trees:0x14,others:0x20,treeCount:0x3c,otherCount:0x38,index:8};return frame(actor,isLight?0xd0:0xa8,(heap,raw,views)=>{
  const cleanup=[],nil=x=>x===null||x===0,allocate=world.allocateNativePetConstruction;if(typeof allocate!=='function')fail('allocateNativePetConstruction');
  const freeVector=vector=>{const p=vector.field0;if(!nil(p)){call('freeNativePetConstruction',p);vector.field0=null;}};
  const vector=(offset,allocator=allocate)=>{views.pointers.add(offset);const value=views.record(offset,12);value.field0=null;value.field4=0;value.field8=0;value.field0=allocator.call(world,0);cleanup.push(()=>freeVector(value));return value;};
  const predicates=createNativeAdjectivePredicate(world),predicate=offset=>{const value=predicates.construct(heap.bytes(raw,offset,0x34),0);value.fieldc=1;cleanup.push(()=>predicates.destroy(value));return value;};
  const proxy=new Proxy(world,{get(target,name){if(name==='invokeNativeSceneCandidatePredicate')return(p,t,slot,...args)=>t===NATIVE_WORLD_OUTPUT_PREDICATE?allMatching.invokePredicate(p,t,slot,...args):matching.invoke(p,t,slot,...args);if(name==='invokeNativeAdjectivePredicateActorVirtual')return world[name]===undefined?createNativePetSocialObjects(world).actorVirtual:world[name].bind(world);if(name==='isNativeSceneActorUnavailable'&&world[name]===undefined)return a=>createNativePetSocialObjects(world).actorVirtual(a,a.execution.field0,0x68);const value=Reflect.get(target,name,target);return typeof value==='function'?value.bind(world):value;}});
  const query=(output,filter)=>frame(actor,16,()=>createNativeSceneCandidateQuery(proxy).query(world.global66a820,output,filter,0));
  // Predicate virtual calls must also use the original actor dispatcher.
  const matching=createNativeAdjectivePredicate(proxy),allMatching=createNativeWorldFrameOutput(proxy);
  const append=(p,adjective,operator,threshold)=>matching.appendPointers(p,heap.bytes(raw,adjective,4),heap.bytes(raw,operator,4),heap.bytes(raw,threshold,4));
  const word=(offset,value)=>{const r=views.record(offset,4);if(value!==undefined)r.field0=value;return r.field0|0;},flags=heap.bytes(raw,2,2);
  const release=(a,b)=>use('releaseNativeXmasDecorationBase',(owner,x,y)=>createNativeToyPickup(world,dispatch).release(owner,x,y),actor,a,b);
  const overlaps=(a,b)=>a.field0<b.field8&&a.field4<b.fieldc&&a.field8>b.field0&&a.fieldc>b.field4;
  try{
   vector(layout.unused);flags[0]=0;flags[1]=0;const treesMatch=predicate(layout.treePredicate),othersMatch=predicate(layout.otherPredicate),trees=vector(layout.trees),others=vector(layout.others);
   word(4,44);word(8,2);word(12,0);append(treesMatch,8,12,4);word(layout.treeCount,query(trees,treesMatch));word(layout.index,0);
   for(let i=0;i<word(layout.treeCount);i=word(layout.index)){
    v(heap.readPointer(trees.field0,i*4),0x1a4,actor);
    if((Number(v(actor,0x170))&255)===0){
     const entry=heap.bytes(trees.field0,i*4,4),own=v(actor,0x28),tree=heap.readPointer(entry,0),treeRect=v(tree,0x28);
     if(overlaps(treeRect,own)){
      if(isLight){word(16,43);word(12,0);word(8,2);append(othersMatch,8,12,16);word(12,42);word(8,0);word(16,2);append(othersMatch,16,8,12);}
      else{word(16,42);word(12,0);word(4,2);append(othersMatch,4,12,16);word(12,43);word(4,0);word(16,2);append(othersMatch,16,4,12);}
      word(layout.otherCount,query(others,othersMatch));
      for(let j=0;j<word(layout.otherCount)&&flags[0]===0;j++){const other=heap.readPointer(others.field0,j*4);if(other!==actor){const otherRect=v(other,0x28),ownRect=v(actor,0x28);if(overlaps(ownRect,otherRect))flags[0]=1;}}
      if(flags[0]===0){const table=actor.execution.field0;actor.execution.flag3c6c=1;if(isLight)actor.execution.field3c70=0;flags[1]=1;dispatch(actor,table,0x2a8,isLight?5:1,-1);release('HungA','HangingA');}
     }
    }
    word(layout.index,(word(layout.index)+1)|0);
   }
   if(flags[1]===0){if(actor.execution.flag3c6c)actor.execution.flag3c6c=0;if(isLight)wallOrFall();else release(first,second);}
   while(cleanup.length)cleanup.pop()();
  }catch(error){if(Number.isInteger(error?.nativeCode))while(cleanup.length)cleanup.pop()();throw error;}
  // Light1c28..1ed7: unlike Ornament, an unoccupied, nearly stationary light
  // can hang in Area region3. The bottom is extended seven pixels, and the
  // original region test sums intersections (including overlapping cells).
  function wallOrFall(){
   const s=actor.execution,all=vector(0x14,word(layout.treeCount)>0?world.allocateNativePetConstruction:allocate),rect=views.record(0x20,16),source=v(actor,0x28);rect.field0=source.field0;rect.field8=source.field8;rect.field4=source.field4;rect.fieldc=(source.fieldc+7)|0;
   for(const o of[0xc0,0xc4,0xc8])views.pointers.add(o);const match=allMatching.constructPredicate(views.record(0xc0,16),0);cleanup.push(()=>allMatching.destroyPredicate(match));query(all,match);cleanup.pop()();let mounted=true;
   for(let i=0;i<(all.field4|0);i++){const other=heap.readPointer(all.field0,i*4);if(heap.token(other)===heap.token(actor))continue;const cursor=use('getNativeCursorSprite4ba5a0',()=>world.global66a338);if(heap.token(other)===heap.token(cursor))continue;const bounds=v(other,0x28);if(overlaps(bounds,rect)){mounted=false;break;}}
   if(mounted){const bytes=heap.bytes(actor,0x3bd0,8);mounted=!(new DataView(bytes.buffer,bytes.byteOffset,8).getFloat64(0,true)>1);}
   if(mounted){const host=s.field3b64,area=nil(host)?null:use('castNativeXmasDecorationArea',h=>castNativeStartupArea(h,world),host),region=use('getNativeXmasDecorationRegion',(a,t)=>createNativeAreaPermissions(world).invoke(a,t,0xb0,3),area,area?.field0);mounted=covers(region,rect);}
   if(mounted){v(actor,0x174,0);v(actor,0x17c,1);const table=s.field0;s.flag3c6c=0;s.field3c70=0;s.field3b6c=-50000;s.flag3b78=1;dispatch(actor,table,0x2a8,5,-1);release('HungA','HangingA');}
   else{v(actor,0x174,1);v(actor,0x17c,0);s.flag3c6c=0;s.field3c70=0;s.field3b6c=0;release(first,second);}
   cleanup.pop()();
  }
  function covers(region,rect){
   const manager=region.field2c;if(!nil(manager))return (Number(world.invokeNativeXmasDecorationRegionVirtual===undefined?createNativeAreaPermissions(world).modifier(manager,manager.field0,0,region.field30,rect):call('invokeNativeXmasDecorationRegionVirtual',manager,manager.field0,0,region.field30,rect))&255)!==0;
   if(rect.field0<region.field1c||rect.field0>region.field24||rect.field4<region.field20||rect.field4>region.field28||rect.field8<region.field1c||rect.field8>region.field24||rect.fieldc<region.field20||rect.fieldc>region.field28)return false;
   const needed=Math.imul((rect.fieldc-rect.field4)|0,(rect.field8-rect.field0)|0);word(12,0);word(8,0);if((region.field4|0)<=0)return false;word(4,0);for(const o of[0xc0,0xc4,0xc8])views.pointers.delete(o);const out=views.record(0xc0,16);
   while(word(8)<(region.field4|0)){const cells=region.field0,cell=createNativeHeapRecordViews(heap,cells).record(word(4),16);
    if(rect.field0<cell.field8&&rect.field4<cell.fieldc&&rect.field8>cell.field0&&rect.fieldc>cell.field4){out.field0=Math.max(rect.field0,cell.field0);out.field4=Math.max(rect.field4,cell.field4);out.field8=Math.min(rect.field8,cell.field8);out.fieldc=Math.min(rect.fieldc,cell.fieldc);}else out.field0=out.field4=out.field8=out.fieldc=0;
    const height=(out.fieldc-out.field4)|0,width=(out.field8-out.field0)|0,total=(word(12)+Math.imul(height,width))|0;word(12,total);if(total>=needed)return true;word(8,(word(8)+1)|0);word(4,(word(4)+16)|0);
   }return false;
  }
 });}
 const droppedOrnament=(actor,...args)=>{if(light(actor))fail('Ornament owner');return dropped(actor,...args);};
 // Light Host2080: preserve signed threshold directions and the second
 // increment/decrement. These are the original instructions, not a timer rewrite.
 function* runLightUpdateTask(actor,runBase){if(!light(actor))fail('Light owner');yield*resolveNativeTaskResultTask(runBase(actor.execution.field3430));const s=actor.execution;
  if(s.flag3c6c||(Number(v(actor,0x170))&255)===0){const counter=s.field3c70,stack=s.field3c24.field114;if((stack.field90|0)<=(stack.field98|0)){
   let group=null;if(counter>=0){let next=(counter+1)|0;s.field3c70=next;if(counter===0)group='BlinkOnA';else{s.field3c70=(next+1)|0;if(next===1)group='HangingB';}
    if(group)push(s.field3c24,group);if((s.field3c70|0)<Math.imul(s.field3c74,20))s.field3c70=-1;
   }else{const next=(counter-1)|0;s.field3c70=next;if(counter===-1)group='BlickOffA';else{s.field3c70=(next-1)|0;if(next===-2)group='HangingA';}
    if(group)push(s.field3c24,group);if((s.field3c70|0)>Math.imul(s.field3c74,-20))s.field3c70=0;
   }
  }}v(actor,0x1f8);
 }
 const playback=createNativeFilmstripPlayback(world),push=(film,name)=>world.selectNativeXmasDecorationGroup===undefined?playback.selectNamed(film,name):call('selectNativeXmasDecorationGroup',film,name);
 function foley(actor,event,flavor){const isLight=light(actor);return frame(actor,isLight?20:40,(_heap,_raw,views)=>{const base=()=>world.playNativeXmasDecorationBaseFoley===undefined?createNativeAlpoEventSound(world,dispatch).handle(actor,event,flavor):call('playNativeXmasDecorationBaseFoley',actor,event,flavor);
  if(!isLight){if(event!==1&&event!==5)return base();const table=actor.execution.field0,index=random(world.nextRandom)%2;return dispatch(actor,table,0x2a4,views.record(event===1?20:0,20),index,0,100,0,0);}
  if(event===5){const table=actor.execution.field0,pan=world.pickNativeXmasDecorationPan===undefined?(random(world.nextRandom)%2===0?-90:90):call('pickNativeXmasDecorationPan',-90,90),index=(Number(v(actor,0x2b8,50))&255)?0:1;dispatch(actor,table,0x2a4,views.record(0,20),index,0,100,pan,0);}return base();
 });}
 function invoke(actor,table,slot,...args){const method={0x19c:dropped,0x1a4:dropTest,0x200:removed,0x2a8:foley,0x2e0:resources,0x2e4:properties}[slot];if(method)return method(actor,...args);if(slot===0x2ec)return actor.execution.field3c68=args[0]|0;if(slot===0x2f0)return actor.execution.field3c68;if(light(actor)&&slot===0x2f4)return actor.execution.field3c74=args[0]|0;if(light(actor)&&slot===0x2f8)return actor.execution.field3c74;fail('recovered decoration slot');}
 return{invoke,construct,tail,resources,destroy,properties,dropTest,removed,dropped,droppedOrnament,foley,runLightUpdateTask,runLightUpdate:(...args)=>runNativeSynchronousTask(runLightUpdateTask(...args))};
}
