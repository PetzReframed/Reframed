import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeRelationshipManager} from './native-relationship-manager.js';
// SpriteIdentifier533100/533130; index owner533310/533780;
// identity assignment5335e0 and owning row-vector append5348a0.
export function createNativeRelationshipIdentityRows(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native identity rows requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native identity rows requires synchronous ${n}.`);return r;};
 const rows=createNativeRelationshipManager(world),nil=x=>x===0||x===null;
 const bytes=(raw,offset=0,size)=>nativeRuntimeMemoryFor(raw).bytes(raw,offset,size);
 const word=(raw,index)=>{const b=bytes(raw,index*4,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 const put=(raw,index,value)=>{const b=bytes(raw,index*4,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,value,true);};
 const alloc=n=>call('allocateNativePetConstruction',n>>>0),free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function construct(row){row.field4=null;row.field8=0;row.fieldc=0;row.field4=alloc(0);row.field0=0x5bf47c;return row;}
 function destroy(row){row.field0=0x5bf47c;const raw=row.field4;if(!nil(raw)){free(raw);row.field4=null;}}
 function copyIdentifier(to,from){for(const key of ['field0','field4','field8','fieldc'])to[key]=from[key];to.field10=from.field10&65535;return to;}
 function equalIdentifier(a,b,status={}){const result=call('uuidEqual',bytes(b,0,16),bytes(a,0,16),status);return result!==0&&(a.field10&65535)===(b.field10&65535)?1:0;}
 function growIndexes(v,capacity){
  const old=v.pointer;v.capacity=capacity;
  const next=alloc(Math.imul(capacity,4)),count=v.count;v.pointer=next;bytes(next,0,Math.imul(count,4)).fill(0);
  const copies=v.count,target=v.pointer;for(let i=0;i<copies;i++)put(target,i,word(old,i));free(old);
 }
 function reserveIndexes(v,wanted){const capacity=v.capacity;if(wanted>capacity)growIndexes(v,Math.max(1,(capacity*2)|0,wanted));}
 function appendIndex(row,value){const v=rows.vector(row,4);reserveIndexes(v,(v.count+1)|0);const index=v.count,pointer=v.pointer;v.count=(index+1)|0;put(pointer,index,0);put(pointer,index,value);}
 function assign(to,from){
  const capacity=to.fieldc,count=from.field8,v=rows.vector(to,4);if(count>capacity)growIndexes(v,Math.max(1,(v.capacity*2)|0,count));
  const previous=v.count;if(count>previous)bytes(v.pointer,previous*4,(count-previous)*4).fill(0);
  //519180 shrinks primitive DWORDs without touching their bytes.
  v.count=count;const input=from.field4,output=v.pointer;for(let i=0;i<count;i++)put(output,i,word(input,i));
  for(const key of ['field10','field14','field18','field1c'])to[key]=from[key];to.field20=from.field20&65535;return to;
 }
 function retire(row){const table=row.field0;if(table===0x5bf46c)destroy(row);else call('invokeNativeRelationshipIdentityRowDestructor',row,table,0,0);}
 function append(v){
  const wanted=(v.count+1)|0,capacity=v.capacity;
  if(wanted>capacity){const nextCapacity=Math.max(1,(capacity*2)|0,wanted),old=v.pointer;v.capacity=nextCapacity;
   const next=alloc(Math.imul(nextCapacity,36)),count=v.count;v.pointer=next;rows.constructRows(next,0,count,36);
   const copies=v.count,target=v.pointer;for(let i=0;i<copies;i++)assign(rows.row(target,i,36),rows.row(old,i,36));
   const retired=v.count;for(let i=0;i<retired;i++)retire(rows.row(old,i,36));free(old);
  }
  const count=(v.count+1)|0;v.count=count;const pointer=v.pointer,index=(count-1)|0;rows.constructRows(pointer,index,1,36);return rows.row(pointer,index,36);
 }
 return{construct,destroy,copyIdentifier,equalIdentifier,reserveIndexes,appendIndex,assign,append};
}
