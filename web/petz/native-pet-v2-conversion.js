import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativePetNewInfo} from './native-pet-new-info.js';
import {createNativePetIdentityInfo} from './native-pet-identity-info.js';
import {randomSample} from './goal-selection.js';

// Complete legacy payload conversion4daa10..4daefb. The caller supplies an
// already constructed PetzInfo and the header's high checksum WORD. Header,
// breed-resource conversion, ancestry and directory registration belong to
// the outer loader; this component does not claim those workflows.
export function createNativePetV2Conversion(world){
 const fail=n=>{throw Error(`Native Petz II conversion requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const value=world[n](...args);if(value?.then)fail(`synchronous ${n}`);return value;};
 const nil=x=>x===null||x===0;
 function read(info,input,checksum){
  const heap=nativeRuntimeMemoryFor(info);if(!heap)fail('shared PetzInfo');
  const bytes=call('getNativePetSaveStackBytes',0x81e8);if(!(bytes instanceof Uint8Array)||bytes.length!==0x81e8)fail('actual0x81e8 automatic bytes');
  const stack=heap.registerStackStorage(bytes),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),payload=heap.bytes(stack,0x24,0x81c4),p=new DataView(payload.buffer,payload.byteOffset,payload.length);
  const get=o=>p.getInt32(o,true),put=(o,v)=>d.setInt32(o,v,true),finish=value=>{heap.releaseStackStorage(stack);return value;};let pending=null;
  try{
   const clock=world.nextUnixTime;if(typeof clock!=='function')fail('nextUnixTime');
   for(let i=0;i<7;i++)put(0x50+i*4,clock.call(world,null));
   for(let i=0;i<200;i++)put(0x88+i*28,clock.call(world,null));
   const order=[20,21,22,23,15,14,17,16];for(let i=0;i<8;i++)put(4+i*4,order[i]);
   call('readNativePetSaveStream',input,payload,0x81c4);
   if((input.rdstate??(input.failed?2:0))!==0)return finish(false);
   if(!Number.isInteger(input.lastCount))fail('actual istream gcount');
   if(input.lastCount!==0x81c4)return finish(false);
   let sum=0;for(const byte of payload)sum=(sum+byte)&65535;if(sum!==(checksum&65535))return finish(false);
   info.flag4=Number(get(0)!==0);
   // Preserve the native store order and untouched byte padding.
   for(const to of [8,12,16,28,24,40,20,36,32])info[`field${to.toString(16)}`]=get(to-4);
   info.field30=get(0x2c);info.flag2c=Number(get(0x28)!==0);
   for(const to of [0x34,0x3c,0x38,0x40,0x48,0x44,0x4c])info[`field${to.toString(16)}`]=get(to-4);
   put(0,8);
   for(let i=0;i<8;i++){const source=0x450c+d.getInt32(4+i*4,true)*300;heap.bytes(info,0x50+i*300,300).set(payload.subarray(source,source+300));put(0,7-i);}
   const traits=createNativePetBiorhythmUpdate(world),offsets=[0x7c98,0x7c9c,0x7ca0,0x7ca4,0x7ca8,0x7cac,0x7cd0,0x7cd4,0x7cd8];
   for(let i=0;i<9;i++){const trait=nativePetzInfoTraits(info.field9b0.field0)[i];traits.traitVirtual(trait,trait.field0,16,(get(offsets[i])+(i===8?12:0))|0);}
   const appearance=call('allocateNativePetConstruction',56);heap.bytes(appearance,0,56).set(payload.subarray(0x7cdc,0x7d14));info.field5bc84=appearance;
   info.field9bc=get(0x7d14);info.flag9c1=0;info.flag9c0=0;info.field1404=get(0x81c0);
   const constructors=createNativePetNewInfo(null,world);
   info.field5bb78=constructors.constructHistory();info.field5bb7c=constructors.constructRelationships();
   // The original loops over200 P2Attitude rows and calls594140 for each
   // non--1 tag. That body is exactly RET4: it creates no relationships.
   for(let i=0;i<200;i++)if(p.getInt16(0x4c+i*28,true)!==-1){void info.field5bb7c;}
   info.field5bb8c=0;info.field5bb98=0;info.flag5bb9c=0;
   const sex=(randomSample(()=>call('nextRandom'))>>2)%100<50;
   info.flag5bbb1=0;info.flag5bbb0=Number(sex);
   info.field5bbcc=100000+(randomSample(()=>call('nextRandom'))>>2)%900000;
   info.field5bbd0=0;info.field5bbd4=0;info.flag5bbd8=0;info.field5bc00=0;
   pending=call('allocateNativePetConstruction',12);heap.writePointer(stack,0,pending);let text=null;
   if(!nil(pending)){const shell=call('getShlGlobals'),identity=createNativePetIdentityInfo(world);text=identity.constructText(pending);identity.adoptText(text,shell.field240,-1);}
   info.field5bbb8=text;pending=null;return finish(true);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(!nil(pending))call('freeNativePetConstruction',pending);heap.releaseStackStorage(stack);}throw error;}
 }
 return{read};
}
