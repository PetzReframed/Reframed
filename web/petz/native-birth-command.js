import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAdoptionDialogs} from './native-adoption-dialogs.js';
import {NATIVE_BIRTH_DIALOG} from './native-birth-dialog.js';
import {createNativePetIdentityInfo} from './native-pet-identity-info.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';
// DoBirthDialog 4129f0..412dd6. The original dialog result is ignored; four live
// CDlgGlobals indices select names, followed by an otherwise unused PetzMatch
// query. Its 32-byte automatic frame and font guard survive modal suspension.
export function createNativeBirthCommand(world){
 const fail=n=>{throw Error(`Native birth command requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>world[n]===undefined?fail(n):world[n],shell=()=>call('getShlGlobals'),options=()=>call('getPetLifecycleGlobals');
 const dialogs=createNativeAdoptionDialogs(world),identity=createNativePetIdentityInfo(world);
 function* runTask(index){
  const heap=call('getNativeRuntimeMemory'),bytes=call('getNativeBirthCommandStackBytes',32);if(!(bytes instanceof Uint8Array)||bytes.length!==32)fail('32-byte automatic storage');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);for(const at of[4,16,20,24,28])views.pointers.add(at);
  const vector=views.record(4,12),filter=views.record(16,16),frames=createNativeWorldFrameOutput(world);let stage=-1;
  const releaseFonts=()=>{const fonts=world.global659534;if(!nil(fonts)){dialogs.destroyFonts(fonts);world.global659534=null;}};
  try{
   if(!nil(shell().field550)){heap.releaseStackStorage(raw);return;}
   stage=0;world.global659534=dialogs.createFonts();
   {const s=shell();s.field550=(s.field550+1)|0;}
   world.global6587ec=0;world.global6587ed=0;dialogs.cursorSound(0x12);
   {const o=options();o.field34=(o.field34+1)|0;}
   const parent=shell().field540,module=shell().field518;
   const result=yield Object.freeze({kind:'dialog',module,id:188,parent,procedure:NATIVE_BIRTH_DIALOG,param:index});
   if(!Number.isInteger(result))fail('DialogBoxParamA integer result');
   {const s=shell();s.field550=(s.field550-1)|0;}
   for(let i=0;i<4;i++){
    const key='field'+(0x17c+i*4).toString(16),liveIndex=()=>options()[key]|0;
    if(liveIndex()<0)continue;
    const info=()=>{const at=liveIndex(),base=global('global66aa10');return heap.readPointer(base,Math.imul(at,16)+12);},name=global(['global658e10','global658ae8','global658bec','global658cf0'][i]);
    identity.setAncestryName(info().field5bbb4,name);
    const descriptorIndex=liveIndex(),dest=heap.bytes(global('global66aa00'),Math.imul(descriptorIndex,0x430)+2,256),src=nativeRuntimeMemoryFor(name)?.bytes(name)??name,n=src.indexOf(0);
    if(n<0||n+1>dest.length)fail('bounded terminated newborn name');dest.set(src.subarray(0,n+1));
    // Read the selected info before the live Shell getter, as each native call does.
    let current=info(),owner=shell();identity.adoptText(current.field5bbb8,shellName(owner),-1);
    current=info();owner=shell();identity.setAncestryAdopter(current.field5bbb4,shellName(owner));
   }
   vector.field0=null;vector.field4=0;vector.field8=0;
   vector.field0=call('allocateNativePetConstruction',0);stage=1;
   frames.constructPredicate(filter,0);filter.field0=NATIVE_PET_SCENE_PREDICATE;filter.fieldc=0;stage=2;
   const registry={get field110(){return world.global66a85c;},get field114(){return world.global66a860;},flag109:0};
   createNativeSceneCandidateQuery(world).enumerate(registry,vector,filter,0);
   stage=3;frames.destroyPredicate(filter);stage=0;
   if(!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}
   stage=-1;releaseFonts();heap.releaseStackStorage(raw);
  }catch(error){
   if(Number.isInteger(error?.nativeCode)){
    if(stage===2)frames.destroyPredicate(filter); // stage3 destructor owns its XDLink unwind
    if(stage>=1&&!nil(vector.field0))call('freeNativePetConstruction',vector.field0);
    if(stage>=0)releaseFonts();heap.releaseStackStorage(raw);
   }
   throw error;
  }
 }
 function shellName(s){const h=nativeRuntimeMemoryFor(s);if(h)return h.bytes(s,0x240,256);if(!(s.field240 instanceof Uint8Array))fail('Shell owner-name storage');return s.field240;}
 const run=index=>runNativeSynchronousTask(runTask(index));
 return{run,runTask};
}
