import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory,nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
import {nativePlainHeapRecord} from '../../web/petz/native-actor-storage.js';
import {initializeNativeErrorMessageGlobals} from '../../web/petz/native-error-message.js';
import {createNativeWarningMessage,NATIVE_WARNING_DIALOG} from '../../web/petz/native-warning-message.js';
const ansi=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const put=(b,s)=>{for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);b[s.length]=0;};
const STRINGS={0x1586:'Adoption Center',0x1589:'Petz: ',0x15f2:'That spot is taken (%s).'};
function fixture({timer=1,shutoff=1}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[];
 const vectorRaw=heap.hostServices.allocateNativePetConstruction(12),vector=nativePlainHeapRecord(heap,vectorRaw,0,12,[0]);vector.field0=null;vector.field4=0;vector.field8=0;
 const dlgRaw=heap.hostServices.allocateNativePetConstruction(0x200),dlg=nativePlainHeapRecord(heap,dlgRaw,0,0x200);heap.bytes(dlgRaw,0x167,1)[0]=shutoff;
 const shell={field518:{module:true},field540:{hwnd:'main'},field550:0,flag2b:0};
 const world={...heap.hostServices,getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>dlg,getNativeShellGlobalStorage:()=>({global668a84:null}),
  global6587e0:vector,global6587d0:timer,global6626a8:null,
  loadStringA:(_m,id,out,n)=>{const s=STRINGS[id]??`#${id}`;put(out,s.slice(0,n-1));return s.length;}};
 initializeNativeErrorMessageGlobals(world,heap);
 return{heap,world,shell,dlg,dlgRaw,vector,events,api:createNativeWarningMessage(world)};
}
test('401b40 inside DoWM_TIMER composes both texts and queues shell request 7 instead of a modal',()=>{
 const f=fixture(),flag=f.heap.bytes(f.dlgRaw,0x167,1);
 const task=f.api.warning(0x13,0x1586,0x1589,flag,0,0,0,0),step=task.next();
 assert.deepEqual(step,{value:-2,done:true});
 assert.equal(ansi(f.world.global6444a8),'Petz: That spot is taken (0).');assert.equal(ansi(f.world.global6448a8),'Adoption Center');
 assert.equal(f.world.global658648,flag);assert.equal(f.world.global658688,0x13);assert.equal(f.world.global6696c0,0x13);
 assert.equal(f.vector.field4,1);assert.equal(new DataView(f.heap.bytes(f.vector.field0,0,20).buffer,f.heap.bytes(f.vector.field0,0,20).byteOffset,20).getInt32(0,true),7);
 assert.equal(f.shell.field550,0);
});
test('401b40 returns -1 for a shut-off message and outside the timer yields dialog 176',()=>{
 const off=fixture({shutoff:0}),result=off.api.warning(0x13,0x1586,0x1589,off.heap.bytes(off.dlgRaw,0x167,1),0,0,0,0).next();
 assert.deepEqual(result,{value:-1,done:true});assert.equal(off.world.global6696c4,0x13);assert.equal(off.world.global6696c0,0);assert.equal(off.vector.field4,0);
 const f=fixture({timer:0}),task=f.api.warning(0x13,0x1586,0x1589,f.heap.bytes(f.dlgRaw,0x167,1),0x167,0,0,7),intent=task.next().value;
 assert.equal(intent.kind,'dialog');assert.equal(intent.id,0xb0);assert.equal(intent.procedure,NATIVE_WARNING_DIALOG);assert.equal(intent.param,0x167);
 assert.equal(f.shell.field550,1);assert.equal(f.dlg.field34,1);
 assert.deepEqual(task.next(1),{value:1,done:true});assert.equal(f.shell.field550,0);assert.equal(f.world.global6696c4,0x13);assert.equal(f.world.global6696c0,0);
});
test('request 7 (401a80) opens dialog 176 with style 0 and request 6 (4011e0) restores the deferred type',()=>{
 const f=fixture(),task=f.api.engineWarning(0);assert.equal(task.next().value.param,0);assert.equal(task.next(1).value,1);
 const g=fixture({timer:0});g.world.global658688=0x14;g.world.global6696c0=0;g.world.getNativeErrorMessageStackBytes=n=>new Uint8Array(n);
 const error=g.api.engineError(),intent=error.next().value;assert.equal(g.world.global6696c0,0x14);assert.equal(intent.kind,'message-box');
});
function dialogWorld(f,style){
 const calls=[],controls=new Map([[0x452,{w:200,h:60}]]);
 Object.assign(f.world,{getDlgItem:(_h,id)=>({id}),checkDlgButton:(_h,id,s)=>calls.push(['check',id,s]),setDlgItemTextA:(_h,id,t)=>calls.push(['text',id,ansi(f.heap.bytes(t))]),
  setWindowTextA:(h,t)=>calls.push(['title',h.id??'dialog',ansi(nativeRuntimeMemoryFor(t)?f.heap.bytes(t):t)]),showWindow:(h,c)=>calls.push(['show',h.id,c]),
  getClientRect:(h,out)=>{const d=new DataView(out.buffer,out.byteOffset,16);d.setInt32(8,controls.get(h.id).w,true);d.setInt32(12,controls.get(h.id).h,true);return 1;},
  getWindowRect:(h,out)=>{const d=new DataView(out.buffer,out.byteOffset,16);if(h.id){d.setInt32(0,h.id,true);d.setInt32(4,300,true);}else{d.setInt32(8,400,true);d.setInt32(12,250,true);}return 1;},
  screenToClient:(_h,p)=>{const d=new DataView(p.buffer,p.byteOffset,8);d.setInt32(4,d.getInt32(4,true)-100,true);return 1;},
  setWindowPos:(h,...a)=>{calls.push(['pos',h.id??'dialog',...a]);return 1;},isDlgButtonChecked:()=>f.checked??0,invalidateRect:()=>calls.push(['invalidate']),endDialog:(_h,r)=>calls.push(['end',r]),
  nativeAdoptionDialogGdi:{textHeight:(_h,font,text,width)=>{calls.push(['measure',font,text,width]);return 26;}}});
 return calls;
}
test('dialog 176 sizes its text, keeps OK for style 0 and closes up the buttons by the unused height',()=>{
 const f=fixture();f.world.warning=f.api.warning(0x13,0x1586,0x1589,f.heap.bytes(f.dlgRaw,0x167,1),0,0,0,0).next();
 const calls=dialogWorld(f,0),h={hwnd:3};
 assert.equal(f.api.procedure(h,0x30,{font:'dialog'},0),0);
 assert.equal(f.api.procedure(h,0x110,0,0),1);assert.equal(f.world.global658678,0);
 assert.deepEqual(calls.slice(0,6),[['check',0x451,0],['text',0x452,'Petz: That spot is taken (0).'],['title','dialog','Adoption Center'],['show',6,0],['show',7,0],['measure',{font:'dialog'},'Petz: That spot is taken (0).',200]]);
 const delta=60-26-4;
 assert.deepEqual(calls.filter(c=>c[0]==='pos'),[['pos',0x452,0,0,0,200,30,0x16],['pos','dialog',0,0,0,400,250-delta,0x16],
  ...[6,1,7,0x451].map(id=>['pos',id,0,id,200-delta,0,0,0x15])]);
 calls.length=0;f.checked=1;assert.equal(f.api.procedure(h,0x111,1,0),0);
 assert.equal(f.heap.bytes(f.dlgRaw,0x167,1)[0],0);assert.deepEqual(calls.at(-1),['end',1]);
 calls.length=0;assert.equal(f.api.procedure(h,0x111,0x451,0),0);assert.deepEqual(calls,[]);
 calls.length=0;f.checked=0;f.api.procedure(h,0x10,0,0);assert.deepEqual(calls.at(-1),['end',2]);assert.equal(f.heap.bytes(f.dlgRaw,0x167,1)[0],1);
});
test('dialog 176 Yes/No styles relabel the buttons and map their results like 4016ff..401736',()=>{
 for(const [style,flags,labels,yes,no,close] of [[0x167,7,['OK','Cancel'],1,2,7],[0x5,7,['OK','Cancel'],1,2,7],[0x4,1,null,6,7,7],[0x1,2,['OK','Cancel'],1,2,2]]){
  const f=fixture();f.api.warning(0x13,0x1586,0x1589,f.heap.bytes(f.dlgRaw,0x167,1),0,0,0,0).next();
  const calls=dialogWorld(f,style),h={hwnd:3};f.api.procedure(h,0x110,0,style);assert.equal(f.world.global658678,flags,`style ${style}`);
  assert.deepEqual(calls.filter(c=>c[0]==='show').map(c=>c[1]),[1]);
  assert.deepEqual(calls.filter(c=>c[0]==='title'&&c[1]!=='dialog').map(c=>c[2]),labels??[]);
  for(const [message,wp,expected] of [[0x111,6,yes],[0x111,7,no],[0x10,0,close]]){calls.length=0;f.api.procedure(h,message,wp,0);assert.deepEqual(calls.at(-1),['end',expected],`style ${style} message ${message}/${wp}`);}
 }
});
