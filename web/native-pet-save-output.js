// In-memory ostream platform. No save file is opened or modified. Each write
// snapshots the supplied bytes, so later native mutations cannot change it.
export function createNativePetSaveOutput(){
 const chunks=[];let length=0,sum=0;
 return{mode:0,rdstate:0,flush(){},write(bytes,count){if(!(bytes instanceof Uint8Array)||!Number.isInteger(count)||count<0||count>bytes.length)throw Error('Native pet save output requires a bounded byte span.');const chunk=bytes.slice(0,count);chunks.push(chunk);length+=count;for(const byte of chunk)sum=(sum+byte)>>>0;return count;},get length(){return length;},get checksum(){return sum&0xffff;},copyBytes(){const result=new Uint8Array(length);let offset=0;for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.length;}return result;}};
}
export const nativePetSaveOutputHostServices=Object.freeze({setNativePetSaveOutputMode:(stream,mode)=>{const previous=stream.mode;stream.mode=mode;return previous;},flushNativePetSaveOutput:stream=>stream.flush(),writeNativePetSaveStream:(stream,bytes,count)=>stream.write(bytes,count),putNativePetSaveCharacter:(stream,byte)=>stream.write(Uint8Array.of(byte),1)});
