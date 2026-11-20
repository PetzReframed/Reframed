import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {randomSample} from './goal-selection.js';
// Full4cba70..4cbbcb, including the captured final receiver/table before rand.
export function createNativeMouseSpriteTraits(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native MouseSprite traits require ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native MouseSprite traits require synchronous ${n}.`);return r;};
 const biorhythms=createNativePetBiorhythmUpdate(world);
 function initialize(actor){const heap=nativeRuntimeMemoryFor(actor),s=actor.execution;if(!heap)throw Error('Native MouseSprite traits require shared actor.');
  function trait(i){const raw=heap.readPointer(actor,0x3d4c),v=createNativeHeapRecordViews(heap,raw);v.pointers.add(i*44);return v.record(i*44,44);}
  function invoke(t,table,slot,...a){if(table?.address!==0x5a95bc)return call('invokeNativeMouseTraitVirtual',t,table,slot,...a);if(slot===4){t.field20=a[1];t.field1c=a[0];}else if(slot===0x28)t.field14=Math.max(0,Math.min(100,a[0]));else if(slot===0x2c)t.field18=a[0];else return biorhythms.traitVirtual(t,table,slot,...a);}
  const v=(i,slot,...a)=>{const t=trait(i);return invoke(t,t.field0,slot,...a);};
  v(0,4,2,0);v(0,0x28,0);v(0,0x2c,s.flag3d5c?2:8);v(0,0x10,100);
  for(const i of [1,2]){v(i,4,2,i);v(i,0x28,0);v(i,0x2c,10);v(i,0x10,0);}
  v(3,4,2,3);v(3,0x28,100);v(3,0x2c,10);v(3,0x10,100);
  const receiver=trait(1),table=receiver.field0,sample=randomSample(()=>call('nextRandom'));invoke(receiver,table,0x10,((sample>>2)%70)+30);
 }
 return{initialize};
}
