import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeWildWestProps} from './native-wild-west-props.js';
import {registerNativeScenePropTables,registerNativeScenePropModule,nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE,createNativeReferenceLink} from './native-reference-link.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';

const SHA='8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c',cache=new WeakMap(),views=new WeakMap(),nil=x=>x===null||x===0,ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
const INFO=Object.freeze({pump:[0x3c84,0x3c78],handle:[0x3c74,0x3c68],trough:[0x3c84,0x3c78],water:[0x3c74,0x3c68]});
export function nativeWildWestPumpTables(module){
 if(module?.container!=='Area/Wild West.env'||module.sha256!==SHA)throw Error('Native Wild West Pump requires verified original module.');
 if(!cache.has(module)){const t=rva=>Object.freeze({module,rva}),row={};
  for(const[k,r,h,m,head,vb,hvb]of[['pump',0x9dc8,0x9d94,0x9d84,0x9d74,0xa0a8,0xa0a0],['handle',0xa448,0xa414,0xa404,0xa3f4,0xa728,0xa720],['trough',0x9a64,0x9a30,0x9a20,0x9a04,0x9d54,0x9d4c],['water',0xa108,0xa0d4,0xa0c4,0xa0b4,0xa3e8,0xa3e0]]){row[k]=Object.freeze({root:t(r),host:t(h),member:t(m),head:t(head),vb:Object.freeze({module,rva:vb,field0:-0x130,field4:INFO[k][1]-0x130}),hostVb:Object.freeze({module,rva:hvb,field0:-4,field4:INFO[k][1]-0x3434})});registerNativeScenePropTables('west'+k,row[k].root,row[k].host);}
  row.drinkable=t(0x9a14);row.drinkableBase=t(0x9d44);cache.set(module,Object.freeze(row));
 }return cache.get(module);
}
export const isNativeWildWestTroughDrinkableTable=table=>!!table?.module&&cache.get(table.module)?.drinkable===table;
export function nativeWildWestTroughDrinkable(actor){if(nativeKitchenPropKind(actor.execution?.field0)!=='westtrough')throw Error('Native Trough requires canonical actor for Drinkable cast.');return nativeWildWestPumpView(actor,'trough').execution.field3c60;}
export function nativeWildWestPumpView(raw,kind){
 const h=nativeRuntimeMemoryFor(raw);if(!h)throw Error('Native Wild West Pump requires shared allocation.');const actor=createNativeActorStorage(h,h.owner(raw),'alpo');kind??=nativeKitchenPropKind(actor.execution.field0)?.slice(4)??views.get(actor);
 if(!INFO[kind]||h.bytes(actor).length!==INFO[kind][0])throw Error('Native Wild West Pump requires exact class allocation.');
 if(!views.has(actor)){const v=createNativeHeapRecordViews(h,actor),s=actor.execution,head=INFO[kind][1];for(let o=0x3c60;o<INFO[kind][0];o+=4)v.pointers.delete(o);
  for(const o of kind==='pump'?[0x3c60,0x3c64,0x3c68]:kind==='trough'?[0x3c60,0x3c64]:[0x3c60])v.pointers.add(o);for(const o of[head,head+4,head+8])v.pointers.add(o);
  const tail=v.record(0x3c60,head-0x3c60);for(let o=0;o<head-0x3c60;o+=4){const key='field'+(0x3c60+o).toString(16);Object.defineProperty(s,key,{configurable:true,get:()=>tail['field'+o.toString(16)],set:x=>{tail['field'+o.toString(16)]=x;}});}
  if(kind==='trough'){Object.defineProperty(s,'field3c60',{configurable:true,value:v.record(0x3c60,8)});Object.defineProperty(s,'flag3c70',{configurable:true,get:()=>tail.flag10,set:x=>{tail.flag10=x;}});}
  Object.defineProperty(s,'field'+head.toString(16),{configurable:true,value:v.record(head,12)});views.set(actor,kind);
 }else if(views.get(actor)!==kind)throw Error('Native Wild West Pump cannot reinterpret another class.');
 if(raw instanceof Uint8Array&&!raw.execution)for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));return actor;
}
export function createNativeWildWestPump(world){
 const common=createNativeWildWestProps(world),frames=createNativeFilmstripFrames(world),play=createNativeFilmstripPlayback(world),links=createNativeReferenceLink(world);
 function call(n,...a){if(typeof world[n]!=='function')throw Error(`Native Wild West Pump requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Wild West Pump requires synchronous ${n}.`);return r;}
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),rand=()=>call('nextRandom')>>2;
 function automatic(actor,n){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeWildWestPumpStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Wild West Pump requires exact automatic bytes.');const raw=h.registerStackStorage(b);return{h,raw,v:createNativeHeapRecordViews(h,raw),release:()=>h.releaseStackStorage(raw)};}
 function frame(actor,n,body){const f=automatic(actor,n);try{const r=body(f);f.release();return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 function install(s,t,drink){s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;if(drink)s.field3c60.field0=drink;s['field'+(s.field130.field4+0x130).toString(16)].field0=t.head;}
 function constructBody(kind,raw,module,virtualBase){const a=nativeWildWestPumpView(raw,kind),s=a.execution,row=nativeWildWestPumpTables(module),t=row[kind];let head;
  try{if(virtualBase){s.field130=t.vb;s.field3434=t.hostVb;head=s['field'+INFO[kind][1].toString(16)];head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}
   common.constructBase(a,module);
   if(kind==='pump'){s.field3c60=null;s.field3c64=null;s.field3c68=null;s.field3c6c=0;}
   if(kind==='trough'){s.field3c60.field0=row.drinkableBase;s.field3c64=null;s.field3c6c=call('nextUnixTime',null);s.flag3c70=0;}
   install(s,t,kind==='trough'?row.drinkable:null);if(kind==='trough')s.field3c68=1;return a;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&head)createNativeReferenceHeadDestruction(world).destroy(head);throw e;}
 }
 function construct(kind,raw,module,virtualBase=1){const actor=nativeWildWestPumpView(raw,kind);return kind==='handle'||kind==='water'?constructBody(kind,actor,module,virtualBase):frame(actor,kind==='trough'?24:12,()=>constructBody(kind,actor,module,virtualBase));}
 function saveLevel(actor,write){actor=nativeWildWestPumpView(actor,'trough');const s=actor.execution;return frame(actor,0x11c,f=>{
  const bytes=f.h.bytes(actor,0x3696,256),end=bytes.indexOf(0);if(end<0)throw Error('Native Trough requires terminated original name.');const key=ansi(`${String.fromCharCode(...bytes.subarray(0,end))} ${(s.field3694<<16)>>16}'s Level`),out=f.h.bytes(f.raw,28,256);if(key.length>out.length)throw Error('Native Trough sprintf exceeds automatic key.');out.set(key);const data=f.h.bytes(actor,0x3c68,8);
  if(Number(write)&255){s.field3c6c=call('nextUnixTime',null);use('writeNativeWildWestTroughOption',(k,b)=>createNativeOptionWriting(world).write(world.global6658d0,k,b,8,3),out,data);}
  else{use('readNativeWildWestTroughOption',(k,b)=>createNativeOptionStorage(world).read(world.global6658d0,k,b,8,3,0),out,data);const now=call('nextUnixTime',null)|0,days=Math.trunc((now-(s.field3c6c|0))/86400)|0;if(days!==0)s.field3c68=0;else{const later=call('nextUnixTime',null)|0,minutes=Math.trunc((later-(s.field3c6c|0))/60)|0;if(minutes>20&&(s.field3c68|0)>0)s.field3c68=(s.field3c68-1)|0;}}
 });}
 function allocate(size){const p=call('allocateNativePetConstruction',size);if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(size);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Wild West Pump allocation failed.'),{nativeCode:e.code});}
 function attach(actor,parent){const ref=actor.execution.field3b7c;if(ref.fieldc!==parent){if(ref.field4!==ref)links.detach(ref);ref.fieldc=parent;if(!nil(parent)){const s=parent.execution;links.link(ref,s['field'+(s.field130.field4+0x130).toString(16)]);}}actor.execution.field3b8c=nil(parent)?-1:2;}
 function initInfo(actor,f,offset,id,name){const info=createNativeBreedLoadInfo(world).construct(f.h.bytes(f.raw,offset,0x430),id,name);invoke(actor,actor.execution.field0,0x1f4,info,5);}
 function initialize(kind,actor,id,library,parent){actor=nativeWildWestPumpView(actor,kind);const s=actor.execution,module=s.field0.module;
  const restored=Boolean(world.restoredRoomSet?.['Wild West']);
  const baseDepth=restored?0:-50000;
  if(kind==='pump')return frame(actor,0x4c0,f=>{
   initInfo(actor,f,128,id,'Pump');common.initArt(actor,library,'\\Art\\Sprites\\Area\\WildWest\\Pump_X1.spr','Pump',baseDepth);
   const named=use('getNativeWildWestPumpNamedBounds',(a,out,name)=>frames.namedRectangle(a.execution.field3c24,out,name),actor,f.v.record(112,16),'Pump'),rect=f.v.record(1200,16);rect.field0=named.field0;rect.field8=named.field8;rect.field4=named.field4;rect.fieldc=named.fieldc;if(world.restoredRoomSet?.['Wild West']){rect.field0+=30;rect.field8+=30;rect.field4+=385;rect.fieldc+=385;}invoke(actor,s.field0,0x2c,rect);
   function child(childKind,key,pending){const raw=allocate(INFO[childKind][0]);f.h.writePointer(f.raw,pending,raw);let made;try{made=construct(childKind,raw,module,1);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',f.h.readPointer(f.raw,pending));throw e;}s[key]=made;const next=call('mapNativeLoadInfoId',1000);initialize(childKind,s[key],next,library,actor);
    if(world.restoredRoomSet?.['Wild West']){
     // 10001e60 reads the pump's center again before positioning each child.
     const [dx,dy]={handle:[-62,-58],trough:[17,89],water:[2,1]}[childKind];
     const x=Math.trunc((rect.field0+rect.field8)/2)+dx,y=Math.trunc((rect.field4+rect.fieldc)/2)+dy;
     invoke(s[key],s[key].execution.field0,0x38,f.v.record(112,8),x,y);
    }}
   child('handle','field3c60',104);attach(s.field3c60,actor);
   child('trough','field3c64',96);const handle=s.field3c60,trough=s.field3c64;attach(trough,handle);
   child('water','field3c68',88);if(!nil(s.field3c64)){const parent=s.field3c64,water=s.field3c68;attach(water,parent);}
   use('loadNativeWildWestPumpSounds',(a,name)=>createNativeSoundStartup(a,world).load(name),actor,'\\Art\\Sprites\\Area\\WildWest\\Sounds_Area_WildWest_Trough.txt');
   // Sort the whole pump at its base so a passing pet clears every part together.
   s.field3b6c=0;for(const key of['field3c60','field3c64','field3c68'])alignPumpDepth(s[key],actor);
  });
  if(kind==='handle')return frame(actor,0x464,f=>{s.field3c60=parent;initInfo(actor,f,36,id,'PmpH');common.initArt(actor,library,'\\Art\\Sprites\\Area\\WildWest\\PmpH_X1.spr',world.restoredRoomSet?.['Wild West']?'Handle':'waterpumpanim',9498);const r=f.v.record(1108,16);filmBounds(actor,r);const y=Math.trunc(((r.fieldc+r.field4)|0)/2),x=Math.trunc(((r.field8+r.field0)|0)/2);invoke(actor,s.field0,0x38,f.v.record(20,8),x,y);use('loadNativeWildWestPumpSounds',(a,name)=>createNativeSoundStartup(a,world).load(name),actor,'\\Art\\Sprites\\Area\\WildWest\\Sounds_Area_WildWest_Pump.txt');invoke(actor,s.field0,0x1f8);if(!restored)s.field3b6c=-50000;});
  if(kind==='trough')return frame(actor,0x44c,f=>{s.field3c64=parent;initInfo(actor,f,8,id,'Trough');saveLevel(actor,0);configureWater(actor);const group=['Refill0to1','Refill1to2','Refill2to3','Refill3to3'][s.field3c68>>>0]??'Refill0to1';common.initArt(actor,library,'\\Art\\Sprites\\Area\\WildWest\\Trgh_X1.spr',group,baseDepth);invoke(actor,s.field0,0x2d8,0,0);const rect=f.v.record(1084,16);filmBounds(actor,rect);invoke(actor,s.field0,0x2c,rect);invoke(actor,s.field0,0x1f8);s.field3b6c=baseDepth;});
  if(kind==='water')return frame(actor,0x444,f=>{s.field3c60=parent;initInfo(actor,f,4,id,'Pmp2');common.initArt(actor,library,'\\Art\\Sprites\\Area\\WildWest\\Pump_X2.spr','Drops',baseDepth);const rect=f.v.record(1076,16);filmBounds(actor,rect);invoke(actor,s.field0,0x2c,rect);s.field3b6c=baseDepth;invoke(actor,s.field0,0x1f8);});
 }
 const idle=s=>{const q=s.field3c24.field114;return q.field90<=q.field98;};
 function select(actor,name){return play.selectNamed(actor.execution.field3c24,name);}
 // All four fixed scene parts use physics mode1 (no ground offset). Keep
 // their sort depths equal before native relative ordering links the assembly.
 function alignPumpDepth(actor,parent){const s=actor.execution,depth=(parent.execution.field14c-s.field14c)|0;if(s.field3b6c!==depth){s.field3b6c=depth;s.flag3b78=1;}}
 function filmBounds(actor,out,index=0){return use('getNativeWildWestPumpFilmBounds',(a,p,i)=>frames.rectangle(a.execution.field3c24,p,i),actor,out,index);}
 function notify(actor){const empty=world.getEmptySprite===undefined?world.global66acf8:call('getEmptySprite');if(empty===undefined)throw Error('Native Wild West Pump requires EmptySprite.');return use('notifyNativeWildWestPumpEvent',(n,a,b,c)=>createNativeAlpoDestruction(world).notify(n,a,b,c),0x11,actor,empty,0);}
 function sound(actor,out,index){return invoke(actor,actor.execution.field0,0x2a4,out,index,0,100,0,0);}
 function waterAnimation(actor,pumped=false){return frame(actor,8,()=>{if(pumped){if(!idle(actor.execution))play.reset(actor.execution.field3c24,0);select(actor,'Pumped');}else if(idle(actor.execution))select(actor,'Drops');});}
 function waterBusy(actor){return frame(actor,8,()=>Number(!idle(actor.execution)));}
 // Port behavior: the fixed trough offers finite water through the existing
 // Drinkable interface. Keep its three visual fill levels and manual pump.
 function configureWater(actor){const s=actor.execution;for(const[index,value]of[[0,6],[2,5],[6,9],[7,14],[11,50],[12,s.field3c68>0?80:0],[14,95]])s['field'+(0x3ac4+index*4).toString(16)]=value;}
 function supplyChanged(actor){actor.execution.field3af4=actor.execution.field3c68>0?80:0;saveLevel(actor,1);}
 function refill(actor){return frame(actor,8,()=>{const s=actor.execution;let group='Refill0to1';if(s.field3c68===1)group='Refill1to2';else if(s.field3c68===2)group='Refill2to3';else if(s.field3c68===3){group='Refill3to3';s.field3c68=2;}select(actor,group);s.field3c68=(s.field3c68+1)|0;supplyChanged(actor);});}
 function pump(actor){actor=nativeWildWestPumpView(actor,'pump');return frame(actor,48,f=>{const s=actor.execution;if(!nil(s.field3c64)&&s.field3c64.execution.flag3c70)return;notify(actor);s.field3c6c=(s.field3c6c+1)|0;
  if((s.field3c6c|0)>=3){waterAnimation(s.field3c68,true);if(!nil(s.field3c64))refill(s.field3c64);s.field3c6c=0;const index=rand()%3+5;sound(actor,f.v.record(28,20),index);}
  else if((s.field3c6c|0)<2&&rand()%2===0){const index=rand()%5;sound(actor,f.v.record(8,20),index);waterAnimation(s.field3c68);}
 });}
 function handleClicks(actor,runAlpo){actor=nativeWildWestPumpView(actor,'handle');return frame(actor,52,f=>{const s=actor.execution;runAlpo(actor);let clicked=false;
  if(nil(invoke(actor,s.field0,0x21c))&&nil(world.global66a088.fieldc)&&nil(world.global66a098.fieldc)&&call('getShlGlobals').flag2da&&!call('getShlGlobals').flag2db){const mouse=call('getShlGlobals'),r=invoke(actor,s.field0,0x28);clicked=mouse.field2f8>=r.field0&&mouse.field2f8<r.field8&&mouse.field2fc>=r.field4&&mouse.field2fc<r.fieldc;}
  if(idle(s)&&clicked){pump(s.field3c60);const index=rand()%9;sound(actor,f.v.record(28,20),index);select(actor,world.restoredRoomSet?.['Wild West']?'Handle':'waterpumpanim');}
 });}
 function drinkable(receiver,table,slot,pet){const h=nativeRuntimeMemoryFor(receiver),owner=h?.owner(receiver);if(!owner||h.bytes(receiver).byteOffset-h.bytes(owner).byteOffset!==0x3c60)throw Error('Native Trough requires Drinkable interface at3c60.');const actor=nativeWildWestPumpView(owner,'trough'),s=actor.execution;if(!table?.module||cache.get(table.module)?.drinkable!==table)throw Error('Native Trough requires canonical Drinkable interface.');
  if(slot===4)return frame(actor,4,()=>Number((s.field3c68|0)>0));
  if(slot===0)return frame(actor,12,()=>{if((s.field3c68|0)>0&&idle(s)){select(actor,s.field3c68===2?'LowerB':s.field3c68===1?'LowerA':'LowerC');s.field3c68--;s.flag3c70=1;supplyChanged(actor);}});
  throw Error('Native Trough Drinkable virtual is outside original two-slot table.');
 }
 function properties(actor,explicit,_a){return frame(actor,4,()=>{if(!(Number(explicit)&255))return;const s=actor.execution;invoke(actor,s.field0,0x190,6,9);invoke(actor,s.field0,0x190,7,14);for(const[i,base]of[[11,45],[12,75],[14,90]]){const value=rand()%11+base;invoke(actor,s.field0,0x190,i,value);}if(s.field3c68<=0)invoke(actor,s.field0,0x190,12,0);});}
 function* hostUpdateTask(actor,runAlpo,kind=nativeKitchenPropKind(actor.execution.field0)){actor=nativeWildWestPumpView(actor,kind.slice(4));const s=actor.execution,f=automatic(actor,kind==='westpump'?24:kind==='westtrough'?44:4);try{
  const restored=Boolean(world.restoredRoomSet?.['Wild West']);
  if(kind==='westtrough' && restored){
   // 100019a0 refreshes the already-positioned trough after Alpo::RunUpdate.
   if(idle(s))s.flag3c70=0;
   yield*runAlpo(actor);
   invoke(actor,s.field0,0x1f8);
  }
  else if(kind==='westtrough'){if(idle(s))s.flag3c70=0;const r=f.v.record(28,16);filmBounds(actor,r);if(s.field3c68===3){const index=(frames.find(s.field3c24,'Refill3to3')+10)|0,result=filmBounds(actor,f.v.record(12,16),index);r.field0=result.field0;r.field8=result.field8;r.field4=result.field4;r.fieldc=result.fieldc;}invoke(actor,s.field0,0x2c,r);yield*common.hostUpdateTask(actor,runAlpo,'westprop');}
  else{yield*runAlpo(actor);if(kind==='westpump'){if((call('getShlGlobals').field368|0)%20===0&&!waterBusy(s.field3c68)&&rand()%50===0){const index=rand()%5;sound(actor,f.v.record(4,20),index);waterAnimation(s.field3c68);}}else invoke(actor,s.field0,0x1f8);}
  if(kind!=='westpump'){const parent=kind==='westtrough'?s.field3c64:s.field3c60;if(!nil(parent))alignPumpDepth(actor,parent);}
  // The native sorter otherwise preserves overlapping pairs indefinitely.
  // Re-evaluate this foreground assembly when pets walk across its depth.
  s.flag3b78=1;
  f.release();
 }catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 function destroyBody(actor,kind,module){const s=actor.execution,row=nativeWildWestPumpTables(module);return frame(actor,kind==='pump'?52:4,()=>{if(kind==='pump'||kind==='trough')install(s,row[kind],kind==='trough'?row.drinkable:null);let base=true;try{
  if(kind==='pump'){for(const key of['field3c60','field3c64','field3c68']){const child=s[key];if(!nil(child)){invoke(child,child.execution.field0,0,1);s[key]=null;}}}else if(kind==='trough')saveLevel(actor,1);
  base=false;createNativeAlpoDestruction(world).destroy(actor);
 }catch(e){if(Number.isInteger(e?.nativeCode)&&base)frame(actor,4,()=>createNativeAlpoDestruction(world).destroy(actor));throw e;}});}
 function deleteActor(actor,flags=1,table=actor.execution.field0){const kind=nativeKitchenPropKind(table)?.slice(4);if(!INFO[kind])throw Error('Native Wild West Pump requires canonical captured class table.');actor=nativeWildWestPumpView(actor,kind);return frame(actor,4,()=>{destroyBody(actor,kind,table.module);createNativeReferenceHeadDestruction(world).destroy(actor.execution['field'+INFO[kind][1].toString(16)]);if(flags&1)call('freeNativePetConstruction',actor);return actor;});}
 function invoke(actor,table,slot,...args){if(world.invokeNativeWildWestPumpVirtual!==undefined)return call('invokeNativeWildWestPumpVirtual',actor,table,slot,...args);const kind=nativeKitchenPropKind(table)?.slice(4);if(!INFO[kind])throw Error('Native Wild West Pump requires canonical captured class table.');actor=nativeWildWestPumpView(actor,kind);const s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0],table);if(slot===0x188)return 209;if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);if(slot===0x190){s['field'+(0x3ac4+Math.imul(args[0],4)).toString(16)]=args[1];return args[1];}
  if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16);if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0x1ac)return;if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);if(slot===0x21c)return s.field3c38;if(slot===0x238)return s.flag3bcc;if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return s.flag3bcc;}if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args);
  if(slot===0x2d8&&kind==='trough')return properties(actor,...args);
  if(slot===0x258&&kind==='trough')return frame(actor,36,()=>{const value=Math.max(-50,Math.min(50,args[1]|0));args[0].field0=-Math.trunc(value/4);args[0].field4=-5;return args[0];});
  if(slot===0x74){if(kind!=='trough'||world.restoredRoomSet?.['Wild West'])return createNativeToyDrawing(world).drawAlpo(actor,...args);return frame(actor,44,f=>{const index=(s.field3c24.field112<<16)>>16,result=filmBounds(actor,f.v.record(12,16),index),rect=f.v.record(28,16);rect.field0=result.field0;rect.field8=result.field8;rect.field4=result.field4;rect.fieldc=result.fieldc;return createNativeToyDrawing(world).drawAlpo(actor,rect,rect,args[2],args[3]);});}
  throw Error(`Native Wild West ${kind} requires original virtual ${slot.toString(16)}.`);
 }
 return{construct,initialize,invoke,deleteActor,saveLevel,pump,handleClicks,drinkable,properties,refill,waterAnimation,waterBusy,hostUpdateTask,hostUpdate:(...a)=>runNativeSynchronousTask(hostUpdateTask(...a))};
}
for(const kind of['westpump','westhandle','westtrough','westwater'])registerNativeScenePropModule(kind,{view:nativeWildWestPumpView,factory:createNativeWildWestPump});
