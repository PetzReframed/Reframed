import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeLnzLinesPaint} from './native-lnz-lines-paint.js';
import {createNativePhenotypeBaseOffset} from './native-phenotype-base-offset.js';
import {createNativePhenotypeExtraOffset} from './native-phenotype-extra-offset.js';
// CopyLinezInfo487180..4873b8 includes the out-of-line4873a9 branch.
// Pair constructor48ae00..48ae4a owns no references; vector owns its backing.
export function createNativePhenotypeCopyLinez(world){
 const geometry=createNativePhenotypeBaseOffset(world),traits=createNativePhenotypeExtraOffset(world),lines=createNativeLnzLinesPaint(world,{}),nil=p=>p===0||p===null,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native phenotype copy linez requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native phenotype copy linez requires synchronous ${n}.`);return r;};
 function constructPairs(pointer,count){if(count===0)return;const h=nativeRuntimeMemoryFor(pointer),b=h.bytes(pointer,0,(count<<3)>>>0);b.fill(0);for(let i=0;i<count;i++){h.writePointer(pointer,i*8,null);new DataView(b.buffer,b.byteOffset+i*8+4,4).setInt32(0,-1,true);}}
 function copy(receiver,source,trait){const h=nativeRuntimeMemoryFor(receiver),bytes=call('getNativePhenotypeCopyLinezStackBytes',32);if(!h||!(bytes instanceof Uint8Array)||bytes.length!==32)throw Error('Native phenotype copy linez requires shared receiver and32 automatic bytes.');const raw=h.registerStackStorage(bytes),d=new DataView(bytes.buffer,bytes.byteOffset,32),get=o=>d.getInt32(o,true),put=(o,n)=>d.setInt32(o,n,true),data=(p,o=0,n=4)=>{const b=h.bytes(p,o,n);return new DataView(b.buffer,b.byteOffset,b.length);},read=(p,o)=>data(p,o).getInt32(0,true),write=(p,o,n)=>data(p,o).setInt32(0,n,true),ptr=(p,o,n)=>h.bytes(p,o,n);h.writePointer(raw,24,source);put(28,trait);
  try{const initialCount=source.field37cc;put(8,0);if(initialCount>0){let row=ptr(source,0x37d4,40);h.writePointer(raw,4,row);for(;;){const selectedTrait=get(28),firstIndex=read(row,0),firstTable=source.field0,first=geometry.invoke(source,firstTable,4,firstIndex,selectedTrait)&255,secondTable=source.field0;bytes[24]=first;const secondIndex=read(row,4),second=geometry.invoke(source,secondTable,4,secondIndex,selectedTrait)&255,firstLive=bytes[24];bytes[3]=second;
   if(firstLive||second){const destinationIndex=receiver.field37d0;let sourceRow=h.readPointer(raw,4),destination=ptr(receiver,(0x37d4+Math.imul(destinationIndex,40))|0,40);h.writePointer(raw,12,destination);for(let i=0;i<10;i++){const value=read(sourceRow,i*4);write(destination,i*4,value);}sourceRow=h.readPointer(raw,4);
    let reject=false;if(!firstLive){const endpoint=read(sourceRow,0),base=source.field8;if(endpoint>=base)reject=true;}if(!reject&&!second){const endpoint=read(sourceRow,4),base=source.field8;if(endpoint>=base)reject=true;}
    if(!reject){let argument=get(28),endpoint=read(sourceRow,0),table=receiver.field0,value=geometry.invoke(receiver,table,0x40,endpoint,source,argument);destination=h.readPointer(raw,12);write(destination,0,value);argument=get(28);endpoint=read(sourceRow,4);table=receiver.field0;value=geometry.invoke(receiver,table,0x40,endpoint,source,argument);write(destination,4,value);
     const firstFlag=bytes[24],secondFlag=bytes[3];let other=null;if(!firstFlag)other=read(sourceRow,secondFlag?0:4);else if(!secondFlag)other=read(sourceRow,4);let suppress=false;if(other!==null){const adjacency=receiver.field87d4[Math.imul(other,10)];if(adjacency>0)suppress=traits.traitFor(source,other)<get(28);}
     if(!suppress){const index=receiver.field37d0;lines.addLine(receiver,index);const total=(receiver.field37d0+1)|0;receiver.field37d0=total;receiver.field37cc=total;const vector=receiver.field1ec80,wanted=(vector.field4+1)|0,capacity=vector.field8;
      if(wanted>capacity){const doubled=capacity<<1;put(12,doubled);put(16,wanted);put(24,1);const chosen=doubled<1?24:12,maximum=get(chosen),selected=wanted>maximum?16:chosen,growth=get(selected),old=vector.field0;h.writePointer(raw,20,old);vector.field8=growth;const fresh=call('allocateNativePetConstruction',(growth<<3)>>>0),count=vector.field4;vector.field0=fresh;constructPairs(fresh,count);const copied=vector.field4,destinationBase=vector.field0;for(let i=0;i<copied;i++){const owner=h.readPointer(old,i*8);h.writePointer(destinationBase,i*8,owner);const index=read(old,i*8+4);write(destinationBase,i*8+4,index);}put(24,vector.field4);const previous=h.readPointer(raw,20);if(!nil(previous))call('freeNativePetConstruction',previous);}
      const count=vector.field4,base=vector.field0,next=(count+1)|0;vector.field4=next;const output=ptr(base,Math.imul(next,8)-8,8);constructPairs(output,1);const sourceIndex=get(8);h.writePointer(output,0,source);write(output,4,sourceIndex);
     }
    }
   }
   const index=get(8),saved=h.readPointer(raw,4),count=source.field37cc,next=(index+1)|0;row=ptr(h.owner(saved),(h.bytes(saved).byteOffset-h.owner(saved).byteOffset+40)|0,40);put(8,next);h.writePointer(raw,4,row);if(next>=count)break;
  }}h.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}
 }
 return{copy,constructPairs};
}
