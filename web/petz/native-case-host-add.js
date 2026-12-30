import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeActorStorage} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows,copyNativeLoadInfoBytes} from './native-breed-load-info.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeDownloadFilmstrip} from './native-download-filmstrip.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeCaseGeometry} from './native-case-geometry.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeCaseOptions} from './native-case-options.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from './native-family-room-toy-construction.js';
import {createNativeToySpawn} from './native-toy-spawn.js';
import {createNativeSpriteSpray} from './native-sprite-spray.js';
import {createNativeYellowCatDancer} from './native-yellow-cat-dancer.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';

// Case Host +14 4e2560: admit a toy child into the suitcase. The gate requires
// child+39a8 bit1 and child+20; the WORD ID list at Case+439c grows through
// 4e5300 (capacity max(needed,max(cap*2,1)), zeroing only the old count) and
// gains the child's +3694 ID once. A path absent from the +3dc8 LoadInfo rows
// (exact byte compare against +202) with an ID below 15000 (4c9130) is
// persisted by 4e2250. The child then runs +6c(1) and, with a second
// argument, +2a8(1,-1); the result is the byte 1 (0 when the gate fails).
// 4e2250 rereads "Case ListSize"/"Case NameInfo", appends the child's LoadInfo
// row, its 260-byte name row and its downloaded Petz5Filmstrip, writes both
// options back and recomputes the Case scrollbar like Case4e49f0. Bytes after
// the copied name come from the automatic frame (zero here).
// Port fix (petz/world/bugs/original/case-takes-a-hermit-crab-and-crashes.md): Sprite_Crab's InitToyResources 497730 loads no away strip, so a
// Hermit Crab row has no picture and, with the crab in the Case, FixRects' away placement
// (4ebbe0 -> 435010) faults. The Case refuses it here and in its drop test, as it refuses a
// toy whose LoadInfo flags lack bit 1; a crab row an older save holds still comes out.
export const nativeCaseRefusesToy=s=>nativeAdoptionBallKind(s.field0)==='crab';
// Deliberate deviation (from a reported bug): the Easter Egg and the Xmas ornament and
// light are not caseable (+365d stays 0 from 4a6700) and their LoadInfo flags lack bit 1, so the
// original Case refuses them in 4e20f0 and here. One lying loose in the room is put away without a
// Case row, as Cleanup's unsaveable pass removes it; the Basket and Boxes dispense new ones.
export const nativeCasePutsAwayLoosePart=(s,world)=>{const area=world.global66a820;if(area==null||area===0||s.field3b64!==area)return false;const kind=nativeFamilyRoomToyKind(s.field0);
 // Loose balloons have no Away strip. Retire them through normal Case removal,
 // without a row; the Cart can dispense another. Never take its attached balloon.
 if(kind==='balloon'){const heap=nativeRuntimeMemoryFor(s),pump=heap.readPointer(heap.owner(s),0x3c70);return pump===null||pump===0;}
 return['easteregg','xmasornament','xmaslight'].includes(kind);};
export function createNativeCaseHostAdd(world){
 const fail=n=>{throw Error(`Native Case host add requires ${n}.`);},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const pet=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const toy=t=>nativeStarterToyKind(t)||nativeAdoptionBallKind(t)||nativeFamilyRoomToyKind(t);
 const div=(a,b)=>{a|=0;b|=0;if(b===0||(a===-2147483648&&b===-1))fail('nonfaulting IDIV');return Math.trunc(a/b)|0;};
 function child(actor,slot,...args){
  const t=actor.execution.field0;
  if(world.invokeNativeCaseHostChildVirtual!==undefined)return call('invokeNativeCaseHostChildVirtual',actor,t,slot,...args);
  if(slot===0x20)return createNativeGoalTargetTypes(world).invoke(actor,t,slot,...args);
  if(slot===0x6c){if(pet(t))return createNativeActorRemoval(world).removePet(actor,...args);if(nativeFamilyRoomToyKind(t)==='spra')return createNativeSpriteSpray(world).setDeleted(actor,...args); /*Sprite_Spra 499cc0*/if(nativeFamilyRoomToyKind(t)==='danc')return createNativeYellowCatDancer(world).setDeleted(actor,...args); /*Sprite_Danc shares 499cc0*/if(toy(t)||isNativePictureFrameTable(t)||isNativeEnchantedBoxTable(t))return createNativeActorRemoval(world).removeAlpo(actor,...args);} //the frame and box modules import Alpo 4a85e0 too
  if(slot===0x2a8&&(nativeStarterToyKind(t)||nativeAdoptionBallKind(t)))return createNativeToySpawn(world,nativeRuntimeMemoryFor(actor)).toyVirtual(actor,t,slot,...args); //module +2a8
  if(slot===0x2a8&&(toy(t)||isNativePictureFrameTable(t)||isNativeEnchantedBoxTable(t)))return createNativeToyUpdateVirtuals(world)(actor,t,slot,...args); //both boxes import PlayFoleySound 4a8ce0
  return call('invokeUnknownNativeCaseHostChildVirtual',actor,t,slot,...args);
 }
 const caseOf=host=>{const heap=nativeRuntimeMemoryFor(host);if(!heap)fail('shared Case host');return createNativeActorStorage(heap,heap.owner(host),'alpo');};
 const text=bytes=>{const end=bytes.indexOf(0);return end<0?bytes:bytes.subarray(0,end);};
 const same=(a,b)=>{a=text(a);b=text(b);if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;};
 //4e2250
 function appendLoadInfo(caseActor,readSource,readName){
  const s=caseActor.execution,heap=nativeRuntimeMemoryFor(caseActor),owner=heap.owner(caseActor),av=createNativeHeapRecordViews(heap,owner);
  av.pointers.add(0x3dc8);av.pointers.add(0x3dd4);
  const raw=heap.registerStackStorage(new Uint8Array(0x580)),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,raw.length);
  views.pointers.add(0x10);
  const loadInfo=createNativeBreedLoadInfo(world),frames=createNativeFilmstripFrames(world),descriptors=av.record(0x3dc8,12),strips=av.record(0x3dd4,12),filenames=views.record(0x10,12);
  const allocate=size=>{const p=call('allocateNativePetConstruction',Math.max(size>>>0,1));if(!nil(p)){heap.bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(size|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Case host add allocation failed.'),{nativeCode:e.code});};
  const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
  function reserve(vector,wanted,stride){if(wanted<=vector.field8)return;const cap=Math.max(wanted,1,vector.field8<<1),old=vector.field0,count=vector.field4;vector.field8=cap;const p=allocate(Math.imul(cap,stride));vector.field0=p;if(stride===0x430)for(let i=0;i<count;i++)loadInfo.construct(nativeLoadInfoRows(p)[i]);if(count&&!nil(old))heap.bytes(p).set(heap.bytes(old,0,count*stride));free(old);}
  const read=(name,dest,size)=>world.readNativeShellOption477e40===undefined?createNativeOptionStorage(world).read(world.global6658d0,name,dest,size,3,0):call('readNativeShellOption477e40',world.global6658d0,name,dest,size,3,0);
  const write=(name,src,size)=>world.writeNativeShellOption477ab0===undefined?createNativeOptionWriting(world).write(world.global6658d0,name,src,size,3):call('writeNativeShellOption477ab0',world.global6658d0,name,src,size,3);
  let active=false;
  try{
   data.setInt32(0xc,0,true);filenames.field0=null;filenames.field4=0;filenames.field8=0;filenames.field0=allocate(0);active=true;
   read('Case ListSize',raw.subarray(0xc,0x10),4);
   const stored=data.getInt32(0xc,true);reserve(filenames,stored,260);
   if(stored>filenames.field4)heap.bytes(filenames.field0).fill(0,filenames.field4*260,stored*260);
   if(stored>0){filenames.field4=stored;read('Case NameInfo',filenames.field0,Math.imul(stored,260));}
   //41de80 then the 0x10c-DWORD copy of the child's LoadInfo (+3694).
   const source=readSource(),index=descriptors.field4;
   reserve(descriptors,(index+1)|0,0x430);descriptors.field4=(index+1)|0;const row=nativeLoadInfoRows(descriptors.field0)[index];row.backing.fill(0);loadInfo.construct(row);copyNativeLoadInfoBytes(row,source,0x430);
   //Name row: strcpy of +3896 into a 260-byte automatic buffer, then a 0x41-DWORD copy.
   const name=text(readName()),buffer=raw.subarray(0x50,0x50+260);buffer.set(name);buffer[name.length]=0;
   reserve(filenames,(filenames.field4+1)|0,260);filenames.field4=(filenames.field4+1)|0;heap.bytes(filenames.field0,(filenames.field4-1)*260,260).set(buffer);
   const added=nativeLoadInfoRows(descriptors.field0)[index],selector=added.field308,path=added.field202;
   const download=world.loadNativeCaseFilmstripDownload?call('loadNativeCaseFilmstripDownload',3,path,selector):createNativeDownloadLoading(world,heap).load(3,path,selector);
   const strip=world.castNativeCaseFilmstripDownload?call('castNativeCaseFilmstripDownload',download,'XDownload','Petz5Filmstrip'):createNativeDownloadFilmstrip(world,heap).cast(download);
   reserve(strips,(strips.field4+1)|0,4);strips.field4=(strips.field4+1)|0;heap.writePointer(strips.field0,(strips.field4-1)*4,strip);
   const count=filenames.field4;data.setInt32(0xc,count,true);
   if(count>0){write('Case ListSize',raw.subarray(0xc,0x10),4);write('Case NameInfo',filenames.field0,Math.imul(count,260));}
   else{const options=createNativeCaseOptions(world);options.removeOption(world.global6658d0,'Case ListSize');options.removeOption(world.global6658d0,'Case NameInfo');}
   const columns=s.field3dfc,quotient=div(s.field3dcc,columns);s.field3de4=(div(quotient,2)-div(s.field3df8,2))|0;s.field3e40=(div(s.field3dcc,columns)-1)|0;
   const out=offset=>{const r={};for(const o of[0,4,8,12])Object.defineProperty(r,`field${o.toString(16)}`,{get:()=>data.getInt32(offset+o,true),set:x=>data.setInt32(offset+o,x,true)});return r;};
   const film=s.field3c24,rect=frames.namedRectangle(film,out(0x28),'ToyzA'),frame=frames.rectangle(film,out(0x38),film.field112),draw=createNativeCaseGeometry(world).invoke(caseActor,s.field0,0x28);
   const dx=(draw.field0-frame.field0)|0,start=(dx+rect.field0+5)|0,end=(dx+rect.field8-10)|0;s.field3e44=(div(Math.imul((end-start)|0,s.field3de4),s.field3e40)-dx+start)|0;
   call('getShlGlobals').flag2c4=1;
  }finally{if(active)free(filenames.field0);heap.releaseStackStorage(raw);}
 }
 // Keep the actor wrapper's two live reads at their original callback boundaries.
 // Cheat inventory can append an existing native catalog descriptor without
 // fabricating an actor, changing RNG, or constructing a temporary live toy.
 function addToList(caseActor,toyActor){const heap=nativeRuntimeMemoryFor(toyActor);return appendLoadInfo(caseActor,()=>heap.bytes(toyActor,0x3694,0x430).slice(),()=>heap.bytes(toyActor,0x3896,260));}
 function addLoadInfo(caseActor,info){return appendLoadInfo(caseActor,()=>info.backing.slice(0,0x430),()=>info.field202);}
 //4e25b2..4e26a4: the part after the gate (also the basket helper's continuation).
 function admit(host,toyActor,second){
  if(pet(toyActor?.execution?.field0)||((toyActor?.execution?.field39a8??0)&0x200)!==0||world.nativeAdoptionRehome?.isVisitor?.(toyActor))return 0;
  const caseActor=caseOf(host),s=caseActor.execution,heap=nativeRuntimeMemoryFor(caseActor),av=createNativeHeapRecordViews(heap,heap.owner(caseActor));av.pointers.add(0x439c);
  const ids=av.record(0x439c,12),id=toyActor.execution.field3694&0xffff,words=()=>nil(ids.field0)?null:heap.bytes(ids.field0);
  let found=false;{const w=words();for(let i=0;i<(ids.field4>>>0);i++)if((w[i*2]|(w[i*2+1]<<8))===id){found=true;break;}}
  if(!found){
   const needed=(ids.field4+1)|0;
   if(needed>ids.field8){const cap=Math.max(needed,Math.max(ids.field8<<1,1)),old=ids.field0,count=ids.field4;ids.field8=cap;const p=call('allocateNativePetConstruction',Math.max(cap*2,1));heap.bytes(p).fill(0,0,count*2);ids.field0=p;if(count)heap.bytes(p).set(heap.bytes(old,0,count*2));if(!nil(old))call('freeNativePetConstruction',old);}
   ids.field4=needed;const w=words();w[(needed-1)*2]=0;w[(needed-1)*2+1]=0;w[(needed-1)*2]=id&255;w[(needed-1)*2+1]=id>>8;
  }
  const name=heap.bytes(toyActor,0x3896,260);let matched=false;
  for(let i=0;i<(s.field3dcc>>>0);i++)if(same(name,nativeLoadInfoRows(s.field3dc8)[i].backing.subarray(0x202,0x202+260))){matched=true;break;}
  if(!matched&&(toyActor.execution.field39a8&2)&&((id<<16)>>16)<15000)addToList(caseActor,toyActor);
  child(toyActor,0x6c,1);
  if(!nil(second))child(toyActor,0x2a8,1,-1);
  return 1;
 }
 // Port fix (petz/world/bugs/original/surprise-lid-can-never-be-put-away.md): the gate refuses the Surprise lid (LoadInfo flags 1), so a lid
 // left out of its present stayed in the room for good, even through Cleanup. A lid that is
 // not on a present is admitted without a row: the present's own row brings a new lid back.
 // The Bubble Maker (flags 1, caseable at 10002879) gets the same fix.
 // Loose Paint Brushes are caseable but also have catalog flags 1. Remove them without adding a separate row.
 const stray=s=>{
  const k=nativeFamilyRoomToyKind(s.field0);
  if(k==='paintbrush'){const area=world.global66a820;return area!=null&&area!==0&&s.field3b64===area;}
  if(nativeCasePutsAwayLoosePart(s,world))return true;
  return(k==='surpriselid'||k==='bubblemaker')&&nativeFamilyRoomToyHostKind(s.field3b64?.field0)!=='surprise';
 };
 function add(host,toyActor,second){
  if(pet(toyActor?.execution?.field0)||((toyActor?.execution?.field39a8??0)&0x200)!==0||world.nativeAdoptionRehome?.isVisitor?.(toyActor)||nativeCaseRefusesToy(toyActor.execution))return 0;
  if(!(toyActor.execution.field39a8&2)&&!stray(toyActor.execution)||!low(child(toyActor,0x20)))return 0;
  return admit(host,toyActor,second);
 }
 return{add,admit,addToList,addLoadInfo};
}
