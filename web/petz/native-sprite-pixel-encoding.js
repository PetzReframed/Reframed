import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
// XSprite43b420..43b67f. Runs never cross a frame row; black opaque pixels
// are transparent, like every pixel whose alpha is not255.
// fail, bytes and copy do not depend on the world, so one closure of each
// serves every instance: per-instance closures made the shared optimized code
// of encode and copy deoptimize on each new instance (wrong call target and
// copy's byte tail, about 100 times per 150 updates).
const fail=s=>{throw Error(`Native sprite pixel encoding requires ${s}.`);};
const bytes=p=>{const h=nativeRuntimeMemoryFor(p),b=h?h.bytes(p):p;if(!(b instanceof Uint8Array))fail('live byte backing');return b;};
function copy(to,offset,from,count){const a=bytes(to),b=bytes(from),x=new DataView(a.buffer,a.byteOffset,a.byteLength),y=new DataView(b.buffer,b.byteOffset,b.byteLength);let i=0;for(;i+4<=count;i+=4)x.setUint32(offset+i,y.getUint32(i,true),true);for(;i<count;i++){if(offset+i>=a.length||i>=b.length)fail('copy bounds');a[offset+i]=b[i];}}
export function createNativeSpritePixelEncoding(world){
 const nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const allocate=n=>{const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(nil(p)){call('reportNativeSpriteAllocationFailure',n>>>0);fail('nonreturning PetzNew failure');}bytes(p).fill(0);return p;};
 function encode(sprite,frame,dib,rect){
  sprite.field0=32;
  const f=bytes(frame),fv=new DataView(f.buffer,f.byteOffset,f.byteLength),allocationHeight=fv.getUint16(8,true),allocationWidth=fv.getUint16(10,true),temporary=allocate(Math.imul(Math.imul(allocationHeight,allocationWidth),64)),out=bytes(temporary),od=new DataView(out.buffer,out.byteOffset,out.byteLength);
  let index=(Math.imul(rect.field4,dib.field4)+rect.field0)|0,width=fv.getUint16(10,true),remaining=Math.imul(fv.getUint16(8,true),width)>>>0,row=0,position=4;
  const pixels=bytes(dib.fieldc),pd=new DataView(pixels.buffer,pixels.byteOffset,pixels.byteLength),pixel=i=>pd.getUint32(i*4,true),opaque=p=>(p>>>24)===255&&(p&0xffffff)!==0;
  // Original reads the next DWORD before testing remaining/row bounds. Those
  // reads do not affect a completed run; bounds-first prevents its one-past-end
  // access without supplying fabricated pixels or changing valid run bytes.
  if(remaining===0||width===0)fail('nonempty frame');
  do{
   const solid=opaque(pixel(index));let count=1;
   while(count<remaining&&count<128&&row+count<width&&opaque(pixel((index+count)|0))===solid)count++;
   if(position>=out.length)fail('temporary run capacity');out[position++]=(count&127)|(solid?0:128);
   if(solid)for(let i=0;i<count;i++){od.setUint32(position,pixel((index+i)|0),true);position+=3;}
   remaining=(remaining-count)>>>0;index=(index+count)|0;width=fv.getUint16(10,true);if(width===0)fail("nonzero live frame width");row=(row+count)%width;
   if(row===0)index=(index+dib.field4-width)|0;
  }while(remaining>0);
  od.setUint32(0,position,true);
  const total=(sprite.field4+position)>>>0,old=sprite.field8,next=allocate(total);sprite.field8=next;
  if(!nil(old)){copy(next,0,old,sprite.field4);call('freeNativePetConstruction',old);}
  const start=sprite.field4;sprite.fieldc=1;sprite.field4=(start+position)|0;copy(sprite.field8,start,temporary,position);call('freeNativePetConstruction',temporary);return true;
 }
 return{encode};
}
