import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAdoptionDialogs,NATIVE_ADOPTION_DIALOGS} from './native-adoption-dialogs.js';
import {createNativeIntroDialog,formatNativeIntroText} from './native-intro-dialog.js';
import {createNativeApplicationSplashBitmap} from './native-application-splash-bitmap.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';

export const NATIVE_BIRTH_DIALOG=Object.freeze({address:0x411a30});
const initialized=new WeakSet(),EDITS=[0x4ad,0x571,0x572,0x573],NAMES=['global658e10','global658ae8','global658bec','global658cf0'],PICTURES=[0x4af,0x56e,0x56f,0x570],SEX_CONTROLS=[0x4ba,0x574,0x575,0x576],SEX_OFFSETS=[0x184,0x284,0x484,0x684];
export function initializeNativeBirthDialogGlobals(world,heap){
 if(initialized.has(world))return;
 for(const name of NAMES)if(world[name]===undefined)world[name]=heap.registerStaticStorage(new Uint8Array(256));
 if(world.global658fd0===undefined)world.global658fd0=heap.registerStaticStorage(new Uint8Array(200));
 for(const [i,name]of ['global658fd0','global659002','global659034','global659066'].entries())if(world[name]===undefined)world[name]=heap.bytes(world.global658fd0,i*50,50);
 for(const name of['global658f84','global658dfc'])if(world[name]===undefined)world[name]=null;
 for(const name of['global658f10','global658f28','global65941c'])if(world[name]===undefined)world[name]=0;
 initialized.add(world);
}

// Entire411a30..4129f0. The original0x984 automatic frame remains owned while
// name validation suspends on401220; Cancel/WM_CLOSE deliberately do not restore
// the two edit subclasses. The three extra name edits are never subclassed.
export function createNativeBirthDialog(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native birth dialog requires ${n}.`);},capture=name=>{const fn=world[name];if(typeof fn!=='function')fail(name);return(...args)=>{const value=fn.call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};},call=(name,...args)=>capture(name)(...args),global=name=>world[name]===undefined?fail(name):world[name],shell=()=>call('getShlGlobals'),life=()=>call('getPetLifecycleGlobals');
 const heap=()=>call('getNativeRuntimeMemory'),bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p,text=p=>{const b=bytes(p);if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('terminated ANSI storage');return String.fromCharCode(...b.subarray(0,b.indexOf(0)));},ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),put=(out,s)=>{const b=bytes(out);if(s.length>=b.length)fail('original fixed text buffer bounds');b.set(ansi(s));};
 const gdi=()=>world.nativeAdoptionDialogGdi??fail('nativeAdoptionDialogGdi'),adoption=createNativeAdoptionDialogs(world),item=(h,id)=>call('getDlgItem',h,id);
 const index=i=>life()['field'+(0x17c+i*4).toString(16)],info=i=>heap().readPointer(global('global66aa10'),Math.imul(i,16)+12),pointer=(owner,offset)=>heap().readPointer(owner,offset);
 const load=(id,out)=>world.loadNativeShellString441950===undefined?(world.loadStringA===undefined?createNativeLoadStringA(world).loadStringA(shell().field518,id,out,256):call('loadStringA',shell().field518,id,out,256)):call('loadNativeShellString441950',shell().field518,id,out,256);
 function close(h,result){if(!nil(global('global658f84'))){call('deleteObject',world.global658f84);world.global658f84=null;}if(world.closeNativeIntroDialog401ef0===undefined)createNativeIntroDialog(world,heap()).close(h,result);else call('closeNativeIntroDialog401ef0',h,result);return 1;}
 function reject(h,id,value){call('setDlgItemTextA',h,id,value);const getItem=capture('getDlgItem');call('setFocus',getItem(h,id));call('sendMessageA',getItem(h,id),0xb1,0,-1);return 1;}
 function* command(h,id){
  if(id===2)return close(h,0);if(id!==1)return 0;
  const getText=capture('getDlgItemTextA');for(let i=0;i<4;i++)getText(h,EDITS[i],global(NAMES[i]),256);getText(h,0x4ae,shell().field240,50);
  if(!(yield* adoption.valid(index(0),global(NAMES[0]))))return reject(h,EDITS[0],global(NAMES[0]));
  for(let i=1;i<4;i++)if(index(i)>=0&&!(yield* adoption.valid(index(i),global(NAMES[i]))))return reject(h,EDITS[i],global(NAMES[i]));
  //441840: trim trailing spaces, then remove filename metacharacters in place.
  const owner=shell().field240;put(owner,text(owner).replace(/ +$/,'').replace(/[\\/:*?<>|"]/g,''));
  if(text(shell().field240).length===0){yield* adoption.message(0x1c,0x158b,0x1589,0x40,1);return reject(h,0x4ae,shell().field240);}
  const getItem=capture('getDlgItem'),first=getItem(h,0x4ad),getLong=capture('getWindowLongA'),previous=getLong(first,-21),firstAgain=getItem(h,0x4ad),setLong=capture('setWindowLongA');setLong(firstAgain,-4,previous);const secondPrevious=getLong(getItem(h,0x4ae),-21);setLong(getItem(h,0x4ae),-4,secondPrevious);
  return close(h,1);
 }
 function initialize(h,at){
  world.global658f10=life().field178;const getItem=capture('getDlgItem'),first=getItem(h,0x4ad),setLong=capture('setWindowLongA');let previous=setLong(first,-4,NATIVE_ADOPTION_DIALOGS.edit);setLong(getItem(h,0x4ad),-21,previous);previous=setLong(getItem(h,0x4ae),-4,NATIVE_ADOPTION_DIALOGS.edit);setLong(getItem(h,0x4ae),-21,previous);
  call('setDlgItemTextA',h,0x4ae,shell().field240);
  const row=heap().bytes(global('global66aa00'),Math.imul(index(0),0x430)+0x310,4);world.global65941c=Number(new DataView(row.buffer,row.byteOffset,4).getInt32(0,true)===0);
  world.global658f28=(heap().bytes(info(index(0)),0x5bbb0,1)[0]?1:0)+2;load(0x1bf4,at(0x84,256));load(0x20a7,at(0x884,256));
  //sscanf("%s %s %s %s") only stores conversions that actually matched.
  const words=text(at(0x84,256)).match(/[^\t\n\v\f\r ]+/g)??[];for(let i=0;i<Math.min(words.length,4);i++)put(heap().bytes(global('global658fd0'),i*50,50),words[i]);
  world.global658f84=world.loadNativeBirthBitmap43d350===undefined?createNativeApplicationSplashBitmap(world).load(shell().field518,0x1fe,world.global6626a8):call('loadNativeBirthBitmap43d350',shell().field518,0x1fe,world.global6626a8);
  call('setFocus',getItem(h,0x4ad));call('sendMessageA',getItem(h,0x4ad),0xb1,0,-1);call('getWindowRect',h,at(0x74,16));return 1;
 }
 function paint(h,at){
  let count=0;for(let i=0;i<4;i++)if(index(i)>=0)count++;
  load(0x1bf0,at(0x84,256));load(0x20a7,at(0x884,256));
  const last=()=>life()['field'+(0x178+count*4).toString(16)],father=pointer(pointer(pointer(info(last()),0x5bbb4),4),8),mother=pointer(pointer(pointer(info(last()),0x5bbb4),0),8);
  formatNativeIntroText(at(0x584,256),at(0x884,256),bytes(mother),bytes(father));
  for(let i=0;i<4;i++)if(i===0||index(i)>=0){world.global658f28=(heap().bytes(info(index(i)),0x5bbb0,1)[0]?1:0)+2;load(0x1bf1,at(0x84,256));formatNativeIntroText(at(SEX_OFFSETS[i],256),ansi('%s'),heap().bytes(global('global658fd0'),Math.imul(world.global658f28,50),50));}
  load(0x20a8,at(0x84,256));formatNativeIntroText(at(0x384,256),ansi('%s'),at(0x84,256));load(0x1bf3,at(0x784,256));
  const ps=at(0x34,64);call('beginPaint',h,ps);const dc=()=>pointer(ps,0);
  gdi().drawBitmap(global('global658f84'),h,dc(),0x4b3,0,0);
  const draw=(font,offset,id,flags)=>{if(!nil(font))gdi().drawBirthText(font,text(at(offset,256)),h,dc(),id,flags);};
  draw(global('global659534').field0,0x584,0x4b0,0x11);
  draw(global('global659534').field4,0x384,0x4b1,9);
  draw(global('global659534').field4,0x784,0x4b2,10);
  for(let i=0;i<4;i++)if(i===0||index(i)>=0){const picture=pointer(info(index(i)),0x1404),bitmap=nil(picture)?null:pointer(picture,0);gdi().drawBitmap(bitmap,h,dc(),PICTURES[i],0,1);draw(global('global659534').field0,SEX_OFFSETS[i],SEX_CONTROLS[i],1);}
  call('endPaint',h,ps);return 1;
 }
 function* procedureTask(h,message,wp,lp){
  const memory=heap(),supplied=call('getNativeBirthDialogStackBytes',0x984);if(!(supplied instanceof Uint8Array)||supplied.length!==0x984)fail('exact0x984 automatic bytes');const raw=memory.registerStackStorage(supplied),at=(o,n)=>memory.bytes(raw,o,n);let result;
  try{if(message===0x10)result=close(h,0);else if(message===0xf)result=paint(h,at);else if(message===0x30){world.global658dfc=wp;result=0;}else if(message===0x110)result=initialize(h,at);else if(message===0x111)result=yield* command(h,wp&65535);else result=0;}
  catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(raw);throw error;}memory.releaseStackStorage(raw);return result;
 }
 async function procedureAsync(...args){const task=procedureTask(...args);let step=task.next();while(!step.done){if(step.value?.kind!=='message-box'||typeof world.resolveNativeMessageBox!=='function')fail('MessageBox continuation owner');let answer;try{answer=await world.resolveNativeMessageBox(step.value);}catch(error){step=task.throw(error);continue;}step=task.next(answer);}return step.value;}
 return{procedureTask,procedure:(...args)=>runNativeSynchronousTask(procedureTask(...args)),procedureAsync};
}
