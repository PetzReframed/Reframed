import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSpriteLoading} from './native-sprite-loading.js';
import {isCustomToyColor,toyPaintRamp} from './toy-paint-color.js';

// Each recolored toy keeps its own sprite pixels while retaining its cache reference.
// For RGB paint, mark just the accepted RLE literals by byte offset. Zero leaves
// the original palette entry intact, including sack pixels that share coal indices.
const privateStrips=new WeakMap(),tints=new WeakMap();
export const nativeToySpriteTint=source=>tints.get(source);
export function releaseNativeFilmstripColorRemap(world,film){
 const shared=film.field148,original=shared&&privateStrips.get(shared);if(!original)return;
 const h=nativeRuntimeMemoryFor(shared),sprites=createNativeSpriteLoading(world);
 for(let i=0;i<shared.field88;i++){const sprite=h.readPointer(shared.field84,i*4);tints.delete(sprite.field8);sprites.destroy(sprite);world.freeNativePetConstruction(sprite);}
 world.freeNativePetConstruction(shared.field84);world.freeNativePetConstruction(shared);privateStrips.delete(shared);film.field148=original;
}

// Petz5Filmstrip435d40 and XSprite43b680. The backup belongs to XSprite
// field24 and is released by its existing destructor43a830.
export function createNativeFilmstripColorRemap(world){
 const fail=n=>{throw Error('Native filmstrip color remap requires '+n+'.');},nil=x=>x===null||x===0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail('synchronous '+n);return r;};
 function bytes(x){const h=nativeRuntimeMemoryFor(x);if(!h)fail('actual native byte storage');return h.bytes(x);}
 function copy(to,from,n){const a=bytes(to),b=bytes(from),ad=new DataView(a.buffer,a.byteOffset,a.length),bd=new DataView(b.buffer,b.byteOffset,b.length);let i=0;for(;i+4<=n;i+=4)ad.setUint32(i,bd.getUint32(i,true),true);for(;i<n;i++){if(i>=a.length||i>=b.length)fail('reached copy byte');a[i]=b[i];}}
 function sprite(s,source,destination,count,acceptPixel=null,ramp=null){
  const h=nativeRuntimeMemoryFor(s);if(!h)fail('heap-backed XSprite');const scratch=call('getNativeSpriteColorRemapStackBytes',24);if(!(scratch instanceof Uint8Array)||scratch.length!==24)fail('24 automatic bytes');const raw=h.registerStackStorage(scratch),v=createNativeHeapRecordViews(h,raw);v.pointers.add(8);const r=v.record(0,24,{bytes:[4,16]});r.field8=s;
  try{
   if(s.field0===8){
    let from=s.field24,to,n;
    if(!nil(from)){n=s.field4>>>0;to=s.field8;}
    else{to=call('allocateNativePetConstruction',s.field4);if(nil(to))fail('non-returning native allocation failure');n=s.field4>>>0;from=s.field8;s.field24=to;}
    r.fieldc=0;copy(to,from,n);
    const shades=ramp?new Uint8Array(n):null;
    if((s.field1c>>>0)>0){r.field0=0;do{
     const rows=bytes(s.field18),rd=new DataView(rows.buffer,rows.byteOffset,rows.length),offset=r.field0;
     if(rd.getInt32(offset+20,true)===1){
      const data=bytes(s.field8),d=new DataView(data.buffer,data.byteOffset,data.length),start=rd.getUint32(offset+12,true),width=rd.getUint16(offset+10,true);let cursor=start+4,pixelOffset=0;const length=d.getUint32(start,true);r.field14=length;
      while(cursor<start+length){
       if(cursor>=data.length)fail('reached RLE header');const header=data[cursor++];r.field4=(header&127)||128;
       if(header&128)pixelOffset+=r.field4;
       else for(let remaining=r.field4;remaining>0;remaining--){
        if(cursor>=data.length)fail('reached RLE literal');
        const pixel=data[cursor],at=pixelOffset++;r.field10=pixel;
        if(pixel>=source&&pixel<((source+count)|0)&&(!acceptPixel||acceptPixel(s,r.fieldc,at%width,Math.floor(at/width),pixel))){
         if(shades)shades[cursor]=pixel-source+1;
         else data[cursor]=(pixel+destination-source)&255;
        }
        cursor++;
       }
      }
     }
     const next=(r.fieldc+1)|0,nextOffset=(r.field0+24)|0,liveCount=s.field1c>>>0;r.fieldc=next;r.field0=nextOffset;if((next>>>0)>=liveCount)break;
    }while(true);}
    if(shades)tints.set(s.field8,{shades,ramp});else tints.delete(s.field8);
   }
   h.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}
 }
 function remap(film,source,destination,count,acceptPixel=null,ramp=null){if(film.fieldc!==1)return;const shared=film.field148;if(!(shared.field88>>>0))return;let i=0;do{const array=shared.field84,h=nativeRuntimeMemoryFor(array),entry=h?h.readPointer(array,i*4):array[i];sprite(entry,source,destination,count,acceptPixel,ramp);i++;}while(i<(shared.field88>>>0));}
 function isolatedRemap(film,source,destination,count,acceptPixel=null,ramp=null){
  if(film.fieldc!==1||!film.field148.field88)return;
  if(!privateStrips.has(film.field148)){
   const original=film.field148,allocations=[],allocate=n=>{const raw=call('allocateNativePetConstruction',Math.max(n,1));if(nil(raw)){call('reportNativeSpriteAllocationFailure',n);fail('non-returning allocation failure');}allocations.push(raw);return raw;};
   try{
    const raw=allocate(0x90),h=nativeRuntimeMemoryFor(raw),views=createNativeHeapRecordViews(h,raw);h.bytes(raw).fill(0);views.pointers.add(0x84);const shared=views.record(0,0x90);
    shared.field0=1;shared.field84=h.pointerWords(allocate(original.field88*4));shared.field88=shared.field8c=original.field88;
    const sourceHeap=nativeRuntimeMemoryFor(original.field84);
    const duplicate=(p,n)=>{const raw=allocate(n);h.bytes(raw).set(bytes(p).subarray(0,n));return raw;};
    for(let i=0;i<original.field88;i++){
     const entry=sourceHeap?sourceHeap.readPointer(original.field84,i*4):original.field84[i],rawSprite=allocate(0x28),v=createNativeHeapRecordViews(h,rawSprite);h.bytes(rawSprite).fill(0);for(const at of[8,0x10,0x18,0x24])v.pointers.add(at);const clone=v.record(0,0x28,{bytes:[0xc]});
     clone.field0=entry.field0;clone.field4=entry.field4;clone.field14=entry.field14;clone.field1c=clone.field20=entry.field1c;
     clone.field8=entry.field4?duplicate(nil(entry.field24)?entry.field8:entry.field24,entry.field4):null;
     clone.field10=nil(entry.field10)?null:duplicate(entry.field10,bytes(entry.field10).length);
     clone.field18=duplicate(entry.field18,entry.field1c*24);clone.field24=null;h.writePointer(shared.field84,i*4,clone);
    }
    privateStrips.set(shared,original);film.field148=shared;
   }catch(error){for(let i=allocations.length-1;i>=0;i--)call('freeNativePetConstruction',allocations[i]);throw error;}
  }
  return remap(film,source,destination,count,acceptPixel,ramp);
 }
 function toyColor(film,source,color,acceptPixel=null){
  if(film?.fieldc!==1)return;
  const ramp=isCustomToyColor(color)?toyPaintRamp(color):null,destination=ramp?source:10+color*10;
  // Plain sprite arrays are already local. Leave an untouched cached film
  // shared until the first choice that changes its appearance.
  if(!nativeRuntimeMemoryFor(film.field148))return remap(film,source,destination,10,acceptPixel,ramp);
  if(!ramp&&destination===source&&!privateStrips.has(film.field148))return;
  return isolatedRemap(film,source,destination,10,acceptPixel,ramp);
 }
 return{sprite,remap,isolatedRemap,toyColor};
}
