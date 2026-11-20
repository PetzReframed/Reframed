import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserNativeSaveBoundary} from '../../web/petz/browser-native-save-boundary.js';
import {createBrowserNativePetPersistence} from '../../web/petz/browser-native-pet-persistence.js';
import {createBrowserNativeTaskDriver} from '../../web/petz/browser-native-task-driver.js';
import {createNativeShellTimer} from '../../web/petz/native-shell-timer.js';
import {initializeNativeAdoptionDialogGlobals} from '../../web/petz/native-adoption-dialogs.js';
import {initializeNativeHappyPetCertificateGlobals} from '../../web/petz/native-happy-pet-certificate.js';
import {runNativeTask} from '../../web/petz/native-runtime-continuation.js';

// The original's modal loops keep dispatching WM_TIMER 1003 (403a3e -> 404310):
// the DlgGlobals +34 countdown a dialog adds uses up the first tick, and later
// ticks run 402f30 when the dialog was opened outside it (HandleShlRequests
// 402fb0 runs after 402f30 has cleared PetzApp +10). Real message platform,
// save boundary, task driver, 404310 (native-shell-timer.js), 402fb0
// (native-application-commands.js) and 40a750 (native-happy-pet-certificate.js);
// 402f30's body is a stub keeping the original +10 guard and the +368 count.
async function fixture(){
 let clock=0,serial=0;const jobs=new Map(),events=[],commits=[],dialogs=[],boxes=[];
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const messages=createBrowserMessagePlatform(heap,{now:()=>clock,periodic:true,getCursorPosition:()=>({x:0,y:0}),schedule:(fn,ms)=>{jobs.set(++serial,{fn,at:clock+ms});return serial;},cancel:id=>jobs.delete(id)});
 // Runs the earliest due browser task, advancing the clock to it.
 const step=()=>{const [id,job]=[...jobs].sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0]??[];if(!job)return false;jobs.delete(id);clock=Math.max(clock,job.at);job.fn();return true;};
 const settle=()=>new Promise(r=>setImmediate(r));
 const app=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(0x48))).record(0,0x48);
 const shell={field518:{module:true},field540:{window:'main'},field544:null,field550:0,field368:0,field758:0x1f40,flag29:0,flagb:0,flag3e6:0},dlg={field34:0,flag28:0,flag29:0,field38:0};
 const requests=heap.hostServices.allocateNativePetConstruction(20*4);app.field20=requests;
 const request=(kind,argument)=>{const d=new DataView(heap.bytes(requests).buffer,heap.bytes(requests).byteOffset+app.field24*20,20);d.setInt32(0,kind,true);d.setInt32(8,argument,true);app.field24++;};
 const plan=new Map(); // +368 -> requests RunUpdate queues while 402f30 runs (+10 set)
 const world={...heap.hostServices,...messages.hostServices,getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>shell,getPetLifecycleGlobals:()=>dlg,getNativeTimerMessageScratch:()=>new Uint8Array(28),global66a338:{},findResource:()=>0,
  *updateNativeApplication402f30Task(a){if(a.flag10)return;a.flag10=1;shell.field368++;events.push('update '+shell.field368);for(const [kind,argument]of plan.get(shell.field368)??[])request(kind,argument);a.flag10=0;},
  playNativeAdoptionDialogSound:(_c,e)=>events.push('sound '+e),loadStringA:(_m,id,out)=>{out.set(Uint8Array.from('Notice\0',c=>c.charCodeAt(0)));return 6;},
  nativeAdoptionDialogGdi:{createFonts:()=>{events.push('fonts');return{field0:'large',field4:'small'};},destroyFonts:()=>events.push('destroyFonts')}};
 initializeNativeAdoptionDialogGlobals(world,heap);initializeNativeHappyPetCertificateGlobals(world,heap);
 let running=false;
 const boundary=createBrowserNativeSaveBoundary({container:{inert:false},messages,input:{suspend:()=>()=>{}},isRunning:()=>running,stop:()=>{timer.stop();running=false;},start:()=>{timer.start();running=true;}});
 const persistence=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[],commit:r=>new Promise((resolve,reject)=>commits.push({r,resolve,reject}))},filesystem:{mountFile:()=>{}},now:()=>1000});
 const deferred=list=>intent=>new Promise(resolve=>list.push({intent,resolve}));
 const driver=createBrowserNativeTaskDriver({messages,boundary,persistence,resolveDialog:deferred(dialogs),resolveMessageBox:deferred(boxes),handleError:error=>{throw error;},onFailure:error=>events.push('failure '+error.message)});
 world.queueNativeApplicationTask=driver.queue;
 const timer=createNativeShellTimer(world);
 shell.field544=messages.createWindow(m=>{if(m.message===0x113&&m.wParam===1003)timer.dispatch(app);});
 timer.start();running=true;
 const until=async(condition,limit=200)=>{for(let i=0;i<limit&&!condition();i++){if(!step())await settle();await settle();}assert.ok(condition(),'condition reached');};
 return{heap,messages,driver,world,app,shell,dlg,events,commits,dialogs,boxes,plan,step,settle,until,now:()=>clock};
}

test('the world keeps updating behind the Happy Pet Certificate from the second tick; request 12 runs once',async()=>{
 const f=await fixture();f.plan.set(2,[[12,2]]);
 await f.until(()=>f.dialogs.length===1);
 assert.deepEqual(f.events,['update 1','update 2','fonts','sound 18']);assert.equal(f.dialogs[0].intent.id,235);assert.equal(f.dialogs[0].intent.param,2);
 assert.equal(f.shell.field550,1);assert.equal(f.dlg.field34,1);const opened=f.now();
 // Five more timer periods with the dialog open: one consumed by the countdown, four updates.
 await f.until(()=>f.now()>=opened+250&&f.shell.field368===6);
 assert.equal(f.dlg.field34,0);assert.deepEqual(f.events.slice(4),['update 3','update 4','update 5','update 6']);assert.equal(f.app.field24,0,'request 12 is not run again');
 assert.equal(f.events.filter(e=>e==='fonts').length,1);assert.equal(f.shell.field550,1);
 f.dialogs[0].resolve(1);await f.until(()=>f.shell.field550===0);
 assert.equal(f.events.filter(e=>e==='destroyFonts').length,1);assert.equal(f.world.global659534,null);
 const before=f.shell.field368;await f.until(()=>f.shell.field368===before+2);assert.equal(f.dialogs.length,1);assert.deepEqual(f.events.filter(e=>e.startsWith('failure')),[]);
 f.messages.dispose();
});

test('ticks are 50 ms apart behind the dialog, on the timer schedule set before it opened',async()=>{
 const f=await fixture();f.plan.set(1,[[12,0]]);const times=[];
 const original=f.world.updateNativeApplication402f30Task;f.world.updateNativeApplication402f30Task=function*(a){if(!a.flag10)times.push(f.now());yield* original.call(this,a);};
 await f.until(()=>f.shell.field368===4);
 assert.deepEqual(times,[50,150,200,250],'tick 100 is the countdown');
 f.dialogs[0].resolve(0);await f.until(()=>f.shell.field550===0);f.messages.dispose();
});

test('a durable write in a native task delivers no tick; the due one follows once',async()=>{
 const f=await fixture();let request;
 f.plan.set(1,[]);await f.until(()=>f.shell.field368===1);
 const hwnd=f.messages.createWindow(()=>{request=runNativeTask((function*(){assert.equal(yield {kind:'write',name:'Pet',relativePath:'\\Adopted Petz\\Pet.pet',bytes:new Uint8Array([1])},true);return 7;})());f.driver.queue(request);});
 f.messages.hostServices.postMessageA(hwnd,0x400,0,0);await f.until(()=>f.commits.length===1);
 const at=f.shell.field368;for(let i=0;i<20;i++){if(!f.step())break;await f.settle();}assert.equal(f.shell.field368,at,'no WM_TIMER during the write');
 f.commits[0].resolve({id:1,key:'pet.pet',path:'\\Adopted Petz\\Pet.pet',stat:{ctime:1,mtime:1}});assert.equal(await f.driver.completion(request),7);
 await f.until(()=>f.shell.field368===at+1);f.messages.dispose();
});

test('a task a reentrant tick queues runs nested; the outer dialog returns only after it ends',async()=>{
 const f=await fixture();f.plan.set(1,[[12,1]]);f.plan.set(3,[[15,0]]); // 41b170 MessageBox, opened by the reentrant HandleShlRequests
 await f.until(()=>f.boxes.length===1);
 assert.equal(f.shell.field550,2);assert.equal(f.boxes[0].intent.kind,'message-box');
 const shown=f.shell.field368;await f.until(()=>f.shell.field368===shown+2,400);
 f.dialogs[0].resolve(1);for(let i=0;i<10;i++){f.step();await f.settle();}
 assert.equal(f.events.filter(e=>e==='destroyFonts').length,0,'40a750 has not returned while the nested MessageBox runs');
 f.boxes[0].resolve(1);await f.until(()=>f.shell.field550===0);
 assert.equal(f.events.filter(e=>e==='destroyFonts').length,1);assert.deepEqual(f.events.filter(e=>e.startsWith('failure')),[]);
 const after=f.shell.field368;await f.until(()=>f.shell.field368===after+1);f.messages.dispose();
});
