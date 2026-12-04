import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAdoptionDialogs} from './native-adoption-dialogs.js';
import {createNativeIntroDialog,formatNativeIntroText} from './native-intro-dialog.js';
import {createNativeApplicationSplashBitmap} from './native-application-splash-bitmap.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';

// The Happy Pet Certificate. PetSprite::RunUpdate 4d2eaa..4d2f12 posts
// 0x865/0x84a50000 (or queues CommandList request 12) with the pet's adopted
// index; both reach 40a750..40a884 (309 bytes), which opens dialog 235 with
// procedure 40a480..40a746. Byte hashes: tests/petz/test_native_happy_pet_certificate.py.
export const NATIVE_HAPPY_PET_CERTIFICATE_DIALOG=Object.freeze({address:0x40a480});
const initialized=new WeakSet();
// 65897c dialog font, 659098 adopted index, 6590c4 certificate HBITMAP and the
// 256-byte text 65898c are used by 40a480 alone.
export function initializeNativeHappyPetCertificateGlobals(world,heap){
 if(initialized.has(world))return;
 if(world.global65898c===undefined)world.global65898c=heap.registerStaticStorage(new Uint8Array(256));
 for(const name of['global65897c','global6590c4'])if(world[name]===undefined)world[name]=null;
 if(world.global659098===undefined)world.global659098=0;
 initialized.add(world);
}

// 40a750: only while no Shell modal is open (+550). The 12-byte AdoptFonts at
// 659534 (40e6f0) has the 41b2b0 guard from 40a787 to 40a831; the normal path
// inlines the same 41b660(1) release. The dialog result is ignored.
export function createNativeHappyPetCertificateCommand(world){
 const fail=n=>{throw Error(`Native Happy Pet Certificate command requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const shell=()=>call('getShlGlobals'),options=()=>call('getPetLifecycleGlobals'),dialogs=createNativeAdoptionDialogs(world);
 const releaseFonts=()=>{const fonts=world.global659534;if(!nil(fonts)){dialogs.destroyFonts(fonts);world.global659534=null;}};
 function* runTask(index){
  if(!nil(shell().field550))return;
  // Port addition (General Options > Gameplay, "Don't show the Happy Pet Certificate"): 40a750 returns here as well, so
  // nothing of the certificate's window comes: no AdoptFonts, no Shell +550, no cursor event 0x12 (the certificate's
  // music: it stops the sounds playing, 431690, and plays birthmusic.wav, sound 64 of Sounds_Global.txt), no DlgGlobals
  // +34 countdown and no dialog 235. The pet's update has earned it as before (PetzInfo +5bc80, native-pet-update.js).
  if(world.nativeGameplay?.hideCertificate===true)return;
  let guarded=false;
  try{
   guarded=true;world.global659534=dialogs.createFonts();
   {const s=shell();s.field550=(s.field550+1)|0;}
   world.global6587ec=0;world.global6587ed=0;dialogs.cursorSound(0x12);
   {const o=options();o.field34=(o.field34+1)|0;}
   const parent=shell().field540,module=shell().field518;
   const result=yield Object.freeze({kind:'dialog',module,id:235,parent,procedure:NATIVE_HAPPY_PET_CERTIFICATE_DIALOG,param:index});
   if(!Number.isInteger(result))fail('DialogBoxParamA integer result');
   guarded=false;{const s=shell();s.field550=(s.field550-1)|0;}
   releaseFonts();
  }catch(error){if(guarded&&Number.isInteger(error?.nativeCode))releaseFonts();throw error;}
 }
 return{runTask,run:index=>runNativeSynchronousTask(runTask(index))};
}

// 40a480 with its 0x170-byte frame: WM_INITDIALOG formats string 0x20b1 with
// the adopted pet's ancestry name (+5bbb4 -> +8) into 65898c, sets it as the
// hidden control 0x52c's text and loads bitmap 237 (43d350 with palette 6626a8).
// WM_PAINT draws the bitmap in frame control 0x529 (41a0a0 mode 1) and, when the
// AdoptFonts large font exists, the text in 0x52c's rectangle with DrawTextA
// DT_CENTER|DT_WORDBREAK (its unused GetClientRect included in that presentation).
// WM_CLOSE, OK and Cancel delete the bitmap and end through CleanEndDialog 401ef0.
export function createNativeHappyPetCertificateDialog(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Happy Pet Certificate dialog requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>world[n]===undefined?fail(n):world[n],shell=()=>call('getShlGlobals'),heap=()=>call('getNativeRuntimeMemory');
 const gdi=()=>world.nativeAdoptionDialogGdi??fail('nativeAdoptionDialogGdi'),bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p;
 const text=p=>{const b=bytes(p);if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('terminated ANSI storage');return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 const load=(id,out)=>world.loadNativeShellString441950===undefined?(world.loadStringA===undefined?createNativeLoadStringA(world).loadStringA(shell().field518,id,out,256):call('loadStringA',shell().field518,id,out,256)):call('loadNativeShellString441950',shell().field518,id,out,256);
 function close(h,result){
  if(!nil(global('global6590c4'))){call('deleteObject',world.global6590c4);world.global6590c4=null;}
  if(world.closeNativeIntroDialog401ef0===undefined)createNativeIntroDialog(world,heap()).close(h,result);else call('closeNativeIntroDialog401ef0',h,result);return 1;
 }
 function initialize(h,lp,at){
  world.global659098=lp;load(0x20b1,at(0x70,256));
  const info=heap().readPointer(global('global66aa10'),Math.imul(world.global659098,16)+12),name=heap().readPointer(heap().readPointer(info,0x5bbb4),8);
  formatNativeIntroText(global('global65898c'),at(0x70,256),bytes(name));
  call('setDlgItemTextA',h,0x52c,global('global65898c'));
  world.global6590c4=world.loadNativeHappyPetCertificateBitmap43d350===undefined?createNativeApplicationSplashBitmap(world).load(shell().field518,0xed,world.global6626a8):call('loadNativeHappyPetCertificateBitmap43d350',shell().field518,0xed,world.global6626a8);
  return 1;
 }
 function paint(h,at){
  const ps=at(0x20,64);call('beginPaint',h,ps);const dc=heap().readPointer(ps,0);
  gdi().drawBitmap(global('global6590c4'),h,dc,0x529,0,1);
  const font=global('global659534').field0;if(!nil(font))gdi().drawBirthText(font,text(global('global65898c')),h,dc,0x52c,0x11);
  call('endPaint',h,ps);return 1;
 }
 function procedure(h,message,wp,lp){
  const memory=heap(),raw=memory.registerStackStorage(new Uint8Array(0x170)),at=(o,n)=>memory.bytes(raw,o,n);let result;
  try{
   if(message===0x30){world.global65897c=wp;result=0;}
   else if(message===0xf)result=paint(h,at);
   else if(message===0x10)result=close(h,0);
   else if(message===0x110)result=initialize(h,lp,at);
   else if(message===0x111&&(wp&65535)===1)result=close(h,1);
   else if(message===0x111&&(wp&65535)===2)result=close(h,0);
   else result=0;
  }catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(raw);throw error;}
  memory.releaseStackStorage(raw);return result;
 }
 return{procedure};
}
