import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeApplicationRegistration} from './native-application-registration.js';

// Complete479ed0..47a1ad,47a8a0..47aa53,47a420..47a453.
// Also complete playpen save47a1b0..47a36a; IDs retain original WORD writes.
const options=[['Max Auto Save Photos',0x2c,4],['Photo Dialog Position',0x3c,16],['Make Starter Position',0x4c,16],['Family Tree Position',0x14,16],['Confirm Web Launch',0x166,1],['Warn Used Nametag',0x167,1],['Warn About Monitor',0x16b,1],['Warn About Sound Init',0x16c,1],['Warn About No ACM',0x16d,1],['Warn About Bad ACM',0x16e,1],['Warn About 8Bit Sound',0x16f,1],['Warn About Making Pet',0x170,1],['Warn About Performance',0x171,1],['Warn About Workspace',0x172,1],['Warn About No Breed',0x173,1],['Warn About No Breed',0x174,1],['Warn About No Family Model',0x175,1]];
const active=[['Auto Save Photos',0x3e4,1],['Photo Has Background',0x3e5,1],['Camera Movie Mode',0x3e6,1],['Max Number Movies',0x3e8,4],['Play Sound Effects',0x3ec,1],['Play Area Sounds',0x3ed,1],['Only Sound in Front',0x3ee,1],['Cover Mouse Hole',0x3ef,1],['No Hosts in Scene',0x3f0,1],['Want Banner Help',0x3f1,1],['Want Door Locked',0x3f2,1],['Start in Fullscreen',0x3f3,1]];
export function createNativeApplicationSettingsSave(world){
 const fail=n=>{throw Error(`Native settings save requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>world[n]===undefined?fail(n):world[n],shell=()=>('global668a80'in world)?world.global668a80:call('getShlGlobals');
 const memory=p=>nativeRuntimeMemoryFor(p)??fail('shared settings storage');
 const write=(name,p,size,type=3)=>world.writeNativeShellOption477ab0===undefined?createNativeOptionWriting(world).write(global('global6658d0'),name,p,size,type):call('writeNativeShellOption477ab0',global('global6658d0'),name,p,size,type);
 const field=(p,name,offset,size)=>write(name,memory(p).bytes(p,offset,size),size);
 const string=(p,name,offset)=>{const b=memory(p).bytes(p).subarray(offset),end=b.indexOf(0);if(end<0)fail('terminated settings string');return write(name,b.subarray(0,end+1),end+1,1);};
 function saveOptions(p){for(const[name,offset,size]of options)field(p,name,offset,size);}
 // Port addition: the one write saveShell makes for the active option at Shell +offset, under saveShell's own condition
 // (a live retail Shell, +2c set). General Options makes it when one of its boxes changes (native-general-options.js),
 // as its OK step would through saveShell. The string at +3f4 is "Playpen Wallpaper", which its wallpaper scroll bar changes.
 function saveShellOption(p,offset){
  const entry=active.find(([,at])=>at===offset);if(!entry&&offset!==0x3f4)fail(`an active option at Shell +${offset.toString(16)}`);
  const live=shell();if(!nil(live)&&!nil(live.field30)&&live.flag2c){if(entry)field(p,...entry);else string(p,'Playpen Wallpaper',0x3f4);}
 }
 function saveScreensaver(p){field(p,'SSV Num Adopted',0x14,4);field(p,'SSV Showcase Msg',0x11,1);}
 function saveShell(p){
  const heap=memory(p),scratch=call('getNativeApplicationSettingsSaveStackBytes',16);if(!(scratch instanceof Uint8Array)||scratch.length!==16)fail('16 automatic bytes');const raw=heap.registerStackStorage(scratch);
  const read=name=>{raw[0]=0;if(world.readNativeShellOption477e40===undefined)createNativeOptionStorage(world).read(global('global6658d0'),name,raw,13,3,0);else call('readNativeShellOption477e40',global('global6658d0'),name,raw,13,3,0);};
  const validate=mode=>world.validateNativeSettingsSerial4864e0===undefined?createNativeApplicationRegistration(world).validate(raw,mode):call('validateNativeSettingsSerial4864e0',raw,mode);
  try{
   string(p,'Petz Root Path',0x38);string(p,'Petz Full Program Name',0x13c);
   if(heap.bytes(p,0x1d,1)[0]){
    let valid=true;if(shell().field278!==0){read('Serial Number Dogz');valid=(Number(validate(1))&255)!==0;}
    if(shell().field278!==1){read('Serial Number Catz');if(valid)valid=(Number(validate(0))&255)!==0;}
    if(valid){heap.bytes(p,0x1d,1)[0]=0;field(p,'First Time Run',0x1d,1);}
   }
   for(const[name,offset]of [['Number Conceptions',0x20],['Time First Launched',0x24],['Number Times Run',0x358]])field(p,name,offset,4);
   const live=shell();if(!nil(live)&&!nil(live.field30)&&live.flag2c){
    for(const[name,offset,size]of active)field(p,name,offset,size);
    string(p,'Playpen Wallpaper',0x3f4);string(p,'Last User Name Entered',0x240);field(p,'Last Run Mode',0x278,4);if(world.saveNativeShellPlaypen47a1b0===undefined)savePlaypen(p);else call('saveNativeShellPlaypen47a1b0',p);
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function savePlaypen(p){
  const heap=memory(p),bytes=call('getNativeApplicationSettingsSaveStackBytes',28);if(!(bytes instanceof Uint8Array)||bytes.length!==28)fail('28 automatic bytes');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);for(const offset of[0,12,16,20])views.pointers.add(offset);
  const vector=views.record(0,12),predicate=views.record(12,16),frames=createNativeWorldFrameOutput(world);let owned=false,active=false;
  const release=()=>{owned=false;if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);};
  const actorAt=i=>heap.readPointer(vector.field0,i*4);
  function child(actor,slot){const table=actor.execution.field0;if(world.invokeNativeShellPlaypenVirtual!==undefined)return call('invokeNativeShellPlaypenVirtual',actor,table,slot);if(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)){if(slot===0x138){const info=actor.execution.field4b64;return memory(info).bytes(info,0x5bbb2,1)[0];}if(slot===0x13c)return actor.execution.flag3e0c;}return call('invokeUnknownNativeShellPlaypenVirtual',actor,table,slot);}
  try{
   vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',1);
   if(nil(vector.field0)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native playpen save allocation failed.'),{nativeCode:e.code});}heap.bytes(vector.field0).fill(0);owned=true;
   if(!heap.bytes(p,0x2d,1)[0]){const live=shell();if(!nil(live)&&!nil(live.field30)&&live.flag2c){
    frames.constructPredicate(predicate,0);predicate.field0=NATIVE_PET_SCENE_PREDICATE;active=true;
    const registry=global('global66a85c');if(world.enumerateNativeShellPlaypen4c9720!==undefined)call('enumerateNativeShellPlaypen4c9720',registry,vector,predicate,0);else createNativeSceneCandidateQuery(world).enumerate({get field110(){return registry?.field0===undefined?global('global66a85c'):registry.field0;},get field114(){return registry?.field4===undefined?global('global66a860'):registry.field4;},flag109:0},vector,predicate,0);
    active=false;frames.destroyPredicate(predicate);let count=0;
    for(let i=0;i<vector.field4;i++){
     if(Number(child(actorAt(i),0x138))&255)continue;
     if(Number(child(actorAt(i),0x13c))&255)continue;
     if(count===8&&world.nativeCaseSlots)break; //port addition: more than 8 pets out (PETZ_MAX_PETS) would write past the 16-byte field into Shell +358
     const actor=actorAt(i),b=memory(actor.execution).bytes(actor.execution,0x3694,2),out=heap.bytes(p,0x348+count*2,2);out.set(b);count++;
    }
    // Original has no eight-entry cap: excess IDs also write adjacent Shell bytes.
    if(count<8)heap.bytes(p,0x348+count*2,(8-count)*2).fill(0);
    field(p,'Pets in Playpen',0x348,16);
   }}
   release();heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)frames.destroyPredicate(predicate);if(owned)release();heap.releaseStackStorage(raw);}throw error;}
 }
 return{saveShell,saveShellOption,saveOptions,saveScreensaver,savePlaypen,hostServices:{nativeApplicationCleanup479ed0:saveShell,nativeApplicationCleanup47a8a0:saveOptions,nativeApplicationCleanup47a420:saveScreensaver}};
}
