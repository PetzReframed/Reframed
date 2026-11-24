import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {registerToys} from './native-scene-travel-fixture.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {nativeAdoptionBallKind} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativePetPickupAttachment} from '../../web/petz/native-pet-pickup-attachment.js';
import {createNativePetRelativePoint} from '../../web/petz/native-pet-relative-point.js';
import {createBrowserCursorFrameHost} from '../../web/petz/native-cursor-frame.js';
import {createBrowserApplicationInputPlatform} from '../../web/petz/browser-application-input-platform.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
// The test male dog, adopted through the port's code (native-built-pet-fixture.js); no saved pet file is read.
const DOG=BUILT_PETS.maleDog;
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));

// A tug-of-war with the player's hand. A dog holds the Tennis Ball in its mouth and the player presses on it:
// HandleUserTugging (51e910) enters State 59 against the cursor, and each update its TuggeeDraw (57d030) sets the ball
// at the mouth and moves the pointer onto it (XCursor::SetCursorPosition 45f250, ClipCursor(NULL) and SetCursorPos).
// Before, the ball's +38 had no route ("Native state59 requires invokeUnknownNativeState59Virtual.") and, past it,
// no host had the cursor services ("Native cursor move requires clipCursor."). Now the page's input platform pulls
// the game's view of the pointer (browser-application-input-platform.js): the next update reads the pointer on the
// ball while the real pointer stays where the player holds it, and once the button is up and the mouse moves, the
// view rejoins the real pointer. Production values: Shell +28 is set by the Shell startup (4795c0) and by
// activation; the fixture's shell leaves it clear, which also keeps cursor frames off, so the cursor host is installed
// with stand-ins for the decoded original images. The Shell's input fields come from the input platform's view as the
// input step (402f30) computes them; tests/petz/browser-cursor-pull.test.mjs runs that step itself.
// Synthetic: the dog's pickup of the ball is called directly (+394 with its mouth ball, as State 4 pickup does at
// 4fba..), because waiting for it to pick the ball up by itself is long.
test('Family Room: a tug-of-war over the ball a dog holds pulls the game\'s pointer onto the ball',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,step,settle,s,actor,shell,context}=owners,manager=world.global66a810;
 const scene=()=>heap.pointerWords(manager.field4c).slice(0,manager.field50).filter(Boolean);
 const resources=new Map();for(let frame=0;frame<98;frame++)resources.set(frame+1000,Object.freeze({frame,groupId:frame+1000,hotspotX:4,hotspotY:2,image:{complete:true,naturalWidth:32,naturalHeight:32},url:`blob:${frame}`}));
 const client={style:{cursor:''}};Object.assign(world,createBrowserCursorFrameHost({clientElement:()=>client,resources,getMainWindow:()=>world.getShlGlobals()}));
 shell.flag28=1;
 const doc=new EventTarget();doc.defaultView=new EventTarget();const input=createBrowserApplicationInputPlatform({container:{ownerDocument:doc,clientWidth:1024,clientHeight:768,getBoundingClientRect:()=>({left:0,top:0,width:1024,height:768})}});
 const warps=[];Object.assign(world,{getCursorPos:input.hostServices.getCursorPos,clipCursor:input.hostServices.clipCursor,setCursorPos:(x,y)=>{warps.push([x,y]);return input.hostServices.setCursorPos(x,y);}});
 const origin={x:0,y:0};world.clientToScreen(shell.field540,origin);
 await registerToys(owners,['Tennis Ball']);settle(300);
 // Take the ball out of the Case with real presses, carry it beside the dog and put it in the dog's mouth.
 const kase=scene().find(a=>a.execution.field0===NATIVE_CASE_TABLES.root),c=kase.execution;
 const rows=Array.from({length:c.field3dcc},(_,i)=>text(nativeLoadInfoRows(c.field3dc8)[i].backing.subarray(0x202,0x202+260)));
 const index=rows.findIndex(name=>name.toLowerCase().endsWith('tennis ball.toy'))-Math.imul(c.field3dfc,c.field3de4);assert.ok(index>=0&&index<c.field3e10,'the Tennis Ball is a visible Case row: '+JSON.stringify(rows));
 const cell=(()=>{const b=heap.bytes(c.field3e0c,index*16,16),d=new DataView(b.buffer,b.byteOffset,16);return{x:(d.getInt32(0,true)+d.getInt32(8,true))>>1,y:(d.getInt32(4,true)+d.getInt32(12,true))>>1};})();
 step('hover',cell,{});step('take',cell,{left:true});const ball=world.global66a088.fieldc;assert.equal(nativeAdoptionBallKind(ball?.execution?.field0),'star','the press takes the Tennis Ball out of the Case');
 const r=owners.rect(),floor={x:Math.min(900,r.right+40),y:Math.min(700,(r.top+r.bottom)>>1)};
 for(let i=1;i<=8;i++)step(`carry${i}`,{x:cell.x+Math.trunc((floor.x-cell.x)*i/8),y:cell.y+Math.trunc((floor.y-cell.y)*i/8)},{left:true});
 step('drop',floor,{});assert.equal(world.global66a088.fieldc,null,'the ball is set down');
 const mouth=()=>createNativePetPickupAttachment(world).invoke(actor,s.field0,0x394,ball,s.field3cb0,0,-1,0,1,0),point=()=>createNativePetRelativePoint(world).relativePoint(actor,{},ball);
 mouth();assert.equal(s.field32fc,ball,'the dog holds the ball (+32fc)');step('held',floor,{});
 // One update of the game with the real pointer at a container point: its Shell fields as 402f30 reads them.
 let left=false;const frame=(label,real,press)=>{const e=new Event('pointermove');Object.assign(e,{clientX:real.x,clientY:real.y,pointerType:'mouse'});doc.dispatchEvent(e);if(press!==left){input.observeButton(0,press);left=press;}
  const v={};assert.equal(input.hostServices.getCursorPos(v),true);return step(label,{x:v.x-origin.x-shell.field2bc,y:v.y-origin.y-shell.field2c0},{left:press});};
 const at=p=>({x:p.field0+origin.x+shell.field2bc,y:p.field4+origin.y+shell.field2c0});
 let real=null;const frames=heap.stackDiagnostics().frames;
 for(let attempt=0;attempt<6&&actor.stateMachine.field4!==59;attempt++){
  if(s.field32fc!==ball){frame(`free${attempt}`,{x:900,y:100},false);mouth();}
  real=at(point());frame(`over${attempt}`,real,false);real=at(point());frame(`press${attempt}`,real,true);
  if(actor.stateMachine.field4!==59&&world.global66a088.fieldc===ball)frame(`let go${attempt}`,{x:real.x,y:real.y},false);
 }
 assert.equal(actor.stateMachine.field4,59,'the press starts a tug-of-war against the hand');
 // The player holds still: every update the pointer is put on the ball, and the next one reads it there.
 const pulled=[];
 for(let i=0;i<12&&actor.stateMachine.field4===59;i++){const count=warps.length;frame(`hold${i}`,real,true);if(warps.length===count)continue;
  // The ball's point after the whole update may differ by a pixel from the one TuggeeDraw saw at the pet's turn.
  const [wx,wy]=warps.at(-1),on=at(point());assert.ok(Math.abs(wx-on.x)<=2&&Math.abs(wy-on.y)<=2,`TuggeeDraw puts the pointer on the ball: ${[wx,wy]} ${[on.x,on.y]}`);
  const v={};input.hostServices.getCursorPos(v);assert.deepEqual([v.x,v.y],[wx,wy],'the game\'s view is where it was put');
  assert.deepEqual(input.cursorPull(),{x:wx-real.x,y:wy-real.y},'while the real pointer stays where the player holds it');pulled.push([wx,wy]);
  if(actor.stateMachine.field4===59){frame(`read${i}`,real,true);assert.deepEqual([shell.field2f8,shell.field2fc],[wx-origin.x-shell.field2bc,wy-origin.y-shell.field2c0],'the next update reads the pointer where it was put');}
 }
 assert.ok(warps.length>0&&pulled.length>0,'the tug pulled the pointer at least once');context.diagnostic(`real pointer ${[real.x,real.y]}; ${warps.length} pulls onto the ball: ${JSON.stringify(pulled)}`);
 // Let go: the tug ends; the view stays until the mouse moves, then rejoins the real pointer.
 for(let i=0;i<6;i++)frame(`release${i}`,real,false);
 assert.notEqual(actor.stateMachine.field4,59,'letting go ends the tug');
 for(let i=1;i<=40&&input.cursorPull();i++)frame(`move${i}`,{x:real.x+i*8,y:real.y},false);
 assert.equal(input.cursorPull(),null,'the view rejoined the real pointer');assert.deepEqual(input.pullDelta(),{x:0,y:0});
 assert.equal(heap.stackDiagnostics().frames,frames,'no automatic storage is left registered');
 input.dispose();
},{primaryPet:DOG,familyMode:2,displaySize:[1024,768]}));
