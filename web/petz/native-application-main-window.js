import {WIDE_ROOM_WING} from './wide-room-geometry.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {NATIVE_APPLICATION_WINDOW_CLASS} from './native-application-hidden-window.js';
//479140..4791d1: copies the caller rectangle before normalizing to client
// origin, then updates the already-published display surface when present.
export function setNativeApplicationClientRectangle(world,shell,input){
 const heap=nativeRuntimeMemoryFor(shell);if(!heap||nativeRuntimeMemoryFor(input)!==heap)throw Error('Native application client rectangle requires shared storage.');const b=heap.bytes(shell),d=new DataView(b.buffer,b.byteOffset,b.length),r=heap.bytes(input,0,16),s=new DataView(r.buffer,r.byteOffset,16);
 for(const at of[0,8,4,12])d.setInt32(0x2ac+at,s.getInt32(at,true),true);const width=(d.getInt32(0x2b4,true)-d.getInt32(0x2ac,true))|0,height=(d.getInt32(0x2b8,true)-d.getInt32(0x2b0,true))|0;d.setInt32(0x2b4,width,true);d.setInt32(0x2ac,0,true);d.setInt32(0x2b8,height,true);d.setInt32(0x2b0,0,true);
 if(world.wideRoomActive?.()){d.setInt32(0x2ac,-WIDE_ROOM_WING,true);d.setInt32(0x2b4,width-WIDE_ROOM_WING,true);}
 if(world.nativeRoomClientRectangle){
  const rect=world.nativeRoomClientRectangle({left:d.getInt32(0x2ac,true),top:0,right:d.getInt32(0x2b4,true),bottom:height});
  [rect.left,rect.top,rect.right,rect.bottom].forEach((value,i)=>d.setInt32(0x2ac+i*4,value,true));
 }
 if(world.global663500===undefined)throw Error('Native application client rectangle requires global663500.');const surface=world.global663500;if(surface!==null&&surface!==0){surface.field14=width;surface.field18=height;surface.field1c=(Math.imul(Math.trunc(surface.field8/8),width)+3)&-4;surface.field20=Math.imul(surface.field18,surface.field1c);}return heap.bytes(shell,0x2ac,16);
}
//405ff0..406138. The initial visible-window style is itself hidden; later
// Application startup chooses ShowWindow. Actual HWND/menu ownership stays in
// the platform, including native NULL failure values.
export function createNativeApplicationMainWindow(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native application main window requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native application main window requires synchronous ${n}.`);return r;},shell=()=>call('getShlGlobals');
 function initialize(app){
  const heap=nativeRuntimeMemoryFor(app);if(!heap)throw Error('Native application main window requires shared Application.');const bytes=call('getNativeApplicationMainWindowStackBytes',0x248);if(!(bytes instanceof Uint8Array)||bytes.length!==0x248)throw Error('Native application main window requires actual0x248-byte stack.');const stack=heap.registerStackStorage(bytes),prefix=heap.bytes(stack,0,0x124),title=heap.bytes(stack,0x124,0x124);prefix.fill(0);prefix[0]=32;
  try{let text;if(shell().field278===1)text='Dogz 5';else text=shell().field278===0?'Catz 5':'Petz 5';title.set(Uint8Array.from(text+'\0',c=>c.charCodeAt(0)));const instance=shell().field518,menu=shell().field538,window=call('createWindowExA',0,NATIVE_APPLICATION_WINDOW_CLASS,title,0x02cf0000,0,0,375,300,null,menu,instance,null);shell().field544=window;const owner=shell(),target=shell();target.field540=owner.field544;call('setWindowLongA',shell().field544,-21,0x3acbbca3);
   const input=heap.bytes(shell(),0x29c,16),s=shell();if(world.nativeApplicationMessage479140===undefined)setNativeApplicationClientRectangle(world,s,input);else call('nativeApplicationMessage479140',s,input);
   const end=title.indexOf(0);if(end<0||end+2>prefix.length)throw Error('Native application main window requires bounded terminated title.');prefix.set(title.subarray(0,end+1),1);call('setWindowTextA',app.field3c,prefix);heap.releaseStackStorage(stack);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(stack);throw error;}
 }
 return{initialize,hostServices:{nativeApplicationInitialize405ff0:initialize,nativeApplicationMessage479140:(s,r)=>setNativeApplicationClientRectangle(world,s,r)}};
}
