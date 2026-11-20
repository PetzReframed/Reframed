// Explicit byte/heap implementation of the reached legacy ostrstream runtime.
// Engine46f230 owns its0x58 receiver. CRT ostrstream93c0 owns a0x64
// strstreambuf; setbuf9ac0 changes allocation increment, not current storage.
// Growth9810 adds max(increment,1) to existing capacity, copies the old span,
// then frees it. str9ae0 freezes storage; freeze9930(0) restores ownership.
// These CRT RVAs are relative to verified x86 MSVCIRT.dll, not Petz EXE.
export function createNativeLnzSaveStreamPlatform(world){
 const streams=new WeakMap(),buffers=new WeakMap(),writeFailed=new WeakSet();
 const fail=n=>{throw Error(`Native LnZ save stream platform requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);return world[n](...args);};
 const nil=x=>x===null||x===0;
 const buffer=b=>buffers.get(b)??fail('owned live strstreambuf');
 function construct(raw,virtualBase){if(virtualBase!==1)fail('owning ostrstream constructor');if(streams.has(raw))fail('fresh ostrstream');const b=call('allocateNativePetConstruction',0x64);if(nil(b))fail('strstreambuf allocation');buffers.set(b,{storage:null,capacity:0,length:0,increment:1,owned:true});streams.set(raw,b);return raw;}
 function append(b,value){const s=buffer(b);if(s.length===s.capacity){if(!s.owned)return false;const n=(s.capacity+Math.max(s.increment,1))|0;if(n<=s.capacity)fail('non-overflowing stream capacity');const next=call('allocateNativePetConstruction',n);if(nil(next))return false;if(s.storage!==null){next.set(s.storage.subarray(0,s.capacity));call('freeNativePetConstruction',s.storage);}s.storage=next;s.capacity=n;}s.storage[s.length++]=value&255;return true;}
 function getBuffer(raw){return streams.get(raw)??fail('owned live ostrstream');}
 function freeze(b,flag){buffer(b).owned=!flag;}
 function text(raw){const s=buffer(getBuffer(raw));s.owned=false;return s.storage;}
 // CRT ostream::write 8060 and streambuf::xsputn 8f30 capture the buffer,
 // read each byte before overflow, and set fail/bad on a short write.
 function write(raw,bytes,count){if(!(bytes instanceof Uint8Array)||!Number.isInteger(count)||count<0||count>bytes.length)fail('bounded ostream write');const b=getBuffer(raw);if(writeFailed.has(raw))return raw;for(let i=0;i<count;i++)if(!append(b,bytes[i])){writeFailed.add(raw);break;}return raw;}
 function destroy(raw,flags){const b=getBuffer(raw),s=buffer(b);if(s.owned&&!nil(s.storage))call('freeNativePetConstruction',s.storage);buffers.delete(b);call('freeNativePetConstruction',b);streams.delete(raw);if(flags&1)call('freeNativePetConstruction',raw);}
 const hostServices={
  constructNativeLnzOutputStream:construct,getNativeLnzOutputStreamBuffer:getBuffer,freezeNativeLnzOutputStreamBuffer:freeze,deleteNativeLnzOutputStream:destroy,getNativeLnzLoadingText:text,
  setNativeLnzOutputStreamBuffer(b,pointer,size){if(!nil(pointer))fail('NULL setbuf pointer');if(size!==0)buffer(b).increment=size|0;return b;},
  readNativePetSaveIntoLnzStream(input,b,delimiter){return input.getInto(byte=>append(b,byte),delimiter);},
  getNativePetSaveCharacter:input=>input.get(),
  setNativePetSaveFailed:input=>input.setFailed(),isNativePetSaveFailed:input=>input.failed,
  putNativeLnzOutputStream(raw,byte){return append(getBuffer(raw),byte);},
  writeNativeLnzOutputStream:write,
  // MSVCIRT endl4040→flush77b0; owned strstreambuf sync leaves memory bytes unchanged.
  flushNativeLnzOutputStream(raw){getBuffer(raw);return raw;},
 };
 return{hostServices,construct,getBuffer,freeze,text,destroy,write};
}
