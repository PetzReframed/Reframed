import { nativePetzInfoTraits } from './native-petz-info-storage.js';
import { createNativeTraitMapping } from './native-trait-mapping.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';

// ComputeMatchmakerID52ab70, IsRecentlyMated52a000, breeding eligibility52a0d0
// and mature age4cfe40->4db340. This encoding keeps the signed seed remainder,
// byte-return predicates and native decimal multipliers, including overflow.
const fail=name=>{throw new Error(`Native pet Matchmaker requires ${name}.`);};
const record=value=>{if(!value||typeof value!=='object')fail('live record');return value;};
const signed=value=>{if(!Number.isInteger(value)||value< -0x80000000||value>0x7fffffff)fail('signed DWORD');return value;};
const truth=value=>typeof value==='boolean'?value:(signed(value)&255)!==0;
const nil=value=>value===null||value===0;
const known=state=>[0x5b7e28,0x5b88c0,0x5b92d8].includes(state.field0?.address);
export function createNativePetMatchmaker(actor,world) {
  const state=()=>record(actor?.execution),info=()=>record(state().field4b64);
  function call(name,...args) {
    if(typeof world?.[name]!=='function')fail(name);
    const value=world[name].call(world,actor,...args);
    if(value&&typeof value.then==='function')fail(`synchronous ${name}`);return value;
  }
  function dispatch(name,body,...args) {
    if(world?.[name]!==undefined)return call(name,...args);
    if(!known(state()))fail(`${name} for concrete actor virtual`);
    return body(...args);
  }
  const trait=(target,index)=>signed(dispatch('getPetStartupMatchmakerTrait',
    (target,index)=>createNativeTraitMapping(actor,world).value(index,target),target,index));
  function mature() {
    const age=record(nativePetzInfoTraits(record(info().field9b0).field0)?.[8]);
    if(world?.getPetLnzAgeTrait!==undefined)return signed(call('getPetLnzAgeTrait',age))>=30;
    if(age.field0?.address!==0x5a95bc)fail('getPetLnzAgeTrait for unknown trait virtual');
    return signed(age.field4)>=30;
  }
  function recentlyMated(target) {
    const threshold=trait(actor,19);if(threshold===0)return false;
    const owner=info(),vector=record(owner.field5bbdc),count=signed(vector.field4);
    if(count===0)return false;
    const storage=vector.field0;let words;
    if(storage instanceof Uint8Array) {
      const heap=nativeRuntimeMemoryFor(storage);if(heap)heap.bytes(storage);
      const data=new DataView(storage.buffer,storage.byteOffset,storage.byteLength);
      words=Array.from({length:6},(_,i)=>data.getInt32((count-1)*24+i*4,true));
    } else {
      const row=record(storage?.[count-1]);words=Array.from({length:6},(_,i)=>signed(row[`field${(i*4).toString(16)}`]));
    }
    const targetState=record(target?.execution);
    let equal=true;
    for(let i=0;i<4;i++)if(signed(targetState[`field${(0x39b4+i*4).toString(16)}`])!==words[i])equal=false;
    //52a070 branches to false when UuidEqual is nonzero: the recent mate
    // must be a different pet from the supplied target.
    if(equal)return false;
    if(threshold===100)return true;
    if(typeof world?.nextUnixTime!=='function')fail('nextUnixTime');
    const now=world.nextUnixTime(null);
    if(now&&typeof now.then==='function')fail('synchronous nextUnixTime');
    // Original-bug correction: the wrapped DWORD difference continues past 2038.
    return (Math.trunc(((signed(now)-words[4])|0)*(1/86400))|0)<threshold;
  }
  function canBreed() {
    const threshold=trait(actor,18);if(threshold===0)return false;
    const owner=info();if(truth(owner.flag5bbb1))return false;
    if(threshold===100)return true;
    return signed(record(owner.field5bbe8).field4)<threshold;
  }
  function compute() {
    let result=signed(info().field5bbcc);
    if(result>=1000000)result%=1000000;
    const dog=signed(dispatch('getPetStartupMatchmakerSpecies',()=>signed(state().field3ac8)))===1;
    const adult=truth(dispatch('isPetStartupMatchmakerMature',mature));
    result=(result+(Number(dog)+Number(adult)*10)*1000000)|0;
    result=(result+Number(truth(dispatch('isPetStartupRecentlyMated',recentlyMated,actor)))*100000000)|0;
    const eligible=truth(dispatch('canPetStartupBreed',canBreed));
    if(eligible&&nil(info().field5bb90))result=(result+1000000000)|0;
    return result;
  }
  return {compute,mature,recentlyMated,canBreed};
}
