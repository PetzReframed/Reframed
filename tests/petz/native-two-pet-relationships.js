// Read-only source layouts: RelationshipManager5310f0, identity-row growth5348a0.
// Identity rows are36 bytes (GUID+16, WORD class ID+32), category rows20;
// their index lists address shared signed value rows at manager+24.
export function readPeerRelationships(heap,manager,peerClassId,peerGuid){
 const bytes=(p,o,n)=>heap.bytes(p,o,n),word=(p,o)=>{const b=bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},short=(p,o)=>{const b=bytes(p,o,2);return new DataView(b.buffer,b.byteOffset,2).getUint16(0,true);},indexes=(p,o,n)=>Array.from({length:n},(_,i)=>word(p,o+i*4));
 const identities=heap.readPointer(manager,12),categories=heap.readPointer(manager,24),values=heap.readPointer(manager,36),result=[];
 for(let i=0;i<word(manager,16);i++){const offset=i*36,guid=bytes(identities,offset+16,16);if(short(identities,offset+32)!==(peerClassId&65535)||!guid.every((v,j)=>v===peerGuid[j]))continue;const links=indexes(heap.readPointer(identities,offset+4),0,word(identities,offset+8));
  for(let j=0;j<word(manager,28);j++){const categoryOffset=j*20,categoryIndexes=indexes(heap.readPointer(categories,categoryOffset+4),0,word(categories,categoryOffset+8));for(const index of links)if(categoryIndexes.includes(index)){if(index<0||index>=word(manager,40))throw Error('Relationship value index outside live vector');result.push({category:short(categories,categoryOffset+16),value:word(values,index*4)});}}
 }return result.sort((a,b)=>a.category-b.category);
}
