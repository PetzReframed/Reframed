// What the playpen keeps of itself between visits (web/oddballz/kept-playpen.js, port addition; docs oddballz/page-and-storage.md
// "What Oddballz keeps between visits"): the light Switch, the toys left standing in the playpen and the colours the
// Dropper gave the Liqui-Food, the Locopop and the Grubz. Each visit here is the stock playpen of
// oddballz-response-sweep-fixture.mjs (Walret's egg in its crate, never taken out) bound to one modelled browser
// origin as the page binds it (app.js bindOddballzCreatureProfiles, with the page's checkpoint), so a later visit
// reads what an earlier one wrote. Toys are taken and let go with the pointer.
import test from 'node:test';
import assert from 'node:assert/strict';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';
import {sweepPlaypenScene,sweepEggPresent,sweepTreePresent} from './oddballz-response-sweep-fixture.mjs';
import {stockPlaypenClock} from './oddballz-stock-clock-fixture.mjs';
import {createOddballzWorld,updateOddballzWorld} from '../../web/oddballz/world.js';
import {createOddballzPointer} from '../../web/oddballz/input.js';
import {bindOddballzCreatureProfiles} from '../../web/oddballz/app.js';
import {openOddballzStorage,readOddballzBackupRows,replaceOddballzBackupRows,resetOddballzStorage} from '../../web/oddballz/storage.js';
import {exportOddballzBackup,restoreOddballzBackup,oddballzBackupRowValid} from '../../web/oddballz/backup.js';
import {setOddballzPhysicalHolder} from '../../web/oddballz/physical-owner.js';
import {refreshOddballzShelfFlavor,refreshOddballzShelfLollipop} from '../../web/oddballz/shelf-contents.js';
import {ODDBALLZ_KEPT_LIGHTS,ODDBALLZ_KEPT_TOYS,ODDBALLZ_KEPT_COLOURS} from '../../web/oddballz/kept-playpen.js';

const stock=!sweepTreePresent()?{skip:'Original Oddballz assets are unavailable'}:{skip:!sweepEggPresent('WALRET','WA')&&'Original Walret egg is unavailable'};
const settle=async()=>{for(let i=0;i<4;i++)await new Promise(resolve=>setTimeout(resolve,0));};
const BALL=17,MAGNET=18,POP_BOX=20,POGO=21,DROPPER=23,TUBE=24,LOCOPOP=25;
// The Shelf's slots of those toys (shelf-contents.js ids).
const SLOT={[BALL]:1,[MAGNET]:2,[POP_BOX]:4,[POGO]:5,[TUBE]:7,[LOCOPOP]:8,[DROPPER]:11};

async function visit(origin,stage={width:1280,height:757}){
 const {scene,random}=await sweepPlaypenScene({directory:'WALRET',code:'WA',edition:'RDB',seed:1});
 const win=new EventTarget(),doc=Object.assign(new EventTarget(),{visibilityState:'visible'}),writes=[];
 let w;
 const release=await bindOddballzCreatureProfiles(scene,{win,doc,openStorage:options=>openOddballzStorage({...options,indexedDB:origin.indexedDB}),
  onFailure:(key,error)=>assert.fail(key+': '+error),
  // The page's checkpoint (app.js mountOddballzPlaypen).
  checkpoint(options){w.checkpointActiveCreature(options);w.checkpointEggTray();w.checkpointShelfPosition();writes.push(w.checkpointKeptPlaypen?.());}});
 w=createOddballzWorld(scene,stage,random,{readLocalTime:stockPlaypenClock});
 const pointer=createOddballzPointer(),step=()=>updateOddballzWorld(w,pointer);
 return {w,pointer,step,release,writes,toy:type=>w.resolveSprite(type),
  // The page is left: its last checkpoint, then nothing more is written.
  async leave(){win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:false}));await settle();}};
}
function take({pointer,step},toy,x,y){
 pointer.moveTo(toy.middle.x,toy.middle.y);step();pointer.leftDown();step();
 assert.equal(toy.held,1,'the Shelf let go of toy '+toy.type);
 pointer.moveTo(x,y);step();step();
}
function put(play,toy,x,y){
 take(play,toy,x,y);play.pointer.leftUp();play.step();
 assert.deepEqual([toy.held,toy.holder],[0,null],'toy '+toy.type+' is in the playpen');
}
function pressSwitch({w,pointer,step}){
 const lights=w.lightSwitch;
 pointer.moveTo(lights.middle.x,lights.middle.y);step();pointer.leftDown();step();pointer.leftUp();step();
}
async function store(origin,rows){
 const page=await openOddballzStorage({indexedDB:origin.indexedDB});
 await page.writeToyOptions(new Map(rows));page.close();
}
const keptRows=origin=>(origin.snapshot().databases.flatMap(([,stores])=>stores.flatMap(([,rows])=>rows))).filter(row=>/^toy\/20[0-2]$/.test(row.id)).sort((a,b)=>a.id<b.id?-1:1);
const inShelf=(w,type)=>w.resolveSprite(type).holder===w.shelf&&w.publishShelfContents().home[SLOT[type]]===1;
const frameName=toy=>{const {strip,current}=toy.player;let at=current;while(!strip.frames[at].name)at--;return strip.frames[at].name;};
const events=w=>w.cat.heard.filter(([kind])=>kind==='event').map(([,id])=>id);
// What a start is made of, as far as these rows could touch it.
const look=w=>({random:w.random.state,lights:[w.lightsOn,w.lightSwitch.field7f73],colours:[w.shelf.field8267,w.shelf.field8269,...[9,10,11].map(type=>w.resolveSprite(type).field7f71)],
 list:w.list.map(owner=>[owner.type,owner.holder?.type??null,owner.shown,owner.z,{...owner.rect}]),updates:w.updates});

test('the Switch, the toys left in the playpen and the food colours are as they were left at the next start',stock,async()=>{
 const origin=memoryOrigin(),first=await visit(origin),{w}=first;
 for(let i=0;i<4;i++)first.step();
 put(first,first.toy(LOCOPOP),200,200);put(first,first.toy(BALL),420,220);put(first,first.toy(POP_BOX),220,480);put(first,first.toy(TUBE),480,470);
 // A creature's bites leave the Liqui-Food partly eaten (+7f73, of 100).
 first.toy(TUBE).field7f73=60;
 // What the Dropper stores when it colours each of them (dropper.js applyDrop): the Shelf's two colours, a Grub's flavour.
 w.shelf.field8267=3;refreshOddballzShelfFlavor(w);w.shelf.field8269=4;refreshOddballzShelfLollipop(w);w.resolveSprite(9).field7f71=5;
 pressSwitch(first);
 assert.deepEqual([w.lightsOn,w.lightSwitch.field7f73],[false,0],'the playpen is dark');
 for(let i=0;i<20;i++)first.step();
 const left=new Map([LOCOPOP,BALL,POP_BOX,TUBE].map(type=>[type,{...first.toy(type).middle}]));
 await first.leave();
 assert.deepEqual(keptRows(origin).map(row=>row.id),['toy/200','toy/201','toy/202'],'the three rows of the port');
 assert.ok(keptRows(origin).every(oddballzBackupRowValid),'rows Back Up carries');

 const next=await visit(origin),world=next.w,heard=events(world).length;
 assert.deepEqual([world.lightsOn,world.lightSwitch.field7f73,world.publishShelfContents().lights],[false,0,0],'still dark');
 for(const [type,place] of left){
  const toy=next.toy(type);
  assert.deepEqual([toy.holder,toy.shown,toy.held,toy.speed,toy.z],[null,1,0,0,0],'toy '+type+' stands in the playpen, at rest');
  // The Locopop's painted bounds are centred with halves cut toward zero: a pixel at most.
  assert.ok(Math.abs(toy.middle.x-place.x)<=(type===LOCOPOP?1:0)&&Math.abs(toy.middle.y-place.y)<=(type===LOCOPOP?1:0),'toy '+type+' is where it was left: '+JSON.stringify([toy.middle,place]));
  assert.equal(world.publishShelfContents().home[SLOT[type]],0,'and not in the Shelf as well');
 }
 assert.ok(inShelf(world,MAGNET)&&inShelf(world,POGO),'a toy that was not taken out is in the Shelf');
 const box=next.toy(POP_BOX),tube=next.toy(TUBE);
 assert.deepEqual([box.field7fc7,box.field7fd3,box.field7fd1,frameName(box)],[0,0,0,'DroppedA'],'the Pop Box is shut and silent');
 assert.deepEqual([tube.field7f73,frameName(tube)],[60,'PlayLoopC'],'the Liqui-Food is as full as it was');
 assert.deepEqual([world.shelf.field8267,tube.field7f71,world.shelf.field8269,next.toy(LOCOPOP).field7f71,world.resolveSprite(9).field7f71],[3,4,4,5,5],'the colours the Dropper gave');
 assert.equal(world.held,0);
 // The playpen runs on from there: nothing was taken out, so no creature is told of a toy and nothing moves.
 const ball={...next.toy(BALL).middle};
 for(let i=0;i<60;i++)next.step();
 assert.deepEqual(next.toy(BALL).middle,ball);
 assert.deepEqual(events(world).slice(heard).filter(id=>[67,88,109,45].includes(id)),[],'no toy was reported taken out');
 // Lit again and tidied (Cleanup), the next start is the ordinary one.
 pressSwitch(next);world.cleanupPlaypen();
 await next.leave();
 const last=await visit(origin);
 assert.equal(last.w.lightsOn,true);
 for(const type of left.keys())assert.ok(inShelf(last.w,type),'toy '+type+' is back in the Shelf');
 assert.equal(last.w.shelf.field8267,3,'the colours stay');
});

test('with nothing kept the start is the one it always was, and an untouched playpen writes none of these rows',stock,async t=>{
 // One clock for both playpens (the sliders read it).
 t.mock.method(performance,'now',()=>0);
 const origin=memoryOrigin(),fresh=await visit(origin),before=look(fresh.w);
 assert.deepEqual(before.lights,[true,1]);assert.deepEqual(before.colours,[10,7,7,11,5]);
 for(const type of [16,17,18,19,20,21,22,23,24,25])assert.equal(fresh.toy(type).holder,fresh.w.shelf,'toy '+type+' starts in the Shelf');
 // The rows a default playpen would hold change nothing of a start, draw for draw.
 const told=memoryOrigin();
 await store(told,[[ODDBALLZ_KEPT_LIGHTS,1],[ODDBALLZ_KEPT_TOYS,[]],[ODDBALLZ_KEPT_COLOURS,[10,7,7,11,5]]]);
 const same=await visit(told);
 assert.deepEqual(look(same.w),before);
 for(let i=0;i<30;i++){fresh.step();same.step();}
 assert.deepEqual(look(same.w),look(fresh.w));
 // The minute's checkpoint and the leave: nothing changed, nothing is put.
 fresh.release.checkpointNow();await settle();await fresh.leave();
 assert.deepEqual(fresh.writes,[undefined,undefined]);
 assert.deepEqual(keptRows(origin),[]);
});

test('a kept place outside the stage of the start is moved inside it, as a resize moves a toy',stock,async()=>{
 const origin=memoryOrigin(),stage={width:640,height:480};
 await store(origin,[[ODDBALLZ_KEPT_TOYS,[BALL,60,2000,0,POP_BOX,-500,-500,0]]]);
 const {w,toy,step}=await visit(origin,stage);
 for(const type of [BALL,POP_BOX]){
  const {rect,holder,offStage}=toy(type);
  assert.deepEqual([holder,offStage],[null,0]);
  assert.ok(rect.left>=0&&rect.top>=0&&rect.right<=stage.width&&rect.bottom<=stage.height&&rect.left<rect.right&&rect.top<rect.bottom,'toy '+type+' is inside the stage: '+JSON.stringify(rect));
 }
 assert.equal(toy(BALL).rect.bottom,stage.height);assert.deepEqual([toy(POP_BOX).rect.left,toy(POP_BOX).rect.top],[0,0]);
 for(let i=0;i<10;i++)step();
 assert.equal(w.held,0);
});

test('a toy in the hand or moving is kept at its place and starts at rest; a toy a creature holds starts in the Shelf',stock,async()=>{
 const origin=memoryOrigin(),first=await visit(origin),{w,pointer,step}=first;
 for(let i=0;i<4;i++)step();
 put(first,first.toy(TUBE),300,500);
 // Thrown: let go as the hand moves.
 take(first,first.toy(BALL),300,200);pointer.moveTo(330,200);pointer.leftUp();step();
 assert.ok(first.toy(BALL).speed>0,'the ball is rolling');
 put(first,first.toy(DROPPER),150,650);
 take(first,first.toy(POP_BOX),600,600);
 assert.deepEqual([first.toy(POP_BOX).held,w.held],[1,1],'the Pop Box is in the hand');
 assert.ok(first.toy(BALL).speed>0,'the ball is still rolling');
 // 1130:220e, as a creature that takes a toy holds it.
 setOddballzPhysicalHolder(first.toy(DROPPER),w.cat,w);
 const left=new Map([BALL,POP_BOX,TUBE].map(type=>[type,{...first.toy(type).middle}]));
 await first.leave();

 const next=await visit(origin);
 for(const [type,place] of left){
  const toy=next.toy(type);
  assert.deepEqual([toy.holder,toy.held,toy.heldRight,toy.speed,toy.push.speed,toy.middle],[null,0,0,0,0,place],'toy '+type);
 }
 assert.equal(next.w.held,0,'the hand holds nothing');
 assert.ok(inShelf(next.w,DROPPER),'the toy the creature held');
 for(let i=0;i<30;i++)next.step();
 assert.deepEqual(next.toy(BALL).middle,left.get(BALL),'the ball does not roll on');
});

test('the Robo Pogo starts asleep where it was left, and a toy kept over the Shelf\'s toys starts in the Shelf',stock,async()=>{
 const probe=await visit(memoryOrigin()),bounds=probe.w.publishShelfContents().toyBounds;
 const over=[Math.trunc((bounds.left+bounds.right)/2),Math.trunc((bounds.top+bounds.bottom)/2)];
 const origin=memoryOrigin();
 await store(origin,[[ODDBALLZ_KEPT_TOYS,[POGO,300,300,0,BALL,...over,0]]]);
 const {w,toy,step}=await visit(origin),pogo=toy(POGO);
 assert.deepEqual([pogo.holder,pogo.middle,pogo.field7f73,pogo.speed,frameName(pogo)],[null,{x:300,y:300},0,0,'TiredA']);
 assert.ok(inShelf(w,BALL),'letting go there puts a toy away');
 for(let i=0;i<100;i++)step();
 assert.deepEqual([pogo.middle,pogo.field7f73,pogo.speed],[{x:300,y:300},0,0],'still asleep');
});

test('rows that cannot be read as kept toys or colours leave the default start',stock,async t=>{
 t.mock.method(performance,'now',()=>0);
 const fresh=look((await visit(memoryOrigin())).w);
 for(const rows of [
  [[ODDBALLZ_KEPT_TOYS,[BALL,300,300]]],
  [[ODDBALLZ_KEPT_TOYS,[99,300,300,0,15,300,300,0,26,300,300,0]]],
  [[ODDBALLZ_KEPT_COLOURS,[3,4]]],
  [[ODDBALLZ_KEPT_COLOURS,[99,-1,0,400,-7]]],
  [[ODDBALLZ_KEPT_LIGHTS,'off']],
 ]){
  const origin=memoryOrigin();await store(origin,rows);
  assert.deepEqual(look((await visit(origin)).w),fresh,JSON.stringify(rows));
 }
 // A toy named twice stands once, at its first place.
 const origin=memoryOrigin();await store(origin,[[ODDBALLZ_KEPT_TOYS,[BALL,300,300,0,BALL,500,500,0]]]);
 assert.deepEqual((await visit(origin)).toy(BALL).middle,{x:300,y:300});
});

test('Back Up and Restore carry the three rows, and a reset clears them',stock,async()=>{
 const stores=origin=>({game:{read:()=>readOddballzBackupRows({indexedDB:origin.indexedDB}),replace:rows=>replaceOddballzBackupRows(rows,{indexedDB:origin.indexedDB})}});
 const origin=memoryOrigin(),first=await visit(origin);
 for(let i=0;i<4;i++)first.step();
 put(first,first.toy(BALL),420,220);first.w.shelf.field8269=4;refreshOddballzShelfLollipop(first.w);pressSwitch(first);
 const place={...first.toy(BALL).middle};
 // Back Up asks the playpen for its checkpoint first (backup-page.js), the game going on.
 first.release.checkpointNow();await settle();
 const made=await exportOddballzBackup(stores(origin));
 assert.ok(made.rows>=3&&made.leftOut.rows===0,JSON.stringify([made.rows,made.leftOut]));
 const other=memoryOrigin();
 await restoreOddballzBackup({...stores(other),file:made.file});
 assert.deepEqual(keptRows(other),keptRows(origin));
 const restored=await visit(other);
 assert.deepEqual([restored.w.lightsOn,restored.toy(BALL).holder,restored.toy(BALL).middle,restored.w.shelf.field8269],[false,null,place,4]);
 // Shapes a backup refuses for these rows.
 for(const row of [{id:'toy/200',value:[1]},{id:'toy/201',value:[17,1.5,2,0]},{id:'toy/202',value:{tube:3}},{id:'toy/203',value:1}])assert.equal(oddballzBackupRowValid(row),false,JSON.stringify(row));
 await first.leave();
 await resetOddballzStorage({storage:origin.storage,indexedDB:origin.indexedDB,cacheStorage:origin.cacheStorage});
 assert.deepEqual(keptRows(origin),[]);
 const after=await visit(origin);
 assert.deepEqual([after.w.lightsOn,after.toy(BALL).holder===after.w.shelf,after.w.shelf.field8269],[true,true,7]);
});
