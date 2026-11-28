import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeSurpriseKind} from './native-surprise.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativePaintBrush} from './native-paint-brush.js';
import {createNativePaintCan} from './native-paint-can.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativePetState} from './native-pet-state.js';
import {nativePettingModelBall} from './native-petting-contact.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativeReferenceLink,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
// ScriptSprite+3a4 4b7190..4b72b5 and+3fc4b8560..4b8734.
export function createNativeScriptSpriteScreensaver(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),toy=t=>nativeStarterToyKind(t)||nativeAdoptionBallKind(t)||nativeFamilyRoomToyKind(t)||isNativePictureFrameTable(t)||isNativeEnchantedBoxTable(t),nil=x=>x===null||x===0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native screensaver sprite requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native screensaver sprite requires synchronous ${n}.`);return r;},shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 function toySlot(actor,table,slot,...args){
  const kind=nativeFamilyRoomToyKind(table);
  if(slot===0)return createNativeActorDeletion(world).invoke(actor,table,slot,...args);
  if(slot===0x2d8)return createNativeAdoptionStarterToyInitialization(world).invoke(actor,table,slot,...args);
  if(slot===0x18c)return actor.execution['field'+(0x3ac4+4*args[0]).toString(16)];
  // ToySprite::GetDontBringToScreenSaver defaults to false (4b2670).
  // The four spray bottles inherit 4cfdb0; Surprise's bubble overrides it locally.
  if(slot===0x2dc)return Number(kind==='spra'||nativeSurpriseKind(table)==='bubble');
  const dispatch=createNativeToyUpdateVirtuals(world);
  if(slot===0x2ec&&kind==='paintbrush')return createNativePaintBrush(world,dispatch).setColor(actor,...args);
  if(slot===0x2f0&&kind==='paintcan')return createNativePaintCan(world,dispatch).setColor(actor,...args);
  return dispatch(actor,table,slot,...args);
 }
 function child(a,t,s,...args){if(world.invokeNativeScreensaverSpriteVirtual!==undefined)return call('invokeNativeScreensaverSpriteVirtual',a,t,s,...args);if(toy(t))return toySlot(a,t,s,...args);if(s===0x6c&&known(t))return createNativeActorRemoval(world).invoke(a,t,s,...args);if(known(t)){if(s===0xe8)return nativePettingModelBall(a,world,args[0]);if(s===0x394)return createNativePetPickupAttachment(world).invoke(a,t,s,...args);if(s===0x18c)return createNativePetSocialObjects(world).actorVirtual(a,t,s,...args);if(s===0x84)return createNativeStackReset(a,world).resetStack(...args);if(s===0x3a4)return remove(a);if(s===0x3a0)return createNativeScriptSpriteAttachment(world).invoke(a,t,s,...args);if(s===0x424)return createNativeScriptSpriteSelection(world).invoke(a,t,s,...args);if(s===0x10)return 1;}return call('invokeUnknownNativeScreensaverSpriteVirtual',a,t,s,...args);}
 function remove(actor){const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native screensaver sprite requires shared actor.');const raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw);for(const o of[0,4,8,12])views.pointers.add(o);const ref=views.record(0,16),links=createNativeReferenceLink(world);let active=false;
  try{if(shell().field2c8===actor){ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_CHARACTER_REFERENCE_LINK_VTABLE;active=true;if(Number(child(actor,actor.execution.field0,0x424,ref,-1))&255){const peer=ref.fieldc;shell().field2c8=peer;}else shell().field2c8=null;links.destroy(ref,0);active=false;}
   const id=actor.execution.field4900&65535;if(id!==65535){const manager=world.global66a810,embedded=world.global66a85c&&Number.isInteger(world.global66a85c.field4),count=world.global66a860??(embedded?world.global66a85c.field4:manager?.field50);if(!Number.isInteger(count))throw Error('Native screensaver sprite requires actual registry count.');let peer=null;if(count>0){const raw=embedded?world.global66a85c.field0:world.global66a85c??manager?.field4c,rows=nativeRuntimeMemoryFor(raw)?.pointerWords(raw)??raw;for(let i=0;i<count;i++)if((rows[i].execution.field3694&65535)===id){peer=rows[i];break;}}if(nil(peer))throw Error('Native screensaver carried-pet lookup dereferenced null.');child(peer,peer.execution.field0,0x3a4);}
   child(actor,actor.execution.field0,0x6c,1);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(active)links.destroy(ref,0);heap.releaseStackStorage(raw);}throw e;}heap.releaseStackStorage(raw);
 }
 function acquire(actor){const count=world.global66a34c;if(!Number.isInteger(count))throw Error('Native screensaver sprite requires global66a34c.');if(count<=0)return null;const random=world.nextRandom;if(typeof random!=='function')throw Error('Native screensaver sprite requires nextRandom.');const sample=()=>{const value=random.call(world);if(value?.then||!Number.isInteger(value)||value<0||value>32767)throw Error('Native screensaver sprite requires CRT random sample.');return value>>2;};let path;
  for(;;){const index=sample()%count,storage=world.global66a348,heap=nativeRuntimeMemoryFor(storage);if(!heap)throw Error('Native screensaver sprite requires shared LoadInfo registry.');const bytes=heap.bytes(storage,index*0x430+0x202,260),end=bytes.indexOf(0);if(end<0)throw Error('Native screensaver sprite requires terminated path.');path=String.fromCharCode(...bytes.subarray(0,end));if(!path.includes('clothes')&&!path.includes('.clo'))break;}
  const loaded=world.loadNativeHostToyDownload===undefined?createNativeDownloadLoading(world,nativeRuntimeMemoryFor(actor)).load(2,path,0):call('loadNativeHostToyDownload',2,path,0);
  if(nil(loaded))return null;
  const target=world.castNativeScreensaverDownloadToy!==undefined?call('castNativeScreensaverDownloadToy',loaded):
   call('castNativeHostToyDownload',loaded,'XDownload','ToySprite');
  if(nil(target))return target;
  const v=(s,...args)=>child(target,target.execution.field0,s,...args);v(0x2d8,1,0);const old=target.execution.field39a8,table=target.execution.field0;target.execution.field39a8=old|0x200;
  if(child(target,table,0x18c,0)!==6||v(0x18c,2)===9||v(0x18c,8)===100||(Number(v(0x2dc))&255)){v(0,1);return null;}
  if(v(0x18c,2)===20){const t=target.execution.field0,value=sample()%14;child(target,t,0x2f0,value);}
  if(v(0x18c,2)===19){const t=target.execution.field0,value=sample()%14;child(target,t,0x2ec,value);}
  createNativeSceneMembership(world).addToCurrent(world.global66a810,target,-1);
  if(Number(child(actor,actor.execution.field0,0x10))&255){
   const t=actor.execution.field0,ball=child(actor,t,0xe8,3);
   child(actor,t,0x394,target,ball,0,-1,0,1,0);
  }
  v(0x274,actor);return target;
 }
 //4b8740 captures the held sprite before dropping it; drop may change field330c.
 function discard(actor){const target=actor.execution.field330c;if(nil(target))return;if(child(target,target.execution.field0,0x18c,4)===100)return;child(actor,actor.execution.field0,0x3a0,-1,666);child(target,target.execution.field0,0x6c,1);}
 // Pet+678,4f4120: reset first, publish action, assign actual reference, then NewState25.
 function* initializeActionTask(actor,action,target){child(actor,actor.execution.field0,0x84,0,5);actor.execution.field4b30=action;createNativeReferenceLink(world).assign(actor.execution.field4b20,target===0?null:target);return yield* createNativePetState(actor,world).newStateTask(25);}
 function invoke(a,t,s,...args){if(known(t)){if(s===0x3a4)return remove(a);if(s===0x3fc)return acquire(a);if(s===0x400)return discard(a);if(s===0x678)return initializeAction(a,...args);}return call('invokeUnknownNativeScreensaverSpriteVirtual',a,t,s,...args);}
 const initializeAction=(...args)=>runNativeSynchronousTask(initializeActionTask(...args));
 function* invokeTask(a,t,s,...args){if(known(t)&&s===0x678)return yield* initializeActionTask(a,...args);return yield* resolveNativeTaskResultTask(invoke(a,t,s,...args));}
 return{remove,acquire,discard,initializeAction,initializeActionTask,invoke,invokeTask};
}
