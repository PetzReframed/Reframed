import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeWildWestAreaTables} from './native-wild-west-area-construction.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE,registerNativeModuleReleasingReferenceTable} from './native-reference-link.js';
import {createNativeHostCharacter} from './native-host-character.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeBeachProps} from './native-beach-props.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativePetMating} from './native-pet-mating.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {resolveNativeTaskResultTask,runNativeSynchronousTask} from './native-runtime-continuation.js';

export const NATIVE_WILD_WEST_HOST_ARGUMENTS=Object.freeze(['\\Art\\Sprites\\Area\\WildWest\\',0x3f3,'ch-westhost.lnz','BEvent_Dog_Ch_westhost.txt','West DogHostInfo Key',0,0x3f0,'ac-westhost.lnz','BEvent_Cat_Ac_westhost.txt','West CatHostInfo Key',1]);
export const NATIVE_WILD_WEST_HOST_GIFTS=Object.freeze(['\\Resource\\Toyz\\Arrowhead.toy','\\Resource\\Toyz\\Rattlesnake Tail.toy']);
const cursorTables=new WeakMap(),cstring=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
// Complete WildWest MakeHost6130, SetHostInfo6940 and KillHost6a10. Goal
// insertion can suspend; all source-owned references remain live until return.
export function createNativeWildWestHost(world){
 const nil=x=>x===null||x===0,links=createNativeReferenceLink(world);
 function call(name,...args){if(typeof world[name]!=='function')throw Error(`Native WildWest host requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native WildWest host requires synchronous ${name}.`);return result;}
 const use=(name,fn,...args)=>world[name]===undefined?fn(...args):call(name,...args);
 function automatic(area,size){const heap=nativeRuntimeMemoryFor(area),bytes=call('getNativeWildWestHostStackBytes',area,size);if(!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error('Native WildWest host requires exact automatic bytes.');const raw=heap.registerStackStorage(bytes);return{heap,raw,views:createNativeHeapRecordViews(heap,raw),release:()=>heap.releaseStackStorage(raw)};}
 function assign(ref,target){if(ref.fieldc===target)return;if(ref.field4!==ref)links.detach(ref);ref.fieldc=target;if(!nil(target)){const s=target.execution,head=s['field'+(s.field130.field4+0x130).toString(16)];links.link(ref,head);}}
 function retire(ref,base){if(base)ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(ref.field4!==ref){ref.field4.field8=ref.field8;ref.field8.field4=ref.field4;if(base){ref.field4=ref;ref.field8=ref;}}}
 const toyVirtual=(a,slot,...args)=>use('invokeNativeWildWestGiftVirtual',(p,t,s,...rest)=>createNativeBeachProps(world).toyVirtual(p,s,...rest),a,a.execution.field0,slot,...args);
 function gift(host,path){const heap=nativeRuntimeMemoryFor(host),loaded=use('loadNativeWildWestGift',(type,name,selector)=>createNativeDownloadLoading(world,heap).load(type,name,selector),2,cstring(path),0);
  let toy=null;if(!nil(loaded)){const table=loaded.execution?.field0??loaded.field0;toy=world.castNativeHostToyDownload===undefined&&(nativeFamilyRoomToyKind(table)||nativeAdoptionBallKind(table)||nativeStarterToyKind(table))?loaded:call('castNativeHostToyDownload',loaded,'XDownload','ToySprite');}
  if(nil(toy))return null;toyVirtual(toy,0x2d8,1,0);
  use('moveNativeWildWestGiftHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),toy);
  // GetBall57d6d0 consumes only selector3 (RET4); the preceding zero is
  // attachment unusedArg, before action-1/secondary0/enabled1/mode0 (RET1c).
  const captured=host.execution.field0,ball=use('invokeNativeWildWestHostPetVirtual',(a,t,slot,...args)=>createNativeFrameConstraints(world).invoke(a,t,slot,...args),host,captured,0xe8,3);
  use('attachNativeWildWestHostGift',(a,t,p,b)=>createNativePetPickupAttachment(world).invoke(a,t,0x394,p,b,0,-1,0,1,0),host,host.execution.field0,toy,ball);
  toyVirtual(toy,0x274,host);return toy;
 }
 function destroyGoal(area,token,t){token.field0={address:0x5b8830};const plan=token.field40;plan.field0={address:0x5b8824};const f=automatic(area,16);try{for(const [key,table]of[['fielde4',t.hostLink],['fieldd0',cursorTables.get(t)],['fieldc0',cursorTables.get(t)]]){plan[key].field0=table;retire(plan[key],true);}f.release();}catch(error){if(Number.isInteger(error?.nativeCode))f.release();throw error;}const interaction=p=>{p.field0={address:0x5b87c8};retire(p.field18,true);retire(p.field8,true);};plan.field0={address:0x5b883c};interaction(plan);token.field0={address:0x5b883c};interaction(token);}
 function* makeHostTask(area){const f=automatic(area,0x1c0),t=nativeWildWestAreaTables(area.field0.module);let temporary=null,argsFrame=null,args=[],token=null;const notifications=createNativePetGoalNotification(world);
  try{
   if(area.flagc84&&(call('nextRandom')>>2)%100<80){f.release();return;}
   if(!world.restoredRoomSet?.['Wild West']&&nativeRuntimeMemoryFor(area.field9d4).bytes(area.field9d4,0x14,1)[0]){f.release();return;}
   const host=use('createNativeWildWestHostCharacter',(a,table,...values)=>createNativeHostCharacter(world).create(a,...values),area,area.field0,...NATIVE_WILD_WEST_HOST_ARGUMENTS);
   assign(area.fieldc6c,host);const admitted=area.fieldc78;if(nil(admitted)){f.release();return;}
   const draw=()=>call('nextRandom')>>2;
   area.flagc84=1;if(draw()%100>=50){f.release();return;}
   let toy=null;if(draw()%100<20)toy=gift(admitted,NATIVE_WILD_WEST_HOST_GIFTS[draw()&1]);
   const manager=admitted.execution.field3d50;use('clearNativeWildWestHostGoals',(a,m,table)=>createNativePetAreaExit(world).invoke(a,m,table,0x34,-1,0),admitted,manager,manager.field0);
   const offset=nil(toy)?72:88;for(const k of[0,4,8,12])f.views.pointers.add(offset+k);
   const target=nil(toy)?use('getEmptySprite',()=>world.global66acf8):toy;temporary=constructNativeSpriteReference(f.views.record(offset,16));temporary.field0=t.hostLink;
   assign(temporary,target);
   const cursor=use('getNativeCursorSprite4ba5a0',()=>world.global66a338);
   argsFrame=automatic(area,32);for(let i=0;i<32;i+=4)argsFrame.views.pointers.add(i);
   if(!cursorTables.has(t))cursorTables.set(t,registerNativeModuleReleasingReferenceTable(Object.freeze({module:t.root.module,rva:0xb604})));
   const second=constructNativeSpriteReference(argsFrame.views.record(0,16));second.field0=cursorTables.get(t);args.push(second);assign(second,cursor);
   const first=constructNativeSpriteReference(argsFrame.views.record(16,16));first.field0=t.hostLink;args.push(first);assign(first,temporary.fieldc);
   const projected=notifications.projectGoal(f.views,116);args=[];
   createNativeGoalTokens(admitted,world).constructParameterizedGoal(projected,0x2a,99,first,second,-1,-1,-1);
   token=projected;argsFrame.release();argsFrame=null;
   yield*resolveNativeTaskResultTask(use('addNativeWildWestHostGoal',(a,g)=>createNativeGoalInsertion(a,world).addGoalTask(a.execution.field3d50,g),admitted,token));
   const completed=token;token=null;destroyGoal(area,completed,t);temporary.field0=t.hostLink;retire(temporary,true);temporary=null;f.release();
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(token)notifications.destroyGoal(token);for(const ref of args.reverse()){ref.field0=t.hostLink;retire(ref,true);}if(argsFrame)argsFrame.release();if(temporary){temporary.field0=t.hostLink;retire(temporary,true);}f.release();}throw error;}
 }
 function setHostInfo(area,pet){const f=automatic(area,0x210);try{
  const dog=Number(use('invokeNativeWildWestHostPetVirtual',(a,t,slot)=>createNativePetMating(world).child(a,t,slot),pet,pet.execution.field0,0x18))&255;
  const value=f.heap.bytes(f.raw,12,4),key=f.heap.bytes(f.raw,dog?0x110:0x10,256);value.set(f.heap.bytes(pet,0x4b64,4));key.set(cstring(NATIVE_WILD_WEST_HOST_ARGUMENTS[dog?4:9]));
  use('writeNativeWildWestHostInfo',(k,v)=>createNativeOptionWriting(world).write(world.global6658d0,k,v,4,3),key,value);f.release();
 }catch(error){if(Number.isInteger(error?.nativeCode))f.release();throw error;}}
 function killHost(area){const f=automatic(area,36);try{const host=area.fieldc78;if(nil(host)){f.release();return;}
  use('invokeNativeWildWestHostPetVirtual',(a,t,slot,...args)=>createNativeScriptSpriteAttachment(world).invoke(a,t,slot,...args),host,host.execution.field0,0x3a0,5,0x29a);
  const retiring=area.fieldc78;use('removeNativeWildWestHost',(a,t)=>createNativeActorRemoval(world).invoke(a,t,0x6c,1),retiring,retiring.execution.field0);
  if(!nil(area.fieldc78)){links.detach(area.fieldc6c);area.fieldc78=null;}area.flagc84=0;
  if(!nil(call('getNativeApplicationGlobals').field24))call('postMessageA',call('getNativeApplicationGlobals').field24,0x85d,0x84a50000,0);f.release();
 }catch(error){if(Number.isInteger(error?.nativeCode))f.release();throw error;}}
 return{makeHostTask,makeHost:area=>runNativeSynchronousTask(makeHostTask(area)),setHostInfo,killHost};
}
