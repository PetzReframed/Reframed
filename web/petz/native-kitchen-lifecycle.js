import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeKitchenAreaTable,nativeKitchenTables} from './native-kitchen-construction.js';
import {createNativeKitchenCabinet} from './native-kitchen-cabinet.js';
import {createNativeKitchenWindow,createNativeKitchenSink} from './native-kitchen-props.js';
import {createNativeFamilyRoomLifecycle} from './native-family-room-lifecycle.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativeAreaUpdate} from './native-area-update.js';
import {createNativeAreaRestoredPets} from './native-area-restored-pets.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
// Kitchen.env Area_Kitchen: RunUpdate 10002490..1000265a (refrigerator hum),
// RealFillOnce 10002b00..10002d1c, InitTempAlpo 10002dd0..1000314f and
// KillTempAlpo 10003190. Inherited slots keep the DownloadArea/Area bodies the
// Family Room also inherits (GoToArea 4ad4b0, ExitArea 4ad4c0, RealGoToArea
// 4aefd0, RealExitArea 4b0d50, MovePetz 4af810, +3c/+40 4cfdb0, +54 4932b0).
const CABINETS=['A','B','C','D','E'],COLUMNS=[3,2,2,2,2],ROWS=[3,1,1,2,2];
const BOWLS=[['Green Cat Food Bowl','Brown Water Bowl'],['Gray Dog Food Bowl','White Water Bowl']];
const cstring=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
export function createNativeKitchenLifecycle(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Kitchen lifecycle requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Kitchen lifecycle requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Kitchen allocation failed.'),{nativeCode:e.code});}
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeKitchenLifecycleStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Kitchen lifecycle requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const here=actor=>createNativeSceneMembership(world).addToCurrent(world.global66a810,actor,-1); //Oberon::MoveAlpoToHere 4cdec0
 function construct(n,body){const p=allocate(n);try{return body(p);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',p);throw e;}}
 // InitTempAlpo 10002dd0: five Sprite_Cabn, two windows, two handles, the sink.
 function initTemp(area){const module=area.field0.module,library=area.fieldaec,cabinets=createNativeKitchenCabinet(world),windows=createNativeKitchenWindow(world),sinks=createNativeKitchenSink(world);
  for(let i=0;i<5;i++){const actor=construct(0x3cd4,p=>cabinets.construct(p,module));area['field'+(0xc6c+i*4).toString(16)]=actor;
   cabinets.invoke(actor,actor.execution.field0,0x2d8,5000+i,'Kitchen_Cabinet '+CABINETS[i],i,library,`\\Art\\Sprites\\Area\\Kitchen\\Kitchen_Cabinet${CABINETS[i]}.spr`,COLUMNS[i],ROWS[i],`\\Art\\Sprites\\Area\\Kitchen\\Sounds_Area_Kitchen_${i===0?'Fridge':'Cabinet'}.txt`);
   if(i===0)cabinets.invoke(area.fieldc6c,area.fieldc6c.execution.field0,0x2dc,1);
   here(area['field'+(0xc6c+i*4).toString(16)]);}
  const restored=Boolean(world.restoredRoomSet?.Kitchen);
  const windowsAndHandles=[[0xc84,'WindowA',0],[0xc88,'WindowB',0]];
  if(!restored)windowsAndHandles.push([0xc8c,'HandleA',1],[0xc90,'HandleB',1]);
  for(const [offset,name,handle] of windowsAndHandles){const key='field'+offset.toString(16);
   const actor=construct(0x3c7c,p=>windows.construct(p,module));area[key]=actor;const id=call('mapNativeLoadInfoId',1000);
   windows.invoke(area[key],area[key].execution.field0,0x2d8,id,library,cstring(`Kitchen\\Kitchen_${name}.spr`),Number(restored));
   if(handle)windows.invoke(area[key],area[key].execution.field0,0x2e0,1);here(area[key]);}
  const sink=construct(0x3c9c,p=>sinks.construct(p,module));area.fieldc80=sink;const id=call('mapNativeLoadInfoId',1000);
  sinks.invoke(area.fieldc80,area.fieldc80.execution.field0,0x2d8,id,library,restored?area.fieldc84:area.fieldc8c,restored?area.fieldc88:area.fieldc90);here(area.fieldc80);
 }
 // KillTempAlpo 10003190: cabinets, then sink, windows and handles, each by slot 0.
 function killTemp(area){const cabinets=createNativeKitchenCabinet(world);
  for(let i=0;i<5;i++){const key='field'+(0xc6c+i*4).toString(16);if(!nil(area[key])){cabinets.deleteActor(area[key],1);area[key]=null;}}
  for(const [offset,api] of [[0xc80,createNativeKitchenSink(world)],[0xc84,createNativeKitchenWindow(world)],[0xc88,createNativeKitchenWindow(world)],[0xc8c,createNativeKitchenWindow(world)],[0xc90,createNativeKitchenWindow(world)]]){const key='field'+offset.toString(16);if(!nil(area[key])){api.deleteActor(area[key],1);area[key]=null;}}
 }
 // RealFillOnce 10002b00: bowls at random points of the shell rectangle below
 // max(bottom-250, horizon at its centre), deflated by 50; the second argument is unused.
 function fillOnce(area,mode){return frame(area,16,(h,raw,v)=>{
  if(world.restoredRoomSet?.Kitchen){const point=v.record(8,8);
   for(const [species,coords] of [[[0,2],[[575,380],[500,370]]],[[1,2],[[225,395],[285,375]]]]){
    if(!species.includes(mode))continue;
    for(const [index,name] of BOWLS[species[0]].entries()){
     [point.field0,point.field4]=coords[index];
     if(world.initializeNativeHostToy===undefined)createNativeHostToyInitialization(world).initialize(area,cstring(name),0,point);else call('initializeNativeHostToy',area,cstring(name),0,point);
    }
   }
   return;
  }
  const shell=call('getShlGlobals');let left=typeof shell.field2ac==="object"?shell.field2ac.field0??shell.field2ac.left:shell.field2ac,top=shell.field2b0,right=shell.field2b4,bottom=shell.field2b8;
  const point=v.record(0,8);point.field0=Math.trunc((right+left)/2);point.field4=Math.trunc((top+bottom)/2);
  const horizon=invoke(area,area.field0,0xbc,point);top=Math.max((bottom-250)|0,horizon);left=(left+50)|0;top=(top+50)|0;right=(right-50)|0;bottom=(bottom-50)|0;
  const place=name=>{const x=call('nextRandom')>>2,y=call('nextRandom')>>2,height=(bottom-top)|0,width=(right-left)|0;if(height===0||width===0)throw Error('Native Kitchen integer divide by zero.');const out=v.record(8,8);out.field4=((y%height)+top)|0;out.field0=((x%width)+left)|0;world.initializeNativeHostToy===undefined?createNativeHostToyInitialization(world).initialize(area,cstring(name),0,out):call('initializeNativeHostToy',area,cstring(name),0,out);};
  if(mode===0||mode===2)for(const name of BOWLS[0])place(name);
  if(mode===1||mode===2)for(const name of BOWLS[1])place(name);});}
 function sound(area,out,id,loop){return createNativeDownloadAreaSound(world).invoke(area,area.field0,0x130,out,id,loop,100,-40,0);}
 function soundActor(area){const h=nativeRuntimeMemoryFor(area),s=area.fieldae8,actor={execution:s,backing:s.backing};h.bindView(actor,h.owner(s));return actor;}
 function* runUpdateTask(area,updateScenePhase){
  const shell=()=>call('getShlGlobals'),h=nativeRuntimeMemoryFor(area);if(!world.restoredRoomSet?.Kitchen)h.bytes(shell(),1,1)[0]=1;
  if(world.runNativeKitchenBaseAreaUpdateTask!==undefined)yield*resolveNativeTaskResultTask(call('runNativeKitchenBaseAreaUpdateTask',area));else yield*createNativeAreaUpdate(world,updateScenePhase).runUpdateTask(area);
  if(world.nativeGameplay?.disableRefrigeratorHum===true){
   area.flagc94=0;area.fieldc98=-1;
   if(area.flagca8&255){
    const phases=createNativeFamilyRoomBackgroundPhases(world),actor=soundActor(area),hum=createNativeHeapRecordViews(h,h.owner(area)).record(0xca0,20);
    if(Number(phases.valid(actor,hum))&255)phases.stop(actor,hum);
    area.flagca8=0;
   }
   return;
  }
  if((shell().field368%20)!==0)return;
  frame(area,20,(h,raw,v)=>{const out=v.record(0,20);
   if(area.flagc94&255){const r=(call('nextRandom')>>2)%100;area.flagc94=Number(r<95||shell().field368<((area.fieldc9c+200)|0));
    const due=area.fieldc98;if(due<shell().field368&&due!==-1){area.fieldc98=-1;sound(area,out,0xf1,1);const hum=h.bytes(area,0xca0,20);hum.set(h.bytes(raw,0,20));}
    if(!(area.flagc94&255)){sound(area,out,0xf2,0);const phases=createNativeFamilyRoomBackgroundPhases(world),actor=soundActor(area),hum=createNativeHeapRecordViews(h,h.owner(area)).record(0xca0,20);if(Number(phases.valid(actor,hum))&255)phases.stop(actor,hum);} //DxSHandle::IsValid 42eb80, XSound::XSoundStop 48c810 on +ae8
   }else{const open=area.fieldc6c.execution.field353c===2,r=(call('nextRandom')>>2)%100,start=r<(open?25:2)&&shell().field368>((area.fieldc9c+(open?500:3600))|0);area.flagc94=Number(start);
    if(start){area.fieldc98=(shell().field368+50)|0;area.fieldc9c=shell().field368;sound(area,out,0xf0,0);}}
  });
 }
 function invoke(area,table,slot,...args){
  if(world.invokeNativeKitchenLifecycleVirtual!==undefined)return call('invokeNativeKitchenLifecycleVirtual',area,table,slot,...args);
  if(isNativeKitchenAreaTable(table)){
   if(slot===0x8c)return initTemp(area);
   if(slot===0x90)return killTemp(area);
   if(slot===0x1c)return fillOnce(area,...args);
   if(slot===0xe4)return 1;
   if(slot===0x70)return invoke(area,area.field0,0x78);
   if(slot===0x74)return invoke(area,area.field0,0x7c);
   if(slot===0x78)return createNativeFamilyRoomLifecycle(world).enter(area);
   if(slot===0x7c)return createNativeFamilyRoomLifecycle(world).exit(area);
   if(slot===0x84)return createNativeAreaRestoredPets(world).restore(area);
   if(slot===0x54)return 2;
   if(slot===0x3c||slot===0x40)return 1;
   if(slot===0x20)return createNativeHostToyInitialization(world).initialize(area,...args);
   if(slot===0xbc)return createNativePetRestoredAdmission(world).floor(area,table,...args); //DownloadArea::GetHorizonAt 4afd20
   if(slot===0x130)return createNativeDownloadAreaSound(world).invoke(area,table,slot,...args);
   if(slot===0xf8)return; //inherited 4ad580 RET 4 (SetHostCharacterInfo)
  }
  return call('invokeUnknownNativeKitchenLifecycleVirtual',area,table,slot,...args);
 }
 return{initTemp,killTemp,fillOnce,invoke,runUpdateTask,runUpdate:(...a)=>runNativeSynchronousTask(runUpdateTask(...a))};
}
