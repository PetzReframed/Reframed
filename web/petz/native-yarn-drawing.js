import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
// Catz II Gomitolo di lana.toy 10001765..100017e6 and 10001ab0..10001d47.
// The walk uses pixel coordinates and lays down four adjacent palette indices.
// Keep the ball's local RNG independent of the surface depth and edge clipping.
export function createNativeYarnDrawing(world){
 const fail=name=>{throw Error(`Native Yarn drawing requires ${name}.`);},nil=x=>x===null||x===0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const half=n=>((n-(n>>31))|0)>>1,quarter=n=>((n+((n>>31)&3))|0)>>2,abs=n=>((n^(n>>31))-(n>>31))|0;
 function record(value,length,pointers=[]){const heap=nativeRuntimeMemoryFor(value);if(!heap)fail('shared receiver');const raw=heap.bytes(value),owner=heap.owner(value),offset=raw.byteOffset-owner.byteOffset,views=createNativeHeapRecordViews(heap,owner);for(const p of pointers)views.pointers.add(offset+p);return views.record(offset,length);}
 function surface(receiver,slot,...args){const s=record(receiver,0x98,[0,0x94]),table=s.field0;if(world.invokeNativeYarnSurfaceVirtual!==undefined)return call('invokeNativeYarnSurfaceVirtual',receiver,table,slot,...args);if(table?.address!==0x5aa34c)return call('invokeUnknownNativeYarnSurfaceVirtual',receiver,table,slot,...args);
  if(slot===4)return s.field94;if(slot===8)return;if(slot===0x10)return s.field1c;
  const out=args[0];
  if(slot===0xc){
   // Clips use room coordinates. The left wing lies before room x zero.
   out.field0=-s.fieldc;out.field4=-s.field10;
   out.field8=s.field14-s.fieldc;out.fieldc=s.field18-s.field10;return out;
  }
  if(slot===0x14){out.field0=s.fieldc;out.field4=s.field10;return out;}fail(`surface virtual${slot.toString(16)}`);
 }
 function draw(actor,clip,bounds,destination,_flags){
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)fail('actual Yarn receiver');const s=actor.execution,actorBytes=heap.bytes(actor),raw=heap.registerStackStorage(new Uint8Array(0x60)),views=createNativeHeapRecordViews(heap,raw);
  function finish(){let strip=s.field3c24;if(nil(strip))return;if(strip instanceof Uint8Array)strip=createNativeTextureBitmapStorage(strip);const frame=(strip.field112<<16)>>16;if(world.drawNativeYarnFilmstrip435540===undefined)return createNativeTextureDrawing(world).draw(strip,frame,destination,bounds,clip,253);return call('drawNativeYarnFilmstrip435540',strip,frame,destination,bounds,clip,253);}
  function rng(){const next=((Math.imul(s.field3c70,32154)+1)>>>0)%12345;s.field3c70=next;return next;}
  try{
   const attachment=s.field3b64;
   if(!nil(attachment)&&!nil(castNativeStartupArea(attachment,world))){
    const viewport=surface(destination,0xc,views.record(0x50,16)),left=viewport.field0,clipLeft=clip.field0;
    let accepted=clipLeft>=left,right,top,bottom,clipTop;
    if(accepted){right=viewport.field8;accepted=clipLeft<=right;}
    if(accepted){clipTop=clip.field4;top=viewport.field4;accepted=clipTop>=top;}
    if(accepted){bottom=viewport.fieldc;accepted=clipTop<=bottom;}
    if(accepted){const clipRight=clip.field8;accepted=clipRight>=left&&clipRight<=right;}
    if(accepted){const clipBottom=clip.fieldc;accepted=clipBottom>=top&&clipBottom<=bottom;}
    if(accepted){
     const dest=record(destination,0x24);s.field3c70=0;let total=0;
     const width=(bounds.field8-bounds.field0)|0,height=(bounds.fieldc-bounds.field4)|0;let x=half(width),y=half(height);
     const stride=surface(destination,0x10),origin=surface(destination,0x14,views.record(0x40,8));
     const xBase=(origin.field0+bounds.field0)|0,step=dest.field8===8?1:3;
     let palette;
     // Nonvirtual XDrawPort::GetSize4696d0 writes width before reading height.
     const size=views.record(0x48,8);size.field0=dest.field14;size.field4=dest.field18;const surfaceWidth=size.field0,surfaceHeight=size.field4;
     const secondOrigin=surface(destination,0x14,views.record(0x50,8));let row=Math.imul((((surfaceHeight-1-secondOrigin.field4)|0)-y-bounds.field4)|0,stride);
     function walk(endX,endY){const stepX=x>=endX?-1:1,stepY=y>=endY?-1:1;let remainingX=Math.imul((endX-x)|0,stepX);
      while(x!==endX||y!==endY){const denominator=(Math.imul((endY-y)|0,stepY)+remainingX)|0,value=rng();if(denominator===0)throw Object.assign(Error('Native Yarn integer divide by zero.'),{nativeCode:0xc0000094});
       if(value%denominator>=remainingX){row=(row-Math.imul(stepY,stride))|0;y=(y+stepY)|0;}else{x=(x+stepX)|0;remainingX=(remainingX-1)|0;}
       const pointer=surface(destination,4);
       if(row>=0&&row<dest.field20){
        const pixels=nativeRuntimeMemoryFor(pointer)?.bytes(pointer)??pointer;
        if(!(pixels instanceof Uint8Array))fail('actual locked pixels');
        if(step===3)palette??=call('getNativeBitmapDibPalette');
        for(let i=0;i<4;i++){
         const color=actorBytes[0x3cc4+(rng()%2)],px=xBase+x+i;
         if(px<0||px>=surfaceWidth)continue;
         const offset=row+px*step;
         if(offset+step>dest.field20||offset+step>pixels.length)continue;
         if(step===1)pixels[offset]=color;
         else{
          const at=color*4;
          pixels[offset]=palette[at];pixels[offset+1]=palette[at+1];pixels[offset+2]=palette[at+2];
         }
        }
       }
       surface(destination,8);
      }
     }
     for(let index=0;index<10;index++){
      const at=0x3c74+index*8,dy=new DataView(actorBytes.buffer,actorBytes.byteOffset+at+4,4).getInt32(0,true),dx=new DataView(actorBytes.buffer,actorBytes.byteOffset+at,4).getInt32(0,true),limit=s.field3cc8;
      total=(total+abs(dx)+abs(dy))|0;if(total>=limit)break;
      let bendX=(x+half(dx))|0,bendY=(y+half(dy))|0;const endX=(x+dx)|0,endY=(y+dy)|0;
      if(((s.field3ccc+index)|0)&1){bendX=(bendX+quarter(dy))|0;bendY=(bendY-quarter(dx))|0;}else{bendX=(bendX-quarter(dy))|0;bendY=(bendY+quarter(dx))|0;}
      walk(bendX,bendY);walk(endX,endY);
     }
    }
   }
   finish();heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return {draw};
}
