import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLnzFurAllocationView,nativeLnzFurAllocationOwner} from './native-lnz-fur-storage.js';

// Complete paint-group mixing488850, AddPaintBall488e30 and owned144-byte
// vector helpers42c830/42ca90/42df20. No owned EH scopes in these bodies.
export function createNativePhenotypeMixPaint(world,invoke){
 const nil=p=>p===null||p===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native phenotype paint requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native phenotype paint requires synchronous ${n}.`);return r;};
 const heap=p=>nativeRuntimeMemoryFor(p)??nativeRuntimeMemoryFor(nativeLnzFurAllocationOwner(p)),bytes=(p,o=0,n)=>heap(p).bytes(p,o,n),read=(p,o)=>{const b=bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},write=(p,o,v)=>{const b=bytes(p,o,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,v,true);};
 const fur=p=>nativeLnzFurAllocationView(p,'fur'),pointer=(h,p)=>typeof p==='number'?h.resolvePointer(p):p;
 const hue=color=>color>=10&&color<150?Math.trunc((color-10)/10):0;
 function automatic(owner,size){const h=heap(owner),b=call('getNativePhenotypeMixPaintStackBytes',size);if(!h||!(b instanceof Uint8Array)||b.length!==size)throw Error('Native phenotype paint requires exact automatic bytes.');const raw=h.registerStackStorage(b);return{h,raw,get:o=>read(raw,o),put:(o,v)=>write(raw,o,v)};}
 function construct(storage,count){if(count===0)return;const size=Math.imul(count,144)>>>0;bytes(storage,0,size).fill(0);for(let i=0;i<count;i++){const o=Math.imul(i,144);for(const[x,v]of[[0x4c,0],[0x50,244],[0x54,244],[0x58,0],[0x5c,0],[0x60,0]])write(storage,o+x,v);bytes(storage,o+0x64,1)[0]=0;write(storage,o+0x68,-1);for(const x of[0x6c,0x70,0x74,0x78,0x7c,0x80,0x84,0x88])write(storage,o+x,0);}}
 function assign(destination,source){for(let o=0;o<0x44;o+=4)write(destination,o,read(source,o));bytes(destination,0x44,1)[0]=bytes(source,0x44,1)[0];write(destination,0x48,read(source,0x48));for(let o=0x4c;o<=0x68;o+=4)write(destination,o,read(source,o));for(const o of[0x6c,0x74,0x70,0x78,0x7c,0x80,0x84,0x88])write(destination,o,read(source,o));return destination;}
 function reserve(vector,wanted,owner){const a=automatic(owner,16),{h,raw,get,put}=a;put(12,wanted);
  try{const capacity=vector.field8;if(wanted>capacity){const doubled=capacity<<1;put(0,doubled);put(4,wanted);put(12,1);const chosen=doubled<1?12:0,selected=wanted>get(chosen)?4:chosen,growth=get(selected),old=vector.field0;vector.field8=growth;h.writePointer(raw,8,old);const fresh=call('allocateNativePetConstruction',Math.imul(growth,144)>>>0),count=vector.field4;vector.field0=fresh;construct(fresh,count);
    const copied=vector.field4;let destination=vector.field0,source=old,pending=old;if(copied>0){put(12,copied);do{const next=bytes(h.owner(destination),h.bytes(destination).byteOffset-h.owner(destination).byteOffset+144);h.writePointer(raw,4,next);assign(destination,source);source=bytes(h.owner(source),h.bytes(source).byteOffset-h.owner(source).byteOffset+144);const left=(get(12)-1)|0;put(12,left);if(left===0)break;destination=h.readPointer(raw,4);}while(true);pending=h.readPointer(raw,8);}
    if(!nil(pending))call('freeNativePetConstruction',pending);
   }h.releaseStackStorage(raw);return vector;
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}
 }
 function add(receiver,index,paint,area,source,automaticColor,colorGroup){const a=automatic(receiver,24),{h,raw,get,put}=a;put(0,index);h.writePointer(raw,4,paint);put(8,area);h.writePointer(raw,12,source);put(16,automaticColor);put(20,colorGroup);
  try{let ball=index;const vector=receiver.field8dc[ball].field8,wanted=(vector.field4+1)|0;reserve(vector,wanted,receiver);const next=(vector.field4+1)|0;vector.field4=next;const base=vector.field0,row=bytes(base,Math.imul(next,144)-144,144);construct(row,1);assign(row,h.readPointer(raw,4));const sourceArg=h.readPointer(raw,12),texture=read(row,0x34),table=receiver.field0;write(row,0x34,invoke(receiver,table,0x48,texture,sourceArg));let group;
   if(get(16)&255){const owner=fur(receiver.field3214),mapping=pointer(h,owner.field94.field0);ball=(read(mapping,Math.imul(ball,4))-14)|0;if(ball>=0){const anchor=owner.field4[ball*2],lnz=pointer(h,owner.field0),color=lnz.fielddfd4[anchor];group=hue(color);}else group=get(20);}
   else{write(row,0x48,get(8));group=get(20);}
   if(group>=0){const old=read(row,0x38),shade=old>=10&&old<150?(old-10)%10:0,color=(Math.imul(group,10)+10+shade)|0;write(row,0x38,color);write(row,0x50,color);}
   h.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}
 }
 function mixGroup(receiver,index,source){const a=automatic(receiver,12),{h,raw,get,put}=a;put(4,index);h.writePointer(raw,8,source);
  try{const sourceFur=fur(source.field3214),groups=nativeLnzFurAllocationView(pointer(h,sourceFur.field80.field0),'markings');let vector=groups[index].field28;const count=vector.field4;h.writePointer(raw,0,vector);put(4,0);
   if(count>0){put(8,0);do{const base=pointer(h,vector.field0),offset=get(8),sourceBall=read(base,offset),table=receiver.field0,mapped=invoke(receiver,table,0x3c,sourceBall,source,0);
    if(mapped>=0){const liveBase=pointer(h,vector.field0),liveOffset=get(8),ball=read(liveBase,liveOffset),paintIndex=read(liveBase,liveOffset+4),storage=source.field8dc[ball].field8.field0,paint=bytes(storage,Math.imul(paintIndex,144),144),paintArea=read(paint,0x48);
     if(paintArea>=0){const liveFur=fur(source.field3214);let area=liveFur.field2c[paintArea];if(area<0)area=receiver.fieldf7d4[mapped];const ownFur=fur(receiver.field3214),anchor=ownFur.field4[area*2],lnz=pointer(h,ownFur.field0),color=lnz.fielddfd4[anchor],table=receiver.field0;invoke(receiver,table,0x60,mapped,paint,area,source,0,hue(color));vector=h.readPointer(raw,0);}
     else{const table=receiver.field0;invoke(receiver,table,0x60,mapped,paint,-1,source,0,-1);}
    }
    const current=get(4),offsetAfter=get(8),countAfter=vector.field4,next=(current+1)|0;put(4,next);put(8,(offsetAfter+12)|0);if(next>=countAfter)break;
   }while(true);}h.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}
 }
 function groups(receiver,source,kind){let owner=fur(source.field3214);if(nil(owner))return;const count=owner.field80.field4;if(count<=0)return;let index=0,offset=0;do{const rows=nativeLnzFurAllocationView(pointer(heap(receiver),owner.field80.field0),'markings'),row=rows[offset/56],paintCount=row.field28.field4,ballCount=row.field10.field4;if(((paintCount+ballCount)|0)>0&&row.field0===kind){const table=receiver.field0;invoke(receiver,table,0x74,index,source);}owner=fur(source.field3214);index=(index+1)|0;offset=(offset+56)|0;if(index>=owner.field80.field4)break;}while(true);}
 return{mixGroup,add,groups,reserve,construct,assign};
}
