import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetProximityBiorhythm} from './native-pet-proximity-biorhythm.js';
import {createNativePetPeerRelationshipUpdate} from './native-pet-peer-relationship-update.js';
import {createNativePetBiorhythmGoals} from './native-pet-biorhythm-goals.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativeGoalManagerRequest} from './native-goal-manager-request.js';
import {createNativePetStateLocomotion} from './native-pet-state-locomotion.js';
import { isNativeBreedVtable } from './native-breed-startup-values.js';
import { nativePetzInfoTraits } from './native-petz-info-storage.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { createNativeTraitMapping } from './native-trait-mapping.js';
import { createNativeFatnessOffsets } from './native-fatness-offsets.js';
import { destroyNativeReferenceArray } from './native-reference-link.js';
import { createNativePetLnzGeometry } from './native-pet-lnz-geometry.js';
import { createNativePetEventInsertion } from './native-pet-event-insertion.js';

// Pet+4fc51e410..51e910, Trait45b740/45b590 and Personality5304f0.
// Clock providers are synchronous nextMilliseconds() and nextUnixTime(null).
// Unknown captured tables require invokeNativeBiorhythmTraitVirtual or
// invokeNativeBiorhythmVirtual; manager+3c requires invokeNativeBiorhythmManagerVirtual.
// Global6631e8 defaults to its actual static initializer45b990 (5a95b0).
// JS transcendental operations are binary64, not an x87 extended precision emulator.
export function createNativePetBiorhythmUpdate(world) {
  const fail=x=>{throw new Error(`Native biorhythms requires ${x}.`);};
  const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const r=world[name](...args);if(r?.then)fail(`synchronous ${name}`);return r;};
  const integer=x=>{if(!Number.isInteger(x))fail('integer field');return x|0;};
  const low=x=>Number(x)&255;
  const nil=x=>x===null||x===0;
  const nullSprite=()=>('global66acf8' in world?world.global66acf8:call('getNativeNullSprite'));
  const round=x=>{if(!Number.isFinite(x)||Math.abs(x)>0x7fffffff)fail('representable x87 rounded integer');const n=Math.trunc(x);return (n+(Math.abs(x-n)>=0.5?Math.sign(x):0))|0;};
  const phase=()=>world.global6631e8??6.283185307179586;
  const tick=fn=>{const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>0xffffffff)fail('unsigned millisecond sample');return Math.floor(n/17);};
  const clock=()=>{if(typeof world.nextMilliseconds!=='function')fail('nextMilliseconds');return world.nextMilliseconds;};
  function updateTrait(t){
    const old=integer(t.field4),mode=integer(t.field1c);
    if(mode===4){
      const period=Math.imul(integer(t.fieldc),60),now=tick(clock());
      const duty=integer(t.field10),offset=integer(t.field28);
      if((period>>>0)===0)fail('nonzero unsigned DIV divisor');
      const remainder=(((now+offset)>>>0)%(period>>>0))|0;
      t.field4=remainder>=Math.trunc(duty*period*0.01)?0:100;
    }else if(mode===3){
      const now=tick(clock()),offset=integer(t.field28),period=Math.imul(integer(t.fieldc),60)>>>0;
      const angle=phase()*((now+offset)>>>0)/period;
      t.field4=round(Math.pow((Math.sin(angle)+1)*0.5,50/integer(t.field10))*100);
    }else if(mode===2){
      const fn=clock(),now=tick(fn);
      if((integer(t.field24)>>>0)<now){
        const target=integer(t.field14);
        if(integer(t.field4)<target)t.field4=(t.field4+1)|0;
        if(integer(t.field4)>target)t.field4=(t.field4-1)|0;
        const second=tick(fn);t.field24=(second+Math.imul(integer(t.field18),60))|0;
      }
    }
    if(integer(t.field4)!==old)t.field8=old;
  }
  function setTrait(t,value){
    value=Math.max(0,Math.min(100,integer(value)));
    if(integer(t.field1c)===3){
      let angle=Math.asin(2*Math.pow(value*0.01,integer(t.field10)*0.02)-1);
      if(angle<0)angle+=phase();
      const position=round(angle*(Math.imul(integer(t.fieldc),60)>>>0)/phase());
      t.field28=(position-tick(clock()))|0;
    }
    t.field4=value;
  }
  function traitVirtual(t,table,slot,...args){
    if((table?.address??table)!==0x5a95bc)return call('invokeNativeBiorhythmTraitVirtual',t,table,slot,...args);
    if(slot===8)return updateTrait(t);
    if(slot===12)return integer(t.field4);
    if(slot===16)return setTrait(t,args[0]);
    if(slot===20||slot===24){const value=integer(t.field4),captured=t.field0,delta=integer(args[0]);return traitVirtual(t,captured,16,(slot===20?value+delta:value-delta)|0);}
    fail('recovered trait virtual');
  }
  function updatePersonality(p){
    if(typeof world.nextUnixTime!=='function')fail('nextUnixTime');
    const fn=world.nextUnixTime,now=fn.call(world,null);
    if(Math.trunc(now-integer(p.field0))<=integer(p.field4))return;
    const manager=p.field14.execution.field4b64.field5bb7c;
    for(let i=0;i<integer(manager.field28);i++){
      const storage=manager.field24,heap=nativeRuntimeMemoryFor(storage);
      if(heap){const b=heap.bytes(storage),v=new DataView(b.buffer,b.byteOffset,b.byteLength),n=v.getInt32(i*4,true);if(n<0)v.setInt32(i*4,n+1,true);}
      else {const n=integer(storage[i]);if(n<0)storage[i]=n+1;}
    }
    p.field0=fn.call(world,null);
  }
  function invoke(actor,table,slot,...args){
    if(world.invokeNativeBiorhythmVirtual!==undefined)return call('invokeNativeBiorhythmVirtual',actor,table,slot,...args);
    if(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address??table)){
      if(slot===0x59c)return createNativePetPeerRelationshipUpdate(world).update(actor,...args);
      if(slot===0x610)return createNativePetProximityBiorhythm(world,traitVirtual).invoke(actor,table,slot,...args);
      if(slot===0x2d8)return createNativePetBiorhythmGoals(world).invoke(actor,table,slot,...args);
      if(slot===0x908)return createNativePetStateLocomotion(world).invoke(actor,table,slot,...args);
      if(slot===0x8f0)return createNativePetLnzGeometry(actor,world).reload(); //UpdateLinezFileStuff 57da00 when trait 8 changed (a scene host is made at 100)
      if(slot===0x410)return createNativeTraitMapping(actor,world).map(...args);
      if(slot===0x414||slot===0x72c)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
      if(slot===0x2b8)return createNativePetGoalPause(world).child(actor,table,slot,...args);
      if(slot===0x418||slot===0x41c)return; //4b8d20 RET12, all original breeds.
      if(slot===0x420)return createNativeScriptSpriteSelection(world).invoke(actor,table,slot,...args);
      if(slot===0x790)return createNativePetEventInsertion(world).invoke(actor,table,slot,...args); //PushEvent 4ffd90, all original breeds (event 51 at 51e800).
    }
    return call('invokeNativeBiorhythmVirtual',actor,table,slot,...args);
  }
  function periodic(actor,mode){
    const raw=call('allocateNativePetConstruction',1);
    if(nil(raw)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native biorhythm allocation failed.'),{nativeCode:error.code,parameter:error.parameter});}
    nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);
    const vector={field0:raw,field4:0,field8:0};
    const row=(storage,index)=>{const heap=nativeRuntimeMemoryFor(storage);if(!heap)return storage[index];const c=createNativeHeapRecordViews(heap,storage);for(const x of [0,4,8,12])c.pointers.add(index*16+x);return c.record(index*16,16);};
    const destroy=()=>{const storage=vector.field0,count=integer(vector.field4)>>>0;for(let i=0;i<count;i++)destroyNativeReferenceArray([row(storage,i)],0,1,world);if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);};
    try{const count=low(invoke(actor,actor.execution.field0,0x420,vector,-1));for(let i=0;i<count;i++){const target=row(vector.field0,i).fieldc;invoke(actor,actor.execution.field0,0x59c,target,mode);}}
    catch(e){if(Number.isInteger(e?.nativeCode))destroy();throw e;}
    destroy();
  }
  function* handleBiorhythmsTask(actor){
    const s=actor.execution;
    const trait=(index,slot,...args)=>{const t=nativePetzInfoTraits(s.field4b64.field9b0.field0)[index];return traitVirtual(t,t.field0,slot,...args);};
    const v=(slot,...args)=>invoke(actor,s.field0,slot,...args);
    for(let i=0;i<9;i++)trait(i,8);
    updatePersonality(s.field3d44);
    s.field3e3c=(integer(s.field3e3c)+1)|0;
    if(s.field3e3c>=0x127500){s.field3e3c=0;trait(8,20,6);}
    if(trait(8,12)!==integer(s.field3e44)){const value=trait(8,12),table=s.field0;s.field3e44=value;invoke(actor,table,0x8f0);}
    const ticks=integer(s.field3e3c);
    if(ticks%2520===0)periodic(actor,0);else if(ticks%1680===0)periodic(actor,1);
    const value=trait(2,12);
    if(value!==integer(s.field3e48)){
      const table=s.field0;s.field3e48=value;
      const high=invoke(actor,table,0x410,15,70,80),low=v(0x410,15,10,30);
      // Port deviation (petz/engine/bugs/original/age-or-fatness-outside-0-to-100-shapes-the-pet.md): the body takes the fatness within 0..200. A pet file can hold
      // any 32-bit value and the original scales every ball by it unclamped: up to 200 the body is the original's;
      // beyond, and below 0, it is that of the nearest end.
      const within=Math.max(0,Math.min(200,value));
      const fat=within>high?50-Math.trunc((within-high)/(100-high)*-50):within<low?50-Math.trunc((low-within)/low*50):50;
      createNativeFatnessOffsets(actor,world).setFatness(s.field3080,fat,0);
    }
    if(integer(s.field3e40)>0){s.field3e40--;return;}
    if(!nil(v(0x908))&&low(v(0x908).flag17))return;
    const manager=s.field3d50;s.field3e40=200;const table=manager.field0;
    const second=nullSprite(),first=nullSprite();
    if(world.invokeNativeBiorhythmManagerVirtual===undefined)yield* createNativeGoalManagerRequest(world).invokeTask(actor,s.field3d50,table,0x3c,1,-1,first,second,0);
    else yield* resolveNativeTaskResultTask(call('invokeNativeBiorhythmManagerVirtual',actor,s.field3d50,table,0x3c,1,-1,first,second,0));
    const shell=call('getShell');const chance=!nil(shell)&&low(call('getShell').flag2b)?25:15;
    if(low(v(0x2b8,chance)))yield* invokeTask(actor,s.field0,0x2d8);
    const captured=s.field0;s.flag4a74=0;
    if(low(invoke(actor,captured,0x2b8,1))&&low(v(0x2b8,30)))s.flag3e35=1;
    if(integer(call('getShell').field274)===0&&low(v(0x2b8,5))){const t=s.field0;if(!('global66a338' in world))fail('global66a338');const cursor=world.global66a338;invoke(actor,t,0x790,51,nullSprite(),cursor);}
    if(v(0x72c,actor,2)>90||v(0x72c,actor,1)>95){v(0x41c,actor,0,25);v(0x41c,actor,2,25);v(0x418,actor,1,25);}
    if(v(0x72c,actor,2)<10||v(0x72c,actor,1)<10){v(0x418,actor,0,3);v(0x418,actor,2,3);v(0x41c,actor,1,3);}
    if(v(0x414,actor,11)===100){trait(5,16,100);trait(3,16,100);v(0x610,1);}
  }
  function* invokeTask(actor,table,slot,...args){if(world.invokeNativeBiorhythmVirtual===undefined&&(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address??table))&&slot===0x2d8)return yield* createNativePetBiorhythmGoals(world).invokeTask(actor,table,slot,...args);return yield* resolveNativeTaskResultTask(invoke(actor,table,slot,...args));}
  const handleBiorhythms=(...args)=>runNativeSynchronousTask(handleBiorhythmsTask(...args));
  return {invoke,invokeTask,traitVirtual,handleBiorhythms,handleBiorhythmsTask,updateTrait,setTrait,updatePersonality,hostServices:{handleBiorhythms,handleBiorhythmsTask}};
}
