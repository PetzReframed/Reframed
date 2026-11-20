import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

// MixGeometry487e30..487fcd. Four locals plus both live incoming arguments.
export function createNativePhenotypeMixGeometry(world,invoke){
 function mix(receiver,source,trait){
  const h=nativeRuntimeMemoryFor(receiver),bytes=world.getNativePhenotypeMixGeometryStackBytes?.(12);
  if(!h||!(bytes instanceof Uint8Array)||bytes.length!==12)throw Error('Native geometry mixing requires shared storage and twelve automatic bytes.');
  const raw=h.registerStackStorage(bytes),frame=new DataView(bytes.buffer,bytes.byteOffset,12),put=(o,v)=>frame.setInt32(o,v,true),get=o=>frame.getInt32(o,true);
  const read=(p,o)=>{const b=h.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},write=(p,o,v)=>{const b=h.bytes(p,o,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,v,true);};
  const ptr=(p,o,n)=>h.bytes(p,o,n),advance=(p,n,size)=>{const owner=h.owner(p);return ptr(owner,(h.bytes(p).byteOffset-owner.byteOffset+n)|0,size);};
  h.writePointer(raw,4,source);put(8,trait);
  try{
   let selected;
   if(((source.field8+source.fieldc)|0)>0){let index=0;do{selected=get(8);const table=source.field0;if(invoke(source,table,4,index,selected)&255){const outputTable=receiver.field0;invoke(receiver,outputTable,0x28,index,source,selected);}const base=source.field8,extra=source.fieldc;index=(index+1)|0;if(index>=((base+extra)|0))break;}while(true);}
   else selected=get(8);
   const moveCount=source.field12904;put(4,0);
   if(moveCount>0){let row=ptr(source,0x12908,20);h.writePointer(raw,0,row);
    do{const selectedTrait=get(8),index=read(row,0),table=source.field0;
     if(invoke(source,table,4,index,selectedTrait)&255){const count=receiver.field12904,destination=ptr(receiver,(0x12908+Math.imul(count,20))|0,20);for(let i=0;i<5;i++)write(destination,i*4,read(row,i*4));const current=receiver.field12904;row=h.readPointer(raw,0);receiver.field12904=(current+1)|0;}
     const indexAfter=get(4),count=source.field12904,next=(indexAfter+1)|0;row=advance(row,20,20);put(4,next);h.writePointer(raw,0,row);if(next>=count)break;
    }while(true);selected=get(8);
   }
   const projectCount=source.field1b26c;put(4,0);
   if(projectCount>0){let row=ptr(source,0x1b270,12);
    do{const endpoint=read(row,4),table=source.field0;
     if(invoke(source,table,4,endpoint,selected)&255){const count=receiver.field1b26c,destination=ptr(receiver,(0x1b270+Math.imul(count,12))|0,12);for(let i=0;i<3;i++)write(destination,i*4,read(row,i*4));
      let argument=get(8),index=read(row,4),outputTable=receiver.field0,value=invoke(receiver,outputTable,0x40,index,source,argument);write(destination,4,value);
      argument=get(8);index=read(row,0);outputTable=receiver.field0;value=invoke(receiver,outputTable,0x40,index,source,argument);write(destination,0,value);
      const base=receiver.field8;if(value>=base||read(destination,4)>=base)h.bytes(receiver,0x1b268,1)[0]=1;
      const current=receiver.field1b26c;selected=get(8);receiver.field1b26c=(current+1)|0;
     }
     const indexAfter=get(4),count=source.field1b26c,next=(indexAfter+1)|0;row=advance(row,12,12);put(4,next);if(next>=count)break;
    }while(true);
   }
   const table=receiver.field0;invoke(receiver,table,0x2c,source,selected);
   const adjustment=source.field3210;if(adjustment!==null&&adjustment!==0){const table=receiver.field0;invoke(receiver,table,0x64,source,selected);}
   h.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}
 }
 return{mix};
}
