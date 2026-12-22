import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from './native-family-room-toy-construction.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {nativeToyDispenserPath} from './native-breed-load-info.js';
import {createNativePetStartupWorldReferences,castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeCoal,isNativeCoalTable,nativeCoalColor,rememberNativeCoalColor} from './native-coal.js';
import {openNativeToyColorMenu} from './native-toy-color-menu.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeCaseOptions} from './native-case-options.js';
import {nativeSavedToyReadIdentity} from './native-saved-toy-read-identity.js';
import {nativePersistentRetirement} from './native-persistent-retirement.js';
import {createNativeFilmstripColorRemap} from './native-filmstrip-color-remap.js';

// Coal Bag.toy Sprite_BagC_X1 has its own ToySprite subclass. The contained
// item is selector1 Sprite_Coal_X1; returning adjective46 items are retired.
export const isNativeCoalBagTable=t=>nativeFamilyRoomToyKind(t)==='coalbag'&&t.module.container==='Toyz/Coal Bag.toy';
export const isNativeCoalBagHostTable=t=>nativeFamilyRoomToyHostKind(t)==='coalbag'&&t.module.container==='Toyz/Coal Bag.toy';
export const NATIVE_COAL_BAG_SLOTS=Object.freeze([0x194,0x1a4,0x1a8,0x1ac,0x2a8,0x2e4,0x2e8,0x2ec,0x2f0]);
const nil=x=>x===null||x===0,half=x=>Math.trunc((x|0)/2)|0;
// Frame-local coal silhouettes exclude the folded sack rim and its shadows,
// which share the coal's palette ramp. AwayA's first frame also contains UI art.
const restingCoal=[[17,34],[17,34],[17,34],[20,35],[17,37],[17,37],[17,37],[17,37],[18,34],[20,29]];
const grabbedCoal=[[17,35],[17,35],[17,35],[17,34],[17,35],[17,36],[17,37],[17,37],[17,36],[18,34],[23,27]];
const coalRows={
 GrabbedA:[grabbedCoal],
 DroppedA:[grabbedCoal,
  [[16,34],[16,34],[16,34],[16,34],[16,35],[16,36],[16,36],[16,36],[16,36],[18,32],[20,28],[22,25]],
  [[17,35],[17,35],[17,35],[17,34],[17,35],[17,36],[17,37],[17,37],[17,37],[17,37],[21,30],[25,28]],
  [...Array(6).fill([17,38]),[17,37],[17,35],[17,34],[17,33],[17,33],[18,33],[19,32],[21,30],[24,27]],
  [...Array(13).fill([17,38]),[17,31],...Array(4).fill([19,31]),[19,37],[19,35],[20,31],[22,29]],
  [...Array(12).fill([17,38]),[19,38],...Array(4).fill([19,37]),[19,34],[19,31],[20,31],[21,29],[23,27]],
  [...Array(12).fill([17,38]),...Array(4).fill([22,37]),[22,36],[19,30],[19,30],[19,31],[21,28]],
  [...Array(8).fill([17,32]),[22,33],[22,34],[23,36],[23,37],[23,37],[23,36],[23,32],[23,28],[24,27]],restingCoal],
 RestingA:[restingCoal],
 AwayA:[[[0,0],[0,0],[17,20],[13,24],[14,19]],[[0,0],[17,22],[14,25],[13,23]],[[0,0],[17,21],[14,23],[13,24],[14,22]],[[17,20],[16,21],[14,24],[13,26],[13,24],[15,21]],[[14,22],[13,23],[12,24],[12,25],[12,26],[13,23],[15,20]]]
};
function coalPixel(sprite,frame,x,y){const h=nativeRuntimeMemoryFor(sprite),bytes=h.bytes(sprite.field10),end=bytes.indexOf(0),name=String.fromCharCode(...bytes.subarray(0,end));if(name==='AwayA'&&frame===0){x-=108;y-=46;}const row=coalRows[name]?.[frame]?.[y];return !!row&&x>=row[0]&&x<row[1];}
export function createNativeCoalBag(world,invokeVirtual){
 const fail=n=>{throw Error(`Native Coal Bag requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n].call(world,...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const dispatch=(...args)=>(invokeVirtual??createNativeToyUpdateVirtuals(world))(...args),virtual=(a,slot,...args)=>dispatch(a,a.execution.field0,slot,...args);
 function scratch(actor,size,body){const h=nativeRuntimeMemoryFor(actor),bytes=call('getNativeCoalBagStackBytes',actor,size);if(!(bytes instanceof Uint8Array)||bytes.length!==size)fail(`${size} automatic bytes`);const raw=h.registerStackStorage(bytes),v=createNativeHeapRecordViews(h,raw);try{const r=body(h,raw,v);h.releaseStackStorage(raw);return r;}catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}}
 function tail(actor){const s=actor.execution;s.flag365c=1;s.flag365d=1;s.flag365e=1;s.flag3660=1;s.field366c=5;for(const n of[0x3c68,0x3c6c,0x3c70,0x3c74])s['field'+n.toString(16)]=0;return actor;}
 function colorOptionKey(actor,saved=null){const s=actor.execution,name=nativeRuntimeMemoryFor(actor).bytes(actor,0x3696,256),end=name.indexOf(0);if(end<0)fail('terminated actor name');return (saved?.name??String.fromCharCode(...name.subarray(0,end)))+' '+(saved?.id??((s.field3694<<16)>>16))+"'s Coal Color";}
 function readColor(actor){if(world.global6658d0===undefined||nil(world.global6658d0))return;const value=new Uint8Array(4);new DataView(value.buffer).setInt32(0,2,true);const read=world.readNativeCoalOption??((...args)=>createNativeOptionStorage(world).read(...args));read.call(world,world.global6658d0,colorOptionKey(actor,nativeSavedToyReadIdentity(actor)),value,4,3,0);rememberNativeCoalColor(actor,new DataView(value.buffer).getInt32(0,true));}
 function colorFilms(actor,color,previous){if(color===2&&previous===2)return;const remap=createNativeFilmstripColorRemap(world);for(const film of [actor.execution.field3c24,actor.execution.field3c60])remap.toyColor(film,30,color,coalPixel);}
 function setColor(actor,color){const previous=nativeCoalColor(actor);rememberNativeCoalColor(actor,color);colorFilms(actor,color,previous);const host=actor.execution.field3430,h=nativeRuntimeMemoryFor(actor);for(let i=0;i<host.field114;i++){const child=h.readPointer(host.field110,i*4);if(isNativeCoalTable(child?.execution?.field0))createNativeCoal(world,dispatch).setColor(child,color);}virtual(actor,0x4c,1);return color;}
 function clicked(actor){return scratch(actor,76,(h,raw,views)=>openNativeToyColorMenu(world,actor,dispatch,h,raw,views,nativeCoalColor(actor)));}
 function destroy(actor,base){const s=actor.execution,shell=()=>call('getShlGlobals');try{if(!nil(shell())&&shell().flag2c&&shell().field30&&!call('getNativeShellGlobalStorage').global668a84.flag10&&(Number(virtual(actor,0x178))&255)&&!(s.field39a8&0x200)){const key=colorOptionKey(actor);if(shell().flag2d||nativePersistentRetirement(actor)){const color=new Uint8Array(4);new DataView(color.buffer).setInt32(0,nativeCoalColor(actor),true);const write=world.writeNativeCoalOption??((...args)=>createNativeOptionWriting(world).write(...args));write.call(world,world.global6658d0,key,color,4,3);}else{const remove=world.removeNativeCoalOption??((...args)=>createNativeCaseOptions(world).removeOption(...args));remove.call(world,world.global6658d0,key);}}}catch(error){if(Number.isInteger(error?.nativeCode))base();throw error;}return base();}
 function properties(actor,first){const previous=nativeCoalColor(actor);readColor(actor);colorFilms(actor,nativeCoalColor(actor),previous);if(!(Number(first)&255))return;const s=actor.execution;for(const[k,n]of[[2,45],[6,9],[7,10]])virtual(actor,0x190,k,n);const rand=world.nextRandom;if(typeof rand!=='function')fail('nextRandom');for(const[k,base,mod]of[[8,55,11],[9,55,11],[10,28,5],[19,15,11],[26,5,11]]){const table=s.field0,r=rand.call(world);if(!Number.isInteger(r)||r<0||r>32767)fail('MSVCRT rand');dispatch(actor,table,0x190,k,base+(r>>2)%mod);}}
 function dispense(actor){const value=createNativeDownloadLoading(world,nativeRuntimeMemoryFor(actor)).load(2,nativeToyDispenserPath(actor),1);if(nil(value))return null;if(nativeFamilyRoomToyKind(value?.execution?.field0)==='coal')return value;return call('castNativeHostToyDownload',value,'XDownload','ToySprite');}
 function newCoal(actor){const item=virtual(actor,0x2f0);if(nil(item))return;virtual(item,0x2d8,1,0);createNativeCoal(world,dispatch).setColor(item,nativeCoalColor(actor));return invokeHost(actor,actor.execution.field3430.field0,0x14,item,0);}
 function hostStuff(actor){createNativeHostInitialization(actor,world).init(actor.execution.field3430,1,0,0);return virtual(actor,0x2ec);}
 function moveInside(actor,item,from){return scratch(actor,8,(h,raw,v)=>{
  const s=actor.execution;if(virtual(item,0x18c,2)===46&&!nil(from)){virtual(item,0x6c,1);return 1;}
  const rect=createNativeHeapRecordViews(h,actor).record(0x3c68,16),x=half((s.field3c70+s.field3c68)|0),y=half((s.field3c74+s.field3c6c)|0);
  virtual(item,0x38,v.record(0,8),x,y);virtual(item,0x22c,rect);createNativeSceneMembership(world).moveToArea(world.global66a810,item,s.field3430,-1);return 1;
 });}
 function accepts(actor,item){return scratch(actor,8,(_h,_raw,v)=>{
  const s=actor.execution,point=virtual(item,0x34,v.record(0,8)),inside=(x,y)=>x>=s.field3c68&&x<s.field3c70&&y>=s.field3c6c&&y<s.field3c74;
  if(!inside(point.field0,point.field4)){const shell=call('getShlGlobals');if(!inside(shell.field2f8,shell.field2fc))return 0;}
  if((Number(virtual(item,0x15c))&255)&&(Number(virtual(actor,0x1a8))&255))return 2;
  return nil(s.field3b64)||nil(castNativeStartupArea(s.field3b64,world))?0:1;
 });}
 function queryWithPredicate(predicate,body){const output=createNativeWorldFrameOutput(world);output.constructPredicate(predicate,0);const proxy=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const x=Reflect.get(o,k,o);return typeof x==='function'?x.bind(world):x;}});let result;try{result=body(createNativeSceneCandidateQuery(proxy));}catch(error){if(Number.isInteger(error?.nativeCode))output.destroyPredicate(predicate);throw error;}output.destroyPredicate(predicate);return result;}
 // Complete1ed0..20bd, including final clipping even when moved/force is false.
 function fixRects(actor,force){return scratch(actor,0x1c,(h,raw,v)=>{
  const s=actor.execution;for(const n of[0,4,8,0x10])v.pointers.add(n);const predicate=v.record(0,16),vector=v.record(0x10,12);vector.field0=null;vector.field4=0;vector.field8=0;
  try{
   vector.field0=call('allocateNativePetConstruction',0);if(nil(vector.field0))fail('successful PetzNew(0)');queryWithPredicate(predicate,q=>q.enumerate(s.field3430,vector,predicate,0));
   if((Number(virtual(actor,0x238))&255)||(Number(force)&255)){
    virtual(actor,0x23c,0);const rect=virtual(actor,0x28);s.field3c68=rect.field0;s.field3c70=rect.field8;s.field3c6c=rect.field4;s.field3c74=rect.fieldc;
    let parent=null;const host=s.field3b64;if(!nil(host)){parent=call('castNativeHost',actor,host,'AlpoSprite');}
    // The dead Match storage is reused for the temporary Case smart pointer.
    v.pointers.add(0xc);const temporary=createNativePetStartupWorldReferences(world).caseReference(predicate),match=parent===temporary.fieldc;
    const previous=temporary.field8;temporary.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(previous!==temporary)createNativeReferenceLink(world).detach(temporary);s.field3c74=(s.field3c6c+(match?20:25))|0;
    const point=createNativeHeapRecordViews(h,raw).record(0,8);
    for(let i=0;i<(vector.field4|0);i++){
     const y=half((s.field3c74+s.field3c6c)|0),x=half((s.field3c68+s.field3c70)|0),child=h.readPointer(vector.field0,i*4);
     virtual(child,0x38,point,x,y);
    }
   }
   const count=vector.field4|0;if(count!==0){const child=h.readPointer(vector.field0,(count-1)*4),rect=createNativeHeapRecordViews(h,actor).record(0x3c68,16);virtual(child,0x22c,rect);}
  }catch(error){if(Number.isInteger(error?.nativeCode)&&!nil(vector.field0))call('freeNativePetConstruction',vector.field0);throw error;}
  if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);
 });}
 function removed(actor){
  const count=scratch(actor,16,(_h,_raw,v)=>queryWithPredicate(v.record(0,16),q=>q.count(actor.execution.field3430,v.record(0,16),0)));
  if(count===0)virtual(actor,0x2ec);
  // The module wrapper then invokes original Alpo Host callback4a7e00.
  const s=actor.execution,parent=()=>{const host=s.field3b64;return nil(host)?null:call('castNativeHost',actor,host,'AlpoSprite');};
  if(!nil(parent()))virtual(parent(),0x1ac,1);virtual(actor,0x4c,1);
 }
 function invokeHost(actor,table,slot,...args){if(world.invokeNativeCoalBagHostVirtual!==undefined||!isNativeCoalBagHostTable(table))return call('invokeNativeCoalBagHostVirtual',actor,table,slot,...args);if(slot===0x14)return moveInside(actor,...args);if(slot===0x2c)return removed(actor);fail(`Host slot ${slot.toString(16)}`);}
 function invoke(actor,table,slot,...args){if(!isNativeCoalBagTable(table))fail('canonical module table');if(slot===0x194)return clicked(actor);if(slot===0x1a4)return accepts(actor,...args);if(slot===0x1a8)return 1;if(slot===0x1ac)return fixRects(actor,...args);if(slot===0x2a8)return createNativeAlpoEventSound(world,dispatch).handle(actor,...args);if(slot===0x2e4)return properties(actor,...args);if(slot===0x2e8)return hostStuff(actor);if(slot===0x2ec)return newCoal(actor);if(slot===0x2f0)return dispense(actor);fail(`slot ${slot.toString(16)}`);}
 return{tail,properties,setColor,clicked,destroy,dispense,newCoal,hostStuff,moveInside,accepts,fixRects,removed,invoke,invokeHost};
}
