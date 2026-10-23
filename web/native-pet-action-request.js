import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativePetState} from './native-pet-state.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
//Pet virtual6e0,4f4f80..4f5051. No EH: failures retain reached stores and
//reference mutations. The reset table is loaded only after both assignments.
export function createNativePetActionRequest(world){
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address);
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Pet action request requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native Pet action request requires synchronous ${name}.`);return value;};
 function request(actor,action,flag,first,second,reset){
  const s=actor.execution,links=createNativeReferenceLink(world);
  s.field4b30=action;
  links.assign(s.field4b10,first);links.assign(s.field4b20,second);
  s.flag4b88=flag&255;
  if(reset&255){const table=s.field0;
   if(world.invokeNativePetActionRequestVirtual!==undefined)call('invokeNativePetActionRequestVirtual',actor,table,0x84,0,5);
   else if(known(table)){
    if(world.resetStack===undefined)createNativeStackReset(actor,world).resetStack(0,5);
    else call('resetStack',actor,0,5);
   }else call('invokeUnknownNativePetActionRequestVirtual',actor,table,0x84,0,5);
  }
  createNativePetState(actor,world).newState(1);
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x6e0)return request(actor,...args);return call('invokeUnknownNativePetActionRequestVirtual',actor,table,slot,...args);}
 return{request,invoke};
}
