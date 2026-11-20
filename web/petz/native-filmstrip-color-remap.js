import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';

// Petz5Filmstrip435d40 and XSprite43b680. The backup belongs to XSprite
// field24 and is released by its existing destructor43a830.
export function createNativeFilmstripColorRemap(world){
 const fail=n=>{throw Error('Native filmstrip color remap requires '+n+'.');},nil=x=>x===null||x===0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail('synchronous '+n);return r;};
 function bytes(x){const h=nativeRuntimeMemoryFor(x);if(!h)fail('actual native byte storage');return h.bytes(x);}
 function copy(to,from,n){const a=bytes(to),b=bytes(from),ad=new DataView(a.buffer,a.byteOffset,a.length),bd=new DataView(b.buffer,b.byteOffset,b.length);let i=0;for(;i+4<=n;i+=4)ad.setUint32(i,bd.getUint32(i,true),true);for(;i<n;i++){if(i>=a.length||i>=b.length)fail('reached copy byte');a[i]=b[i];}}
 function sprite(s,source,destination,count){
  const h=nativeRuntimeMemoryFor(s);if(!h)fail('heap-backed XSprite');const scratch=call('getNativeSpriteColorRemapStackBytes',24);if(!(scratch instanceof Uint8Array)||scratch.length!==24)fail('24 automatic bytes');const raw=h.registerStackStorage(scratch),v=createNativeHeapRecordViews(h,raw);v.pointers.add(8);const r=v.record(0,24,{bytes:[4,16]});r.field8=s;
  try{
   if(s.field0===8){
    let from=s.field24,to,n;
    if(!nil(from)){n=s.field4>>>0;to=s.field8;}
    else{to=call('allocateNativePetConstruction',s.field4);if(nil(to))fail('non-returning native allocation failure');n=s.field4>>>0;from=s.field8;s.field24=to;}
    r.fieldc=0;copy(to,from,n);
    if((s.field1c>>>0)>0){r.field0=0;do{
     const rows=bytes(s.field18),rd=new DataView(rows.buffer,rows.byteOffset,rows.length),offset=r.field0;
     if(rd.getInt32(offset+20,true)===1){
      const data=bytes(s.field8),d=new DataView(data.buffer,data.byteOffset,data.length),start=rd.getUint32(offset+12,true);let cursor=start+4;const length=d.getUint32(start,true);r.field14=length;
      while(cursor<start+length){
       if(cursor>=data.length)fail('reached RLE header');const header=data[cursor++];r.field4=(header&127)||128;
       if(!(header&128))for(let remaining=r.field4;remaining>0;remaining--){if(cursor>=data.length)fail('reached RLE literal');const pixel=data[cursor];r.field10=pixel;data[cursor++]=pixel>=source&&pixel<((source+count)|0)?(pixel+destination-source)&255:pixel;}
      }
     }
     const next=(r.fieldc+1)|0,nextOffset=(r.field0+24)|0,liveCount=s.field1c>>>0;r.fieldc=next;r.field0=nextOffset;if((next>>>0)>=liveCount)break;
    }while(true);}
   }
   h.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}
 }
 function remap(film,source,destination,count){if(film.fieldc!==1)return;const shared=film.field148;if(!(shared.field88>>>0))return;let i=0;do{const array=shared.field84,h=nativeRuntimeMemoryFor(array),entry=h?h.readPointer(array,i*4):array[i];sprite(entry,source,destination,count);i++;}while(i<(shared.field88>>>0));}
 return{sprite,remap};
}
