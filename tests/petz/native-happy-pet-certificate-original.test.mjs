import test from 'node:test';
import assert from 'node:assert/strict';
import {productionStackNames} from './native-production-stack-names.mjs';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {traceWorld} from './native-cat-mouse-fixture.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeApplicationMessages} from '../../web/petz/native-application-messages.js';
import {claimNativeTaskContinuation} from '../../web/petz/native-runtime-continuation.js';
import {initializeNativeAdoptionDialogGlobals} from '../../web/petz/native-adoption-dialogs.js';
import {initializeNativeHappyPetCertificateGlobals} from '../../web/petz/native-happy-pet-certificate.js';
import {createBrowserGameplaySettings,browserGameplayWorldFlags} from '../../web/petz/browser-general-options-extension.js';

// General Options > Gameplay, "Don't show the Happy Pet Certificate" (port addition, docs petz/pets/adoption.md), in
// the game with a pet that earns the certificate. The Calico female cat of 51 (tests/petz/test-pets.js) is built through
// the port's adoption without the certificate a built pet of 50 or more carries (native-built-pet-fixture.js), so her
// first update in the Family Room takes PetSprite::RunUpdate's branch 4d2eaa..4d2f12: it sets PetzInfo +5bc80 and posts
// 0x865/0x84a50000 with her adopted index to the game's window (these worlds update outside DoDrawFrame, so the notice
// is posted, not queued). The same world is made twice, the box unticked and ticked before that update, and the posted
// notice is then handed to the window procedure's 0x865 arm, as PetzApp::DoWndProc (403590) gets it, which runs 40a750.
// - Both: the flag is set, the same notice is posted, and every live actor's bytes (pointer tokens masked) are equal
//   when it arrives, so the branch made the same writes in the same order. 40a750 draws no random number.
// - Unticked, as today: 40a750 opens dialog 235 for her index, with Shell +550 and the DlgGlobals +34 countdown raised,
//   after the certificate's music, cursor event 0x12, which asks for birthmusic.wav.
// - Ticked: no dialog, no AdoptFonts, no sound name looked up and no sound buffer touched (nothing stopped or
//   started), and Shell +550 and DlgGlobals +34 as they were.
// What the original's stop of the sounds playing changes later is not compared.
const PET={...BUILT_PETS.secondFemaleCat,certificate:false};

function messagesOf(messages){const raw=new Uint8Array(28),out=[];while(messages.hostServices.peekMessageA(raw,null,0,0,1)){const d=new DataView(raw.buffer);out.push([d.getUint32(4,true),d.getUint32(8,true),d.getUint32(12,true)]);}return out;}

async function earn(context,hidden){
 const box={};let result=null;
 try{
  await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,primaryPet:PET,
   createWindowHandle:({world,heap})=>{
    box.messages=createBrowserMessagePlatform(heap,{now:()=>123,getCursorPosition:()=>({x:0,y:0}),schedule:()=>({}),cancel:()=>{}});
    Object.assign(world,box.messages.hostServices);
    // The box as the player left it, before her first update.
    world.nativeGameplay=browserGameplayWorldFlags(createBrowserGameplaySettings({initial:{hideCertificate:hidden}}));
    return box.messages.createWindow(()=>{throw Error('No message is dispatched in the saved-pet world.');});
   },
   afterLiveTicks:async owners=>{
    const {world,heap,shell,info}=owners;
    for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
    const trace=traceWorld(world),posted=messagesOf(box.messages),notice=posted.find(m=>m[0]===0x865);
    const out={hidden,earned:info.flag5bc80&255,posted,actors:trace.actors(heap),dialogs:[],fonts:0,lookups:[],buffers:[]};
    assert.ok(notice,'her first update posts the certificate notice: '+JSON.stringify(posted));
    // The certificate's presentation: AdoptFonts (presentation only), the names of the sounds asked for and the sound
    // buffer calls (a stop or a start of any sound) while 40a750 runs.
    world.nativeAdoptionDialogGdi={createFonts:()=>{out.fonts++;return{field0:null,field4:null};},destroyFonts:()=>{}};
    initializeNativeAdoptionDialogGlobals(world,heap);initializeNativeHappyPetCertificateGlobals(world,heap);
    const names=world.getSoundName,buffers=world.invokeNativeSoundBuffer,queue=world.queueNativeApplicationTask,life=world.getPetLifecycleGlobals();
    world.getSoundName=function(actor,id){const name=names.call(this,actor,id);out.lookups.push(String(name?.value??''));return name;};
    world.invokeNativeSoundBuffer=function(receiver,table,slot,...args){out.buffers.push(slot);return buffers.call(this,receiver,table,slot,...args);};
    world.getNativeApplicationMessageStackBytes??=n=>new Uint8Array(n);
    let continuation=null;world.queueNativeApplicationTask=value=>{continuation=value;return true;};
    const app=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(0x48))).record(0,0x48);app.flag11=1;
    const before={modal:shell.field550,countdown:life.field34,draws:trace.draws()};
    try{
     assert.equal(createNativeApplicationMessages(world).dispatch(app,shell.field540,0x865,notice[1],notice[2]),0);
     if(continuation){
      const task=claimNativeTaskContinuation(continuation);
      for(let step=task.next();!step.done;step=task.next(1))out.dialogs.push({kind:step.value.kind,id:step.value.id,param:step.value.param,modal:shell.field550-before.modal,countdown:life.field34-before.countdown});
     }
    }finally{world.getSoundName=names;world.invokeNativeSoundBuffer=buffers;world.queueNativeApplicationTask=queue;}
    out.after={modal:shell.field550-before.modal,countdown:life.field34-before.countdown,draws:trace.draws()-before.draws};
    out.index=notice[2];result=out;
    return{commitNativeWrite:async intent=>{assert.equal(intent.kind,'write');}};
   }});
 }finally{box.messages?.dispose();}
 return result;
}

test('with Don\'t show the Happy Pet Certificate ticked, a pet earns it as before and neither its window nor its music comes',async context=>{
 const shown=await earn(context,false);if(!shown)return;
 const hidden=await earn(context,true);
 context.diagnostic(JSON.stringify({shown:{...shown,actors:shown.actors.count},hidden:{...hidden,actors:hidden.actors.count}}));
 for(const run of [shown,hidden]){
  assert.equal(run.earned,1,'PetzInfo +5bc80 is set');
  assert.deepEqual(run.posted.find(m=>m[0]===0x865),[0x865,0x84a50000,run.index]);
  assert.equal(run.after.draws,0,'40a750 draws no random number');assert.equal(run.after.modal,0,'Shell +550 is back where it was');
 }
 assert.deepEqual(hidden.posted,shown.posted,'the same notices');assert.deepEqual(hidden.actors,shown.actors,'the same live actors when the notice arrives');
 // Unticked: the game as it is, dialog 235 for her index after the certificate's music.
 assert.deepEqual(shown.dialogs,[{kind:'dialog',id:235,param:shown.index,modal:1,countdown:1}]);
 assert.equal(shown.fonts,1);assert.equal(shown.after.countdown,1,'the DlgGlobals +34 countdown stays raised, as the original leaves it');
 assert.ok(shown.lookups.some(name=>/birthmusic\.wav$/i.test(name)),'cursor event 0x12 asks for birthmusic.wav: '+JSON.stringify(shown.lookups));
 // Ticked: nothing of the certificate's window, its music or its stop of the sounds playing.
 assert.deepEqual([hidden.dialogs,hidden.fonts,hidden.lookups,hidden.buffers,hidden.after.countdown],[[],0,[],[],0]);
});
