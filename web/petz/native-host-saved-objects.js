import {readWideRoomMarkers,restoreWideRoomSavedToy,wideRoomSaveHost} from './native-wide-room-recovery.js';
import {treePayloadForRow,withTreeRestore} from './native-tree-host-payload.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {readBlob,treeHostKey} from './native-tree-host-options.js';
import {withNativeSavedToyReadIdentity,nativeSavedHostReadName,withPrivateGardenPlant} from './native-saved-toy-read-identity.js';
import {createNativePaintCan} from './native-paint-can.js';
import {createNativeLegacyEasterBasket} from './native-legacy-easter-basket.js';
import {createNativeMarbleVase} from './native-marble-vase.js';
import {createNativeXmasBox} from './native-xmas-box.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeCoalBag} from './native-coal-bag.js';
import {createNativeCircusWagonShelves,isNativeCircusWagonHostTable} from './native-circus-wagon-shelves.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from './native-family-room-toy-construction.js';
import {nativeStarterToyKind,nativeStarterToyHostKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind,nativeAdoptionBallHostKind} from './native-adoption-ball-construction.js';
import {isNativePictureFrameTable,isNativePictureFrameHostTable} from './native-family-room-picture-frame.js';
import {isNativeEnchantedBoxTable,isNativeEnchantedBoxHostTable} from './native-enchanted-box-construction.js';
import {createNativeKitchenCabinet,isNativeKitchenCabinetHostTable} from './native-kitchen-cabinet.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeSpriteHole} from './native-sprite-hole.js';
import {createNativeSpriteTreatBox} from './native-sprite-treat-box.js';
import {createNativeSpriteBask} from './native-sprite-bask.js';
import {createNativeSurprise} from './native-surprise.js';
import {createNativeSpriteShel,nativeSpriteShelRolls} from './native-sprite-shel.js';

// Complete Host::Load4c15d0..4c18ce. A saved row is AlpoInfo0x2b4;
// the automatic vector owns bytes only, never the restored child actors.
import {restoredHostRows,isFrozenRoomRow} from './native-restored-host-rows.js';
export function createNativeHostSavedObjects(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Host saved objects requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const known=t=>Boolean(nativeFamilyRoomToyKind(t)||nativeStarterToyKind(t)||nativeAdoptionBallKind(t)||isNativePictureFrameTable(t)||isNativeEnchantedBoxTable(t));
 const inheritedHost=t=>Boolean(nativeFamilyRoomToyHostKind(t)||nativeStarterToyHostKind(t)||nativeAdoptionBallHostKind(t)||isNativePictureFrameHostTable(t)||isNativeEnchantedBoxHostTable(t));
 const text=b=>{const end=b.indexOf(0);if(end<0)fail('terminated ANSI bytes');return String.fromCharCode(...b.subarray(0,end));};
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function allocate(n){const p=call('allocateNativePetConstruction',n>>>0);if(!nil(p))return p;const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native saved-object allocation failure.'),{nativeCode:e.code});}
 //4c2530 reserve and4c27d0 default initialization, preserving the two untouched
 // alignment bytes when assigning existing AlpoInfo rows.
 function reserve(vector,count,heap){const input=call('getNativeHostLoadStackBytes',12);if(!(input instanceof Uint8Array)||input.length!==12)fail('exact12 reserve automatic bytes');const raw=heap.registerStackStorage(input);try{reserveBody(vector,count,heap);heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}}
 function reserveBody(vector,count,heap){if(count<=vector.field8)return;const old=vector.field0;vector.field8=Math.max(count,1,vector.field8<<1);const p=allocate(Math.imul(vector.field8,0x2b4)),before=vector.field4;vector.field0=p;heap.bytes(p,0,Math.imul(before,0x2b4)).fill(0);
  const rows=vector.field4,dest=vector.field0;for(let i=0;i<rows;i++){const a=heap.bytes(dest,i*0x2b4,0x2b4),b=heap.bytes(old,i*0x2b4,0x2b4);a.set(b.subarray(0,0x20e));a.set(b.subarray(0x210),0x210);}free(old);
 }
 function toy(actor,slot,...args){const table=actor.execution.field0;if(world.invokeNativeHostLoadToyVirtual!==undefined)return call('invokeNativeHostLoadToyVirtual',actor,table,slot,...args);if(!known(table))fail('known restored ToySprite virtual');if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);return createNativeAdoptionStarterToyInitialization(world).invoke(actor,table,slot,...args);}
 function parent(host,actor){const table=host.field0;if(world.invokeNativeHostLoadParentVirtual!==undefined)return call('invokeNativeHostLoadParentVirtual',host,table,0x14,actor,0);if(isNativeKitchenCabinetHostTable(table))return createNativeKitchenCabinet(world).invokeHost(host,table,0x14,actor,0);
  if(isNativeCircusWagonHostTable(table))return createNativeCircusWagonShelves(world).invokeHost(host,table,0x14,actor,0);
  const kind=nativeFamilyRoomToyHostKind(table);if(kind==='paintcan'){const h=nativeRuntimeMemoryFor(host);return createNativePaintCan(world,createNativeToyUpdateVirtuals(world)).moveInside(createNativeActorStorage(h,h.owner(host)),actor,0);}if(kind==='vase'){const h=nativeRuntimeMemoryFor(host);return createNativeMarbleVase(world).moveInside(createNativeActorStorage(h,h.owner(host)),actor,0);}if(kind==='xmasbox'){const h=nativeRuntimeMemoryFor(host);return createNativeXmasBox(world,createNativeToyUpdateVirtuals(world)).moveInside(createNativeActorStorage(h,h.owner(host)),actor,0);}if(kind==='coalbag'){const h=nativeRuntimeMemoryFor(host);return createNativeCoalBag(world).moveInside(createNativeActorStorage(h,h.owner(host)),actor,0);}if(kind==='tbox'||kind==='bask'){const heap=nativeRuntimeMemoryFor(host),owner=createNativeActorStorage(heap,heap.owner(host));return(kind==='tbox'?createNativeSpriteTreatBox(world):createNativeSpriteBask(world)).moveInside(owner,actor,0);}
  if(kind==='surprise'){const h=nativeRuntimeMemoryFor(host);return createNativeSurprise(world,createNativeToyUpdateVirtuals(world)).moveInside(createNativeActorStorage(h,h.owner(host)),actor,0);} //Sprite_Pres Host+14 4a1050
  // Remaining known Area and toy Host tables inherit4c1c60 (Chest's wrapper is identical).
  if(inheritedHost(table)||castNativeStartupArea(host,world)!==null){createNativeSceneMembership(world).moveToArea(world.global66a810,actor,host,-1);return 1;}fail('restored parent Host +14');
 }
 function load(host){
  return loadRows(host,null);
 }
 function loadRows(host,privateName){
  const heap=nativeRuntimeMemoryFor(host);if(!heap)fail('shared Host storage');const input=call('getNativeHostLoadStackBytes',0x120);if(!(input instanceof Uint8Array)||input.length!==0x120)fail('exact288 automatic bytes');
  const raw=heap.registerStackStorage(input),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);views.pointers.add(12);const vector=views.record(0,12),cell=views.record(16,4),point=views.record(24,8);views.record(12,4).field0=host;let stage=-1;
  const hostName=()=>privateName??nativeSavedHostReadName(host)??text(host.field9);
  const key=heap.bytes(raw,32,256),format=suffix=>{const value=`Host ${hostName()}'s ${suffix}`;if(value.length>=key.length)fail('native256-byte option key');for(let i=0;i<value.length;i++)key[i]=value.charCodeAt(i);key[value.length]=0;return key;};
  const read=(name,dest,size)=>use('readNativeHostSavedOption',(owner,k,b,n,t,z)=>createNativeOptionStorage(world).read(owner,k,b,n,t,z),world.global6658d0,name,dest,size,3,0);
  const partition=host.flag8&&privateName===null&&(world.restoredRoomSet||world.restoredFamilyRoom)?restoredHostRows(world,hostName()):null;
  try{vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=allocate(0);stage=0;
   if(host.flag8){cell.field0=0;const name=format('ListSize');if(world.readNativeHostOption!==undefined)call('readNativeHostOption',host,text(name),cell,4,3,0);else read(name,heap.bytes(raw,16,4),4);
    const count=cell.field0;if(count>0){reserve(vector,count,heap);if(count>vector.field4)heap.bytes(vector.field0,Math.imul(vector.field4,0x2b4),Math.imul(count-vector.field4,0x2b4)).fill(0);vector.field4=count;
     if(read(format('AlpoInfo'),vector.field0,Math.imul(cell.field0,0x2b4))){
      let treePayload,treePayloadRead=false,wideMarkers;
      for(let i=0,offset=0;i<vector.field4;i++,offset+=0x2b4){const row=heap.bytes(vector.field0,offset,0x2b4),d=new DataView(row.buffer,row.byteOffset,row.length);
       if(world.nativeSwitchLoadRoomRow && !world.nativeSwitchLoadRoomRow(host,privateName,row))continue;
       if(partition&&isFrozenRoomRow(world,hostName(),partition,row))continue;
       if(text(row.subarray(0x104))!=='Hole'){const savedRow=row.slice();
        const downloaded=use('loadNativeHostToyDownload',(type,path,selector)=>createNativeDownloadLoading(world,heap).load(type,path,selector),2,row,d.getInt32(0x208,true)),table=downloaded?.execution?.field0??downloaded?.field0;
        const actor=world.castNativeHostToyDownload===undefined&&(nil(downloaded)||known(table))?downloaded:call('castNativeHostToyDownload',downloaded,'XDownload','ToySprite');if(nil(actor))continue;
        const live=heap.bytes(vector.field0,offset,0x2b4),ld=new DataView(live.buffer,live.byteOffset,live.length);const savedIdentity={name:text(live.subarray(0x104)),id:ld.getInt16(0x20c,true)};actor.execution.field3694=savedIdentity.id;
        use('ensureNativeHostLoadedAlpoId',a=>createNativeAlpoInitialization(a,world).ensureUniqueId(),actor);
        const owner=heap.owner(live),base=live.byteOffset-heap.bytes(owner).byteOffset;toy(actor,0x2c,createNativeHeapRecordViews(heap,owner).record(base+0x210,16));
        for(let j=0;j<37;j++)toy(actor,0x190,j,ld.getInt32(0x220+j*4,true));
        const receiver=views.record(12,4).field0;
        const restore=body=>{
         if(privateName!==null)return withPrivateGardenPlant(actor,body);
         if(nativeFamilyRoomToyKind(actor.execution.field0)!=='xmastree')return body();
         if(!treePayloadRead){treePayload=readBlob(world,treeHostKey(nativeSavedHostReadName(host)??text(host.field9)));treePayloadRead=true;}
         return withTreeRestore(actor,treePayloadForRow(treePayload,i,savedRow,vector.field4),body);
        };
        restore(()=>withNativeSavedToyReadIdentity(actor,savedIdentity,()=>{toy(actor,0x2d8,0,receiver);
        if(nativeFamilyRoomToyKind(actor.execution.field0)==='easterbasket')createNativeLegacyEasterBasket(world).restoreRestingFrame(actor);
        if(nativeSpriteShelRolls(actor.execution.field0))createNativeSpriteShel(world).standRestored(actor,rect=>toy(actor,0x2c,rect)); //port: a Skull saved lying on a roll frame
        const nested=actor.execution.field3430;use('loadNativeHostNestedObjects',h=>{const table=h.field0;if(nativeFamilyRoomToyHostKind(table)==='danc')return;/*Sprite_Danc LoadToyz 4098f0 RET: InitToyHostStuff makes a fresh Pom-Pom*/if(!inheritedHost(table))return call('invokeNativeHostLoadNestedVirtual',h,table,0xc);return load(h);},nested);}));parent(receiver,actor);
        if(world.wideRoomActive&&wideRoomSaveHost(receiver)){
         wideMarkers??=readWideRoomMarkers(world,text(host.field9));
         restoreWideRoomSavedToy(world,receiver,actor,wideMarkers.get(i),savedRow);
        }
       }else{
        const first=use('castNativeHostLoadArea',h=>castNativeStartupArea(h,world),views.record(12,4).field0);if(nil(first))continue;
        const live=heap.bytes(vector.field0,offset,0x2b4),ld=new DataView(live.buffer,live.byteOffset,live.length),y=Math.trunc(((ld.getInt32(0x21c,true)+ld.getInt32(0x214,true))|0)/2),x=Math.trunc(((ld.getInt32(0x218,true)+ld.getInt32(0x210,true))|0)/2);point.field0=x;point.field4=y;
        const area=use('castNativeHostLoadArea',h=>castNativeStartupArea(h,world),views.record(12,4).field0);use('makeNativeHostSavedHole',(a,p)=>{if(a.field0===NATIVE_AREA_TABLES.root||a.field0===NATIVE_AREA_TABLES.crib||isNativePlaypenAreaTable(a.field0))return null;return createNativeSpriteHole(world).makeHoleHere(a,p);},area,point);
       }
      }
     } // Failed option read calls4098f0(level2,message), an original RET.
    }
   }
   const p=vector.field0;stage=-1;free(p);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===0){const p=vector.field0;if(!nil(p)){free(p);vector.field0=null;}}heap.releaseStackStorage(raw);}throw error;}
  if(partition?.privateName)loadRows(host,partition.privateName);
 }
 return{load};
}
