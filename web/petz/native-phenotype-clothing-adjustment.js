import {nativeLnzPointerView} from './native-lnz-pointer-view.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLnzAdjustmentAllocationOwner} from './native-lnz-clothing-loading.js';
// MatchClothingAndTrait487cd0..487d22 plus its five-address/17-byte map;
// MixClothingAdjustment487d50..487e26. No owned EH cleanup or RNG.
const traits=Object.freeze([9,9,6,6,6,6,8,4,4,4,4,4,3,3,3,3,9]);
export function createNativePhenotypeClothingAdjustment(world){
 const nil=p=>p===null||p===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native phenotype clothing adjustment requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native phenotype clothing adjustment requires synchronous ${n}.`);return r;};
 function match(kind,trait){const index=(kind-1)>>>0;return index<=16?Number(trait===traits[index]):0;}
 function mix(input,source,trait){const h=nativeRuntimeMemoryFor(input),bytes=call('getNativePhenotypeClothingAdjustmentStackBytes',20);if(!h||!(bytes instanceof Uint8Array)||bytes.length!==20)throw Error('Native phenotype clothing adjustment requires shared receiver and20 automatic bytes.');const raw=h.registerStackStorage(bytes),d=new DataView(bytes.buffer,bytes.byteOffset,20),get=o=>d.getInt32(o,true),put=(o,n)=>d.setInt32(o,n,true),data=p=>{const b=h.bytes(nativeLnzAdjustmentAllocationOwner(p));return new DataView(b.buffer,b.byteOffset,b.length);};h.writePointer(raw,8,input);h.writePointer(raw,12,source);put(16,trait);let receiver=input,offset=24;put(0,1);put(4,offset);
  try{for(;;){const current=nativeLnzPointerView(h.readPointer(raw,12)),adjustment=current.field3210;if(data(adjustment).getUint8(offset)!==0){const arg=get(16),kind=get(0),table=receiver.field0;if(invoke(receiver,table,0x58,kind,arg)&255){if(nil(receiver.field3210)){let allocation=call('allocateNativePetConstruction',432);if(!nil(allocation)){const view=data(allocation);for(let i=0;i<18;i++){const start=i*24;view.setUint8(start,0);for(const relative of[4,8,12,16])view.setInt32(start+relative,0,true);view.setInt32(start+20,0x3ff00000,true);}if(allocation instanceof Uint8Array)Object.defineProperty(allocation,'backing',{value:allocation,configurable:true});}else allocation=null;receiver.field3210=allocation;}
    const liveSource=nativeLnzPointerView(h.readPointer(raw,12)),destination=receiver.field3210,destinationOffset=get(4),origin=liveSource.field3210,from=data(origin),to=data(destination);for(let word=0;word<6;word++){const value=from.getInt32(offset+word*4,true);to.setInt32(destinationOffset+word*4,value,true);}receiver=nativeLnzPointerView(h.readPointer(raw,8));offset=destinationOffset;
   }}const kind=get(0);offset=(offset+24)|0;put(0,(kind+1)|0);put(4,offset);if(offset>=432)break;}h.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}
 }
 function invoke(receiver,table,slot,...args){if(world.invokeNativePhenotypeClothingVirtual!==undefined)return call('invokeNativePhenotypeClothingVirtual',receiver,table,slot,...args);if((table?.address??table)!==0x5aa99c)return call('invokeUnknownNativePhenotypeClothingVirtual',receiver,table,slot,...args);if(slot===0x58)return match(...args);if(slot===0x64)return mix(receiver,...args);return call('invokeUnknownNativePhenotypeClothingVirtual',receiver,table,slot,...args);}
 return{match,mix,invoke};
}
