import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeActorStorage} from './native-actor-storage.js';
import {createNativeSnowSceneConstruction,nativeSnowSceneTables,isNativeSnowSceneAreaTable} from './native-snow-scene-construction.js';
import {createNativeDownloadAreaLoading} from './native-download-area-loading.js';
import {createNativeDownloadAreaInitialization} from './native-download-area-initialization.js';
import {createNativeFamilyRoomLair} from './native-family-room-lair.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeRegionAdd} from './native-region-add.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeSnowSceneBehaviorRegistration,nativeSnowSceneBehaviorTables} from './native-snow-scene-behavior-registration.js';
import {NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
// Snow Scene.env GetSprite55e0, regions29c0 and complete RealInit2cd0..3360.
export const NATIVE_SNOW_SCENE_LAIRS=Object.freeze([[-50,700,-49,701],[1100,275,1101,276]]);
export const NATIVE_SNOW_SCENE_REGIONS=Object.freeze([[0x138,[0,0,1023,45]],[0x1a0,[50,279,975,767]],[0xd0,[50,279,975,767]],
 [0x23c,[135,83,159,273]],[0x23c,[139,93,180,137]],[0x23c,[139,138,188,273]],[0x23c,[168,211,210,273]],[0x23c,[123,97,155,127]],[0x23c,[120,142,155,261]],[0x23c,[113,211,125,255]],
 [0x270,[159,93,180,137]],[0x270,[159,138,188,273]],[0x270,[188,211,210,273]],[0x270,[123,97,150,127]],[0x270,[120,142,135,261]],[0x270,[113,211,120,255]]]);
const cstring=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
export function createNativeSnowSceneInitialization(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Snow Scene requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Snow Scene requires synchronous ${n}.`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),nil=x=>x===null||x===0;
 const rand=()=>call('nextRandom')>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:(lo+rand()%((span+1)|0))|0;}; //rand2 490bc0
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Snow Scene allocation failed.'),{nativeCode:e.code});}
 function getSprite(module,info,library){const selector=info.field308>>>0;if(selector>4)return null;const t=nativeSnowSceneTables(module);
  if(selector===0){const raw=allocate(0xcf4),area=createNativeSnowSceneConstruction(world).construct(raw,module,1);use('initializeNativeSnowSceneDownload',(a,i,l)=>createNativeDownloadAreaLoading(world).initialize(a,i,l),area,info,library);return area.fieldae8;}
  const raw=allocate(8),h=nativeRuntimeMemoryFor(raw),v=createNativeHeapRecordViews(h,raw);v.pointers.add(0);v.pointers.add(4);const target=v.record(0,8);target.field0={address:0x5aa31c};target.field4=null;target.field0=t.secondary;target.field4=library;return target;
 }
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeSnowSceneInitializationStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Snow Scene requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function record(h,p,o,n,pointers=[]){const owner=h.owner(p),start=h.bytes(p).byteOffset-h.bytes(owner).byteOffset,v=createNativeHeapRecordViews(h,owner);for(const x of pointers)v.pointers.add(start+o+x);return v.record(start+o,n);}
 const grow=(area,offset,required)=>frame(area,8,(h,raw)=>{const k=n=>'field'+(offset+n).toString(16),capacity=area[k(8)];
  if(required>capacity){const grown=Math.max(required,Math.max(capacity<<1,1)),old=area[k(0)];area[k(8)]=grown;const fresh=allocate(Math.imul(grown,4)),count=area[k(4)];area[k(0)]=fresh;for(let i=0;i<count;i++)h.writePointer(fresh,i*4,null);const copyCount=area[k(4)],target=area[k(0)];for(let i=0;i<copyCount;i++)h.writePointer(target,i*4,h.readPointer(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}});
 // Snow reserve5a00 and clear-tail5a90, with capacity stored before allocation.
 function resize(area,offset,required){const h=nativeRuntimeMemoryFor(area),k=n=>'field'+(offset+n).toString(16);grow(area,offset,required);const count=area[k(4)];if(count<required)for(let i=count;i<required;i++)h.writePointer(area[k(0)],i*4,null);area[k(4)]=required;}
 function configureRegions(area){return frame(area,16,(h,raw)=>{const rect=record(h,raw,0,16),add=createNativeRegionAdd(world).add;
  for(const [offset,r] of NATIVE_SNOW_SCENE_REGIONS){rect.field0=r[0];rect.field4=r[1];rect.field8=r[2];rect.fieldc=r[3];add(record(h,area.field668,offset,52,[0,12]),rect);}});}
 // Inline GoalUtil construction3040..30ce. Its two indices precede the moved virtual head.
 function constructGoalUtility(raw,module){const h=nativeRuntimeMemoryFor(raw),actor=createNativeActorStorage(h,raw,'utility'),v=createNativeHeapRecordViews(h,actor),s=actor.execution,t=nativeSnowSceneTables(module);
  for(const o of[0x3c68,0x3c6c,0x3c70])v.pointers.add(o);v.pointers.delete(0x3c60);v.pointers.delete(0x3c64);const tail=v.record(0x3c60,8);
  for(const [key,offset] of[['field3c60',0],['field3c64',4]])Object.defineProperty(s,key,{configurable:true,get:()=>tail['field'+offset.toString(16)],set:x=>{tail['field'+offset.toString(16)]=x;}});
  const head=v.record(0x3c68,12);Object.defineProperty(s,'field3c68',{configurable:true,value:head});s.field130=t.goalUtilVb;s.field3434=t.goalUtilHostVb;head.field4=head;head.field8=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;
  try{createNativePetUtilitySprites(actor,world).construct(actor,0);}catch(e){if(Number.isInteger(e?.nativeCode))createNativeReferenceHeadDestruction(world).destroy(head);throw e;}
  s.field0=t.goalUtil;s.field3430.field0=t.goalUtilHost;s.field364c.field0=t.goalUtilMember;s['field'+(s.field130.field4+0x130).toString(16)].field0=t.goalUtilHead;return actor;
 }
 function child(area,actor,table,slot,...args){if(world.invokeNativeSnowSceneInitializationVirtual!==undefined)return call('invokeNativeSnowSceneInitializationVirtual',actor,table,slot,...args);const t=nativeSnowSceneTables(area.field0.module);
  if(slot===0x190&&(table===t.util||table===t.goalUtil)){actor.execution['field'+(0x3ac4+args[0]*4).toString(16)]=args[1]|0;return args[1]|0;}
  if(slot===0x14&&isNativeSnowSceneAreaTable(table))return createNativeSceneMembership(world).moveToArea(world.global66a810,args[0],actor,-1);
  return call('invokeUnknownNativeSnowSceneVirtual',actor,table,slot,...args);
 }
 function initialize(area){if(!isNativeSnowSceneAreaTable(area.field0))throw Error('Native Snow Scene requires canonical captured Area.');const module=area.field0.module,t=nativeSnowSceneTables(module);
  return frame(area,0x60,(h,raw)=>{const rect=record(h,raw,8,16);
   use('initializeNativeSnowSceneDownloadArea',a=>createNativeDownloadAreaInitialization(world).initialize(a),area);
   if(call('getShlGlobals').field278!==1){resize(area,0x680,2);const lairs=createNativeFamilyRoomLair(world);
    for(let i=0;i<2;i++){const p=allocate(0x3c6c);let actor;try{actor=lairs.construct(p,module);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',p);throw e;}
     [rect.field0,rect.field4,rect.field8,rect.fieldc]=NATIVE_SNOW_SCENE_LAIRS[i];h.writePointer(area.field680,i*4,actor);const captured=actor.execution.field0,library=area.fieldaec;
     const id=call('mapNativeLoadInfoId',1000);lairs.invoke(actor,captured,0x2d8,id,library,null,rect);}
    for(let i=0;i<2;i++){const backing=area.field680,table=area.field0,actor=h.readPointer(backing,i*4);child(area,area,table,0x14,actor,0);}
   }
   const link=area.fieldc6c;if(!nil(link.fieldc)){if(link.field4!==link){link.field4.field8=link.field8;link.field8.field4=link.field4;link.field8=link;link.field4=link;}link.fieldc=null;}
   // The imported rand pointer is captured once; rand2 itself reads the live CRT rand.
   const random=world.nextRandom;if(typeof random!=='function')throw Error('Native Snow Scene requires nextRandom.');const draw=()=>random.call(world)>>2;
   area.flagc90=Number(draw()%100<25);const second=draw();area.fieldc94=0;area.flagc91=Number(second%100<5);
   const pan=draw()%100<50?[-90,-50]:[50,90],randomRange=world.rand2??((a,b)=>rand2(a,b));area.fieldc98=randomRange.call(world,...pan);
   const third=draw();area.fieldca0=0;area.flagc9c=Number(third%100<5);area.fieldca4=randomRange.call(world,...(draw()%100<50?[-90,-50]:[50,90]));
   for(let o=0xcc0;o<=(world.restoredRoomSet?.['Snow Scene']?0xccc:0xcdc);o+=4)area['field'+o.toString(16)]=0;area.fieldcb0=null;area.fieldcbc=0;area.flagc7c=0;
   const utilities=createNativePetUtilitySprites(area,world);let p=allocate(0x3c6c),util;try{util=utilities.construct(p,1);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',p);throw e;}
   const s=util.execution;s.field0=t.util;s.field364c.field0=t.utilMember;s.field3c60.field0=t.utilHead;area.fieldcb4=util;
   const firstID=call('mapNativeLoadInfoId',4000),initUtil=world.initializeNativeSnowSceneUtility??utilities.initialize;initUtil.call(world,area.fieldcb4,firstID,null);
   h.bytes(area.fieldcb4,0x3696,8).set(cstring('ActCold'));child(area,area.fieldcb4,area.fieldcb4.execution.field0,0x190,0,5);
   p=allocate(0x3c74);try{util=constructGoalUtility(p,module);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',p);throw e;}area.fieldcb8=util;
   const secondID=call('mapNativeLoadInfoId',4000);initUtil.call(world,area.fieldcb8,secondID,null);h.bytes(area.fieldcb8,0x3696,12).set(cstring('RunAndSlide'));child(area,area.fieldcb8,area.fieldcb8.execution.field0,0x190,0,5);
   const api=createNativeSnowSceneBehaviorRegistration(world),tables=nativeSnowSceneBehaviorTables(module),g=api.globals(module,h);let active=null;
   const constructGoal=api.construct,registerGoal=world.registerNativeSnowSceneGoal??((target,lib)=>api.register('goal',target,lib)),destroyGoal=api.destroy;
   const target=kind=>api.project(h.bytes(raw,8,kind==='goal'?44:kind==='plan'?24:20),kind);
   function goal(key,code,name,lib,last=false){const value=last?api.project(h.bytes(raw,0x34,44),'goal'):target('goal');constructGoal(value,'goal',code,name,1,0x44454620);value.field0=tables[key];value.field18=1;value.field1b=1;active=[value,'goal'];registerGoal.call(world,value,lib);active=null;value.field0=tables[key];destroyGoal(value,'goal');}
   try{goal('actCold',g.field0,g.fieldc,area.fieldaec);goal('runAndSlide',g.field4,g.field14,area.fieldaec);
    let library=area.fieldaec,value=target('plan');api.construct(value,'plan',-1,g.field18,0x44454620);value.field0=tables.plan;active=[value,'plan'];const plan=use('registerNativeSnowScenePlan',(v,l)=>api.register('plan',v,l),value,library);const owner=area.fieldcb8;active=null;owner.execution.field3c60=plan;value.field0=tables.plan;api.destroy(value,'plan');
    library=area.fieldaec;value=target('state');api.construct(value,'state',g.field6,0x44454620);value.field0=tables.state;active=[value,'state'];const state=use('registerNativeSnowSceneState',(v,l)=>api.register('state',v,l),value,library);const next=area.fieldcb8;active=null;next.execution.field3c64=state;
    // Inlined XDownloadBase destructor32d9: unlike out-of-line State destruction it does not clear +4.
    const owned=value.field4;value.field0={address:0x5b9cc0};if(!nil(owned))call('deleteRawMemoryLibrary',owned,1);
    goal('watchSnowman',g.field2,g.field10,area.fieldaec,true);
   }catch(e){if(Number.isInteger(e?.nativeCode)&&active)api.destroy(...active);throw e;}
  });}
 function invoke(area,table,slot,...args){if(isNativeSnowSceneAreaTable(table)){if(slot===0x30)return initialize(area);if(slot===0xf4)return configureRegions(area);}return call('invokeUnknownNativeSnowSceneVirtual',area,table,slot,...args);}
 return{getSprite,initialize,configureRegions,constructGoalUtility,invoke};
}
