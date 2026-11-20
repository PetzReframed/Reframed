import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLnzFurAllocationView,nativeLnzFurAllocationOwner} from './native-lnz-fur-storage.js';
import {nativeLnzPointerView} from './native-lnz-pointer-view.js';
import {createNativeLnzTextOutput} from './native-lnz-text-output.js';
// Fur::Write46b680..46b81b.12 locals plus reused incoming ostream argument.
// No native EH/owned allocations. Each output call remains separate: later
// reads observe stream callbacks, including writes through the automatic aliases.
export function createNativeLnzFurWriting(world){
 const output=createNativeLnzTextOutput(world),fail=n=>{throw Error(`Native LnZ fur writing requires ${n}.`);},view=p=>nativeLnzFurAllocationView(p,'fur');
 function write(receiver,stream){
  const h=nativeRuntimeMemoryFor(nativeLnzFurAllocationOwner(receiver));if(!h)fail('shared fur allocation');
  if(typeof world.getNativeLnzFurWritingStackBytes!=='function')fail('getNativeLnzFurWritingStackBytes');
  const bytes=world.getNativeLnzFurWritingStackBytes(16);if(!(bytes instanceof Uint8Array)||bytes.length!==16)fail('16 automatic bytes');
  const raw=h.registerStackStorage(bytes),d=new DataView(bytes.buffer,bytes.byteOffset,16),get=o=>d.getInt32(o,true),put=(o,v)=>d.setInt32(o,v,true),read=o=>h.readPointer(raw,o),store=(o,v)=>h.writePointer(raw,o,v);
  const resolve=p=>typeof p==='number'?h.resolvePointer(p):p;
  const offset=(p,n)=>{p=resolve(p);const owner=h.owner(p),at=h.bytes(p).byteOffset-h.bytes(owner).byteOffset;return h.bytes(owner,(at+n)|0,4);},word=(p,n=0)=>{const b=offset(p,n);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
  const fur=p=>view(typeof p==='number'?h.resolvePointer(p):p);
  store(12,stream);let base=fur(receiver);const text=output.text;store(0,base);
  try{
   const header=text(stream,'[Fur Color Areas]');output.endl(header);
   const integer=output.int32;let index=0;put(12,0);store(4,offset(base,8));
   do{
    const pointer=read(4),primary=word(pointer,-4);
    if(primary>=0){
     integer(text(integer(stream,(index+1)|0),' '),primary);
     const secondary=word(read(4));
     if(secondary>=0)integer(text(text(text(stream,' '),'rampbase:'),' '),(secondary+1)|0);
     let current=fur(read(0));store(8,offset(current,0x2c));
     for(let ball=0;ball<15;ball++){
      const group=word(read(8)),selected=get(12);
      if(group===selected){integer(text(stream,' '),ball);current=fur(read(0));}
      store(8,offset(read(8),4));
     }
     let count=current.field68.field4;
     for(let row=0;row<count;){
      const vector=current.field68.field0,selected=get(12),address=offset(vector,Math.imul(row,8));
      if(word(address)===selected){const value=word(address,4);integer(text(stream,' -'),value);current=fur(read(0));}
      count=current.field68.field4;row++;
     }
     output.endl(stream);base=fur(read(0));index=get(12);
    }
    const next=offset(read(4),8);index=(index+1)|0;put(12,index);store(4,next);
   }while(index<5);
   if(base.field74.field4>0){
    const header=text(stream,'[Fur Pattern Balls]');output.endl(header);text(stream,'addballs:');
    let count=base.field74.field4,index=0;put(12,0);
    while(index<count){
     const vector=base.field74.field0,flag=h.bytes(resolve(vector),index,1)[0];
     if(flag!==0){let owner=base.field0;if(typeof owner==='number')owner=h.resolvePointer(owner);const value=(nativeLnzPointerView(owner).field8+index)|0;integer(text(stream,' '),value);index=get(12);}
     count=base.field74.field4;index=(index+1)|0;put(12,index);
    }
    output.endl(stream);
   }
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}
  h.releaseStackStorage(raw);
 }
 return{write};
}
