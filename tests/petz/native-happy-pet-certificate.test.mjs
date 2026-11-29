import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {initializeNativeAdoptionDialogGlobals} from '../../web/petz/native-adoption-dialogs.js';
import {createNativeApplicationMessages} from '../../web/petz/native-application-messages.js';
import {claimNativeTaskContinuation} from '../../web/petz/native-runtime-continuation.js';
import {NATIVE_HAPPY_PET_CERTIFICATE_DIALOG,initializeNativeHappyPetCertificateGlobals,createNativeHappyPetCertificateCommand,createNativeHappyPetCertificateDialog} from '../../web/petz/native-happy-pet-certificate.js';
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),put=(b,s)=>{b.set(Uint8Array.from(s+'\0',c=>c.charCodeAt(0)));};
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[],dc={kind:'paint-dc'},bitmap={kind:'certificate'},allocate=n=>heap.hostServices.allocateNativePetConstruction(n);
 const references=allocate(3*16),infos=[];for(let i=0;i<3;i++){const info=allocate(0x5bc88),ancestry=allocate(52),name=allocate(16);put(name,'Pet'+i);heap.writePointer(ancestry,8,name);heap.writePointer(info,0x5bbb4,ancestry);heap.writePointer(references,i*16+12,info);infos.push(info);}
 const shell={field518:{module:true},field540:{window:'main'},field550:0},life={field34:4};
 const world={...heap.hostServices,getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>shell,getPetLifecycleGlobals:()=>life,global66aa10:references,global66aa04:3,global6626a8:{palette:true},global66a338:{},
  loadStringA:(_m,id,out,n)=>{events.push(['string',id]);put(out,'%s has achieved a perfect state of happiness.'.slice(0,n-1));return 1;},
  setDlgItemTextA:(_h,id,value)=>{events.push(['setText',id,text(value)]);return 1;},loadNativeHappyPetCertificateBitmap43d350:(m,id,palette)=>{events.push(['loadBitmap',m,id,palette]);return bitmap;},
  deleteObject:b=>{events.push(['delete',b]);return 1;},closeNativeIntroDialog401ef0:(_h,result)=>{events.push(['close',result]);return 1;},
  beginPaint:(_h,ps)=>{heap.writePointer(ps,0,dc);events.push(['begin']);return {wrong:'the PAINTSTRUCT HDC is used'};},endPaint:()=>{events.push(['end']);return 1;},
  playNativeAdoptionDialogSound:(_cursor,event)=>events.push(['sound',event]),
  nativeAdoptionDialogGdi:{createFonts:()=>{events.push(['fonts']);return{field0:'large',field4:'small'};},destroyFonts:f=>events.push(['destroyFonts',f]),drawBitmap:(...a)=>events.push(['bitmap',...a]),drawBirthText:(...a)=>events.push(['text',...a])}};
 initializeNativeAdoptionDialogGlobals(world,heap);initializeNativeHappyPetCertificateGlobals(world,heap);
 return{heap,world,events,shell,life,dc,bitmap,infos,command:createNativeHappyPetCertificateCommand(world),dialog:createNativeHappyPetCertificateDialog(world)};
}
test('40a750 holds the AdoptFonts guard across dialog 235 and ignores its result',()=>{
 const f=fixture(),task=f.command.runTask(2),step=task.next();
 assert.deepEqual(step.value,{kind:'dialog',module:f.shell.field518,id:235,parent:f.shell.field540,procedure:NATIVE_HAPPY_PET_CERTIFICATE_DIALOG,param:2});assert.equal(NATIVE_HAPPY_PET_CERTIFICATE_DIALOG.address,0x40a480);
 assert.deepEqual(f.events,[['fonts'],['sound',0x12]]);assert.equal(f.shell.field550,1);assert.equal(f.life.field34,5);assert.deepEqual(f.world.global659534,{field0:'large',field4:'small'});assert.equal(f.world.global6587ec,0);assert.equal(f.world.global6587ed,0);
 assert.equal(task.next(0).done,true);assert.equal(f.shell.field550,0);assert.equal(f.life.field34,5,'DlgGlobals +34 is not restored');assert.equal(f.world.global659534,null);assert.equal(f.events.at(-1)[0],'destroyFonts');
});
test('an open Shell modal skips the certificate and a native modal failure still releases the fonts',()=>{
 const f=fixture();f.shell.field550=1;assert.equal(f.command.run(0),undefined);assert.deepEqual(f.events,[]);assert.equal(f.life.field34,4);
 f.shell.field550=0;const task=f.command.runTask(0),error={nativeCode:9};task.next();assert.throws(()=>task.throw(error),e=>e===error);assert.equal(f.world.global659534,null);assert.equal(f.shell.field550,1,'no modal counter rollback');
});
// General Options > Gameplay, "Don't show the Happy Pet Certificate" (port addition, docs petz/pets/adoption.md).
test('with Don\'t show the Happy Pet Certificate ticked, 40a750 returns before the fonts, the music and dialog 235; unticked it is as before',()=>{
 const f=fixture();f.world.nativeGameplay={hideCertificate:true};
 assert.equal(f.command.run(2),undefined);assert.deepEqual(f.events,[],'no AdoptFonts and no cursor event 0x12');
 assert.deepEqual([f.shell.field550,f.life.field34,f.world.global659534,f.world.global6587ec],[0,4,null,undefined],'Shell +550 and DlgGlobals +34 untouched');
 const raw=f.heap.registerStaticStorage(new Uint8Array(0x48)),app=createNativeHeapRecordViews(f.heap,raw).record(0,0x48);app.flag11=1;let queued=0;
 f.world.getNativeApplicationMessageStackBytes=n=>new Uint8Array(n);f.world.queueNativeApplicationTask=()=>{queued++;return true;};
 assert.equal(createNativeApplicationMessages(f.world).dispatch(app,{},0x865,0x84a50000,2),0);assert.equal(queued,0,'the notice is answered at once');assert.deepEqual(f.events,[]);
 // The box is read when the notice is answered: unticked, the certificate as it is.
 f.world.nativeGameplay={hideCertificate:false};const task=f.command.runTask(2),step=task.next();
 assert.equal(step.value.id,235);assert.deepEqual(f.events,[['fonts'],['sound',0x12]]);assert.equal(f.shell.field550,1);assert.equal(task.next(1).done,true);
});
test('message 0x865/84a50000 runs 40a750 as a task with the adopted index',()=>{
 const f=fixture(),raw=f.heap.registerStaticStorage(new Uint8Array(0x48)),app=createNativeHeapRecordViews(f.heap,raw).record(0,0x48);app.flag11=1;let continuation;
 f.world.getNativeApplicationMessageStackBytes=n=>new Uint8Array(n);f.world.queueNativeApplicationTask=value=>{continuation=value;return true;};
 assert.equal(createNativeApplicationMessages(f.world).dispatch(app,{},0x865,0x84a50000,1),0);const task=claimNativeTaskContinuation(continuation),step=task.next();
 assert.equal(step.value.id,235);assert.equal(step.value.param,1);assert.equal(task.next(1).done,true);assert.equal(f.world.global659534,null);
});
test('40a480 formats string 0x20b1 with the ancestry name, loads bitmap 237 and paints both in native order',()=>{
 const f=fixture(),h={hwnd:true};assert.equal(f.dialog.procedure(h,0x30,{font:1},0),0);assert.deepEqual(f.world.global65897c,{font:1});
 f.world.global659534={field0:'large',field4:'small'};
 assert.equal(f.dialog.procedure(h,0x110,0,1),1);assert.equal(f.world.global659098,1);assert.equal(text(f.world.global65898c),'Pet1 has achieved a perfect state of happiness.');
 assert.deepEqual(f.events,[['string',0x20b1],['setText',0x52c,'Pet1 has achieved a perfect state of happiness.'],['loadBitmap',f.shell.field518,0xed,f.world.global6626a8]]);assert.equal(f.world.global6590c4,f.bitmap);
 f.events.length=0;assert.equal(f.dialog.procedure(h,0xf,0,0),1);
 assert.deepEqual(f.events,[['begin'],['bitmap',f.bitmap,h,f.dc,0x529,0,1],['text','large','Pet1 has achieved a perfect state of happiness.',h,f.dc,0x52c,0x11],['end']]);
 f.events.length=0;f.world.global659534={field0:null,field4:'small'};f.dialog.procedure(h,0xf,0,0);assert.deepEqual(f.events.map(e=>e[0]),['begin','bitmap','end']);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('OK ends with 1, Cancel and WM_CLOSE with 0, each deleting a loaded bitmap once',()=>{
 for(const [message,wp,result] of [[0x111,1,1],[0x111,0x10002,0],[0x10,0,0]]){
  const f=fixture();f.dialog.procedure({},0x110,0,0);f.events.length=0;
  assert.equal(f.dialog.procedure({},message,wp,0),1);assert.deepEqual(f.events,[['delete',f.bitmap],['close',result]]);assert.equal(f.world.global6590c4,null);
  f.events.length=0;f.dialog.procedure({},0x10,0,0);assert.deepEqual(f.events,[['close',0]]);
 }
 const f=fixture();assert.equal(f.dialog.procedure({},0x111,3,0),0);assert.equal(f.dialog.procedure({},0x200,0,0),0);assert.deepEqual(f.events,[]);
});
