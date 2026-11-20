import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLnzAdjustmentAllocationOwner} from './native-lnz-clothing-loading.js';
import {createNativeLnzTextOutput} from './native-lnz-text-output.js';
// Adjustment42acd0..42ad7a, clothing429ec0..429ffd, descriptor ID46d940.
// Both writers borrow their inputs. Preserve their incoming argument slot;
// clothing reuses it as the live loop counter. Neither has native EH cleanup.
const categories=Object.freeze([null,'Shirt','Pant','Sock_FrontL','Sock_FrontR','Sock_BackL','Sock_BackR','Tail','Hat','Hat2','NoseThing','NoseThing2','Glasses','EarringL','EarringR','EarringL2','EarringR2','Pant_Long']);
export function createNativeLnzClothingWriting(world){
 const output=createNativeLnzTextOutput(world),fail=n=>{throw Error(`Native LnZ clothing writing requires ${n}.`);};
 const heapFor=p=>nativeRuntimeMemoryFor(p)??fail('shared input backing');
 const word=(h,p,o)=>{const b=h.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 const category=id=>Number.isInteger(id)&&id>=0&&id<categories.length?categories[id]:fail('original category table index');
 const argument=(h,stream)=>{if(typeof world.getNativeLnzClothingWritingStackBytes!=='function')fail('getNativeLnzClothingWritingStackBytes');const bytes=world.getNativeLnzClothingWritingStackBytes(4);if(!(bytes instanceof Uint8Array)||bytes.length!==4)fail('4 incoming argument bytes');const raw=h.registerStackStorage(bytes);h.writePointer(raw,0,stream);return raw;};
 const put=(p,x)=>new DataView(p.buffer,p.byteOffset,4).setInt32(0,x,true);
 function clothingId(descriptor){return word(heapFor(descriptor),descriptor,0);}
 function writeAdjustment(input,stream){
  const adjustment=nativeLnzAdjustmentAllocationOwner(input),h=heapFor(adjustment),raw=argument(h,stream),text=output.text;
  try{
  const heading=text(stream,'[Adjust Clothing]');output.endl(heading);
  const integer=output.int32;
  for(let index=0;index<18;index++){
   const row=index*24;if(h.bytes(adjustment,row,1)[0]===0)continue;
   let current=text(h.readPointer(raw,0),category(index));current=text(current,' ');
   const z=word(h,adjustment,row+12),y=word(h,adjustment,row+8),x=word(h,adjustment,row+4);
   current=integer(current,x);current=text(current,' ');current=integer(current,y);current=text(current,' ');current=integer(current,z);
   const high=word(h,adjustment,row+20),low=word(h,adjustment,row+16),data=new DataView(new ArrayBuffer(8));data.setInt32(0,low,true);data.setInt32(4,high,true);
   current=text(current,' ');current=output.double(current,data.getFloat64(0,true));output.endl(current);
  }
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}h.releaseStackStorage(raw);
 }
 function writeClothing(modifier,stream){
  const h=heapFor(modifier),raw=argument(h,stream),text=output.text;
  try{
  for(const[base,countOffset,stride,title]of[[0,4,0x110,'[Flat Clothing]'],[12,16,0x128,'[Add Clothing]']]){
   if(word(h,modifier,countOffset)<=0)continue;
   const heading=text(stream,title);output.endl(heading);const initialCount=word(h,modifier,countOffset);put(raw,0);let offset=0;
   if(initialCount<=0)continue;
   for(;;){
    const source=h.readPointer(modifier,base),id=clothingId(h.bytes(source,offset+4));text(stream,category(id));
    const currentSource=h.readPointer(modifier,base),resource=h.bytes(currentSource,offset+0x48),filename=h.bytes(currentSource,offset+8);
    let current=text(stream,' "');current=text(current,filename);current=text(current,'" "');current=text(current,resource);current=output.byte(current,0x22);output.endl(current);
    const previous=word(h,raw,0),count=word(h,modifier,countOffset),index=(previous+1)|0;offset=(offset+stride)|0;put(raw,index);if(index>=count)break;
   }
  }
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}h.releaseStackStorage(raw);
 }
 return{writeAdjustment,writeClothing,clothingId};
}
