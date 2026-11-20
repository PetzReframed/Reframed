import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeApplicationNotice} from './native-application-notice.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';

// Taking a runaway back from the Adoption Center's Lost and Found board.
// The LargePost's pet press (ENV10001456) calls DoShellRequestReadoptPetz
// 409f40: Shell request 17 with the PetzInfo at +10, pushed through
// CommandList::Push 406280 (its +4..+c are unset stack words; zero here). The
// command pass (402fb0) runs DoReAdoptPet 40a220: MessageBoxA(NULL) with
// GetPetzString 0x20a5 ("Do you want to re-adopt me? This will be your last
// chance!") and caption 0x20a6 ("Warning!"), MB_YESNO|MB_ICONQUESTION. On Yes,
// 4db370 writes neglect (trait +10) as half the pet's runaway limit +28, adds
// 1 to +5bc6c and clears the runaway date +5bc70..+5bc7f. Nothing else: no
// save (the roster save 4da0f0 on Close game or Save Petz writes it), no board
// redraw (the open LargePost keeps the pet until it is closed; the SmallPost's
// every-20-update refresh, ENV2150, then drops it, as GetIsRunaway 4db3b0 is
// false below the limit). At +5bc6c 2 the pet never runs away again, so it is
// never on the board.
export function createNativeLostPetReadoption(world){
 const fail=n=>{throw Error(`Native lost-pet readoption requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const heap=x=>nativeRuntimeMemoryFor(x)??fail('shared PetzInfo storage');
 function request(info){ //409f40
  if(world.global6587e0===undefined)fail('global6587e0');
  const h=heap(info),row=h.registerStackStorage(new Uint8Array(20));
  try{new DataView(row.buffer,row.byteOffset,20).setInt32(0,0x11,true);h.writePointer(row,16,info);createNativeApplicationNotice(world).queue(world.global6587e0,row);}
  finally{h.releaseStackStorage(row);}
 }
 function reAdmit(info){ //4db370
  const trait=nativePetzInfoTraits(info.field9b0.field0)[7],limit=info.field28|0;
  createNativePetBiorhythmUpdate(world).traitVirtual(trait,trait.field0,0x10,((limit-(limit>>31))|0)>>1);
  const b=heap(info).bytes(info,0x5bc6c,20),d=new DataView(b.buffer,b.byteOffset,20);d.setInt32(0,(d.getInt32(0,true)+1)|0,true);b.fill(0,4);
  return 1;
 }
 function* reAdopt(info){ //40a220
  const h=heap(info),raw=h.registerStackStorage(new Uint8Array(0x200)),caption=h.bytes(raw,0,256),text=h.bytes(raw,256,256);
  const load=(id,out)=>world.loadNativeShellString441950===undefined?createNativeLoadStringA(world).loadStringA(call('getShlGlobals').field518,id,out,256):call('loadNativeShellString441950',call('getShlGlobals').field518,id,out,256);
  try{
   load(0x20a5,text);load(0x20a6,caption);
   const answer=yield Object.freeze({kind:'message-box',parent:0,message:text.slice(0,text.indexOf(0)+1),title:caption.slice(0,caption.indexOf(0)+1),flags:0x24});
   return answer===6&&reAdmit(info)!==0;
  }finally{h.releaseStackStorage(raw);}
 }
 return{request,reAdmit,reAdopt};
}
