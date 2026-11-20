import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';

// XDrawPort::XDrawLine 467780..467bea (point, point, colour, unused int):
// the 24-bit dashed line the Editor outlines draw. Rows are bottom-up
// (height - (y + origin y)), x starts one pixel right of x + origin x, and the
// line alternates the 0xf5 palette entry with the colour every ten pixels.
// A line with an endpoint outside the port's bounds writes only pixels whose
// address is inside the bitmap. The minor axis steps in 1/32768 units; the
// minor step is applied while the accumulator is >= 0x8000 for a positive
// slope, but for a zero or negative slope it is applied while the accumulator
// is <= 0x8000, so those lines move one pixel on the minor axis at almost
// every step until the accumulator passes 0x8000 (original behaviour).
export function createNativeDrawPortLine(world){
 const fail=n=>{throw Error(`Native XDrawLine requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??(p instanceof Uint8Array?p:fail('pixel storage'));
 const surface=port=>{const v=createNativeHeapRecordViews(nativeRuntimeMemoryFor(port),port);v.pointers.add(0);v.pointers.add(0x94);return v.record(0,0xa0);};
 function virtual(port,slot,...args){const s=surface(port),table=s.field0;
  if(table?.address===0x5aa34c){if(slot===4)return s.field94;if(slot===0xc){const out=args[0];out.field0=0;out.field4=0;out.field8=s.field14;out.fieldc=s.field18;return out;}}
  return call('invokeNativeDrawPortLineVirtual',port,table,slot,...args);}
 function draw(port,from,to,color){
  const s=surface(port),bounds={field0:0,field4:0,field8:0,fieldc:0};
  const x1=(from.field0+s.fieldc+1)|0,y1=(s.field18-((from.field4+s.field10)|0))|0,x2=(to.field0+s.fieldc+1)|0,y2=(s.field18-((to.field4+s.field10)|0))|0;
  if(x1===x2&&y1===y2)return;
  let r=virtual(port,0xc,bounds),clip=false;
  if(x1<r.field0||x1>=r.field8||y1<r.field4||y1>=r.fieldc)clip=true;
  else{r=virtual(port,0xc,bounds);if(x2<r.field0||x2>=r.field8||y2<r.field4||y2>=r.fieldc)clip=true;}
  const dx=(x2-x1)|0,dy=(y2-y1)|0,adx=dx<0?-dx|0:dx,ady=dy<0?-dy|0:dy;
  const bits=virtual(port,4);r=virtual(port,0xc,bounds);const limit=Math.imul((r.fieldc-r.field4)|0,s.field1c),pitch=s.field1c;
  const pixels=bytes(bits),palette=bytes(world.global662cd8??call('getNativeBitmapDibPalette'));
  const put=(at,i)=>{if(clip&&!(at>=0&&at<limit))return;const index=(Math.trunc(i/10)%2)!==0?color&255:0xf5;pixels[at]=palette[index*4];pixels[at+1]=palette[index*4+1];pixels[at+2]=palette[index*4+2];};
  let at,step,acc=0;
  if(adx>ady){
   if(x2>x1){at=(Math.imul(y1,pitch)+Math.imul(x1,3))|0;step=Math.trunc((dy<<15)/adx)|0;}
   else{at=(Math.imul(y2,pitch)+Math.imul(x2,3))|0;step=Math.trunc(((y1-y2)<<15)/adx)|0;}
   for(let i=0;i<adx;i++){put(at,i);at=(at+3)|0;acc=(acc+step)|0;if(step>0){if(acc>=0x8000){at=(at+pitch)|0;acc=(acc-0x8000)|0;}}else if(acc<=0x8000){acc=(acc+0x8000)|0;at=(at-pitch)|0;}}
  }else{
   if(y2>y1){at=(Math.imul(y1,pitch)+Math.imul(x1,3))|0;step=Math.trunc((dx<<15)/ady)|0;}
   else{at=(Math.imul(y2,pitch)+Math.imul(x2,3))|0;step=Math.trunc(((x1-x2)<<15)/ady)|0;}
   for(let i=0;i<ady;i++){put(at,i);at=(at+pitch)|0;acc=(acc+step)|0;if(step>0){if(acc>=0x8000){acc=(acc-0x8000)|0;at=(at+3)|0;}}else if(acc<=0x8000){acc=(acc+0x8000)|0;at=(at-3)|0;}}
  }
 }
 return{draw};
}
