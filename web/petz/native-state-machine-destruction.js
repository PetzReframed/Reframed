import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {NATIVE_RAW_MEMORY_VTABLE} from './native-raw-memory.js';
import {NATIVE_STATE_MACHINE_VTABLE} from './native-pet-state.js';
import {createNativeReferenceLink} from './native-reference-link.js';

// StateMachine48fbf0..48fc14; scalar delete48fbb0..48fbe8.
// GlobalPetStateMachine4d0d30..4d0d5b unlinks +44 before base destruction;
// scalar delete4d0d10..4d0d2d. Child pointers are deliberately not nulled.
// There is no EH cleanup: a failed first deletion leaves the second untouched.
export function createNativeStateMachineDestruction(world){
 const fail=n=>{throw Error(`Native state machine destruction requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const flags=n=>{if(!Number.isInteger(n)||n<0||n>0xffffffff)fail('unsigned deleting flags');};
 function child(token){
  if(!Number.isInteger(token)||token<0||token>0xffffffff)fail('uint32 XMemory pointer');
  if(token===0)return;
  const memory=call('resolveRawMemoryPointer',token),table=memory.field0;
  if((table?.address??table)===NATIVE_RAW_MEMORY_VTABLE)return createNativeMemoryDestruction(world).deleteMemory(memory,1);
  return call('invokeUnknownNativeStateMachineDestructor',memory,table,0,1);
 }
 function destroy(machine){
  machine.field0=NATIVE_STATE_MACHINE_VTABLE;
  child(machine.field38);
  child(machine.field3c); // Reload after the first child, matching the native body.
 }
 function deleteMachine(machine,mode){flags(mode);destroy(machine);if(mode&1)call('freeNativePetConstruction',machine);return machine;}
 function destroyGlobal(machine){createNativeReferenceLink(world).destroy(machine.field44,0);destroy(machine);}
 function deleteGlobal(machine,mode){flags(mode);destroyGlobal(machine);if(mode&1)call('freeNativePetConstruction',machine);return machine;}
 return{destroy,deleteMachine,destroyGlobal,deleteGlobal};
}
