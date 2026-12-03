import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeSpriteSeed,NATIVE_SPRITE_SEED_GROUPS} from './native-sprite-seed.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {readingPrivateGardenPlant} from './native-saved-toy-read-identity.js';
import {nativeSceneOfAreaTable} from './native-scene-area-tables.js';

// Carrot Seeds.toy Sprite_Seed_C1: an extended Sprite_Seed, not the Daisy
// module. Its head is +3c98; +3c90 is the six-way Snow decoration orientation.
// Constructor1110, restoration1640/16a0, removal19d0 and persistence1230.
export const NATIVE_CARROT_ORIENTATIONS=Object.freeze(['UsedBA','UsedBB','UsedBC','UsedBD','UsedBE','UsedBF']);
export const isNativeCarrotSeedTable=t=>nativeFamilyRoomToyKind(t)==='seed'&&t.module.container==='Toyz/Carrot Seeds.toy';
export const isBackYardRoot=s=>Boolean(s.flag3c70&&nativeSceneOfAreaTable(s.field3b64?.field0)==='backYard');
const CURRENT='Carrot IDCurrent Key',TOTAL='Carrot IDTotal Key';
const nil=x=>x===null||x===0;
export function createNativeCarrotSeed(world,invokeVirtual){
 const fail=n=>{throw Error(`Native Carrot Seed requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n].call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const dispatch=(a,t,s,...args)=>(invokeVirtual??createNativeToyUpdateVirtuals(world))(a,t,s,...args);
 const virtual=(a,s,...args)=>dispatch(a,a.execution.field0,s,...args);
 const readFn=()=>world.readNativeCarrotOption??((...a)=>createNativeOptionStorage(world).read(...a));
 const writeFn=()=>world.writeNativeCarrotOption??((...a)=>createNativeOptionWriting(world).write(...a));
 const push=(film,name)=>world.selectNativeToyFilmstrip4351a0===undefined?createNativeFilmstripPlayback(world).selectNamed(film,name):call('selectNativeToyFilmstrip4351a0',film,name);
 const orientation=index=>NATIVE_CARROT_ORIENTATIONS[index]??fail(`orientation ${index}`);
 function scratch(actor,size,body){
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeCarrotSeedStackBytes',actor,size);
  if(!(bytes instanceof Uint8Array)||bytes.length!==size)fail(`${size} automatic bytes`);
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);
  try{const result=body(heap,raw,views);heap.releaseStackStorage(raw);return result;}
  catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function tail(actor){const s=actor.execution;s.flag365e=1;s.flag3661=1;s.flag3662=1;s.flag366a=0;s.flag3669=1;s.field3c90=-1;s.flag3c94=1;return actor;}
 // +2fc1640 is distinct from inherited SetLive2f0: this is a loose, grabable
 // Snow decoration. It clears live/seed flags and disables pet interaction.
 function restored(actor){const s=actor.execution;for(const o of[0x3661,0x3662,0x365c,0x365d,0x365e,0x3660,0x3669,0x3c68,0x3c70])s['flag'+o.toString(16)]=0;
  for(const o of[0x366a,0x3667,0x3665])s['flag'+o.toString(16)]=1;s.field366c=5;
 }
 function properties(actor,first,host){return scratch(actor,0x31c,(h,raw,v)=>{
  const s=actor.execution,point=v.record(0x14,8),pointResult=virtual(actor,0x34,point),x=pointResult.field0|0,y=pointResult.field4|0;
  const word=offset=>v.record(offset,4),savedPoint=v.record(8,8),count=word(0x10),name=h.bytes(actor,0x3696);
  let found=-1;
  if((x!==0||y!==0)&&!readingPrivateGardenPlant(actor)){
   const sprintf=world.sprintf;if(typeof sprintf!=='function')fail('sprintf');
   const total=h.bytes(raw,0x11c,256),location=h.bytes(raw,0x21c,256),key=h.bytes(raw,0x1c,256);
   sprintf.call(world,total,TOTAL);count.field0=0;
   const read=readFn();read.call(world,world.global6658d0,total,h.bytes(raw,0x10,4),4,3,0);
   for(let i=0;i<(count.field0|0)&&found===-1;i++){
    savedPoint.field0=0;savedPoint.field4=0;sprintf.call(world,location,"%s %d's Location",name,i);
    read.call(world,world.global6658d0,location,h.bytes(raw,8,8),8,3,0);
    if(savedPoint.field0===x&&savedPoint.field4===y)found=i;
   }
   if(found>=0){
    virtual(actor,0x2fc);sprintf.call(world,key,"%s %d's Physical",name,found);
    read.call(world,world.global6658d0,key,h.bytes(actor,0x3669,1),1,3,0);
    sprintf.call(world,key,"%s %d's Orientation",name,found);
    read.call(world,world.global6658d0,key,h.bytes(actor,0x3c90,4),4,3,0);
    // The original uses entry4 for orientation0 at1830; preserve that oddity.
    push(s.field3c24,orientation(s.field3c90===0?4:s.field3c90));
    for(const[k,value]of[[28,1],[12,1],[11,1],[8,100]])virtual(actor,0x190,k,value);
    virtual(actor,0x38,point,savedPoint.field0,savedPoint.field4);s.field3b6c=-50000;s.flag3b78=1;
   }
  }
  const firstByte=Number(first)&255,rand=world.nextRandom;if(typeof rand!=='function')fail('nextRandom');
  const random=()=>{const n=rand.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');return n>>2;};
  if(firstByte){
   for(const[k,value]of[[2,31],[6,3],[7,27],[8,20]])virtual(actor,0x190,k,value);
   for(const[k,base]of[[9,10],[10,28],[11,25]]){const table=s.field0,value=base+random()%11;dispatch(actor,table,0x190,k,value);}
   virtual(actor,0x190,12,1);const table=s.field0,value=15+random()%11;dispatch(actor,table,0x190,26,value);virtual(actor,0x190,28,100);
  }
  const previous=s.field3c90;s.field3c6c=0;if(previous===-1)s.field3c90=random()%6;
  // The inherited first=true body is RET. The false branch restores ordinary
  // living growth only when the live physical byte is nonzero after option reads.
  if(s.flag3669&&!firstByte)createNativeSpriteSeed(world,dispatch).adjectives(actor,0,host);
 });}
 function removed(actor,host){const s=actor.execution;let resting;
  if(s.flag3c68&255)resting='RestingA';
  else if(s.flag3c70&255){resting=NATIVE_SPRITE_SEED_GROUPS.planted[(s.field3c78+Math.imul(s.field3c6c,6))|0];if(resting===undefined)fail('planted group index');}
  else resting=(Number(virtual(actor,0x170))&255)?'RestingB':orientation(s.field3c90);
  return createNativeToySceneMembership(world).removed(actor,host,(s.flag3c68&255)?'GrabbedA':'GrabbedB',resting);
 }
 // Complete module +19c1a60..1ed6. A nonseed can decorate regions11/12,
 // subject to overlap and <=1.5 speed (unordered x87 comparison also passes).
 function dropped(actor,droppedName,restingName){return scratch(actor,0x34,(h,raw,v)=>{
  const s=actor.execution;for(const offset of[0x18,0x24,0x28,0x2c])v.pointers.add(offset);
  const vector=v.record(0x18,12),predicate=v.record(0x24,16),output=createNativeWorldFrameOutput(world);
  vector.field0=null;vector.field4=0;vector.field8=0;let predicateLive=false;
  const release=(first,second)=>world.releaseNativeCarrotToy===undefined?createNativeToyPickup(world,dispatch).release(actor,first,second):call('releaseNativeCarrotToy',actor,first,second);
  const contains=(r,x,y)=>x>=r.field0&&x<r.field8&&y>=r.field4&&y<r.fieldc;
  const region=index=>{const area=world.global66a820;return world.invokeNativeCarrotAreaVirtual===undefined?createNativeAreaPermissions(world).invoke(area,area.field0,0xb0,index):call('invokeNativeCarrotAreaVirtual',area,area.field0,0xb0,index);};
  const regionCount=r=>nil(r.field2c)?r.field4|0:call('invokeNativeCarrotRegionVirtual',r.field2c,r.field2c.field0,8,r.field30)|0;
  const regionRect=(r,i)=>{if(!nil(r.field2c))return call('invokeNativeCarrotRegionVirtual',r.field2c,r.field2c.field0,0x10,r.field30);const b=h.bytes(r.field0,Math.imul(i,16),16),d=new DataView(b.buffer,b.byteOffset,16);return{field0:d.getInt32(0,true),field4:d.getInt32(4,true),field8:d.getInt32(8,true),fieldc:d.getInt32(12,true)};};
  try{
   vector.field0=call('allocateNativePetConstruction',0);if(nil(vector.field0))fail('successful PetzNew(0)');
   if(s.flag3c68&255){release(droppedName,restingName);}
   else{
    const point=virtual(actor,0x34,v.record(8,8)),x=point.field0|0,rectTable=s.field0,y=point.field4|0;dispatch(actor,rectTable,0x28);
    output.constructPredicate(predicate,0);predicateLive=true;
    const queryWorld=new Proxy(world,{get(target,name){if(name==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const value=Reflect.get(target,name,target);return typeof value==='function'?value.bind(world):value;}});
    createNativeSceneCandidateQuery(queryWorld).query(world.global66a820,vector,predicate,0);
    predicateLive=false;output.destroyPredicate(predicate);
    let blocked=false,rows=vector.field0;
    for(let i=0;i<(vector.field4|0);i++){
     const candidate=h.readPointer(rows,i*4);
     if(candidate!==actor){const cursor=world.getCursorSprite===undefined?world.global66a338:call('getCursorSprite');
      if(candidate!==cursor&&contains(dispatch(candidate,candidate.execution.field0,0x28),x,y)){blocked=true;break;}
      rows=vector.field0;
     }
    }
    const permitted=region(11),orientationRegions=region(12);let onDecoration=false,zone=0;
    const b=h.bytes(actor,0x3bd0,8),speed=new DataView(b.buffer,b.byteOffset,8).getFloat64(0,true);
    if(!blocked&&(speed<=1.5||Number.isNaN(speed))&&regionCount(permitted)>0){
     for(let i=0;i<regionCount(permitted)&&!onDecoration;i++){
      if(contains(regionRect(permitted,i),x,y)){
       for(let j=0;j<regionCount(orientationRegions)&&zone===0;j++)if(contains(regionRect(orientationRegions,j),x,y)){j++;zone=j;}
       onDecoration=true;
      }
     }
    }
    if(!onDecoration){
     virtual(actor,0x174,1);virtual(actor,0x17c,0);virtual(actor,0x148,1);s.field3b6c=0;
     for(const[k,value]of[[2,31],[28,100],[12,50],[11,50],[8,20]])virtual(actor,0x190,k,value);
     release('GrabbedB','RestingB');
    }else{
     virtual(actor,0x174,0);virtual(actor,0x17c,1);virtual(actor,0x148,0);
     for(const[k,value]of[[2,47],[28,1],[12,1],[11,1],[8,100]])virtual(actor,0x190,k,value);
     s.field3b6c=-50000;s.flag3b78=1;
     const empty=world.getEmptySprite===undefined?world.global66acf8:call('getEmptySprite');if(empty===undefined)fail('original EmptySprite');
     if(world.notifyNativeCarrotEvent===undefined)createNativeAlpoDestruction(world).notify(13,actor,empty,0);else call('notifyNativeCarrotEvent',13,actor,empty,0);
     virtual(actor,0x2a8,5,-1);
     if(zone>0&&zone<4){let index=s.field3c90;if(index<3||index>=6)index=(call('nextRandom')>>2)%3+3;s.field3c90=index;}
     else if(zone>3&&zone<7){let index=s.field3c90;if(index<0||index>=3)index=(call('nextRandom')>>2)%3;s.field3c90=index;}
     const name=orientation(s.field3c90);release(name,name);
    }
   }
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(predicateLive)output.destroyPredicate(predicate);if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);}throw error;}
  if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);
 });}
 // Complete persistence prefix of1230; its caller must still execute the
 // original ToySprite body, including on native failure, before head deletion.
 function saveDecoration(actor,destroyBase){return scratch(actor,0x514,(h,raw,v)=>{
  function persist(){
  const s=actor.execution,getShell=world.getShlGlobals;if(typeof getShell!=='function')fail('getShlGlobals');
  const shell=()=>getShell.call(world),index=v.record(0,4);index.field0=-1;
  if(nil(shell())||!shell().flag2c||(!nil(shell())&&shell().field30===0)||call('getNativeShellGlobalStorage').global668a84.flag10)return;
  if(!(Number(virtual(actor,0x178))&255)||(s.field39a8&0x200)||!shell().flag2d||s.flag3669||s.flag3c68||isBackYardRoot(s))return;
  const sprintf=world.sprintf;if(typeof sprintf!=='function')fail('sprintf');
  const current=h.bytes(raw,0x414,256),total=h.bytes(raw,0x14,256),physical=h.bytes(raw,0x314,256),angle=h.bytes(raw,0x114,256),location=h.bytes(raw,0x214,256),name=h.bytes(actor,0x3696);
  sprintf.call(world,current,CURRENT);sprintf.call(world,total,TOTAL);
  readFn().call(world,world.global6658d0,total,h.bytes(raw,0,4),4,3,0);if(index.field0<0)index.field0=0;
  sprintf.call(world,physical,"%s %d's Physical",name,index.field0);sprintf.call(world,angle,"%s %d's Orientation",name,index.field0);sprintf.call(world,location,"%s %d's Location",name,index.field0);
  const write=writeFn();write.call(world,world.global6658d0,physical,h.bytes(actor,0x3669,1),1,3);write.call(world,world.global6658d0,angle,h.bytes(actor,0x3c90,4),4,3);
  const point=v.record(8,8),half=n=>Math.trunc((n|0)/2)|0,y=(s.field14c+s.field144)|0,x=(s.field148+s.field140)|0;point.field0=half(x);point.field4=half(y);
  write.call(world,world.global6658d0,location,h.bytes(raw,8,8),8,3);index.field0=(index.field0+1)|0;v.record(4,4).field0=0;
  write.call(world,world.global6658d0,current,h.bytes(raw,4,4),4,3);write.call(world,world.global6658d0,total,h.bytes(raw,0,4),4,3);
  }
  try{persist();}catch(error){if(Number.isInteger(error?.nativeCode)&&destroyBase)destroyBase();throw error;}
  if(destroyBase)destroyBase();
 });}
 return{tail,restored,properties,removed,dropped,saveDecoration};
}
