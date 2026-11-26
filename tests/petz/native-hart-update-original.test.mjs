import test from 'node:test';
import assert from 'node:assert/strict';
import {productionStackNames} from './native-production-stack-names.mjs';
import {runSavedPetWorldOriginal,createNativeShellMessageWindow} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativeApplicationUpdate} from '../../web/petz/native-application-update.js';
import {createNativePetDestruction} from '../../web/petz/native-pet-destruction.js';
import {createBrowserCheatPets} from '../../web/petz/browser-cheat-pets.js';
import {castNativeStartupArea} from '../../web/petz/native-pet-startup-world-references.js';
import {createNativeHartMating} from '../../web/petz/native-hart-mating.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';

// The built test cat pair (male primary, female companion) in the Family Room.
// The Hart announcement (Sprite_Hart, global 66ac48) stands in the room and the
// world keeps updating with it: RunClicks 4e8740, RunAlways 4a7500 and RunUpdate
// 4e8a80 every update, the 100-update counter (+3c7c) with its cursor sound at
// 85, the button once the counter is clear, and finally Enter
// (NonTestingKeyIsPressed(VK_RETURN) 441800) moves the Hart to the Crib.
// The first test makes the pair a couple with the Cheat Options' Love action and
// shows the Hart exactly as StateMate 529c90 does after a conception (Start
// 4e8c00 with the parents' names, "kitten" and their midpoint). The second,
// opt-in (PETZ_HART_UPDATE=1, long), waits for the couple to court and conceive
// on their own, so both pets are in StateMate while the Hart is shown and leave
// it once the Hart is gone. It runs as the natural mating observation does
// (petz/testing/breeding-and-family.md, "Built pairs and the courtship Mate
// needs"): no cheat, the game's 50 ms an update, the start-up cat deleted and the
// cursor moved every 600 updates through the application input step, so the idle
// cutoff of GoalMate::Filter (543020) never closes Mate; its window (80,000
// updates) holds three courtships, and the run ends once the Hart has gone.
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));

async function observe(context,{natural,limit}){
 let outcome=null;const stepMs=natural?50:100,cursorEvery=natural?600:0;
 // The next-day launch ages the female cat to 51: her first update earns the Happy Pet Certificate, whose notice goes
 // to the game's window.
 await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,companionPet:BUILT_PETS.femaleCat,createWindowHandle:createNativeShellMessageWindow,launchDay:{currentMilliseconds:new Date(2026,9,26,12).getTime(),previousMilliseconds:new Date(2026,9,25,12).getTime()},afterLiveTicks:async owners=>{
  const{world,heap,shell,filesystem,actor:father,companionActor:mother,petRegistry}=owners,info=mother.execution.field4b64;
  installNativeReproductionFixturePlatform(context,owners);
  for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
  for(const name of['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);
  const start=world.nextUnixTime()*1000;let elapsed=0;const now=()=>start+elapsed;
  Object.assign(world,createBrowserSystemTime({now}).hostServices,createBrowserCrtTime(heap,{now}).hostServices);world.getPettingGoalTime=()=>world.nextUnixTime();
  // The keyboard: only Enter (VK_RETURN) is ever down, and only when the test presses it.
  // The game window owns the foreground and runs on the Application thread.
  let enter=false;Object.assign(world,{getAsyncKeyState:code=>code===13&&enter?-32768:0,getForegroundWindow:()=>1,getWindowThreadProcessId:()=>7,getCurrentThreadId:()=>7});
  const written=[];
  async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12,'bounded native writes per operation');assert.equal(step.value.kind,'write');written.push(step.value.relativePath);const t=world.nextUnixTime();filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:t,ctime:t}});step=task.next(true);}return step.value;}
  if(!natural){const cheats=createBrowserCheatPets(world,{pets:petRegistry,manager:{actors:[father,mother],actorCount:2}}),rows=cheats.snapshot(),him=rows.find(r=>!r.female),her=rows.find(r=>r.female);
   assert.match(cheats.apply({action:'love',petId:him.id,partnerId:her.id}),/in love/);}
  const hart=()=>world.global66ac48,inArea=()=>{const host=hart()?.execution?.field3b64;return host!==null&&host!==undefined&&host!==0&&castNativeStartupArea(host,world)===world.global66a820;};
  const counter=()=>{const b=heap.bytes(hart(),0x3c7c,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
  // A pet can leave by the Door on its own (StateExitPetDoor 15, 5060a0) and come back out of the Case as a new actor,
  // its old one freed (petz/world/scene-travel.md), so each pet's state is read from its live actor, found by its
  // PetzInfo; null while it is in the Case.
  const m=world.global66a810,pets=[father.execution.field4b64,info];
  const petStates=()=>pets.map(pet=>heap.pointerWords(m.field4c).slice(0,m.field50).find(a=>isNativeBreedVtable(a?.execution?.field0)&&a.execution.field4b64===pet)?.execution.field3d04??null);
  if(natural){
   // Pair only: the start-up cat is deleted (PetSprite deletion with its own save) before the first observed update.
   const others=heap.pointerWords(m.field4c).slice(0,m.field50).filter(a=>isNativeBreedVtable(a?.execution?.field0)&&a!==father&&a!==mother);assert.equal(others.length,1,'one start-up pet besides the pair');
   const task=createNativePetDestruction(world).deletePetTask(others[0],1);let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12,'bounded native writes per operation');assert.equal(step.value.kind,'write');const t=world.nextUnixTime();filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:t,ctime:t}});step=task.next(true);}
   assert.throws(()=>heap.bytes(others[0]),/freed/,'the start-up pet is freed');
  }
  // The cursor, as in native-pet-natural-mating-original.test.mjs: the application input step (402f30: GetCursorPos ->
  // Shell +2f8/+2fc) before every update, the reported cursor 8 pixels right or back every `cursorEvery` updates, with
  // no button down, so the CursorSprite update (4bae10) resets its idle counter (+3cbc).
  let moveCursor=null;if(cursorEvery>0){const app={flag10:0,flag2c:0,flag2d:0,flag2e:0,flag2f:0},input=createNativeApplicationUpdate(world),x0=shell.field2f8,y0=shell.field2fc;let x=x0;
   world.getNativeApplicationInputScratch??=()=>new Uint8Array(32);world.getCursorPos=p=>{p.x=(x+shell.field2bc)|0;p.y=(y0+shell.field2c0)|0;return true;};
   world.clientToScreen??=()=>true;world.getClientRect??=(_hwnd,r)=>{r.left=r.top=0;r.right=640;r.bottom=480;return true;};world.offsetRect??=(r,dx,dy)=>{r.left+=dx;r.right+=dx;r.top+=dy;r.bottom+=dy;return true;};
   moveCursor=tick=>{x=Math.floor(tick/cursorEvery)%2===1?(x0+8)|0:x0;input.inputPrelude(app,true);assert.deepEqual([shell.field2f8,shell.field2fc],[x,y0],'cursor reaches Shell client position');};}
  const update=createNativeWorldUpdate(shell,world),stackBaseline=heap.stackDiagnostics();
  let ticks=0,shown=null,retired=null,failure=null,after=0;const counters=[],states=[];
  try{for(;ticks<limit;ticks++){
   if(!natural&&ticks===20){
    // StateMate 529c90 after a successful Mate 57f1b0: Start(point, father's and mother's names, "kitten").
    const centre=a=>[(a.execution.field140+a.execution.field148)>>1,(a.execution.field144+a.execution.field14c)>>1],[x1,y1]=centre(father),[x2,y2]=centre(mother);
    assert.equal(inArea(),false);createNativeHartMating(world).show(hart(),{field0:(x1+x2)>>1,field4:(y1+y2)>>1},text(heap.bytes(father.execution.field4b64.field5bbb4.field8)),text(heap.bytes(info.field5bbb4.field8)),'kitten');
   }
   moveCursor?.(ticks);await finish(update.updateTask());assert.deepEqual(heap.stackDiagnostics(),stackBaseline);elapsed+=stepMs;
   if(shown===null&&inArea()){shown=ticks;context.diagnostic(`Hart shown at update ${ticks}`);}
   if(shown!==null&&retired===null){counters.push(counter());states.push(petStates());if(counters.filter(c=>c===0).length===30)enter=true;}
   if(enter&&retired===null&&!inArea()){retired=ticks;enter=false;context.diagnostic(`Hart retired at update ${ticks}`);}
   if(retired!==null&&++after>=150)break;
   if(ticks%500===0)console.log('hart update progress '+JSON.stringify({ticks,shown,retired}));
  }}catch(error){failure=error;}
  const host=hart().execution.field3b64;
  outcome={ticks,shown,retired,pregnant:info.field5bb90!==null&&info.field5bb90!==0,written,failure:failure?String(failure.message).slice(0,400):null,
   counters:counters.length?{first:counters[0],at15:counters[15],last:counters.at(-1),samples:counters.length}:null,
   host:host?text(host.field32a??new Uint8Array(1)):null,mateStates:states.filter(s=>s.includes(72)).length,finalStates:petStates()};
  context.diagnostic(JSON.stringify(outcome));if(failure)context.diagnostic(failure.stack.split('\n').slice(0,25).join(' | '));
  return{commitNativeWrite:async intent=>{assert.equal(intent.kind,'write');}};
 }});
 return outcome;
}
// RunUpdate (4e8a80) counts the Hart's counter down by one from Show's 100; `first` is the first sample, taken after
// the update in which the Hart came into the room. The first test shows the Hart between two updates, so that update
// already ran its RunUpdate (99). In the second, StateMate (529c90) shows it during a pet's RunUpdate: Show appends it
// to the room's sprites after Host::RunUpdate (4c0c20) read their count, so it first counts in the next update (100).
function verify(outcome,first){
 if(!outcome)return;
 assert.equal(outcome.failure,null,'no native boundary is reached with the Hart in the world');
 assert.ok(outcome.shown!==null,'the Hart was shown');
 assert.deepEqual([outcome.counters.first,outcome.counters.at15],[first,first-15],'RunUpdate counts the Hart counter down from 100');
 assert.equal(outcome.counters.last,0);
 assert.ok(outcome.retired!==null,'Enter moved the Hart out of the current Area');
 assert.equal(outcome.host,'Crib');
}
test('the Hart shown as StateMate shows it updates in the Family Room with the courting cat pair, and Enter retires it to the Crib',async context=>{
 const outcome=await observe(context,{natural:false,limit:400});verify(outcome,99);
});
test('the courting cat pair conceives on its own, the Hart updates until Enter, and both pets leave StateMate',{skip:process.env.PETZ_HART_UPDATE!=='1'&&'set PETZ_HART_UPDATE=1 (long native simulation)'},async context=>{
 const outcome=await observe(context,{natural:true,limit:Number(process.env.PETZ_HART_UPDATE_LIMIT??80000)});verify(outcome,100);
 if(!outcome)return;assert.ok(outcome.pregnant);assert.ok(outcome.mateStates>0,'both pets were in StateMate with the Hart shown');assert.ok(!outcome.finalStates.includes(72),'the Hart leaving the room ends StateMate');
});
