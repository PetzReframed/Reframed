import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {nativeLoadInfoStorage,createNativeBreedLoadInfo,copyNativeLoadInfoBytes} from './native-breed-load-info.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetIdentityInfo} from './native-pet-identity-info.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativePetSaveCoordinator} from './native-pet-save-coordinator.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeOberonInitialization} from './native-oberon-initialization.js';
import {createNativePetPicture} from './native-pet-picture.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeSpecialBreedOn} from './native-pigs-bunnies.js';
import {createNativeAdoptionDialogs,NATIVE_ADOPTION_DIALOGS} from './native-adoption-dialogs.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativeApplicationStartupOptions} from './native-application-startup-options.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {DEFAULT_ADOPTION_DESTINATION,ADOPTION_CENTER_DESTINATION} from './native-adoption-destination.js';
// Sprite_Adpt Adopt Now 4de7a0..4deb4c (application command 4) and its naming
// coordinator 40fef0..4103fa. DialogBoxParamA becomes a yielded {kind:'dialog'}
// intent and 4d9d20's file write a yielded {kind:'write'}; the native caller
// stays suspended until the browser answers. Results are never synthesized.
export function createNativeAdoptionAdoptNow(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Adoption Adopt Now requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),global=n=>world[n]===undefined?fail(n):world[n];
 const shell=()=>call('getShlGlobals'),options=()=>call('getPetLifecycleGlobals');
 const bytes=p=>{const b=nativeRuntimeMemoryFor(p)?.bytes(p)??p;if(!(b instanceof Uint8Array))fail('ANSI byte storage');return b;};
 const strcpy=(to,from)=>{const s=bytes(from),d=bytes(to),n=s.indexOf(0);if(n<0)fail('terminated ANSI source');if(n+1>d.length)fail('original fixed buffer bounds');d.set(s.subarray(0,n+1));};
 const strlen=p=>{const b=bytes(p),n=b.indexOf(0);if(n<0)fail('terminated ANSI text');return n;};
 const dialogs=createNativeAdoptionDialogs(world);
 function* dialog(id,procedure,param){
  const module=shell().field518,parent=shell().field540;
  const result=yield Object.freeze({kind:'dialog',module,id,parent,procedure,param});
  if(!Number.isInteger(result))fail('DialogBoxParamA integer result');return result|0;
 }
 function petVirtual(pet,slot,...args){
  const table=pet.execution.field0;
  if(world.invokeNativeAdoptNowVirtual!==undefined)return call('invokeNativeAdoptNowVirtual',pet,table,slot,...args);
  if(!isNativeBreedVtable(table))return call('invokeUnknownNativeAdoptNowVirtual',pet,table,slot,...args);
  if(slot===0x474)return createNativePetPicture(world).capture(pet);
  return call('invokeUnknownNativeAdoptNowVirtual',pet,table,slot,...args);
 }
 function releaseFonts(){const fonts=world.global659534;if(!nil(fonts)){dialogs.destroyFonts(fonts);world.global659534=null;}}
 function playJingle(played){if(!played.value){played.value=1;dialogs.cursorSound(0x10);}}
 // 40fef0(descriptor, PetzInfo, &soundPlayed): true only after the certificate.
 function* name(descriptor,info,played,visit=null){
  const unavailable=()=>visit&&!visit.canAdopt();
  if(nil(info)||unavailable())return false;
  if(shell().field550!==0)return false;
  {const s=shell();s.field550=(s.field550+1)|0;}
  world.global6587ec=0;world.global6587ed=0;
  world.global659534=dialogs.createFonts();
  if((global('global66aa04')|0)>2){
   {const o=options();o.field34=(o.field34+1)|0;}{const o=options();o.field34=(o.field34+1)|0;}
   if((yield* dialog(0xb1,NATIVE_ADOPTION_DIALOGS.alert,0))===0||unavailable()){const s=shell();s.field550=(s.field550-1)|0;releaseFonts();return false;}
  }
  world.global658f24=-1;
  strcpy(global('global658e10'),descriptor.field2);strcpy(global('global659104'),descriptor.field330);
  const identity=createNativePetIdentityInfo(world),owner=global('global659424');
  if(!nil(info.field5bbb8)){strcpy(owner,identity.getText(info.field5bbb8));if(strlen(owner)===0)strcpy(owner,shellText(0x240));}
  else strcpy(owner,shellText(0x240));
  const param=(Number(info.flag5bbb0)&255?2:0)+1;
  {const o=options();o.field34=(o.field34+1)|0;}
  if((yield* dialog(0xa3,NATIVE_ADOPTION_DIALOGS.name,param))===0||unavailable()){const s=shell();s.field550=(s.field550-1)|0;releaseFonts();return false;}
  strcpy(descriptor.field2,global('global658e10'));
  if(nil(info.field5bbb8)){const raw=call('allocateNativePetConstruction',12);info.field5bbb8=nil(raw)?null:identity.constructText(raw);}
  identity.adoptText(info.field5bbb8,owner,-1);
  identity.setAncestryName(info.field5bbb4,global('global658e10'));
  identity.setAncestryAdopter(info.field5bbb4,owner);
  strcpy(shellText(0x240),owner);
  const heap=heapOf(info),stack=heap.registerStackStorage(new Uint8Array(28)),views=createNativeHeapRecordViews(heap,stack);for(const o of [0,12,16,20,24])views.pointers.add(o);
  const vector=views.record(0,12),filter=views.record(12,16),frames=createNativeWorldFrameOutput(world);let active=false;
  vector.field0=null;vector.field4=0;vector.field8=0;
  try{
   const allocation=call('allocateNativePetConstruction',0);if(!nil(allocation))heap.bytes(allocation).fill(0);vector.field0=allocation;
   frames.constructPredicate(filter,0);active=true;filter.field0=NATIVE_PET_SCENE_PREDICATE;filter.fieldc=0;
   const registry={get field110(){return world.global66a85c;},get field114(){return world.global66a860;},flag109:0};
   createNativeSceneCandidateQuery(world).enumerate(registry,vector,filter,0);frames.destroyPredicate(filter);active=false;
   const id=descriptor.field0&65535,count=vector.field4|0;let index=0;
   for(;index<count;index++)if((heap.readPointer(vector.field0,index*4).execution.field3694&65535)===id)break;
   if(index===count)fail('a scene pet with the named descriptor ID (410293 then reads past the candidate vector)');
   const pet=heap.readPointer(vector.field0,index*4);petVirtual(pet,0x474,0xf3);
   if(!visit)playJingle(played);
   {const o=options();o.field34=(o.field34+1)|0;}
   const owner=heap.readPointer(vector.field0,index*4).execution.field4b64,picture=nativeRuntimeMemoryFor(owner).readPointer(owner,0x1404),bitmap=nil(picture)?null:nativeRuntimeMemoryFor(picture).readPointer(picture,0); //46d940
   const result=yield* dialog(0xa4,NATIVE_ADOPTION_DIALOGS.certificate,bitmap);
   {const s=shell();s.field550=(s.field550-1)|0;}
   if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);vector.field0=null;heap.releaseStackStorage(stack);
   releaseFonts();return result!==0;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)frames.destroyPredicate(filter);if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(stack);}throw error;}
 }
 function heapOf(value){const h=nativeRuntimeMemoryFor(value);if(!h)fail('shared native heap');return h;}
 function shellText(offset){const s=shell(),h=nativeRuntimeMemoryFor(s);if(h)return h.bytes(s,offset,0x100);const v=s[`field${offset.toString(16)}`];if(!(v instanceof Uint8Array))fail('Shell owner-name bytes');return v;}
 function* adopt(sprite){
  const heap=nativeRuntimeMemoryFor(sprite),s=sprite?.execution;if(!heap||!isNativeAdoptionSpriteTable(s?.field0))fail('canonical actual Adoption sprite');
  const raw=heap.registerStackStorage(call('getNativeAdoptionAdoptNowStackBytes',0x430)),descriptor=nativeLoadInfoStorage(heap.bytes(raw,0,0x430));
  createNativeBreedLoadInfo(world).construct(descriptor,-1,null);
  const played={value:0},kept=[1,1];let adopted=false;
  const slot=i=>s['field'+(0x3ce4+i*16).toString(16)];
  try{
   for(let i=0;i<2;i++){
    kept[i]=1;const pet=slot(i).fieldc;
    if(nil(pet)||pet.execution.flag3e0c)continue;
    copyNativeLoadInfoBytes(descriptor,nativeLoadInfoStorage(heap.bytes(pet,0x3694,0x430)),0x430);
    const visit=world.nativeAdoptionRehome?.visitFor(pet);
    if(!(yield* name(descriptor,pet.execution.field4b64,played,visit)))continue;
    // Keep the visit that opened the dialog, even if the slot has since emptied.
    if(visit)yield* visit.adoptTask(register);else yield* register();
    function* register(){
     kept[i]=0;adopted=true;
     const live=slot(i).fieldc;strcpy(heap.bytes(live,0x3696,0x100),descriptor.field2);petVirtual(live,0x474,0xf3);
     const info=()=>slot(i).fieldc.execution.field4b64;info().flag5bbb2=0;
     const counter=heap.registerStackStorage(new Uint8Array(8));try{call('queryPerformanceCounter',counter);info().field9bc=new DataView(counter.buffer,counter.byteOffset,8).getInt32(0,true);}finally{heap.releaseStackStorage(counter);}
     info().field5bbb4.field18=call('nextUnixTime',null);
     createNativePetIdentityInfo(world).adoptText(info().field5bbb8,shellText(0x240),-1);
     if(!visit){const age=nativePetzInfoTraits(info().field9b0.field0)[8];createNativePetBiorhythmUpdate(world).traitVirtual(age,age.field0,0x10,12);} //Age trait; 4db210 returns 12 (port addition: a visitor keeps its age)
     if(((descriptor.field314>>>3)&1)&&!nativeSpecialBreedOn(world,descriptor.field310))info().flag5bbb1=1; //port switches: an adopted pig or bunny can breed while its animal is on (native-pigs-bunnies.js)
     {const p=slot(i).fieldc.execution;if(p.field39a8&0x200)p.field39a8^=0x200;}
     const registry=call('getNativePetRegistry'),row=registry.appendDescriptor();copyNativeLoadInfoBytes(row,nativeLoadInfoStorage(heap.bytes(slot(i).fieldc,0x3694,0x430)),0x430);
     registry.assignInfo(registry.appendInfo(),info());
     {const w=global('global6597e4');if(!nil(w)){const e=w.field0;w.flag14=1;call('resetEvent',e);}}
     const count=global('global66aa04'),rows=global('global66aa10'),savedRow=nativeLoadInfoStorage(nativeRuntimeMemoryFor(global('global66aa00')).bytes(global('global66aa00'),(count-1)*0x430,0x430)),savedInfo=nativeRuntimeMemoryFor(rows).readPointer(rows,count*16-4);
     const saved=yield* use('saveNativeAdoptedPet4d9d20',(d,p,sync)=>createNativePetSaveCoordinator(world).save(d,p,sync),savedRow,savedInfo,1);
     {const w=global('global6597e4');if(!nil(w)){w.flag15=1;call('setEvent',w.field0);w.flag14=0;}}
     if(visit&&saved)playJingle(played);
     return saved;
    }
   }
   if(adopted){
    const destination=typeof world.getNativeAdoptionDestinationArea==='function'?world.getNativeAdoptionDestinationArea():DEFAULT_ADOPTION_DESTINATION;
    const staying=destination===ADOPTION_CENTER_DESTINATION;
    const links=createNativeReferenceLink(world);
    for(let j=0;j<2;j++){
     const ref=slot(j);if(!nil(ref.fieldc)&&(kept[j]||staying))use('releaseNativeAdoptionSlotPet',pet=>releaseSlotPet(pet),ref.fieldc);
     if(!nil(ref.fieldc)){if(ref.field4!==ref)links.detach(ref);ref.fieldc=null;}
    }
    if(staying)createNativeAlpoDrawPoint(sprite,world).dirty(1);
    else use('setNativeAdoptionArea4ceb10',(manager,area)=>createNativeOberonInitialization(world).request(manager,area),global('global66a810'),Uint8Array.from([...destination].map(c=>c.charCodeAt(0)).concat(0)));
    use('countNativeAdoptedPets47a460',receiver=>createNativeApplicationStartupOptions(world).countAdopted(receiver),call('getNativeShellGlobalStorage').global668a84);
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 // Pet+6c 4d3cd0(1): the pet that was not chosen leaves the world.
 function releaseSlotPet(pet){return createNativeActorRemoval(world).invoke(pet,pet.execution.field0,0x6c,1);}
 return{adopt,name,hostServices:{adoptNativeAdoptionPets4de7a0:adopt}};
}
