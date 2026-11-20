import {createNativeLnzSaveWriting} from './native-lnz-save-writing.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativePetSaveWriting} from './native-pet-save-writing.js';
import {NATIVE_PETZ_INFO_VTABLES} from './native-petz-info-construction.js';
// PetzInfo virtual4,4db450..4db7c5, composed from the recovered owned writers.
export function createNativePetzInfoWriting(world){
 const fail=n=>{throw Error(`Native PetzInfo writing requires ${n}.`);},call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);return world[n](...args);},children=createNativePetSaveWriting(world),nil=x=>x===null||x===0;
 function write(info,out){const h=nativeRuntimeMemoryFor(info);if(!h)fail('shared PetzInfo');const initial=call('getNativePetSaveStackBytes',24);if(!(initial instanceof Uint8Array)||initial.length!==24)fail('exact stack bytes');const stack=h.registerStackStorage(initial),get=(raw,o)=>{const b=h.bytes(raw,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},put=(o,v)=>{const b=h.bytes(stack,o,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,v,true);};
  try{children.writeBase(info,out);const fn=world.writeNativePetSaveStream;if(typeof fn!=='function')fail('writeNativePetSaveStream');const emit=(raw,o,n)=>fn.call(world,out,h.bytes(raw,o,n),n),marker=text=>{const bytes=Uint8Array.from(text,c=>c.charCodeAt(0));fn.call(world,out,bytes,bytes.length);},aggregate=owner=>world.writeNativeLnzSaveAggregate===undefined?createNativeLnzSaveWriting(world).writeAggregate(owner,out):call('writeNativeLnzSaveAggregate',owner,out);
   emit(info,0x1404,4);marker('p.f.magicpetzIII\0');aggregate(info.field1414);marker('p.f.magicpetzIII\0');for(const o of [0x5bbb0,0x5bbb1,0x5bbb2])emit(info,o,1);h.bytes(stack,20,1)[0]=nil(h.readPointer(info,0x5bb90))?0:1;emit(stack,20,1);children.writeHistory(h.readPointer(info,0x5bb78),out);let owner=h.readPointer(info,0x5bb88);if(!nil(owner))children.writeGenome(owner,out);emit(info,0x5bb8c,4);
   if(h.bytes(stack,20,1)[0]){children.writeGenome(h.readPointer(info,0x5bb90),out);for(let i=0;i<get(info,0x5bb8c);i++){owner=h.readPointer(info,0x5bba0+i*4);if(!nil(owner))aggregate(owner);}children.writeAncestry(h.readPointer(info,0x5bb94),out);emit(info,0x5bb98,4);emit(info,0x5bb9c,1);}
   marker('p.f.magicpetzIII\0');for(const o of [0x5bb80,0x5bb84]){owner=h.readPointer(info,o);if(!nil(owner))children.writeAttitudes(owner,out);}owner=h.readPointer(info,0x5bb7c);if(!nil(owner))children.writeRelationships(owner,out);marker('PfMaGiCpEtZIII\0');emit(info,0x5bc00,4);owner=h.readPointer(info,0x5bbb4);if(!nil(owner))children.writeAncestry(owner,out);for(const o of [0x5bbb8,0x5bbbc]){owner=h.readPointer(info,o);if(!nil(owner))children.writeIdentity(owner,out);}
   put(4,get(info,0x5bbc4));emit(stack,4,4);for(let i=0;i<get(stack,4);i++)children.writeIdentity(h.readPointer(h.readPointer(info,0x5bbc0),i*4),out);h.bytes(stack,3,1)[0]=nil(h.readPointer(info,0x5bc10))?0:1;emit(stack,3,1);for(let i=0;i<get(info,0x5bb8c);i++){owner=h.readPointer(info,0x5bc10+i*16);if(!nil(owner)){const table=owner.field0;if(table===NATIVE_PETZ_INFO_VTABLES.root)write(owner,out);else call('invokeNativeSavedPetzInfoVirtual',owner,table,4,out);}}
   for(const[o,n]of [[0x5bc44,40],[0x5bc6c,24],[0x5bbcc,4],[0x5bbd0,4],[0x5bbd4,4],[0x5bbd8,1]])emit(info,o,n);for(const o of [0x5bbdc,0x5bbe8,0x5bbf4]){put(4,get(info,o+4));emit(stack,4,4);for(let i=0;i<get(stack,4);i++)emit(h.readPointer(info,o),i*24,24);}
  }finally{h.releaseStackStorage(stack);}
 }
 return{write};
}
