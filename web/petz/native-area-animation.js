import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

// Day/night controller4ace60 and4acf50. SYSTEMTIME is supplied by the same
// platform GetLocalTime used by native world admission; no synthetic game clock.
export function createNativeAreaAnimation(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw new Error(`Native Area animation requires ${name}.`);const r=world[name](...args);if(r?.then)throw new Error(`Native Area animation requires synchronous ${name}.`);return r;};
 const shell=()=>call('getShlGlobals');
 const storage=owner=>{const h=nativeRuntimeMemoryFor(owner);if(!h)throw new Error('Native Area animation requires shared storage.');const bytes=h.bytes(owner,0,0x24);return {bytes,d:new DataView(bytes.buffer,bytes.byteOffset,bytes.length)};};
 const time=(callback)=>{const bytes=new Uint8Array(16);if(typeof callback!=='function')throw new Error('Native Area animation requires getLocalTime.');const r=callback.call(world,bytes);if(r?.then)throw new Error('Native Area animation requires synchronous getLocalTime.');return {bytes,d:new DataView(bytes.buffer)};};
 function readMode(){
  const option=new Int32Array([-1]);
  call('readNativeAreaHelpOption',world.global6658d0,'Day-Night Mode',option,4,3,0);
  shell().field4fc=option[0]>=0&&option[0]<=3?option[0]:1;
 }
 function construct(owner,area=null){
  const {bytes,d}=storage(owner);d.setInt32(0x10,2,true);
  const now=time(world.getLocalTime);readMode();
  const mode=world.nativeRoomTimeMode?.(area)??shell().field4fc;
  if(mode===1){bytes[0x14]=0;d.setInt32(0x10,2,true);}
  else if(mode===2){d.setInt32(0x10,1,true);const hour=now.d.getUint16(8,true);bytes[0x14]=Number(hour<6||hour>=18);}
  else if(mode===3){d.setInt32(0x10,5,true);bytes[0x14]=1;}
  else{bytes[0x14]=0;d.setInt32(0x10,4,true);}
  d.setInt32(0x18,0,true);d.setInt32(0x1c,0,true);
  let minute=now.d.getUint16(10,true)+20;if(minute>=60)minute-=60;d.setInt32(0x20,minute,true);return owner;
 }
 function updateState({bytes,d},area){
  const override=world.nativeRoomTimeMode?.(area),mode=()=>override??shell().field4fc;
  const first=mode(),clock=world.getLocalTime;
  if(first===0)d.setInt32(0x10,4,true);
  else if(mode()===1){if(d.getInt32(0x10,true)!==2){let minute=time(clock).d.getUint16(10,true)+20;if(minute>=60)minute-=60;d.setInt32(0x20,minute,true);}d.setInt32(0x10,2,true);} //Original bug correction: wrap the mode-change deadline like construction and later cycles.
  else if(mode()===2)d.setInt32(0x10,1,true);
  else if(mode()===3)d.setInt32(0x10,5,true);
  else{d.setInt32(0x10,2,true);shell().field4fc=1;}
  switch(d.getInt32(0x10,true)){
   case 1:{const now=time(clock),hour=now.d.getUint16(8,true),night=hour<6||hour>=18;if(Boolean(bytes[0x14])!==night)bytes.set(now.bytes,0);bytes[0x14]=Number(night);return;}
   case 2:{const now=time(clock),minute=now.d.getUint16(10,true);if(d.getInt32(0x20,true)!==minute)return;let next=minute+20;if(next>=60)next-=60;d.setInt32(0x20,next,true);bytes.set(now.bytes,0);bytes[0x14]=Number(bytes[0x14]===0);return;}
   case 3:return;
   case 4:bytes[0x14]=0;return;
   case 5:bytes[0x14]=1;return;
   default:d.setInt32(0x10,1,true);
  }
 }
 function update(owner,area=null){updateState(storage(owner),area);}
 // Restored rooms have no native day/night owner. Their widescreen picture follows
 // the same clock in separate storage so native fixtures keep their original flags.
 function presentationClock(){
  const bytes=new Uint8Array(0x24),state={bytes,d:new DataView(bytes.buffer)};
  readMode();
  return area=>{updateState(state,area);return Boolean(bytes[0x14]);};
 }
 return {construct,update,presentationClock,hostServices:{constructNativeAreaAnimation4ace60:construct,updateNativeAreaAnimation:update}};
}
