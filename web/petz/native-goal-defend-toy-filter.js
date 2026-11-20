import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';
// defendToy53b870..53ba3a. Borrowed references are never replaced. The36-byte
// configuration retains four uninitialized words and is recopied for each call.
export function createNativeGoalDefendToyFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native defend toy filter requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native defend toy filter requires synchronous ${name}.`);return result;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0;
 const child=createNativeGoalChaseFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args);
 const nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a;
  if((actor.execution.field4900&65535)!==65535&&!low(descriptor.flag19))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant))return 0;
  if(low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==0||priority!==42)return 0;
  if(v(actor,0x18c,1)!==1||!call('getShell').field30)return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  const table=actor.execution.field0;if(!low(child(actor,table,0x26c,second.fieldc)))return 0;
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native defend toy filter requires shared actor.');
  const bytes=call('getNativeGoalDefendToyFilterStackBytes',36);if(!(bytes instanceof Uint8Array)||bytes.length!==36)throw Error('Native defend toy filter requires exact36-byte scratch.');
  const raw=heap.registerStackStorage(bytes),data=new DataView(raw.buffer,raw.byteOffset,36),finish=value=>{heap.releaseStackStorage(raw);return value;},config=()=>Array.from({length:9},(_,i)=>data.getInt32(i*4,true));
  try{
   const peer=second.fieldc,pairTable=actor.execution.field0;for(const offset of[8,12,28,32])data.setInt32(offset,0,true);data.setInt32(24,1,true);
   let paired=low(child(actor,pairTable,0x920,peer));if(!paired)paired=low(v(peer,0x920,actor));
   const flag=(heap.token(owner)&0xffffff00)|(paired?1:0),captured=actor.execution.field0;if(!low(child(actor,captured,0x818,...config(),flag)))return finish(0);
   if(nil(first.fieldc))return finish(0);const empty=nullSprite();if(first.fieldc===empty)return finish(0);
   if(!paired){const captured=actor.execution.field0;if(!low(child(actor,captured,0x814,second,...config(),0)))return finish(0);}
   priorityOut.field0=99;return finish(10000);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{filter};
}
