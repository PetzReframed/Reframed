export function pcm({channels=1,rate=22050,values=[-32768,-16384,0,16384,32767]}={}){
 const samples=values.length*channels,bytes=new Uint8Array(44+samples*2),v=new DataView(bytes.buffer);
 for(const [at,value]of [[0,0x46464952],[4,bytes.length-8],[8,0x45564157],[12,0x20746d66],[16,16],[24,rate],[28,rate*channels*2],[36,0x61746164],[40,samples*2]])v.setUint32(at,value,true);
 for(const [at,value]of [[20,1],[22,channels],[32,channels*2],[34,16]])v.setUint16(at,value,true);
 for(let frame=0;frame<values.length;frame++)for(let ch=0;ch<channels;ch++)v.setInt16(44+(frame*channels+ch)*2,ch===0?values[frame]:-values[frame]-1,true);
 return bytes;
}
