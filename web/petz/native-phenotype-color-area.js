// XSex::ChangeColorArea488de0 and LnZFur46b970; pair constructor46c830.
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLnzFurAllocationView,nativeLnzFurAllocationOwner} from './native-lnz-fur-storage.js';
export function createNativePhenotypeColorArea(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native phenotype color area requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native phenotype color area requires synchronous ${name}.`);return value;};
 const nil=p=>p===0||p===null;
 function pairs(storage,count){const bytes=storage instanceof Uint8Array?storage:new Uint8Array(storage.buffer,storage.byteOffset,storage.byteLength);bytes.fill(0,0,Math.imul(count,8));const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);for(let i=0;i<count;i++){d.setInt32(i*8,-1,true);d.setInt32(i*8+4,-1,true);}}
 function preserve(fur,index){fur=nativeLnzFurAllocationView(fur,'fur');const heap=nativeRuntimeMemoryFor(fur.field0),bytes=call('getNativePhenotypeColorAreaStackBytes',16);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Native phenotype color area requires16 automatic bytes.');const raw=heap.registerStackStorage(bytes),d=new DataView(bytes.buffer,bytes.byteOffset,16),get=o=>d.getInt32(o,true),put=(o,v)=>d.setInt32(o,v,true);
  try{const mapping=nativeLnzFurAllocationView(fur.field94.field0,'ints');let area=(mapping[index]-14)|0;put(12,area);
   if(area>=0){const count=fur.field68.field4;let found=false;if(count>0){const rows=nativeLnzFurAllocationView(fur.field68.field0,'ints');for(let i=0;i<count;i++)if(rows[i*2+1]===index){found=true;break;}}
    if(!found){const vector=fur.field68,wanted=(vector.field4+1)|0,capacity=vector.field8;
     if(wanted>capacity){put(4,capacity<<1);put(8,wanted);put(0,1);const selected=get(4)<1?0:4,next=wanted>get(selected)?get(8):get(selected),old=vector.field0;vector.field8=next;const allocated=call('allocateNativePetConstruction',Math.imul(next,8)>>>0),count=vector.field4;vector.field0=nativeLnzFurAllocationView(allocated,'ints');pairs(allocated,count);const copyCount=vector.field4,destination=nativeLnzFurAllocationView(vector.field0,'ints'),source=nativeLnzFurAllocationView(old,'ints');for(let i=0;i<copyCount;i++){destination[i*2]=source[i*2];destination[i*2+1]=source[i*2+1];}if(!nil(old))call('freeNativePetConstruction',nativeLnzFurAllocationOwner(old));area=get(12);}
     const count=vector.field4,backing=nativeLnzFurAllocationView(vector.field0,'ints'),next=(count+1)|0;vector.field4=next;const row=backing.subarray(Math.imul(next-1,2),Math.imul(next,2));pairs(row,1);row[0]=area;row[1]=index;
    }
   }heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function change(receiver,index,area){preserve(receiver.field3214,index);if(receiver.fieldf7d4[index]===area)return;receiver.fieldf7d4[index]=area;const base=receiver.field8;if(index>=base)receiver.field15110[Math.imul((index-base)|0,14)+7]=area;}
 return{change,preserve,pairs};
}
