import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativePetIdentityInfo} from './native-pet-identity-info.js';

// Full GetSerialNumber40c6e0 and ValidRetailSerialNumber4864e0. The two
// startup values are original EXE data. Failed validation still reaches the
// original registration dialog; no successful dialog result is synthesized.
export const NATIVE_REGISTRATION_DIALOG=Object.freeze({address:0x40c3d0});
const nil=x=>x===null||x===0;
export function initializeNativeApplicationRegistrationGlobals(world,heap){
 const flags=heap.registerStaticStorage(new Uint8Array(2));
 for(const [i,name]of ['global6587ec','global6587ed'].entries()){
  if(Object.hasOwn(world,name))throw Error(`Native registration requires unclaimed ${name}.`);
  Object.defineProperty(world,name,{enumerable:true,get:()=>flags[i],set:value=>{flags[i]=value;}});
 }
 for(const [name,size]of [['global658f50',13],['global668b48',48]]){
  if(Object.hasOwn(world,name))throw Error(`Native registration requires unclaimed ${name}.`);
  Object.defineProperty(world,name,{enumerable:true,value:heap.registerStaticStorage(new Uint8Array(size))});
 }
 if(Object.hasOwn(world,'global668ba8'))throw Error('Native registration requires unclaimed global668ba8.');
 const cached=heap.registerStaticStorage(new Uint8Array(1));Object.defineProperty(world,'global668ba8',{enumerable:true,get:()=>cached[0],set:value=>{cached[0]=value;}});
}
export function createNativeApplicationRegistration(world){
 const fail=n=>{throw Error(`Native application registration requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>world[n]===undefined?fail(n):world[n],shell=()=>call('getShlGlobals');
 const bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??(p instanceof Uint8Array?p:fail('ANSI byte storage'));
 const length=p=>{const n=bytes(p).indexOf(0);return n<0?fail('terminated ANSI text'):n;};
 const text=p=>String.fromCharCode(...bytes(p).subarray(0,length(p)));
 const read=(name,destination)=>world.readNativeShellOption477e40===undefined?createNativeOptionStorage(world).read(global('global6658d0'),name,destination,13,3,0):call('readNativeShellOption477e40',global('global6658d0'),name,destination,13,3,0);
 const write=(name,source,size=13,type=3)=>world.writeNativeShellOption477ab0===undefined?createNativeOptionWriting(world).write(global('global6658d0'),name,source,size,type):call('writeNativeShellOption477ab0',global('global6658d0'),name,source,size,type);
 function frame(heap,size){const raw=call('getNativeApplicationRegistrationStackBytes',size);if(!(raw instanceof Uint8Array)||raw.length!==size)fail(`actual${size}-byte automatic storage`);return heap.registerStackStorage(raw);}
 function validate(input,mode){
  const values=global('global668b48'),heap=nativeRuntimeMemoryFor(values);if(!heap)fail('shared serial digits');
  const raw=frame(heap,0x28),counts=new DataView(raw.buffer,raw.byteOffset,raw.length),data=bytes(values),digits=new DataView(data.buffer,data.byteOffset,data.length);raw.fill(0);let total=0;
  const digit=i=>digits.getInt32(i*4,true),count=value=>{total=(total+value)|0;const offset=value*4;if(offset<0||offset+4>raw.length)fail('native cached digit count address');counts.setInt32(offset,(counts.getInt32(offset,true)+1)|0,true);};
  const done=value=>{heap.releaseStackStorage(raw);return value;};
  try{
   if(global('global668ba8')){for(let i=0;i<12;i++)count(digit(i));}
   else{
    if(length(input)!==12)return done(false);
    const isdigit=world.isdigit;if(typeof isdigit!=='function')fail('isdigit');
    for(let i=0;i<12;i++){
     const before=bytes(input)[i],classified=isdigit.call(world,before>127?before-256:before);if(classified?.then)fail('synchronous isdigit');
     const value=bytes(input)[i]-48,d=classified&&value>=0&&value<=9?value:0;digits.setInt32(i*4,d,true);count(d);
    }
   }
   for(let i=0;i<10;i++)if(counts.getInt32(i*4,true)>5)return done(false);
   const ends=digit(0)!==0&&digit(11)!==0;
   return done(mode===1?ends&&digit(4)!==6&&((digit(3)+digit(9))|0)===11&&total%67===0:ends&&digit(7)!==4&&((digit(4)+digit(11))|0)===11&&total%53===0);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function initialize(){
  const buffer=global('global658f50'),heap=nativeRuntimeMemoryFor(buffer);if(!heap)fail('shared serial buffer');const stack=frame(heap,0x34),label=heap.bytes(stack,0,50);
  const done=value=>{heap.releaseStackStorage(stack);return value;};
  const info=i=>{const rows=global('global66aa10'),h=nativeRuntimeMemoryFor(rows);if(!h)fail('shared PetzInfo registry');return h.readPointer(rows,i*16+12);};
  const part=(pet,offset)=>{const h=nativeRuntimeMemoryFor(pet);if(!h)fail('shared PetzInfo');return h.readPointer(pet,offset);};
  const identity=createNativePetIdentityInfo(world);
  function accept(mode){
   const name=mode===1?'Serial Number Dogz':'Serial Number Catz';bytes(buffer)[0]=0;read(name,buffer);if(validate(buffer,mode))return true;
   const options=call('getNativeApplicationGlobals');options.field34=(options.field34+1)|0;
   const owner=shell().field540,module=shell().field518,result=call('dialogBoxParamA',module,mode===1?130:131,owner,NATIVE_REGISTRATION_DIALOG,mode);
   if(result!==1)return false;
   write(name,buffer);const username=shell().field240;write('Last User Name Entered',username,length(username)+1,1);
   const moduleForLabel=shell().field518;if(world.loadNativeShellString441950===undefined)createNativeLoadStringA(world).loadStringA(moduleForLabel,0x1c02,label,50);else call('loadNativeShellString441950',moduleForLabel,0x1c02,label,50);
   for(let i=0;i<global('global66aa04');i++){
    if(length(identity.getText(part(info(i),0x5bbb8)))!==0&&text(identity.getText(part(info(i),0x5bbb8)))!==text(label))continue;
    let pet=info(i);const first=shell().field240;identity.adoptText(part(pet,0x5bbb8),first,-1);
    pet=info(i);const second=shell().field240;identity.setAncestryAdopter(part(pet,0x5bbb4),second);
   }
   return true;
  }
  try{
   bytes(buffer).set(Uint8Array.from('214618779589\0',c=>c.charCodeAt(0)));write('Serial Number Dogz',buffer);
   bytes(buffer).set(Uint8Array.from('325420255979\0',c=>c.charCodeAt(0)));write('Serial Number Catz',buffer);
   if(!nil(shell())&&shell().flag2b)return done(true);
   if(shell().field30!==1||!nil(shell().field550))return done(true);
   let current=shell();current.field550=((current.field550??0)+1)|0;world.global6587ec=0;world.global6587ed=0;
   if(shell().field278!==0&&!accept(1))return done(false);
   if(shell().field278!==1&&!accept(0))return done(false);
   current=shell();current.field550=(current.field550-1)|0;return done(true);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(stack);throw error;}
 }
 return{initialize,validate,hostServices:{nativeApplicationInitialize40c6e0:initialize}};
}
