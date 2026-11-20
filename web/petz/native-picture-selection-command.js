import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeFamilyRoomPictureFrame} from './native-family-room-picture-frame.js';
import {resolveNativeTaskResultTask,runNativeSynchronousTask} from './native-runtime-continuation.js';

// Complete415da0..416106, including the by-value sprite reference's EH owner.
// OPENFILENAMEA and its strings remain in the original 0x4c0 automatic frame
// while the browser commits and mounts the selected file before resumption.
export function createNativePictureSelectionCommand(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native picture selection requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const value=world[n](...args);if(value?.then)fail(`synchronous ${n}`);return value;};
 const bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p,ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 const text=p=>{if(typeof p==='string')return p.split('\0')[0];const b=bytes(p);if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('terminated ANSI text');return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 const copy=(out,p)=>{const s=text(p);if(s.length>=out.length||[...s].some(c=>c.charCodeAt(0)>255))fail('bounded ANSI destination');out.set(ansi(s));return out;};
 const shell=()=>call('getShlGlobals'),firstByte=p=>{const b=bytes(p);return typeof b==='string'?(b.charCodeAt(0)||0):b[0];};
 const virtual=(actor,slot,...args)=>{const table=actor.execution.field0;return world.invokeNativePictureSelectionVirtual===undefined?createNativeFamilyRoomPictureFrame(world).invoke(actor,table,slot,...args):call('invokeNativePictureSelectionVirtual',actor,table,slot,...args);};
 //490480 calls the live strrchr import once;4904f0 captures it for all four
 //possible calls. Both use the original backslash/forward-slash asymmetry.
 const find=(p,c)=>{const b=bytes(p),at=text(b).lastIndexOf(String.fromCharCode(c));return at<0?null:b.subarray(at);};
 function search(){const fn=world.strrchr;if(fn===undefined)return find;if(typeof fn!=='function')fail('strrchr');return(...args)=>{const v=fn.call(world,...args);if(v?.then)fail('synchronous strrchr');return v;};}
 function basename(out,path){out[0]=0;const found=search()(path,92);return copy(out,nil(found)?path:bytes(found).subarray(1));}
 function directory(path){const last=search();for(const separator of[92,47])if(!nil(last(path,separator)))bytes(last(path,separator))[1]=0;return path;}
 function unlink(reference){const next=reference.field4;if(next!==reference){next.field8=reference.field8;reference.field8.field4=reference.field4;}}
 function* runTask(reference){
  const heap=call('getNativeRuntimeMemory'),captured=call('getNativePictureSelectionStackBytes',0x4c0);
  if(!(captured instanceof Uint8Array)||captured.length!==0x4c0)fail('exact automatic bytes');
  const raw=heap.registerStackStorage(captured),v=createNativeHeapRecordViews(heap,raw),extension=heap.bytes(raw,0,10),filter=heap.bytes(raw,0xc,50),title=heap.bytes(raw,0x8c,50),initial=heap.bytes(raw,0xc0,512),filename=heap.bytes(raw,0x2c0,512);
  try{
   const empty=bytes(world.global658824);if(!(empty instanceof Uint8Array)||empty.length<1)fail('global658824');
   filename[0]=empty[0];initial[0]=empty[0];filename.fill(0,1);initial.fill(0,1);
   title.set(ansi('Select a Picture'));title.fill(0,17);filter.set(Uint8Array.from('Picture files (*.BMP)\0*.bmp;\0\0\0',c=>c.charCodeAt(0)));filter.fill(0,31);extension.set(ansi('XXX'));extension.fill(0,4);
   if(!nil(shell().field550)){createNativeReferenceLink(world).destroy(reference,0);heap.releaseStackStorage(raw);return;}
   {const s=shell();s.field550=(s.field550+1)|0;}
   world.global6587ec=0;world.global6587ed=0;
   if(world.strncpy===undefined)extension.set(ansi('bmp').subarray(0,3));else call('strncpy',extension,ansi('bmp'),3);
   const previous=bytes(world.global659658);if(!(previous instanceof Uint8Array)||previous.length!==512)fail('512-byte global659658');
   const path=text(previous).length?previous:shell().field38;call('sprintf',initial,ansi('%s'),path);
   if(!nil(reference.fieldc)&&firstByte(virtual(reference.fieldc,0x2f0))){basename(filename,virtual(reference.fieldc,0x2f0));copy(initial,virtual(reference.fieldc,0x2f0));directory(initial);}
   heap.bytes(raw,0x40,76).fill(0);for(const offset of[4,12,28,44,48,60])v.pointers.add(0x40+offset);
   const ofn=v.record(0x40,76);ofn.field0=76;ofn.field4=shell().field540;ofn.fieldc=filter;ofn.field1c=filename;ofn.field20=512;ofn.field2c=initial;ofn.field30=title;ofn.field34=0x180e;ofn.field3c=extension;
   const options=call('getNativeApplicationGlobals');options.field34=(options.field34+1)|0;
   let accepted;
   if(world.getOpenFileNameATask!==undefined)accepted=yield* resolveNativeTaskResultTask(call('getOpenFileNameATask',ofn));
   else if(world.getOpenFileNameA!==undefined)accepted=call('getOpenFileNameA',ofn);
   else{const selected=yield Object.freeze({kind:'open-picture',initialDirectory:text(initial),initialFile:text(filename),title:text(title),filter:String.fromCharCode(...filter.subarray(0,31)),defaultExtension:text(extension),flags:ofn.field34,maxFile:ofn.field20});accepted=selected!==null;if(accepted)copy(filename,selected);}
   {const s=shell();s.field550=(s.field550-1)|0;}
   if(accepted){copy(previous,filename);directory(previous);if(!nil(reference.fieldc))virtual(reference.fieldc,0x2ec,filename,1);}
   unlink(reference);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){createNativeReferenceLink(world).destroy(reference,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{runTask,run:reference=>runNativeSynchronousTask(runTask(reference)),basename,directory};
}
