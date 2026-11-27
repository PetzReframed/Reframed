// In-memory ostream platform. No save file is opened or modified. Each write
// snapshots the supplied bytes, so later native mutations cannot change it.
export function createNativePetSaveOutput(){
 const blocks=[];
 let tail,used=0,length=0,sum=0;
 return {
  mode:0,rdstate:0,flush(){},
  write(bytes,count){
   if(!(bytes instanceof Uint8Array)||!Number.isInteger(count)||count<0||count>bytes.length)
    throw Error('Native pet save output requires a bounded byte span.');
   let offset=0;
   while(offset<count){
    if(!tail||used===tail.length){
     tail=new Uint8Array(Math.max(blocks.length?4096:256,count-offset));
     blocks.push(tail);
     used=0;
    }
    const end=offset+Math.min(count-offset,tail.length-used);
    while(offset<end){
     const byte=bytes[offset++];
     tail[used++]=byte;
     sum+=byte;
    }
    sum&=0xffff;
   }
   length+=count;
   return count;
  },
  get length(){return length;},
  get checksum(){return sum;},
  copyBytes(){
   const result=new Uint8Array(length);
   let offset=0;
   for(const block of blocks){
    result.set(block===tail&&used<block.length?block.subarray(0,used):block,offset);
    offset+=block.length;
   }
   return result;
  }
 };
}
export const nativePetSaveOutputHostServices=Object.freeze({setNativePetSaveOutputMode:(stream,mode)=>{const previous=stream.mode;stream.mode=mode;return previous;},flushNativePetSaveOutput:stream=>stream.flush(),writeNativePetSaveStream:(stream,bytes,count)=>stream.write(bytes,count),putNativePetSaveCharacter:(stream,byte)=>stream.write(Uint8Array.of(byte),1)});
