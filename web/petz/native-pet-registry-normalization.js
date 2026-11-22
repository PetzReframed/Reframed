import {resumeNativeDirectoryWatcher} from './native-directory-watchers.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativePetSaveCoordinator} from './native-pet-save-coordinator.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';

//4d982f..4d9ae2: normalization tail of adopted-pet loading. The registry
// retains ownership of descriptors and PetzInfo references. The re-ID'd pet is
// saved by4d9d20 (call4d98b3), whose durable write the caller's task awaits;
// watcher resume uses the shared4042d0 body.
export function createNativePetRegistryNormalization(world){
 const fail=n=>{throw Error(`Native pet registry normalization requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const nil=x=>x===null||x===0,low=x=>Number(x)&255;
 const info=index=>{const raw=world.global66aa10,heap=nativeRuntimeMemoryFor(raw);if(!heap)fail('shared info vector');return heap.readPointer(raw,index*16+12);};
 const descriptor=index=>nativeLoadInfoRows(world.global66aa00)[index];
 const trait=(pet,index)=>nativePetzInfoTraits(pet.field9b0.field0)[index];
 const traits=createNativePetBiorhythmUpdate(world);
 const invoke=(t,slot,...args)=>traits.traitVirtual(t,t.field0,slot,...args);
 // MSVCRT difftime(time1,time0), followed by _ftol QWORD's low EAX.
 // Original-bug correction: the wrapped DWORD difference continues past 2038.
 const days=(first,second)=>{const value=((first-second)|0)*0.000011574074074074073;return Number.isFinite(value)&&value>=-9223372036854775808&&value<9223372036854775808?Math.trunc(value)|0:0;};
 // Petz grow up while the game is closed (port addition, deliberate deviation; off by default,
 // world.nativeGrowWhileAway): the launch-day growth step below runs once for each calendar day from
 // Shell +360 (Time Last Launched, as 4795c0 read it) to Shell +35c (this launch), on the days of the
 // same localtime that set +364. A clock set back, a missing date or an unreadable one gives the one
 // original step. At most 20: twenty steps take growth 0 to 100, so more would change nothing.
 // The original's +364 compares only the day of the year, so the same date a year later is no new day to it. With
 // the option on, a full calendar-day difference of one or more is a new day as well (awayDays below); off, +364 alone
 // decides, as the original does.
 const awayDays=()=>{
  const shell=call('getShell'),localtime=world.localtime;
  if(typeof localtime!=='function'||!Number.isInteger(shell.field360)||!Number.isInteger(shell.field35c)||shell.field360===0)return NaN;
  const dayOf=seconds=>{const time=new Uint8Array(4);new DataView(time.buffer).setInt32(0,seconds,true);const tm=localtime.call(world,time),owner=nativeRuntimeMemoryFor(tm);if(!owner)return NaN;const b=owner.bytes(tm),d=new DataView(b.buffer,b.byteOffset,b.length);return Date.UTC(1900+d.getInt32(0x14,true),0,1)/86400000+d.getInt32(0x1c,true);};
  const last=dayOf(shell.field360);return dayOf(shell.field35c)-last;
 };
 function* runTask(){
  let away=null;
  world.nativeNeglectProtection?.start?.();
  if(world.global66aa14<=0)return;
  const clock=world.nextUnixTime;if(typeof clock!=='function')fail('nextUnixTime');
  for(let index=0;;index++){
   const row=descriptor(index);
   if((row.field0&65535)===65535){
    const id=world.getUniqueNativeRegistryPetId===undefined?createNativeAlpoIdAllocation(null,world).getUniqueId(3000):call('getUniqueNativeRegistryPetId',3000);row.field0=id;
    const pet=info(index);
    if(!low(pet.flag5bbb2)&&nil(pet.field5bc84)){
     const progress=world.global6597e4;if(progress===undefined)fail('global6597e4');
     if(!nil(progress)){const event=progress.field0;progress.flag14=1;call('resetEvent',event);}
     // These two global loads occur before either selected row is read.
     const infoStorage=world.global66aa10,descriptorStorage=world.global66aa00;
     const selected=nativeRuntimeMemoryFor(infoStorage).readPointer(infoStorage,index*16+12),selectedRow=nativeLoadInfoRows(descriptorStorage)[index];
     yield* resolveNativeTaskResultTask(world.saveNativeRegistryPet4d9d20===undefined?createNativePetSaveCoordinator(world).save(selectedRow,selected,1):call('saveNativeRegistryPet4d9d20',selectedRow,selected,1)); //result ignored by4d98b3
     const liveProgress=world.global6597e4;if(!nil(liveProgress)){if(world.advanceNativeRegistryProgress4042d0===undefined)resumeNativeDirectoryWatcher(world,liveProgress,1);else call('advanceNativeRegistryProgress4042d0',liveProgress,1);}
    }
   }
   for(const [oldKey,nextKey,limitKey,amountKey] of [['field30','field34','field20','fieldc'],['field38','field3c','field24','field10']]){
    const first=info(index),old=first[oldKey],next=first[nextKey];
    const elapsed=(a,b)=>world.nativeNeglectProtection?.elapsedSeconds?Math.trunc(world.nativeNeglectProtection.elapsedSeconds(info(index),b,a)/86400):days(a,b);
    if(elapsed(next,old)>0){
     const now=clock.call(world,null),deadline=info(index)[nextKey];
     if(elapsed(now,deadline)>0){
      // Native reads the same info slot twice before calling Trait+0xc.
      const storage=world.global66aa10,heap=nativeRuntimeMemoryFor(storage),forTrait=heap.readPointer(storage,index*16+12),forLimit=heap.readPointer(storage,index*16+12);
      if(invoke(trait(forTrait,7),0xc)<forLimit[limitKey]){
       const current=info(index),memory=nativeRuntimeMemoryFor(current);
       if(!low(current.flag5bbb2)&&nil(memory?memory.readPointer(current,0x5bc10):current.field5bc10)){const target=trait(current,7),amount=current[amountKey];invoke(target,0x14,amount);}
       const updated=info(index);updated[oldKey]=updated[nextKey];
      }
     }
    }
   }
   info(index).flag4=0;
   // The two dates are read once for the whole registry, and only with the option on.
   const gone=world.nativeGrowWhileAway===true?(away??=awayDays()):NaN;
   if(low(call('getShell').flag364)||gone>=1){
    let value=invoke(trait(info(index),8),0xc);for(let step=gone>=1?Math.min(gone,20):1;step>0;step--){value=(value+(value<=12?3:6))|0;if(value>100)value=100;}
    invoke(trait(info(index),8),0x10,value);info(index).flag4=1;
   }
   // Native captures the live count before incrementing its stack index.
   const count=world.global66aa14;if(index+1>=count)break;
  }
 }
 const run=()=>runNativeSynchronousTask(runTask());
 return{run,runTask};
}
