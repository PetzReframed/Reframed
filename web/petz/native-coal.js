import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeCaseOptions} from './native-case-options.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeSpriteTreatBox} from './native-sprite-treat-box.js';
import {createNativeFilmstripColorRemap} from './native-filmstrip-color-remap.js';
import {NATIVE_TOY_COLOR_COUNT} from './native-toy-color-menu.js';
import {isCustomToyColor} from './toy-paint-color.js';

// Coal Bag.toy selector1, Sprite_Coal_X1. Its three sizes are module-specific
// animation variants. Decoration persistence is sequential, unlike Carrot's
// position lookup; original properties1590 leave absent counter bytes intact.
export const NATIVE_COAL_GROUPS=Object.freeze(Object.fromEntries(['Grabbed','Dropped','Resting'].map(prefix=>[prefix.toLowerCase(),Object.freeze(['A','B','C'].map(s=>prefix+s))])));
export const isNativeCoalTable=table=>nativeFamilyRoomToyKind(table)==='coal'&&table.module.container==='Toyz/Coal Bag.toy';
const CURRENT='Coal IDCurrent Key',TOTAL='Coal IDTotal Key',nil=p=>p===null||p===0;
// Port addition: color does not occupy the original module's native fields.
const colors=new WeakMap(),colorKey=actor=>nativeRuntimeMemoryFor(actor)?.owner(actor)??actor;
export const nativeCoalColor=actor=>colors.get(colorKey(actor))??2;
export function rememberNativeCoalColor(actor,color){if(!isCustomToyColor(color)&&(!Number.isInteger(color)||color<0||color>=NATIVE_TOY_COLOR_COUNT))throw Error('Native Coal requires a valid color.');colors.set(colorKey(actor),color);return color;}
export function createNativeCoal(world,invokeVirtual){
 const fail=name=>{throw Error(`Native Coal requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const result=world[name].call(world,...args);if(result?.then)fail(`synchronous ${name}`);return result;};
 const dispatch=(...args)=>(invokeVirtual??createNativeToyUpdateVirtuals(world))(...args),virtual=(actor,slot,...args)=>dispatch(actor,actor.execution.field0,slot,...args);
 const readFn=()=>world.readNativeCoalOption??((...args)=>createNativeOptionStorage(world).read(...args));
 const writeFn=()=>world.writeNativeCoalOption??((...args)=>createNativeOptionWriting(world).write(...args));
 const removeFn=()=>world.removeNativeCoalOption??((...args)=>createNativeCaseOptions(world).removeOption(...args));
 const group=(actor,type)=>NATIVE_COAL_GROUPS[type][actor.execution.field3c68]??fail('size group index');
 const random=fn=>{const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');return n>>2;};
 function scratch(actor,size,body){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeCoalStackBytes',actor,size);if(!(bytes instanceof Uint8Array)||bytes.length!==size)fail(`${size} automatic bytes`);const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);try{const result=body(heap,raw,views);heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}}
 function tail(actor){const s=actor.execution;s.flag365e=1;s.flag3661=1;s.flag3662=1;s.flag366a=0;s.flag3669=1;return actor;}
 function setColor(actor,color){const previous=nativeCoalColor(actor);rememberNativeCoalColor(actor,color);if(color!==2||previous!==2){createNativeFilmstripColorRemap(world).toyColor(actor.execution.field3c24,30,color);virtual(actor,0x4c,1);}return color;}
 function resources(actor){const rand=world.nextRandom;if(typeof rand!=='function')fail('nextRandom');actor.execution.field3c68=random(rand)%3;const resources=createNativeSpriteTreatBox(world);resources.filmstrip(actor,'field3c24','\\Art\\Sprites\\Toyz\\BagC_X1\\Coal_X1.spr');resources.banner(actor,'\\Art\\Sprites\\Toyz\\BagC_X1\\BEvent_Coal_X1.txt');}
 function properties(actor,first){return scratch(actor,0x410,(h,raw,v)=>{
  const s=actor.execution,point=virtual(actor,0x34,v.record(8,8)),x=point.field0|0,y=point.field4|0;
  if(x!==0||y!==0){
   const format=world.sprintf;if(typeof format!=='function')fail('sprintf');
   const current=h.bytes(raw,0x10,256),total=h.bytes(raw,0x110,256),physical=h.bytes(raw,0x210,256),size=h.bytes(raw,0x310,256),index=v.record(0,4),count=v.record(4,4),name=h.bytes(actor,0x3696);
   format.call(world,current,CURRENT);format.call(world,total,TOTAL);const read=readFn();
   read.call(world,world.global6658d0,current,h.bytes(raw,0,4),4,3,0);read.call(world,world.global6658d0,total,h.bytes(raw,4,4),4,3,0);
   if(index.field0===((count.field0-1)|0))count.field0=-1;
   format.call(world,physical,"%s %d's Physical",name,index.field0);read.call(world,world.global6658d0,physical,h.bytes(actor,0x3669,1),1,3,0);
   format.call(world,size,"%s %d's Size",name,index.field0);read.call(world,world.global6658d0,size,h.bytes(actor,0x3c68,4),4,3,0);
   format.call(world,size,"%s %d's Color",name,index.field0);const color=new Uint8Array(4);new DataView(color.buffer).setInt32(0,2,true);read.call(world,world.global6658d0,size,color,4,3,0);setColor(actor,new DataView(color.buffer).getInt32(0,true));
   const write=writeFn();index.field0=(index.field0+1)|0;write.call(world,world.global6658d0,current,h.bytes(raw,0,4),4,3);write.call(world,world.global6658d0,total,h.bytes(raw,4,4),4,3);
   virtual(actor,0x17c,1);s.field3b6c=-50000;s.flag3b78=1;
  }
  if(!(Number(first)&255))return;
  for(const [index,value]of[[2,46],[6,1],[7,24]])virtual(actor,0x190,index,value);
  const rand=world.nextRandom;if(typeof rand!=='function')fail('nextRandom');
  // The first draw precedes both the live size and table reads (1734..1747).
  const firstDraw=random(rand),size=s.field3c68,firstTable=s.field0;dispatch(actor,firstTable,0x190,8,((Math.imul(size,10))+(firstDraw%6))|0);
  for(const[index,base,mod]of[[9,5,11],[10,28,5]]){const table=s.field0,value=base+random(rand)%mod;dispatch(actor,table,0x190,index,value);}
  virtual(actor,0x190,12,10);const table=s.field0,value=10+random(rand)%6;dispatch(actor,table,0x190,26,value);
 });}
 function grabbed(actor){return createNativeToyPickup(world,dispatch).pickup(actor,group(actor,'grabbed'));}
 function removed(actor,host,grabbedName){return createNativeToySceneMembership(world).removed(actor,host,grabbedName,group(actor,'resting'));}
 function saveDecoration(actor,destroyBase){return scratch(actor,0x40c,(h,raw,v)=>{
  function persist(){
   const s=actor.execution,getShell=world.getShlGlobals;if(typeof getShell!=='function')fail('getShlGlobals');const shell=()=>getShell.call(world),index=v.record(0,4);index.field0=-1;
   if(nil(shell())||!shell().flag2c||(!nil(shell())&&!shell().field30)||call('getNativeShellGlobalStorage').global668a84.flag10||!(Number(virtual(actor,0x178))&255)||(s.field39a8&0x200))return;
   const format=world.sprintf;if(typeof format!=='function')fail('sprintf');const current=h.bytes(raw,0x30c,256),total=h.bytes(raw,0xc,256),physical=h.bytes(raw,0x20c,256),size=h.bytes(raw,0x10c,256),name=h.bytes(actor,0x3696);
   format.call(world,current,CURRENT);format.call(world,total,TOTAL);readFn().call(world,world.global6658d0,total,h.bytes(raw,0,4),4,3,0);if(index.field0<0)index.field0=0;
   format.call(world,physical,"%s %d's Physical",name,index.field0);format.call(world,size,"%s %d's Size",name,index.field0);
   if(!shell().flag2d||s.flag3669){const remove=removeFn();remove.call(world,world.global6658d0,physical);remove.call(world,world.global6658d0,size);format.call(world,size,"%s %d's Color",name,index.field0);remove.call(world,world.global6658d0,size);return;}
   const write=writeFn();write.call(world,world.global6658d0,physical,h.bytes(actor,0x3669,1),1,3);write.call(world,world.global6658d0,size,h.bytes(actor,0x3c68,4),4,3);
   format.call(world,size,"%s %d's Color",name,index.field0);const color=new Uint8Array(4);new DataView(color.buffer).setInt32(0,nativeCoalColor(actor),true);write.call(world,world.global6658d0,size,color,4,3);
   index.field0=(index.field0+1)|0;v.record(4,4).field0=0;write.call(world,world.global6658d0,current,h.bytes(raw,4,4),4,3);write.call(world,world.global6658d0,total,h.bytes(raw,0,4),4,3);
  }
  try{persist();}catch(error){if(Number.isInteger(error?.nativeCode)&&destroyBase)destroyBase();throw error;}if(destroyBase)destroyBase();
 });}
 // Complete1820..1b01: both corners must fit CLOSED bounds. This differs from
 // the Carrot centre-point half-open check, including at rectangle edges.
 function dropped(actor){return scratch(actor,0x38,(h,raw,v)=>{
  const s=actor.execution;for(const offset of[0xc,0x28,0x2c,0x30])v.pointers.add(offset);
  const vector=v.record(0xc,12),predicate=v.record(0x28,16),output=createNativeWorldFrameOutput(world);vector.field0=null;vector.field4=0;vector.field8=0;let predicateLive=false;
  const regionCount=r=>nil(r.field2c)?r.field4|0:call('invokeNativeCoalRegionVirtual',r.field2c,r.field2c.field0,8,r.field30)|0;
  const regionRect=(r,i)=>{if(!nil(r.field2c))return call('invokeNativeCoalRegionVirtual',r.field2c,r.field2c.field0,0x10,r.field30);const b=h.bytes(r.field0,Math.imul(i,16),16),d=new DataView(b.buffer,b.byteOffset,16);return{field0:d.getInt32(0,true),field4:d.getInt32(4,true),field8:d.getInt32(8,true),fieldc:d.getInt32(12,true)};};
  try{
   vector.field0=call('allocateNativePetConstruction',0);if(nil(vector.field0))fail('successful PetzNew(0)');
   const rect=virtual(actor,0x28),left=rect.field0|0,right=rect.field8|0,top=rect.field4|0,bottom=rect.fieldc|0;
   const contains=r=>left>=r.field0&&left<=r.field8&&top>=r.field4&&top<=r.fieldc&&right>=r.field0&&right<=r.field8&&bottom>=r.field4&&bottom<=r.fieldc;
   output.constructPredicate(predicate,0);predicateLive=true;
   const queryWorld=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const x=Reflect.get(o,k,o);return typeof x==='function'?x.bind(world):x;}});
   createNativeSceneCandidateQuery(queryWorld).query(world.global66a820,vector,predicate,0);predicateLive=false;output.destroyPredicate(predicate);
   let blocked=false,rows=vector.field0;for(let i=0;i<(vector.field4|0);i++){const candidate=h.readPointer(rows,i*4);if(candidate!==actor){const cursor=world.getCursorSprite===undefined?world.global66a338:call('getCursorSprite');if(candidate!==cursor&&contains(dispatch(candidate,candidate.execution.field0,0x28))){blocked=true;break;}rows=vector.field0;}}
   const area=world.global66a820,region=world.invokeNativeCoalAreaVirtual===undefined?createNativeAreaPermissions(world).invoke(area,area.field0,0xb0,11):call('invokeNativeCoalAreaVirtual',area,area.field0,0xb0,11),bytes=h.bytes(actor,0x3bd0,8),speed=new DataView(bytes.buffer,bytes.byteOffset,8).getFloat64(0,true);let placed=false;
   if(!blocked&&(speed<=1.5||Number.isNaN(speed))&&regionCount(region)>0)for(let i=0;i<regionCount(region)&&!placed;i++)if(contains(regionRect(region,i)))placed=true;
   let first,second;
   if(!placed){virtual(actor,0x174,1);virtual(actor,0x17c,0);s.field3b6c=0;second=group(actor,'resting');first=group(actor,'dropped');}
   else{virtual(actor,0x174,0);virtual(actor,0x17c,1);s.field3b6c=-50000;s.flag3b78=1;const empty=world.getEmptySprite===undefined?world.global66acf8:call('getEmptySprite');if(empty===undefined)fail('original EmptySprite');if(world.notifyNativeCoalEvent===undefined)createNativeAlpoDestruction(world).notify(13,actor,empty,0);else call('notifyNativeCoalEvent',13,actor,empty,0);virtual(actor,0x2a8,5,-1);first=second=group(actor,'resting');}
   if(world.releaseNativeCoalToy===undefined)createNativeToyPickup(world,dispatch).release(actor,first,second);else call('releaseNativeCoalToy',actor,first,second);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(predicateLive)output.destroyPredicate(predicate);if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);}throw error;}
  if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);
 });}
 return{tail,resources,properties,setColor,grabbed,removed,saveDecoration,dropped};
}
