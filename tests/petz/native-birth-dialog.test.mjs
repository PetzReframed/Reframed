import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeBirthDialog,initializeNativeBirthDialogGlobals,NATIVE_BIRTH_DIALOG} from '../../web/petz/native-birth-dialog.js';
import {initializeNativeAdoptionDialogGlobals,NATIVE_ADOPTION_DIALOGS} from '../../web/petz/native-adoption-dialogs.js';
import {initializeNativeErrorMessageGlobals} from '../../web/petz/native-error-message.js';
import {createNativeShellStorage,createNativeShellOptionsStorage,bindNativeShellGlobals} from '../../web/petz/native-shell-construction.js';
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),put=(b,s)=>{b.set(Uint8Array.from(s+'\0',c=>c.charCodeAt(0)));};
function fixture(count=4){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[],controls=new Map(),longs=new Map(),dc={kind:'paint-dc'},bitmap={kind:'birth-background'};
 const allocate=n=>heap.hostServices.allocateNativePetConstruction(n),string=s=>{const p=allocate(s.length+1);put(p,s);return p;},ancestry=name=>{const p=allocate(52);heap.writePointer(p,8,string(name));return p;};
 const rows=allocate(count*0x430),references=allocate(count*16),infos=[];for(let i=0;i<count;i++){put(heap.bytes(rows,i*0x430+2,256),'Old'+i);new DataView(rows.buffer,rows.byteOffset+i*0x430+0x310,4).setInt32(0,1,true);const info=allocate(0x5bc88),a=ancestry('Old'+i),picture=allocate(8);heap.bytes(info,0x5bbb0,1)[0]=i&1;heap.writePointer(a,0,ancestry('Mother'+i));heap.writePointer(a,4,ancestry('Father'+i));heap.writePointer(info,0x5bbb4,a);heap.writePointer(picture,0,{portrait:i});heap.writePointer(info,0x1404,picture);heap.writePointer(references,i*16+12,info);infos.push(info);}
 const shell={field518:{module:true},field540:{window:'main'},field550:0,flag2b:0,field240:allocate(50)},life={field178:27,field17c:0,field180:count>=2?1:-1,field184:count>=3?2:-1,field188:count>=4?3:-1};put(shell.field240,'Owner');
 const strings={0x1bf4:'Dog Cat boy girl',0x20a7:'%s and %s are proud parents',0x20a8:'Name your babies',0x1bf3:'Have fun',0x158b:'Petz5',0x1589:'Enter a name',0x15fb:''};
 const world={...heap.hostServices,getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>shell,getPetLifecycleGlobals:()=>life,getNativeShellGlobalStorage:()=>({global668a84:null}),getNativeApplicationGlobals:()=>null,global66aa00:rows,global66aa10:references,global66aa04:count,global6626a8:null,
  getNativeBirthDialogStackBytes:n=>new Uint8Array(n).fill(0xa5),getNativeErrorMessageStackBytes:n=>new Uint8Array(n),
  getDlgItem:(_h,id)=>({id}),setWindowLongA:(h,key,value)=>{const old=longs.get(h.id+'/'+key)??'original';longs.set(h.id+'/'+key,value);events.push(['setLong',h.id,key,value]);return old;},getWindowLongA:(h,key)=>longs.get(h.id+'/'+key),
  setDlgItemTextA:(_h,id,value)=>{controls.set(id,text(value));events.push(['setText',id,text(value)]);return 1;},getDlgItemTextA:(_h,id,out,n)=>{put(out,(controls.get(id)??'').slice(0,n-1));events.push(['getText',id,n]);return 1;},setFocus:h=>events.push(['focus',h.id]),sendMessageA:(h,m,w,l)=>events.push(['send',h.id,m,w,l]),getWindowRect:(_h,out)=>{events.push(['rect']);out.fill(0);return 1;},
  loadStringA:(_m,id,out,n)=>{events.push(['string',id,world.global658f28]);put(out,(strings[id]??'unused').slice(0,n-1));return 1;},loadNativeBirthBitmap43d350:(_m,id,palette)=>{events.push(['loadBitmap',id,palette]);return bitmap;},deleteObject:b=>events.push(['delete',b]),closeNativeIntroDialog401ef0:(_h,result)=>events.push(['close',result]),
  beginPaint:(_h,ps)=>{heap.writePointer(ps,0,dc);events.push(['begin']);return {wrong:'return HDC deliberately differs'};},endPaint:()=>events.push(['end']),nativeAdoptionDialogGdi:{drawBitmap:(...a)=>events.push(['bitmap',...a]),drawBirthText:(...a)=>events.push(['text',...a])},
  resolveNativeMessageBox:async intent=>{events.push(['message',intent,heap.stackDiagnostics()]);return 1;}};
 initializeNativeErrorMessageGlobals(world,heap);initializeNativeAdoptionDialogGlobals(world,heap);initializeNativeBirthDialogGlobals(world,heap);world.global659534={field0:'large',field4:'small'};
 return{heap,world,events,controls,longs,shell,life,infos,dc,bitmap,api:createNativeBirthDialog(world)};
}
test('birth dialog initializes shared buffers, only two edit subclasses, sex words and bitmap510 in native order',()=>{
 const f=fixture(),before=f.heap.diagnostics();initializeNativeBirthDialogGlobals(f.world,f.heap);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(NATIVE_BIRTH_DIALOG.address,0x411a30);
 assert.equal(f.api.procedure({},0x110,0,0),1);assert.equal(f.world.global658f10,27);assert.equal(f.world.global65941c,0);assert.equal(f.world.global658f28,2);
 assert.deepEqual(f.events.filter(e=>e[0]==='setLong').map(e=>e.slice(1,3)),[[0x4ad,-4],[0x4ad,-21],[0x4ae,-4],[0x4ae,-21]]);assert.equal(f.longs.get('1197/-4'),NATIVE_ADOPTION_DIALOGS.edit);assert.equal(f.controls.get(0x4ae),'Owner');
 assert.deepEqual([0,50,100,150].map(o=>text(f.heap.bytes(f.world.global658fd0,o,50))),['Dog','Cat','boy','girl']);assert.equal(f.world.global658f84,f.bitmap);assert.deepEqual(f.events.slice(-3).map(e=>e[0]),['focus','send','rect']);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('painting uses live last-child parent names, all portraits, exact text flags and PAINTSTRUCT HDC',()=>{
 const f=fixture();f.api.procedure({},0x110,0,0);f.events.length=0;const h={};assert.equal(f.api.procedure(h,0xf,0,0),1);
 const texts=f.events.filter(e=>e[0]==='text');assert.deepEqual(texts.map(e=>[e[2],e[5],e[6]]),[['Mother3 and Father3 are proud parents',0x4b0,17],['Name your babies',0x4b1,9],['Have fun',0x4b2,10],['boy',0x4ba,1],['girl',0x574,1],['boy',0x575,1],['girl',0x576,1]]);
 assert.ok(texts.every(e=>e[4]===f.dc));const pictures=f.events.filter(e=>e[0]==='bitmap');assert.deepEqual(pictures.map(e=>[e[4],e[5],e[6]]),[[0x4b3,0,0],[0x4af,0,1],[0x56e,0,1],[0x56f,0,1],[0x570,0,1]]);assert.ok(pictures.every(e=>e[3]===f.dc));assert.equal(f.events.at(-1)[0],'end');assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('single-child painting omits absent portraits and retains unmatched sscanf fields',()=>{
 const f=fixture(1);put(f.heap.bytes(f.world.global658fd0,150,50),'retained');const load=f.world.loadStringA;f.world.loadStringA=(m,id,out,n)=>{if(id===0x1bf4){put(out,'one two boy');return 1;}return load(m,id,out,n);};f.api.procedure({},0x110,0,0);assert.equal(text(f.heap.bytes(f.world.global658fd0,150,50)),'retained');f.events.length=0;f.api.procedure({},0xf,0,0);assert.equal(f.events.filter(e=>e[0]==='bitmap').length,2);assert.equal(f.events.filter(e=>e[0]==='text').length,4);
});
test('OK captures its text import, trims all names, filters live owner, restores two procedures and closes',()=>{
 const f=fixture();f.api.procedure({},0x110,0,0);for(const[id,name]of[[0x4ad,'New0  '],[0x571,'New1'],[0x572,'New2'],[0x573,'New3'],[0x4ae,'Ow/ner  ']])f.controls.set(id,name);f.events.length=0;const get=f.world.getDlgItemTextA;f.world.getDlgItemTextA=(...a)=>{f.world.getDlgItemTextA=()=>assert.fail('native captured text import must remain live');return get(...a);};assert.equal(f.api.procedure({},0x111,1,0),1);
 assert.deepEqual(f.events.filter(e=>e[0]==='getText').map(e=>e.slice(1)),[[0x4ad,256],[0x571,256],[0x572,256],[0x573,256],[0x4ae,50]]);assert.equal(text(f.world.global658e10),'New0');assert.equal(text(f.shell.field240),'Owner');assert.deepEqual(f.events.filter(e=>e[0]==='setLong').map(e=>e.slice(1,3)),[[0x4ad,-4],[0x4ae,-4]]);assert.deepEqual(f.events.slice(-2),[['delete',f.bitmap],['close',1]]);assert.equal(f.world.global658f84,null);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('invalid later name suspends with the real automatic frame and focuses exactly that edit after native message',async()=>{
 const f=fixture(2);f.api.procedure({},0x110,0,0);f.controls.set(0x4ad,'Fresh');f.controls.set(0x571,'Old0');f.controls.set(0x4ae,'ChangedOwner');f.events.length=0;assert.equal(await f.api.procedureAsync({},0x111,1,0),1);assert.equal(f.world.global6696c4,0x1d);assert.equal(text(f.shell.field240),'ChangedOwner');assert.equal(f.world.global658f84,f.bitmap);assert.ok(!f.events.some(e=>e[0]==='close'));assert.deepEqual(f.events.slice(-2).map(e=>e.slice(0,2)),[['focus',0x571],['send',0x571]]);const message=f.events.find(e=>e[0]==='message');assert.equal(message[2].frames,2);assert.ok(message[2].bytes>0x984);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('empty sanitized owner rejects after names; cancel leaves native edit subclasses and deletes bitmap once',async()=>{
 const f=fixture(1);f.api.procedure({},0x110,0,0);f.controls.set(0x4ad,'New');f.controls.set(0x4ae,'/?   ');f.events.length=0;await f.api.procedureAsync({},0x111,1,0);assert.equal(f.world.global6696c4,0x1c);assert.equal(text(f.shell.field240),'');assert.deepEqual(f.events.at(-2),['focus',0x4ae]);f.events.length=0;assert.equal(f.api.procedure({},0x111,2,0),1);assert.equal(f.longs.get('1197/-4'),NATIVE_ADOPTION_DIALOGS.edit);assert.deepEqual(f.events,[['delete',f.bitmap],['close',0]]);assert.equal(f.api.procedure({},0x10,0,0),1);assert.equal(f.events.filter(e=>e[0]==='delete').length,1);
});
test('native failure retires the automatic frame while a contract failure retains its reached prefix',()=>{
 for(const native of[true,false]){const f=fixture(),error=Error('delete bitmap');if(native)error.nativeCode=7;f.world.global658f84=f.bitmap;f.world.deleteObject=()=>{throw error;};assert.throws(()=>f.api.procedure({},0x10,0,0),e=>e===error);assert.equal(f.world.global658f84,f.bitmap);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}
});
test('WM_SETFONT stores its captured value and unknown messages perform no dialog work',()=>{const f=fixture(),font={};assert.equal(f.api.procedure({},0x30,font,0),0);assert.equal(f.world.global658dfc,font);assert.equal(f.api.procedure({},0x499,0,0),0);assert.deepEqual(f.events,[]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('actual shared Shell and CDlgGlobals owners require no direct global alias and preserve the50-byte owner bound',()=>{
 const f=fixture(1),shell=createNativeShellStorage(f.world.allocateNativePetConstruction(0x764)),options=createNativeShellOptionsStorage(f.world.allocateNativePetConstruction(0x18c));shell.field518=f.shell.field518;shell.field540=f.shell.field540;put(shell.field240,'SharedOwner');for(const key of['field178','field17c','field180','field184','field188'])options[key]=f.life[key];bindNativeShellGlobals(f.world,{global668a80:shell,global668a84:null,global668a88:options});assert.equal(f.world.global668a88,undefined);f.heap.bytes(shell,0x272,2).fill(0x7b);
 f.api.procedure({},0x110,0,0);f.controls.set(0x4ad,'Named');f.controls.set(0x4ae,'x'.repeat(60));assert.equal(f.api.procedure({},0x111,1,0),1);assert.equal(text(shell.field240),'x'.repeat(49));assert.deepEqual(f.heap.bytes(shell,0x272,2),Uint8Array.of(0x7b,0x7b));assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('native null font branches skip all text while still drawing background and child pictures',()=>{const f=fixture(1);f.api.procedure({},0x110,0,0);f.world.global659534={field0:null,field4:0};f.events.length=0;f.api.procedure({},0xf,0,0);assert.equal(f.events.filter(e=>e[0]==='text').length,0);assert.equal(f.events.filter(e=>e[0]==='bitmap').length,2);});
