import {stockPlaypenClock,stockVisitDateRows} from './oddballz-stock-clock-fixture.mjs';
//11b0:18a3/10c0:0fcf/1408(0): synthetic public-world startup and reload.
//The final Walret interaction fixture reads one egg and its required animations.
import test,{beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {hatchBaseFrameRecord} from './oddballz-hatch-materials.mjs';
import {createOddballzWorld,updateOddballzWorld,resizeOddballzWorld,drawOddballzWorld,oddballzWorldCursor} from '../../web/oddballz/world.js';
import {createOddballzPointer,sampleOddballzShell} from '../../web/oddballz/input.js';
import {bindOddballzCameraCommand,bindOddballzCreatureProfiles,bindOddballzMenubar,oddballzMenuOpen,bindOddballzPlaypenPointer,bindOddballzRestoreColors} from '../../web/oddballz/app.js';
import {menuElement,menuDocument} from './oddballz-menubar-fixture.mjs';
import {bindOddballzPhotoPreview} from '../../web/oddballz/photo-page.js';
import {openOddballzStorage} from '../../web/oddballz/storage.js';
import {readOddballzEggProfile} from '../../web/oddballz/egg-profile-import.js';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';
import {processOddballzCatEvents} from '../../web/oddballz/cat-events.js';
import {reinforceOddballzCat} from '../../web/oddballz/cat-reinforcement.js';
import {readOddballzSpeciesBrain} from '../../web/oddballz/brain.js';
import {stepOddballzEatingTarget} from '../../web/oddballz/attacking.js';
import {selectOddballzFoodTarget} from '../../web/oddballz/food-targets.js';
import {loadStockOddballzTransformResolver} from './oddballz-stock-transform-fixture.mjs';
import {hatchModvark,observeStockModvarkMischief,observeStockModvarkFlight,reachStockModvarkFlight} from './oddballz-stock-mischief-fixture.mjs';
import {createOddballzEggInfo} from '../../web/oddballz/egg-info.js';
import {exerciseStockGatheringFling} from './oddballz-stock-fling-fixture.mjs';
import {exerciseStockGathering,keepGatheringAtWalkingPace} from './oddballz-stock-gathering-fixture.mjs';
import {exerciseStockCollectionResponse} from './oddballz-stock-collection-response-fixture.mjs';
import {exerciseStockEatEverything} from './oddballz-stock-eating-fixture.mjs';
import {bindStockEggNameFixture} from './oddballz-stock-egg-name-fixture.mjs';
import {exerciseFavoriteLollipopCatch,exerciseFloorLollipop} from './oddballz-natural-lollipop-fixture.mjs';
import {exerciseChangedRetailRoster,exerciseRetailEggTray,exerciseSavedRetailTray,exerciseSuspendedRetailTray} from './oddballz-egg-tray-fixture.mjs';
import {beginStockCuriousBranch,exerciseStockCuriousBranch} from './oddballz-curious-stock-fixture.mjs';
import {exerciseLoosePopBoxSwat} from './oddballz-loose-pop-box-fixture.mjs';
import {exerciseFireContact,exercisePogoAndFireResponses,exerciseRepeatedSnow} from './oddballz-fire-contact-fixture.mjs';
import {exerciseStockCamera} from './oddballz-walret-camera-fixture.mjs';
import {openStockOddballzPictures} from './oddballz-stock-pictures-fixture.mjs';
import {installOddballzFoodStageFixture} from './oddballz-food-stage-fixture.mjs';
import {addTransformerFilmstrips,readOddballzStageContentsFixture} from './oddballz-stage-contents-fixture.mjs';
import {launchOddballzRayBullet,tickOddballzRayBullet} from '../../web/oddballz/raygun.js';
import {createOddballzShelfSound,loadOddballzShelfWaves} from '../../web/oddballz/shelf-sound.js';
import {stockSharedWaveBundle} from './oddballz-stock-wave-fixture.mjs';
import {createOddballzWaveDevice} from '../../web/oddballz/sound-wave.js';
import {takeAndReturnMetalBall,walretApproachesBall,walretRidesLooseToy} from './oddballz-ride-stage-fixture.mjs';
import {carryChargedPogoAgainstWalret,loosePogoHitsStockWalret} from './oddballz-pogo-stage-fixture.mjs';
import {emptyOddballzLnzModel,readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {reconstructOddballzAgeModel} from '../../web/oddballz/model.js';
import {ODDBALLZ_SCRIPT_TEXT,ODDBALLZ_OPCODES as OP,clearOddballzScript,decodeOddballzScript,oddballzScriptAt,playOddballzLayeredAction,pushOddballzScript,stepOddballzScript} from '../../web/oddballz/script.js';
import {createOddballzFilmstripPlayer,moveOddballzSprite,oddballzCrateRects,oddballzFunnelX,oddballzOnCrate,openOddballzFunnel,pointOddballzEgg,pushOddballzSprite,updateOddballzEgg} from '../../web/oddballz/egg.js';
import {applyOddballzBaseResponse,setOddballzGlobal,setupOddballzTargetAction,tickOddballzCat,tryOddballzRayMisfire} from '../../web/oddballz/states.js';
import {hideOddballzPhysicalOwner,setOddballzPhysicalHolder} from '../../web/oddballz/physical-owner.js';
import {readOddballzFrameTable,readOddballzPalette,oddballzColourLookup} from '../../web/oddballz/art.js';
import {readOddballzTexture} from '../../web/oddballz/texture.js';
import {copyOddballzDrawState,drawOddballzBallzFrame} from '../../web/oddballz/draw.js';
import {createOddballzSurface} from '../../web/oddballz/playpen.js';
import {paintOddballzBall,paintOddballzBodyArea,readOddballzBallzFrames,readOddballzBallzHeader} from '../../web/oddballz/ballz.js';
import {shapeOddballzFrames} from '../../web/oddballz/shape.js';
import {createOddballzRandom,createOddballzSpanTables} from '../../web/oddballz/raster.js';
import {ODDBALLZ_UPDATE_MS,oddballzCreatureDrawing,oddballzCreaturePickupRect,oddballzCreaturePickupDiameter,oddballzCreatureBallPoint,oddballzCreatureHitBall,oddballzCreaturePetRegion} from '../../web/oddballz/creature.js';
import {ejectOddballzEye} from '../../web/oddballz/food.js';
import {carry as carryToy,describeStage,eventsSince,quiet as waitUntilQuiet,release as releaseToy,still as holdStill,take as takeToy} from './oddballz-download-toys-fixture.mjs';
const long=(a,i)=>(a[i]&65535)|(a[i+1]<<16);
// The Cat's slider bank reads performance.now() (world.js: one slider tick per 17 ms). On the real clock a room
// test's sliders, and through every slider roll its random stream, depend on how fast the machine ran it. Every
// playpen made by modernEggWorld therefore runs on this clock: zero at the start of each test, 30 ms per stage
// update, the page's own rate. A test that mocks performance.now itself (hatchAtStageRate, stageRateClock) is not
// affected. ODDBALLZ_REAL_CLOCK=1 restores the real clock, to compare a visit before and after.
let stageElapsed=0;
if(!process.env.ODDBALLZ_REAL_CLOCK){
 performance.now=()=>stageElapsed;
 beforeEach(()=>{stageElapsed=0;});
}
function fixture({hatching=true,scene:given,eggs=[],random:source,actions=1,scriptFrames=[0],readLocalTime=stockPlaypenClock}={}){
 const events=[],base={left:0,top:0,right:200,bottom:100,width:200,height:100},small={left:0,top:0,right:8,bottom:8,width:8,height:8};
 const scene=given??{shelf:{named:n=>n==='ShlfA'?base:small},eggs};
 if(!given&&hatching){
  const pool=[scriptFrames.length+3,OP.startPos,...scriptFrames,OP.endPos];
  const label=new TextEncoder().encode(ODDBALLZ_SCRIPT_TEXT),bytes=new Uint8Array(label.length+1+8+16*actions+4+2*pool.length),v=new DataView(bytes.buffer);
  bytes.set(label);let at=label.length+1;const word=n=>{v.setInt16(at,n,true);at+=2;};
  for(const n of [2,1,0,actions])word(n);
  for(let i=0;i<actions;i++){for(const n of [1,1,1,0,0,0])word(n);v.setUint32(at,0,true);at+=4;}
  v.setUint32(at,pool.length,true);at+=4;for(const n of pool)word(n);
  const model=readOddballzLnzModel(new TextEncoder().encode('[Default Scales]\n103\n135\n[Head Rotation Limits]\n-31 , 42\n[Head Tilt Limits]\n-21 , 32\n\0'));
  const animation=new Uint8Array(29),a=new DataView(animation.buffer);a.setUint32(0,29,true);a.setUint16(4,11,true);a.setInt16(21,20,true);a.setInt16(23,-10,true);
  Object.assign(scene,{header:{balls:1,frames:1,sizes:Int16Array.of(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)},
   animations:n=>{assert.equal(n,0);events.push('animation');return animation;},standFrame:0,drawing:{},
   creatures:new Map([['0',{name:'tiny',model,scripts:bytes,textures:[]} ]])});
 }
 const random=source??{next(){events.push('rng');return 100;}},w=createOddballzWorld(scene,{width:640,height:480},random,{readLocalTime});
 return{w,events,scene,draws:()=>events.filter(e=>e==='rng').length};
}
test('the playpen Shelf receives the inherited swat impulse on its own physical fields',()=>{
 const {w}=fixture({hatching:false}),shelf=w.resolveSprite(1);
 assert.equal(shelf,w.shelf);assert.equal(w.egg.holder,shelf);
 assert.deepEqual([shelf.speed,shelf.angle,shelf.fraction,shelf.friction,shelf.spread,shelf.field7f45],[0,0,{x:0,y:0},0.5,0,0]);
 shelf.fraction.x=0.25;shelf.fraction.y=0.75;
 pushOddballzSprite(shelf,-3,4);
 assert.deepEqual([shelf.speed,shelf.angle,shelf.fraction],[5,Math.atan2(4,-3),{x:0,y:0.75}]);
 assert.deepEqual(w.egg.fraction,{x:0,y:0});
});

test('a swatted Shelf slides on subsequent playpen updates, closes its funnel and carries its egg crate',()=>{
 const {w}=fixture({hatching:false}),p=createOddballzPointer(),shelf=w.shelf;
 const start={...w.place},eggLeft=w.egg.rect.left;
 openOddballzFunnel(w,1);w.crate.funnelBusy=1;
 pushOddballzSprite(shelf,16,0);shelf.field7e39=1;
 for(const [speed,dx,edge] of [[8,8,1],[4,12,0],[2,14,0],[1,15,0]]){
  updateOddballzWorld(w,p);
  assert.deepEqual([shelf.speed,shelf.field7e39,shelf.field7e47],[speed,0,edge]);
  assert.deepEqual(w.place,{x:start.x+dx,y:start.y});assert.equal(shelf.rect.left,w.place.x);
  assert.equal(w.egg.rect.left,eggLeft+dx);
  assert.deepEqual([w.crate.funnel,w.crate.funnelBusy,w.funnel.holder===shelf],[0,0,true]);
 }
 assert.deepEqual(w.trace.filter(row=>row[0]==='sound'&&row[1]==='funnel closes'),[['sound','funnel closes']]);
});

test('world Brain restores only the selected egg tables across reloads and keeps one stage owner',()=>{
 const legacy=fixture(),{scene}=legacy;
 assert.equal(legacy.w.brain,null);
 scene.brainDefaults={events:new Uint8Array(3960),responses:new Uint8Array(716),groups:new Uint8Array(600)};
 scene.brainDefaults.events[7]=11;
 scene.creatures.set('B',{...scene.creatures.get('0'),name:'second'});
 const writes=[];scene.writeCreatureProfile=delta=>{if(delta.brain)writes.push(delta);};
 const {w,draws}=fixture({scene}),brain=w.brain;
 assert.equal(draws(),legacy.draws(),'fresh Brain initialization consumes no RNG');
 assert.equal(brain.events[7],11);assert.equal(brain.entries.length,302);
 w.loadCreature('0');
 brain.events[7]=17;brain.responses[8]=18;brain.groups[9]=19;
 brain.recordEvent(150,-1);brain.entries[0].id=24;brain.pendingCount=1;
 w.refreshCatAgeModel();assert.deepEqual(brain.recent[0],[150,-1]);
 assert.deepEqual([brain.entries[0].id,brain.pendingCount],[24,1]);
 w.loadCreature('B');assert.ok(w.brain===brain);
 assert.deepEqual([brain.events[7],brain.responses[8],brain.groups[9]],[11,0,0]);
 assert.deepEqual(brain.recent[0],[-1,-1]);assert.equal(brain.entries[0].id,-1);assert.equal(brain.pendingCount,0);
 brain.events[7]=88;w.loadCreature('0');
 assert.deepEqual([brain.events[7],brain.responses[8],brain.groups[9]],[17,18,19]);
 brain.recordEvent(12,1);w.loadCreature('0');
 assert.deepEqual(brain.recent[0],[12,1]);assert.equal(brain.events[7],17);
 w.loadCreature('B');assert.equal(brain.events[7],88);assert.ok(w.brain===brain);
 assert.deepEqual(writes.map(d=>[d.code,d.brain.events[7],d.values,d.tray,d.slot]),[
  ['0',17,[],undefined,undefined],['B',88,[],undefined,undefined],
  ['0',17,[],undefined,undefined],['0',17,[],undefined,undefined]
 ]);
 assert.equal(fixture({scene}).w.brain.events[7],11);assert.equal(scene.brainDefaults.events[7],11);
});

test('selected species Brain starts with authored tables and preserves only that egg’s learned changes on reopen',()=>{
 const {scene}=fixture();
 const banks=(event,response,group)=>{
  const events=new Uint8Array(3960),responses=new Uint8Array(716),groups=new Uint8Array(600);
  events[7]=event;responses[8]=response;groups[9]=group;return{events,responses,groups};
 };
 const values=brain=>[brain.events[7],brain.responses[8],brain.groups[9]];
 scene.brainDefaults=banks(1,2,3);
 const first=banks(4,5,6),second=banks(7,8,9);
 scene.creatures.set('B',{...scene.creatures.get('0'),name:'second'});
 scene.eggBrainTables=new Map([['0',{RDB:first,SDB:banks(60,61,62)}],['B',{SDB:second}]]);
 scene.creatureProfiles={learned:new Map([['0',{...banks(99,99,99),groups:new Uint8Array(2)}]])};
 const {w}=fixture({scene}),brain=w.brain;
 assert.deepEqual(values(brain),[1,2,3]);
 w.loadCreature('0');assert.deepEqual(values(brain),[4,5,6]);
 brain.events[7]=30;brain.responses[8]=31;brain.groups[9]=32;
 w.loadCreature('B');assert.deepEqual(values(brain),[7,8,9]);
 brain.events[7]=45;
 w.loadCreature('0');assert.deepEqual(values(brain),[30,31,32]);
 assert.deepEqual(values(first),[4,5,6]);assert.deepEqual(values(second),[7,8,9]);
 // A fresh page gets independent structured-cloned profile rows.
 const reopened=fixture({scene:{...scene,creatureProfiles:structuredClone(scene.creatureProfiles)}}).w;
 reopened.loadCreature('B');assert.deepEqual(values(reopened.brain),[45,8,9]);
 reopened.loadCreature('0');assert.deepEqual(values(reopened.brain),[30,31,32]);
 const malformed=fixture({scene:{...scene,creatureProfiles:undefined,
  eggBrainTables:new Map([['0',{RDB:null,SDB:first}]])}}).w;
 malformed.loadCreature('0');assert.deepEqual(values(malformed.brain),[1,2,3]);
 assert.deepEqual(values(scene.brainDefaults),[1,2,3]);
});

test('hatching world constructs one hidden body and76 controllers before the real first inEgg interpreter',()=>{
 const {w,events,draws}=fixture(),b=w.cat.being;
 assert.ok(b,'a real body exists before an egg is hatched');assert.equal(b.sprite,w.catSprite);assert.equal(b.sprite.fudgers.length,76);
 assert.equal(b.library,null);assert.equal(b.sprite.library,null);assert.equal(w.cat.shown,0);assert.equal(w.cat.holder,'egg');assert.equal(w.cat.sm.state,0x54);
 assert.deepEqual([long(b.state,7),long(b.state,0x15)],[0,30]);assert.deepEqual(b.drawn,b.state);assert.deepEqual([b.state[0x1e],b.state[0x1f]],[16,16]);
 assert.deepEqual(b.rect,b.publishedRect);assert.ok(Number.isInteger(b.middle.x));assert.equal(b.body.resolveSprite(4),w.limboSprite);assert.equal(typeof b.body.throwMotion.finish,'function');
 assert.equal(draws(),163);assert.deepEqual(events.slice(0,150),Array(150).fill('rng'));assert.equal(events.filter(e=>e==='animation').length,1);
 assert.equal(w.cat.sliders.length,15);assert.equal(w.cat.fear,w.cat.sliders[7].value);assert.equal(w.cat.age,56);assert.equal(w.cat.lastAge,56);
 assert.equal(w.shapePercentages[7],100);assert.equal(w.shapePercentages[9],100);assert.equal(w.shapePercentages[10],0);
});
test('a fresh retail start on day three consumes both startup hunger draws',()=>{
 const {draws}=fixture({readLocalTime:()=>new Date(2026,11,3,12,5)});
 assert.equal(draws(),165); // 163 on day two, plus the hunger roll and slider value.
});
test('hidden world ticks advance existing controller history without reloading geometry or scripts',()=>{
 const {w,events,draws}=fixture(),b=w.cat.being;assert.ok(b);
 const bank=b.sprite.fudgers[6],before=bank.value,owners=b.sprite.fudgers.slice(),pointer=createOddballzPointer();
 const initial=draws();
 updateOddballzWorld(w,pointer);
 assert.equal(draws()-initial,2,'first hidden tick closes the eyes and polls the egg');
 assert.deepEqual([w.cat.field9465,w.cat.field9467],[2,1]);
 updateOddballzWorld(w,pointer);
 assert.equal(draws()-initial,3,'second tick counts down the blink and polls only the egg');
 assert.deepEqual([w.cat.field9465,w.cat.field9467],[1,1]);
 assert.equal(w.cat.being,b);owners.forEach((f,i)=>assert.equal(b.sprite.fudgers[i],f));assert.notEqual(bank.value,before);
 assert.equal(b.library,null);assert.equal(events.filter(e=>e==='animation').length,1);assert.equal(w.cat.shown,0);
});
test('live Cat tick snapshots push, advances physical history and all fifteen sliders before age and pointer handling',()=>{
 const {w}=fixture(),cat=w.cat,order=[];
 cat.push.active=1;cat.field9635=40;cat.middle.x=73;
 cat.sliders.forEach((slider,i)=>{
  slider.setValue(i);slider.previous=50;const update=slider.update;
  slider.update=function(){order.push(i);assert.equal(cat.field972d,1);assert.equal(cat.push.active,0);
   assert.equal(cat.places[0].x,73);assert.equal(cat.ageTicks,0);return update.call(this);};
 });
 w.random.next=()=>0;const refreshed=[];w.refreshCatAgeModel=()=>refreshed.push([cat.lastAge,cat.ageTicks,order.length]);
 w.shell.leftDouble[0]=1;w.cursorReset=()=>{assert.equal(cat.ageTicks,1);assert.deepEqual(refreshed,[[14,1,15]]);};
 tickOddballzCat(w);
 assert.deepEqual(order,Array.from({length:15},(_,i)=>i));assert.equal(cat.field9635,0);
 assert.ok(cat.heard.some(([kind,id])=>kind==='event'&&id===84));assert.deepEqual(cat.sliders.map(s=>s.previous),Array(15).fill(50));
});
test('interrupted live slider update retains earlier history and prevents age, pointer and state handling',()=>{
 const {w}=fixture(),cat=w.cat,error=Error('fourth slider');
 cat.middle.y=48;cat.field9635=5;
 // A 100% square pulse changes 11 to 100 on every reached owner. Only a
 // changed value publishes the previous word (1038:02cc).
 cat.sliders.forEach((s,i)=>{s.configure(4,i);s.setPeriod(60);s.setShape(100);s.setValue(11);s.previous=77;});
 cat.sliders[3].update=()=>{throw error;};w.shell.leftDouble[0]=1;w.cursorReset=()=>assert.fail('pointer ran');
 assert.throws(()=>tickOddballzCat(w),e=>e===error);assert.equal(cat.places[0].y,48);
 assert.equal(cat.field9635,4);assert.equal(cat.field972d,0);assert.equal(cat.ageTicks,0);
 assert.deepEqual(cat.sliders.map(s=>s.value),[100,100,100,...Array(12).fill(11)]);
 assert.deepEqual(cat.sliders.map(s=>s.previous),[11,11,11,...Array(12).fill(77)]);
});
test('gathering memory belongs to the playpen Cat across selected egg reloads',()=>{
 const {w}=fixture(),cat=w.cat,types=cat.field9505,points=cat.field9551,visited=cat.field95e9;
 assert.deepEqual([cat.field94fb,cat.field94fd,cat.field94ff,cat.field9501],[0,0,-1,-1]);
 assert.equal(points.length,76);assert.ok(points.every(value=>value===-1));
 assert.equal(types.length,38);assert.equal(visited.length,38);
 cat.field94fd=4;types[2]=18;points[4]=62;visited[2]=1;
 w.loadCreature('0');
 assert.equal(cat.field9505,types);assert.equal(cat.field9551,points);assert.equal(cat.field95e9,visited);
 assert.deepEqual([cat.field94fd,types[2],points[4],visited[2]],[4,18,62,1]);
});

test('the hidden Cat and each selected creature start with the native hand approach',()=>{
 const {w}=fixture(),expected={target:5,action:152,repeats:2,mode:1};
 assert.deepEqual(w.cat.approach,expected);
 Object.assign(w.cat.approach,{target:24,action:404,repeats:7,mode:3});
 w.loadCreature('0');
 assert.deepEqual(w.cat.approach,expected);
});

test('1408(0) reload preserves body, model and drawn geometry owners while consuming model then library RNG',()=>{
 const {w,events}=fixture(),b=w.cat.being;assert.ok(b);
 const parent=w.scene.creatures.get('0').model,parentBefore=structuredClone(parent),model=b.model,body=b.body,state=b.state,drawn=b.drawn,rect=b.rect,middle=b.middle,banks=b.sprite.fudgers.slice();
 const drawnBefore=drawn.slice(),rectBefore={...rect},middleBefore={...middle};
 b.state[0x20]=41;b.state[0x2f]=2;w.cat.timedEmotions[0]=7;w.cat.timedEmotions[1]=99;w.shapeDefaults[7]=88;w.shapePercentages[7]=33;
 let calls=0;w.random.next=()=>{calls++;assert.equal(w.cat.timedEmotions[0],7);assert.equal(w.shapeDefaults[7],88);return 100;};events.length=0;
 w.loadCreature('0');
 assert.equal(calls,14);assert.equal(w.cat.being,b);assert.equal(b.model,model);assert.notEqual(model,parent);assert.equal(b.body,body);assert.equal(b.state,state);assert.equal(b.drawn,drawn);
 assert.equal(b.rect,rect);assert.equal(b.middle,middle);assert.deepEqual(rect,rectBefore);assert.deepEqual(middle,middleBefore);assert.deepEqual(drawn,drawnBefore);
 assert.deepEqual([long(state,7),long(state,0x15),state[0x20],state[0x2f]],[103,135,0,1]);assert.equal(b.library,b.sprite.library);assert.ok(b.library);
 banks.forEach((f,i)=>assert.equal(b.sprite.fudgers[i],f));assert.equal(w.cat.scaleBounds,model.scaleBounds);assert.equal(b.pose,null);assert.deepEqual(events,[]);
 assert.deepEqual(parent,parentBefore);assert.deepEqual(Array.from(w.cat.timedEmotions.slice(0,2)),[-1,99]);assert.equal(w.shapeDefaults[7],0);assert.equal(w.shapePercentages[7],33);
 assert.equal(w.cat.code,'0');assert.equal(w.cat.name,'tiny');
});
test('reloading the same egg rebuilds from its parent while retaining the active model and all controllers',()=>{
 const {w}=fixture();w.loadCreature('0');const b=w.cat.being,model=b.model,banks=b.sprite.fudgers.slice();
 model.scale=77;model.colours[0]=88;w.loadCreature('0');assert.equal(w.cat.being,b);assert.equal(b.model,model);assert.equal(model.scale,103);
 assert.equal(model.colours[0],w.scene.creatures.get('0').model.colours[0]);banks.forEach((f,i)=>assert.equal(b.sprite.fudgers[i],f));
});
test('independent worlds never use a shared source model as their mutable body model',()=>{
 const a=fixture(),b=fixture({scene:a.scene});a.w.loadCreature('0');b.w.loadCreature('0');
 assert.notEqual(a.w.cat.being.model,b.w.cat.being.model);assert.notEqual(a.w.cat.being.model,a.scene.creatures.get('0').model);
 a.w.cat.being.model.colours[0]=33;assert.notEqual(b.w.cat.being.model.colours[0],33);assert.notEqual(a.scene.creatures.get('0').model.colours[0],33);
});
test('a shelf-only resource bundle retains its explicit no-body boundary',()=>{
 const {w,draws}=fixture({hatching:false});assert.equal(w.cat.being,null);assert.equal(w.cat.sliders,undefined);assert.equal(w.catSprite.fudgers,undefined);assert.equal(draws(),151);assert.equal(w.canHatch('0'),false);
});
test('selected egg reuses its slider owners and its own in-session integer profile on reload',()=>{
 const {w}=fixture(),owners=w.cat.sliders.slice();
 w.shell.eggTray=1;w.shell.eggSlot=0;w.loadCreature('0');assert.equal(w.cat.age,0);
 const profile=w.catProfile,firstValue=w.cat.fear;
 profile.writeProfileInt(13,87,1,0);profile.writeProfileInt(20,22,1,0);
 w.shell.eggSlot=1;w.loadCreature('0');assert.equal(w.cat.fear,firstValue);assert.equal(w.cat.age,0);
 w.shell.eggSlot=0;w.loadCreature('0');assert.equal(w.cat.fear,87);assert.equal(w.cat.age,22);assert.equal(w.cat.lastAge,22);
 w.cat.age=23;assert.equal(w.cat.sliders[14].value,23);w.cat.sliders[7].subtract(1);assert.equal(w.cat.fear,86);
 owners.forEach((owner,i)=>assert.equal(w.cat.sliders[i],owner));
});
test('missing egg lookup leaves the current body and controller owners untouched',()=>{
 const {w}=fixture(),b=w.cat.being;assert.ok(b);const model=b.model,banks=b.sprite.fudgers.slice(),state=b.state.slice();
 assert.throws(()=>w.loadCreature('missing'),/not in the bundle/);assert.equal(w.cat.being,b);assert.equal(b.model,model);assert.deepEqual(b.state,state);
 banks.forEach((f,i)=>assert.equal(b.sprite.fudgers[i],f));
});
test('real inEgg to exitEgg transition reloads once and advances hatch ticks1 through3 with the same body',()=>{
 const {w}=fixture({actions:0x3fd,scriptFrames:Array(7).fill(0)}),b=w.cat.being;assert.ok(b);
 const banks=b.sprite.fudgers.slice();
 w.egg.code='0';w.egg.holder=null;w.egg.shown=1;w.egg.middle={x:200,y:250};w.shell.eggTray=1;w.shell.eggSlot=0;w.crate.out.push({tray:1,slot:0});
 w.egg.player=createOddballzFilmstripPlayer({frames:['WobblesA','GrabbedA','DroppedA'].map(name=>({name,flags:4,left:0,top:0,right:8,bottom:8}))});
 w.random.next=()=>0;tickOddballzCat(w);
 assert.equal(w.cat.sm.state,0x53);assert.equal(w.cat.ticks,1);assert.equal(w.cat.being,b);assert.equal(w.egg.takeable,0);assert.equal(w.cat.justHatched,1);
 w.random.next=()=>100;tickOddballzCat(w);assert.equal(w.cat.ticks,2);assert.deepEqual([long(b.state,7),long(b.state,0x15)],[3,35]);
 assert.deepEqual([w.cat.shown,w.cat.fieldb1,w.cat.fieldb3],[0,1,1],'initial incubation hid and invalidated the body');
 w.cat.fieldb1=w.cat.fieldb3=0;
 tickOddballzCat(w);assert.equal(w.cat.ticks,3);assert.equal(w.cat.shown,1);assert.equal(w.shapePercentages[7],100);assert.equal(w.shapePercentages[9],100);
 assert.deepEqual([w.cat.fieldb1,w.cat.fieldb3],[1,1],'revealing the first body pose invalidates it before emergence completes');
 tickOddballzCat(w);assert.equal(w.cat.ticks,4);assert.equal(w.shapePercentages[7],0);assert.equal(w.shapePercentages[9],0);
 assert.equal(w.cat.being,b);banks.forEach((bank,i)=>assert.equal(b.sprite.fudgers[i],bank));
 assert.deepEqual(b.publishedRect,b.rect);assert.ok(Number.isInteger(b.middle.y));
});

test('authored hatch reload clears stale animation layers from the previous egg',()=>{
 const {w}=fixture({scriptFrames:[0,0]});
 const {sprite,body}=w.cat.being;
 w.scene.creatures.set('B',{...w.scene.creatures.get('0')});
 w.loadCreature('0');
 pushOddballzScript(sprite,[OP.setReverseHeadTrack,1,0],body);
 for(let layer=0;layer<5;layer++)playOddballzLayeredAction(sprite,0,0,3,layer,body);
 stepOddballzScript(sprite,body);
 assert.equal(sprite.reverseTrack,1,'the previous egg reversed its gaze through the script interpreter');
 const status=layer=>[sprite.layers[layer].pos,sprite.layers[layer].top,sprite.layerFirst[layer],
  body.state[0x41+layer],sprite.layerRepeat[layer]];
 for(let layer=0;layer<5;layer++)assert.deepEqual(status(layer).slice(2),[0,0,3]);
 const otherLayers=[status(3),status(4)],owners=sprite.layers.slice();

 w.cat.field946b=88;
 w.loadCreature('B');
 assert.equal(w.cat.field946b,0,'the incoming egg starts with a due overlay timer');
 assert.equal(sprite.reverseTrack,0,'the incoming egg starts with forward tracking');
 for(let layer=0;layer<3;layer++)assert.deepEqual(status(layer),[0,0,-1,-1,0]);
 assert.deepEqual([status(3),status(4)],otherLayers);
 owners.forEach((owner,layer)=>assert.equal(sprite.layers[layer],owner));
});

test('authored hatch reload lets the incoming creature notice a loose Grub',()=>{
 const {w}=fixture(),{cat}=w;
 w.scene.creatures.set('B',{...w.scene.creatures.get('0')});
 w.loadCreature('0');
 const type=cat.field921d===1?10:9;
 const food=new Map([9,10,11,12,13].map(id=>[id,{
  sm:{state:id===type?2:1},field5b:1,held:0,middle:{x:30,y:30}
 }]));
 const poll=()=>selectOddballzFoodTarget({cat,stage:w.stage,resolveSprite:id=>food.get(id)},assert.fail);
 // Cue zero in exitEgg exposes the creature before it leaves the hatch action.
 cat.sm.state=0x53;cat.out=1;
 cat.field917f=1; // The previous visitor has already reacted to this Grub.
 assert.equal(poll(),0);
 w.loadCreature('B');
 cat.out=1;
 assert.equal(poll(),type);
});

test('authored hatch reload discards player events queued for the previous egg',()=>{
 const {w}=fixture(),{cat}=w;
 w.scene.creatures.set('B',{...w.scene.creatures.get('0')});
 w.loadCreature('0');
 const events=cat.events;
 w.event(15);w.event(146);
 assert.deepEqual([...events.slice(0,2)],[15,146]);

 w.loadCreature('B');
 assert.equal(cat.events,events);
 assert.deepEqual([...events],Array(10).fill(-1));
 w.event(15);
 assert.deepEqual([...events],[15,...Array(9).fill(-1)]);
});

test('authored tray egg follows a player drag and hatches its newborn at the floor drop',()=>{
 const frames=['GrabbedA','WobblesA','DroppedA'].map(name=>({name,flags:4,left:0,top:0,right:8,bottom:8}));
 const filmstrip={frames,named:name=>frames.find(frame=>frame.name===name)};
 const {w}=fixture({eggs:[{code:'0',name:'tiny',tray:1,slot:1,filmstrip}],random:createOddballzRandom(1),
  actions:0x3fd,scriptFrames:[0,0,0,0,0,OP.cueCode,0,0,0]});
 const pointer=createOddballzPointer(),tick=()=>updateOddballzWorld(w,pointer);
 const {cat,egg,crate}=w,slot=oddballzCrateRects(crate,w.place).slots[0],floor={x:160,y:180};
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);tick();
 pointer.leftDown();tick();
 assert.deepEqual([egg.code,egg.held,egg.shown,cat.shown,crate.out],['0',1,1,0,[{tray:1,slot:0}]]);
 pointer.moveTo(floor.x,floor.y);tick();tick();
 assert.deepEqual(egg.middle,floor);assert.equal(cat.inEgg,1);
 // Leave the previous visit's movement target and waypoint in the Cat.
 Object.assign(cat,{field94b5:19,field93a5:80,field93a7:90});
 pointer.leftUp();tick();
 assert.deepEqual([w.held,egg.held,egg.speed],[0,0,0]);
 assert.deepEqual(cat.heard.filter(([kind,id])=>kind==='event'&&[37,40,41].includes(id)).map(([,id])=>id),[37,40]);
 let opened=false,visibleInShell=false;
 for(let i=0;i<1500&&!cat.out;i++){
  tick();
  if(cat.sm.state===0x53){
   assert.deepEqual([cat.targetType,cat.field94b5,cat.field93a5,cat.field93a7],[0,0,320,240]);
   opened ||= frames[egg.player.current]?.name==='DroppedA';
   if(cat.shown&&egg.shown){visibleInShell=true;assert.deepEqual(egg.middle,floor);}
  }
 }
 assert.ok(opened,'the loose egg displayed its opening frame');
 assert.ok(visibleInShell,'the hatchling appeared before its shell was put away');
 assert.deepEqual([cat.code,cat.shown,cat.inEgg,cat.out,cat.age,egg.shown,egg.holder===w.shelf],['0',1,0,1,1,0,true]);
 assert.deepEqual(crate.out,[{tray:1,slot:0}]);
});
test('world resize reaches the retained body and reload applies the new head limits after owner resets',()=>{
 const {w}=fixture(),b=w.cat.being;assert.ok(b);resizeOddballzWorld(w,{width:500,height:350});assert.deepEqual(b.body.stage,{width:500,height:350});
 const seen=[];for(const i of [3,4]){const method=b.sprite.fudgers[i].setLimits;b.sprite.fudgers[i].setLimits=function(...args){seen.push([i,...args,w.shapeDefaults[7],w.cat.timedEmotions[0]]);return method.apply(this,args);};}
 w.shapeDefaults[7]=88;w.cat.timedEmotions[0]=7;w.loadCreature('0');
 assert.deepEqual(seen,[[3,-31,42,0,-1],[4,-21,32,0,-1]]);assert.equal(w.cat.being,b);assert.deepEqual(b.body.stage,{width:500,height:350});
});
test('a paired egg builds both hatch models before reading profile age, then refreshes only the active geometry',()=>{
 const {w}=fixture(),being=w.cat.being,active=being.model,entry=w.scene.creatures.get('0');
 const adult=entry.model,little=structuredClone(adult);
 adult.scale=100;little.scale=40;entry.parents={primary:adult,secondary:little};
 w.cat.age=25;w.shell.eggTray=1;w.shell.eggSlot=0;
 const loads=[],reload=being.reloadModel;
 being.reloadModel=inputs=>{loads.push([inputs.model,inputs.model.scale,w.cat.age]);reload(inputs);};
 w.loadCreature('0');
 assert.deepEqual(loads.map(([,scale,age])=>[scale,age]),[[55,25],[55,25]]);
 const saved=loads[0][0];assert.notEqual(saved,active);assert.equal(loads[1][0],active);assert.equal(w.cat.age,0);
 const library=being.library,scriptTick=being.sprite.history.slice(),rng=w.random.next;
 let draws=0;w.random.next=()=>{draws++;return rng();};
 w.refreshCatAgeModel();
 assert.equal(loads[2][0],active);assert.equal(active.scale,40);assert.equal(saved.scale,55);assert.equal(draws,1);
 assert.equal(being.library,library);assert.deepEqual(being.sprite.history,scriptTick);
 w.cat.age=100;w.refreshCatAgeModel();assert.equal(active.scale,100);assert.equal(draws,2);
 w.loadCreature('0');assert.equal(loads[4][0],saved);assert.equal(loads[5][0],active);
 assert.deepEqual([adult.scale,little.scale],[100,40]);
});
test('hidden Cat setup and each creature load clear retained petting contact',()=>{
 const {w}=fixture();assert.equal(w.cat.field9455,0);
 for(let i=0;i<2;i++){
  w.cat.field9455=1;w.loadCreature('0');assert.equal(w.cat.field9455,0);
 }
});
test('the first tick after a paired egg opens uses the selected age and keeps the hatch script running',()=>{
 const {w}=fixture({actions:0x3fd,scriptFrames:Array(7).fill(0)});
 const entry=w.scene.creatures.get('0'),little=structuredClone(entry.model);
 entry.model.scale=100;little.scale=40;entry.parents={primary:entry.model,secondary:little};
 assert.equal(w.cat.age,56);w.cat.fear=0;w.shell.eggTray=1;w.shell.eggSlot=0;
 w.crate.out.push({tray:1,slot:0});w.egg.code='0';w.egg.holder=null;w.egg.shown=1;
 w.egg.player=createOddballzFilmstripPlayer({frames:['WobblesA','GrabbedA','DroppedA'].map(name=>({name,flags:4,left:0,top:0,right:8,bottom:8}))});
 const being=w.cat.being,loads=[],reload=being.reloadModel;
 being.reloadModel=inputs=>{loads.push(inputs.model.scale);reload(inputs);};
 w.random.next=()=>0;tickOddballzCat(w);
 assert.equal(w.cat.sm.state,0x53);assert.deepEqual(loads,[74,74]);assert.equal(w.cat.lastAge,-1);
 const library=being.library;w.random.next=()=>100;tickOddballzCat(w);
 assert.deepEqual(loads,[74,74,40]);assert.equal(being.library,library);
 assert.deepEqual([w.cat.ticks,w.cat.age,w.cat.lastAge],[2,0,0]);
});

const tree=new URL('../../resources/oddballz/',import.meta.url);
test('the Shelf sprite tracks the center of its rectangle at startup and after resize',()=>{
 const {w}=fixture({hatching:false}),shelf=w.resolveSprite(1);
 function expectedMiddle(){
  const r=shelf.rect;
  return{x:Math.trunc(((r.left+r.right)<<16>>16)/2),y:Math.trunc(((r.top+r.bottom)<<16>>16)/2)};
 }
 const initial=expectedMiddle();assert.deepEqual(shelf.middle,initial);
 resizeOddballzWorld(w,{width:250,height:160});assert.notDeepEqual(expectedMiddle(),initial);
 assert.deepEqual(shelf.middle,expectedMiddle());
});
function originalEggScene(directory='WALRET',code='WA',seed=1){
 const read=name=>readFileSync(new URL(name,tree));
 const strip=path=>{
  const frames=readOddballzFrameTable(read(path));
  return{frames,named:name=>frames.find(frame=>frame.name===name)};
 };
 const base='common/base/',egg='eggs/'+directory+'/odd/';
 const [name,tray,slot]=read(egg+'text/'+code+'.tag').toString('latin1').trim().split(/\s+/);
 const master=read(base+'lnz/MASTER.lnz'),model=name=>readOddballzLnzModel(read(egg+'lnz/'+name),readOddballzLnzModel(master));
 // Diagnostic only: ODDBALLZ_SEED_SHIFT moves every stock visit to another
 // srand value (11a0:052e seeds from the clock, so each one is a real visit).
 const adult=model(code+'.lnz'),young=model(code+'_SMALL.lnz'),random=createOddballzRandom(seed+(Number(process.env.ODDBALLZ_SEED_SHIFT)||0));
 const tables=createOddballzSpanTables(random);
 const cache=new Map(),animations=n=>{
  if(!cache.has(n)){
   const name=`animations/ODD${n}.bdt`;
   cache.set(n,read((existsSync(new URL(base+name,tree))?base:'common/retail/')+name));
  }
  return cache.get(n);
 };
 // Skip pixel decoding: the public update and hit geometry use the original
 // FLH bounds, SCP and animation bytes. No stage drawing occurs in this test.
 const texture=new Uint8Array(128*64);
 const scene={shelf:strip(base+'filmstrips/SHLF.json'),funnel:strip(base+'filmstrips/FUNL.json'),
  eggs:[{code,tray:Number(tray),slot:Number(slot),filmstrip:strip(egg+'filmstrips/'+code+'.json')}],header:readOddballzBallzHeader(read(base+'animations/ODD.bhd')),
  animations,drawing:{tables},creatures:new Map([[code,{name,model:adult,parents:{primary:adult,secondary:young},
   scripts:read(egg+'scripts/'+code+'.json'),textures:()=>texture}]])};
 if(code==='JE'){
  const library=scene.creatures.get(code);
  library.header=readOddballzBallzHeader(read(egg+'animations/ODD.bhd'));
  library.animations=n=>[10,339,340].includes(n)?read(egg+'animations/ODD'+n+'.bdt'):animations(n);
 }
 return{scene,random};
}
const originalWalret={skip:!existsSync(new URL('index.json',tree))&&'Original Oddballz assets are unavailable'};
for(const legacy of [false,true])for(const release of ['funnel','floor'])
test('Walret leaves the crate, hatches and responds to stage input: '+(legacy?'legacy ':'')+release+' release',originalWalret,()=>{
 const {scene,random}=originalEggScene();
 const w=createOddballzWorld(scene,{width:1280,height:757},random),pointer=createOddballzPointer();
 assert.equal(w.egg.holder,w.shelf);assert.equal(w.funnel.holder,w.shelf);
 const step=()=>updateOddballzWorld(w,pointer);
 pointer.moveTo(1014,589);step();step();pointer.leftDown();step();
 assert.equal(w.egg.code,'WA');assert.equal(w.egg.held,1);
 for(let n=0;n<20;n++){pointer.moveTo(pointer.x-25,pointer.y-8);step();}
 pointer.leftUp();step();
 for(let n=0;n<300&&w.cat.inEgg;n++)step();
 assert.equal(w.cat.inEgg,0,'Walret finished its hatch script');assert.equal(w.cat.shown,1);assert.equal(w.cat.age,1);
 const rect=oddballzCreaturePickupRect(w.cat),centre=oddballzCreatureBallPoint(w.cat,36);
 assert.ok(rect.left<=centre.x&&centre.x<rect.right&&rect.top<=centre.y&&centre.y<rect.bottom);
 assert.equal(w.cat.code,'WA');assert.equal(w.egg.holder,w.shelf);
 pointer.moveTo(centre.x,centre.y);pointer.leftDown();step();
 assert.equal(w.cat.field7e53,1,'a left press on the hatched body claims stage input');
 assert.equal(w.held,1);assert.equal(w.cat.held,0);
 pointer.leftUp();step();assert.equal(w.cat.field7e53,0);assert.equal(w.held,0);
 pointer.moveTo(centre.x,centre.y);step();step();
 const foods=legacy?[]:installOddballzFoodStageFixture(w);
 if(legacy){assert.equal(scene.stageContents,undefined);assert.ok(!w.list.some(s=>s.type>=9&&s.type<=13));}
 for(const food of foods.slice(0,3))food.field8235=8;
 const here=oddballzCreatureBallPoint(w.cat,36);
 pointer.moveTo(here.x,here.y);pointer.rightDown();step();
 assert.equal(w.cat.sm.state,0x23);assert.equal(w.cat.held,1);assert.equal(w.held,1);
 if(!legacy)assert.deepEqual(foods.slice(0,3).map(food=>food.field8235),[0,0,0]);
 pointer.moveTo(here.x+12,here.y-9);step();
 assert.equal(oddballzCreatureBallPoint(w.cat,36).x,pointer.x,'the held body follows the next stage input');
 if(release==='funnel'){
  const shelf=w.shelf.rect;
  pointer.moveTo(shelf.left+40,shelf.top-80);step();step();
  assert.equal(w.crate.funnel,1,'moving the held creature above the funnel opens it');
 }
 pointer.rightUp();step();step();
 assert.equal(w.cat.held,0);assert.equal(w.held,0);
 if(release==='funnel'){
  assert.equal(w.cat.sm.state,0x25,'two released samples enter the funnel state');
  for(let n=0;n<180&&!w.cat.inEgg;n++)step();
  assert.equal(w.cat.inEgg,1);assert.equal(w.cat.shown,0);
  assert.deepEqual(w.crate.out,[]);assert.equal(w.crate.funnel,0);
  assert.equal(w.funnel.holder,w.shelf);assert.equal(w.egg.holder,w.shelf);
  pointer.moveTo(1014,589);step();pointer.leftDown();step();
  assert.equal(w.egg.held,1,'the returned egg can be picked from its original tray slot again');
  assert.deepEqual(w.crate.out,[{tray:1,slot:6}]);
 }else{
  // 10e0:6852 can enter idle directly after the ordinary floor release.
  assert.ok(w.cat.sm.history.includes(0x24),'the released body ran post-dangling');
  if(!legacy){
   assert.ok([5,7].includes(w.cat.gs.state),'post-dangling resumes idle or navigation on the floor');
   if(w.cat.gs.state===7)assert.equal(w.cat.sm.state,23,'floor navigation enters its authored local state');
  }
  const before=w.cat.being.updates;
  for(let n=0;n<4;n++)step();
  assert.ok(w.cat.being.updates>before,'the released creature continues running its script');
  assert.deepEqual([w.cat.held,w.held,w.crate.funnel],[0,0,0]);
  assert.deepEqual([w.cat.shown,w.cat.inEgg,w.crate.out],[1,0,[{tray:1,slot:6}]]);
  const again=oddballzCreatureBallPoint(w.cat,36);
  pointer.moveTo(again.x,again.y);pointer.rightDown();step();
  assert.deepEqual([w.cat.sm.state,w.cat.held,w.held],[0x23,1,1],'the exposed coat can be picked up again');
 }
});

test('stock Walret blink receiver closes and restores the actual eyelids across hidden startup and a public hatch',originalWalret,async()=>{
 const game=modernEggWorld('WALRET','WA',1,true,await loadStockOddballzTransformResolver(),[],useRetailWalretBrain),{w,pointer}=game,{cat}=w;
 const close=new Set(),reopen=new Set(),processEvents=w.processCatEvents;
 assert.deepEqual([cat.field9465,cat.field9467],[0,0],'hidden Cat setup');
 const reset=[],load=w.loadCreature;
 w.loadCreature=code=>{
  const result=load(code);
  reset.push([code,cat.field9465,cat.field9467]);
  return result;
 };
 let waiting,closed,saved,before;
 function step(){
  waiting=cat.field9465;closed=cat.field9467;saved=cat.field9469;
  before=Array.from(cat.being.state.subarray(0x1e,0x20));
  game.step();
 }
 // Observe +210 before the Brain and scripts can update the eyelids again.
 w.processCatEvents=()=>{
  const loaded=!!cat.being.sprite.library,words=cat.being.state,lastDraw=(w.random.state>>>16)&0x7fff;
  if(waiting>0){
   assert.equal(cat.field9465,waiting-1);assert.deepEqual([words[0x1e],words[0x1f]],before);
  }else if(closed){
   assert.equal(cat.field9465,lastDraw%100+30);assert.deepEqual([words[0x1e],words[0x1f]],[saved,saved]);reopen.add(loaded);
  }else{
   assert.equal(cat.field9465,lastDraw%2+2);assert.equal(cat.field9469,before[1]);
   assert.deepEqual([words[0x1e],words[0x1f]],[100,100]);close.add(loaded);
  }
  processEvents.call(w);
 };
 for(let tick=0;tick<6;tick++)step();
 assert.ok(close.has(false)&&reopen.has(false),'the hidden Cat also blinks');
 const slot=oddballzCrateRects(w.crate,w.place).slots[6];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();pointer.leftDown();step();
 assert.equal(w.egg.code,'WA');
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let tick=0;tick<550&&(cat.inEgg||!reopen.has(true));tick++)step();
 assert.ok(close.has(true)&&reopen.has(true));assert.deepEqual([cat.code,cat.inEgg,cat.shown],['WA',0,1]);
 assert.deepEqual(reset,[['WA',0,0]],'first species load ran the Cat setup again');
 w.processCatEvents=processEvents;
 const coat=oddballzCreatureBallPoint(cat,36);
 pointer.moveTo(coat.x,coat.y);pointer.rightDown();step();assert.equal(cat.held,1);
 pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();
 assert.equal(w.crate.funnel,1);pointer.rightUp();step();
 for(let i=0;i<180&&!cat.inEgg;i++)step();
 assert.deepEqual([cat.inEgg,w.crate.out.length],[1,0]);w.publishShelfContents();
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();pointer.leftDown();step();
 assert.equal(w.egg.held,1);pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let i=0;i<550&&cat.inEgg;i++)step();
 assert.deepEqual([cat.code,cat.inEgg,cat.shown],['WA',0,1]);
 assert.deepEqual(reset,[['WA',0,0],['WA',0,0]],'returning to the same slot also runs Cat setup');
});

test('stock Walret painted blink receiver skips six authored balls and keeps suckling cadence independent of flavor events',originalWalret,()=>{
 const {w}=hatchModernWalret(),being=w.cat.being;
 const {model,ballz}=being,skipSource=new Set([14,15,27,28,65,66]),regions=new Set();
 for(let i=0;i<67;i++)if(!skipSource.has(i)&&model.areas[i]!==-1)regions.add(model.areas[i]);
 const protectedBalls=new Set([...model.eyes,...model.irises,model.keyBalls.nose,model.keyBalls.nostril1,model.keyBalls.nostril2]);
 const expected=Array.from({length:ballz.balls+model.added.length},(_,i)=>
  Number(regions.has(model.areas[i])&&!protectedBalls.has(i)&&(i<ballz.balls||model.added[i-ballz.balls].group===0)));
 assert.ok(expected.slice(0,ballz.balls).includes(1),'the Walret model supplies paintable base balls');
 // Directed receiver inputs exercise every color-event arm on the stock
 // model. The recording sound receiver observes the original request slot.
 for(const [global,selector,event] of [[4,3,null],[5,3,159],[5,6,160],[5,8,158]]){
  const sounds=[],draws=[1,16+selector,20];
  const cat={being,gs:{state:global},field9465:0,field9467:0,field946d:2,field9211:1,
   field9223:4,field9225:7,field94e3:0,events:new Int16Array(5).fill(-1),heard:[],
   sound:{requestDefaults:{},admit(request){sounds.push(request.id);}}};
  // Stop at the next native prehandler so a subsequent Brain selection or
  // script cannot consume this directed receiver's events or random draws.
  const sampled=new Error('observed immediately after blink');
  const context={...w,cat,random:{next(){assert.ok(draws.length);return draws.shift();}},
   processCatEvents(){throw sampled;}};
  const step=()=>assert.throws(()=>tickOddballzCat(context),error=>error===sampled);
  being.state[0x1e]=5;being.state[0x1f]=17;
  being.ballz.paintFlags.fill(0);
  step();
  assert.deepEqual([cat.field9465,cat.field9467,cat.field9469,cat.field946d],[3,1,17,1]);
  assert.deepEqual(Array.from(ballz.paintFlags.subarray(0,expected.length)),expected);
  assert.deepEqual(sounds,[global===4?95:24]);
  assert.equal(cat.events[0],event??-1);
  for(let tick=0;tick<4;tick++)step();
  assert.deepEqual(draws,[]);assert.deepEqual([being.state[0x1e],being.state[0x1f]],[17,17]);
  assert.deepEqual([cat.field9465,cat.field94e3,cat.field9467],global===4?[30,29,0]:[50,0,0]);
 }
});

test('a modern playpen with incomplete Grub registration still declines creature pickup',originalWalret,()=>{
 const {w}=modernEggWorld('WALRET','WA',1);
 assert.ok(w.scene.stageContents);assert.ok(w.canPickUpCreature());
 const grub=w.list.findIndex(s=>s.type===10);
 assert.notEqual(grub,-1);w.list.splice(grub,1);
 assert.equal(w.canPickUpCreature(),false);
 assert.equal(w.resolveSprite(10).type,12,'the original missing-sprite fallback is still the left eye');
});

const traySoundCache=new Map();
let traySoundFolders;
function stockTraySound(code){
 traySoundFolders??=new Map(JSON.parse(readFileSync(new URL('index.json',tree),'utf8')).creatures.map(e=>[e.code,e.egg]));
 if(!traySoundFolders.has(code))return null;
 if(!traySoundCache.has(code)){
  const root=new URL(traySoundFolders.get(code)+'/odd/',tree);
  const table=readFileSync(new URL('text/'+code+'_SND.txt',root)),rows=table.toString('latin1').split(/\r?\n/);
  const records=code==='GZ'?JSON.parse(readFileSync(new URL('module.json',root),'utf8')).entries:null;
  const waves=new Map();
  for(const id of [176,177,214,215,216,217,218,219]){
   const stem=rows[id+1].split('\\').at(-1).trim().slice(0,-4);
   if(code==='GZ'&&stem==='GZ_LAFF5'&&!records.some(row=>row.name===stem&&row.type==='WAV'))continue;
   if(!waves.has(stem))waves.set(stem,readFileSync(new URL('sounds/'+stem+'.wav',root)));
  }
  traySoundCache.set(code,{table,waves});
 }
 return traySoundCache.get(code);
}
function modernEggScene(directory,code,seed,withTransformer,resolveTransformation,extraEggs,prepareScene,readTicks=()=>100){
 const {scene,random}=originalEggScene(directory,code,seed),{strip,resources,platform}=readOddballzStageContentsFixture();
 scene.eggs.push(...extraEggs);
 const catSoundTables=new Map(),eggWaves=new Map();
 for(const egg of scene.eggs){
  const stock=stockTraySound(egg.code);if(!stock)continue;
  const lower=egg.code.toLowerCase();
  catSoundTables.set('\\ptzfiles\\odd\\'+lower+'\\'+lower+'_snd.txt',stock.table);
  eggWaves.set(egg.code,stock.waves);
 }
 if(withTransformer){addTransformerFilmstrips(resources);scene.colours={index:id=>id};}
 if(resolveTransformation)scene.resolveTransformation=resolveTransformation;
 const defaults=readFileSync(new URL('program/native/brain-defaults.bin',tree));
 Object.assign(scene,{shelf:strip,stageContents:resources,measureTextHeight:platform.measureTextHeight,
  catSoundTables,
  brainDefaults:{events:defaults.subarray(0,3960),responses:defaults.subarray(3960,4676),groups:defaults.subarray(4676)},
  createShelfSound:rng=>createOddballzShelfSound({table:resources.shelf.defaultSounds,bytes:new Map(),eggWaves},
   {running:false,playWave:()=>1},rng,readTicks)});
 prepareScene?.(scene);
 return {scene,random};
}
function modernEggWorld(directory,code,seed=1,withTransformer=false,resolveTransformation=null,extraEggs=[],prepareScene=null,readLocalTime=stockPlaypenClock){
 const {scene,random}=modernEggScene(directory,code,seed,withTransformer,resolveTransformation,extraEggs,prepareScene);
 const w=createOddballzWorld(scene,{width:1280,height:757},random,{readLocalTime}),pointer=createOddballzPointer();
 let step=()=>{stageElapsed+=ODDBALLZ_UPDATE_MS;return updateOddballzWorld(w,pointer);};
 assert.deepEqual(w.foodOwners.map(o=>[o.type,o.sm.state]),[[9,1],[10,1],[11,1],[12,1],[13,1]]);
 if(process.env.ODDBALLZ_TRACE){
  // Diagnostic only: every Brain selection and Cat state change, with the
  // update number and the random state after that update.
  const {cat,brain}=w,choose=brain.chooseEvent;
  brain.chooseEvent=index=>{const row=choose(index);console.error('TRACE',w.updates,'event',index,'->',row[2],'rng',w.random.state);return row;};
  let last='',heard=0;
  step=()=>{
   stageElapsed+=ODDBALLZ_UPDATE_MS;
   const result=updateOddballzWorld(w,pointer),now=cat.gs.state+'/'+cat.sm.state+'/'+cat.field9273+'/'+cat.attachedType;
   const events=(cat.heard??[]).slice(heard).filter(row=>row[0]==='event').map(row=>row[1]);heard=cat.heard?.length??0;
   if(events.length)console.error('TRACE',w.updates,'heard',events.join(','),'global',cat.gs.state+'/'+cat.sm.state,'hand',pointer.x+','+pointer.y,'buttons',pointer.left+','+pointer.right);
   if(now!==last){
    last=now;
    const target=cat.targetType?w.resolveSprite(cat.targetType):null;
    console.error('TRACE',w.updates,'state',now,'target',cat.targetType,'attached',cat.attachedType,
     'pose',cat.being?.sprite?.current,'fear',cat.sliders?.[7]?.value,'cooldown',cat.emotionCooldown,
     'priority',cat.responsePacket[5],'cat',cat.middle?.x+','+cat.middle?.y,'at',target?target.middle.x+','+target.middle.y:'-',
     'held',target?.held??'-','tilt',cat.being?.body?.state[10]+','+cat.being?.body?.state[11],'rng',w.random.state);
   }
   return result;
  };
 }
 if(scene.deferAmbientGestures){
  // Keep the next layer-two gesture outside this interaction. When due, +220
  // draws from the room RNG even if the layer is occupied (10e0:3c31).
  const update=step;
  step=()=>{
   if(w.cat.field946b===0)w.cat.field946b=0x7fff;
   return update();
  };
 }
 return {w,pointer,step};
}
test('stock Walret emergence aligns a tilted first pose after the shell opens',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1);
 const {cat}=w,after=w.afterScript;
 let sampled=false;
 w.afterScript=()=>{
  after();
  if(cat.sm.entering&&cat.sm.state===83){
   // Directed pose precondition. The tray, hatch decision, action 152 and
   // first interpreter step are the ordinary parts of this visit.
   const {sprite,body}=cat.being;
   body.state[10]=19;body.state[11]=-7;sprite.swing=1;
   sprite.fudgers[2].setNow(19);sprite.fudgers[1].setNow(-7);
   sampled=true;
  }
 };
 const slot=oddballzCrateRects(w.crate,w.place).slots[w.scene.eggs[0].slot-1];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);
 step();step();pointer.leftDown();step();pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let i=0;i<500&&!sampled;i++)step();
 assert.deepEqual([sampled,cat.code,cat.sm.state,w.egg.takeable],[true,'WA',83,0]);
 const {sprite}=cat.being;
 assert.equal(sprite.swing,0);
 for(const index of [2,1]){
  const bank=sprite.fudgers[index];
  assert.deepEqual([bank.alignmentValue,bank.alignmentFrames,bank.mode],[0,5,3]);
 }
});

test('stock Walret keeps its post-script angles on right-hand pickup and funnel release',originalWalret,async()=>{
 const {w,pointer,step}=await hatchFirstRetailEgg('WALRET','WA',1);
 const {cat}=w,{sprite,body}=cat.being,after=w.afterScript;
 const snapshots=[];
 // Arrange a nonzero pose at the final interpreter step of each entry.
 // Keep the genuine hold, release and incoming handler's other effects.
 w.afterScript=()=>{
  after();
  if(cat.sm.entering&&(cat.sm.state===35||cat.sm.state===37)){
   const next=cat.sm.state;
   body.state[10]=19;body.state[11]=-7;
   sprite.fudgers[2].setNow(19);sprite.fudgers[1].setNow(-7);
   snapshots.push(next);
  }
 };
 const point=oddballzCreatureBallPoint(cat,36);
 pointer.moveTo(point.x,point.y);step();pointer.rightDown();step();
 assert.deepEqual([cat.sm.state,cat.held,w.held,snapshots.slice()],[35,1,1,[35]]);
 assert.deepEqual([sprite.fudgers[2].mode,sprite.fudgers[1].mode],[0,0]);
 pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();
 assert.equal(w.crate.funnel,1);
 pointer.rightUp();step();step();
 assert.deepEqual([cat.sm.state,cat.held,w.held,snapshots],[37,0,0,[35,37]]);
 assert.deepEqual([sprite.fudgers[2].mode,sprite.fudgers[1].mode],[0,0]);
});

test('a right-button flick of stock Walret keeps momentum on the second release sample',originalWalret,async t=>{
 const {w,pointer,step}=await hatchAtStageRate(t)('WALRET','WA',1,useRetailWalretBrain),{cat}=w;
 const lift=oddballzCreatureBallPoint(cat,36);
 pointer.moveTo(lift.x,lift.y);pointer.rightDown();step();
 assert.deepEqual([cat.held,cat.sm.state,w.held],[1,0x23,1]);
 pointer.moveTo(300,530);step();step();
 const {sprite}=cat.being,{fudgers}=sprite,launched=[];
 // WA.SCP action 42 takes pose 133 to pose 115. A release while the
 // pickup is still early can stay in 133 and queue no landing transition.
 // Wait for a real held clip in pose 115, which action 44 takes back to 133.
 const holding=()=>{
  const clip=sprite.library.actions[sprite.action];
  return clip?.start===115&&clip.end===115&&sprite.frameCount<=2;
 };
 for(let tick=0;tick<100&&!holding();tick++)step();
 assert.ok(holding(),`Walret did not settle into a held clip: action ${sprite.action}, frame ${sprite.frameCount}`);
 const trace=sprite.trace=[];
 for(const index of [12,13]){
  const bank=fudgers[index],start=bank.startDeceleration;
  t.mock.method(bank,'startDeceleration',function(velocity,deceleration){
   launched.push([index,velocity]);
   return start.call(this,velocity,deceleration);
  });
 }

 pointer.moveTo(500,450);pointer.rightUp();step();
 assert.deepEqual([cat.held,cat.sm.state,w.crate.funnel,launched.length],[1,0x23,0,0]);
 step();
 assert.deepEqual([cat.held,w.held,cat.shown],[0,0,1]);
 assert.ok(cat.sm.history.includes(0x24));
 assert.deepEqual([...w.physicalPointer.x.slice(0,3)],[500,500,300]);
 assert.deepEqual([...w.physicalPointer.y.slice(0,3)],[450,450,530]);
 // 10e0:5e5d waits for the second right-up sample. The throw continuation
 // at 1068:7d03 gives the earlier step a quarter of the starting velocity.
 assert.deepEqual(launched.slice(0,2),[[12,50],[13,-20]],JSON.stringify(trace));
 const releasedX=cat.being.middle.x;
 for(let tick=0;tick<4&&cat.being.middle.x<=releasedX;tick++)step();
 assert.deepEqual([pointer.x,pointer.y,pointer.right],[500,450,0]);
 assert.ok(cat.being.middle.x>releasedX,'Walret keeps moving with the empty hand at rest');
});

test('narrowing the public playpen makes the resting stock Seismo-Ball pickable on the first resized tick',originalWalret,async()=>{
 const {createOddballzPlaypen}=await import('../../web/oddballz/playpen.js');
 const {scene,random}=modernEggScene('WALRET','WA',1,true,null,[],null);
 const game=createOddballzPlaypen({...scene,randomState:random.state},{width:1280,height:757},{readLocalTime:stockPlaypenClock});
 const {world:w,pointer}=game,ball=w.bigMetalBall;
 game.update();pointer.moveTo(ball.middle.x,ball.middle.y);pointer.leftDown();game.update();
 assert.equal(ball.held,1);
 pointer.moveTo(1080,210);game.update();game.update();pointer.leftUp();game.update();
 assert.deepEqual([ball.held,ball.holder,ball.speed],[0,null,0]);
 assert.ok(ball.rect.left>640);
 const hitY=ball.middle.y;
 game.resize({width:640,height:757});
 assert.ok(ball.rect.left>640,'WM_SIZE defers toy movement until the timer tick');
 pointer.moveTo(637,hitY);pointer.leftDown();game.update();
 assert.deepEqual([ball.held,w.held],[1,1]);
 const x=ball.middle.x;
 pointer.moveTo(607,hitY);game.update();
 assert.equal(ball.middle.x,x-30);
});

test('resize clamps eligible loose owners once and reports event 1 after the owner pass',async()=>{
 const {createOddballzSprite,setOddballzSpriteRect}=await import('../../web/oddballz/egg.js');
 const {w}=fixture({hatching:false}),pointer=createOddballzPointer();
 const owner=(type,attached=0)=>{
  const sprite=createOddballzSprite(type);sprite.field5f=attached;
  setOddballzSpriteRect(sprite,{left:305,right:315,top:20,bottom:30},w.stage);w.list.push(sprite);
  return sprite;
 };
 const loose=owner(16),attached=owner(25,1),head=owner(37),events=[],forward=w.event;
 w.event=id=>{if(id===1||id===0)events.push([id,loose.rect.right,attached.rect.right,head.rect.right]);forward(id);};
 resizeOddballzWorld(w,{width:270,height:160});resizeOddballzWorld(w,{width:250,height:160});
 assert.deepEqual([loose.rect.right,attached.rect.right,head.rect.right],[315,315,315]);
 pointer.windowMoved=true;updateOddballzWorld(w,pointer);
 assert.deepEqual([loose.rect.right,attached.rect.right,head.rect.right],[250,315,315]);
 assert.deepEqual(events,[[1,250,315,315],[0,250,315,315]]);
 attached.field5f=0;resizeOddballzWorld(w,{width:250,height:160});updateOddballzWorld(w,pointer);
 assert.equal(attached.rect.right,315);assert.equal(events.length,2);
});
test('an imported Walret profile supplies the age on the next pointer hatch and grows after a funnel return and fresh playpen',originalWalret,async()=>{
 const {indexedDB}=memoryOrigin();
 const ini=Buffer.from('[ODDBALLZ]\r\nAge=94\r\nLast Day=17\r\nLast Month=11\r\nLast Year=126\r\nOddball Name=André\r\n','latin1');
 async function visit(day,age,scale,ballScale){
  const services={},writes=[];
  const retire=await bindOddballzCreatureProfiles(services,{openStorage:()=>openOddballzStorage({indexedDB}),onFailure:assert.fail});
  try{
   const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>{
    Object.assign(scene,services);
    scene.writeCreatureProfile=delta=>{const write=services.writeCreatureProfile(delta);writes.push(write);return write;};
   },()=>new Date(2026,10,day,12));
   const {tray,slot}=w.scene.eggs[0],key=tray+'/'+(slot-1),{cat}=w;
   assert.deepEqual(w.crate.out,[]);
   if(day===18){
    await w.scene.importEggProfile({tray,slot:slot-1,...readOddballzEggProfile(ini)});
    const peer=await openOddballzStorage({indexedDB});
    try{await peer.importEggProfile({tray,slot:slot-1,values:[[55,18],[56,10]]});}
    finally{peer.close();}
    // This INI supplies only the month. The peer's saved day makes this
    // a same-day hatch; the stale day 17 would grow Walret six points early.
    const month=Buffer.from('[ODDBALLZ]\r\nLast Month=11\r\n','latin1');
    await w.scene.importEggProfile({tray,slot:slot-1,...readOddballzEggProfile(month)});
   }
   const profile=w.scene.creatureProfiles;
   assert.deepEqual([20,55,56,57].map(id=>profile.integers.get(key+'/'+id)),[94,18,11,126]);
   assert.equal(profile.eggNames.get(key),'André');
   const r=oddballzCrateRects(w.crate,w.place).slots[slot-1];
   pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();step();pointer.leftDown();step();
   assert.deepEqual([w.egg.code,w.egg.held],['WA',1]);
   pointer.moveTo(500,360);step();step();pointer.leftUp();step();
   for(let i=0;i<500&&cat.inEgg;i++)step();
   step();
   assert.deepEqual([cat.code,cat.inEgg,cat.shown,cat.age,cat.lastAge],['WA',0,1,age,age]);
   assert.deepEqual([cat.being.model.scale,cat.being.model.ballScale],[scale,ballScale]);
   const p=oddballzCreatureBallPoint(cat.being,36);
   pointer.moveTo(p.x,p.y);pointer.rightDown();step();assert.equal(cat.held,1);
   pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();pointer.rightUp();step();step();
   for(let i=0;i<180&&!cat.inEgg;i++)step();
   assert.deepEqual([cat.inEgg,cat.shown,w.crate.out.length],[1,0,0]);
  }finally{try{await Promise.all(writes);}finally{retire();}}
 }
 // WA and WA_SMALL supply model scales 125/80 and ball scales 125/104.
 await visit(18,94,123,124);
 await visit(19,100,125,125);
});

test('a failed tray checkpoint preserves a peer’s later tray when the older playpen closes',async()=>{
 const {indexedDB}=memoryOrigin(),local=await openOddballzStorage({indexedDB}),peer=await openOddballzStorage({indexedDB});
 const {scene}=fixture({hatching:false});
 scene.eggs=[{code:'WA',tray:1,slot:1},{code:'HK',tray:2,slot:1}];
 scene.creatureProfiles=await local.readCreatureProfiles();
 let fail=true;
 scene.writeToyOptions=async(changes,guard)=>{
  if(fail){fail=false;return false;}
  await local.writeToyOptions(changes,guard);return true;
 };
 const {w}=fixture({scene});w.crate.tray=2;await w.checkpointEggTray();
 await peer.writeToyOptions(new Map([[129,2]]));
 await w.checkpointEggTray();
 async function reopen(){
  const store=await openOddballzStorage({indexedDB});
  try{return fixture({scene:{...scene,creatureProfiles:await store.readCreatureProfiles()}}).w.crate.tray;}
  finally{store.close();}
 }
 try{
  assert.equal(await reopen(),3);
  w.crate.tray=1;await w.checkpointEggTray();assert.equal(await reopen(),1);
  w.crate.tray=2;fail=true;await w.checkpointEggTray();
  await w.checkpointEggTray();assert.equal(await reopen(),2);
 }finally{local.close();peer.close();}
});

test('tray saves retry a failed background write and preserve a return to the original tray',async()=>{
 const {scene}=fixture();scene.creatureProfiles={toyOptions:new Map([[0x81,0]])};
 const pending=[];
 scene.writeToyOptions=changes=>new Promise(resolve=>pending.push({index:changes.get(0x81),resolve}));
 const {w}=fixture({scene});
 w.crate.tray=2;const first=w.checkpointEggTray();pending[0].resolve(false);await first;
 const retry=w.checkpointEggTray();
 assert.equal(pending.length,2,'the failed write must be eligible on departure');
 w.crate.tray=1;const returned=w.checkpointEggTray();assert.deepEqual(pending.map(p=>p.index),[1,1,0]);
 pending[1].resolve(false);await retry;pending[2].resolve(true);await returned;
 await w.checkpointEggTray();assert.equal(pending.length,3);
});

test('page departure saves the active hatched creature and leaves a held unhatched egg alone',originalWalret,()=>{
 const writes=[];
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>{
  scene.writeCreatureProfile=delta=>writes.push(delta);
 },()=>new Date(2026,10,18,12,5));
 assert.deepEqual(writes.shift(),{newEggSlots:[{tray:1,slot:6}]});
 w.checkpointActiveCreature();
 const slot=oddballzCrateRects(w.crate,w.place).slots[6];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();pointer.leftDown();step();
 assert.equal(w.egg.held,1);
 w.checkpointActiveCreature();
 assert.deepEqual(writes,[]);
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let i=0;i<300&&w.cat.inEgg;i++)step();
 assert.equal(w.cat.inEgg,0);
 assert.deepEqual(writes.shift(),{tray:1,slot:6,values:[[55,18],[56,11],[57,126]]});
 w.checkpointActiveCreature();
 assert.equal(writes.length,1);
 const [{tray,slot:index,values,code}]=writes;
 assert.deepEqual([tray,index,code,new Map(values).get(20)],[1,6,'WA',1]);
});
test('continuing Walret checkpoints preserve later learning and the transformed coat through terminal save',originalWalret,()=>{
 const writes=[],read=path=>readFileSync(new URL(path,tree));
 const cow=readOddballzLnzModel(read('eggs/WALRET/odd/lnz/COW.lnz'),readOddballzLnzModel(read('common/base/lnz/MASTER.lnz')));
 const {w,step}=hatchModernWalret(1,false,null,scene=>{
  scene.resolveTransformation=(code,id)=>{
   assert.deepEqual([code,id],['WA',9227]);
   return {stem:'COW',model:cow,textures:scene.creatures.get(code).textures};
  };
  useRetailWalretBrain(scene);scene.writeCreatureProfile=delta=>writes.push(delta);
 });
 const {cat,brain}=w,{being}=cat,{ballz}=being;
 step();
 w.applySelectedCatTransformation(9227); // Original COW model, selected at the ray receiver boundary.
 const row=events=>new DataView(events.buffer,events.byteOffset+25*20,20);
 const response=row(brain.events).getInt16(2,true),weight=events=>row(events).getInt16(4,true);
 const initial=weight(brain.events),reward=()=>brain.reinforceResponse([9,25,response],5);
 const snapshot=()=>{w.checkpointActiveCreature({continuing:true});return writes.at(-1);};
 const storedSlider=w.catProfile.readProfileInt(6,-1,1,6);
 cat.sliders[0].setValue(42);
 paintOddballzBall(being,0,4,w);
 const firstColour=being.model.colours[0];
 reward();
 const first=snapshot();
 assert.deepEqual([first.tray,first.slot,first.code,first.paintStem],[1,6,'WA','WA/COW']);
 assert.equal(new Map(first.values).get(6),42);assert.equal(w.catProfile.readProfileInt(6,-1,1,6),storedSlider);
 assert.equal(first.paint.split('\r\n')[2],firstColour+' 1');
 assert.deepEqual([ballz.field0df8,ballz.field0dfa],[0,0]);
 for(const bank of ['events','responses','groups'])assert.notEqual(first.brain[bank].buffer,brain[bank].buffer);
 reward();paintOddballzBall(being,0,12,w);
 const next=snapshot(),secondColour=being.model.colours[0];
 assert.notEqual(firstColour,secondColour);
 assert.equal(next.paint.split('\r\n')[2],secondColour+' 1');
 assert.equal(weight(first.brain.events),initial+5);assert.equal(weight(next.brain.events),initial+10);
 // Lollipop's save/apply/restore sequence temporarily paints a live model.
 w.saveCatPaint();paintOddballzBall(being,0,4,w);
 assert.equal(snapshot().paint,null);assert.deepEqual([ballz.field0df8,ballz.field0dfa],[0,1]);
 w.restoreCatPaint();assert.equal(being.model.colours[0],secondColour);
 reward();paintOddballzBall(being,0,7,w);cat.sliders[0].setValue(43);
 w.checkpointActiveCreature();
 const last=writes.at(-1);
 assert.equal(last.code,'WA');assert.equal(last.paintStem,'WA/COW');
 assert.deepEqual([new Map(last.values).get(6),w.catProfile.readProfileInt(6,-1,1,6)],[43,43]);
 assert.equal(last.paint.split('\r\n')[2],being.model.colours[0]+' 1');
 assert.equal(weight(last.brain.events),initial+15);
 assert.deepEqual([ballz.field0df8,ballz.field0dfa],[1,1]);
});
test('a stock event 40 drop keeps the filmstrip-only Honker egg playable when a legacy bundle lacks its model',originalWalret,()=>{
 const frames=readOddballzFrameTable(readFileSync(new URL('eggs/HONKER/odd/filmstrips/HK.json',tree)));
 const [name,tray,slot]=readFileSync(new URL('eggs/HONKER/odd/text/HK.tag',tree),'latin1').trim().split(/\s+/);
 const egg={name,code:'HK',tray:Number(tray),slot:Number(slot),filmstrip:{frames,named:n=>frames.find(f=>f.name===n)}};
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,true,()=>null,[egg]);
 assert.equal(w.canHatch('HK'),false);
 const bounds=oddballzCrateRects(w.crate,w.place).slots[egg.slot-1];
 const home={x:Math.trunc((bounds.left+bounds.right)/2),y:Math.trunc((bounds.top+bounds.bottom)/2)};
 pointer.moveTo(home.x,home.y);step();step();pointer.leftDown();step();
 assert.deepEqual([w.egg.code,w.egg.held],['HK',1]);
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 assert.deepEqual(w.brain.history[0].slice(1,3),[40,101]);
 assert.deepEqual([w.cat.sm.state,w.egg.held,w.egg.takeable,w.cat.justHatched],[84,0,1,0]);
 pointer.moveTo(w.egg.middle.x,w.egg.middle.y);step();pointer.leftDown();step();
 assert.equal(w.egg.held,1);
 pointer.moveTo(home.x,home.y);step();pointer.leftUp();step();
 assert.equal(w.egg.holder,w.shelf);assert.deepEqual(w.crate.out,[]);
});
test('a stationary Walret egg drop admits stock event 40 and starts the real exitEgg script through the Cat processor',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA');
 pointer.moveTo(1014,589);step();step();pointer.leftDown();step();
 assert.equal(w.egg.held,1);
 pointer.moveTo(500,360);step();step();
 assert.equal(w.cat.sm.state,84);
 // Exercise the release through the three owners directly while the stage's
 // compatibility Cat tick still discards its queue.
 pointer.leftUp();sampleOddballzShell(w.shell,pointer);
 pointOddballzEgg(w.egg,w);updateOddballzEgg(w.egg,w);
 assert.equal(w.egg.held,0);assert.equal(w.cat.events[0],40);
 w.event(64); // Equal stock priority, later slot.
 processOddballzCatEvents(w);
 // Response 101 entered exitEgg. Loading Walret invalidated only its ID.
 assert.deepEqual(Array.from(w.cat.transformationPacket),[14,40,-1,100,-1,100,undefined]);
 assert.deepEqual([w.cat.gs.state,w.cat.sm.state,w.cat.code,w.cat.justHatched],[28,83,'WA',1]);
 assert.equal(w.egg.takeable,0);assert.equal(w.cat.ticks,1);
 const request=w.cat.transformationPacket;
 w.event(40);processOddballzCatEvents(w);
 assert.equal(w.cat.transformationPacket,request,'a second egg drop during exitEgg leaves the original request intact');
 assert.equal(w.cat.ticks,1);
});
test('the Slime tube leaves the shelf under the pointer and reports a gentle drop near Walret',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(1,true,()=>null);
 const tube=w.resolveSprite(24),heardAt=w.cat.heard.length;
 assert.equal(tube.holder,w.shelf);
 pointer.moveTo(tube.middle.x,tube.middle.y);step();
 pointer.leftDown();step();
 assert.equal(tube.held,1,'slot seven hands the tube to the pointer');
 assert.equal(tube.holder,null);
 assert.equal(tube.player.strip.frames[tube.player.current].name,'GrabbedA');
 pointer.moveTo(w.cat.middle.x+20,w.cat.middle.y);step();step();
 pointer.leftUp();step();
 assert.equal(tube.held,0);
 assert.equal(tube.holder,null,'a gentle drop puts the tube on the floor');
 assert.ok(w.cat.heard.slice(heardAt).some(([kind,id])=>kind==='event'&&id===49),'the pet receives the nearby food event');
});
test('a fast Slime Tube throw after hatching stock Quadrapus crosses the playpen and leaves the food intact',originalWalret,async()=>{
 const {w,pointer,step}=await hatchFirstRetailEgg('QUADRPUS','QP',1,scene=>{
  const bytes=readFileSync(new URL('eggs/QUADRPUS/odx/text/QP.rdb',tree));
  const rows=readOddballzSpeciesBrain(bytes,scene.brainDefaults);
  assert.ok(rows);scene.eggBrainTables=new Map([['QP',{RDB:rows}]]);
 });
 const {cat}=w,tube=w.resolveSprite(24);
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 assert.equal(tube.holder,w.shelf);
 pointer.moveTo(tube.middle.x,tube.middle.y);step();pointer.leftDown();step();
 assert.deepEqual([tube.held,w.held,tube.holder],[1,1,null]);
 pointer.moveTo(320,210);step();step();
 const from=tube.middle.x,heard=cat.heard.length;
 pointer.moveTo(500,210);pointer.leftUp();step();
 assert.deepEqual([tube.held,w.held,tube.holder],[0,0,null]);
 assert.ok(tube.speed>50,'released Tube speed '+tube.speed);
 const events=cat.heard.slice(heard).filter(([kind])=>kind==='event').map(([,id])=>id);
 assert.ok(events.includes(50)&&!events.includes(48)&&!events.includes(49),'Tube throw events '+events);
 const released=tube.middle.x;
 assert.ok(released>from,'first visible Tube displacement');
 step();assert.ok(tube.middle.x>released,'the loose Tube continues moving after the release update');
 // 1130:253f halves Tube speed until it falls below 0.5; allow a genuine
 // pounce to acquire the physical owner before it comes to rest.
 for(let tick=0;tick<20&&tube.speed!==0&&cat.attachedType!==24;tick++)step();
 assert.equal(tube.speed,0,'the thrown Tube comes to rest');
 assert.notEqual(cat.attachedType,24);
 assert.equal(tube.field7f73,100);
 assert.ok(tube.shown&&tube.rect.right>tube.rect.left&&tube.rect.bottom>tube.rect.top);
});
test('offering the Slime tube lets stock Walret choose feeding response 194',originalWalret,async()=>{
 const {w,step,pointer}=await hatchFirstRetailEgg('WALRET','WA',2,useRetailWalretBrain);
 const {cat}=w,tube=w.resolveSprite(24),choices=[];
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 const sample=()=>{
  const [source,event,id]=cat.responsePacket;
  if(source===24&&choices.at(-1)?.[1]!==id)choices.push([event,id,cat.gs.state,cat.sm.state]);
  return source===24&&id===194;
 };
 for(let attempt=0;attempt<4;attempt++){
  pointer.moveTo(tube.middle.x,tube.middle.y);step();pointer.leftDown();step();
  assert.equal(tube.held,1);
  let selected=sample();step();selected=sample()||selected;
  pointer.moveTo(cat.middle.x+20,cat.middle.y);step();step();pointer.leftUp();step();
  assert.equal(tube.held,0);
  for(let i=0;i<3;i++){selected=sample()||selected;if(selected)break;step();}
  if(selected){
   assert.ok(choices.some(([event,id])=>[45,47,49].includes(event)&&id===194),JSON.stringify(choices));
   assert.ok(cat.gs.state===3||cat.gs.history.includes(3),'the stock Brain entered the feeding global');
   return;
  }
 }
 assert.fail('tube responses '+JSON.stringify(choices));
});
test('stock Zott refuses the offered Liqui-Food tube carrying its original poison flavor',originalWalret,async t=>{
 // Zott's AN.lnz names the downloadable Jester as its OddLove. An installed
 // partner keeps the missing-partner response from interrupting the meal.
 const records=JSON.parse(readFileSync(new URL('index.json',tree))).creatures;
 const jester=records.find(row=>row.code==='JE');
 const frames=readOddballzFrameTable(readFileSync(new URL(jester.egg+'/odd/filmstrips/JE.json',tree)));
 const {w,pointer,step}=await hatchAtStageRate(t)('ZOTT','AN',1,scene=>{
  const bytes=readFileSync(new URL('eggs/ZOTT/odx/text/AN.rdb',tree));
  scene.eggBrainTables=new Map([['AN',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 },[...otherRetailTrayEggs(records,'AN'),{...jester,filmstrip:{frames,named:name=>frames.find(frame=>frame.name===name)}}]);
 const {cat,slimeFood:tube}=w;
 assert.equal(cat.hasOddLovePartner,true);
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 assert.deepEqual([tube.field7f71,cat.field9225,tube.field7f73],[11,11,100]);
 const trace=cat.being.sprite.trace=[],legs=[];
 let entered=false,refused=false,at=0;
 function advance(){
  step();
  const [source,event,response]=cat.responsePacket;
  if(source===24&&[45,49].includes(event)&&response===194)entered=true;
  if(cat.gs.state===3&&legs.at(-1)!==cat.sm.state)legs.push(cat.sm.state);
  for(;at<trace.length;at++)if(trace[at][0]==='play'&&trace[at][1]===1017)refused=true;
  assert.equal(tube.field7f73,100,'Zott takes no bite from its poison flavor');
 }
 pointer.moveTo(tube.middle.x,tube.middle.y);advance();pointer.leftDown();advance();
 assert.equal(tube.held,1);
 pointer.moveTo(cat.middle.x+20,cat.middle.y);advance();advance();pointer.leftUp();advance();
 assert.deepEqual([tube.held,tube.holder,tube.speed],[0,null,0]);
 pointer.moveTo(8,8);
 for(let tick=0;tick<700&&!refused;tick++)advance();
 assert.ok(entered&&refused,JSON.stringify({entered,refused,legs,packet:cat.responsePacket,global:cat.gs.state,local:cat.sm.state,cat:cat.middle,tube:tube.middle}));
 const first=trace.findIndex(([verb,id])=>verb==='play'&&id===224);
 assert.ok(first>=0&&trace.slice(first+1).some(([verb,id])=>verb==='play'&&id===1017));
 assert.equal(cat.gs.state,5,'refusal returns Zott to idle');
});
// Liqui-Food for the two stock meals below (oddballz/creature-behaviour.md, "Food preferences"). The Grubz stay in
// their Jar (1100:03ff keeps a hidden Grub home while its second slider is at least 50), the creature is idle and
// hungry (with fullness 0 the eating entry 10d0:00d8 never turns to play, whose roll must be below a third of
// fullness), and the player lifts the tube off the Shelf (event 45), carries it beside the creature, away from the
// Shelf's toy rectangle where a release puts a toy back (1150:2814), and lets go of it gently (event 49). Rows 45 and
// 49 of both tables offer feeding response 194; it is selected for both, so that the offer leads to a meal. The tube's
// flavor, the meal and the answer to its first bite are not directed. Returns the trace from the offer on and the
// actions played while the creature ate from the tube (global 3, local 41) up to its first bite.
function feedStockLiquiFood(stage){
 const {w,step}=stage,{cat,slimeFood:tube,brain}=w;
 for(const type of [9,10,11])w.resolveSprite(type).sliders[1].setValue(100);
 waitUntilQuiet(stage,'before the Liqui-Food offer');
 const home=()=>[9,10,11].every(type=>w.resolveSprite(type).sm.state===1);
 for(let tick=0;tick<600&&!home();tick++)step();
 assert.ok(home(),'the Grubz are in their Jar before the offer; '+describeStage(stage));
 assert.deepEqual([tube.holder===w.shelf,tube.field7f73],[true,100]);
 cat.sliders[4].setValue(0);
 const choose=brain.chooseEvent,offered=[];
 brain.chooseEvent=event=>{
  if(event===45||event===49)brain.forced=194;
  const packet=choose(event);
  if(event===45||event===49)offered.push([event,packet[2]]);
  return packet;
 };
 const trace=cat.being.sprite.trace=[];
 try{
  takeToy(stage,tube,'the Liqui-Food tube');
  const bounds=w.shelf.contents.toyBounds,{width}=w.stage;
  carryToy(stage,tube,()=>{
   const point={x:cat.middle.x+20,y:cat.middle.y};
   if(point.x>=bounds.left-40&&point.x<=bounds.right+40&&point.y>=bounds.top-40&&point.y<=bounds.bottom+40)
    point.x=bounds.left>width-bounds.right?bounds.left-60:bounds.right+60;
   return point;
  },6);
  holdStill(stage,2);
  const heard=cat.heard.length;
  releaseToy(stage,tube,'the Liqui-Food tube');
  assert.ok(eventsSince(cat,heard).includes(49),'a gentle drop beside the creature is event 49; '+describeStage(stage));
 }finally{brain.chooseEvent=choose;brain.forced=-1;}
 assert.deepEqual(offered,[[45,194],[49,194]],describeStage(stage));
 const meal=[];
 for(let tick=0,at=trace.length;tick<1200&&tube.field7f73===100;tick++){
  step();
  for(;at<trace.length;at++)if(trace[at][0]==='play'&&cat.gs.state===3&&cat.sm.state===41)meal.push(trace[at][1]);
 }
 assert.equal(tube.field7f73,95,'the first bite takes five units; '+describeStage(stage));
 assert.ok(brain.recent.some(([event,flavor])=>event===53&&flavor===tube.field7f71),'the first bite reports the tube flavor; '+describeStage(stage));
 assert.ok(!trace.some(([verb,id])=>verb==='play'&&id===1017),'the creature did not refuse the tube');
 return {trace,meal};
}
test('stock Norvil eats Liqui-Food of its favorite flavor and answers its first bite from its own table',originalWalret,async t=>{
 const {w,pointer,step}=await hatchAtStageRate(t)('NORVIL','NV',1,scene=>{
  const bytes=readFileSync(new URL('eggs/NORVIL/odx/text/NV.rdb',tree));
  scene.eggBrainTables=new Map([['NV',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {cat,slimeFood:tube,brain}=w;
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 // NV.lnz names flavor 11 its favorite and 8 its poison. The tube carries the Shelf's starting flavor 11 (1150:0214).
 assert.deepEqual([cat.field9223,cat.field9225,tube.field7f71],[11,8,11]);
 // NV.RDB section 3, row 0: the first bite of flavor 11 (event 53) is answered with response 239 at strength 50.
 const row=new DataView(brain.groups.buffer,brain.groups.byteOffset,24);
 assert.deepEqual(Array.from({length:12},(_,i)=>row.getInt16(i*2,true)),[239,50,53,11,-1,-1,-1,-1,-1,-1,-1,-1]);
 // The answer is taken in the update after the bite. Keep the sliders as 1110:1e34 leaves them.
 const processEvents=w.processCatEvents;let answer=null;
 w.processCatEvents=()=>{
  const fear=cat.sliders[7].value;
  processEvents();
  if(!answer&&cat.responsePacket[1]===-2&&cat.responsePacket[2]===239)
   answer={packet:cat.responsePacket.slice(0,4),fear,after:cat.sliders[7].value,mood:cat.sliders[11].value};
 };
 const {trace,meal}=feedStockLiquiFood({w,pointer,step,name:'Norvil'});
 // 10d0:1234: the favorite flavor plays 928 on one entry in two, then 934 between bites in place of 400.
 assert.ok(meal.some(id=>id===928||id===934)&&!meal.includes(400),'the favorite meal: '+JSON.stringify(meal));
 const bite=trace.length;
 for(let tick=0;tick<3&&!answer;tick++)step();
 assert.ok(answer,'the first bite was answered from section 3; '+JSON.stringify(brain.history));
 // 1120:1e33 made row 0 the pending answer. 1110:1e34 sets slider 11 to 90, lowers fear by 25 and enters global 26,
 // whose local 79 plays action 1005 (1110:2b10).
 assert.deepEqual(answer.packet,[5,-2,239,50]);
 assert.deepEqual([answer.mood,answer.after],[90,Math.max(0,answer.fear-25)]);
 const played=()=>trace.slice(bite).some(([verb,id])=>verb==='play'&&id===1005);
 for(let tick=0;tick<60&&!played();tick++)step();
 assert.ok(played(),'Norvil plays action 1005 after its first bite; '+describeStage({w}));
 assert.deepEqual([cat.gs.state,cat.sm.state],[26,79]);
});
test('a grown stock Lips eats Liqui-Food of its allergic flavor and breaks out in measles',originalWalret,async t=>{
 // LP.lnz names Walret its OddLove. With the retail eggs installed no missing-partner response interrupts the meal.
 const records=JSON.parse(readFileSync(new URL('index.json',tree))).creatures;
 const {w,pointer,step}=await hatchAtStageRate(t)('LIPS','LP',1,scene=>{
  const bytes=readFileSync(new URL('eggs/LIPS/odx/text/LP.rdb',tree));
  scene.eggBrainTables=new Map([['LP',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
  // A grown Lips: 1110:0345 drops responses 27 to 61 on a roll below the age resistance of 1110:283a, which is
  // 100 up to age 5 and 0 from age 18.
  const {tray,slot}=scene.eggs[0],prefix=tray+'/'+(slot-1)+'/';
  scene.creatureProfiles={integers:new Map([[20,97],...stockVisitDateRows()].map(([id,value])=>[prefix+id,value]))};
 },otherRetailTrayEggs(records,'LP'));
 const {cat,slimeFood:tube,brain}=w;
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 assert.deepEqual([cat.hasOddLovePartner,cat.sliders[14].value],[true,97]);
 // LP.lnz names flavor 4 its favorite and 7 its poison. The tube carries the Shelf's starting flavor 11 (1150:0214).
 assert.deepEqual([cat.field9223,cat.field9225,tube.field7f71],[4,7,11]);
 // LP.RDB section 3, row 5: the first bite of flavor 11 is answered with response 44 at strength 100.
 const row=new DataView(brain.groups.buffer,brain.groups.byteOffset+5*24,24);
 assert.deepEqual(Array.from({length:12},(_,i)=>row.getInt16(i*2,true)),[44,100,53,11,-1,-1,-1,-1,-1,-1,-1,-1]);
 // Response 44 sets controller 57 (44 + 13), which shows added-ball group 18; LP.lnz labels that group the measles.
 // It starts hidden.
 assert.ok(cat.being.model.added.some(ball=>ball.group===18));
 assert.equal(cat.being.ballz.groups[18],0);
 const {meal}=feedStockLiquiFood({w,pointer,step,name:'Lips'});
 // Flavor 11 is neither its favorite nor its poison: 10d0:1234 eats it with action 400.
 assert.ok(meal.includes(400)&&!meal.some(id=>id===928||id===934),'the allergic meal: '+JSON.stringify(meal));
 // 1120:1e33 made row 5 the pending answer. 10e0:2e37 applies it, or on one roll in five first plays the
 // pre-mutation shake (global 25, action 861) and applies it at that action's cue 0 (1110:2963).
 const timed=()=>Array.from(cat.timedEmotions).some((id,i)=>i%2===0&&id===44);
 for(let tick=0;tick<400&&!timed();tick++)step();
 assert.ok(timed(),'response 44 runs on a timer; '+describeStage({w}));
 assert.equal(w.shapePercentages[44],100);
 // The controller moves the group's percentage towards 100 at rate 1000, ten a step.
 for(let tick=0;tick<100&&cat.being.ballz.groups[18]<50;tick++)step();
 const {ballz,model}=cat.being;
 assert.ok(ballz.groups[18]>=50,'the measles show; '+describeStage({w}));
 assert.ok(model.added.some((ball,j)=>ball.group===18&&ballz.sizes[ballz.balls+j]>0),'the measles balls have a size');
});
test('a hungry idle Walret walks to the dropped Slime tube and eats on playpen ticks',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(1,true,()=>null),{cat}=w,tube=w.resolveSprite(24);
 pointer.moveTo(tube.middle.x,tube.middle.y);step();pointer.leftDown();step();
 pointer.moveTo(cat.middle.x+20,cat.middle.y);step();step();pointer.leftUp();step();
 assert.equal(tube.holder,null);assert.equal(tube.held,0);
 const amount=tube.field7f73;
 cat.sliders[4].setValue(0);
 const visited=new Set();
 for(let i=0;i<1400&&tube.field7f73===amount;i++){
  visited.add(cat.gs.state+'/'+cat.sm.state);step();
 }
 assert.ok(visited.has('3/41'),'expected bowl feeding, saw '+[...visited].join(', '));
 assert.equal(tube.field7f73,amount-5,'the first bite takes five units');
 assert.ok(cat.sliders[4].value>0);
 assert.ok(w.brain.recent.some(([id,flavor])=>id===53&&flavor===tube.field7f71));
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.z,w.held],[3,41,5000,0]);
 assert.equal(cat.feedingTube,tube,'the observed bite belongs to the offered tube');
 const r=tube.rect,coat=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3,0,1],
  [1,2,3,4,5,6,7,8,9],0,(x,y)=>x>=0&&y>=0&&x<w.stage.width&&y<w.stage.height&&
   (x<r.left||x>=r.right||y<r.top||y>=r.bottom));
 assert.ok(coat,'the eating Walret exposes coat clear of the loose tube');
 const touch=bindStageTouch(w,pointer);
 touch('pointerdown',9,coat.x,coat.y);step();
 assert.deepEqual(Array.from(cat.gs.history.slice(0,2)),[6,3],'petting interrupts a real bowl bite');
 assert.deepEqual([cat.z,tube.held,tube.holder,tube.field7f73],[0,0,null,amount-5]);
 assert.equal(cat.feedingTube,null,'the coat stroke frees the same tube');
 touch('pointerup',9,coat.x,coat.y);step();
 assert.deepEqual([w.shell.left[0],cat.inEgg,cat.shown],[0,0,1]);
});
function useRetailWalretBrain(scene){
 const bytes=readFileSync(new URL('eggs/WALRET/odx/text/WA.rdb',tree));
 const rows=readOddballzSpeciesBrain(bytes,scene.brainDefaults);
 assert.ok(rows,'the original Walret RDB must decode');
 scene.eggBrainTables=new Map([['WA',{RDB:rows}]]);
}
test('retail Walret survives spaced mouse input from the private-image hatch check',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],useRetailWalretBrain);
 const advance=n=>{for(let i=0;i<n;i++)step();};
 let x=w.place.x+92,y=w.place.y+149;
 pointer.moveTo(x,y);advance(2);pointer.leftDown();advance(2);
 assert.deepEqual([w.egg.code,w.egg.held],['WA',1]);
 for(let i=0;i<20;i++){
  x-=25;y-=8;pointer.moveTo(x,y);advance(1+i%3);
 }
 assert.equal(oddballzWorldCursor(w),1005);
 pointer.leftUp();advance(3);
 for(let i=0;i<120&&oddballzWorldCursor(w)!==1000;i++)step();
 assert.equal(oddballzWorldCursor(w),1000);
 assert.equal(w.cat.shown,0);
 for(let i=0;i<500&&(w.cat.gs.state!==9||w.cat.sm.state!==32);i++)step();
 assert.deepEqual([w.cat.code,w.cat.gs.state,w.cat.sm.state,w.cat.shown],['WA',9,32,1]);
 const {left,top,right,bottom}=w.cat.being.rect;
 assert.ok(Math.max(0,left)<Math.min(right,w.stage.width)&&Math.max(0,top)<Math.min(bottom,w.stage.height));
 const {cat}=w,coat=oddballzCreatureBallPoint(cat,36);
 pointer.moveTo(coat.x,coat.y);pointer.rightDown();step();
 assert.deepEqual([cat.sm.state,cat.held,w.held],[35,1,1]);
 const destination={x:540,y:315};
 assert.ok(destination.x<w.shelf.rect.left);
 pointer.moveTo(destination.x,destination.y);step();step();
 const carried=oddballzCreatureBallPoint(cat,36);
 assert.equal(carried.x,destination.x);
 assert.ok(carried.y>=destination.y&&carried.y<=cat.rect.bottom);
 assert.deepEqual([cat.sm.state,cat.held,w.crate.funnel],[35,1,0]);
 pointer.rightUp();step();assert.equal(cat.held,1);
 step();assert.deepEqual([cat.shown,cat.held,w.held,cat.inEgg],[1,0,0,0]);
 const release=cat.sm.history.indexOf(36);
 assert.ok(release>=0&&cat.sm.history[release+1]===35,'ordinary release entered post-dangling');
});

function hatchModernWalret(seed=1,withTransformer=false,resolveTransformation=null,prepareScene=null,afterThrow=null,readLocalTime=stockPlaypenClock,beforeStep=null){
 const stage=modernEggWorld('WALRET','WA',seed,withTransformer,resolveTransformation,[],prepareScene,readLocalTime);
 return hatchWalretOnStage(stage,afterThrow,beforeStep);
}
function hatchWalretOnStage({w,pointer,step:update},afterThrow,beforeStep){
 const step=beforeStep?()=>{beforeStep();update();}:update;
 pointer.moveTo(1014,589);step();step();pointer.leftDown();step();
 assert.equal(w.egg.code,'WA');assert.equal(w.egg.held,1);
 for(let i=0;i<20;i++){pointer.moveTo(pointer.x-25,pointer.y-8);step();}
 pointer.leftUp();step();
 afterThrow?.({w,pointer,step});
 for(let i=0;i<300&&w.cat.inEgg;i++)step();
 assert.deepEqual([w.cat.code,w.cat.inEgg,w.cat.shown,w.cat.age],['WA',0,1,1]);
 assert.ok(w.foodOwners.every(o=>o.sprite.updates>1),'the five Food owners ticked during the hatch');
 return {w,pointer,step};
}

for(const recall of [false,true])test('a held stock Honker egg wobbles '+(recall?'after funnel recall with its retained script':'before its first hatch without a script library'),originalWalret,async()=>{
 const game=recall?await hatchFirstRetailEgg('HONKER','HK',1):modernEggWorld('HONKER','HK');
 const {w,pointer,step}=game,{cat,egg}=w;
 if(recall){
  const point=oddballzCreatureBallPoint(cat,36);
  pointer.moveTo(point.x,point.y);pointer.rightDown();step();
  pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();pointer.rightUp();step();
  for(let i=0;i<180&&!cat.inEgg;i++)step();
  assert.deepEqual([cat.inEgg,cat.shown,w.crate.out.length],[1,0,0]);
  w.publishShelfContents();
 }
 const slot=oddballzCrateRects(w.crate,w.place).slots[w.scene.eggs[0].slot-1];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();
 pointer.leftDown();step();assert.equal(egg.held,1);
 assert.equal(cat.being.sprite.library===null,!recall);
 const script=cat.being.sprite,actions=script.trace=[];
 let baseline,observed;
 cat.trace={push([kind,id]){
  if(kind==='emotion'&&id===12){
   baseline={rng:w.random.state,index:script.tableIndex,actions:actions.length};return;
  }
  if(!baseline||kind!=='fear slider +0x18')return;
  const layer=actions.slice(baseline.actions).filter(row=>row[0]==='layer play');
  if(recall&&!layer.some(row=>row[2]===745))return;
  const player=egg.player,first=player.strip.frames.findIndex(frame=>frame.name==='WobblesA');
  observed={...baseline,after:w.random.state,indexAfter:script.tableIndex,layer,
   wobbles:player.words.slice(0,player.top).filter(frame=>frame===first).length};
 }};
 for(let i=0;i<650&&!observed;i++)step();
 assert.ok(observed,'expected the admitted in-egg wobble');
 assert.deepEqual([cat.inEgg,egg.held],[1,1]);
 assert.ok(observed.wobbles>0);
 if(!recall){
  const expected=createOddballzRandom(observed.rng);
  expected.next(); // +414 Extra Sounds draw even when +a0 has no script library.
  let count=0;while(count<expected.next()%3+1)count++;
  assert.deepEqual([observed.after,observed.wobbles],[expected.state,count]);
  assert.equal(observed.indexAfter,observed.index);assert.deepEqual(observed.layer,[]);
 }else{
  assert.equal(observed.layer[0][2],745);assert.notEqual(observed.indexAfter,observed.index);
 }
});

test('a loose stock Seismo-Ball pickup takes precedence over the tutorial hint due on the same tick',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,true,null,[],scene=>{
  scene.eggTipTables=new Map([['WA',readFileSync(new URL('eggs/WALRET/odd/text/WA.stb',tree))]]);
 });
 const {bigMetalBall:ball,textTips:tips}=w;
 step();pointer.moveTo(ball.middle.x,ball.middle.y);pointer.leftDown();step();
 assert.equal(ball.held,1);
 pointer.moveTo(560,240);step();step();pointer.leftUp();step();
 assert.deepEqual([ball.holder,ball.held,ball.speed],[null,0,0]);
 // 1140:2fd6 advances from 235c on the first tick starting above 140.
 // Leave the egg in the tray and wait for that clock through normal updates.
 for(let tick=0;tick<145&&tips.field8077<=140;tick++)step();
 assert.deepEqual([tips.field8083,tips.field8077],[0x235c,141]);
 const pickup=w.scene.stageContents.tipStrings.get(0x233d);
 const displayed=()=>Buffer.from(tips.tipBuffer.subarray(0,tips.tipBuffer.indexOf(0)));
 pointer.moveTo(ball.middle.x,ball.middle.y);pointer.leftDown();step();
 assert.equal(ball.held,1);assert.equal(tips.field8083,0x2366,'the tutorial advanced on the pickup tick');
 assert.deepEqual(displayed(),pickup);assert.equal(tips.field7f75,4);
 step();assert.deepEqual(displayed(),pickup);assert.equal(tips.field7f75,3);
});

test('recalling a named Walret from the Incubator restarts its authored hatch introduction',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(1,false,null,scene=>{
  scene.eggTipTables=new Map([['WA',readFileSync(new URL('eggs/WALRET/odd/text/WA.stb',tree))]]);
  scene.creatureProfiles={integers:new Map(),eggNames:new Map([['1/6','Wally']])};
 });
 const {cat,textTips:tips}=w;
 const text=()=>tips.tipBuffer?new TextDecoder('windows-1252').decode(tips.tipBuffer.subarray(0,tips.tipBuffer.indexOf(0))):'';
 const point=oddballzCreatureBallPoint(cat,36);
 pointer.moveTo(point.x,point.y);pointer.rightDown();step();
 assert.equal(text(),'Drop Oddballz in the funnel to put them away.');
 pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();pointer.rightUp();step();step();
 for(let tick=0;tick<180&&!cat.inEgg;tick++)step();
 assert.deepEqual([cat.inEgg,cat.shown,w.crate.out.length],[1,0,0]);
 w.publishShelfContents(); // The stage normally publishes the returned egg's hit rectangle on draw.
 const slot=oddballzCrateRects(w.crate,w.place).slots[6];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();
 pointer.leftDown();step();assert.equal(w.egg.held,1);
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let tick=0;tick<300&&cat.sm.state===0x54;tick++)step();
 assert.deepEqual([cat.sm.state,cat.age,w.shell.eggTray,w.shell.eggSlot],[0x53,1,1,6]);
 assert.equal(text(),'Walret is the most lovable oaf that ever hatched from an egg.');
 assert.equal(tips.field8077,0,'exitEgg restarts the selected egg tutorial clock');
});

test('right pickup of hatched Walret shows the authored funnel hint before the player returns it',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(1,false,null,scene=>{
  scene.eggTipTables=new Map([['WA',readFileSync(new URL('eggs/WALRET/odd/text/WA.stb',tree))]]);
 });
 const tip=w.textTips,expected=w.scene.stageContents.tipStrings.get(0x2389);
 const displayed=()=>tip.tipBuffer?.subarray(0,tip.tipBuffer.indexOf(0));
 assert.equal(expected.toString('latin1'),'Drop Oddballz in the funnel to put them away.');
 assert.notDeepEqual(displayed(),new Uint8Array(expected));
 const point=oddballzCreatureBallPoint(w.cat,36);
 pointer.moveTo(point.x,point.y);pointer.rightDown();step();
 assert.deepEqual([w.cat.held,w.cat.sm.state,tip.shown],[1,0x23,1]);
 assert.deepEqual(displayed(),new Uint8Array(expected));
 pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();
 assert.equal(w.crate.funnel,1);pointer.rightUp();step();step();
 for(let tick=0;tick<180&&!w.cat.inEgg;tick++)step();
 assert.deepEqual([w.cat.inEgg,w.cat.shown,w.crate.out],[1,0,[]]);
});

function restoreColorMenu(w,redraw=()=>{}){
 const menu=Object.assign(new EventTarget(),{hidden:true,querySelector:()=>({focus(){}})});
 const controls=Object.fromEntries(['everything','oddball','grubz','tube','lollipop'].map(id=>['odd-restore-'+id,new EventTarget()]));
 const doc=Object.assign(new EventTarget(),{getElementById:id=>id==='odd-restore-colors'?menu:controls[id]});
 bindOddballzRestoreColors(doc,w,redraw);
 assert.equal(menu.hidden,false);
 return id=>{controls['odd-restore-'+id].dispatchEvent(new Event('click'));};
}

test('a retail playpen without food tools can restore the saved coat of its hatched Walret',originalWalret,()=>{
 const {scene,random}=originalEggScene(),source=scene.creatures.get('WA').model;
 const balls=scene.header.balls,paint=[''+source.eyelidColour,''];
 const dyed=(source.colours[36]+40)%160;
 for(let i=0;i<balls;i++)paint.push(i===36?dyed+' 1':source.colours[i]+' 0');
 for(const [i,added] of source.added.entries())if(added.group===0)paint.push(source.colours[balls+i]+' 0');
 scene.creatureProfiles={paint:new Map([['WA',paint.join('\r\n')]])};
 const w=createOddballzWorld(scene,{width:1280,height:757},random),pointer=createOddballzPointer(),step=()=>updateOddballzWorld(w,pointer);
 const menu=Object.assign(new EventTarget(),{hidden:true,querySelector:()=>({focus(){}})}),controls=new Map();
 for(const id of ['everything','oddball','grubz','tube','lollipop'])controls.set('odd-restore-'+id,new EventTarget());
 const doc=Object.assign(new EventTarget(),{getElementById:id=>id==='odd-restore-colors'?menu:controls.get(id)});
 let redraws=0;
 assert.ok(!w.shelf.player&&!w.slimeFood&&!w.lollipop);
 bindOddballzRestoreColors(doc,w,()=>redraws++);
 pointer.moveTo(1014,589);step();step();pointer.leftDown();step();
 for(let n=0;n<20;n++){pointer.moveTo(pointer.x-25,pointer.y-8);step();}
 pointer.leftUp();step();
 for(let n=0;n<300&&w.cat.inEgg;n++)step();
 const {ballz,model}=w.cat.being;
 assert.deepEqual([w.cat.code,w.cat.shown,model.colours[36],ballz.paintFlags[36]],['WA',1,dyed,1]);
 assert.equal(menu.hidden,false);
 assert.deepEqual([...controls].filter(([,item])=>!item.hidden).map(([id])=>id),['odd-restore-oddball']);
 const before=w.updates;controls.get('odd-restore-oddball').dispatchEvent(new Event('click'));
 assert.notEqual(dyed,model.coloursBackup[36]);
 assert.deepEqual([model.colours[36],ballz.paintFlags[36],w.updates,redraws],[model.coloursBackup[36],0,before,1]);
});

async function cleanupMenu(w){
 const html=readFileSync(new URL('../../web/oddballz/index.html',import.meta.url),'utf8');
 const nodes=new Map(),doc={getElementById:id=>nodes.get(id)};
 for(const [,id] of html.matchAll(/ id="(oddballz-cleanup[^"]*)"/g))
  nodes.set(id,Object.assign(new EventTarget(),{hidden:true,focus(){doc.activeElement=this;}}));
 const control=nodes.get('oddballz-cleanup'),dialog=nodes.get('oddballz-cleanup-dialog');
 assert.ok(dialog,'Cleanup requires explicit player confirmation');
 const cancel=nodes.get('oddballz-cleanup-cancel'),yes=nodes.get('oddballz-cleanup-yes');
 dialog.show=()=>{assert.ok(!dialog.open);dialog.open=true;};
 dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new Event('close'));};
 let draws=0;
 const {bindOddballzCleanup}=await import('../../web/oddballz/app.js');
 bindOddballzCleanup(doc,w,()=>draws++);
 assert.equal(control.hidden,false);
 const click=node=>node.dispatchEvent(new Event('click'));
 return{open(){click(control);assert.equal(dialog.open,true);assert.equal(doc.activeElement,cancel);},
  cancel(){click(cancel);},escape(){dialog.dispatchEvent(new Event('cancel',{cancelable:true}));},yes(){click(yes);},
  closed(){assert.equal(dialog.open,false);assert.equal(doc.activeElement,control);},draws:()=>draws};
}

test('Cleanup Playpen shelves a loose stock Transformer while keeping the egg tray and Grub Jar intact',originalWalret,async()=>{
 const writes=[];
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,true,await loadStockOddballzTransformResolver(),[],scene=>{
  scene.writeCreatureProfile=scene.writeToyOptions=scene.writeEggInfo=delta=>writes.push(delta);
 });
 const gun=w.resolveSprite(16),jar=w.resolveSprite(15);step();
 pointer.moveTo(gun.middle.x,gun.middle.y);step();pointer.leftDown();step();assert.equal(gun.held,1);
 pointer.moveTo(430,320);step();step();step();pointer.leftUp();step();
 assert.deepEqual([gun.held,gun.holder,gun.shown],[0,null,1]);
 const jarBefore=[jar.holder,jar.shown,jar.z],tray=w.crate.tray;
 const menu=await cleanupMenu(w);
 const writesBefore=writes.length;
 menu.open();menu.cancel();menu.closed();
 assert.deepEqual([gun.holder,gun.shown,menu.draws()],[null,1,0]);
 menu.open();menu.yes();menu.closed();menu.yes();assert.equal(menu.draws(),1);
 assert.equal(gun.holder,w.shelf);assert.deepEqual([gun.shown,gun.z],[0,-11000]);
 assert.deepEqual([jar.holder,jar.shown,jar.z],jarBefore);
 assert.deepEqual([w.crate.tray,w.crate.out,w.cat.inEgg],[tray,[],1]);
 step();assert.equal(gun.holder,w.shelf);assert.equal(writes.length,writesBefore);
});

test('Cleanup Playpen takes hatched stock Walret back through idle while keeping its live egg slot',originalWalret,async()=>{
 const writes=[];
 const {w}=await hatchFirstRetailEgg('WALRET','WA',1,scene=>{
  scene.writeCreatureProfile=scene.writeToyOptions=scene.writeEggInfo=delta=>writes.push(delta);
 });
 const {cat,egg,crate,shelf}=w,age=cat.age,selected=[...crate.out],prior=cat.gs.history[0],saved=writes.length;
 assert.deepEqual([egg.holder===shelf,selected.length,cat.gs.state],[true,1,9]);
 const menu=await cleanupMenu(w),history=[...cat.gs.history];
 menu.open();menu.escape();menu.closed();
 assert.deepEqual([...cat.gs.history],history);assert.equal(cat.gs.state,9);assert.equal(menu.draws(),0);
 const published=cat.being.scriptBounds,poseSize={width:published.right-published.left,height:published.bottom-published.top};
 menu.open();menu.yes();menu.closed();
 assert.ok(cat.gs.history.some((state,i,history)=>state===5&&history[i+1]===prior),'the native global machine entered idle');
 assert.deepEqual(cat.baseSize,poseSize,'cleanup measures the live Walret pose for its next activity');
 assert.deepEqual([cat.code,cat.age,cat.inEgg,cat.shown,crate.out],['WA',age,0,1,selected]);
 assert.equal(writes.length,saved);
});

test('Everything restores the ready Grubs before the first egg is selected',originalWalret,()=>{
 const {w}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>{
  scene.colours=oddballzColourLookup(readOddballzPalette(readFileSync(new URL('common/base/text/PAL.out',tree))));
 });
 const {model,ballz}=w.cat.being;
 assert.equal(model.valid,0);assert.equal(model.eyelidColourBackup,undefined);
 const updates=w.updates,grubs=[9,10,11].map(type=>w.resolveSprite(type));
 assert.deepEqual(grubs.map(grub=>grub.field7f71),[7,11,5]);
 // Prepare the same body area painted by a Dropper contact with a loose Grub.
 for(const grub of grubs){
  paintOddballzBodyArea(grub,9,2,w);
  assert.ok(grub.ballz.paintFlags.some(Boolean));
 }
 restoreColorMenu(w)('everything');
 assert.deepEqual(grubs.map(grub=>grub.field7f71),[7,5,11]);
 for(const grub of grubs){
  assert.ok(!grub.ballz.paintFlags.some(Boolean));
  assert.equal(grub.model.colours[9],grub.model.coloursBackup[9]);
 }
 assert.equal(w.cat.being.ballz,ballz);assert.equal(model.eyelidColour,undefined);
 assert.equal(w.updates,updates);
});

async function stockWalretFlavorizerResponse(seed,expected){
 const {w,pointer,step}=hatchModernWalret(seed,true,await loadStockOddballzTransformResolver(),scene=>{
  useRetailWalretBrain(scene);
  scene.colours=oddballzColourLookup(readOddballzPalette(readFileSync(new URL('common/base/text/PAL.out',tree))));
 });
 const {cat}=w,drop=w.resolveSprite(23),{being}=cat;
 assert.equal(typeof w.processCatEvents,'function');
 pointer.moveTo(drop.middle.x,drop.middle.y);step();pointer.leftDown();step();
 assert.deepEqual([drop.held,drop.holder,w.shell.field404],[1,null,7]);
 const trace=being.sprite.trace=[],actions=new Map([[249,1039],[234,570]]);
 // Sustained coat contact can offer neutral flavour again. WA.RDB row 158
 // admits 234 and 249; keep the pointer on the coat until this reaction plays.
 for(let tick=0;tick<240&&!(cat.responsePacket[1]===158&&cat.field9273===expected);tick++){
  const point=oddballzCreatureBallPoint(being,36,cat.rect);
  pointer.moveTo(pointer.x+point.x-drop.middle.x,pointer.y+point.y-drop.middle.y-16);step();
 }
 assert.deepEqual(cat.responsePacket.slice(0,2),[23,158],JSON.stringify({packet:cat.responsePacket,history:w.brain.history}));
 assert.ok(actions.has(cat.field9273));
 assert.deepEqual([cat.gs.state,cat.sm.state],[26,79]);
 assert.ok(trace.some(([verb,id])=>verb==='play'&&id===actions.get(cat.field9273)));
 assert.ok(being.ballz.paintFlags.subarray(0,being.ballz.balls).includes(1));
 const response=cat.field9273;
 pointer.leftUp();step();return response;
}
test('stock Modvark grooms after the player paints its coat with a neutral Flavorizer swatch',originalWalret,async t=>{
 const {w,pointer,step}=await hatchAtStageRate(t)('MODVARK','AE',1,scene=>{
  const bytes=readFileSync(new URL('eggs/MODVARK/odx/text/AE.rdb',tree));
  scene.eggBrainTables=new Map([['AE',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
  scene.colours=oddballzColourLookup(readOddballzPalette(readFileSync(new URL('common/base/text/PAL.out',tree))));
 });
 const {cat,dropper}=w,{being}=cat;
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 assert.deepEqual([cat.field9223,cat.field9225,w.shell.field404+1],[12,5,8]);
 pointer.moveTo(dropper.middle.x,dropper.middle.y);step();pointer.leftDown();step();assert.equal(dropper.held,1);
 const trace=being.sprite.trace=[];
 for(let tick=0;tick<420&&!(cat.responsePacket[1]===158&&cat.field9273===211);tick++){
  const coat=oddballzCreatureBallPoint(cat,36);
  pointer.moveTo(pointer.x+coat.x-dropper.middle.x,pointer.y+coat.y-dropper.middle.y-16);step();
 }
 assert.deepEqual(cat.responsePacket.slice(0,3),[23,158,211],JSON.stringify(w.brain.history));
 assert.ok(being.ballz.paintFlags.subarray(0,being.ballz.balls).includes(1));
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType],[12,33,23]);
 assert.ok(trace.some(([kind,id])=>kind==='play'&&(id===295||id===543)));
 pointer.moveTo(1000,120);
 const poses=new Set();
 for(let tick=0;tick<90&&cat.gs.state===12&&poses.size<2;tick++){
  if(cat.shown)poses.add(being.body.state[0]);step();
 }
 assert.ok(poses.size>=2,'Modvark visibly advances its grooming script');
 pointer.leftUp();step();
 assert.deepEqual([dropper.held,cat.gs.state],[0,12]);
 const touch=bindStageTouch(w,pointer),balls=[36,2,3,6,12,13,24,25,26,29,32,33,38,39,40],regions=[3,4,8,9];
 let point=exposedPetContact(being,balls,regions,0);
 assert.ok(point,'Modvark exposes its coat while grooming');
 touch('pointerdown',7,point.x,point.y);step();
 assert.equal(cat.gs.state,6,'a free fingertip on the coat interrupts grooming');
 for(let tick=0;tick<160&&cat.sm.state!==48;tick++){
  point=exposedPetContact(being,balls,regions,tick%9-4)??point;
  touch('pointermove',7,point.x,point.y);step();
 }
 assert.deepEqual([cat.sm.state,cat.pettingHistory[0],cat.held,w.shell.left[0]],[48,2,0,1]);
 touch('pointerup',7,point.x,point.y);step();
 assert.deepEqual([cat.held,w.shell.left[0]],[0,0]);
});

function hatchLipsForNeutralFlavor(t,deferAmbientGestures=false){
 return hatchAtStageRate(t)('LIPS','LP',1,scene=>{
  scene.deferAmbientGestures=deferAmbientGestures;
  const bytes=readFileSync(new URL('eggs/LIPS/odx/text/LP.rdb',tree));
  const bank=readOddballzSpeciesBrain(bytes,scene.brainDefaults);
  const row=new DataView(bank.events.buffer,bank.events.byteOffset+158*20,20);
  assert.deepEqual(Array.from({length:10},(_,i)=>row.getInt16(i*2,true)),[50,210,30,100,235,10,100,249,50,100]);
  scene.eggBrainTables=new Map([['LP',{RDB:bank}]]);
  scene.colours=oddballzColourLookup(readOddballzPalette(readFileSync(new URL('common/base/text/PAL.out',tree))));
 });
}
test('stock Lips runs action 346 for the directed authored neutral flavor choice 210',originalWalret,async t=>{
 const {w,step}=await hatchLipsForNeutralFlavor(t),{cat}=w;
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 w.brain.forced=210;
 w.event(158);processOddballzCatEvents(w);
 assert.deepEqual(cat.responsePacket.slice(0,3),[23,158,210]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.being.sprite.history[0]],[26,79,346]);
});

test('stock Quadrapus hears a Flavorizer throw only above the post-friction speed cutoff',originalWalret,async t=>{
 const hatch=hatchAtStageRate(t);
 for(const [delta,event] of [[58,154],[59,155]]){
  const {w,pointer,step}=await hatch('QUADRPUS','QP',1,scene=>{
   const bytes=readFileSync(new URL('eggs/QUADRPUS/odx/text/QP.rdb',tree));
   scene.eggBrainTables=new Map([['QP',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
  });
  const {cat,dropper,brain}=w;
  for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
  assert.equal(dropper.holder,w.shelf);
  pointer.moveTo(dropper.middle.x,dropper.middle.y);step();pointer.leftDown();step();
  assert.deepEqual([dropper.held,w.held,dropper.holder],[1,1,null]);
  pointer.moveTo(320,170);step();step();
  const from=dropper.middle.x,heard=cat.heard.length,selected=[],choose=brain.chooseEvent;
  brain.chooseEvent=id=>{
   const packet=choose(id);
   if(id===155)selected.push([packet[2],packet[5]]);
   return packet;
  };
  // 1158:9b86 runs the physical update first. The native data at
  // DS:456e is 50.0, between 58*0.85 and 59*0.85 after one slide.
  pointer.moveTo(320+delta,170);pointer.leftUp();step();
  assert.deepEqual([dropper.held,w.held,dropper.holder],[0,0,null]);
  assert.equal(dropper.speed,delta*0.85);
  assert.ok(dropper.middle.x>from,'the Flavorizer slides on the release tick');
  const releaseEvents=cat.heard.slice(heard).filter(([kind,id])=>kind==='event'&&(id===154||id===155));
  assert.deepEqual(releaseEvents,[['event',event]]);
  if(event===155){
   const row=new DataView(brain.events.buffer,brain.events.byteOffset+155*20,20);
   assert.deepEqual(Array.from({length:10},(_,i)=>row.getInt16(i*2,true)),[99,196,80,100,183,20,100,195,10,100]);
   assert.equal(selected.length,1);
   assert.ok([196,183,195].includes(selected[0][0]),JSON.stringify(selected));
   assert.equal(selected[0][1],99);
  }else assert.deepEqual(selected,[]);
 }
});

for(const [stroke,title] of [
 [null,'stock Lips pounces on and holds the Flavorizer during the player’s starting-swatch stroke'],
 ['grip','sliding the still-pressed hand onto stock Lips releases the Flavorizer during wrestling'],
 ['before','stock Lips drops the captured Flavorizer when the player strokes its coat'],
 ['after','stock Lips accepts a coat stroke after throwing the Flavorizer without throwing it twice'],
])test(title,originalWalret,async t=>{
 const {w,pointer,step}=await hatchLipsForNeutralFlavor(t,true);
 const {cat,dropper}=w;
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 const throwing=stroke==='before'||stroke==='after';
 // Three normal idle updates before pickup lead to a throw on this stock
 // visit. Immediate pickup instead gives the player time to interrupt wrestling.
 if(throwing)for(let tick=0;tick<3;tick++)step();
 assert.deepEqual([cat.field9223,cat.field9225,w.shell.field404+1],[4,7,8]);
 const after=w.afterScript;let capture;
 w.afterScript=function(...args){
  if(!capture&&cat.gs.state===1&&cat.sm.state===5&&cat.attachedType===23){
   capture={packet:cat.responsePacket.slice(0,3),ball:cat.attachedBall,tracking:cat.trackAttachment,target:cat.field94d1,held:w.held};
  }
  return after.apply(this,args);
 };
 pointer.moveTo(dropper.middle.x,dropper.middle.y);step();pointer.leftDown();step();
 assert.equal(dropper.held,1);
 // The pounce cue takes the Flavorizer out of the hand (10c0:38da, +104(0))
 // some updates before the pounce ends and local 5 begins. From then on the
 // still-pressed hand is empty, and over the coat it is a stroke on the next
 // update: 10c0:28a9 calls +208 (10e0:0000) in every global but 0x1b, and
 // 1130:06ab finds nothing held. The trace of this visit shows it: attached at
 // update 112, global 6 at 113. Steering the hand by its offset to a toy it no
 // longer holds put it on the coat, so the hand is taken clear of Lips instead.
 for(let i=0;i<420&&!capture;i++){
  if(dropper.held){
   const coat=oddballzCreatureBallPoint(cat,36);
   pointer.moveTo(pointer.x+coat.x-dropper.middle.x,pointer.y+coat.y-dropper.middle.y-16);
  }else if(cat.attachedType===23)pointer.moveTo(cat.middle.x<640?1200:80,80);
  step();
 }
 assert.deepEqual(capture,{packet:[23,151,196],ball:66,tracking:1,target:23,held:0},JSON.stringify(w.brain.history));
 if(stroke==='grip'){
  // Local 5 has already ticked into local 6. The next native +208
  // receives this stroke before the wrestling script takes another step.
  assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,dropper.held,w.held,w.shell.left[0]],[1,6,23,0,0,1]);
  const r=dropper.rect,coat=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3],[3,4,8,9],0,
   (x,y)=>x<r.left||x>r.right||y<r.top||y>r.bottom);
  assert.ok(coat,'the held toy leaves a reachable coat patch');
  pointer.moveTo(coat.x,coat.y);step();
  assert.deepEqual([cat.gs.state,cat.gs.history[1]],[6,1]);
  assert.deepEqual([cat.attachedType,cat.attachedBall,dropper.field5f,dropper.held],[0,-1,0,0]);
  assert.ok(dropper.speed>0);pointer.leftUp();step();return;
 }
 pointer.leftUp();step();
 if(stroke){
  // Wait for the authored transfer to the throwing grip, before cue five.
  for(let tick=0;tick<120&&cat.gs.state===1&&cat.attachedType===23&&cat.sm.state!==8;tick++)step();
  assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,cat.attachedBall,dropper.held],[1,8,23,23,0]);
  let reads=0,readsAfterLaunch;
  if(stroke==='after'){
   // Cue five resolves +94d1 for the launch and gaze. A second +358
   // on exit would read the saved target again after the toy is loose.
   let target=cat.field94d1;
   Object.defineProperty(cat,'field94d1',{configurable:true,enumerable:true,
    get(){reads++;return target;},set(value){target=value;}});
   for(let n=0;n<120&&cat.sm.state===8&&cat.attachedType===23;n++)step();
   assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,dropper.field5f],[1,8,0,0],
    'cue five launched the Flavorizer before the throw action ended');
   assert.ok(dropper.speed>0&&reads>0);readsAfterLaunch=reads;
  }
  const coat=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3],[3,4,8,9],0,
   (x,y)=>x<dropper.rect.left||x>dropper.rect.right||y<dropper.rect.top||y>dropper.rect.bottom);
  assert.ok(coat,'an exposed coat patch clear of the Flavorizer');
  pointer.moveTo(coat.x,coat.y);pointer.leftDown();step();
  assert.deepEqual(Array.from(cat.gs.history.slice(0,2)),[6,1]);
  assert.deepEqual([cat.attachedType,cat.attachedBall,dropper.field5f,dropper.held],[0,-1,0,0]);
  if(stroke==='after')assert.equal(reads,readsAfterLaunch,'the interruption left the already launched Flavorizer alone');
  pointer.leftUp();step();
 }
});

test('stock Lips reacts to its favorite Flavorizer swatch on the playpen floor',originalWalret,async t=>{
 const {w,pointer,step}=await hatchAtStageRate(t)('LIPS','LP',1,scene=>{
  const bytes=readFileSync(new URL('eggs/LIPS/odx/text/LP.rdb',tree));
  scene.eggBrainTables=new Map([['LP',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
  scene.colours=oddballzColourLookup(readOddballzPalette(readFileSync(new URL('common/base/text/PAL.out',tree))));
 });
 const {cat,dropper}=w;
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 assert.deepEqual([cat.field9223,w.shell.field404+1],[4,8]);
 for(const flavor of [7,6,5,4]){
  const arrow=w.shelf.contents.buttons[7];
  pointer.moveTo((arrow.left+arrow.right)>>1,(arrow.top+arrow.bottom)>>1);step();
  pointer.leftDown();step();pointer.leftUp();step();
  assert.equal(dropper.field7f71,flavor);
 }
 pointer.moveTo(dropper.middle.x,dropper.middle.y);step();pointer.leftDown();step();assert.equal(dropper.held,1);
 for(let tick=0;tick<240&&!(cat.responsePacket[1]===159&&cat.field9273===190);tick++){
  const coat=oddballzCreatureBallPoint(cat,36);
  pointer.moveTo(pointer.x+coat.x-dropper.middle.x,pointer.y+coat.y-dropper.middle.y-16);step();
 }
 assert.deepEqual(cat.responsePacket.slice(0,3),[23,159,190],JSON.stringify(w.brain.history));
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.being.sprite.history[0]],[26,79,709]);
 assert.ok(cat.being.ballz.paintFlags.subarray(0,cat.being.ballz.balls).includes(1));
 pointer.leftUp();step();
});

test('stock Zott returns to idle when a Transformer shot selects response 204',originalWalret,async t=>{
 const {w,pointer,step}=await hatchAtStageRate(t)('ZOTT','AN',15,scene=>{
  const bytes=readFileSync(new URL('eggs/ZOTT/odx/text/AN.rdb',tree));
  scene.eggBrainTables=new Map([['AN',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {cat}=w,gun=w.resolveSprite(16);
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 // A Grub presenting from the Jar can interrupt idle in the very same tick.
 // Hidden Grubs stay home while their second slider is at least 50 (1100:03ff).
 for(const type of [9,10,11]){
  const grub=w.resolveSprite(type);assert.equal(grub.sm.state,1);grub.sliders[1].setValue(100);
 }
 pointer.moveTo(gun.middle.x,gun.middle.y);step();pointer.leftDown();step();assert.equal(gun.held,1);
 for(let tick=0;tick<4;tick++){pointer.moveTo(pointer.x+280-gun.middle.x,pointer.y+90-gun.middle.y);step();}
 // The launch has priority 50. Let the stronger pickup response finish before releasing.
 for(let tick=0;tick<120&&cat.emotionCooldown>0&&cat.responsePacket[5]>50;tick++)step();
 // Row 63 offers 204 at weight 30 of 160. Select it on the shot so the
 // preceding release and subsequent impact retain their own authored choices.
 const choose=w.brain.chooseEvent;
 w.brain.chooseEvent=event=>{if(event===63)w.brain.forced=204;return choose(event);};
 const start=cat.heard.length;let before=Array.from(cat.gs.history);
 pointer.leftUp();step();assert.equal(gun.held,0);
 const selected=()=>w.brain.history.some(row=>row[1]===63&&row[2]===204);
 for(let tick=0;tick<80&&!selected();tick++){before=Array.from(cat.gs.history);step();}
 const events=cat.heard.slice(start).filter(([verb])=>verb==='event').map(([,id])=>id);
 assert.ok(events.includes(63)&&selected(),JSON.stringify({events,history:w.brain.history,packet:cat.responsePacket}));
 assert.deepEqual(cat.responsePacket.slice(0,2),[16,63]);
 assert.deepEqual(cat.learningPacket.slice(0,3),[16,63,204]);
 assert.equal(cat.gs.state,5,JSON.stringify({before,globals:[...cat.gs.history],locals:[...cat.sm.history],target:cat.targetType,events,packet:cat.responsePacket,learning:cat.learningPacket}));assert.deepEqual(Array.from(cat.gs.history),[5,...before.slice(0,-1)]);
 // GS5 directs 204 through locals 15/16. The first wall action consumes
 // the live response word, while the Brain retains the authored selection.
 for(let tick=0;tick<90&&cat.field9273===204;tick++)step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[16,63,-1]);
});

for(const retrieve of [false,true])test(retrieve?'the player retrieves a loose Transformer during stock Zott’s natural chase':
 'stock Zott responds to a fast floor throw of the Transformer',originalWalret,async t=>{
 // The throw selects chase (197) on this visit, after a different shelf-pickup response.
 const {w,pointer,step}=await hatchAtStageRate(t)('ZOTT','AN',60,scene=>{
  const bytes=readFileSync(new URL('eggs/ZOTT/odx/text/AN.rdb',tree));
  scene.eggBrainTables=new Map([['AN',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {cat}=w,gun=w.resolveSprite(16);
 const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+60*20,20);
 assert.deepEqual(Array.from({length:10},(_,i)=>row.getInt16(i*2,true)),[99,195,50,100,197,50,100,196,50,100]);
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 const evidence=()=>JSON.stringify({packet:cat.responsePacket,learned:cat.learningPacket,history:w.brain.history,
  activity:[cat.gs.state,cat.sm.state,cat.targetType],gun:gun.middle,cat:cat.middle});
 pointer.moveTo(gun.middle.x,gun.middle.y);step();pointer.leftDown();step();assert.equal(gun.held,1);
 const fromX=Math.max(260,Math.min(w.stage.width-260,cat.middle.x));
 const y=Math.max(130,Math.min(w.stage.height-100,cat.middle.y+70));
 // Throw left from Zott's left edge. The gun fires left as well, so its
 // projectile travels away from the creature during the chase.
 const releaseX=Math.max(110,Math.min(fromX-50,cat.rect.left-15));
 pointer.moveTo(releaseX+85,y);step();step();
 const heard=cat.heard.length;
 pointer.moveTo(releaseX,y);pointer.leftUp();step();
 assert.deepEqual([gun.holder,gun.held,w.held],[null,0,0]);
 assert.ok(cat.heard.slice(heard).some(([kind,id])=>kind==='event'&&id===60),'gun +f4 classified the floor release as a throw');
 for(let n=0;n<4&&cat.learningPacket?.[1]!==60;n++)step();
 assert.deepEqual(cat.learningPacket?.slice(0,3),[16,60,197],evidence());
 assert.deepEqual([cat.gs.state,cat.targetType,cat.field94b5],[16,16,16],evidence());
 // Compare both Cat positions with the same toy position. A sliding gun
 // alone cannot satisfy the travel check.
 assert.equal(cat.sm.state,24);
 let moved=false,caught=false;
 for(let n=0;n<1000&&(cat.gs.state===16||cat.attachedType===16);n++){
  const previous={...cat.middle};step();
  const distance=p=>Math.hypot(p.x-gun.middle.x,p.y-gun.middle.y);
  if(n<180&&cat.gs.state===16&&cat.sm.state===25&&cat.targetType===16&&distance(cat.middle)<distance(previous))moved=true;
  if(retrieve&&moved&&!cat.attachedType&&gun.holder===null){
   // Click the actual loose toy while the Cat is still approaching it.
   pointer.moveTo(gun.middle.x,gun.middle.y);pointer.leftDown();step();
   assert.deepEqual([w.held,gun.held,gun.field5f,cat.attachedType],[1,1,0,0],evidence());
   pointer.moveTo(gun.middle.x,gun.middle.y-45);step();step();pointer.leftUp();step();
   assert.deepEqual([w.held,gun.held,gun.holder],[0,0,null]);return;
  }
  if(!caught&&cat.attachedType===16){
   assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedBall,gun.field5f],[16,4,66,1]);caught=true;
  }
 }
 assert.ok(moved,'Zott did not travel toward the thrown Transformer: '+evidence());
 assert.equal(retrieve,false,'the player never reached the loose gun during the chase');
 assert.ok(caught,'Zott never caught the gun: '+evidence());
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType],[7,23,0]);
 assert.deepEqual([gun.field5f,gun.held,gun.shown,gun.holder],[0,0,1,null]);
 assert.ok(gun.speed>0,'the released Transformer is moving across the floor');
});

async function poisonStockZott(t,{seed=1,seriousness,age,deferAmbientGestures=false}={}){
 const {w,pointer,step}=await hatchAtStageRate(t)('ZOTT','AN',seed,scene=>{
  scene.deferAmbientGestures=deferAmbientGestures;
  const bytes=readFileSync(new URL('eggs/ZOTT/odx/text/AN.rdb',tree));
  scene.eggBrainTables=new Map([['AN',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
  scene.colours=oddballzColourLookup(readOddballzPalette(readFileSync(new URL('common/base/text/PAL.out',tree))));
  if(seriousness!==undefined||age!==undefined){
   const {tray,slot}=scene.eggs[0],prefix=tray+'/'+(slot-1)+'/';
   const rows=stockVisitDateRows();
   if(seriousness!==undefined)rows.push([9,seriousness]);
   if(age!==undefined)rows.push([20,age]);
   scene.creatureProfiles={integers:new Map(rows.map(([id,value])=>[prefix+id,value]))};
  }
 });
 const {cat,dropper}=w;
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 assert.equal(cat.field9225,11);
 const eyes=[12,13].map(type=>w.resolveSprite(type));
 assert.deepEqual(eyes.map(eye=>[eye.shown,eye.holder===w.resolveSprite(3),eye.behavior.state]),[[0,true,1],[0,true,1]]);
 for(const flavor of [9,10,11]){
  const arrow=w.shelf.contents.buttons[8];
  pointer.moveTo((arrow.left+arrow.right)>>1,(arrow.top+arrow.bottom)>>1);step();
  pointer.leftDown();step();pointer.leftUp();step();
  assert.equal(dropper.field7f71,flavor);
 }
 pointer.moveTo(dropper.middle.x,dropper.middle.y);step();pointer.leftDown();step();
 assert.equal(dropper.held,1);
 const selected=()=>w.brain.history.some(packet=>packet[1]===160&&packet[2]===90);
 for(let tick=0;tick<240&&!selected();tick++){
  const coat=oddballzCreatureBallPoint(cat,36);
  pointer.moveTo(pointer.x+coat.x-dropper.middle.x,pointer.y+coat.y-dropper.middle.y-16);step();
 }
 assert.ok(selected(),JSON.stringify(w.brain.history));
 assert.ok(w.brain.recent.some(([event,flavor])=>event===160&&flavor===11));
 assert.ok(cat.being.ballz.paintFlags.subarray(0,cat.being.ballz.balls).includes(1));
 const loose=eyes.filter(eye=>eye.shown&&eye.holder===null);
 assert.ok(loose.length,'the poison reaction left a visible, loose eye on the playpen floor');
 for(const eye of loose){
  assert.equal(eye.z,10000);
  assert.ok(eye.field825d>=0&&eye.field825d<w.stage.width&&eye.field825f>=0&&eye.field825f<w.stage.height,
   'the original eye launch point is on the stage');
  assert.ok(eye.rect.left<eye.rect.right&&eye.rect.top<eye.rect.bottom);
 }
 pointer.leftUp();step();assert.equal(dropper.held,0);
 return {w,step,pointer,eyes};
}
test('stock Zott reacts to its poison Flavorizer swatch on the playpen floor',originalWalret,async t=>{
 await poisonStockZott(t);
});

async function placeLooseZottEye(t,deferAmbientGestures=false){
 const {w,step,pointer,eyes}=await poisonStockZott(t,{seriousness:10,deferAmbientGestures});
 const eye=w.list.findLast(owner=>eyes.includes(owner)&&owner.shown&&owner.holder===null);
 pointer.moveTo(eye.middle.x,eye.middle.y);pointer.leftDown();step();
 assert.equal(eye.held,1);
 // Keep the eye outside Zott's return rectangle and the leftward shot away from the shelf.
 const x=w.cat.middle.x<w.stage.width/2?w.stage.width-240:180;
 pointer.moveTo(x,140);step();step();step();pointer.leftUp();step();
 assert.deepEqual([eye.held,eye.shown,eye.holder],[0,1,null]);
 return {w,step,pointer,eye};
}

test('the player fires the Transformer at a loose eye ejected by stock Zott',originalWalret,async t=>{
 const {w,step,pointer,eye}=await placeLooseZottEye(t,true);
 const gun=w.resolveSprite(16),beam=w.rayBullet;
 pointer.moveTo(gun.middle.x,gun.middle.y);step();pointer.leftDown();step();assert.equal(gun.held,1);
 for(let i=0;i<4;i++){
  pointer.moveTo(pointer.x+eye.middle.x+95-gun.middle.x,pointer.y+eye.middle.y-15-gun.middle.y);step();
 }
 const events=w.cat.heard.length;
 pointer.leftUp();step();
 let beforeHit;
 for(let i=0;i<40&&!beam.contacts[eye.type];i++){
  beforeHit=[eye.type,eye.sm.state,eye.behavior.state,eye.speed];step();
 }
 const heard=w.cat.heard.slice(events).filter(([verb])=>verb==='event').map(([,id])=>id);
 assert.equal(beam.contacts.indexOf(1),eye.type,JSON.stringify({eye:eye.middle,gun:gun.middle,beam:beam.middle,heard}));
 assert.deepEqual([beam.holder===w.limboSprite,eye.shown,eye.holder],[true,1,null]);
 assert.ok(heard.includes(63)&&heard.includes(66));
 assert.deepEqual(beforeHit,[12,3,2,0]);
 assert.deepEqual([eye.type,eye.sm.state,eye.behavior.state,eye.speed],[12,5,2,50]);
 const before={...eye.middle};step();
 assert.notDeepEqual(eye.middle,before,'the loose eye moved on the next physical update');
});

test('the player hits a loose eye ejected by stock Zott with Snow from the Fire toy',originalWalret,async t=>{
 const {w,step,pointer,eye}=await placeLooseZottEye(t),{snow,cat}=w,fire=w.resolveSprite(22);
 assert.equal(fire.holder,w.shelf);assert.equal(snow.holder,w.limboSprite);
 pointer.moveTo(fire.middle.x,fire.middle.y);step();pointer.leftDown();step();assert.equal(fire.held,1);
 // Fire's launch is twelve pixels above the toy. At the second flight update
 // Snow has travelled eighty pixels left and has published its model bounds.
 for(let i=0;i<4;i++){
  pointer.moveTo(pointer.x+eye.middle.x+80-fire.middle.x,pointer.y+eye.middle.y+12-fire.middle.y);step();
 }
 const start=cat.heard.length;
 pointer.leftUp();step();assert.equal(fire.held,0);
 let preHit;
 for(let i=0;i<40&&!snow.field7fc3;i++){
  preHit=[eye.speed,eye.field823b];step();
 }
 const events=cat.heard.slice(start).filter(([kind])=>kind==='event').map(([,id])=>id);
 assert.equal(snow.contacts?.findIndex(Boolean),eye.type,JSON.stringify({events,eye:eye.rect,fire:fire.rect,snow:snow.rect}));
 assert.ok(events.includes(147)&&events.indexOf(150)>events.indexOf(147));
 assert.deepEqual([snow.field7f73,snow.field7fc3,snow.soundRequest.id,eye.held,eye.shown,eye.holder],[0,1,47,0,1,null]);
 assert.equal(preHit[0],0);assert.equal(eye.speed,50);
 assert.equal(eye.field823b,Math.min(100,preHit[1]+30));
 const before={...eye.middle};step();assert.notDeepEqual(eye.middle,before);
 // Snow's impact continues at the hit point. The player can take the
 // displaced physical Eye from its new position before that animation ends.
 assert.equal(snow.field7fc3,1);assert.equal(snow.holder,null);
 pointer.moveTo(eye.middle.x,eye.middle.y);pointer.leftDown();step();
 assert.deepEqual([w.held,eye.held,eye.field8235,snow.held],[1,1,5,0]);
 pointer.moveTo(cat.middle.x,cat.middle.y);step();
 assert.deepEqual([eye.shown,eye.holder],[1,null]);
 pointer.leftUp();step();
 const shape=eye.type===12?70:72;
 assert.deepEqual([w.held,eye.held,eye.shown,eye.holder===w.resolveSprite(3),eye.soundRequest.id,w.shapePercentages[shape]],
  [0,0,0,true,67,0]);
 for(let tick=0;tick<120&&snow.holder===null;tick++)step();
 assert.deepEqual([snow.holder===w.limboSprite,snow.field7f73,snow.field7fc3,snow.model.field7881],[true,0,0,0]);
});

test('the player returns a loose eye to stock Zott by holding it over the coat and releasing',originalWalret,async t=>{
 const {w,step,pointer,eyes}=await poisonStockZott(t,{seriousness:10}),{cat}=w;
 const eye=w.list.findLast(owner=>eyes.includes(owner)&&owner.shown&&owner.holder===null);
 assert.ok(eye);
 const home=w.resolveSprite(3),shape=eye.type===12?70:72;
 pointer.moveTo(eye.middle.x,eye.middle.y);pointer.leftDown();step();
 assert.deepEqual([eye.held,w.held,eye.field8235],[1,1,5]);
 pointer.moveTo(cat.middle.x,cat.middle.y);step();
 // 1108:1b55 checks the held eye rectangle on release against the Cat
 // rectangle extended 50 pixels upward. Merely hovering keeps the eye out.
 assert.deepEqual([eye.held,eye.shown,eye.holder],[1,1,null]);
 const r=cat.rect,f=eye.rect;
 assert.ok(Math.max(r.left,f.left)<Math.min(r.right,f.right)&&Math.max(r.top-50,f.top)<Math.min(r.bottom,f.bottom));
 pointer.leftUp();step();
 assert.deepEqual([w.held,eye.held,eye.shown,eye.holder===home,eye.sm.state,eye.soundRequest.id,w.shapePercentages[shape]],
  [0,0,0,true,1,67,0]);
});

function returnFrontStockZottEye({w,step,pointer,eyes}){
 const loose=eyes.filter(eye=>eye.shown&&eye.holder===null);
 if(loose.length===2){
  // Local 81 plays the blind animation until one eye is back.
  const eye=w.list.findLast(owner=>loose.includes(owner));
  pointer.moveTo(eye.middle.x,eye.middle.y);pointer.leftDown();step();
  assert.equal(eye.held,1);
  pointer.moveTo(w.cat.middle.x,w.cat.middle.y);step();pointer.leftUp();step();
  assert.deepEqual([eye.shown,eye.holder===w.resolveSprite(3)],[0,true]);
 }
}

async function catchStockZottEye(t){
 // The saved adult's youth-trip threshold is zero at 10f0:3998.
 // Keep the pursued eye out until the catch. A loose eye can reach Zott on
 // its own and leave the walk chasing the other eye on the next ejection.
 const stage=await poisonStockZott(t,{seed:5,seriousness:10,age:100}),{w,step:advance,eyes}=stage,{cat}=w;
 assert.equal(cat.age,100);
 assert.equal(cat.being.model.oddLoveBreedName,'Jester');
 returnFrontStockZottEye(stage);
 const homebound=eyes.find(eye=>eye.shown&&eye.holder===null),home=w.resolveSprite(3);
 assert.ok(homebound,'one eye is still on the floor after the first poison response');
 const pursued=eyes.find(eye=>eye!==homebound),shape=homebound.type===12?70:72;
 const returned=eye=>!eye.shown&&eye.holder===home&&eye.sm.state===1;
 const returnCues=new Map();
 for(const eye of eyes){
  const admit=eye.sound.admit;
  t.mock.method(eye.sound,'admit',function(request,shell){
   if(request.id===67)returnCues.set(eye,w.updates);
   return admit.call(this,request,shell);
  });
 }
 const returnedWithCue=eye=>returnCues.get(eye)===w.updates-1;
 const scans=[];
 let pendingScan;
 const step=()=>{
  const interval=cat.field9199,countdown=cat.field920f,local=cat.sm.state,heard=cat.heard.length;
  assert.equal(w.dropper.held,0);
  advance();
  if(pendingScan){
   if(cat.responsePacket[1]===160&&cat.emotionCooldown===112){
    pendingScan.packet=cat.responsePacket.slice(0,3);
    pendingScan.globals=[...cat.gs.history.slice(0,3)];
   }
   pendingScan=undefined;
  }
  if(cat.field9199!==interval){
   assert.equal(countdown%(14*interval),0);
   assert.equal(cat.field9199,interval<8?interval+1:interval*2);
   assert.ok(cat.heard.slice(heard).some(([kind,id])=>kind==='event'&&id===160));
   pendingScan={update:w.updates,local};scans.push(pendingScan);
  }
 };
 let firstReturned=false,walked=false,caught=false;
 const seen=new Set();
 for(let tick=0;tick<600&&!caught;tick++){
  step();seen.add([cat.gs.state,cat.sm.state,cat.targetType].join('/'));
  if(!firstReturned&&returned(homebound)){
   assert.deepEqual([homebound.held,returnedWithCue(homebound),w.shapePercentages[shape]],[0,true,0]);firstReturned=true;
  }
  // Local 81 reads both eyes when it first selects this walk. A later
  // periodic poison response can eject the sibling while pursuit continues.
  if(!walked&&firstReturned&&cat.gs.state===16&&cat.sm.state===25&&cat.targetType===pursued.type){
   assert.equal(cat.gs.history[1],27);
   assert.deepEqual([pursued.shown,pursued.holder,returned(homebound)],[1,null,true]);walked=true;
  }
  if(walked&&cat.sm.state===80&&cat.attachedType===pursued.type){
   assert.equal(cat.attachedBall,66);caught=true;
  }
 }
 assert.ok(caught,JSON.stringify({firstReturned,walked,states:[...seen]}));
 return {w,step,pursued,returned,returnedWithCue,scans};
}

function strokeStockZottsCapturedEye({w,step,pointer},eye,activity,local){
 const {cat}=w;
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,w.held],[activity,local,eye.type,0]);
 assert.equal(cat.attachedBall,local===3&&cat.being.model.swatType===1?7:66);
 const coatBalls=Array.from({length:65},(_,ball)=>ball);
 let point;
 for(let tick=0;tick<12&&cat.gs.state===activity&&cat.sm.state===local&&cat.attachedType===eye.type;tick++){
  // Keep the pointer outside the captured eye and other visible objects.
  const blockers=w.list.filter(owner=>owner!==cat&&owner.shown&&owner.field5b).map(owner=>owner.rect);
  point=exposedPetContact(cat.being,coatBalls,[3,4,8,9],0,(x,y)=>
   x>=0&&x<w.stage.width&&y>=0&&y<w.stage.height&&blockers.every(r=>x<r.left||x>r.right||y<r.top||y>r.bottom));
  if(point)break;
  step();
 }
 assert.ok(point,'Zott must expose a coat point before restoring the captured eye');
 const other=w.resolveSprite(eye.type===12?13:12),otherShape=other.type===12?70:72;
 const siblingState=()=>[other.shown,other.holder?.type??null,other.held,other.field5f,w.shapePercentages[otherShape]];
 const siblingBefore=siblingState();
 pointer.moveTo(point.x,point.y);if(!pointer.left)pointer.leftDown();step();
 assert.deepEqual([...cat.gs.history.slice(0,2)],[6,activity]);
 assert.deepEqual([cat.attachedType,cat.attachedBall,eye.field5f,eye.held,eye.shown,eye.holder],[0,-1,0,0,1,null]);
 assert.equal(w.shapePercentages[eye.type===12?70:72],100,'the interrupted return kept the eye detached');
 assert.deepEqual(siblingState(),siblingBefore,'the stroke leaves the other eye and its shape untouched');
}

function stockZottEyeRecoverySample(w,eye){
 const {cat}=w,{sprite,body}=cat.being;
 return {update:w.updates,activity:[cat.gs.state,cat.sm.state],eye:[eye.type,eye.sm.state,eye.field8239,eye.field823d],
  catMiddle:{...cat.middle},eyeMiddle:{...eye.middle},yaw:body.state[9],waypoint:[cat.field94b1,cat.field94b5,cat.field94b9],
  contact:sprite.targetSprite===eye?body.targetRectangle(sprite.targetWidth,sprite.targetHeight,sprite.targetDivisor):null};
}

function offerStockZottEyeForCatch({w,step,pointer},eye,activity,readyLocal){
 pointer.moveTo(eye.middle.x,eye.middle.y);pointer.leftDown();step();
 assert.equal(eye.held,1);
 const {cat}=w,{body,sprite}=cat.being;
 const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
 const aim=(x,y)=>{
  const heldAnchor=oddballzCreatureBallPoint(eye,14,eye.rect);
  pointer.moveTo(clamp(x+heldAnchor.x-eye.middle.x,0,w.stage.width-1),clamp(y+heldAnchor.y-eye.middle.y,0,w.stage.height-1));
 };
 const clearX=()=>{
  const halfWidth=Math.ceil((eye.rect.right-eye.rect.left)/2)+10;
  return [cat.rect.left-halfWidth,cat.rect.right+halfWidth];
 };
 const ready=()=>cat.sm.state===readyLocal||(readyLocal===2&&cat.sm.state===3);
 for(let tick=0;tick<100&&cat.gs.state===activity&&!ready();tick++){
  const {width,height}=cat.baseSize;
  const window=sprite.targetSprite===eye&&sprite.targetDivisor>0
   ?body.targetRectangle(sprite.targetWidth,sprite.targetHeight,sprite.targetDivisor)
   :body.targetRectangle(2*width,2*height,activity===16?1:4);
  if(activity===16){
   // The divisor-one contact rectangle moves a full diagonal to the side
   // as the Cat turns. Stay below its nose to keep both touch and the
   // native short-distance chase check possible when the gait completes.
   const nose=oddballzCreatureBallPoint(cat.being,cat.being.model.keyBalls.nose,cat.rect);
   const halfHeight=Math.ceil((eye.rect.bottom-eye.rect.top)/2);
   aim(clamp(nose.x,window.left+12,window.right-12),
    clamp(cat.rect.bottom+halfHeight+10,window.top+12,window.bottom-12));
  }else{
   const centre=(window.left+window.right)>>1;
   const safeX=clearX().filter(x=>x>=window.left+12&&x<=window.right-12);
   aim(safeX.length?safeX.reduce((a,b)=>Math.abs(a-centre)<Math.abs(b-centre)?a:b):centre,
    clamp(cat.middle.y,window.top+12,window.bottom-12));
  }
  step();
 }
 assert.ok(cat.gs.state===activity&&ready(),JSON.stringify({target:cat.targetType,contact:stockZottEyeRecoverySample(w,eye)}));
 if(activity===16){
  // 10c8:02db checks the hand's actual eye at the catch cue. Keep it
  // there until the attachment receiver takes it from the player.
  const hands=cat.being.model.swatType===1?[7]:[22,23];
  for(let tick=0;tick<90&&cat.gs.state===16&&cat.sm.state===4&&!cat.attachedType;tick++){
   const points=hands.map(ball=>oddballzCreatureBallPoint(cat.being,ball,cat.rect));
   aim(Math.trunc(points.reduce((sum,point)=>sum+point.x,0)/points.length),
    Math.trunc(points.reduce((sum,point)=>sum+point.y,0)/points.length));
   step();
  }
  assert.deepEqual([cat.attachedType,eye.held,w.held,pointer.left],[eye.type,0,0,1],
   JSON.stringify(stockZottEyeRecoverySample(w,eye)));
  // The Food release checks both buttons. Move clear of the Cat before
  // switching buttons so the held-left level does not start petting yet.
  pointer.moveTo(cat.middle.x<640?1200:80,100);
  pointer.rightDown();pointer.leftUp();step();
  assert.deepEqual([cat.attachedType,cat.held,w.shell.left[0],w.shell.right[0]],[eye.type,0,0,1]);
  return;
 }
 // Native Food returns an eye directly if the release overlaps the Cat's
 // rectangle extended upward by 50. Move clear while it is still held.
 const r=cat.rect,e=eye.rect;
 if(eye.held&&Math.max(r.left,e.left)<Math.min(r.right,e.right)&&Math.max(r.top-50,e.top)<Math.min(r.bottom,e.bottom)){
  const side=clearX();
  aim(eye.middle.x<=cat.middle.x?side[0]:side[1],eye.middle.y);
  step();
 }
 pointer.leftUp();step();
 assert.deepEqual([eye.held,eye.shown,eye.holder?.type??null],[0,1,null]);
}

test('a coat stroke interrupts stock Zott after it catches its loose eye',originalWalret,async t=>{
 const stage=await poisonStockZott(t,{seriousness:10}),{w,step,pointer,eyes}=stage,{cat}=w;
 returnFrontStockZottEye(stage);
 const walkingEye=()=>cat.gs.state===16&&cat.sm.state===25&&cat.gs.history[1]===27&&eyes.find(owner=>owner.type===cat.targetType);
 for(let tick=0;tick<500&&!walkingEye();tick++)step();
 const eye=walkingEye();
 assert.ok(eye,JSON.stringify({target:cat.targetType,globals:[...cat.gs.history],locals:[...cat.sm.history]}));
 offerStockZottEyeForCatch(stage,eye,16,4);
 const caught=()=>cat.gs.state===16&&cat.sm.state===80&&cat.attachedType===eye.type;
 for(let tick=0;tick<360&&!caught();tick++)step();
 assert.ok(caught(),JSON.stringify({globals:[...cat.gs.history],locals:[...cat.sm.history],
  eyes:eyes.map(owner=>[owner.type,owner.shown,owner.holder?.type??null]),contact:stockZottEyeRecoverySample(w,eye)}));
 assert.ok(cat.sm.history.includes(4),'the walker played the catch before the return action');
 strokeStockZottsCapturedEye(stage,eye,16,80);
 pointer.moveTo(cat.middle.x<640?cat.rect.right+120:cat.rect.left-120,cat.middle.y);step();step();
 pointer.leftUp();pointer.rightUp();step();
 assert.deepEqual([eye.shown,eye.holder?.type??null],[1,null]);
});

test('a coat stroke interrupts stock Zott while its high-Seriousness pounce holds an eye',originalWalret,async t=>{
 // Start with a clear drop beside Zott. Releasing over the coat returns the eye before the pounce.
 const stage=await poisonStockZott(t,{seed:5,seriousness:100}),{w,step,pointer,eyes}=stage,{cat}=w;
 assert.ok(cat.sliders[3].value>=50,'the hatch restored the saved Seriousness');
 returnFrontStockZottEye(stage);
 // In 1110:37fa, Seriousness at least 50 enables the attack branch.
 const pursuingEye=()=>cat.gs.state===1&&cat.gs.history[1]===27&&eyes.find(owner=>owner.type===cat.targetType);
 for(let tick=0;tick<520&&!pursuingEye();tick++)step();
 const eye=pursuingEye();
 assert.ok(eye,JSON.stringify({target:cat.targetType,globals:[...cat.gs.history],locals:[...cat.sm.history]}));
 assert.equal(cat.gs.history[1],27);
 assert.deepEqual([eye.shown,eye.holder],[1,null]);

 offerStockZottEyeForCatch(stage,eye,1,2);

 // The pounce attaches the eye before local 5 can let go on its first update (10c8:0fbe).
 const caught=()=>cat.sm.state===3&&cat.attachedType===eye.type;
 for(let tick=0;tick<160&&cat.gs.state===1&&!caught();tick++)step();
 assert.ok(caught(),JSON.stringify({globals:[...cat.gs.history],locals:[...cat.sm.history],contact:stockZottEyeRecoverySample(w,eye)}));
 assert.ok(cat.sm.history.includes(2),'the pursuit stalked before the pounce');
 strokeStockZottsCapturedEye(stage,eye,1,3);pointer.leftUp();step();
});

test('stock Zott recovers its eye and selects the eye walk after the player uses the poison Flavorizer',originalWalret,async t=>{
 const {w,step,pursued,returned,returnedWithCue,scans}=await catchStockZottEye(t),{cat}=w;
 const shape=pursued.type===12?70:72,interval=cat.field9199,beforeScans=scans.length;
 let restored=false;
 for(let tick=0;tick<300&&cat.sm.state===80;tick++){
  const countdown=cat.field920f;
  assert.ok(countdown>0&&countdown<14*interval,'the eligible poison scan is still ahead of this pose');
  step();
  if(!restored&&returned(pursued)){
   assert.deepEqual([pursued.held,returnedWithCue(pursued),w.shapePercentages[shape],cat.attachedType],[0,true,0,0]);
   restored=true;
  }
 }
 assert.deepEqual([restored,returned(pursued),cat.gs.state,cat.sm.state,scans.length],[true,true,7,23,beforeScans]);

 // An eligible periodic scan can queue its own response while the Dropper
 // stays on the floor. Observe the live Brain's choice separately from the return.
 const poisonReaction=()=>scans.find(scan=>scan.packet?.[2]===296);
 for(let tick=0;tick<900&&!poisonReaction();tick++)step();
 const reaction=poisonReaction();
 assert.ok(reaction,JSON.stringify({scans,interval:cat.field9199,countdown:cat.field920f}));
 assert.deepEqual(reaction.packet,[23,160,296]);
 assert.ok(reaction.globals.slice(0,2).includes(26),'the periodic poison response started the original emotional state');
});

test('stock Zott drops its captured eye when poison response 296 interrupts the return',originalWalret,async t=>{
 const {w,step,pursued,returnedWithCue,scans}=await catchStockZottEye(t),{cat}=w;
 const {sprite}=cat.being,shape=pursued.type===12?70:72,interval=cat.field9199,beforeScans=scans.length;
 // Action 715 invokes 802 before the restore cue. Pose transitions can add
 // another action to the front of the history on the very same tick.
 const restoring=()=>sprite.history.includes(802)&&sprite.history.indexOf(802)<sprite.history.indexOf(715);
 for(let tick=0;tick<300&&cat.sm.state===80&&!restoring();tick++)step();
 assert.ok(restoring(),JSON.stringify([...sprite.history]));
 // 10c8:22e6 chooses which eye is restored from the left eye's native state.
 assert.equal(pursued.type,w.resolveSprite(12).sm.state===1?13:12);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,pursued.field5f,w.shapePercentages[shape]],
  [16,80,pursued.type,1,100]);
 assert.equal(returnedWithCue(pursued),false);
 const actions=sprite.trace=[];
 // Advance only the calendar to its due boundary. The coated model, event
 // queue, Brain and the physical catch all belong to the stock visit.
 cat.field920f=0;
 step();
 assert.deepEqual([scans.length,scans.at(-1).local,cat.field9199,cat.sm.state,cat.attachedType],
  [beforeScans+1,80,interval*2,80,pursued.type]);
 // Select the shipped 296 branch through the Brain's one-shot selector.
 // The independent adult visit covers the original unforced draw.
 const {brain}=w,before={packet:cat.responsePacket.slice(),events:[...cat.events]};
 brain.forced=296;
 step();
 const scan=scans.at(-1);
 assert.deepEqual([brain.forced,...brain.history[0].slice(1,3)],[-1,160,296]);
 assert.deepEqual(scan.packet,[23,160,296],JSON.stringify({scan,before,after:cat.responsePacket,update:w.updates}));
 assert.deepEqual([...cat.gs.history.slice(0,3)],[27,26,16]);
 assert.deepEqual([...cat.sm.history.slice(0,3)],[81,79,80]);
 assert.ok(actions.some(([kind,action])=>kind==='play'&&action===998));
 assert.deepEqual([cat.attachedType,cat.attachedBall,pursued.field5f,pursued.held,pursued.shown,pursued.holder,
  returnedWithCue(pursued),w.shapePercentages[shape]],[0,-1,0,0,1,null,false,100]);
});

test('stock Jester watches the Flavorizer after the player paints its poison flavor',originalWalret,async t=>{
 const {w,pointer,step}=await hatchAtStageRate(t)('JESTER','JE',1,scene=>{
  const bytes=readFileSync(new URL('eggs/JESTER/odx/text/JE.rdb',tree));
  scene.eggBrainTables=new Map([['JE',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
  scene.colours=oddballzColourLookup(readOddballzPalette(readFileSync(new URL('common/base/text/PAL.out',tree))));
 });
 const {cat,dropper}=w,bank=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+160*20,20);
 assert.deepEqual([2,8,14].map(offset=>bank.getInt16(offset,true)),[217,91,231]);
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 for(let flavor=7;flavor>=3;flavor--){
  const arrow=w.shelf.contents.buttons[7];pointer.moveTo((arrow.left+arrow.right)>>1,(arrow.top+arrow.bottom)>>1);step();
  pointer.leftDown();step();pointer.leftUp();step();
  assert.equal(dropper.field7f71,flavor);
 }
 assert.equal(cat.field9225,3);
 pointer.moveTo(dropper.middle.x,dropper.middle.y);step();pointer.leftDown();step();
 assert.equal(dropper.held,1);
 const trace=cat.being.sprite.trace=[];
 for(let tick=0;tick<240&&!(cat.responsePacket[1]===160&&cat.field9273===231);tick++){
  const coat=oddballzCreatureBallPoint(cat.being,36,cat.rect);
  pointer.moveTo(pointer.x+coat.x-dropper.middle.x,pointer.y+coat.y-dropper.middle.y-16);step();
 }
 assert.deepEqual(cat.responsePacket.slice(0,3),[23,160,231],JSON.stringify(w.brain.history));
 assert.ok(w.brain.recent.some(([event,flavor])=>event===160&&flavor===3));
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.sliders[1].value],[26,79,10]);
 assert.equal(cat.being.sprite.lookSprite===dropper,true);
 assert.ok(trace.some(([verb,id])=>verb==='play'&&id===939));
 pointer.moveTo(cat.middle.x<640?1180:100,80);
 let previous,advanced=false;
 for(let tick=0;tick<800&&cat.gs.state===26&&cat.field9273===231;tick++){
  const frame=cat.being.body.state[0];
  if(previous>=470&&frame<=485&&frame===previous+1)advanced=true;
  previous=frame;step();
 }
 assert.ok(advanced,'Jester displayed consecutive poses from action 939 → 815');
 assert.deepEqual(cat.responsePacket,[23,160,91,100,-1,99,112]);
 assert.deepEqual([cat.gs.state,cat.sm.state,dropper.held],[26,79,1]);
 assert.ok(trace.some(([verb,id,variant])=>verb==='play'&&id===716&&variant===0));
 // JE.scp 716/0 runs through frames 10553..10593, toggling the body
 // effect with cues 17 and 16 while the player's Dropper remains held.
 let lastFrame,played=false;
 for(let tick=0;tick<240&&cat.gs.state===26;tick++){
  const frame=cat.being.body.state[0];
  if(lastFrame>=10553&&frame<=10593&&frame===lastFrame+1)played=true;
  lastFrame=frame;step();
 }
 assert.ok(played,'the second poison reaction visibly played action 716');
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.shown],[7,23,1],JSON.stringify(cat.responsePacket));
 pointer.leftUp();step();assert.equal(dropper.held,0);
});
for(const [seed,response] of [[1,234],[2,249]]){
 test('stock Walret reacts to the Flavorizer painting its body with an ordinary swatch, response '+response,originalWalret,async()=>{
  assert.equal(await stockWalretFlavorizerResponse(seed,response),response);
 });
}
test('retail Dropper paints hatched Walret through the held tip and saves the selected swatch',originalWalret,()=>{
 const writes=[];
 const {w,pointer,step}=hatchModernWalret(1,false,null,scene=>{
  scene.writeCreatureProfile=delta=>writes.push(delta);
  scene.colours=oddballzColourLookup(readOddballzPalette(readFileSync(new URL('common/base/text/PAL.out',tree))));
 });
 const {cat}=w,drop=w.resolveSprite(23),{being}=cat,{model,ballz}=being;
 assert.equal(drop.holder,w.shelf);assert.equal(w.shell.field404,7);
 pointer.moveTo(drop.middle.x,drop.middle.y);step();pointer.leftDown();step();
 assert.deepEqual([drop.holder,drop.held],[null,1]);
 const original=model.colours.slice(),painted=()=>Array.from(ballz.paintFlags.subarray(0,ballz.balls)).findIndex(flag=>flag===1);
 assert.equal(painted(),-1);
 // Track the large central body ball while Walret's hatch animation continues.
 // Moving by the observed tip offset retains the original grab point and frame geometry.
 for(let tick=0;tick<28&&painted()<0;tick++){
  const point=oddballzCreatureBallPoint(being,36,cat.rect);
  assert.ok(oddballzCreatureHitBall(being,point,0,0,cat.rect)>=0,'projected point lies on Walret');
  pointer.moveTo(pointer.x+point.x-drop.middle.x,pointer.y+point.y-drop.middle.y-16);step();
 }
 const ball=painted();assert.ok(ball>=0,'holding the Dropper against Walret painted a base ball');
 assert.equal(drop.field7f73,14);
 const paintedRows=[];
 for(let i=0;i<ballz.balls;i++){
  if(ballz.paintFlags[i]!==1)continue;
  assert.equal(model.areas[i],model.areas[ball],'the stroke stays within the struck body area');
  const shade=original[i]>=10&&original[i]<=170?(original[i]-10)%10:2;
  assert.equal(model.colours[i],80+shade);
  paintedRows.push(i);
 }
 assert.ok(w.brain.recent.some(([id,flavor])=>id===158&&flavor===8),'ordinary Walret response to the eighth flavor');
 w.checkpointActiveCreature();
 const save=writes.findLast(row=>row.paintStem==='WA'&&row.paint);
 assert.ok(save,'the selected egg checkpoint wrote its paint');
 const rows=save.paint.split('\r\n');
 for(const i of paintedRows)assert.equal(rows[2+i],model.colours[i]+' 1');
 const before=w.updates,savedWrites=writes.length;
 restoreColorMenu(w)('oddball');
 assert.equal(painted(),-1);
 for(const i of paintedRows)assert.equal(model.colours[i],model.coloursBackup[i]);
 assert.equal(writes.length,savedWrites);
 assert.equal(w.updates,before);
});

// The retail crate holds the OddLove partner of every disk creature but Zott (Jester is a download), so 1118:217f
// answers 1 there and the 0xd20 count of 10c0:28a9 never queues event 172. The scene of a directed room test holds
// one egg, where that event comes 210 updates after every hatch. This gives the creature the retail crate's answer.
function giveRetailOddLovePartner(cat){
 assert.equal(cat.inEgg,0);cat.hasOddLovePartner=true;
}
// The Cat's slider bank reads performance.now() (world.js: one slider tick per 17 ms), so a room test on the real
// clock gets slider values, and through every slider roll a random stream, that depend on how fast the machine ran
// it: the same file gave two outcomes for one test in two runs. A directed room test runs on this clock instead,
// 30 ms per stage update as hatchAtStageRate gives. The returned function goes before each update.
function stageRateClock(t){
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 return ()=>{elapsed+=ODDBALLZ_UPDATE_MS;};
}

test('stock Walret pursues the cursor and displaces the hand after directed play entry',originalWalret,async t=>{
 const resolve=await loadStockOddballzTransformResolver();
 const {w,pointer,step}=hatchModernWalret(1,true,resolve,null,null,undefined,stageRateClock(t)),{cat}=w;
 giveRetailOddLovePartner(cat);
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 assert.notEqual(cat.gs.state,28,'the first-hatch state ended');
 // The hand comes to rest away from Walret, and its motion is heard before play begins.
 pointer.moveTo(cat.middle.x<640?cat.middle.x+300:cat.middle.x-300,cat.middle.y);step();step();step();
 // Directed. An untouched room reaches play with the hand only through local 14's look list (10e8:2abf: the
 // hand is its last entry, each entry a 20% reaction) and then one arm of 10e8:2be8; over 1,800 updates a visit
 // usually plays with a shelved toy instead. The hand is made the target and global 15 entered as 10e8:2be8 does.
 // Every draw of that entry (1170:0043) is 100: the excited prelude is declined at its first roll, and the hand
 // is not chased instead (global 16 when rand()%101 < slider 1 / 3), so the entry walks (local 24).
 const draw=w.random.next;w.random.next=()=>100;
 try{cat.targetType=5;setOddballzGlobal(w,15);}finally{w.random.next=draw;}
 assert.deepEqual([cat.gs.state,cat.targetType,cat.field94b5],[15,5,5]);
 // Local 24 steps its script on entry and starts the walk itself once nothing is left to play.
 assert.ok(cat.sm.state===24||cat.sm.state===25,'the entry walks toward the hand, local '+cat.sm.state);
 let approached=cat.sm.state===25,swatted=false;
 for(let tick=0;tick<900&&!swatted;tick++){
  step();
  if(cat.targetType!==5||cat.gs.state!==15)continue;
  if(cat.sm.state===25)approached=true;
  if(approached&&cat.sm.state===54)swatted=true;
 }
 assert.ok(swatted,'expected cursor pursuit and swatting in global 15: '+JSON.stringify({approached,target:cat.targetType,
  globals:[...cat.gs.history],locals:[...cat.sm.history],packet:cat.responsePacket}));
 // Offer the bare hand between the two striking balls. This keeps it
 // within reach regardless of which paw the authored swat action chooses.
 const strikingBall=cat.being.model.swatType===1?34:22;
 const a=oddballzCreatureBallPoint(cat.being,strikingBall),b=oddballzCreatureBallPoint(cat.being,strikingBall+1);
 const offered={x:(a.x+b.x)>>1,y:(a.y+b.y)>>1};
 pointer.moveTo(offered.x,offered.y);
 let moved=false;
 for(let tick=0;tick<120&&cat.gs.state===15&&!moved;tick++){
  step();
  moved=pointer.x!==offered.x||pointer.y!==offered.y;
 }
 assert.ok(moved,'Walret struck the physical hand: '+JSON.stringify({locals:[...cat.sm.history],
  actions:[...cat.being.sprite.history],offered,body:cat.middle,cursor:w.cursorSprite.middle}));
 const displaced={x:pointer.x,y:pointer.y};
 const distance=Math.hypot(displaced.x-offered.x,displaced.y-offered.y);
 assert.ok(distance>=48&&distance<=51,`native 50-unit swat moved the pointer by ${distance}`);
 // Native 1170:0a41 moves the pending pointer after the current update
 // has published the old Cursor point. The next sample sees the warp.
 assert.deepEqual(w.cursorSprite.middle,offered);
 step();
 assert.deepEqual([w.shell.x[0],w.shell.y[0],w.cursorSprite.middle],[displaced.x,displaced.y,displaced]);
});

async function hatchExploratoryWalret(seed){
 const resolve=await loadStockOddballzTransformResolver();
 return hatchModernWalret(seed,true,resolve,scene=>{
  // Same-day profile of a calm, exploratory Walret in retail slot 1/6.
  scene.creatureProfiles={integers:new Map([[6,10],[8,85],[9,78],[11,10],[13,8],...stockVisitDateRows()].map(([id,v])=>['1/6/'+id,v])),learned:new Map(),paint:new Map()};
  useRetailWalretBrain(scene);
 });
}

test('a stock Walret accepts a coat stroke during navigation after a gentle floor drop',originalWalret,async()=>{
 const {w,pointer,step}=await hatchExploratoryWalret(1),{cat}=w,being=cat.being;
 const heldPoint=oddballzCreatureBallPoint(being,36);
 pointer.moveTo(heldPoint.x,heldPoint.y);pointer.rightDown();step();
 assert.deepEqual([cat.sm.state,cat.held],[35,1]);
 step();pointer.rightUp();step();pointer.moveTo(380,450);step();
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.held,w.held],[7,23,0,0]);

 const reset=[],banks=being.sprite.fudgers;
 const navigationBanks=Array.from({length:35},(_,i)=>40+i).filter(i=>i<49||i>51);
 for(const i of navigationBanks){
  const original=banks[i].reset;
  banks[i].reset=function(){
   if(cat.gs.leaving&&cat.gs.state===7&&cat.gs.next===6)reset.push(i);
   return original.call(this);
  };
 }
 const touch=bindStageTouch(w,pointer),balls=[36,4,5,30,31,7,8,9,10,11,29,2,3];
 let p=exposedPetContact(being,balls,[3,4,8,9],0);
 assert.ok(p,'the navigating creature exposes its coat');
 touch('pointerdown',2,p.x,p.y);step();
 assert.deepEqual([...cat.gs.history.slice(0,2)],[6,7]);
 assert.deepEqual(reset,navigationBanks);
 assert.equal(banks[4].min,being.model.headLimits.tilt[0]);
 for(let i=0;i<180&&!(w.hand.set>=140&&w.hand.set<=146);i++){
  const next=exposedPetContact(being,balls,[3,4,8,9],i%7-3);
  if(next){p=next;touch('pointermove',2,p.x,p.y);}
  step();
 }
 assert.ok(w.hand.set>=140&&w.hand.set<=146,'the original stroking hand appeared');
 assert.deepEqual([cat.held,w.shell.left[0],w.shell.right[0]],[0,1,0]);
 touch('pointerup',2,p.x,p.y);step();
});

test('stock Walret becomes curious about the hand after hatching',originalWalret,async()=>{
 const {w,pointer,step}=await hatchExploratoryWalret(3);
 const {cat}=w;
 // Idle selects the hand and chooses to approach for a poke (local 77).
 const approaching=()=>cat.gs.state===36&&cat.sm.state===25&&cat.field94f9===77;
 let tick=0;
 for(let pickup=0;pickup<2400;pickup+=80){
  while((tick<pickup||cat.gs.state===36)&&tick<2600&&!approaching()){step();tick++;}
  if(approaching())break;
  const p=oddballzCreatureBallPoint(cat,36);pointer.moveTo(p.x,p.y);
  pointer.rightDown();step();assert.equal(cat.held,1,'the hand picked up Walret');
  step();pointer.rightUp();step();pointer.moveTo(380,450);step();
  tick+=4;
 }
 for(let n=0;n<100&&!approaching();n++)step();
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field94f9,cat.targetType,cat.field9503],[36,25,77,5,5]);
 assert.deepEqual([...cat.gs.history.slice(0,2)],[36,5]);
 const start={...cat.middle};
 for(let i=0;i<100&&cat.gs.state===36&&cat.middle.x===start.x&&cat.middle.y===start.y;i++)step();
 assert.ok(cat.middle.x!==start.x||cat.middle.y!==start.y,'Walret walked during its approach to the hand');
});

async function hatchStockWalretForCurious(t){
 const records=JSON.parse(readFileSync(new URL('index.json',tree))).creatures;
 const stage=await hatchAtStageRate(t)('WALRET','WA',2,useRetailWalretBrain,otherRetailTrayEggs(records,'WA'));
 assert.equal(stage.w.cat.hasOddLovePartner,true,'the original crate includes Lips');
 for(let n=0;n<240&&stage.w.cat.gs.state===28;n++)stage.step();
 return stage;
}

test('direct Curious entry on stock Walret plays the stare sequence at the hand',originalWalret,async t=>{
 const {w,step}=beginStockCuriousBranch(await hatchStockWalretForCurious(t),76),{cat}=w;
 const trace=cat.being.sprite.trace=[];
 let walked=false;
 for(let elapsed=0;cat.gs.state===36&&elapsed<650;elapsed++){
  step();walked||=cat.sm.state===25&&cat.field94f9===76;
 }
 assert.ok(walked,'the creature walked toward its target before staring: '+JSON.stringify({history:[...cat.gs.history],packet:cat.responsePacket,locals:[...cat.sm.history]}));
 const actions=trace.filter(row=>row[0]==='play').map(row=>row[1]);
 let last=-1;
 for(const action of [404,146,216,148]){
  last=actions.indexOf(action,last+1);assert.ok(last>=0,'missing stare action '+action);
 }
 assert.equal(cat.gs.state,7,'the completed stare returned to navigation');
});

test('right pickup clears the gaze of stock Walret during a directed stare at the hand',originalWalret,async t=>{
 const {w,pointer,step}=beginStockCuriousBranch(await hatchStockWalretForCurious(t),76),{cat}=w,{sprite}=cat.being;
 const gaze=()=>[3,4,10,11].map(i=>sprite.fudgers[i].target);
 const looking=()=>cat.sm.state===76&&sprite.lookSprite===w.cursorSprite&&
  gaze().slice(0,2).some(Boolean)&&gaze().slice(2).some(Boolean);
 for(let tick=0;cat.gs.state===36&&!looking()&&tick<650;tick++)step();
 assert.ok(looking(),'Walret must be tracking the actual hand with displaced head and eye targets: '+JSON.stringify({history:[...cat.gs.history],packet:cat.responsePacket,locals:[...cat.sm.history],gaze:gaze()}));
 // The pickup tip is issued after the gaze reset and before action 42 is stepped.
 const show=w.textTips.showTip;
 let pickupGaze;
 w.textTips.showTip=function(id){
  if(id===0x2389)pickupGaze=gaze();
  return show.call(this,id);
 };
 const neck=oddballzCreatureBallPoint(cat.being,36);
 pointer.moveTo(neck.x,neck.y);pointer.rightDown();step();
 assert.deepEqual(pickupGaze,[0,0,0,0]);
 assert.deepEqual([cat.sm.state,cat.held,w.held],[35,1,1]);
 pointer.moveTo(neck.x+28,neck.y+12);step();
 assert.equal(oddballzCreatureBallPoint(cat.being,36).x,neck.x+28);
 assert.deepEqual([cat.held,w.held],[1,1]);
 pointer.rightUp();step();
});

for(const [localId,activity] of [[75,'circles the hand'],[77,'pokes the hand']]){
 test('direct Curious entry on stock Walret '+activity,originalWalret,async t=>{
  exerciseStockCuriousBranch(await hatchStockWalretForCurious(t),localId);
 });
}

// WA.RDB answers only the Lollipop lick (event 97, default row: 203) and a
// Snow hit (event 148: 283 or 94) with these responses. An untouched room
// reaches neither on every visit, so the event is delivered directly to the
// Cat's event receiver (10e0:2e37) with the authored choice selected.
for(const [event,response] of [[97,203],[148,283]]){
 test('stock Walret handles Brain response '+response+' after hatching',originalWalret,async()=>{
  const resolve=await loadStockOddballzTransformResolver();
  const {w,step}=hatchModernWalret(1,true,resolve,useRetailWalretBrain);
  const {cat}=w,trace=cat.being.sprite.trace=[];
  // Suckling entry writes twelve to +94e3; local 79 (1110:2b10 case cb)
  // queues ten minus that many licks.
  if(response===203)cat.field94e3=12;
  w.brain.forced=response;w.event(event);processOddballzCatEvents(w);
  assert.equal(cat.field9273,response,JSON.stringify({packet:cat.responsePacket,history:w.brain.history}));
  assert.deepEqual([cat.gs.state,cat.sm.state],[26,79]);
  const played=trace.filter(row=>row[0]==='play').map(row=>row[1]);
  if(response===203){
   assert.deepEqual([cat.responsePacket[1],cat.field94e3],[97,12]);
   assert.ok(!played.includes(554),'after twelve licks the original queues no additional lick');
  }else assert.ok(played.includes(985),'response 283 plays its original action');
  const previous=w.updates;step();assert.equal(w.updates,previous+1);
 });
}

test('stock Walret explores the playpen from idle and returns to navigation after hatching',originalWalret,async t=>{
 const resolve=await loadStockOddballzTransformResolver();
 const {w,pointer,step}=hatchModernWalret(14,true,resolve,null,null,undefined,stageRateClock(t)),{cat}=w,{sprite,body}=cat.being;
 giveRetailOddLovePartner(cat);
 // Park the released hand away from the egg's landing site while Walret plays.
 pointer.moveTo(8,8);
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 assert.notEqual(cat.gs.state,28,'the first-hatch state ended');
 // Directed. The idle chooser (10b8:18a8) lists preExplore (local 15) third among up to seventeen candidates and
 // only on the half of its visits that pass rand()%101 < 50, so an untouched room can spend 1,800 updates on other
 // choices. Idle is entered directly, as navigation's own end does, and entered again until the chooser's last
 // draw, the index into its candidate list, lands on local 15. No draw is replaced. The running action of a
 // declined choice is dropped first so that preExplore plays only its own.
 const preExplore=()=>cat.gs.state===5&&(cat.sm.state===15||(cat.sm.state===24&&cat.sm.history[1]===15));
 const enterPreExplore=()=>{
  for(let attempt=0;attempt<400&&!preExplore();attempt++){clearOddballzScript(sprite,2,body);setOddballzGlobal(w,5);}
  assert.ok(preExplore(),'the idle chooser never drew preExplore: '+JSON.stringify({global:cat.gs.state,local:cat.sm.state,
   energy:cat.sliders[1].value,food:cat.sliders[4].value,globals:[...cat.gs.history]}));
 };
 enterPreExplore();
 const visited=new Set();
 let site=0,siteTick=-1,climbed=false,returned=false,entries=1;
 // WA's Shelf action 549 can repeat 550 ten times. Its variant 15
 // repeats action 688 up to four times, each playing frames 3459..3495.
 for(let tick=0;tick<(site?siteTick+4200:1800)&&!returned;tick++){
  try{step();}catch(error){
   throw Error('Walret room tick '+w.updates+' (post-hatch '+tick+'), global '+cat.gs.state+', local '+cat.sm.state+
    ', target '+cat.targetType+', movement target '+cat.field94b5+', recent locals '+[...cat.sm.history].join(', ')+
    ', visited '+[...visited].join(', ')+'. '+error.message,{cause:error});
  }
  visited.add(cat.gs.state+'/'+cat.sm.state);
  const history=cat.sm.history;
  // Entry can finish in the same room tick. The native state machine keeps
  // ten transitions, newest first, including those short-lived local states.
  if(!site&&cat.gs.state===5){
   for(let i=0;i+4<history.length;i++){
    if((history[i]===17||history[i]===20)&&history[i+1]===16&&history[i+2]===25&&history[i+3]===24&&history[i+4]===15){
     site=history[i];siteTick=tick;break;
    }
   }
  }
  if(site===20||(site===17&&history.includes(18)))climbed=true;
  if(climbed&&cat.gs.state===7)returned=true;
  // Local 16 (10e8:07b3) gives the walk up when its turn leaves the heading outside the site's range and
  // goes to navigation with no site. That is a finished visit, not the one under test: idle is entered again.
  if(!site&&cat.gs.state===7&&entries<6){enterPreExplore();entries++;}
 }
 assert.ok(site,'expected idle preExplore, walking and site entry in '+entries+' entries, saw '+[...visited].join(', '));
 const stack=sprite.levels[sprite.level];
 assert.ok(returned,'site '+site+' entered at '+siteTick+', last action '+sprite.action+', frame '+sprite.frameCount+
  ', script position '+stack.pos+'/'+stack.top+', cue mask '+sprite.cues+', recent globals '+cat.gs.history.join(', ')+', saw '+[...visited].join(', '));
 const updates=w.updates;step();assert.equal(w.updates,updates+1);assert.equal(cat.shown,1);
});

for(const [pending,stroke] of [[false,false],[true,false],[false,true]]){
 test(stroke?'stock Walret finishes its delayed response when the player touches its coat during action 861':
  `Walret action 861 replays a ${pending?'pending group':'learned event'} response on cue zero before hand navigation`,originalWalret,()=>{
  const {w,pointer,step}=hatchModernWalret(),{cat,brain}=w,sprite=cat.being.sprite;
  const actions=sprite.trace=[],id=pending?96:12,strength=73;
  // Stock has no pending groups or positive-priority base-shape entries.
  // Supply a mutable Brain row and run the real group/ordinary selector.
  function write(bytes,offset,words){
   const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
   words.forEach((word,i)=>view.setInt16(offset+2*i,word,true));
  }
  write(brain.responses,id*4+2,[-1]);
  if(pending){
   write(brain.groups,0,[id,strength,7,-1,-1,-1]);
   assert.equal(brain.recordEvent(7,-1),1);
   w.event(64);
  }else{
   write(brain.events,45*20,[100,id,10,strength,-1,0,100,-1,0,100]);
   w.event(45);
  }
  const original=w.random;w.random={next:()=>19};
  processOddballzCatEvents(w);w.random=original;
  assert.deepEqual([cat.gs.state,cat.sm.state],[25,78]);
  assert.ok(actions.some(([verb,n])=>verb==='play'&&n===861));
  assert.deepEqual(Array.from(cat.field9283),[pending?5:24,pending?-2:45,id,strength,-1,100,undefined]);
  assert.equal(cat.timedEmotions[0],-1);
  if(stroke){
   assert.equal(sprite.cues&1,0);
   const point=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3],[1,2,3,4,5,6,7,8,9],0,
    (x,y)=>x>=0&&x<w.stage.width&&y>=0&&y<w.shelf.rect.top);
   assert.ok(point,'the delayed reaction leaves exposed coat in the playpen');
   pointer.moveTo(point.x,point.y);pointer.leftDown();step();
   // 10c0:2676 disables the active input update for GS25. The public
   // press can still claim the Cat's coat without starting petting.
   assert.deepEqual([cat.gs.state,cat.sm.state,cat.active,cat.field7e53,w.shell.left[0],cat.timedEmotions[0]],
    [25,78,0,1,1,-1]);
   pointer.leftUp();step();assert.equal(w.held,0);
  }
  for(let i=0;i<500&&cat.timedEmotions[0]!==id;i++)step();
  assert.deepEqual([cat.gs.state,cat.timedEmotions[0],sprite.cues&1],[25,id,1]);
  if(pending)assert.equal(cat.being.model.extraFuzz[0],5);
  else{
   assert.equal(w.shapePercentages[id],strength);
   assert.ok([128,127,55,82].includes(cat.responseSoundRequest.id));
  }
  for(let i=0;i<300&&cat.gs.state===25;i++)step();
  assert.deepEqual([cat.gs.state,cat.approach.target],[7,5]);
 });
}
for(const stroke of [false,true])test(stroke?'a free coat stroke interrupts Walret inspecting the Transformer after directed Brain entry':
 'Walret inspects the Transformer using action 698 and resumes the previous global state',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(),cat=w.cat,sprite=cat.being.sprite,actions=sprite.trace=[];
 // A learned response gives ordinary 56 a positive priority. Its stock
 // row is empty, so an untrained shelf press cannot select this reaction.
 const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+56*20,20);
 row.setInt16(0,100,true);row.setInt16(2,181,true);row.setInt16(4,10,true);
 cat.events.fill(-1);cat.targetType=0;cat.field94c3=0;
 cat.sliders[0].setValue(0);cat.sliders[7].setValue(0);
 const previous=cat.gs.state,draw=w.random.next;
 w.random.next=()=>100;
 try{w.event(56);processOddballzCatEvents(w);}finally{w.random.next=draw;}
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field9739,cat.field94c1,cat.field94c3,cat.field94c5],[11,67,15,16,16,previous]);
 assert.equal(sprite.lookSprite,w.resolveSprite(16));
 assert.ok(actions.some(([verb,action])=>verb==='play'&&action===698));
 if(stroke){
  const point=oddballzCreatureBallPoint(cat.being,36);
  pointer.moveTo(point.x,point.y);pointer.leftDown();step();
  assert.deepEqual([w.held,cat.field7e53,cat.held,cat.gs.history[0],cat.gs.history[1]],[1,1,0,6,11]);
  assert.equal(w.list.some(owner=>owner.field5b&&owner.held),false);
  assert.equal(cat.field94c1,16);
  pointer.leftUp();step();
  assert.deepEqual([w.held,cat.field7e53,cat.held],[0,0,0]);
  return;
 }
 for(let tick=0;tick<160&&cat.gs.state===11;tick++)step();
 // Local 32 steps immediately when the saved Lazy activity resumes.
 // It may then enter idle before this same stage update returns.
 const history=Array.from(cat.gs.history),inspection=history.indexOf(11);
 assert.ok(inspection>0&&history[inspection-1]===previous,`expected inspection to return to ${previous}, got ${history}`);
});

test('stock Lips can inspect a gently released Transformer with the post-response decision directed',originalWalret,async()=>{
 const {w,pointer,step}=await hatchFrightenedLips(1,scene=>{
  const {tray,slot}=scene.eggs[0];
  scene.creatureProfiles.integers.set(tray+'/'+(slot-1)+'/6',10);
 });
 const {cat}=w,gun=w.resolveSprite(16),actions=cat.being.sprite.trace=[],offers=[];
 for(let i=0;i<2;i++){
  pointer.moveTo(gun.middle.x,gun.middle.y);step();pointer.leftDown();step();
  assert.equal(gun.held,1);
  pointer.moveTo(480,320);step();step();
  for(let n=0;n<320&&(![5,7,8,9,10,11,12,13].includes(cat.gs.state)||cat.targetType===16);n++)step();
  const heard=cat.heard.length,choose=w.brain.chooseEvent,next=w.random.next;
  let remaining=0;
  w.brain.chooseEvent=function(event){
   const packet=choose.call(this,event);
   if(event!==59)return packet;
   offers.push(packet[2]);
   if(i===1&&packet[2]===181){
    const [s0,,s2,s3,,,,fear]=cat.sliders.map(slider=>slider.value);
    assert.ok([5,7,8,9,10,11,12,13].includes(cat.gs.state)&&cat.targetType!==16,
     'inspection eligibility '+JSON.stringify([cat.gs.state,cat.targetType,cat.field94c3]));
    assert.ok(s0<50||s2<50||s3<50,'Lips is eligible to decline the fear response');
    // 10b8:0000 predicate 9, 10b8:0220 fear, then the alternate approach roll.
    // Return high draws for just these comparisons. Keep the CRT advancing.
    const mischief=s0>=50&&fear<50,affection=(s2<50||s3<50)&&!mischief&&fear<50;
    remaining=5+Number(mischief)+Number(affection);
    w.random.next=function(){const value=next.call(this);if(remaining===0)return value;remaining--;return 100;};
   }
   return packet;
  };
  try{
   pointer.leftUp();step();assert.equal(gun.held,0);
   for(let n=0;n<5&&!cat.heard.slice(heard).some(([kind,id])=>kind==='event'&&id===59);n++)step();
   assert.ok(cat.heard.slice(heard).some(([kind,id])=>kind==='event'&&id===59),'gentle release emitted event 59');
   if(cat.gs.state!==11)step();
  }finally{w.random.next=next;w.brain.chooseEvent=choose;}
  assert.equal(remaining,0);if(i===0)assert.deepEqual([offers[0],cat.gs.state],[191,26]);
 }
 assert.deepEqual(offers,[191,181]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field94c1,cat.being.sprite.lookSprite===gun],[11,67,16,true],JSON.stringify(offers));
 assert.ok(actions.some(([verb,id])=>verb==='play'&&id===698));
 const p=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3],[3,4,8,9],0,
  (x,y)=>x<gun.rect.left||x>gun.rect.right||y<gun.rect.top||y>gun.rect.bottom);
 assert.ok(p);pointer.moveTo(p.x,p.y);pointer.leftDown();step();
 assert.deepEqual([cat.gs.history[0],cat.gs.history[1],cat.field7e53,cat.held,gun.held],[6,11,1,0,0]);
 pointer.leftUp();step();assert.equal(w.held,0);
});

test('a floor-drop search lets stock Walret naturally choose to chase the whistling empty hand',originalWalret,async()=>{
 // This visit enters search after release and selects WA.RDB response 197 to the whistle.
 const {w,pointer,step}=await hatchExploratoryWalret(1),{cat}=w,c=cat.being;
 const coat=oddballzCreatureBallPoint(c,36);
 pointer.moveTo(coat.x,coat.y);pointer.rightDown();step();assert.equal(cat.held,1);
 step();pointer.rightUp();step();pointer.moveTo(380,450);step();
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.held,w.held],[7,23,0,0]);
 for(let i=0;i<180&&cat.sm.state===23&&!cat.field93a3;i++)step();
 assert.deepEqual([cat.sm.state,cat.field93a3],[23,1],'the search finished its own first action');
 const mouth=oddballzCreatureBallPoint(c,22),x=mouth.x+16,y=mouth.y;
 pointer.moveTo(x,y);pointer.leftDoubleClick();step();
 // 10c0:28a9 emits event 15. WA.RDB's selected 197 interrupts search via
 // the 1110:1e34 source-target handoff and starts walking after the cursor.
 assert.deepEqual(cat.responsePacket.slice(0,3),[5,15,197]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,cat.field94b5,w.held],[16,25,5,5,0]);
 assert.equal(c.sprite.history[0],7);
 // Local 25 tracks the live cursor sprite. Move the empty hand once inside
 // its unconditional 200-pixel range, then measure Walret's travel while
 // the hand stays put, before any later activity can move the creature.
 const start={...cat.middle},targetX=start.x+(start.x<w.stage.width/2?120:-120),targetY=start.y;
 pointer.moveTo(targetX,targetY);
 const distance=()=>Math.hypot(cat.middle.x-targetX,cat.middle.y-targetY);
 const initial=distance();let pursued=false;
 for(let i=0;i<160&&cat.gs.state===16&&!pursued;i++){
  step();
  const hand=w.resolveSprite(5).middle;
  pursued=cat.gs.state===16&&cat.targetType===5&&hand.x===targetX&&hand.y===targetY&&distance()<initial;
 }
 assert.ok(pursued,'Walret closed the distance to the stationary empty hand during its chase');
 assert.equal(w.held,0);
 const contact=exposedPetContact(c,[36,4,5,30,31,7,8,9,10,11,29,2,3],[3,4,8,9],0);
 assert.ok(contact,'the walking Walret exposes a pettable coat region');
 pointer.moveTo(contact.x,contact.y);pointer.leftDown();step();
 assert.deepEqual([cat.gs.state,cat.gs.history[1]],[6,16],'the same empty hand can now stroke the pursuing Walret');
 pointer.leftUp();step();
 assert.deepEqual([w.shell.left[0],cat.held,w.held],[0,0,0]);
});

test('a playpen double-click reaches hatched Walret in an explicitly armed navigation search',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(1,false,null,useRetailWalretBrain),{cat}=w;
 pointer.moveTo(240,200);step();
 setupOddballzTargetAction(w,5,147,0);setOddballzGlobal(w,7);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.approach.target],[7,23,5]);
 // Set the local's completed-action latch directly to isolate the input frame.
 cat.field93a3=1;
 // 10f0:4241..43ba draws against Fear (flee), then against sliders 3 and 0 (attack the hand), then evenly
 // between walking over and affection. The attack arm is the one under test, so its three sliders are set
 // for it instead of waiting for a visit whose draws pass them.
 cat.sliders[7].setValue(0);cat.sliders[3].setValue(100);cat.sliders[0].setValue(100);
 pointer.leftDoubleClick();step();
 assert.deepEqual([w.shell.x[0],w.shell.y[0],w.shell.leftDouble[0]],[240,200,1]);
 assert.ok(w.brain.recent.some(([event,detail])=>event===15&&detail===-1),'the hand recorded the snap event');
 assert.equal(cat.approach.target,0,'the live dispatcher ran the search leave handler');
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType],[1,2,5],'Walret starts stalking the hand');
});

test('hatched Walret plays its stock stalking prelude toward a held Robo Pogo from a directed attack arrival',originalWalret,async t=>{
 const records=JSON.parse(readFileSync(new URL('index.json',tree))).creatures;
 const {w,step,pointer}=await hatchAtStageRate(t)('WALRET','WA',2,scene=>{
  scene.eggs[0].name=records.find(egg=>egg.code==='WA').name;
  useRetailWalretBrain(scene);
 },otherRetailTrayEggs(records,'WA'));
 const {cat,roboPogo:pogo}=w,{sprite,body}=cat.being;
 assert.equal(cat.being.model.oddLoveBreedName,'Lips');
 assert.equal(cat.hasOddLovePartner,true);
 pointer.moveTo(pogo.middle.x,pogo.middle.y);step();pointer.leftDown();step();
 assert.equal(pogo.held,1);
 pointer.moveTo(cat.middle.x<640?1220:60,cat.middle.y<380?700:70);step();step();
 assert.ok(Math.hypot(cat.middle.x-pogo.middle.x,cat.middle.y-pogo.middle.y)>=600);
 // Stage the second contact of attack local 25. Its waypoint is Utility,
 // while the target for stalking remains the Pogo held by the real hand.
 cat.targetType=21;setOddballzGlobal(w,1);clearOddballzScript(sprite,2,body);
 cat.sm.state=cat.sm.next=25;
 Object.assign(cat,{field94b5:6,field94b1:1,field94b9:1,field94a1:0,field93e7:0});
 const utility=w.resolveSprite(6),width=cat.baseSize.width*2,height=cat.baseSize.height*2;
 const r=body.targetRectangle(width,height,4);
 moveOddballzSprite(utility,(r.left+r.right)>>1,(r.top+r.bottom)>>1,w.stage);
 Object.assign(sprite,{targetSprite:utility,targetWidth:width,targetHeight:height,targetDivisor:4});
 const actions=sprite.trace=[];
 const finished=()=>Array.from(cat.sm.history).some((state,i,history)=>state===2&&history[i+1]===1);
 for(let tick=0;tick<240&&!finished();tick++)step();
 assert.ok(finished(),JSON.stringify({locals:[...cat.sm.history],global:cat.gs.state,packet:cat.responsePacket}));
 // WA.scp 318/0 can independently omit each of its two loops, so a
 // completed action need not display either optional sequence.
 assert.ok(actions.some(([kind,id,variant])=>kind==='play'&&id===318&&variant===0));
 assert.ok(actions.some(([kind,id])=>kind==='action done'&&id===318));
 assert.equal(pogo.held,1);pointer.leftUp();step();step();
 assert.deepEqual([pogo.held,pogo.holder===null],[0,true]);
});

test('stock push event 84 enters retail global 34, follows type 18, and accepts a double-click navigation interrupt',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(),cat=w.cat,sprite=cat.being.sprite,actions=sprite.trace=[];
 // 10c0:28a9 has captured an ongoing push when it admits 84.
 cat.field972d=1;w.event(84);processOddballzCatEvents(w);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,cat.field9635],[34,91,18,0]);
 assert.deepEqual(cat.responsePacket.slice(0,3),[18,84,220]);
 assert.deepEqual(cat.learningPacket.slice(0,3),[18,84,220]);
 assert.deepEqual([cat.emotionCooldown,cat.learningCooldown],[112,280]);
 const first=cat.sliders[7].value<50?0x410:0x3a8,second=first+1;
 const count=id=>actions.filter(([verb,action])=>verb==='play'&&action===id).length;
 assert.ok(count(first)>=4&&count(first)<=7);assert.ok(count(second)>=7&&count(second)<=13);
 assert.equal(sprite.fudgers[0].alignmentFrames,5);
 pointer.leftDoubleClick();step();
 assert.equal(cat.gs.state,7);assert.equal(cat.approach.target,5);
});
test('sustained Magnet push completes Walret local 91 and the item reaction reaches hand navigation without a click',originalWalret,()=>{
 const {w,step}=hatchModernWalret(),cat=w.cat,sprite=cat.being.sprite,actions=sprite.trace=[];
 const magnet=w.resolveSprite(18),jar=w.resolveSprite(15);
 // Model the Magnet's force input and reserve the two original random branches.
 // Both state transitions still wait for the authored action queues to finish.
 cat.field972d=1;cat.sliders[6].setCenter(100);cat.sliders[6].setValue(100);
 cat.sliders[8].setCenter(0);cat.sliders[8].setValue(0);
 jar.holder=cat;jar.shown=0;
 w.random={next:()=>cat.gs.state===19?100:0};
 w.event(84);processOddballzCatEvents(w);
 assert.equal(cat.sm.state,91);
 for(let tick=0;tick<900&&cat.gs.state===34;tick++){cat.push.active=1;step();}
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field93a3],[19,62,1]);
 assert.deepEqual([cat.sliders[6].value,cat.sliders[6].center],[0,0]);
 assert.equal(sprite.lookSprite,magnet);
 assert.ok(actions.some(([verb,action])=>verb==='play'&&action===0x23e));
 for(let tick=0;tick<450&&cat.gs.state===19;tick++)step();
 assert.deepEqual([cat.gs.state,cat.approach.target],[7,5]);
 assert.deepEqual([jar.holder,jar.shown],[null,1],'the authored item animation reached cue 3');
});
for(const [value,roll,global,local] of [[100,100,17,56],[0,49,12,33]]){
 test('stock Walret item reaction completes into '+(global===17?'fear':'grooming')+' from local 62',originalWalret,()=>{
  const {w,step}=hatchModernWalret(),{cat}=w;
  // Direct entry isolates the two local-62 exits from the preceding Magnet
  // push decision. The original Walret action still has to finish on stage.
  cat.targetType=18;cat.sliders[8].setCenter(value);cat.sliders[8].setValue(value);
  w.random={next:()=>roll};
  setOddballzGlobal(w,19);
  assert.deepEqual([cat.gs.state,cat.sm.state],[19,62]);
  for(let tick=0;tick<450&&cat.gs.state===19;tick++)step();
  assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType],[global,local,18]);
 });
}
for(const [slider5,global,local] of [[49,10,66],[50,1,2]]){
 test('stock Walret item reaction turns from the Magnet to '+(global===1?'stalk':'snub')+' the nearby hand',originalWalret,()=>{
  const {w,pointer,step}=hatchModernWalret(),{cat}=w;
  // Direct entry as in the fear/grooming tests. A failed grooming roll
  // exposes native predicate 21 at the two sides of its slider-5 threshold.
  for(const [id,value] of [[5,slider5],[6,0],[8,0]]){
   cat.sliders[id].setCenter(value);cat.sliders[id].setValue(value);
  }
  cat.targetType=18;w.random={next:()=>100};
  setOddballzGlobal(w,19);
  assert.deepEqual([cat.sm.state,cat.field93a3],[62,0]);
  for(let tick=0;tick<450&&cat.gs.state===19;tick++){
   pointer.moveTo(cat.middle.x+45,cat.middle.y);step();
  }
  assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType],[global,local,5]);
  assert.equal(cat.being.sprite.lookSprite===w.resolveSprite(5),true,'the successor looks at the live hand');
 });
}
for(const [parity,id,action] of [[0,91,0x2cc],[1,93,0x3f8]]){
 test(`retail ray misfire ${id} enters the authored Walret reaction and ejects a held toy`,originalWalret,()=>{
  const {w}=hatchModernWalret(),cat=w.cat,{sprite,body,model}=cat.being;
  const toy=w.resolveSprite(15),tip=w.resolveSprite(30);
  toy.holder=cat;toy.shown=0;
  const mouth=body.predictionPoint(7);
  cat.transformationPacket=[16,65,155,100,-1,100,undefined];
  const before=model.extraFuzz[0],expectedTip=w.scene.stageContents.tipStrings.get(9101);
  tip.field7f73=1;
  const original=w.random.next,draws=[9,parity];
  w.random.next=()=>draws.length?draws.shift():original();
  const actions=sprite.trace=[];
  assert.equal(tryOddballzRayMisfire(w),true);
  assert.deepEqual(draws,[]);
  assert.deepEqual([cat.gs.state,cat.sm.state],[26,79]);
  assert.ok(actions.some(([verb,id])=>verb==='play'&&id===action));
  assert.deepEqual(cat.responsePacket,[5,undefined,id,100,-1,100,112]);
  assert.equal(model.extraFuzz[0],id===91?5:before);
  assert.equal(cat.timedEmotions.includes(96),id===91);
  assert.deepEqual([toy.holder,toy.shown,toy.middle.x,toy.middle.y],[null,1,mouth.x,mouth.y]);
  assert.ok(toy.speed>=38&&toy.speed<=40);
  assert.deepEqual(Array.from(tip.tipBuffer.slice(0,expectedTip.length)),Array.from(expectedTip));
  assert.deepEqual([sprite.fudgers[17].value,sprite.fudgers[18].value],[0,0]);
 });
}
test('Toy Options previews change the flying Transformer beam and the held Gravitron range on stock stage ticks',originalWalret,async()=>{
 const resolve=await loadStockOddballzTransformResolver();
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,true,resolve);
 const take=owner=>{
  pointer.moveTo(owner.middle.x,owner.middle.y);step();pointer.leftDown();step();
  assert.equal(owner.held,1);assert.equal(owner.holder,null);
 };
 const editor=w.openToyOptions(),bullet=w.rayBullet;
 editor.preview(100,1);
 take(w.resolveSprite(16));pointer.moveTo(800,180);step();step();pointer.leftUp();step();
 // The gun fires on DroppedA1, after its release animation reaches that frame.
 for(let tick=0;tick<40&&!bullet.field7f75;tick++)step();
 // The bullet can update after the gun on this tick, or before it on the next.
 if(bullet.field7f73!==1)step();
 assert.equal(bullet.field7f75,1);
 assert.equal(bullet.field7f73,1);
 assert.equal(bullet.player.strip===bullet.originalStrip,false);
 editor.defaults();step();
 assert.equal(bullet.field7f75,1);
 assert.equal(bullet.player.strip===bullet.originalStrip,true);

 const ball=w.bigMetalBall,magnet=w.magnet;
 take(ball);pointer.moveTo(450,180);step();step();pointer.leftUp();step();
 editor.preview(102,100);
 take(magnet);pointer.moveTo(ball.middle.x+175,ball.middle.y);step();step();
 const distance=()=>Math.hypot(magnet.middle.x-ball.middle.x,magnet.middle.y-ball.middle.y);
 assert.ok(distance()>100&&distance()<350);
 assert.equal(ball.push.active,0);
 editor.cancel();step();
 assert.ok(distance()>100&&distance()<350);
 assert.equal(ball.push.active,1);assert.ok(ball.push.speed>0);
});
test('Toy Options Valence changes a thrown Atomic Ball before its wall bounce releases a Quark',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA'),ball=w.atomicBall,quark=w.quark;
 assert.equal(ball.holder,w.shelf);assert.ok(quark.holder);
 const editor=w.openToyOptions();assert.equal(editor.read(106),2);editor.preview(106,7);
 pointer.moveTo(ball.middle.x,ball.middle.y);step();pointer.leftDown();step();
 assert.equal(ball.held,1);assert.equal(ball.holder,null);
 pointer.moveTo(1200,230);step();step();
 pointer.moveTo(1208,230);pointer.leftUp();step();
 assert.deepEqual([ball.held,ball.speed,ball.friction],[0,8.5,1]);
 editor.cancel();step();
 assert.equal(ball.friction,.95);assert.equal(ball.speed,8.5);
 step();assert.ok(ball.speed<8.5);
 const before=ball.middle.x;let highest=before;
 for(let i=0;i<30&&quark.holder!==null;i++){step();highest=Math.max(highest,ball.middle.x);}
 assert.ok(highest>before);
 assert.equal(quark.holder,null);assert.equal(quark.shown,1);assert.ok(Math.cos(ball.angle)<0);
});

async function burstStockAtomicBall(t,directory,code,seed=1,forced=-1){
 const {w,pointer,step}=await hatchAtStageRate(t)(directory,code,seed,scene=>{
  const rdb=readFileSync(new URL('eggs/'+directory+'/odx/text/'+code+'.rdb',tree));
  scene.eggBrainTables=new Map([[code,{RDB:readOddballzSpeciesBrain(rdb,scene.brainDefaults)}]]);
 });
 const {cat,atomicBall:ball}=w;
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 pointer.moveTo(ball.middle.x,ball.middle.y);step();pointer.leftDown();step();assert.equal(ball.held,1);
 const x=Math.min(w.stage.width-80,Math.max(400,cat.middle.x+50)),y=cat.middle.y;
 pointer.moveTo(x,y);step();step();pointer.moveTo(x+3,y);pointer.leftUp();step();
 assert.equal(ball.holder,null);assert.ok(ball.speed>0);
 const coat=oddballzCreatureBallPoint(cat,36);pointer.moveTo(coat.x,coat.y);pointer.rightDown();step();
 assert.equal(cat.held,1);
 const follow=()=>pointer.moveTo(ball.middle.x,ball.middle.y);
 for(let i=0;i<320&&ball.field7f73<197;i++){follow();step();}
 assert.ok(ball.field7f73>=197,'the loose moving ball accumulated '+ball.field7f73+' close ticks');
 const heard=cat.heard.length,choose=w.brain.chooseEvent;
 // A caller's authored answer to the burst (event 107) is selected when that row is consulted.
 if(forced!==-1)w.brain.chooseEvent=index=>{if(index===107)w.brain.forced=forced;return choose(index);};
 const selection=t.mock.method(w.brain,'chooseEvent'),trace=cat.being.sprite.trace=[];
 follow();pointer.rightUp();step();step();assert.equal(cat.held,0);
 for(let i=0;i<24&&!cat.heard.slice(heard).some(([kind,id])=>kind==='event'&&id===107);i++)step();
 assert.ok(cat.heard.slice(heard).some(([kind,id])=>kind==='event'&&id===107),'the loose Atomic Ball emitted its proximity burst');
 step();
 const choices=selection.mock.calls.filter(call=>call.arguments[0]===107).map(call=>call.result.slice(0,6));
 return {w,choices,trace,step};
}

test('a loose Atomic Ball bursts after the player carries stock Lips alongside it',originalWalret,async t=>{
 // LP.RDB row 107 is 157, 169 and 97 at 50 each. Action 825 on the second
 // layer belongs to 157, so that answer is selected.
 const {choices,trace}=await burstStockAtomicBall(t,'LIPS','LP',1,157);
 assert.deepEqual(choices,[[19,107,157,100,-1,50]]);
 assert.ok(trace.some(([kind,layer,action])=>kind==='layer play'&&layer===2&&action===825),
  'the proximity burst started action 825 on Lips’s second layer');
});

test('stock Zott responds to the loose Atomic Ball bursting beside the hand',originalWalret,async t=>{
 const {w,choices,trace,step}=await burstStockAtomicBall(t,'ZOTT','AN');
 assert.deepEqual(choices,[[19,107,98,100,-1,50]]);
 assert.ok(trace.some(([kind,id])=>kind==='play'&&id===734));
 assert.deepEqual([w.cat.gs.state,w.cat.sm.state],[26,79]);
 const poses=new Set();
 for(let tick=0;tick<45&&w.cat.gs.state===26&&poses.size<2;tick++){
  if(w.cat.shown)poses.add(w.cat.being.body.state[0]);
  step();
 }
 assert.ok(poses.size>=2,'Zott visibly changes pose during the burst reaction');
});

test('stock Walret changes shape when its loose Atomic Ball bursts',originalWalret,async t=>{
 const {w,step,choices}=await burstStockAtomicBall(t,'WALRET','WA',3);
 assert.deepEqual(choices,[[19,107,178,100,-1,100]]);
 const {being}=w.cat,banks=being.sprite.fudgers;
 assert.deepEqual([w.shapePercentages[1],w.shapePercentages[5],banks[14].target,banks[16].target],[100,100,-150,-150]);
 for(let i=0;i<12&&(long(being.state,1)>=0||long(being.state,5)>=0);i++)step();
 assert.ok(w.cat.shown&&long(being.state,1)<0&&long(being.state,5)<0);
 const actual=being.poseOf(being.state).positions,control=being.state.slice();
 control.fill(0,1,3);control.fill(0,5,7); // Same animation frame without the two axis offsets.
 const normal=being.poseOf(control).positions;
 assert.ok(actual.some((pixel,i)=>i%3!==2&&!being.model.omitted[Math.floor(i/3)]&&pixel!==normal[i]),
  'the effect changes a projected body-ball position at the displayed frame');
});

for(const [stroke,title] of [
 [null,'stock Honker eats the Atomic Ball after the player offers it on the floor and selects its authored response 173'],
 ['spit','stock Honker spits out the offered Atomic Ball on authored response 217 and lets the player pick it up'],
 ['align','a coat stroke interrupts stock Honker before it swallows the offered Atomic Ball'],
 ['swallowed','a coat stroke after swallowing keeps the offered Atomic Ball inside stock Honker'],
 ['spitting','stock Honker keeps the swallowed Atomic Ball when touched before its spit cue on authored response 217'],
])test(title,originalWalret,async t=>{
 const records=JSON.parse(readFileSync(new URL('index.json',tree))).creatures;
 const {w,step,pointer}=await hatchAtStageRate(t)('HONKER','HK',stroke==='swallowed'?2:1,scene=>{
  scene.eggs[0].name=records.find(egg=>egg.code==='HK').name;
  const rdb=readFileSync(new URL('eggs/HONKER/odx/text/HK.rdb',tree));
  scene.eggBrainTables=new Map([['HK',{RDB:readOddballzSpeciesBrain(rdb,scene.brainDefaults)}]]);
 },otherRetailTrayEggs(records,'HK'));
 const {cat,atomicBall:ball}=w;
 assert.equal(cat.being.model.oddLoveBreedName,'Quadrapus');
 assert.equal(w.crate.eggs.find(egg=>egg.code==='QP').name,'Quadrapus');
 assert.equal(cat.hasOddLovePartner,true);
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 const choices=t.mock.method(w.brain,'chooseEvent');
 // The feeding entry can immediately switch to swatting. Offer the loose
 // ball again if Honker accepted event 102 but chose to play with it.
 const admitsEating=()=>cat.responsePacket[1]===102&&cat.responsePacket[2]===194&&cat.gs.state===3&&cat.targetType===19;
 for(let offer=0;offer<4&&!admitsEating();offer++){
  pointer.moveTo(ball.middle.x,ball.middle.y);step();pointer.leftDown();step();assert.equal(ball.held,1);
  // HK.RDB's shelf pickup has priority 80; the gentle release is only 25.
  // Keep the ball in hand until the previous response permits the weaker offer.
  pointer.moveTo(800,250);step();
  for(let i=0;i<140&&cat.responsePacket[5]>25&&cat.emotionCooldown>0;i++)step();
  // Local 25 tests the loose owner's middle against a rectangle projected
  // from the head. Put it at the visible snout and let the hand come to rest.
  const snout=oddballzCreatureBallPoint(cat,cat.being.model.keyBalls.nose);
  pointer.moveTo(pointer.x+snout.x-ball.middle.x,pointer.y+snout.y-ball.middle.y);step();step();
  pointer.leftUp();step();step();assert.equal(ball.held,0);
 }
 const drops=choices.mock.calls.filter(call=>call.arguments[0]===102).map(call=>call.result[2]);
 assert.ok(admitsEating(),'floor choices '+JSON.stringify(drops)+'; admitted '+JSON.stringify(cat.responsePacket));
 if(stroke==='align'||stroke==='swallowed'){
  const swallowed=stroke==='swallowed',local=swallowed?40:39;
  const reached=()=>cat.gs.state===3&&cat.sm.state===local&&(swallowed?ball.holder===cat:ball.holder===null);
  for(let i=0;i<540&&!reached();i++)step();
  assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,w.held],[3,local,19,0]);
  assert.equal(ball.holder,swallowed?cat:null);
  assert.equal(ball.shown,swallowed?0:1);
  const coat=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3,0,1],
   [1,2,3,4,5,6,7,8,9],0,(x,y)=>x>=0&&y>=0&&x<w.stage.width&&y<w.stage.height&&
    (swallowed||x<ball.rect.left||x>=ball.rect.right||y<ball.rect.top||y>=ball.rect.bottom));
  assert.ok(coat,'Honker exposes its coat clear of the offered toy');
  const touch=bindStageTouch(w,pointer);touch('pointerdown',8,coat.x,coat.y);step();
  assert.deepEqual(Array.from(cat.gs.history.slice(0,2)),[6,3],'a free finger interrupts the current feeding action');
  assert.equal(ball.holder,swallowed?cat:null);
  assert.deepEqual([ball.held,ball.shown,cat.attachedType],[0,swallowed?0:1,0]);
  touch('pointerup',8,coat.x,coat.y);step();
  assert.deepEqual([w.shell.left[0],cat.held,cat.inEgg,cat.shown],[0,0,0,1]);
  return;
 }
 const path=[];
 for(let i=0;i<540&&!w.brain.recent.some(([id])=>id===106);i++){
  const state=[cat.gs.state,cat.sm.state,cat.targetType].join('/');
  if(path.at(-1)!==state)path.push(state);
  step();
 }
 assert.ok(w.brain.recent.some(([id])=>id===106),'Honker’s route after the floor offer '+JSON.stringify(path));
 assert.deepEqual([ball.holder===cat,ball.shown,cat.shown],[true,0,1]);
 assert.ok(cat.events.includes(106));
 const trace=cat.being.sprite.trace=[];
 // HK.RDB gives 217, 173 and 237 equal weight for event 106. The answer each
 // case is about is selected through the forced word: 217 in the two
 // spit-action cases, 173 in the eating case (one visit's draw gave 173
 // and another's 237).
 const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+106*20,20);
 assert.deepEqual([2,8,14].map(offset=>[row.getInt16(offset,true),row.getInt16(offset+2,true)]),[[217,50],[173,50],[237,50]]);
 w.brain.forced=stroke?217:173;
 step();
 const swallow=choices.mock.calls.filter(call=>call.arguments[0]===106).map(call=>call.result.slice(0,6));
 assert.equal(swallow.length,1);
 const [source,event,response,,,priority]=swallow[0];
 assert.deepEqual([source,event,response,priority],[19,106,stroke?217:173,100]);
 assert.deepEqual([ball.holder===cat,ball.shown],[true,0]);
 if(!stroke)return;
 assert.deepEqual([...cat.responsePacket.slice(0,3),cat.gs.state,cat.sm.state],[19,106,217,19,62]);
 assert.ok(trace.some(([kind,id])=>kind==='play'&&id===574),'Honker queues the spit action for a swallowed item');
 if(stroke==='spitting'){
  const coat=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3],
   [3,4,8,9],0,(x,y)=>x>=0&&y>=0&&x<w.stage.width&&y<w.stage.height);
  assert.ok(coat);assert.equal(w.held,0);assert.equal(cat.being.sprite.cues&8,0);
  const finger=bindStageTouch(w,pointer);finger('pointerdown',8,coat.x,coat.y);step();
  assert.deepEqual([...cat.gs.history.slice(0,2)],[6,19]);
  assert.deepEqual([ball.holder===cat,ball.shown,ball.held],[true,0,0]);
  finger('pointerup',8,coat.x,coat.y);step();
  assert.deepEqual([w.shell.left[0],ball.holder===cat,ball.shown],[0,true,0]);
  return;
 }
 for(let i=0;i<360&&ball.holder===cat;i++)step();
 assert.deepEqual([ball.holder===null,ball.shown,ball.held,cat.shown],[true,1,0,1],
  'the script releases the swallowed Atomic Ball into the playpen');
 const release={...ball.middle};
 // At first the loose ball overlaps the mouth. Wait for a visible, reachable
 // point on its flight so the click belongs to the ball itself.
 let pickup;
 for(let i=0;i<90&&!pickup;i++){
  step();
  const {x,y}=ball.middle,r=ball.rect;
  if((x!==release.x||y!==release.y)&&x>=0&&x<w.stage.width&&y>=0&&y<w.stage.height&&
    x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom&&ball.shown&&ball.holder===null&&
    oddballzCreatureHitBall(cat.being,{x,y},0,0,cat.being.publishedRect)===-1)pickup={x,y};
 }
 assert.ok(pickup,'the spit moves the loose ball into reach clear of Honker');
 pointer.moveTo(pickup.x,pickup.y);pointer.leftDown();step();
 assert.deepEqual([w.held,ball.held,ball.holder===null,cat.held],[1,1,true,0]);
 pointer.leftUp();step();
 assert.deepEqual([w.held,ball.held],[0,0]);
});

test('throwing the stock Seismo-Ball against the playpen wall plays the retail thud Wave',originalWalret,()=>{
 const thud=readFileSync(new URL('sounds/retail/sounds/BB_THUD2.wav',tree)),heard=[];
 let clock=100;
 const {w,pointer,step:stageTick}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>{
  scene.createShelfSound=rng=>createOddballzShelfSound({
   table:scene.stageContents.shelf.defaultSounds,bytes:new Map([['BB_THUD2.WAV',thud]])
  },{running:true,playWave(bytes,flags){
   if(bytes!==null){assert.equal(flags,7);assert.ok(thud.equals(bytes));heard.push(clock);}
   return 1;
  }},rng,()=>clock);
 });
 const step=()=>{clock+=ODDBALLZ_UPDATE_MS;stageTick();},ball=w.bigMetalBall;
 pointer.moveTo(ball.middle.x,ball.middle.y);step();pointer.leftDown();step();
 assert.equal(ball.held,1);
 // 1158:1efd plays slot 5 on release. Leave room for that thud to occur
 // several ticks before 1130:2947 plays the same slot on wall impact.
 pointer.moveTo(w.stage.width-240,180);step();step();assert.equal(heard.length,0);
 pointer.moveTo(w.stage.width-195,180);pointer.leftUp();step();
 const release=clock;
 assert.equal(ball.held,0);assert.deepEqual(heard,[release]);assert.ok(Math.cos(ball.angle)>0);
 for(let i=0;i<12&&Math.cos(ball.angle)>0;i++){
  assert.deepEqual(heard,[release],'travel through the playpen must stay quiet');
  step();
 }
 assert.ok(Math.cos(ball.angle)<0,'the ball is travelling back into the playpen');
 const impact=clock;
 assert.ok(impact>release);assert.deepEqual(heard,[release,impact]);
 step();assert.deepEqual(heard,[release,impact],'the rebound must not repeat the impact');
});
test('dropping the Transformer from the shelf fires the beam and changes Walret on ordinary playpen ticks',originalWalret,async()=>{
 const resolve=await loadStockOddballzTransformResolver();
 const {w,pointer,step}=hatchModernWalret(1,true,resolve),cat=w.cat,gun=w.resolveSprite(16);
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 pointer.moveTo(gun.middle.x,gun.middle.y);step();pointer.leftDown();step();
 assert.equal(gun.held,1);
 for(let i=0;i<3;i++){
  const r=cat.rect;
  pointer.moveTo(Math.trunc((r.left+r.right)/2)+95,Math.trunc((r.top+r.bottom)/2)-15);step();
 }
 pointer.leftUp();
 for(let i=0;i<40&&cat.field920d===-1;i++)step();
 assert.deepEqual(w.brain.recent[0],[64,-1]);assert.equal(cat.field920d,9250);
 assert.equal(cat.being.model.eyelidColour,resolve('WA',9250).model.eyelidColourBackup);
 assert.ok(w.rayBullet.holder===w.limboSprite);
});

function installWalretForms(w){
 const read=name=>readFileSync(new URL(name,tree)),master=readOddballzLnzModel(read('common/base/lnz/MASTER.lnz'));
 const names=JSON.parse(read('program/strings.json')),forms=new Map();
 for(const id of [9227,9249]){
  const stem=names[id].split('\\').pop().replace(/\.lnz$/i,'').toUpperCase();
  forms.set(id,{stem,model:readOddballzLnzModel(read('eggs/WALRET/odd/lnz/'+stem+'.lnz'),master),textures:w.scene.creatures.get('WA').textures});
 }
 w.scene.resolveTransformation=(code,id)=>{assert.equal(code,'WA');return forms.get(id)??null;};
 return forms;
}
test('positive Walret COW and DOG forms preserve the selected egg paint file across two model publications',originalWalret,()=>{
 const {w}=hatchModernWalret(),cat=w.cat,being=cat.being,ballz=being.ballz,live=being.model;
 const forms=installWalretForms(w);
 live.colours[0]=168;live.eyelidColour=76;ballz.paintFlags[0]=1;
 // FUTURE14 is an authored Jester form absent from Walret and shared art.
 // 1058:168e reports and rethrows the missing LNZ before any paint save.
 assert.throws(()=>w.applySelectedCatTransformation(9242),/9242/);
 assert.deepEqual([cat.field920d,live.colours[0],live.eyelidColour,ballz.paintFlags[0],ballz.field0dfa],[-1,168,76,1,0]);
 for(const id of [9227,9249]){
  w.applySelectedCatTransformation(id);
  assert.equal(cat.field920d,id);assert.equal(being.model,live);assert.equal(being.ballz,ballz);
  assert.deepEqual([live.colours[0],live.eyelidColour,ballz.paintFlags[0]],
   [forms.get(id).model.coloursBackup[0],forms.get(id).model.eyelidColourBackup,0]);
  if(id===9227){live.colours[0]=43;live.eyelidColour=44;ballz.paintFlags[0]=1;}
 }
 w.applySelectedCatTransformation(0);
 assert.equal(cat.field920d,-1);assert.equal(being.model,live);assert.equal(cat.lastAge,cat.age);
 assert.deepEqual([live.colours[0],live.eyelidColour,ballz.paintFlags[0],ballz.field0df8,ballz.field0dfa],[168,76,1,1,0]);
});

test('the stock Brain transforms a hatched Walret on a real beam contact for both ray preferences',originalWalret,()=>{
 for(const option of [0,1]){
  const {w,step}=hatchModernWalret(1,true),cat=w.cat,gun=w.resolveSprite(16);
  for(let i=0;i<240&&cat.gs.state===28;i++)step();
  assert.notEqual(cat.gs.state,28);
  const cow=installWalretForms(w).get(9227).model;
  w.profileInts.set(100,option);
  const target=cat.rect;
  moveOddballzSprite(gun,Math.trunc((target.left+target.right)/2)+95,Math.trunc((target.top+target.bottom)/2)-15,w.stage);
  launchOddballzRayBullet(w.rayBullet,w);
  tickOddballzRayBullet(w.rayBullet,w);
  if(w.rayBullet.holder===null)tickOddballzRayBullet(w.rayBullet,w);
  assert.equal(w.rayBullet.contacts[8],1,JSON.stringify({target,beam:w.rayBullet.rect,z:cat.z,local:cat.sm.state}));
  assert.deepEqual(w.brain.recent[0],[64+option,-1]);
  const next=w.random.next;
  w.random.next=()=>53; // Ordinary hit, then Walret's fourth Farminator slot (COW).
  processOddballzCatEvents(w);
  assert.deepEqual(cat.transformationPacket.slice(0,6),[16,64+option,154+option,100,-1,100]);
  assert.equal(cat.field920d,9227);assert.equal(cat.being.model.eyelidColour,cow.eyelidColourBackup);
  assert.equal(cat.timedEmotions[0],option?-1:154);
  w.random.next=()=>5; // After the model changes, enter the native idle branch.
  step();w.random.next=next;
  assert.equal(cat.gs.state,5);assert.equal(cat.field920d,9227);
  assert.equal(cat.responseSoundRequest.id,17,'COW uses the cue for its original string-table ID');
  if(option===0){
   const remaining=cat.timedEmotions[1];
   assert.ok(remaining>0&&remaining<=44*14);
   for(let tick=1;tick<remaining;tick++)step();
   assert.deepEqual([cat.field920d,cat.timedEmotions[0],cat.timedEmotions[1]],[9227,154,1]);
   step();
   assert.equal(cat.field920d,-1);assert.equal(cat.timedEmotions[0],-1);
  }
 }
});

test('quick relighting restores a transformed Walret from the selected crate slot and preserves its live body',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(),cat=w.cat,body=cat.being,light=w.resolveSprite(26);
 const selected=w.scene.creatures.get('WA'),activeModel=body.model;
 const expected=reconstructOddballzAgeModel(emptyOddballzLnzModel(),selected.parents.primary,selected.parents.secondary,cat.age,createOddballzRandom(1));
 const script=body.sprite,controller=script.fudgers[0],sliders=cat.sliders;
 // The restore path starts with an existing transformation and its earlier
 // response target. The player supplies both switch presses through the shelf.
 cat.responsePacket[0]=light.type;
 installWalretForms(w);w.applySelectedCatTransformation(9227);cat.sliders[11].setValue(50);
 activeModel.scale=expected.scale+15;cat.lastAge=-1;
 body.ballz.paintFlags[0]=1;body.ballz.field0dfa=1;
 const press=()=>{pointer.moveTo(light.middle.x,light.middle.y);pointer.leftDown();step();};
 press();assert.equal(w.lightsOn,false);
 pointer.leftUp();step();press();
 assert.equal(w.lightsOn,true);assert.equal(cat.field920d,-1);assert.equal(cat.lastAge,cat.age);
 assert.deepEqual([sliders[12].value,sliders[13].value],Array.from(selected.model.locomoteTypes));
 assert.equal(body.model.scale,expected.scale);assert.equal(body.model.valid,1);
 assert.deepEqual([body.ballz.paintFlags[0],body.ballz.field0dfa],[0,0]);
 assert.ok(cat.being===body&&body.model===activeModel&&body.sprite===script&&script.fudgers[0]===controller);
 assert.equal(light.soundRequest.id,66);assert.ok(light.holder===w.shelf);assert.equal(w.held,0);
 // This original seed takes the post-restoration reaction. Its authored
 // script must finish and return control to the ordinary navigation state.
 assert.deepEqual([cat.gs.state,cat.sm.state],[26,79]);
 pointer.leftUp();let ticks=0;
 while(cat.gs.state===26&&ticks++<300)step();
 assert.equal(cat.gs.state,7);assert.equal(cat.field920d,-1);assert.equal(cat.shown,1);
});

function strokeMountedWalret(w,pointer,step){
 const {cat,roboPogo:pogo}=w,pickup=pogo.clampRect,rotation=cat.being.sprite.fudgers[0];
 const coat=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3],[3,4,8,9],0,
  (x,y)=>x<pickup.left||x>pickup.right||y<pickup.top||y>pickup.bottom);
 assert.ok(coat,'Walret exposes coat clear of the Robo Pogo pickup bounds');
 pointer.moveTo(coat.x,coat.y);pointer.leftDown();step();
 assert.deepEqual([cat.gs.state,cat.gs.history[1],cat.z,rotation.drift,rotation.aimDisabled],[6,23,0,0,true]);
 assert.deepEqual([pogo.holder===null,pogo.held,cat.attachedType],[true,0,0]);
 pointer.leftUp();step();
}

test('stock Walret lands on the Robo Pogo offered from its shelf slot, balances and dismounts on a coat stroke',originalWalret,async t=>{
 const records=JSON.parse(readFileSync(new URL('index.json',tree))).creatures;
 const pictures=await openStockOddballzPictures();
 const {w,step,pointer}=await hatchAtStageRate(t)('WALRET','WA',1,scene=>{
  scene.eggs[0].name=records.find(row=>row.code==='WA').name;
  useRetailWalretBrain(scene);
  scene.stageContents.shelf.filmstrips.set('\\art\\flmstrps\\Wind.flm',pictures.filmstrip('common/retail','WIND'));
 },otherRetailTrayEggs(records,'WA'));
 const {cat,roboPogo:pogo}=w,actions=cat.being.sprite.trace=[],offers=[];
 const socket={...pogo.middle};
 for(let attempt=0;attempt<3;attempt++){
  for(let tick=0;tick<114&&cat.emotionCooldown>0;tick++)step();
  pointer.moveTo(pogo.middle.x,pogo.middle.y);step();pointer.leftDown();step();
  assert.equal(pogo.held,1);
  const yaw=cat.being.body.state[9]*Math.PI/128,reach=cat.baseSize.width;
  const x=Math.round(cat.middle.x-Math.cos(yaw)*reach),y=Math.round(cat.middle.y-Math.sin(yaw)*reach);
  for(let i=0;i<3;i++){pointer.moveTo(pointer.x+x-pogo.middle.x,pointer.y+y-pogo.middle.y);step();}
  const choice=cat.responsePacket.slice(0,3),locals=new Set();
  let observed=false;
  for(let tick=0;tick<160;tick++){
   if(cat.targetType===21)locals.add(cat.gs.state+'/'+cat.sm.state);
   if(cat.gs.state===15&&cat.sm.state===25&&cat.targetType===21&&cat.field94a1){observed=true;break;}
   step();
  }
  offers.push({choice,locals:[...locals],observed});
  if(observed){
   pointer.leftUp();step();assert.equal(pogo.held,0);
   for(let tick=0;tick<180;tick++){
    if(cat.gs.state===23&&cat.sm.state===68&&cat.field93a3&&cat.targetType===21){
     assert.deepEqual([cat.z,pogo.holder===null,pogo.held],[5000,true,0]);
     assert.ok(actions.some(([verb,id])=>verb==='play'&&id===702));
     let started=false,balanceFrame;
     for(let i=0,at=actions.length;i<180&&cat.gs.state===23;i++){
      step();
      for(;at<actions.length;at++){
       const [verb,id]=actions[at];
       if(verb==='action start'&&id===612)started=true;
       if(verb==='action done'&&id===612)started=false;
       if(started&&verb==='frame')balanceFrame=id;
      }
      if(balanceFrame!==undefined)break;
     }
     assert.deepEqual([cat.gs.state,cat.sm.state],[23,68],JSON.stringify({offers,packet:cat.responsePacket}));
     assert.ok(Number.isInteger(balanceFrame),'the stock balance action displayed a body frame');
     assert.equal(cat.being.body.state[0],balanceFrame);
     strokeMountedWalret(w,pointer,step);return;
    }
    step();
   }
   break;
  }
  pointer.moveTo(socket.x,socket.y);step();step();pointer.leftUp();step();
  assert.equal(pogo.holder===w.shelf,true);
 }
 assert.fail('No stock Robo Pogo landing: '+JSON.stringify({offers,packet:cat.responsePacket,locals:[...cat.sm.history]}));
});

test('Walret rides the registered BigMetalBall from a saved walking observation on public stage ticks',originalWalret,()=>{
 walretRidesLooseToy(hatchModernWalret,17);
});

for(const pressToy of [false,true])test(pressToy?'picking up Robo Pogo underneath its rider claims the toy without stroking Walret':
 'Walret mounts Robo Pogo and lands through its authored jump cue before a free coat stroke dismounts it',originalWalret,async()=>{
 const pictures=await openStockOddballzPictures();
 const hatch=()=>hatchModernWalret(pressToy?1:2,false,null,scene=>{
  scene.stageContents.shelf.filmstrips.set('\\art\\flmstrps\\Wind.flm',pictures.filmstrip('common/retail','WIND'));
 });
 const {w,pointer,step}=walretRidesLooseToy(hatch,21),{cat,roboPogo:pogo}=w;
 const pickup=pogo.clampRect,rotation=cat.being.sprite.fudgers[0];
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.z,rotation.aimDisabled],[23,68,5000,false]);
 assert.equal(cat.ridingToy,pogo);
 if(pressToy){
  let point;
  const bounds=cat.being.publishedRect;
  for(let y=pickup.bottom;y>=pickup.top&&!point;y-=3){
   for(let x=pickup.left;x<=pickup.right;x+=3){
    if(oddballzCreatureHitBall(cat.being,{x,y},0,0,bounds)===-1){point={x,y};break;}
   }
  }
  assert.ok(point,'Robo Pogo has an exposed pickup point below the rider');
  pointer.moveTo(point.x,point.y);pointer.leftDown();step();
  assert.deepEqual([w.held,pogo.held,cat.held,cat.field7e53],[1,1,0,0]);
  assert.notEqual(cat.gs.state,6);
  assert.notEqual(cat.sm.state,68);
  assert.equal(cat.ridingToy,null);
  pointer.leftUp();step();assert.equal(pogo.held,0);return;
 }
 strokeMountedWalret(w,pointer,step);
});

test('a loose Robo Pogo charged by a Seismo-Ball drop hits stock Walret through ordinary input',originalWalret,async()=>{
 await loosePogoHitsStockWalret(hatchModernWalret);
});

test('a Transformer beam charges the loose stock Robo Pogo on a direct hit',originalWalret,async()=>{
 const art=await openStockOddballzPictures();
 const {w,pointer,step}=hatchModernWalret(1,true,await loadStockOddballzTransformResolver(),scene=>{
  scene.stageContents.shelf.filmstrips.set('\\art\\flmstrps\\Wind.flm',art.filmstrip('common/retail','WIND'));
 });
 const {cat,rayBullet:beam,roboPogo:pogo}=w,gun=w.resolveSprite(16);
 function take(toy){pointer.moveTo(toy.middle.x,toy.middle.y);step();pointer.leftDown();step();assert.equal(toy.held,1);}
 function aim(toy,x,y){pointer.moveTo(pointer.x+x-toy.middle.x,pointer.y+y-toy.middle.y);step();}
 take(pogo);
 for(let tick=0;tick<3;tick++)aim(pogo,350,140);
 pointer.leftUp();step();assert.deepEqual([pogo.held,pogo.holder],[0,null]);
 take(gun);
 // Fire across the moving toy from its right. The beam advances 40 pixels
 // each update after starting 15 left and 15 below the gun. Hold the last
 // pointer position through two samples so the aim correction cannot throw it.
 for(let tick=0;tick<3;tick++)aim(gun,pogo.middle.x+135,pogo.middle.y-15);
 step();step();
 assert.ok(pogo.field7f73<=40);
 const heard=cat.heard.length;
 pointer.leftUp();step();
 for(let tick=0;tick<40&&!beam.contacts[21];tick++)step();
 assert.equal(beam.contacts.indexOf(1),21,'Robo Pogo takes the first beam contact');
 assert.ok(cat.heard.slice(heard).some(([kind,id])=>kind==='event'&&id===63));
 assert.deepEqual(w.brain.recent[0],[66,-1]);assert.equal(beam.holder,w.limboSprite);
 assert.ok(pogo.field7f73>=42,'the direct hit puts Robo Pogo in the angry charge range');
});

test('dropping the stock Seismo-Ball fires a second visible Snow shot from the loose Fire',originalWalret,async t=>{
 const {w,step,pointer}=await hatchAtStageRate(t)('WALRET','WA',1,useRetailWalretBrain);
 const {cat,snow,shelf}=w,fire=w.resolveSprite(22),ball=w.resolveSprite(17),limbo=w.resolveSprite(4);
 const shots=()=>cat.heard.filter(([kind,id])=>kind==='event'&&id===147).length;
 const take=toy=>{
  assert.ok(toy.holder===shelf);
  pointer.moveTo(toy.middle.x,toy.middle.y);step();pointer.leftDown();step();
  assert.equal(toy.held,1);
 };
 const aim=(toy,x,y)=>{
  for(let i=0;i<4;i++){pointer.moveTo(pointer.x+x-toy.middle.x,pointer.y+y-toy.middle.y);step();}
 };
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 take(fire);aim(fire,320,100);pointer.leftUp();step();
 for(let i=0;i<32&&!shots();i++)step();
 assert.equal(shots(),1,'the first shot came from the player releasing Fire');
 for(let i=0;i<80&&snow.holder!==limbo;i++)step();
 assert.ok(snow.holder===limbo&&fire.holder===null&&!fire.held);
 take(ball);aim(ball,700,150);assert.equal(shots(),1);
 pointer.leftUp();step();assert.equal(ball.held,0);
 for(let i=0;i<32&&shots()===1;i++)step();
 assert.equal(shots(),2);
 assert.ok(fire.holder===null&&!fire.held&&snow.holder===null&&snow.field7f73===1);
 // 1140:1f1b moves Snow left 40 before its script publishes the next pose.
 // On the second flight tick its scale controllers also change the visible bounds.
 const x=snow.middle.x,flightTick=snow.field7fc1;
 step();
 assert.equal(snow.field7fc1,flightTick+1);
 assert.ok(snow.holder===null&&snow.field7f73===1&&snow.middle.x<x,'the second projectile advances left on screen');
});

test('holding a charged Robo Pogo against stock Walret repeats contact before a fast throw restarts its hopping strip',originalWalret,async()=>{
 await carryChargedPogoAgainstWalret(hatchModernWalret);
});

test('both physical eye receivers leave limbo at their respective projected Walret ball and enter Food navigation',originalWalret,()=>{
 for(const [type,ball] of [[12,14],[13,15]]){
  const {w}=hatchModernWalret(),{cat}=w,eye=w.resolveSprite(type);
  const point=oddballzCreatureBallPoint(cat.being,ball,cat.rect);
  const fallback=w.resolveSprite(7),scale=cat.being.state[0x16]<<16|cat.being.state[0x15]&0xffff;
  const expectedScale=Math.trunc(eye.model.ballScale*scale/cat.being.model.ballScale);
  assert.equal(eye.holder,w.resolveSprite(3));
  ejectOddballzEye(eye,w,ball);
  assert.deepEqual([eye.field825b,eye.field825d,eye.field825f],[2,point.x,point.y]);
  assert.deepEqual([eye.shown,eye.holder,fallback.holder,eye.z],[1,null,null,10000]);
  assert.deepEqual([eye.behavior.state,eye.sm.state,eye.sprite.layerAction[0]],[2,3,36]);
  assert.equal(eye.sprite.fudgers[17].target,expectedScale);
 }
});

test('direct eye responses release the original physical owners and remap subsequent requests to an attached eye',originalWalret,()=>{
 for(const [id,roll,expected] of [[87,50,[3,1]],[88,50,[1,3]],[89,50,[3,3]],[90,49,[3,3]],[90,50,[3,1]]]){
  const {w}=hatchModernWalret(),{cat}=w,eyes=[w.resolveSprite(12),w.resolveSprite(13)];
  const timers=cat.timedEmotions.slice(),draws=[];
  w.random={next(){draws.push(1);return roll;}};
  const apply=id=>applyOddballzBaseResponse(w,[23,160,id,100,-1,100,0]);
  apply(id);assert.deepEqual(eyes.map(eye=>eye.sm.state),expected);
  assert.equal(draws.length,id===90?2:1,'only 90 makes the optional second-eye roll before choosing the animation');
  for(const [i,eye] of eyes.entries())if(expected[i]===3){
   assert.deepEqual([eye.holder,eye.shown,eye.sprite.layerAction[0]],[null,1,36]);
   assert.equal(w.shapePercentages[70+2*i],100);
  }
  if(expected.includes(1)){
   apply(id===88?88:90);assert.deepEqual(eyes.map(eye=>eye.sm.state),[3,3]);
  }
  const before=draws.length;apply(89);assert.equal(draws.length,before,'both eyes already out');
  assert.deepEqual(cat.timedEmotions,timers);
 }
});

test('BigMetalBall leaves the stock Shelf under the hand, drops, and returns on normal stage input',originalWalret,()=>{
 takeAndReturnMetalBall(()=>modernEggWorld('WALRET','WA'));
});

test('retail Pop Box shelf drop plays the selected stock WAV and completes the original Jingle duration', {
 skip:originalWalret.skip||(![1,2,3,4].every(i=>existsSync(new URL('songs/JB_TUNE'+i+'.WAV',tree)))&&'stock Pop Box WAVs are unavailable')
},async()=>{
 const songs=new Map([1,2,3,4].map(i=>{
  const name='JB_TUNE'+i+'.WAV';
  return ['\\songs\\'+name,readFileSync(new URL('songs/'+name,tree))];
 })),selected='\\songs\\JB_TUNE3.WAV',played=[];
 const cues=new Map(['JB_POP1','JB_RSET1','POP1'].map(name=>[name+'.WAV',readFileSync(new URL('sounds/retail/sounds/'+name+'.wav',tree))]));
 let clock=100;
 const songStarts=[];
 const {w,pointer,step:stageTick}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>{
  scene.popBoxTunes=[...songs.keys()];
  scene.createShelfSound=rng=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,bytes:cues,popBoxSongs:songs},
   {running:true,playWave(bytes,flags){
    if(bytes!==null){
     assert.equal(flags,7);
     const row=[...songs,...cues].find(([,file])=>file.equals(bytes));
     assert.ok(row,'unexpected recording on the Wave output');played.push(row[0]);
     if(row[0]===selected)songStarts.push(clock);
    }
    return 1;
   }},rng,()=>clock);
 });
 const step=()=>{clock+=ODDBALLZ_UPDATE_MS;stageTick();};
 const box=w.resolveSprite(20),head=w.resolveSprite(37);
 assert.equal(box.holder,w.shelf);
 const options=w.openToyOptions();assert.equal(options.read(107),1);options.preview(107,0);await options.accept();
 const chooser=w.openPopBoxTuneSelection();await chooser.accept([selected]);
 assert.deepEqual(chooser.songs.filter(row=>row.selected).map(row=>row.filename),[selected]);
 pointer.moveTo(box.middle.x,box.middle.y);step();pointer.leftDown();step();
 assert.deepEqual([box.holder,box.held],[null,1]);assert.ok(w.cat.heard.some(row=>row[0]==='event'&&row[1]===109));
 pointer.moveTo(570,320);step();step();pointer.leftUp();step();
 assert.deepEqual([box.held,box.field7fc7,box.field7fc9],[0,1,0]);
 assert.deepEqual(played,[selected]);assert.equal(chooser.songs[box.field7fcb].filename,selected);
 const droppedAt=clock;
 assert.equal(box.sound.secondaryDeadline-droppedAt,1757);
 for(let tick=1;tick<=100;tick++){
  step();
  if(tick===58)assert.equal(box.sound.count,1,'song is queued while the current Wave plays');
  if(tick===59)assert.equal(box.sound.count,0,'expired Wave admits the queued song');
 }
 assert.deepEqual(songStarts.map(time=>time-droppedAt),[0,1770]);
 assert.deepEqual([box.field7fc7,box.field7fc9],[1,100]);
 step();assert.deepEqual([box.field7fc7,box.field7fc9],[0,0]);
 for(let tick=0;tick<40&&!played.some(name=>cues.has(name));tick++)step();
 assert.ok(played.includes('JB_POP1.WAV')||played.includes('JB_RSET1.WAV'),'stock pop or reset cue reached Wave output');
 assert.ok(played.filter(name=>songs.has(name)).every(name=>name===selected));
 if(!played.includes('JB_POP1.WAV')){
  assert.ok(w.cat.heard.some(row=>row[0]==='event'&&row[1]===118));
  // Grabbing the reset box opens its lid before the next drop.
  pointer.moveTo(box.middle.x,box.middle.y);step();pointer.leftDown();step();
  for(let i=0;i<40&&!box.field7fd3;i++)step();
 }
 assert.ok(played.includes('JB_POP1.WAV'));
 assert.equal(head.holder,null);assert.ok(w.cat.heard.some(row=>row[0]==='event'&&row[1]===119));
 if(!box.held){
  pointer.moveTo(box.middle.x,box.middle.y);step();pointer.leftDown();step();
  assert.equal(box.player.current,box.player.strip.named('GrabbedB').index);
 }
 assert.equal(box.held,1);
 const replay=played.length;
 pointer.leftUp();step();
 assert.deepEqual([box.held,box.field7fc7,box.player.current],[0,1,box.player.strip.named('DroppedC').index]);
 assert.deepEqual(played.slice(replay),[selected]);
 for(let i=0;i<100;i++)step();
 assert.deepEqual([box.field7fc7,box.field7fc9,box.field7fd3],[1,100,1]);
 const beforeStop=w.cat.heard.length,atEnd=played.length;
 step();
 assert.deepEqual(played.slice(atEnd),['POP1.WAV']);
 assert.deepEqual([box.field7fc7,box.field7fc9,head.holder===null],[0,0,true]);
 assert.ok(w.cat.heard.slice(beforeStop).some(row=>row[0]==='event'&&row[1]===118));
 for(let i=0;i<60;i++)step();
 assert.equal(played.length,atEnd+1,'the selected song stays stopped beyond its Wave duration');
});

test('stock Walret can play with the Pop Box when the prepared playpen has no song catalog',originalWalret,async t=>{
 const {w,pointer,step}=await hatchAtStageRate(t)('WALRET','WA',1,useRetailWalretBrain);
 const box=w.resolveSprite(20),home={...box.middle};
 assert.equal(w.openPopBoxTuneSelection,undefined);
 assert.equal(box.holder===w.shelf,true);
 pointer.moveTo(home.x,home.y);step();pointer.leftDown();step();
 assert.deepEqual([box.held,box.holder===null],[1,true]);
 pointer.moveTo(570,320);step();step();pointer.leftUp();step();
 assert.deepEqual([box.held,box.holder===null,box.field7fc7,box.field7fc9],[0,true,1,0]);
 assert.notDeepEqual(box.middle,home);
 assert.ok(w.cat.heard.some(row=>row[0]==='event'&&row[1]===109));
});

test('the playpen hand cannot take an attached stock Pop Box until the creature releases it',originalWalret,async t=>{
 const {attachOddballzCatTarget,detachOddballzCatTarget}=await import('../../web/oddballz/cat-attachment.js');
 const {w,pointer,step}=await hatchAtStageRate(t)('WALRET','WA',1,useRetailWalretBrain);
 const {jack,cat}=w;
 pointer.moveTo(jack.middle.x,jack.middle.y);step();pointer.leftDown();step();
 assert.equal(jack.held,1);
 pointer.moveTo(570,320);step();step();pointer.leftUp();step();
 assert.equal(jack.holder,null);
 // Direct the native mouth attachment and release. Both attempts to take the
 // loose physical owner go through the normal playpen hand and stage tick.
 attachOddballzCatTarget(w,20,7);
 assert.deepEqual([cat.attachedType,jack.field5f],[20,1]);
 pointer.moveTo(jack.middle.x,jack.middle.y);pointer.leftDown();step();
 assert.deepEqual([jack.held,w.held,cat.attachedType,jack.field5f],[0,0,20,1]);
 pointer.leftUp();step();detachOddballzCatTarget(w);
 assert.deepEqual([cat.attachedType,jack.field5f],[0,0]);
 pointer.moveTo(jack.middle.x,jack.middle.y);pointer.leftDown();step();
 assert.deepEqual([jack.held,w.held],[1,1]);
});

test('stock Grinnz reacts when the player handles the shelved Pop Box',originalWalret,async t=>{
 const {w,pointer,step}=await hatchAtStageRate(t)('GRINNZ','GZ',1,scene=>{
  scene.creatureProfiles={toyOptions:new Map([[0x81,scene.eggs[0].tray-1]])};
  scene.popBoxTunes=[1,2,3,4].map(n=>'\\songs\\JB_TUNE'+n+'.WAV');
  const bank=readFileSync(new URL('eggs/GRINNZ/odx/text/GZ.rdb',tree));
  scene.eggBrainTables=new Map([['GZ',{RDB:readOddballzSpeciesBrain(bank,scene.brainDefaults)}]]);
 });
 const {cat}=w,box=w.resolveSprite(20),choices=[],trace=cat.being.sprite.trace=[];
 // GZ.RDB row 109 is 293, 197 and 198 at 50 each. Action 995 belongs to 293, so that answer is selected when
 // the row is consulted (four lifts of one visit drew only 197 and 198).
 const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+109*20,20);
 assert.deepEqual([2,8,14].map(offset=>row.getInt16(offset,true)),[293,197,198]);
 const choose=w.brain.chooseEvent;
 w.brain.chooseEvent=index=>{if(index===109)w.brain.forced=293;return choose(index);};
 for(let lift=0;lift<4;lift++){
  pointer.moveTo(box.middle.x,box.middle.y);step();step();
  pointer.leftDown();step();assert.equal(box.held,1);
  for(let tick=0;tick<4&&cat.responsePacket[1]!==109;tick++)step();
  choices.push(cat.responsePacket.slice(0,3));
  if(cat.responsePacket[1]===109&&cat.responsePacket[2]===293)break;
  pointer.leftUp();step();assert.equal(box.holder===w.shelf,true);
  for(let tick=0;tick<4&&cat.responsePacket[1]!==110;tick++)step();
  choices.push(cat.responsePacket.slice(0,3));
  w.publishShelfContents();
 }
 assert.deepEqual(choices.at(-1),[20,109,293],JSON.stringify(choices));
 assert.deepEqual([cat.shown,cat.gs.state,cat.sm.state],[1,26,79]);
 assert.equal(trace.find(([verb,action])=>verb==='play'&&action===995)?.[2],0);
 // GZ.scp 995/0 resets the fudgers with 923, then 216 plays 1876..1896.
 let previous,advanced=false;
 for(let tick=0;tick<160&&cat.gs.state===26&&!advanced;tick++){
  const frame=cat.being.body.state[0];
  advanced=previous>=1876&&frame<=1896&&frame===previous+1;
  previous=frame;step();
 }
 assert.ok(advanced,'Grinnz displayed consecutive frames of its Pop Box pickup action');
});

for(const [breed,code,directory] of [['Zott','AN','ZOTT'],['Lips','LP','LIPS']])
test('stock '+breed+' startles when the dropped Pop Box spring head appears',originalWalret,async()=>{
 const name='\\songs\\JB_TUNE3.WAV',song=readFileSync(new URL('songs/JB_TUNE3.WAV',tree));
 const pop=readFileSync(new URL('sounds/retail/sounds/JB_POP1.wav',tree)),heard=[];
 let clock=100;
 const {w,pointer,step:tick}=await hatchFirstRetailEgg(directory,code,1,scene=>{
  scene.deferAmbientGestures=breed==='Lips';
  const bank=readFileSync(new URL('eggs/'+directory+'/odx/text/'+code+'.rdb',tree));
  scene.eggBrainTables=new Map([[code,{RDB:readOddballzSpeciesBrain(bank,scene.brainDefaults)}]]);
  scene.popBoxTunes=[name];
  scene.createShelfSound=rng=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,
   bytes:new Map([['JB_POP1.WAV',pop]]),popBoxSongs:new Map([[name,song]]),eggWaves:new Map([[code,stockTraySound(code).waves]])},
   {running:true,playWave(bytes){if(bytes&&song.equals(bytes))heard.push('song');if(bytes&&pop.equals(bytes))heard.push('pop');return 1;}},rng,()=>clock);
 });
 const step=()=>{clock+=ODDBALLZ_UPDATE_MS;tick();},box=w.resolveSprite(20),head=w.resolveSprite(37),{cat}=w;
 const options=w.openToyOptions();options.preview(107,code==='LP'?1:0);await options.accept();
 await w.openPopBoxTuneSelection().accept([name]);
 const trace=cat.being.sprite.trace=[];
 pointer.moveTo(box.middle.x,box.middle.y);step();pointer.leftDown();step();assert.equal(box.held,1);
 pointer.moveTo(630,350);step();step();step();pointer.leftUp();step();assert.equal(box.held,0);
 for(let i=0;i<(code==='LP'?380:180)&&!heard.includes('pop');i++){
  if(box.field7fcf&&!box.held){
   pointer.moveTo(box.middle.x,box.middle.y);step();pointer.leftDown();step();
  }else step();
 }
 for(let i=0;i<4&&cat.responsePacket[1]!==119;i++)step();
 assert.ok(heard.includes('song'));assert.ok(heard.includes('pop'));
 assert.equal(head.holder,null);
 assert.ok(w.brain.recent.some(([event,detail])=>event===119&&detail===-1));
 assert.deepEqual(cat.responsePacket.slice(0,2),[20,119],JSON.stringify({history:w.brain.history,packet:cat.responsePacket}));
 assert.deepEqual([cat.gs.state,cat.sm.state],[26,79]);
 const response=cat.responsePacket[2];
 if(code==='AN'){
  assert.equal(response,182);assert.deepEqual([cat.sliders[11].value,cat.sliders[7].value],[0,100]);
  assert.ok(trace.some(([verb,id])=>verb==='play'&&id===704));
 }else{
  assert.equal(response,291);assert.ok(trace.some(([verb,id])=>verb==='play'&&id===993));
 }
});

test('a shelf Gravitron attracts the loose Seismo-Ball on retail playpen pointer ticks',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA');
 const ball=w.bigMetalBall,magnet=w.magnet;
 const take=owner=>{
  pointer.moveTo(owner.middle.x,owner.middle.y);step();pointer.leftDown();step();
  assert.equal(owner.held,1);assert.equal(owner.holder,null);
 };
 take(ball);pointer.moveTo(450,180);step();step();pointer.leftUp();step();
 assert.equal(ball.held,0);assert.equal(ball.holder,null);
 take(magnet);
 assert.equal(magnet.player.strip.frames[magnet.player.current].name,'GrabbedA');
 pointer.moveTo(ball.middle.x+100,ball.middle.y);step();step();
 const distance=()=>Math.hypot(magnet.middle.x-ball.middle.x,magnet.middle.y-ball.middle.y);
 const first=distance();
 assert.equal(ball.push.active,1);assert.ok(ball.push.speed>0);
 step();assert.ok(distance()<first);assert.equal(magnet.field7f79,1);
 assert.ok(magnet.player.current>=6&&magnet.player.current<=17,'attracting PlayLoopA frame');
 pointer.leftUp();step();assert.equal(magnet.holder,null);assert.equal(magnet.held,0);
 assert.equal(magnet.player.strip.frames[magnet.player.current].name,'DroppedA');
});

test('a loose Gravitron gently pulls the Walret egg released from the retail tray',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA');
 const {magnet,egg}=w;
 pointer.moveTo(magnet.middle.x,magnet.middle.y);step();pointer.leftDown();step();
 assert.equal(magnet.held,1);
 pointer.moveTo(480,300);step();step();pointer.leftUp();step();
 assert.deepEqual([magnet.holder,magnet.held,magnet.field7f73,Number(w.shell.magnetOnlyWhenHeld)],[null,0,1,0]);

 const slot=oddballzCrateRects(w.crate,w.place).slots[w.scene.eggs[0].slot-1];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();pointer.leftDown();step();
 assert.deepEqual([egg.code,egg.held],['WA',1]);
 pointer.moveTo(magnet.middle.x+55,magnet.middle.y);step();step();pointer.leftUp();step();
 assert.deepEqual([egg.shown,egg.holder,egg.held,egg.speed,egg.push.active],[1,null,0,0,1]);
 const dx=egg.middle.x-magnet.middle.x,dy=egg.middle.y-magnet.middle.y;
 const impulse=egg.push.speed;
 assert.ok(dx>30&&dx<90&&Math.abs(dy)<25,`released egg offset ${dx},${dy}`);
 // At the stock intensity (50), a 30–95 pixel separation gives a weak
 // impulse below 3 pixels; a generic 1.0 owner gets at least 8 instead.
 assert.equal(w.shell.magnetIntensity,2);assert.ok(impulse>0&&impulse<3,`egg impulse ${impulse}`);
 const before={...egg.middle},fraction={...egg.fraction},angle=egg.push.angle;
 step();
 // +f4 records physical movement before the hatch filmstrip can shift the rectangle.
 assert.ok(egg.places[0].x<before.x);
 assert.ok(Math.abs(egg.places[0].x-(before.x+fraction.x+Math.cos(angle)*impulse))<1e-5);
 assert.ok(Math.abs(egg.places[0].y-(before.y+fraction.y+Math.sin(angle)*impulse))<1e-5);
});

test('Walret starts playing with BigMetalBall and arms its jump during ordinary stage walking',originalWalret,()=>{
 walretApproachesBall(hatchModernWalret);
});

for(const stroke of [false,true])test(stroke?'stock Walret accepts a coat stroke while the released Gravitron still pushes it':
 'stock Walret reacts to the Gravitron taken out of its shelf after hatching',originalWalret,async()=>{
 const resolve=await loadStockOddballzTransformResolver();
 const {w,pointer,step}=hatchModernWalret(1,true,resolve);
 const {cat,magnet}=w;
 pointer.moveTo(magnet.middle.x,magnet.middle.y);step();
 const before=cat.heard.length;
 pointer.leftDown();step();
 assert.equal(magnet.held,1);
 assert.ok(cat.heard.slice(before).some(row=>row[0]==='event'&&row[1]===77));
 // Event 77 has no stock response. Follow the Cat with the hand far
 // enough away to keep applying the field as Walret moves across the room.
 let pushed=0;
 for(let n=0;n<240&&cat.sm.state!==91;n++){
  const offset=cat.middle.x<w.stage.width/2?125:-125;
  pointer.moveTo(cat.middle.x+offset,cat.middle.y);step();
  if(cat.field972d)pushed++;
 }
 assert.ok(pushed>=41,'native Cat push counter ran for '+pushed+' ticks');
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType],[34,91,18]);
 assert.deepEqual(cat.responsePacket.slice(0,3),[18,84,220]);
 if(stroke){
  assert.equal(Number(w.shell.magnetOnlyWhenHeld),0);
  pointer.leftUp();step();
  assert.deepEqual([magnet.held,magnet.holder,cat.gs.state,cat.sm.state],[0,null,34,91]);
  assert.ok(cat.field972d,'the loose Gravitron is still pushing Walret');
  const point=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3],[3,4,8,9],0,
   (x,y)=>x<magnet.rect.left||x>magnet.rect.right||y<magnet.rect.top||y>magnet.rect.bottom);
  assert.ok(point,'Walret exposes a coat ball away from the loose Gravitron');
  pointer.moveTo(point.x,point.y);pointer.leftDown();step();
  assert.deepEqual([cat.field7e53,cat.gs.history[0],cat.gs.history[1],magnet.held],[1,6,34,0]);
  assert.equal(magnet.holder,null);pointer.leftUp();step();return;
 }
 // Moving the held toy beyond its stock range removes the next physical
 // push and takes local 91's no-force exit, irrespective of script length.
 pointer.moveTo(cat.middle.x<w.stage.width/2?w.stage.width-40:40,cat.middle.y);step();
 assert.equal(cat.field972d,0);assert.equal(cat.gs.state,17);
});

function withoutAmbientGestures(hatch){
 return (directory,code,seed,prepare,...args)=>hatch(directory,code,seed,scene=>{
  scene.deferAmbientGestures=true;
  prepare?.(scene);
 },...args);
}
// These long-running toy scenarios use native XSliders. One stage update
// represents 30 ms regardless of how fast the headless machine executes it.
function hatchAtStageRate(t){
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 return (directory,code,seed,prepareScene,extraEggs)=>hatchFirstRetailEgg(directory,code,seed,prepareScene,()=>{
  elapsed+=ODDBALLZ_UPDATE_MS;
 },extraEggs);
}
async function hatchFirstRetailEgg(directory,code,seed,prepareScene=null,beforeStep=null,extraEggs=[]){
 const stage=modernEggWorld(directory,code,seed,true,await loadStockOddballzTransformResolver(),extraEggs,prepareScene);
 if(beforeStep){
  const update=stage.step;
  stage.step=()=>{beforeStep();return update();};
 }
 const {w,pointer,step}=stage,{cat}=w,slot=oddballzCrateRects(w.crate,w.place).slots[w.scene.eggs[0].slot-1];
 pointer.moveTo(Math.trunc((slot.left+slot.right)/2),Math.trunc((slot.top+slot.bottom)/2));
 step();step();pointer.leftDown();step();pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let i=0;i<500&&cat.inEgg;i++)step();
 assert.deepEqual([cat.code,cat.inEgg],[code,0]);return stage;
}

test('the shelf camera previews and saves a naturally hatched stock Walret',originalWalret,()=>exerciseStockCamera(hatchModernWalret));
test('Spacebar previews and saves a naturally hatched stock Walret as the displayed JPEG XL',originalWalret,()=>exerciseStockCamera(hatchModernWalret,'WA','space'));

test('a shelf photograph prompts a hatched stock Quadrapus to pose for the camera',originalWalret,async()=>{
 const {w,trace}=await exerciseStockCamera(async(seed,_transformer,_resolve,prepare)=>{
  const stage=await hatchFirstRetailEgg('QUADRPUS','QP',seed,scene=>{
   prepare(scene);
   const bytes=readFileSync(new URL('eggs/QUADRPUS/odx/text/QP.rdb',tree));
   scene.eggBrainTables=new Map([['QP',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
  });
  for(let i=0;i<240&&stage.w.cat.gs.state===28;i++)stage.step();
  // QP.RDB row 9 is 289, 290 and 181 at 50 each, and no other row holds 290.
  // The pose under test is 290's action 992, so that answer is selected.
  stage.w.brain.forced=290;
  return stage;
 },'QP');
 const actions=trace.filter(([verb])=>verb==='play').map(([,action])=>action);
 const {cat}=w;
 assert.deepEqual(cat.responsePacket.slice(0,3),[1,9,290]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType],[26,79,1]);
 assert.deepEqual(actions,[992]);
});

test('stock Lips reacts to the shelf camera by looking toward the shutter',originalWalret,async t=>{
 const hatch=hatchAtStageRate(t);
 const {w,trace}=await exerciseStockCamera(async(_seed,_transformer,_resolve,prepare)=>{
  const stage=await hatch('LIPS','LP',6,scene=>{
   prepare(scene);
   const bank=readFileSync(new URL('eggs/LIPS/odx/text/LP.rdb',tree));
   scene.eggBrainTables=new Map([['LP',{RDB:readOddballzSpeciesBrain(bank,scene.brainDefaults)}]]);
  });
  for(let tick=0;tick<240&&stage.w.cat.gs.state===28;tick++)stage.step();
  return stage;
 },'LP');
 const {cat}=w;
 assert.deepEqual(cat.responsePacket.slice(0,3),[1,9,217]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType],[19,62,1]);
 assert.equal(cat.being.sprite.lookSprite===w.shelf,true);
 assert.ok(trace.some(([verb,id])=>verb==='play'&&id===151));
});

test('stock Lips camouflages its coat after a Shelf camera photograph',originalWalret,async t=>{
 const pictures=await openStockOddballzPictures();
 const {w,step,pointer}=await hatchAtStageRate(t)('LIPS','LP',1,scene=>{
  const rdb=readFileSync(new URL('eggs/LIPS/odx/text/LP.rdb',tree));
  scene.eggBrainTables=new Map([['LP',{RDB:readOddballzSpeciesBrain(rdb,scene.brainDefaults)}]]);
  scene.rgb=readOddballzPalette(readFileSync(new URL('common/base/text/PAL.out',tree)));
  scene.colours=oddballzColourLookup(scene.rgb);scene.drawing.index=scene.colours.index;
  scene.tile=pictures.filmstrip('common/base','PLAY').frames[0];
  const entry=scene.creatures.get('LP'),materials=new Map();
  entry.textures=slot=>{
   const name=entry.model.textureList[slot].name.slice(1).replaceAll('\\','/').toLowerCase();
   const path=pictures.texturePaths.find(path=>path.toLowerCase()===name);
   if(!materials.has(path))materials.set(path,readOddballzTexture(pictures.bitmap(path),scene.rgb,scene.colours));
   return materials.get(path);
  };
 });
 const {cat}=w;
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 const nodes=new Map(),doc={getElementById:id=>{
  if(!nodes.has(id))nodes.set(id,Object.assign(new EventTarget(),{show(){this.open=true;},close(){this.open=false;},focus(){}}));
  return nodes.get(id);
 }};
 let previews=0;
 doc.getElementById('odd-photo-preview').getContext=()=>({createImageData:(width,height)=>({data:new Uint8ClampedArray(width*height*4)}),
  putImageData(){previews++;}});
 w.scene.showCameraNotice=assert.fail;
 const win={},tkey=key=>key;
 const take=bindOddballzPhotoPreview(doc,win,w,tkey,()=>{},{encode:()=>Uint8Array.of(0),gallery:{save:async()=>({name:'oddz0.jxl'})}}); //every photo is kept as it is taken
 const dispatch=bindOddballzCameraCommand(w,win,tkey,take),selection=t.mock.method(w.brain,'chooseEvent');
 const button=w.shelf.contents.buttons[4],panel=doc.getElementById('odd-photo-dialog');
 pointer.moveTo((button.left+button.right)>>1,(button.top+button.bottom)>>1);step();
 for(let shot=1;shot<=10;shot++){
  pointer.leftDown();step();assert.equal(w.shelf.pressedButton,4);
  pointer.leftUp();step();assert.equal(w.shell.field4,7);dispatch();
  assert.deepEqual([w.shell.field4,panel.open,previews],[0,true,shot]);
  panel.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key:'Escape'}));assert.equal(panel.open,false);
  step();
  if(cat.being.ballz.textureOverride)break;
  for(let tick=0;tick<12;tick++)step();
 }
 const choices=selection.mock.calls.filter(call=>call.arguments[0]===9).map(call=>call.result.slice(0,4));
 assert.deepEqual(choices.at(-1),[1,9,172,100],JSON.stringify(choices));
 // LP.RDB row 9 is 217 (80), 283 (80), 172 (10). Which of the two common
 // answers each earlier photograph gets is the selector's draw; the order
 // pinned here before was one visit's stream. What the selector (1098:03db)
 // fixes is that every answer is authored for the row and that none comes
 // three times running: two selections take 0x3fff twice from 0x7fff, leaving
 // 1, below the eligibility threshold 0x7ff.
 const answers=choices.map(row=>row[2]);
 assert.ok(answers.slice(0,-1).every(id=>id===217||id===283),JSON.stringify(answers));
 assert.ok(!answers.some((id,i)=>i>=2&&id===answers[i-1]&&id===answers[i-2]),JSON.stringify(answers));
 const drawing=oddballzCreatureDrawing(cat.being),coat=drawing.ballz.textureOverride;
 assert.ok(coat,'the camera reaction installed the background on Lips');
 const render=ballz=>{
  const surface=createOddballzSurface(w.stage.width,w.stage.height);
  drawOddballzBallzFrame(surface,cat.being.scene,{...drawing,ballz,drawState:copyOddballzDrawState(drawing.drawState)});
  return surface.pixels;
 };
 const visible=render(drawing.ballz),normal=render({...drawing.ballz,textureOverride:null});
 assert.ok(visible.some((pixel,i)=>pixel!==normal[i]),'the active camouflage changes the visible coat at the same pose');
});

test('stock Honker reacts to a photograph taken with the shelf camera',originalWalret,async()=>{
 const {w,step,trace}=await exerciseStockCamera(async(seed,_transformer,_resolve,prepare)=>{
  const stage=await hatchFirstRetailEgg('HONKER','HK',seed,scene=>{
   scene.deferAmbientGestures=true;
   prepare(scene);
   const bytes=readFileSync(new URL('eggs/HONKER/odx/text/HK.rdb',tree));
   scene.eggBrainTables=new Map([['HK',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
  });
  for(let i=0;i<240&&stage.w.cat.gs.state===28;i++)stage.step();
  return stage;
 },'HK');
 assert.deepEqual(w.cat.responsePacket.slice(0,3),[1,9,284]);
 assert.deepEqual([w.cat.gs.state,w.cat.sm.state,w.cat.targetType],[26,79,1]);
 assert.ok(trace.some(([verb,id])=>verb==='play'&&id===986));
 // HK.scp 986/0 opens with cue 19 and calls 128 (sequence 849..859).
 // Honker displays 850 after alignment, then resumes navigation.
 const poses=[w.cat.being.body.state[0]];
 for(let i=0;i<48&&w.cat.gs.state===26&&w.cat.field9273===284;i++){step();poses.push(w.cat.being.body.state[0]);}
 assert.deepEqual(poses.slice(-3),[159,850,7730]);
 assert.deepEqual([w.cat.shown,w.cat.gs.state],[1,7]);
});

test('right-clicking the retail Shelf camera displays Popup Help while automatic help is off',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>{
  const strings=JSON.parse(readFileSync(new URL('program/strings.json',tree)));
  scene.stageContents={...scene.stageContents,popupStrings:new Map([[9406,strings[9406].replace(/\0$/,'')]])};
  scene.textPlatform={measurePopupText:()=>({width:54,height:12})};
 });
 step();w.publishShelfContents();
 const r=w.shelf.contents.buttons[4],x=(r.left+r.right)>>1,y=(r.top+r.bottom)>>1;
 w.shell.field440=0;
 pointer.moveTo(x,y);step();for(let i=0;i<15;i++)step();
 assert.equal(w.shelfPopup?.shown,0);
 pointer.rightDown();step();
 assert.deepEqual([w.shelfPopup.text,w.shelfPopup.shown,w.shell.field4],['Take Picture',1,0]);
 assert.deepEqual(w.shelfPopup.rect,{left:x-32,right:x+32,top:y+31,bottom:y+49});
});

test('a fast phone tap opens the Shelf Info book with all eggs in the crate',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>{scene.eggInfoAvailable=true;});
 const touch=bindStageTouch(w,pointer);
 step();w.publishShelfContents();
 const r=w.shelf.contents.buttons[1],x=(r.left+r.right)>>1,y=(r.top+r.bottom)>>1;
 touch('pointerdown',1,x,y);touch('pointerup',1,x,y);
 step();assert.notEqual(w.shell.field4,15);
 step();assert.deepEqual([w.shell.field4,w.shell.field20c,w.shell.field20e],[15,-1,-1]);
 assert.deepEqual(w.crate.out,[]);
});

for(const start of ['on neutral floor','on the parked toy','with a quick second tap'])test('two-finger shelf help starting '+start+' leaves the retail Atomic Ball parked',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>{
  const strings=JSON.parse(readFileSync(new URL('program/strings.json',tree)));
  scene.stageContents={...scene.stageContents,popupStrings:new Map([[9303,strings[9303].replace(/\0$/,'')]])};
  scene.textPlatform={measurePopupText:()=>({width:54,height:12})};
  scene.creatureProfiles={toyOptions:new Map([[0x3a,0]])};
 });
 const touch=bindStageTouch(w,pointer);
 step();w.publishShelfContents();
 const ball=w.atomicBall,{x,y}=ball.middle,fromFloor=start==='on neutral floor';
 const parked=()=>{assert.equal(ball.holder,w.shelf);assert.equal(ball.held,0);assert.equal(w.held,0);};
 parked();assert.equal(w.shell.field440,0);
 touch('pointerdown',1,fromFloor?1000:x,fromFloor?500:y);
 if(fromFloor){
  step();assert.equal(w.shell.left[0],1);parked();
 }
 touch('pointerdown',2,fromFloor?1020:x+20,fromFloor?520:y+20);
 if(start==='with a quick second tap'){
  touch('pointerup',2,x+20,y+20);touch('pointerup',1,x,y);
  step();parked();assert.equal(w.shell.right[0],1);
  assert.deepEqual([w.shelfPopup.text,w.shelfPopup.shown],['Atomic Ball',1]);
  step();parked();assert.equal(w.shell.right[0],0);
  return;
 }
 if(fromFloor){
  step();assert.deepEqual([w.shell.left[0],w.shell.right[0]],[0,1]);parked();
  touch('pointermove',1,x,y);
 }
 for(let i=0;i<2;i++){
  step();parked();
  assert.deepEqual([w.shell.x[0],w.shell.y[0],w.shell.left[0],w.shell.right[0]],[x,y,0,1]);
  assert.deepEqual([w.shelfPopup.text,w.shelfPopup.shown],['Atomic Ball',1]);
 }
 touch('pointerup',2,x+20,y+20);step();parked();
 assert.deepEqual([w.shell.left[0],w.shell.right[0]],[0,0]);
 touch('pointerup',1,x,y);step();parked();
});

test('pressing the retail shelf Help button opens its manual once on a completed click',originalWalret,async()=>{
 const {w,pointer,step}=hatchModernWalret(1,true),rect=w.shelf.contents.buttons[0];
 const point=()=>{pointer.moveTo((rect.left+rect.right)>>1,(rect.top+rect.bottom)>>1);step();step();};
 const press=()=>{point();pointer.leftDown();step();},release=()=>{pointer.leftUp();step();};
 press();release();assert.notEqual(w.shell.field4,6);
 w.scene.helpAvailable=true;
 press();pointer.moveTo(0,0);step();release();assert.notEqual(w.shell.field4,6);
 const heard=w.cat.heard.length;
 press();assert.notEqual(w.shell.field4,6);
 release();assert.equal(w.shell.field4,6);
 assert.ok(w.cat.heard.slice(heard).some(([kind,id])=>kind==='event'&&id===10));
 const {bindOddballzShelfHelp}=await import('../../web/oddballz/app.js');
 let opens=0;const dispatch=bindOddballzShelfHelp(w,()=>opens++);
 dispatch();dispatch();assert.equal(opens,1);assert.equal(w.shell.field4,0);
});

test('stock Lips reacts to Get Oddballz Info on a Shelf button release',originalWalret,async t=>{
 const {w,pointer,step}=await hatchAtStageRate(t)('LIPS','LP',1,scene=>{
  const bytes=readFileSync(new URL('eggs/LIPS/odx/text/LP.rdb',tree));
  scene.eggBrainTables=new Map([['LP',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
  scene.eggInfoAvailable=true;
 });
 const {cat}=w,row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+11*20,20);
 assert.deepEqual([2,8,14].map(offset=>row.getInt16(offset,true)),[191,243,-1]);
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 const r=w.shelf.contents.buttons[1],heard=cat.heard.length;
 pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();step();
 pointer.leftDown();step();assert.notEqual(w.shell.field4,15);
 pointer.leftUp();step();
 assert.deepEqual([w.shell.field4,w.shell.field20c,w.shell.field20e],[15,0,9]);
 assert.ok(cat.heard.slice(heard).some(([kind,id])=>kind==='event'&&id===11));
 for(let tick=0;tick<4&&cat.responsePacket[1]!==11;tick++)step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[1,11,243]);
 assert.deepEqual([cat.sliders[11].value,cat.gs.state,cat.sm.state],[100,26,79]);
});

test('the retail Shelf Info button publishes the first out egg only on an enabled inside release',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(1,true),r=w.shelf.contents.buttons[1];
 const hover=()=>{pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();step();};
 const press=()=>{hover();pointer.leftDown();step();};
 const release=()=>{pointer.leftUp();step();};
 press();release();assert.notEqual(w.shell.field4,15);
 w.scene.eggInfoAvailable=true;
 press();pointer.moveTo(8,8);step();release();assert.notEqual(w.shell.field4,15);
 const start=w.cat.heard.length;
 press();assert.notEqual(w.shell.field4,15);release();
 assert.deepEqual([w.shell.field4,w.shell.field20c,w.shell.field20e],[15,0,6]);
 assert.ok(w.cat.heard.slice(start).some(([kind,id])=>kind==='event'&&id===11));
});

test('dropping the Fire toy by hand hits a hatched stock Walret with Snow',originalWalret,()=>exerciseFireContact(hatchFirstRetailEgg));

test('stock Dynaroo accepts a coat stroke while still fluffed by a Snow shot',originalWalret,async t=>{
 const game=await hatchAtStageRate(t)('DYNAROO','DI',1,scene=>{
  const bytes=readFileSync(new URL('eggs/DYNAROO/odx/text/DI.rdb',tree));
  scene.eggBrainTables=new Map([['DI',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {w,step,pointer}=game,{cat,snow}=w;
 await exerciseFireContact(async()=>game);
 const fuzz=cat.being.model.extraFuzz.subarray(0,67);
 for(let tick=0;tick<8&&!(cat.sm.state===61&&fuzz[0]>0);tick++)step();
 assert.deepEqual([cat.responsePacket.slice(0,3),cat.gs.state,cat.sm.state],[[22,148,214],18,61]);
 assert.ok(fuzz.every(value=>value>0));
 const fire=w.resolveSprite(22),rect=cat.being.rect;
 let coat;
 for(const ball of [36,24,5,20,42,48,55,0]){
  const point=oddballzCreatureBallPoint(cat.being,ball,rect),r=fire.rect;
  if(point.x>=r.left&&point.x<=r.right&&point.y>=r.top&&point.y<=r.bottom)continue;
  const hit=oddballzCreatureHitBall(cat.being,point,0,0,rect);
  if(hit>=0&&hit<65){coat=point;break;}
 }
 assert.ok(coat,'a visible coat ball is exposed beside the loose Fire');
 pointer.moveTo(coat.x,coat.y);pointer.leftDown();step();
 assert.deepEqual([cat.gs.state,...cat.sm.history.slice(0,3)],[6,48,47,61]);
 assert.deepEqual([w.held,cat.field7e53,cat.held,fire.held],[1,1,0,0]);
 assert.ok(fuzz.every(value=>value===0));
 assert.equal(snow.field7fc5,1,'a single hit remains recorded');
 pointer.leftUp();step();assert.deepEqual([w.held,cat.field7e53],[0,0]);
});

function savedTrainingVisits(directory,code){
 const {indexedDB}=memoryOrigin(),source=readFileSync(new URL(`eggs/${directory}/odx/text/${code}.rdb`,tree));
 return async function visit(work){
  const store=await openOddballzStorage({indexedDB}),writes=[];
  try{
   const profiles=await store.readCreatureProfiles();
   const game=await hatchFirstRetailEgg(directory,code,1,scene=>{
    scene.eggBrainTables=new Map([[code,{RDB:readOddballzSpeciesBrain(source,scene.brainDefaults)}]]);
    if(!profiles.toyOptions.has(0x81))profiles.toyOptions.set(0x81,scene.eggs[0].tray-1);
    scene.creatureProfiles=profiles;
    scene.writeCreatureProfile=delta=>{const write=store.writeCreatureProfile(delta);writes.push(write);return write;};
   });
   return await work(game,profiles);
  }finally{try{await Promise.all(writes);}finally{store.close();}}
 };
}
function returnHatchedCatToFunnel({w,pointer,step}){
 const {cat}=w,point=oddballzCreatureBallPoint(cat.being,36);
 pointer.moveTo(point.x,point.y);pointer.rightDown();step();assert.equal(cat.held,1);
 pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();pointer.rightUp();step();step();
 for(let i=0;i<180&&!cat.inEgg;i++)step();
 assert.deepEqual([cat.inEgg,cat.shown,w.crate.out.length],[1,0,0]);
}
test('a gentle Liqui-Food drop rewards Honker’s preceding whistle once with a directed stock whistle choice',originalWalret,async()=>{
 const visit=savedTrainingVisits('HONKER','HK');
 const whistleRow=bytes=>new DataView(bytes.buffer,bytes.byteOffset+15*20,20);
 const weights=row=>[4,10,16].map(offset=>row.getInt16(offset,true));
 const changed=await visit(game=>{
  const {w,step,pointer}=game,{cat,brain}=w,tube=w.resolveSprite(24),row=whistleRow(brain.events);
  for(let i=0;i<240&&cat.gs.state===28;i++)step();
  assert.equal(row.getInt16(2,true),213);assert.deepEqual(weights(row),[50,50,50]);
  pointer.moveTo(cat.middle.x+160,cat.middle.y+10);step();
  brain.forced=213;pointer.leftDoubleClick();step();
  assert.deepEqual(cat.learningPacket.slice(0,3),[5,15,213]);
  pointer.moveTo(tube.middle.x,tube.middle.y);step();pointer.leftDown();step();
  assert.equal(tube.held,1);
  pointer.moveTo(cat.middle.x+20,cat.middle.y);step();step();
  assert.deepEqual(cat.learningPacket.slice(0,3),[5,15,213]);
  assert.deepEqual(weights(row),[50,50,50]);
  const start=cat.heard.length,rate=cat.being.model.learningRate;assert.ok(rate>0);
  pointer.leftUp();step();
  assert.ok(cat.heard.slice(start).some(([kind,id])=>kind==='event'&&id===49));
  assert.deepEqual([tube.held,tube.holder,cat.field9295],[0,null,-1]);
  const rewarded=[Math.min(100,50+rate),50,50];assert.deepEqual(weights(row),rewarded);
  // A loose-tube pickup sends 47. Like its second nearby drop (49),
  // it leaves the consumed whistle packet alone.
  const again=cat.heard.length;
  pointer.moveTo(tube.middle.x,tube.middle.y);pointer.leftDown();step();assert.equal(tube.held,1);
  pointer.moveTo(cat.middle.x+20,cat.middle.y);step();step();assert.equal(cat.field9295,-1);
  pointer.leftUp();step();
  assert.deepEqual(cat.heard.slice(again).filter(([k,id])=>k==='event'&&(id===47||id===49)).map(row=>row[1]),[47,49]);
  assert.deepEqual(weights(row),rewarded);
  returnHatchedCatToFunnel(game);
  return rewarded;
 });
 await visit(({w},profiles)=>{
  assert.deepEqual(weights(whistleRow(profiles.learned.get('HK').events)),changed);
  assert.deepEqual(weights(whistleRow(w.brain.events)),changed);
 });
});

test('a funnel switch from Honker to Modvark clears the outgoing whistle reward before the new egg learns',originalWalret,async t=>{
 const modvark=originalEggScene('MODVARK','AE').scene;
 const game=await hatchAtStageRate(t)('HONKER','HK',1,scene=>{
  scene.creatures.set('AE',modvark.creatures.get('AE'));
  scene.eggBrainTables=new Map([['HK','HONKER'],['AE','MODVARK']].map(([code,directory])=>{
   const bytes=readFileSync(new URL(`eggs/${directory}/odx/text/${code}.rdb`,tree));
   return [code,{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}];
  }));
 },modvark.eggs);
 const {w,pointer,step}=game,{cat,brain}=w;
 function whistle(){
  for(let i=0;i<240&&cat.gs.state===28;i++)step();
  pointer.moveTo(cat.middle.x+160,cat.middle.y+10);step();
  // Both stock RDBs offer 213 on whistle 15, in different alternatives.
  brain.forced=213;pointer.leftDoubleClick();step();
  assert.deepEqual(cat.learningPacket.slice(0,3),[5,15,213]);
  assert.ok(cat.learningCooldown>0);
 }
 whistle();returnHatchedCatToFunnel(game);w.publishShelfContents();
 const slot=oddballzCrateRects(w.crate,w.place).slots[modvark.eggs[0].slot-1];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();
 pointer.leftDown();step();assert.deepEqual([w.egg.code,w.egg.held],['AE',1]);
 assert.deepEqual(cat.learningPacket.slice(0,3),[5,15,213]);
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let i=0;i<500&&cat.inEgg;i++)step();
 assert.deepEqual([cat.code,cat.shown,cat.inEgg],['AE',1,0]);
 const row=new DataView(brain.events.buffer,brain.events.byteOffset+15*20,20);
 assert.deepEqual([row.getInt16(8,true),row.getInt16(10,true)],[213,50]);
 // Exercise the reward receiver used by a gentle food drop before any new whistle.
 reinforceOddballzCat(cat,1,w);
 assert.equal(row.getInt16(10,true),50,'Modvark cannot earn credit for Honker’s whistle');
 assert.equal(cat.field9295,-1);
 whistle();const rate=cat.being.model.learningRate;assert.ok(rate>0);
 reinforceOddballzCat(cat,1,w);
 assert.equal(row.getInt16(10,true),Math.min(100,50+rate));assert.equal(cat.field9295,-1);
});

test('a Snow hit weakens Honker’s whistle response across a funnel return and fresh hatch with directed retail choices',originalWalret,async()=>{
 const visit=savedTrainingVisits('HONKER','HK');
 const weights=(bytes,event)=>{
  const row=new DataView(bytes.buffer,bytes.byteOffset+event*20,20);
  return [2,8,14].map(offset=>[row.getInt16(offset,true),row.getInt16(offset+2,true)]);
 };
 const changed=await visit(async(game,profiles)=>{
  const {w,step,pointer}=game,{cat,brain}=w;
  assert.equal(profiles.learned.has('HK'),false);
  const before=weights(brain.events,15);
  assert.deepEqual(before,[[213,50],[200,50],[197,50]]);
  assert.deepEqual(weights(brain.events,148),[[214,100],[94,10],[-1,50]]);
  for(let i=0;i<240&&cat.gs.state===28;i++)step();
  pointer.moveTo(cat.middle.x+160,cat.middle.y+10);step();
  brain.forced=213;pointer.leftDoubleClick();step();
  assert.deepEqual(cat.learningPacket.slice(0,3),[5,15,213]);
  brain.forced=214;
  await exerciseFireContact(async()=>game);
  for(let i=0;i<3&&brain.forced===214;i++)step();
  assert.deepEqual(cat.responsePacket.slice(0,3),[22,148,214]);
  const after=weights(brain.events,15),rate=cat.being.model.learningRate;
  assert.ok(rate>0);
  assert.deepEqual(after,[[213,Math.max(6,50-rate)],...before.slice(1)]);
  assert.equal(cat.field9295,-1,'the hit consumes the one pending reinforcement');
  returnHatchedCatToFunnel(game);
  return after;
 });
 await visit(({w},profiles)=>{
  assert.deepEqual(weights(profiles.learned.get('HK').events,15),changed);
  assert.deepEqual(weights(w.brain.events,15),changed);
 });
});

test('stock Honker becomes tired at its authored half-hour sleeping time in an open playpen',originalWalret,async t=>{
 const {w,pointer,step}=await hatchAtStageRate(t)('HONKER','HK',1,scene=>{
  const bytes=readFileSync(new URL('eggs/HONKER/odx/text/HK.rdb',tree));
  scene.eggBrainTables=new Map([['HK',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {cat}=w;
 assert.deepEqual([...cat.sleepingTimes],[7,0,0,0,0,0]);
 // 10e0:1306 reads civil time on each due update. Keep the same room,
 // creature and running simulation while crossing the five-minute boundary.
 const date=stockPlaypenClock();let minute=29,reads=0;
 w.readLocalTime=()=>{reads++;date.setMinutes(minute);return date;};
 const nextCalendar=()=>{
  const before=reads;
  for(let tick=0;tick<400&&reads===before;tick++)step();
  assert.ok(reads>before,'calendar did not run at minute '+minute);
 };
 nextCalendar();assert.ok(cat.sliders[1].value>0,'Honker was awake before its sleeping window');
 minute=30;nextCalendar();assert.equal(cat.sliders[1].value,0);
 const activities=new Set();
 for(let tick=0;tick<840&&cat.gs.state!==8;tick++){activities.add(cat.gs.state+'/'+cat.sm.state);step();}
 assert.equal(cat.gs.state,8,JSON.stringify({activities:[...activities],energy:cat.sliders[1].value,packet:cat.responsePacket}));
 // 1178:01ab queues action 179 on entry to the tired local. The right
 // pickup (+204, 10e0:5b93) can interrupt it before that action completes.
 assert.equal(cat.sm.state,28,'Honker entered the tired resting pose');
 assert.ok(cat.being.sprite.history.includes(179),'the resting handler requested action 179');
 const point=oddballzCreatureBallPoint(cat.being,36);
 pointer.moveTo(point.x,point.y);pointer.rightDown();step();
 assert.deepEqual([cat.sm.state,cat.held,w.held],[35,1,1]);
 pointer.moveTo(500,360);step();step();pointer.rightUp();step();step();
 assert.deepEqual([cat.held,w.held,cat.inEgg,cat.shown],[0,0,0,1]);
 assert.notEqual(cat.sm.state,35,'the floor release finished dangling');
});
test('stock Quadrapus at the hunger threshold seeks the Slime Tube on the periodic check',originalWalret,async t=>{
 const {w,step}=await hatchAtStageRate(t)('QUADRPUS','QP',1,scene=>{
  const db=readFileSync(new URL('eggs/QUADRPUS/odx/text/QP.rdb',tree));
  scene.eggBrainTables=new Map([['QP',{RDB:readOddballzSpeciesBrain(db,scene.brainDefaults)}]]);
 });
 const {cat}=w,states=new Set();
 // Directed appetite checkpoint: 10c0:1a22 resets a newly opened egg to 50,
 // even with a saved fullness row. The native calendar reports values below 10.
 cat.sliders[4].setValue(5);
 let minFullness=cat.sliders[4].value;
 for(let tick=0;tick<1124;tick++){
  if(cat.learningPacket?.[1]===165&&cat.learningPacket[2]===202)break;
  states.add(cat.gs.state);minFullness=Math.min(minFullness,cat.sliders[4].value);step();
 }
 assert.deepEqual(cat.learningPacket?.slice(0,3),[8,165,202],JSON.stringify({
  states:[...states],minFullness,history:w.brain.history,packet:cat.responsePacket}));
 assert.equal(cat.targetType,24,'the Cat emitted the hunger event but seeks its Slime Tube');
 assert.ok(cat.gs.history.includes(3),'the response entered the original feeding activity');
});

for(const outcome of ['grip','release','stroke','directedSnow','snowHit'])test(outcome==='snowHit'?'stock Quadrapus throws Fire when Snow from its paw grip hits it':outcome==='directedSnow'?'stock Quadrapus throws its captured Fire on a directed eligible Snow launch response 182':outcome==='stroke'?'stock Quadrapus accepts a free coat stroke while approaching the Fire the player released':outcome==='release'?'stock Quadrapus throws Fire when the Snow launch reaction interrupts its paw grip':
 'stock Quadrapus approaches, pounces on and holds Fire after the player releases it on the open floor',originalWalret,async t=>{
 // QP.lnz names Honker as its OddLove. The retail crate contains that egg,
 // so the missing-partner event 172 cannot interrupt a prolonged Fire offer.
 const others=outcome==='stroke'?[]:otherRetailTrayEggs(JSON.parse(readFileSync(new URL('index.json',tree))).creatures,'QP');
 const {w,step,pointer}=await hatchAtStageRate(t)('QUADRPUS','QP',1,scene=>{
  scene.deferAmbientGestures=['stroke','release','directedSnow'].includes(outcome);
  const bytes=readFileSync(new URL('eggs/QUADRPUS/odx/text/QP.rdb',tree));
  scene.eggBrainTables=new Map([['QP',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 },others);
 const {cat,snow}=w,fire=w.resolveSprite(22);
 if(outcome!=='stroke')assert.equal(cat.hasOddLovePartner,true);
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 const start=cat.heard.length,locals=[],afterScript=w.afterScript;
 let released=false,held=false;
 // Several native local transitions can complete between two screen updates.
 w.afterScript=function(...args){
  const result=afterScript.apply(this,args);
  if(released&&cat.gs.state===1&&cat.targetType===22){
   const local=cat.sm.state;
   if(locals.at(-1)!==local)locals.push(local);
   if(local===5&&cat.attachedType===22&&cat.attachedBall===66&&cat.trackAttachment===1&&fire.field5f===1&&!fire.held)held=true;
  }
  return result;
 };
 t.after(()=>{w.afterScript=afterScript;});
 for(let shot=0;shot<5&&!held;shot++){
  pointer.moveTo(fire.middle.x,fire.middle.y);step();step();pointer.leftDown();step();
  assert.equal(fire.held,1);
  // The projectile starts twelve pixels above Fire and travels left. Release
  // clear of the shelf, facing the left wall and away from the creature.
  for(let tick=0;tick<4;tick++){
   pointer.moveTo(pointer.x+280-fire.middle.x,pointer.y+90-fire.middle.y);step();
  }
  // A gentle drop has priority 25 and the approaching Cat can immediately
  // respond to Snow (priority 50). Throw the third offer toward Quadrapus:
  // QP.RDB gives this release (144) priority 99 for the selected response.
  const throwFire=shot===2&&outcome!=='stroke',beforeDrop=cat.heard.length;
  if(throwFire){
   const angle=Math.atan2(cat.middle.y-fire.middle.y,cat.middle.x-fire.middle.x);
   pointer.moveTo(pointer.x+Math.round(100*Math.cos(angle)),pointer.y+Math.round(100*Math.sin(angle)));
  }
  pointer.leftUp();released=true;step();assert.equal(fire.held,0);
  if(throwFire)assert.ok(cat.heard.slice(beforeDrop).some(([kind,id])=>kind==='event'&&id===144));
  for(let tick=0;tick<140&&!held;tick++){
   if(outcome==='stroke'&&cat.gs.state===1&&cat.sm.state===25&&cat.targetType===22){
    const r=fire.rect,s=w.shelf.rect;
    const point=exposedPetContact(cat.being,[36,2,3,6,12,13,24,25,26,29,32,33,38,39,40,0,1,41,42],
     [3,4,6,8,9],0,(x,y)=>(x<r.left||x>r.right||y<r.top||y>r.bottom)&&(x<s.left||x>s.right||y<s.top||y>s.bottom));
    if(point){
     assert.deepEqual([w.held,fire.held,cat.attachedType],[0,0,0]);
     const finger=bindStageTouch(w,pointer);
     const {sprite}=cat.being;
     assert.equal(sprite.targetSprite,fire);
     finger('pointerdown',7,point.x,point.y);step();
     assert.deepEqual(w.list.filter(owner=>owner.field5b&&owner.held).map(owner=>owner.type),[]);
     assert.deepEqual([cat.gs.state,cat.gs.history[1]],[6,1]);
     assert.equal(fire.holder===null,true);assert.equal(cat.attachedType,0);
     // This stroke lands on an interruptible frame. By publication local 47
     // has advanced to 48 and the walking script has consumed its target clear.
     assert.deepEqual([...cat.sm.history.slice(0,3)],[48,47,25]);assert.equal(sprite.targetSprite,0);
     finger('pointerup',7,point.x,point.y);step();step();
     const {tray,slot}=w.scene.eggs[0],selected={tray,slot:slot-1};
     const assertFireLoose=()=>assert.deepEqual([fire.held,fire.holder===null,fire.field5f,cat.attachedType],[0,true,0,0]);
     assertFireLoose();assert.equal(w.held,0);
     const coat=oddballzCreatureBallPoint(cat.being,36);
     pointer.moveTo(coat.x,coat.y);pointer.rightDown();step();
     assert.deepEqual([cat.held,w.held,cat.sm.state,w.crate.out],[1,1,35,[selected]]);assertFireLoose();
     pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();
     assert.equal(w.crate.funnel,1);pointer.rightUp();step();step();
     for(let tick=0;tick<180&&w.crate.out.length;tick++)step();
     assert.deepEqual([cat.inEgg,cat.shown,cat.held,w.egg.holder===w.shelf,w.crate.out],[1,0,0,true,[]]);
     assertFireLoose();
     // This update-only fixture must publish the returned egg as the Shelf draw does.
     w.publishShelfContents();
     const slotIndex=13+selected.slot,box=w.shelf.contents.slots[slotIndex];
     assert.equal(w.shelf.contents.home[slotIndex],1);
     pointer.moveTo((box.left+box.right)>>1,(box.top+box.bottom)>>1);step();step();
     pointer.leftDown();step();
     assert.deepEqual([w.egg.code,w.egg.held,w.crate.out],['QP',1,[selected]]);assertFireLoose();
     pointer.moveTo(500,360);step();step();pointer.leftUp();step();
     for(let tick=0;tick<500&&cat.inEgg;tick++)step();
     assert.deepEqual([cat.code,cat.inEgg,cat.shown,cat.held,w.egg.held],['QP',0,1,0,0]);assertFireLoose();
     return;
    }
   }
   step();
  }
 }
 assert.notEqual(outcome,'stroke','expected a displayed attack walk with exposed coat before the pounce');
 const heard=cat.heard.slice(start).filter(([op])=>op==='event').map(([,id])=>id);
 assert.ok(heard.includes(147)&&heard.indexOf(150)>heard.indexOf(147),'Fire launched Snow and it struck an object or the wall');
 const walk=locals.indexOf(25),pounce=locals.indexOf(3,walk+1),grip=locals.indexOf(5,pounce+1);
 assert.ok(walk>=0&&pounce>walk&&grip>pounce&&held,JSON.stringify({locals,held,heard}));
 assert.equal(snow.field7fc5,0,'the shot was aimed away from Quadrapus');
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,cat.attachedBall],[1,5,22,66]);
 if(outcome==='snowHit'){
  const {sprite,model}=cat.being,trace=sprite.trace=[],before=cat.heard.length;
  for(let tick=0;tick<160&&cat.gs.state===1;tick++)step();
  const events=cat.heard.slice(before).filter(([kind])=>kind==='event').map(([,id])=>id);
  assert.ok(events.indexOf(147)>=0&&events.indexOf(148)>events.indexOf(147),JSON.stringify(events));
  const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+148*20,20);
  assert.ok([1,4,7].some(index=>row.getInt16(index*2,true)===214));
  assert.deepEqual(cat.responsePacket.slice(0,3),[22,148,214]);
  assert.deepEqual([cat.gs.state,cat.sm.state,snow.field7fc5],[18,61,1]);
  assert.ok(trace.some(([kind,id])=>kind==='play'&&(id===264||id===291)));
  assert.deepEqual([cat.attachedType,cat.attachedBall,cat.trackAttachment,fire.field5f,fire.held,fire.shown,fire.holder],
   [0,-1,0,0,0,1,null]);
  assert.ok(fire.speed>0,'the sprayed transition released Fire with a physical push');
  let peak=model.extraFuzz[0];
  for(let tick=0;tick<160&&cat.gs.state===18;tick++){
   step();peak=Math.max(peak,model.extraFuzz[0]);
  }
  assert.equal(peak,10);assert.ok(model.extraFuzz.slice(0,67).every(value=>value===0));
  assert.equal(cat.gs.state,17,'the original sprayed response ends in fear');
  return;
 }
 if(outcome==='release'||outcome==='directedSnow'){
  const trace=cat.being.sprite.trace=[];
  let attached=fire.field5f,releases=0;
  Object.defineProperty(fire,'field5f',{configurable:true,enumerable:true,get:()=>attached,set(value){
   if(attached&&!value)releases++;
   attached=value;
  }});
  if(outcome==='directedSnow'){
   // The player produced the grip. Allow the actual throw protection to
   // expire before directing the original 147 row and its 182 alternative.
   for(let tick=0;tick<112&&cat.emotionCooldown>0;tick++)step();
   assert.deepEqual([cat.emotionCooldown,cat.gs.state,cat.sm.state,cat.attachedType,cat.attachedBall],[0,1,5,22,66]);
   const view=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+147*20,20);
   assert.deepEqual([view.getInt16(0,true),view.getInt16(2,true),view.getInt16(4,true)],[50,182,50]);
   w.brain.forced=182;w.event(147);processOddballzCatEvents(w);
  }else{
   // Directed. Fire launches Snow by itself once in the paw, on its DroppedA1 frame a few updates after the grip
   // (1158:96f3). That launch is the event under test; two things about it are set here, both named:
   // - QP.RDB row 147 answers 182, 185 or 204. 182 is selected through the Brain's forced word when the row is
   //   consulted, as the directed case above selects it.
   // - 1110:1af4 refuses an answer of lower priority (50) than the stored one while the 112-update protection
   //   runs. The grip here follows the thrown offer (row 144, priority 99) by some 40 updates, so the protection
   //   cannot be waited out before the launch: it is ended by hand. The directed case above waits it out and
   //   then has to deliver the event itself.
   const choose=w.brain.chooseEvent;
   w.brain.chooseEvent=index=>{if(index===147&&cat.attachedType===22)w.brain.forced=182;return choose(index);};
   cat.emotionCooldown=0;
   const before=cat.heard.length;
   for(let tick=0;tick<480&&cat.gs.state===1&&cat.targetType===22;tick++)step();
   w.brain.chooseEvent=choose;
   assert.ok(cat.heard.slice(before).some(([kind,id])=>kind==='event'&&id===147),'Fire launched Snow from the paw grip');
  }
  assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType],[26,79,22]);
  // QP.RDB gives launch 147 a response 182; wall impact 150 has different choices.
  assert.deepEqual(cat.responsePacket.slice(0,3),[22,147,182]);
  assert.ok(trace.some(([kind,id])=>kind==='play'&&id===704),'1110:2bca plays action 704 for response 182');
  assert.equal(cat.fear,100);
  assert.deepEqual([cat.attachedType,cat.attachedBall,cat.trackAttachment,fire.field5f,fire.held,fire.shown,fire.holder],
   [0,-1,0,0,0,1,null]);
  assert.ok(fire.speed>0,'leaving the paw grip threw the physical toy');
  assert.equal(releases,1,'Fire left the attachment once');
  return;
 }
 const r=fire.rect,point=exposedPetContact(cat.being,[36,2,3,6,12,13,24,25,26,29,32,33,38,39,40,0,1,41,42],
  [3,4,6,8,9],0,(x,y)=>x<r.left||x>r.right||y<r.top||y>r.bottom);
 assert.ok(point,'the paw grip leaves an exposed part of the coat clear of Fire');
 const finger=bindStageTouch(w,pointer);
 finger('pointerdown',7,point.x,point.y);step();
 assert.equal(fire.held,0);assert.equal(cat.gs.state,6,'a free finger interrupts the paw grip');
 assert.deepEqual([cat.attachedType,cat.attachedBall,fire.field5f],[0,-1,0]);
 assert.ok(fire.speed>0,'local 5 releases and throws the held Fire');
 assert.equal(fire.holder,null);assert.equal(fire.shown,1);
 finger('pointerup',7,point.x,point.y);step();
});

test('stock Walret reacts to the charged Robo Pogo and to taking and returning Fire',originalWalret,async t=>{
 const beforeStep=stageRateClock(t);
 await exercisePogoAndFireResponses((seed,withTransformer,resolve,prepare)=>{
  const stage=hatchModernWalret(seed,withTransformer,resolve,scene=>{
   prepare(scene);useRetailWalretBrain(scene);
  },null,undefined,beforeStep);
  giveRetailOddLovePartner(stage.w.cat);
  return stage;
 });
});

test('two ordinary Fire releases hit stock Walret before the Snow counter decays',originalWalret,async()=>{
 await exerciseRepeatedSnow(hatchFirstRetailEgg,useRetailWalretBrain);
});

test('a right press thaws Snow-frozen stock Walret without picking it up',originalWalret,async()=>{
 // WA.RDB row 148 freezes (94) at weight 50 against 283 at 100.
 const {w,step,pointer,originalColours}=await exerciseFireContact(hatchFirstRetailEgg,3,useRetailWalretBrain),{cat}=w;
 assert.deepEqual([cat.gs.state,cat.sm.state],[43,101]);
 const {sprite,model,ballz}=cat.being;
 for(let i=0;i<15&&cat.field93e7<15;i++)step();
 assert.equal(cat.field93e7,15);
 assert.ok(ballz.paintFlags.slice(0,67).some(Boolean));
 assert.notDeepEqual(model.colours,originalColours);
 pointer.moveTo(4,4);step();
 assert.ok(cat.rect.left>4||cat.rect.top>4,'right press is outside Walret');
 pointer.rightDown();step();
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field9273,cat.held,w.held],[26,79,95,0,0]);
 assert.equal(cat.responsePacket[0],5);
 assert.equal(sprite.layerAction[2],567);
 assert.deepEqual(model.colours,originalColours);
 pointer.rightUp();step();
 for(let i=0;i<300&&cat.gs.state===26;i++)step();
 assert.notEqual(cat.gs.state,26);
});

test('Snow-frozen stock Walret thaws at its selected deadline without another press',originalWalret,async()=>{
 // Srand 3 is the visit on which WA.RDB row 148 freezes (94, weight 50 against
 // 283 at 100), as in the right-press test above. Srand 1 now answers 283, so
 // local 101 was never entered and +94e1 was never written.
 const {w,step,originalColours}=await exerciseFireContact(hatchFirstRetailEgg,3,useRetailWalretBrain),{cat}=w;
 assert.deepEqual([cat.gs.state,cat.sm.state],[43,101]);
 const deadline=cat.field94e1,trace=cat.being.sprite.trace=[];
 assert.ok(deadline>=168&&deadline<=322&&deadline%14===0);
 for(let i=0;i<deadline&&cat.field93e7<deadline-1;i++)step();
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field93e7,cat.field94df],[43,101,deadline-1,0]);
 assert.notDeepEqual(cat.being.model.colours,originalColours);
 step();
 assert.equal(cat.field94df,1);assert.deepEqual(cat.being.model.colours,originalColours);
 assert.ok(trace.some(([verb,action])=>verb==='play'&&action===1015));
 for(let i=0;i<300&&cat.gs.state===43;i++)step();
 // 1180:1755 enters idle (decompiled.c 96951-96956: script done, global 5).
 // Idle's own chooser may pick the next activity in the same update; which
 // one is that chooser's draw (feeding, global 3, on one visit and singing,
 // global 29, on another in the seed sweep), not part of the thaw.
 const globals=[...cat.gs.history],frozen=globals.indexOf(43);
 assert.ok(frozen>=1&&globals[frozen-1]===5,'the thaw entered idle: '+globals);
});

test('a frozen stock COW form restores its own paint on right press and preserves Walret paint',originalWalret,async()=>{
 const paints=new Map();
 const {w,pointer,step}=await hatchFirstRetailEgg('WALRET','WA',1,scene=>{
  useRetailWalretBrain(scene);scene.creatureProfiles={...scene.creatureProfiles,paint:paints};
 }),{cat}=w,{being}=cat;
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 // exitEgg marks lastAge=-1. The next pre-state tick's original 380d
 // publishes Walret's paired egg parents even if a form was just selected.
 // Let that pending publication finish before simulating the later ray hit.
 for(let i=0;i<2&&cat.lastAge!==cat.age;i++)step();
 assert.equal(cat.lastAge,cat.age);
 // Isolate the active model/paint-file boundary. Stock Snow selection and
 // the Transformer beam each run through their ordinary input tests above.
 paintOddballzBall(being,0,12,w);
 const walret=being.model.colours[0];
 w.applySelectedCatTransformation(9227);
 paintOddballzBall(being,0,4,w);
 const cow=being.model.colours[0];
 assert.notEqual(cow,walret);
 applyOddballzBaseResponse(w,[22,148,94,100,-1,75,undefined]);
 assert.deepEqual(['WA','WA/COW'].map(stem=>Number(paints.get(stem)?.trim().split(/\s+/)[1])),[walret,cow],
  `saved stems ${[...paints.keys()]} at age ${cat.age}, last age ${cat.lastAge}`);
 for(let i=0;i<15&&cat.field93e7<14;i++)step();
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field920d],[43,101,9227]);
 assert.notEqual(being.model.colours[0],cow);
 pointer.rightDown();step();
 assert.deepEqual([cat.field9273,cat.field920d,being.model.colours[0]],[95,9227,cow],
  `saved stems ${[...paints].map(([stem,paint])=>[stem,paint.trim().split(/\s+/)[1]])} at age ${cat.age}, last age ${cat.lastAge}`);
 w.applySelectedCatTransformation(0);
 assert.equal(being.model.colours[0],walret);
});

for(const [fast,title,stroke,natural] of [[true,'stock Lips targets a fast-thrown Lollipop with directed authored response 196'],
 [false,'stock Lips pounces on a gently dropped Lollipop with directed authored response 196'],
 [false,'stock Lips accepts a coat stroke during its pounce on a loose Lollipop after directed response 196',true],
 [false,'stock Lips catches and releases a loose Lollipop after an unforced floor offer',false,true]])test(title,originalWalret,async()=>{
 const {w,pointer,step}=await hatchFirstRetailEgg('LIPS','LP',1,scene=>{
  scene.deferAmbientGestures=fast;
  const bytes=readFileSync(new URL('eggs/LIPS/odx/text/LP.rdb',tree));
  const rows=readOddballzSpeciesBrain(bytes,scene.brainDefaults);
  assert.ok(rows);scene.eggBrainTables=new Map([['LP',{RDB:rows}]]);
 });
 const {cat,brain,lollipop}=w;
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 assert.notEqual(cat.gs.state,28);
 pointer.moveTo(lollipop.middle.x,lollipop.middle.y);step();
 // The LP table offers 194 on pickup: avoid repeating 196 inside the same-response cooldown.
 if(!natural)brain.forced=194;
 pointer.leftDown();step();
 assert.equal(lollipop.held,1);
 if(fast)pointer.moveTo(320,300);
 else{
  // LP pickup 88 has priority 75. A gentle drop (91, priority 25) cannot
  // interrupt it until the Cat's original 112-tick response cooldown expires.
  pointer.moveTo(w.stage.width-70,100);step();
  for(let tick=0;tick<120&&cat.emotionCooldown>0;tick++)step();
  assert.equal(cat.emotionCooldown,0,'release must be eligible after the pickup response');
  const hand=oddballzCreatureBallPoint(cat.being,22);
  pointer.moveTo(hand.x+28,hand.y);
 }
 step();step();
 if(fast)assert.deepEqual(cat.responsePacket.slice(0,3),[25,88,194]);
 else assert.ok(cat.emotionCooldown===0||cat.responsePacket[5]<=25,'gentle drop must still be eligible: '+JSON.stringify(cat.responsePacket));
 assert.notEqual(cat.gs.state,4,'a self-feeding Cat suppresses the release event');
 const before=cat.heard.length;
 const releaseEvent=fast?92:91;
 if(!natural)brain.forced=196;
 if(fast)pointer.moveTo(475,310);pointer.leftUp();step();
 assert.equal(lollipop.held,0);assert.equal(lollipop.holder,null);
 assert.ok(cat.heard.slice(before).some(([kind,id])=>kind==='event'&&id===releaseEvent),'the physical release emitted event '+releaseEvent);
 for(let tick=0;tick<8&&cat.responsePacket[1]!==releaseEvent;tick++)step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[25,releaseEvent,196],JSON.stringify({
  packet:cat.responsePacket,state:[cat.gs.state,cat.sm.state],history:brain.history.slice(0,3),cat:cat.middle,toy:lollipop.middle}));
 assert.deepEqual([cat.gs.state,cat.targetType],[1,25]);
 const locals=new Set();let advance=0;
 for(let tick=0;fast&&tick<180&&cat.gs.state===1&&cat.targetType===25&&advance<=0;tick++){
  locals.add(cat.sm.state);
  const {x,y}=lollipop.middle;
  const before=Math.hypot(cat.middle.x-x,cat.middle.y-y);
  step();
  if(cat.gs.state!==1||cat.targetType!==25||lollipop.held||lollipop.holder!==null)break;
  // Hold the toy's sampled position fixed for this comparison: its flight alone cannot close the distance.
  advance=before-Math.hypot(cat.middle.x-x,cat.middle.y-y);
 }
 if(fast)assert.ok(advance>0,'Lips must take a step toward the loose toy: '+JSON.stringify({
  locals:[...locals],global:cat.gs.state,local:cat.sm.state,target:cat.targetType,cat:cat.middle,toy:lollipop.middle}));
 if(stroke){
  const seen=new Set();
  for(let tick=0;tick<360&&cat.gs.state===1;tick++){
   seen.add(cat.sm.state);
   if(cat.sm.state===3){
    const point=exposedPetContact(cat.being,Array.from({length:65},(_,i)=>i),[3,4,5,6,7,8,9],0,
     (x,y)=>[lollipop.rect,w.shelf.rect].every(r=>x<r.left||x>r.right||y<r.top||y>r.bottom));
    if(point){
     pointer.moveTo(point.x,point.y);pointer.leftDown();step();
     assert.deepEqual(w.list.filter(owner=>owner.field5b&&owner.held).map(owner=>owner.type),[]);
     assert.deepEqual([cat.gs.state,cat.gs.history[1]],[6,1]);
     assert.ok(cat.sm.history.some((state,i)=>state===47&&cat.sm.history[i+1]===3));
     assert.deepEqual([cat.attachedType,lollipop.field5f,lollipop.holder,lollipop.held],[0,0,null,0]);
     pointer.leftUp();step();return;
    }
   }
   step();
  }
  assert.fail('No exposed pounce on the released Lollipop: '+JSON.stringify([...seen]));
 }
 const pursuit=[];
 for(let tick=0;tick<360&&cat.gs.state===1&&cat.targetType===25&&cat.attachedType!==25;tick++){
  const local=cat.sm.state;
  if(pursuit.at(-1)?.local!==local)pursuit.push({tick,local,cat:{...cat.middle},toy:{...lollipop.middle}});
  step();
 }
 const trace={pursuit,global:cat.gs.state,local:cat.sm.state,target:cat.targetType,states:[...cat.sm.history],
  actions:[...cat.being.sprite.history],response:cat.responsePacket.slice(0,3),cat:cat.middle,toy:lollipop.middle};
 if(fast){
  assert.deepEqual([...cat.gs.history.slice(0,2)],[5,1],JSON.stringify(trace));
  // GS5 selects its own weighted successor at 10b8:18a8. This visit
  // enters Pass the Time (10e8:1925) directly from the unsuccessful pounce.
  assert.deepEqual(trace.states.slice(0,3),[21,3,2],JSON.stringify(trace));
  assert.deepEqual([cat.targetType,cat.attachedType,cat.trackAttachment,lollipop.field5f,lollipop.holder,lollipop.held,w.held],
   [5,0,0,0,null,0,0],JSON.stringify(trace));
 }else{
  assert.deepEqual([cat.attachedType,cat.attachedBall,lollipop.field5f,lollipop.held,w.held],
   [25,cat.being.model.swatType===1?7:66,1,0,0],JSON.stringify(trace));
  const holding=new Set();
  for(let tick=0;tick<360&&cat.attachedType===25;tick++){
   holding.add(cat.sm.state);step();
  }
  assert.deepEqual([cat.attachedType,cat.attachedBall,cat.trackAttachment,lollipop.field5f,lollipop.holder===null,lollipop.held,w.held],
   [0,-1,0,0,true,0,0],'natural Lollipop release: '+JSON.stringify({holding:[...holding],states:[...cat.sm.history],action:cat.being.sprite.current}));
 }
});

function hatchGrownStockEgg(directory,code,seed,prepare){
 return hatchFirstRetailEgg(directory,code,seed,scene=>{
  prepare?.(scene);
  const rows=readOddballzSpeciesBrain(readFileSync(new URL('eggs/'+directory+'/odx/text/'+code+'.rdb',tree)),scene.brainDefaults);
  assert.ok(rows);scene.eggBrainTables=new Map([[code,{RDB:rows}]]);
  const {tray,slot}=scene.eggs[0],prefix=tray+'/'+(slot-1)+'/';
  // Six-point daily growth from age one. Local 2's held-target snag roll
  // compares against 75 percent of this live slider; a new hatch cannot pass.
  scene.creatureProfiles={integers:new Map([[20,97],...stockVisitDateRows()].map(([id,value])=>[prefix+id,value]))};
 });
}
for(const [local,title] of [
 [10,'a coat stroke interrupts stock Dynaroo before its bare-hand snag attaches'],
 [11,'a grown stock Dynaroo snags the whistling bare hand and lets go for a coat stroke'],
])test(title,originalWalret,async()=>{
 const {w,pointer,step}=await hatchGrownStockEgg('DYNAROO','DI',1),{cat}=w;
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 assert.equal(cat.sliders[14].value,97);
 const {sprite,body}=cat.being,hand=w.resolveSprite(5),attempts=[];
 const snagging=()=>cat.gs.state===1&&cat.sm.state===local&&cat.targetType===5;
 for(let attempt=0;attempt<12;attempt++){
  // Offer the hand near the direction Dynaroo is facing. Once it starts
  // the snag, 10b0:1289 requires that point to stay put through action 340.
  const yaw=body.state[9]*Math.PI/128;
  const x=Math.max(120,Math.min(w.stage.width-120,cat.middle.x-100*Math.cos(yaw)));
  const y=Math.max(120,Math.min(w.stage.height-120,cat.middle.y-100*Math.sin(yaw)));
  pointer.moveTo(x,y);pointer.leftDoubleClick();step();
  const response=cat.responsePacket.slice(0,3);
  // DI.RDB also admits 198 and 197. Wait past the 112-tick cooldown
  // before another whistle when the creature takes a different route.
  for(let tick=0;tick<160&&!snagging();tick++)step();
  attempts.push({response,locals:[...cat.sm.history],actions:[...sprite.history]});
  if(!snagging())continue;
  assert.deepEqual(response,[5,15,196]);
  assert.ok(sprite.history.includes(340),'Dynaroo played the aimed snag');
  if(local===11){
   assert.deepEqual([...cat.sm.history.slice(0,3)],[11,10,2]);
   const diameter=oddballzCreaturePickupDiameter(cat.being,22);
   pointer.moveTo(pointer.x+24,pointer.y+11);step();
   if(!snagging())continue; // A finished hang script can let go on this update.
   assert.equal(sprite.swing,hand);
   assert.deepEqual(oddballzCreatureBallPoint(cat.being,22),
    {x:pointer.x,y:pointer.y+Math.trunc(diameter/2)});
  }else{
   assert.deepEqual([...cat.sm.history.slice(0,2)],[10,2]);
   assert.equal(sprite.swing,0);
  }
  assert.deepEqual([w.shell.left[0],w.shell.right[0],w.held,cat.attachedType],[0,0,0,0]);
  const shelf=w.shelf.rect;
  const point=exposedPetContact(cat.being,Array.from({length:65},(_,ball)=>ball),[3,4,8,9],0,
   (x,y)=>x>=0&&x<w.stage.width&&y>=0&&y<w.stage.height&&
    (x<shelf.left||x>shelf.right||y<shelf.top||y>shelf.bottom));
  if(!point)continue;
  pointer.moveTo(point.x,point.y);pointer.leftDown();step();
  const entry=cat.sm.history.indexOf(47);
  assert.ok(entry>=0&&cat.sm.history[entry+1]===local,
   'the coat press interrupted the live snag: '+JSON.stringify([...cat.sm.history]));
  if(local===11){
   assert.deepEqual([...cat.gs.history.slice(0,2)],[6,1]);
   assert.ok(sprite.fudgers[0].aimDisabled,'leaving the snag released the rotation aim');
  }else assert.equal(sprite.swing,0,'the coat press prevented the swing from starting');
  // 10c0:2865 claims the left press before the coat response runs. No
  // physical sprite is picked up, and 10c0:2896 clears the claim on release.
  assert.deepEqual([cat.attachedType,cat.held,cat.field7e53,w.held],[0,0,1,1]);
  assert.ok(w.list.every(owner=>!owner.field5b||!owner.held));
  pointer.leftUp();step();
  assert.deepEqual([w.shell.left[0],cat.field7e53,w.held],[0,0,0]);
  return;
 }
 assert.fail('Dynaroo did not expose coat during the expected snag phase: '+JSON.stringify(attempts));
});
test('a grown stock Lips is frightened by a whistle at the player’s empty hand',originalWalret,async()=>{
 const {w,pointer,step}=await hatchGrownStockEgg('LIPS','LP',4),{cat}=w;
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 assert.equal(cat.sliders[14].value,97);
 pointer.moveTo(cat.middle.x+120,cat.middle.y+10);step();
 const heard=cat.heard.length;
 pointer.leftDoubleClick();step();
 assert.ok(cat.heard.slice(heard).some(([kind,event])=>kind==='event'&&event===15));
 // LP.RDB also offers 283 and 196. This ordinary whistle selected 183:
 // 1110:1e34 raises fear and enters GS17, whose first action depends on
 // subsequent native draws. Observe its displayed pose without steering it.
 assert.deepEqual(cat.responsePacket.slice(0,3),[5,15,183]);
 assert.deepEqual([cat.gs.state,w.held,cat.attachedType],[17,0,0]);
 assert.ok(cat.sliders[7].value>=50);
 const first=cat.being.body.state[0];let changed=false;
 for(let i=0;i<60&&cat.gs.state===17&&!changed;i++){
  step();changed=cat.gs.state===17&&cat.shown===1&&cat.being.body.state[0]!==first;
 }
 assert.ok(changed,'Lips displayed another authored pose during its fear response');
});
test('a grown stock Lips switches from pursuing the Locopop to approaching it for a lick when offered',originalWalret,async()=>{
 const {w,pointer,step}=await withoutAmbientGestures(hatchGrownStockEgg)('LIPS','LP',3);
 const {cat,lollipop,brain}=w;
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 assert.equal(cat.sliders[14].value,97);
 assert.equal(lollipop.holder,w.shelf);
 pointer.moveTo(lollipop.middle.x,lollipop.middle.y);step();pointer.leftDown();step();
 assert.deepEqual([w.held,lollipop.held,lollipop.holder],[1,1,null]);
 for(let i=0;i<8&&!brain.history.some(row=>row[1]===88);i++)step();
 const pickup=brain.history.find(row=>row[1]===88);
 assert.ok(pickup,JSON.stringify(brain.history));
 assert.deepEqual(cat.responsePacket.slice(0,3),[25,88,196],JSON.stringify(pickup));
 assert.deepEqual([cat.gs.state,cat.targetType],[1,25]);
 pointer.moveTo(cat.middle.x+120,cat.middle.y+10);step();
 let walking=false;
 for(let i=0;i<240&&cat.gs.state===1;i++){if(cat.sm.state===25)walking=true;step();}
 assert.ok(walking,'Lips was walking toward the still-held toy');
 // 1158:b626 compares the toy with the expanded Cat bounds. The final
 // event 98 row in LP.RDB has priority 80 and admits response 201.
 assert.deepEqual(cat.responsePacket.slice(0,3),[25,98,201]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,lollipop.held],[4,45,25,1]);
 pointer.leftUp();step();step();
 assert.deepEqual([w.held,lollipop.held],[0,0]);
});
test('a grown stock Quadrapus interrupts its Flavorizer snag after directed pickup response 196',originalWalret,async()=>{
 const {w,pointer,step}=await hatchGrownStockEgg('QUADRPUS','QP',1),{cat,dropper}=w;
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 assert.equal(cat.sliders[14].value,97);assert.equal(dropper.holder,w.shelf);
 pointer.moveTo(dropper.middle.x,dropper.middle.y);step();
 // QP.RDB row 151 also admits 183 and 198. Only the initial choice is directed.
 w.brain.forced=196;pointer.leftDown();step();
 assert.deepEqual([dropper.held,w.held,dropper.holder],[1,1,null]);
 for(let i=0;i<8&&!w.brain.history.some(row=>row[1]===151);i++)step();
 const pickup=cat.responsePacket.slice(0,3);
 assert.deepEqual(pickup,[23,151,196],JSON.stringify(w.brain.history));
 pointer.moveTo(cat.middle.x+120,cat.middle.y+10);step();
 const seen=new Set(),offered=cat.heard.length;
 for(let i=0;i<240&&cat.gs.state===1;i++){seen.add(cat.gs.state+'/'+cat.sm.state+'/'+cat.targetType);step();}
 assert.ok(seen.has('1/10/23'));
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,dropper.held],[26,79,23,1],
  JSON.stringify({pickup,states:[...seen],dropper:dropper.middle,cat:cat.middle}));
 // QP.RDB row 158 is 249 (50), 234 (40), 211 (10). Both 249 and 234 are
 // action-only answers that give the emotional state asserted above (211
 // grooms instead); which of the two is drawn belongs to the visit.
 assert.deepEqual(cat.responsePacket.slice(0,2),[23,158]);
 assert.ok([249,234].includes(cat.responsePacket[2]),JSON.stringify(cat.responsePacket));
 // The Dropper offers 158 every fourteen updates it paints the coat. Offers at
 // priority 50 are refused while the pickup's priority 75 holds its 112-update
 // cooldown (1110:1af4), so the admitted one is never the first. How many
 // were refused before it (two on the visit this was written for, three on
 // this one) depends on when the coat first came under the Dropper.
 assert.ok(cat.heard.slice(offered).filter(([kind,id])=>kind==='event'&&id===158).length>=2);
 const released=cat.heard.length;
 pointer.leftUp();step();step();
 assert.deepEqual([dropper.held,w.held,dropper.holder],[0,0,null]);
 assert.ok(cat.heard.slice(released).some(([kind,id])=>kind==='event'&&id===154));
 assert.notEqual(cat.sm.state,11);
});
test('stock Honker chases the offered Slime Tube after its authored pickup response 197',originalWalret,async()=>{
 const {w,pointer,step}=await hatchFirstRetailEgg('HONKER','HK',1,scene=>{
  const bytes=readFileSync(new URL('eggs/HONKER/odx/text/HK.rdb',tree));
  scene.eggBrainTables=new Map([['HK',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {cat,brain}=w,tube=w.resolveSprite(24);
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 const row=new DataView(brain.events.buffer,brain.events.byteOffset+45*20,20);
 assert.deepEqual(Array.from({length:10},(_,i)=>row.getInt16(i*2,true)),[80,197,50,100,194,80,100,193,50,100]);
 pointer.moveTo(tube.middle.x,tube.middle.y);step();
 // Choose the shipped chase alternative; the actual Shelf pickup produces event 45.
 brain.forced=197;pointer.leftDown();step();
 for(let i=0;i<8&&cat.responsePacket[1]!==45;i++)step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[24,45,197]);
 assert.deepEqual([cat.gs.state,cat.targetType,cat.field94b5,tube.held],[16,24,24,1]);
 assert.ok([24,25].includes(cat.sm.state));
 pointer.moveTo(cat.middle.x+160,cat.middle.y+10);step();
 const start={...cat.middle};
 for(let i=0;i<160&&cat.gs.state===16&&cat.middle.x===start.x&&cat.middle.y===start.y;i++)step();
 assert.ok(cat.middle.x!==start.x||cat.middle.y!==start.y,'Honker moved after the offered Tube');
 pointer.leftUp();step();assert.deepEqual([tube.held,w.held],[0,0]);
});
test('stock Jester chases the player’s Seismo-Ball after authored pickup response 197',originalWalret,async()=>{
 const {w,pointer,step}=await hatchFirstRetailEgg('JESTER','JE',1,scene=>{
  const bytes=readFileSync(new URL('eggs/JESTER/odx/text/JE.rdb',tree));
  scene.eggBrainTables=new Map([['JE',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {cat,brain,bigMetalBall:ball}=w;
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 const row=new DataView(brain.events.buffer,brain.events.byteOffset+67*20,20);
 assert.deepEqual(Array.from({length:10},(_,i)=>row.getInt16(i*2,true)),[80,194,5,100,197,25,100,198,25,100]);
 pointer.moveTo(ball.middle.x,ball.middle.y);step();
 // Select only JE.RDB's chase alternative. The physical pickup supplies
 // the actual event, target, held state and subsequent walking coordinates.
 brain.forced=197;pointer.leftDown();step();
 for(let i=0;i<8&&cat.responsePacket[1]!==67;i++)step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[17,67,197]);
 assert.deepEqual([cat.gs.state,cat.targetType,cat.field94b5,ball.held],[16,17,17,1]);
 assert.ok([24,25].includes(cat.sm.state),'native chase enters the walking controller, local '+cat.sm.state);
 pointer.moveTo(cat.middle.x+160,cat.middle.y+10);step();
 const start={...cat.middle};
 for(let i=0;i<160&&cat.gs.state===16&&cat.middle.x===start.x&&cat.middle.y===start.y;i++)step();
 assert.ok(cat.middle.x!==start.x||cat.middle.y!==start.y,'Jester moved toward the offered ball');
 pointer.leftUp();step();
 assert.deepEqual([ball.held,w.held],[0,0]);
});
test('stock Jester responds to the Seismo-Ball the player releases beside its body',originalWalret,async()=>{
 const {w,pointer,step}=await hatchFirstRetailEgg('JESTER','JE',2,scene=>{
  const bytes=readFileSync(new URL('eggs/JESTER/odx/text/JE.rdb',tree));
  scene.eggBrainTables=new Map([['JE',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {cat,bigMetalBall:ball}=w;
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 pointer.moveTo(ball.middle.x,ball.middle.y);step();pointer.leftDown();step();
 assert.equal(ball.held,1);
 const start=cat.heard.length,pickup=cat.responsePacket.slice(0,3);
 const x=Math.trunc((cat.rect.left+cat.rect.right)/2),y=Math.trunc((cat.rect.top+cat.rect.bottom)/2)-45;
 pointer.moveTo(x,y);step();step();pointer.leftUp();step();
 assert.deepEqual([w.held,ball.held,ball.holder],[0,0,null]);
 assert.deepEqual(pickup,[17,67,198]);
 assert.ok(cat.heard.slice(start).some(([kind,id])=>kind==='event'&&id===74));
 assert.deepEqual(cat.responsePacket.slice(0,3),[17,74,92]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType],[26,79,17]);
 for(let i=0;i<120&&cat.gs.state===26;i++)step();
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,ball.holder],[7,23,0,null]);
});
test('a grown stock Quadrapus flees behind the Shelf when the player offers Fire',originalWalret,async()=>{
 const {w,pointer,step}=await withoutAmbientGestures(hatchGrownStockEgg)('QUADRPUS','QP',2);
 const {cat}=w,fire=w.resolveSprite(22);
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 assert.equal(cat.sliders[14].value,97);
 pointer.moveTo(fire.middle.x,fire.middle.y);step();pointer.leftDown();step();
 assert.equal(fire.held,1);
 const seen=[];
 const advance=()=>{step();const state=[cat.gs.state,cat.sm.state,cat.attachedBall].join('/');
  if(seen.at(-1)!==state)seen.push(state);};
 pointer.moveTo(cat.middle.x+120,cat.middle.y+10);
 // Original QP event 140 can also choose attack (196) or watch (198).
 // This stationary offer chooses 183 and the Cat walks to its hiding point.
 for(let tick=0;tick<240&&cat.sm.state!==58;tick++)advance();
 const evidence=()=>JSON.stringify({seen,events:w.brain.history.slice(0,4),target:cat.targetType});
 assert.ok(w.brain.history.some(row=>row[1]===140&&row[2]===183),evidence());
 assert.ok(seen.includes('17/24/-1')&&seen.includes('17/25/-1'),evidence());
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,fire.held],[17,58,0,1],evidence());
 pointer.leftUp();advance();
 assert.equal(fire.held,0);
 // After its hiding script ends, the Cat is still behind the Shelf until
 // the two rectangles separate. Move the Shelf using its ordinary drag grip.
 for(let tick=0;tick<360&&cat.gs.state===17;tick++)advance();
 assert.notEqual(cat.gs.state,17,evidence());
 assert.equal(cat.z,-20000,evidence());
 const grip={x:w.place.x+3,y:w.place.y+30};
 pointer.moveTo(grip.x,grip.y);pointer.leftDown();advance();
 assert.equal(w.shelf.held,1,evidence());
 pointer.moveTo(3,grip.y);advance();
 assert.ok(w.shelf.rect.right<=cat.rect.left,evidence());
 assert.equal(cat.z,0,'Quadrapus returned to normal drawing and collision depth when the Shelf moved clear');
 pointer.leftUp();advance();
});

async function snagStockSlimeTube(prepare){
 const stage=await hatchGrownStockEgg('QUADRPUS','QP',1,prepare),{w,pointer,step}=stage,{cat}=w,tube=w.resolveSprite(24);
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 assert.deepEqual([cat.sliders[14].value,cat.field93e5,tube.holder===w.shelf],[97,0,true]);
 pointer.moveTo(tube.middle.x,tube.middle.y);step();
 // QP.RDB event 45 offers 196/198/194 with weights 10/10/80. Direct
 // only this choice, leaving snag rolls, release events and poses live.
 w.brain.forced=196;pointer.leftDown();step();
 for(let i=0;i<8&&cat.responsePacket[1]!==45;i++)step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[24,45,196]);
 pointer.moveTo(cat.middle.x+120,cat.middle.y+10);step();
 const states=[];
 const sample=()=>{
  const state=cat.gs.state+'/'+cat.sm.state;
  if(states.at(-1)!==state)states.push(state);
 };
 const trace=()=>JSON.stringify({states,packet:cat.responsePacket.slice(0,3),history:[...cat.sm.history]});
 for(let i=0;i<240&&cat.gs.state===1&&cat.sm.state!==11;i++){sample();step();}
 sample();assert.deepEqual([cat.sm.state,cat.targetType,tube.held],[11,24,1],trace());
 return {...stage,tube,sample,trace};
}

test('a Space photograph interrupts stock Quadrapus hanging on the player’s Slime Tube',originalWalret,async()=>{
 const pictures=await openStockOddballzPictures();
 const {w}=await exerciseStockCamera(async(_seed,_transformer,_resolve,prepare)=>{
  const stage=await snagStockSlimeTube(scene=>{
   prepare(scene);
   // While Quadrapus hangs from it the tube overlaps the portrait and its
   // actual filmstrip pixels are needed in addition to its collision bounds.
   scene.stageContents.shelf.filmstrips.set('\\art\\flmstrps\\Food.flm',pictures.filmstrip('common/retail','FOOD'));
  });
  assert.equal(stage.w.cat.being.sprite.fudgers[0].aimDisabled,false);
  // Keep the physical left button held. Only direct the first response to
  // the photograph to QP.rdb's action 290; Space also emits event 9 again.
  stage.w.brain.forced=290;
  return stage;
 },'QP','space');
 const {cat}=w,tube=w.resolveSprite(24);
 assert.deepEqual(cat.responsePacket.slice(0,3),[1,9,290]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.sm.history[1],cat.being.sprite.fudgers[0].aimDisabled],[26,79,11,true]);
 assert.deepEqual([tube.held,w.held,cat.attachedType,tube.field5f],[1,1,0,0]);
});

for(const whistle of [false,true])test(whistle?'a floor whistle interrupts stock Quadrapus handling the released Slime Tube':
 'a grown stock Quadrapus switches from hanging on the Slime Tube to approaching the released food',originalWalret,async()=>{
 const {w,pointer,step,tube,sample,trace}=await snagStockSlimeTube(),{cat}=w;
 const heard=cat.heard.length;
 pointer.leftUp();
 for(let i=0;i<120&&cat.gs.state===1&&cat.sm.state===11;i++){step();sample();}
 // Local 11 transfers the released tube from the hand to ball 66. Local
 // 12 inherits that attachment until its own transition script completes.
 assert.deepEqual([cat.sm.state,cat.attachedType,cat.attachedBall,cat.trackAttachment,tube.field5f,tube.held,w.held],
  [12,24,66,1,1,0,0],trace());
 assert.ok(cat.heard.slice(heard).some(([kind,id])=>kind==='event'&&(id===48||id===49)),
  'the physical tube emitted a gentle drop event');
 if(whistle){
  // Both positive QP.rdb choices for event 15 retarget the Cat to the
  // cursor. Leave the Brain and the tube-release animation running normally.
  const emitted=cat.heard.length;
  pointer.moveTo(100,200);pointer.leftDoubleClick();step();
  assert.ok(cat.heard.slice(emitted).some(([kind,id])=>kind==='event'&&id===15));
  assert.deepEqual(cat.responsePacket.slice(0,2),[5,15]);
  const response=cat.responsePacket[2];assert.ok([289,196].includes(response));
  assert.equal(cat.gs.state,response===289?26:1);
  assert.equal(cat.targetType,5);
  assert.ok(cat.sm.history.includes(12)&&cat.sm.state!==12);
  // 10b0:19b5 only detaches on normal script completion; its interrupt
  // leaves the released physical tube at the Cat's registered ball.
  assert.deepEqual([cat.attachedType,cat.attachedBall,tube.field5f,tube.held,w.held],[24,66,1,0,0]);
  const coat=oddballzCreatureBallPoint(cat.being,36);
  pointer.moveTo(coat.x,coat.y);pointer.rightDown();step();
  assert.deepEqual([cat.sm.state,cat.held,w.held],[35,1,1]);
  pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();
  assert.equal(w.crate.funnel,1);pointer.rightUp();step();step();
  for(let tick=0;tick<180&&w.crate.out.length;tick++)step();
  // Funnel entry (10e0:6ecd) explicitly detaches the saved physical owner.
  assert.deepEqual([cat.inEgg,w.crate.out.length,cat.attachedType,cat.attachedBall,tube.field5f,tube.held,w.held],
   [1,0,0,-1,0,0,0]);
  return;
 }
 for(let i=0;i<120&&cat.gs.state===1;i++){step();sample();}
 // 10b0:19b5 detaches the tube and sends feeding command 1. The bowl
 // sees the moved tube at local 41 entry and starts a fresh approach.
 assert.deepEqual(cat.responsePacket.slice(0,3),[24,45,196],trace());
 assert.deepEqual([...cat.sm.history].slice(0,5),[24,41,12,11,10],trace());
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field94b5,cat.attachedType,cat.attachedBall,tube.field5f,tube.held,w.held],
  [3,24,24,0,-1,0,0,0],trace());
});

test('a coat stroke interrupts stock Quadrapus handling the released Slime Tube',originalWalret,async()=>{
 const {w,pointer,step,tube,sample,trace}=await snagStockSlimeTube(),{cat}=w;
 pointer.leftUp();
 for(let tick=0;tick<120&&cat.gs.state===1&&cat.sm.state===11;tick++){step();sample();}
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,cat.attachedBall,tube.field5f,tube.held,w.held],
  [1,12,24,66,1,0,0],trace());

 const balls=Array.from({length:65},(_,ball)=>ball);
 let coat;
 for(let tick=0;tick<12&&cat.gs.state===1&&cat.sm.state===12&&!coat;tick++){
  const blockers=w.list.filter(owner=>owner!==cat&&owner.shown&&owner.field5b).map(owner=>owner.rect);
  const rect=cat.being.publishedRect;
  coat=exposedPetContact(cat.being,balls,[3,4,8,9],0,(x,y)=>
   x>=0&&x<w.stage.width&&y>=0&&y<w.stage.height&&
   blockers.every(r=>x<r.left||x>r.right||y<r.top||y>r.bottom)&&oddballzCreatureHitBall(cat.being,{x,y},0,0,rect)!==-1);
  if(!coat){step();sample();}
 }
 assert.ok(coat,'Quadrapus must expose coat beside the attached tube '+trace());
 pointer.moveTo(coat.x,coat.y);pointer.leftDown();step();
 // 1160:0129 advances the pose on petting entry and samples it again.
 // This point reaches the released-tube pose and misses the next one.
 assert.deepEqual([...cat.gs.history.slice(0,3)],[7,6,1],trace());
 assert.deepEqual([...cat.sm.history.slice(0,3)],[23,47,12],trace());
 assert.equal(oddballzCreaturePetRegion(cat.being,w.shell),0);
 assert.deepEqual([w.held,cat.field7e53,cat.held,tube.held],[1,1,0,0]);
 assert.deepEqual([cat.attachedType,cat.attachedBall,cat.trackAttachment,tube.field5f,tube.holder],[24,66,1,1,null]);
 pointer.leftUp();step();
 assert.deepEqual([w.held,cat.field7e53,tube.held],[0,0,0]);
});

test('a grown stock Quadrapus snags the held Seismo-Ball after directed pickup response 196',originalWalret,async()=>{
 const {w,pointer,step}=await hatchGrownStockEgg('QUADRPUS','QP',1);
 const {cat,bigMetalBall:ball}=w;
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 assert.equal(cat.sliders[14].value,97);
 pointer.moveTo(ball.middle.x,ball.middle.y);step();
 // QP.RDB event 67 has three choices. Select its attack response at the
 // native Brain chooser, then let every stalking and pounce roll run normally.
 w.brain.forced=196;pointer.leftDown();step();
 assert.deepEqual([ball.held,w.held,ball.holder],[1,1,null]);
 for(let i=0;i<8&&!w.brain.history.some(row=>row[1]===67);i++)step();
 const packet=cat.responsePacket.slice(0,3);
 assert.deepEqual(packet,[17,67,196]);
 pointer.moveTo(cat.middle.x+120,cat.middle.y+10);step();
 const seen=new Set();
 for(let i=0;i<240&&cat.sm.state!==11;i++){seen.add(cat.gs.state+'/'+cat.sm.state+'/'+cat.targetType);step();}
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,ball.held],[1,11,17,1],
  JSON.stringify({pickup:packet,states:[...seen],ball:ball.middle,cat:cat.middle}));
 assert.equal(cat.being.sprite.fudgers[0].aimDisabled,false);
 const release=cat.heard.length;
 pointer.leftUp();step();step();
 assert.deepEqual([ball.held,w.held,ball.holder,cat.attachedType],[0,0,null,0]);
 // Releasing the ball against the hanging Cat is a hit. Its stock response
 // interrupts the hang before the paw can retain the toy in local five.
 assert.deepEqual(cat.heard.slice(release),[['event',74]]);
 assert.deepEqual(cat.responsePacket.slice(0,3),[17,74,92]);
 assert.deepEqual([...cat.sm.history.slice(0,4)],[79,11,10,2]);
});
test('stock Quadrapus pursues the Seismo-Ball the player picks up from the Shelf',originalWalret,async()=>{
 const {w,pointer,step}=await hatchFirstRetailEgg('QUADRPUS','QP',4,scene=>{
  scene.deferAmbientGestures=true;
  const bytes=readFileSync(new URL('eggs/QUADRPUS/odx/text/QP.rdb',tree));
  const rows=readOddballzSpeciesBrain(bytes,scene.brainDefaults);
  assert.ok(rows);scene.eggBrainTables=new Map([['QP',{RDB:rows}]]);
 });
 const {cat,brain,bigMetalBall:ball}=w;
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 assert.equal(ball.holder,w.shelf);
 pointer.moveTo(ball.middle.x,ball.middle.y);step();
 const heard=cat.heard.length;
 pointer.leftDown();step();
 assert.deepEqual([ball.holder===null,ball.held,w.held],[true,1,1]);
 const events=cat.heard.slice(heard).filter(([kind])=>kind==='event').map(([,id])=>id);
 assert.ok(events.includes(67)&&!events.includes(69),'Shelf pickup has its own event: '+events);
 for(let tick=0;tick<8&&!brain.history.some(row=>row[1]===67);tick++)step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[17,67,196],JSON.stringify(brain.history));
 assert.deepEqual([cat.gs.state,cat.targetType],[1,17]);
 pointer.moveTo(cat.middle.x+120,cat.middle.y+10);step();
 const locals=new Set();let approach=false;
 for(let tick=0;tick<180&&!approach&&cat.gs.state===1&&cat.targetType===17;tick++){
  locals.add(cat.sm.state);
  const {x,y}=ball.middle,before=Math.hypot(cat.middle.x-x,cat.middle.y-y);
  step();
  approach=cat.gs.state===1&&cat.targetType===17&&Math.hypot(cat.middle.x-x,cat.middle.y-y)<before;
 }
 assert.ok(approach,'Quadrapus advanced toward the sampled Seismo-Ball: '+JSON.stringify({
  locals:[...locals],global:cat.gs.state,local:cat.sm.state,cat:cat.middle,ball:ball.middle}));
 // Set it beside the creature. A direct drop on its body has a separate squash reaction.
 pointer.moveTo(cat.rect.right+20,cat.middle.y);step();step();
 const release=cat.heard.length;
 pointer.leftUp();step();
 assert.deepEqual([ball.held,w.held,ball.holder===null],[0,0,true]);
 const releaseEvents=cat.heard.slice(release).filter(([kind])=>kind==='event').map(([,id])=>id);
 assert.ok(releaseEvents.includes(70),'stationary release beside Quadrapus: '+releaseEvents);
 assert.deepEqual(cat.responsePacket.slice(0,3),[17,70,189]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.sliders[11].value],[26,79,60]);
 assert.deepEqual([...cat.being.sprite.history.slice(0,3)],[815,733,708]);
 // QP.scp action 708 calls 733 then 815; both variants of 815 show frames 463..478.
 let previous=cat.being.body.state[0],advanced=false;
 for(let tick=0;tick<48&&cat.sm.state===79&&!advanced;tick++){
  step();const frame=cat.being.body.state[0];
  advanced=previous>=463&&frame<=478&&frame===previous+1;previous=frame;
 }
 assert.ok(advanced,'Quadrapus displayed consecutive poses from its release reaction');
 assert.deepEqual([cat.attachedType,cat.attachedBall,cat.trackAttachment,ball.field5f,ball.held,w.held],
  [0,-1,0,0,0,0]);
});

for(const stroke of [false,true])test(stroke?'a free coat stroke interrupts stock Lips stalking the gently released Transformer':
 'a gently released Transformer can send stock Lips stalking the loose toy before the player returns and recalls Lips',originalWalret,async()=>{
 // After the forced 181 the toy reaction (10e0:379f..390f) decides this test: it attacks (global 1) only when
 // its approach test fails with Lips afraid, or when it passes and rand()%101 is 80 or more; otherwise Lips plays
 // (global 15) or inspects (11). One visit in sixteen attacked, and that visit moved with the clock. The attack
 // arm is now directed at the release, see there; the seed no longer chooses it.
 const {w,pointer,step}=await hatchFirstRetailEgg('LIPS','LP',12,scene=>{
  const bytes=readFileSync(new URL('eggs/LIPS/odx/text/LP.rdb',tree));
  const rows=readOddballzSpeciesBrain(bytes,scene.brainDefaults);
  assert.ok(rows);scene.eggBrainTables=new Map([['LP',{RDB:rows}]]);
 });
 const {cat}=w,gun=w.resolveSprite(16);
 // LP.RDB row 59 (the gentle release) is 191 or 181 at 50 each. 181 does nothing itself and leaves the toy
 // reaction (10e0:379f) to decide, which is what this test follows, so 181 is selected on that row.
 const choose=w.brain.chooseEvent;
 w.brain.chooseEvent=index=>{if(index===59)w.brain.forced=181;return choose(index);};
 pointer.moveTo(gun.middle.x,gun.middle.y);step();pointer.leftDown();step();assert.equal(gun.held,1);
 pointer.moveTo(480,320);step();step();
 for(let tick=0;tick<600&&![5,7,8,9,10,11,12,13].includes(cat.gs.state);tick++)step();
 for(let tick=0;tick<5;tick++)step();
 // Directed: Fear is 0 and every draw of the release updates is 90. Then the play predicate (10b8:0000, selector
 // 9) holds through its age arm (90 < 100 - Fear, and 90 < 100 - slider 14 for a newly hatched Lips), so the
 // approach test passes, and its last roll, 90, is not under 80: the reaction attacks.
 cat.sliders[7].setValue(0);
 assert.ok(cat.sliders[14].value<10,'a newly hatched Lips');
 const draw=w.random.next;w.random.next=()=>90;
 try{
  pointer.leftUp();step();assert.equal(gun.held,0);assert.equal(gun.holder,null);
  for(let tick=0;tick<5&&!w.brain.history.some(row=>row[1]===59);tick++)step();
 }finally{w.random.next=draw;}
 const choice=w.brain.history.find(row=>row[1]===59);
 assert.deepEqual([choice?.[2],cat.gs.state,cat.targetType],[181,1,16],
  JSON.stringify({choice,local:cat.sm.state,history:[...cat.gs.history]}));
 if(stroke){
  let coat;
  for(let tick=0;tick<400&&cat.gs.state===1;tick++){
   if(cat.sm.state===2){
    const r=gun.rect;
    coat=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3],[3,4,8,9],0,
     (x,y)=>x<r.left||x>r.right||y<r.top||y>r.bottom);
    if(coat)break;
   }
   step();
  }
  assert.ok(coat,'Lips exposed its coat while stalking; local history '+[...cat.sm.history]);
  assert.deepEqual([w.held,cat.attachedType,cat.being.sprite.fudgers[4].min],[0,0,0]);
  pointer.moveTo(coat.x,coat.y);pointer.leftDown();step();
  assert.deepEqual([cat.gs.history[1],cat.gs.state],[1,6],'the free left hand interrupts stalking');
  assert.equal(cat.being.sprite.fudgers[4].min,cat.being.model.headLimits.tilt[0]);
  assert.deepEqual([gun.held,gun.holder,cat.attachedType],[0,null,0]);
  pointer.leftUp();step();assert.equal(w.held,0);return;
 }
 const egg=w.scene.eggs[0],selected={tray:egg.tray,slot:egg.slot-1};
 const p=oddballzCreatureBallPoint(cat.being,36);
 pointer.moveTo(p.x,p.y);pointer.rightDown();step();
 assert.deepEqual([cat.held,w.held,cat.sm.state],[1,1,35]);
 pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();
 assert.equal(w.crate.funnel,1);
 pointer.rightUp();step();step();
 for(let tick=0;tick<180&&w.crate.out.length;tick++)step();
 assert.deepEqual([cat.inEgg,cat.shown,cat.held,w.crate.out.length,cat.justHatched],[1,0,0,0,0]);
 const savedAge=w.catProfile.readProfileInt(20,0,selected.tray,selected.slot);
 assert.equal(savedAge,1);
 assert.deepEqual([gun.holder===null,gun.held,gun.field5f],[true,0,0],'the Transformer stayed loose in the room');
 w.publishShelfContents();
 const slot=oddballzCrateRects(w.crate,w.place).slots[selected.slot];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();
 pointer.leftDown();step();
 assert.deepEqual([w.egg.held,w.egg.code,w.crate.out],[1,'LP',[selected]]);
 const recallTrace=cat.being.sprite.trace=[];
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let tick=0;tick<500&&cat.inEgg;tick++)step();
 assert.deepEqual([cat.code,cat.inEgg,cat.shown,cat.justHatched,cat.attachedType,cat.age],['LP',0,1,1,0,savedAge]);
 const hatchActions=recallTrace.filter(([kind])=>kind==='play').map(([,action])=>action);
 assert.ok(hatchActions.some(action=>[720,1008,1010].includes(action)),'the returning Lips played its age-positive hatch script');
 assert.ok(!hatchActions.includes(1020),'the age-zero entrance did not run');
});
async function stockLipsKnocksTransformerLoose(seed=2,hatch=hatchFirstRetailEgg){
 const stage=await hatch('LIPS','LP',seed),{w,step}=stage,{cat}=w,gun=w.resolveSprite(16);
 assert.equal(cat.field9221,16);assert.equal(gun.holder,w.shelf);
 let walked=false,swatted=false;
 for(let tick=0;tick<1800;tick++){
  if(cat.gs.state===15&&cat.targetType===16){
   walked||=cat.sm.state===25;
   swatted||=cat.sm.state===54;
  }
  if(gun.field7e3b&&w.shelf.field7e39){
   assert.ok(walked&&swatted);assert.equal(gun.holder,w.shelf);
   const start=cat.heard.length;
   step();assert.equal(gun.holder,null);assert.equal(gun.held,0);
   for(let n=0;n<40;n++){
    if(cat.heard.slice(start).some(([kind,id])=>kind==='event'&&id===63))return stage;
    step();
   }
   assert.fail('the released Transformer did not fire');
  }
  step();
 }
 assert.fail('Lips did not swat the shelved Transformer: '+JSON.stringify({walked,swatted}));
}

test('stock Lips knocks its favorite Transformer off the Shelf and fires it with the common Brain',originalWalret,async()=>{
 await stockLipsKnocksTransformerLoose();
});

test('stock Lips follows the loose Transformer swat to its next activity with the common Brain',originalWalret,async t=>{
 const {w,step}=await stockLipsKnocksTransformerLoose(2,hatchAtStageRate(t)),{cat}=w,gun=w.resolveSprite(16);
 giveRetailOddLovePartner(cat);
 assert.deepEqual([cat.gs.state,cat.targetType],[15,16]);
 // Directed. A hit on the loose toy always sends the swat back to the walk (1170:0f12: 75% local 24, 25% global
 // 15), so play with a toy in reach goes on until one of two rolls ends it, for well over a thousand updates on
 // some visits. The earlier form pinned one visit's four states and the missing-partner packet of a one-egg room.
 // The end under test is the swat's own: with Energy under 20 the swat count of 1170:05c0 (slider 1 / 20) is
 // passed by the first swat, a 50% roll enters local 55, and 1170:14cd leaves for idle when its predicate
 // (10b8:0000, selector 2) declines or the toy is out of reach. Energy is set; every roll is the room's own.
 // 10 and not 0: under 5 the calendar pass queues the tired event 166 (10e0:152a), a Brain answer of its own.
 cat.sliders[1].setValue(10);
 // On this visit the knocked-off Transformer has fired at Lips, and the end of that transformation (10f8:08a3:
 // global 26 with 191, 192, 188 or 210) takes Lips out of play before the swat ends by itself. That is another
 // behaviour's exit. When play is left any other way than for idle, the test waits for that state to finish and
 // enters play with the loose toy again, as 10e8:2be8 does: every draw of the entry (1170:0043) is 100, so no
 // prelude and no chase (global 16 when rand()%101 < slider 1 / 3).
 const leftForIdle=()=>{const globals=[...cat.gs.history],left=globals.indexOf(15);return left>0&&globals[left-1]===5;};
 const play=()=>{
  const draw=w.random.next;w.random.next=()=>100;
  try{cat.sliders[1].setValue(10);cat.targetType=16;setOddballzGlobal(w,15);}finally{w.random.next=draw;}
  assert.deepEqual([cat.gs.state,cat.targetType,cat.field94b5],[15,16,16]);
 };
 let route=[],swatted=false,entries=1,ended=false;
 const routes=[];
 for(let tick=0;tick<3000&&!ended;tick++){
  if(cat.gs.state===15&&cat.targetType===16){
   const state=[cat.gs.state,cat.sm.state,cat.targetType];
   if(route.at(-1)?.join()!==state.join())route.push(state);
   swatted||=cat.sm.state===54;
  }else if(route.length&&leftForIdle())ended=true;
  else if(![26,25,28,17,18,34,6].includes(cat.gs.state)&&gun.holder===null&&!gun.held&&entries<6){
   routes.push(route);route=[];play();entries++;
  }
  if(!ended)step();
 }
 const seen=JSON.stringify({routes,route,entries,globals:[...cat.gs.history],locals:[...cat.sm.history],packet:cat.responsePacket});
 // Global 15 itself enters idle only from local 55 (1170:14cd) for a loose toy.
 assert.ok(ended,'the swat ended by itself and left for idle: '+seen);
 assert.ok(route.every(([global,local,target])=>global===15&&target===16&&[24,25,54,55].includes(local)),seen);
 assert.ok(swatted,'Lips swatted the loose Transformer');
 assert.equal(cat.attachedType,0);assert.equal(gun.holder,null);
});

for(const stroke of [false,true])test(stroke?'a coat stroke releases the Transformer during stock Lips wrestling after directed chase entry':
 'stock Lips catches the loose Transformer and releases it after wrestling from directed chase entry',originalWalret,async()=>{
 const {w,pointer,step}=await stockLipsKnocksTransformerLoose(4,withoutAmbientGestures(hatchFirstRetailEgg)),{cat}=w,gun=w.resolveSprite(16);
 assert.deepEqual([cat.targetType,gun.holder,gun.held],[16,null,0]);
 // 1170:0043 can select GS16 for a loose Transformer. Direct only that
 // decision; catch contact, paw attachment and the wrestling action run normally.
 setOddballzGlobal(w,16);
 // Directed as well: what Lips does with the caught toy. The paw grip (local 5, 10c8:0963) walks off at
 // rand()%101 >= 90, throws under Liveliness / 2 or under 10, eats under 10 and wrestles (local 6) under 25. With
 // Liveliness at 40, every draw of the catch's and the grip's updates is 24: none of the first three, then the
 // wrestle. The catch (local 4, 10c8:02db) is included because its last update enters the grip and can step it
 // at once; there the draw only sends a missed catch back to the walk (24 < Energy).
 cat.sliders[0].setValue(40);
 let caught=false,wrestled=false,contactSound=false;
 for(let tick=0;tick<1200;tick++){
  const before=gun.soundRequest?.id;
  if(cat.gs.state===16&&(cat.sm.state===4||cat.sm.state===5)){
   if(cat.sliders[0].value>=48)cat.sliders[0].setValue(40);
   const draw=w.random.next;w.random.next=()=>24;
   try{step();}finally{w.random.next=draw;}
  }else step();
  if(cat.attachedType===16){
   if(!caught)assert.deepEqual([cat.attachedBall,gun.field5f],[66,1]);
   caught=true;contactSound||=before!==103&&gun.soundRequest?.id===103;
   if(cat.gs.state!==16||cat.sm.state!==6)continue;
   wrestled=true;
   if(!stroke)continue;
   const r=gun.rect,coat=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3],[3,4,8,9],0,
    (x,y)=>x<r.left||x>r.right||y<r.top||y>r.bottom);
   if(!coat)continue;
   pointer.moveTo(coat.x,coat.y);pointer.leftDown();step();
   assert.deepEqual([cat.gs.state,cat.gs.history[1],cat.attachedType,gun.field5f],[6,16,0,0]);
   // Cat +f0 (10c0:25eb) already claimed the left press before the
   // subsequent Cat +208 changed activity and released its wrestling grip.
   assert.deepEqual([w.held,cat.field7e53,cat.held,gun.held],[1,1,0,0]);
   assert.equal(gun.holder,null);pointer.leftUp();step();
   assert.deepEqual([w.shell.left[0],w.held,cat.field7e53,gun.held],[0,0,0,0]);return;
  }
  if(caught&&!gun.field5f){
   assert.ok(!stroke&&wrestled&&contactSound,JSON.stringify({stroke,wrestled,contactSound}));
   assert.equal(gun.holder,null);assert.equal(gun.shown,1);assert.ok(gun.speed>0);
   // The wrestle ends by its own 10% walk-off (10c8:12ff, global 7) or by any admitted answer; which one
   // belongs to the visit. The earlier form pinned one visit's answer state here.
   assert.ok(cat.gs.state!==16||cat.sm.state!==6,'the wrestle ended');return;
  }
  if(cat.gs.state!==16)break;
 }
 assert.fail('Directed Transformer chase ended at '+JSON.stringify({caught,wrestled,contactSound,global:cat.gs.state,local:cat.sm.state}));
});

test('stock Modvark continues swatting a loose Pop Box after a pointer release',originalWalret,t=>exerciseLoosePopBoxSwat(hatchAtStageRate(t),scene=>{
 scene.popBoxTunes=[1,2,3,4].map(i=>'\\songs\\JB_TUNE'+i+'.WAV');
}));

test('a free coat stroke interrupts Modvark while it swats a loose Pop Box using the original common Brain',originalWalret,async t=>{
 const {w,pointer,step}=await exerciseLoosePopBoxSwat(hatchAtStageRate(t),scene=>{
  scene.popBoxTunes=[1,2,3,4].map(i=>'\\songs\\JB_TUNE'+i+'.WAV');
 });
 const {cat,jack}=w,balls=[36,4,5,30,31,7,8,9,10,11,29,2,3],touch=bindStageTouch(w,pointer);
 let point=exposedPetContact(cat.being,balls,[3,4,8,9],0);
 assert.ok(point,'the swatting Modvark exposes its coat');
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,jack.held,w.held],[15,54,20,0,0]);
 // The original GS15 leave (1170:0043) clears the old gaze controllers.
 const reset=[];
 for(const id of [3,4]){
  const bank=cat.being.sprite.fudgers[id],original=bank.reset;
  bank.reset=function(){if(cat.gs.leaving&&cat.gs.state===15&&cat.gs.next===6)reset.push(id);return original.call(this);};
 }
 touch('pointerdown',2,point.x,point.y);step();
 assert.deepEqual([...cat.gs.history.slice(0,2)],[6,15]);assert.deepEqual(reset,[3,4]);
 for(let tick=0;tick<180&&!(w.hand.set>=140&&w.hand.set<=146)&&cat.gs.state===6;tick++){
  const next=exposedPetContact(cat.being,balls,[3,4,8,9],tick%7-3);
  if(next){point=next;touch('pointermove',2,point.x,point.y);}
  step();
 }
 assert.ok(w.hand.set>=140&&w.hand.set<=146,'the original stroking hand appeared');
 assert.deepEqual([jack.holder===null,jack.held,cat.held],[true,0,0]);
 touch('pointerup',2,point.x,point.y);step();
});

function hatchFrightenedLips(seed,prepare=null,hatch=hatchFirstRetailEgg){
 return hatch('LIPS','LP',seed,scene=>{
  scene.deferAmbientGestures=true;
  const bank=readOddballzSpeciesBrain(readFileSync(new URL('eggs/LIPS/odx/text/LP.rdb',tree)),scene.brainDefaults);
  assert.ok(bank);scene.eggBrainTables=new Map([['LP',{RDB:bank}]]);
  const {tray,slot}=scene.eggs[0],prefix=tray+'/'+(slot-1)+'/';
  scene.creatureProfiles={integers:new Map([[13,100],...stockVisitDateRows()].map(([id,v])=>[prefix+id,v]))};
  prepare?.(scene);
 });
}
test('a one-finger coat stroke interrupts frightened stock Lips on the playpen floor',originalWalret,async()=>{
 const {w,pointer,step}=await hatchFrightenedLips(1),{cat}=w;
 const trace=cat.being.sprite.trace=[],balls=[36,4,5,30,31,7,8,9,10,11,29,2,3];
 let point=null;
 for(let tick=0;tick<600&&!point;tick++){
  step();
  if(cat.gs.state===37&&cat.sm.state===94&&trace.some(([verb,id])=>verb==='play'&&(id===833||id===834)))
   point=exposedPetContact(cat.being,balls,[3,4,8,9],0);
 }
 assert.ok(point,'Lips exposes coat during the original Scary animation');
 assert.deepEqual(cat.responsePacket.slice(0,3),[8,170,225]);
 const touch=bindStageTouch(w,pointer);
 touch('pointerdown',2,point.x,point.y);step();
 assert.deepEqual([...cat.gs.history.slice(0,2)],[6,37]);
 let active=false;
 for(let tick=0;tick<180&&!active&&cat.gs.state===6;tick++){
  const next=exposedPetContact(cat.being,balls,[3,4,8,9],tick%7-3);
  if(next){point=next;touch('pointermove',2,point.x,point.y);}
  step();active=cat.sm.state===48&&w.hand.set>=140&&w.hand.set<=146;
 }
 assert.ok(active,'Lips accepts the stroke and displays the petting hand');
 touch('pointerup',2,point.x,point.y);step();
 assert.deepEqual([cat.held,w.shell.left[0],w.shell.right[0]],[0,0,0]);
});

test('a frightened stock Lips plays its Scary action and authentic Wave on the playpen floor',originalWalret,async()=>{
 const sounds=new Map([[91,'PAW1'],[92,'PAW2'],[244,'LP_ROAR1'],[245,'LP_ROAR2']]);
 const sharedCatWaves=new Map(),eggWaves=new Map(stockTraySound('LP').waves),heard=[];
 for(const [id,stem] of sounds){
  const local=id>=244;
  (local?eggWaves:sharedCatWaves).set(stem,readFileSync(new URL((local?'eggs/LIPS/odd':'sounds/base')+'/sounds/'+stem+'.wav',tree)));
 }
 const {w,step}=await hatchFrightenedLips(1,scene=>{
  scene.createShelfSound=rng=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,bytes:new Map(),
   sharedCatWaves,eggWaves:new Map([['LP',eggWaves]])},
   {running:true,playWave(bytes){if(bytes)heard.push(Buffer.from(bytes));return 1;}},rng,()=>100);
 });
 const {cat}=w,trace=cat.being.sprite.trace=[];
 // LP.RDB row 170 is 99, 100 and 225 at 50 each. This test follows 225 (the Scary action) and then 99 (the
 // walk back to the Incubator), so the first answer to event 170 is selected as 225 and the later ones as 99.
 const choose=w.brain.chooseEvent;let scared=0;
 // Two timers compete for the end of the Scary state: event 172 comes when +oddLoveTicks reaches 0xd20 (it
 // starts at 0xc4e when the creature is loaded, so 210 updates later, 10c0:2e99..2f56) and event 170 at each
 // 280-update calendar pass while Fear is over 90. This test follows 170 twice, so the first counter is put
 // back to zero: 172 then waits its full period instead of depending on how long the egg took to hatch.
 w.cat.oddLoveTicks=0;
 w.brain.chooseEvent=index=>{if(index===170)w.brain.forced=scared++?99:225;return choose(index);};
 for(let tick=0;tick<600&&cat.gs.state!==37;tick++)step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[8,170,225]);
 assert.equal(cat.gs.state,37);
 const actions=cat.sm.state===93?[837,838]:[833,834];
 assert.ok([93,94].includes(cat.sm.state));
 const actionStart=()=>trace.findIndex(([verb,id])=>verb==='play'&&actions.includes(id));
 for(let tick=0;tick<150&&cat.gs.state===37&&actionStart()<0;tick++)step();
 const start=actionStart();
 assert.ok(start>=0,JSON.stringify(trace.slice(-20)));
 const cue=()=>trace.slice(start).find(([verb,,id])=>verb==='sound'&&sounds.has(id));
 for(let tick=0;tick<240&&!cue();tick++)step();
 const selected=cue()?.[2];
 assert.ok(sounds.has(selected),JSON.stringify(trace.slice(-18)));
 const wave=(selected>=244?eggWaves:sharedCatWaves).get(sounds.get(selected));
 assert.ok(heard.some(bytes=>bytes.equals(wave)));
 // The restored fear slider continues ticking during the Scary scripts.
 // A later Brain response can interrupt local 94 before its navigation roll.
 let previous;
 for(let tick=0;tick<600&&cat.gs.state===37;tick++){
  previous=[cat.sm.state,cat.field94f7];step();
 }
 const history=Array.from(cat.gs.history),details=JSON.stringify({history,previous,local:cat.sm.state,
  packet:cat.transformationPacket,brain: w.brain.history.slice(0,5),actions:trace.filter(([verb])=>verb==='play').slice(-12)});
 assert.deepEqual(history.slice(0,3),[28,37,37],details);
 assert.deepEqual(previous,[94,1],details);
 assert.deepEqual(cat.transformationPacket?.slice(0,3),[8,170,99],details);
 assert.deepEqual([cat.sm.state,cat.targetType],[24,1],details);
 assert.deepEqual([cat.inEgg,cat.shown,w.crate.out.length],[0,1,1]);
});
test('a frightened stock Lips walks to the funnel and jumps back into the Incubator',originalWalret,async()=>{
 const clips=new Map(['EC_OPEN1','EC_CLOS1'].map(stem=>[stem+'.WAV',readFileSync(new URL('sounds/base/sounds/'+stem+'.wav',tree))]));
 const heard=[];
 const {w,step}=await hatchFrightenedLips(3,scene=>{
  scene.createShelfSound=rng=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,bytes:clips},
   {running:true,playWave(bytes){if(bytes)heard.push(Buffer.from(bytes));return 1;}},rng,()=>100);
 }),{cat}=w,locals=new Set();
 heard.length=0;
 for(let tick=0;tick<1200&&!cat.inEgg;tick++){
  step();
  if(cat.gs.state===28&&cat.transformationPacket?.[2]===99)locals.add(cat.sm.state);
 }
 assert.deepEqual(cat.transformationPacket?.slice(0,3),[8,170,99]);
 assert.ok(locals.has(25)&&locals.has(85),JSON.stringify({locals:[...locals],global:cat.gs.state,local:cat.sm.state}));
 assert.deepEqual([cat.inEgg,cat.shown,cat.sm.state,w.crate.out.length],[1,0,84,0]);
 assert.deepEqual(heard.filter(bytes=>[...clips.values()].some(clip=>clip.equals(bytes))),[...clips.values()]);
});
function hatchFloorEggLips(t,prepareScene=null){
 const records=JSON.parse(readFileSync(new URL('index.json',tree))).creatures;
 const hatch=hatchAtStageRate(t);
 return hatchFrightenedLips(4,prepareScene,(directory,code,seed,prepare)=>
  hatch(directory,code,seed,prepare,otherRetailTrayEggs(records,code)));
}
test('a frightened stock Lips chooses to fold back into its egg and the player can throw it',originalWalret,async t=>{
 const {w,step,pointer}=await hatchFloorEggLips(t);
 const {cat,egg}=w;let packet;
 for(let tick=0;tick<600&&!packet;tick++){
  step();
  packet=w.brain.history.find(row=>row[1]===170&&row[2]===100);
 }
 assert.ok(packet,'stock fear response history '+JSON.stringify(w.brain.history)+' at fear '+cat.fear);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.request],[28,82,0]);
 assert.deepEqual(cat.transformationPacket.slice(0,3),[8,170,100]);
 for(let tick=0;tick<200&&cat.sm.state===82;tick++)step();
 assert.deepEqual([cat.sm.state,cat.inEgg,cat.shown,egg.holder,egg.takeable,w.crate.out.length],[84,1,0,null,1,1]);
 pointer.moveTo(egg.middle.x,egg.middle.y);pointer.rightDown();step();
 assert.deepEqual([w.held,egg.held,cat.held,egg.code],[1,1,0,'LP']);
 const selected={...w.crate.out[0]};
 pointer.moveTo(500,360);step();step();
 const before=egg.middle.x,throwStart=cat.heard.length;
 // 1158:024a gives the dormant egg the same release impulse as any loose
 // egg. After the slide, 1158:0608 reports throw 41 for a speed over 50.
 pointer.moveTo(580,360);pointer.rightUp();step();
 assert.deepEqual([w.held,egg.held,egg.speed,egg.shown],[0,0,76,1]);
 assert.ok(egg.middle.x>before,'the dormant egg moves on release');
 assert.deepEqual(cat.heard.slice(throwStart).filter(([kind,id])=>kind==='event'&&(id===40||id===41)),[['event',41]]);
 const firstStep=egg.middle.x;step();
 assert.ok(egg.middle.x>firstStep,'the dormant egg continues sliding after release');
 assert.deepEqual([cat.sm.state,cat.inEgg,cat.shown,egg.holder,w.crate.out],[84,1,0,null,[selected]]);

 // Catch the moving egg and return it to the same Incubator cell.
 pointer.moveTo(egg.middle.x,egg.middle.y);pointer.rightDown();step();
 assert.deepEqual([w.held,egg.held,cat.held],[1,1,0]);
 const slot=oddballzCrateRects(w.crate,w.place).slots[selected.slot];
 const x=(slot.left+slot.right)>>1,y=(slot.top+slot.bottom)>>1;
 pointer.moveTo(x,y);step();step();
 assert.equal(oddballzOnCrate(w.crate,w.place,x,y,w.shelf),true);
 const start=cat.heard.length;
 pointer.rightUp();step();
 assert.deepEqual([w.held,egg.held,egg.holder===w.shelf,egg.falling,cat.inEgg,w.crate.out.length],[0,0,true,0,1,0]);
 assert.ok(cat.heard.slice(start).some(([kind,id])=>kind==='event'&&id===38));
 pointer.leftDown();step();
 assert.deepEqual([egg.held,egg.code,w.crate.out],[1,'LP',[selected]]);
});
test('stock Lips saves the fear lost while its re-formed egg wobbles on the floor',originalWalret,async t=>{
 const {indexedDB}=memoryOrigin(),store=await openOddballzStorage({indexedDB}),writes=[];
 t.after(()=>store.close());
 const {w,step,pointer}=await hatchFloorEggLips(t,scene=>{
  scene.writeCreatureProfile=delta=>{const write=store.writeCreatureProfile(delta);writes.push(write);return write;};
 });
 const {cat,egg}=w;
 for(let tick=0;tick<800&&!(cat.inEgg&&cat.sm.state===84);tick++)step();
 assert.deepEqual([cat.transformationPacket[2],cat.sm.state,cat.inEgg,egg.takeable,egg.holder],[100,84,1,1,null]);
 await Promise.all(writes);
 const prefix=w.shell.eggTray+'/'+w.shell.eggSlot+'/',key=prefix+'13';
 const initial=(await store.readCreatureProfiles()).integers;
 const visit=rows=>[20,55,56,57].map(id=>rows.get(prefix+id));
 const savedFear=initial.get(key);
 assert.ok(savedFear>=50);
 for(let tick=0;tick<400&&cat.sliders[7].value>=savedFear;tick++)step();
 const fear=cat.sliders[7].value;
 assert.ok(fear<savedFear);assert.deepEqual([cat.sm.state,cat.inEgg,w.crate.out.length],[84,1,1]);
 await w.checkpointActiveCreature({continuing:true});await Promise.all(writes);
 assert.equal((await store.readCreatureProfiles()).integers.get(key),fear);
 for(let tick=0;tick<400&&cat.sliders[7].value>=fear;tick++)step();
 const departureFear=cat.sliders[7].value;
 assert.ok(departureFear<fear);assert.equal(cat.sm.state,84);
 w.checkpointActiveCreature();await Promise.all(writes);
 const reopened=await openOddballzStorage({indexedDB});
 try{
  const rows=(await reopened.readCreatureProfiles()).integers;
  assert.equal(rows.get(key),departureFear);assert.deepEqual(visit(rows),visit(initial));
 }
 finally{reopened.close();}
 // A shelved egg and a newly selected, still-unhatched visit to the same
 // slot must not claim the live sliders left over from the former visit.
 const slot=oddballzCrateRects(w.crate,w.place).slots[w.shell.eggSlot];
 pointer.moveTo(egg.middle.x,egg.middle.y);pointer.rightDown();step();assert.equal(egg.held,1);
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();pointer.rightUp();step();
 const noCheckpoint=()=>{
  const count=writes.length;
  w.checkpointActiveCreature({continuing:true});w.checkpointActiveCreature();
  assert.equal(writes.length,count);
 };
 assert.equal(egg.holder,w.shelf);noCheckpoint();
 pointer.leftDown();step();assert.deepEqual([egg.code,egg.held,cat.sm.state],['LP',1,84]);noCheckpoint();
});

test('stock Lips keeps its hatched age when the page closes while its loose egg is forming',originalWalret,async t=>{
 const {indexedDB}=memoryOrigin(),store=await openOddballzStorage({indexedDB}),writes=[];
 t.after(()=>store.close());
 const {w,step}=await hatchFloorEggLips(t,scene=>{
  scene.writeCreatureProfile=delta=>{const saved=store.writeCreatureProfile(delta);writes.push(saved);return saved;};
 });
 const {cat,egg}=w;
 for(let tick=0;tick<800&&!(cat.sm.state===82&&cat.inEgg);tick++)step();
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.inEgg,cat.out,cat.code,egg.holder,w.crate.out.length],[28,82,1,1,'LP',null,1]);
 assert.ok(w.brain.history.some(row=>row[1]===170&&row[2]===100),'the stock fear response formed the egg on the floor');
 const age=cat.sliders[14].value,key=w.shell.eggTray+'/'+w.shell.eggSlot+'/20';
 assert.ok(age>0);
 await Promise.all(writes);
 assert.equal((await store.readCreatureProfiles()).integers.has(key),false,'the normal local 84 save has not run yet');
 for(const options of [{continuing:true},undefined]){
  const before=writes.length;
  w.checkpointActiveCreature(options);
  assert.equal(writes.length,before+1,'the selected, still-forming egg owns the hatch profile');
  await writes.at(-1);
  const reopened=await openOddballzStorage({indexedDB});
  try{
   const saved=await reopened.readCreatureProfiles();
   assert.equal(saved.integers.get(key),age);
   assert.deepEqual(saved.learned.get('LP').events,w.brain.events);
  }finally{reopened.close();}
 }
});

test('a previously frightened Jester flees after the player carries and releases it on the floor',originalWalret,async()=>{
 const {w,pointer,step}=await hatchFirstRetailEgg('JESTER','JE',1,scene=>{
  const rdb=readFileSync(new URL('eggs/JESTER/odx/text/JE.rdb',tree));
  const selected=readOddballzSpeciesBrain(rdb,scene.brainDefaults);
  assert.ok(selected);scene.eggBrainTables=new Map([['JE',{RDB:selected}]]);
  const {tray,slot}=scene.eggs[0],prefix=tray+'/'+(slot-1)+'/';
  // A same-day prior visit saved Fear (profile 13) with the native date words.
  scene.creatureProfiles={integers:new Map([[13,86],...stockVisitDateRows()].map(([id,value])=>[prefix+id,value])),
   learned:new Map(),paint:new Map()};
 });
 const {cat}=w;assert.ok(cat.fear>=50);
 const point=oddballzCreatureBallPoint(cat,36);
 pointer.moveTo(point.x,point.y);pointer.rightDown();step();
 assert.deepEqual([cat.sm.state,cat.held,w.held],[0x23,1,1]);
 pointer.moveTo(point.x+12,point.y-9);step();step();
 assert.equal(oddballzCreatureBallPoint(cat,36).x,pointer.x);
 assert.equal(w.crate.funnel,0);
 pointer.rightUp();step();step();
 assert.deepEqual([cat.held,w.held,cat.inEgg,w.crate.out.length],[0,0,0,1]);
 for(let i=0;i<120&&cat.sm.state===0x24;i++)step();
 assert.equal(cat.gs.state,17,'the completed floor-release action selects fear');
 const coat=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3,0,1],
  [1,2,3,4,5,6,7,8,9],0,(x,y)=>x>=0&&y>=0&&x<w.stage.width&&y<w.stage.height);
 assert.ok(coat,'the fleeing pose exposes an onstage coat point');
 const shelf=w.shelf.rect;
 assert.ok(cat.z!==-20000||cat.middle.x<shelf.left||cat.middle.x>shelf.right||cat.middle.y<shelf.top||cat.middle.y>shelf.bottom);
 const touch=bindStageTouch(w,pointer);
 touch('pointerdown',7,coat.x,coat.y);step();
 assert.deepEqual(Array.from(cat.gs.history.slice(0,2)),[6,17],'a free finger interrupts the visible fear activity');
 assert.equal(cat.field94f5,0,'1180:0000 clears the flight mode on exit');
 touch('pointerup',7,coat.x,coat.y);step();
 for(let tick=0;tick<900&&cat.gs.state===6;tick++)step();
 assert.notEqual(cat.gs.state,6,'petting finishes after the player lifts the finger');
 assert.deepEqual([w.shell.left[0],cat.held,cat.inEgg,cat.shown],[0,0,0,1]);
});

test('Select Tunes previews the authored Pop Box WAV through stock Walret and respects Play Sound Effects',originalWalret,async()=>{
 const filename='\\songs\\JB_TUNE1.WAV',wave=readFileSync(new URL('songs/JB_TUNE1.WAV',tree)),heard=[];
 const {w}=await hatchFirstRetailEgg('WALRET','WA',1,scene=>{
  scene.popBoxTunes=[filename];
  scene.createShelfSound=rng=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,bytes:new Map(),
   eggWaves:new Map([['WA',stockTraySound('WA').waves]]),popBoxSongs:new Map([[filename,wave]])},
   {running:true,playWave(bytes,flags){heard.push({bytes,flags});return 1;}},rng,()=>100);
 });
 assert.ok(w.cat.sound.table);
 const chooser=w.openPopBoxTuneSelection(),sound=w.cat.sound,d=sound.requestDefaults,admission=[];
 const admit=sound.admit;sound.admit=(request,shell)=>{admission.push({...request});return admit(request,shell);};
 heard.length=0;
 w.shell.field432=0;chooser.preview(filename);
 assert.deepEqual(heard.map(call=>[call.bytes===null,call.flags]),[[true,0]],'mute still stops the previous sound');
 heard.length=0;w.shell.field432=1;chooser.preview(filename);
 assert.deepEqual(heard.map(call=>[call.bytes===null,call.flags]),[[true,0],[false,7]]);
 assert.deepEqual(Buffer.from(heard[1].bytes),wave);
 assert.deepEqual(admission,[0,1].map(()=>({loop:d.field3a,pan:d.field3c,pitch:d.field40,volume:d.field44,
  id:0,filename,filenameFlag:92})));
});

test('picking up the playing Pop Box interrupts stock Walret’s song response',originalWalret,async()=>{
 const songs=new Map([1,2,3,4].map(i=>{
  const name='JB_TUNE'+i+'.WAV';return ['\\songs\\'+name,readFileSync(new URL('songs/'+name,tree))];
 }));
 const {w,step,pointer}=await hatchFirstRetailEgg('WALRET','WA',1,scene=>{
  useRetailWalretBrain(scene);scene.popBoxTunes=[...songs.keys()];
  scene.createShelfSound=rng=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,bytes:new Map(),
   eggWaves:new Map([['WA',stockTraySound('WA').waves]]),popBoxSongs:songs},{running:true,playWave:()=>1},rng,()=>100);
 });
 const {cat,jack:box}=w,choices=[];
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 pointer.moveTo(box.middle.x,box.middle.y);step();pointer.leftDown();step();assert.equal(box.held,1);
 for(let attempt=0;attempt<5;attempt++){
  pointer.moveTo(570,320);step();step();pointer.leftUp();step();
  assert.equal(box.held,0);
  for(let i=0;i<4&&cat.responsePacket[1]!==117;i++)step();
  choices.push([cat.responsePacket[1],cat.field9273,cat.gs.state,cat.sm.state]);
  pointer.moveTo(box.middle.x,box.middle.y);step();
  const singing=cat.gs.state===26&&cat.sm.state===79&&cat.responsePacket[1]===117&&cat.field9273===250;
  const start=cat.heard.length;
  pointer.leftDown();step();
  assert.equal(box.held,1);
  const stopped=cat.heard.slice(start).some(([op,id])=>op==='event'&&id===118);
  if(singing&&stopped){
   if(cat.gs.state===26)step();
   const history=[...cat.gs.history];
   assert.notEqual(cat.gs.state,26);
   const origin=history.indexOf(26);
   assert.ok(origin>0&&history[origin-1]===5,JSON.stringify({history,choices}));
   assert.ok(w.brain.history.some(record=>record[1]===118),'the stock Brain received the stop event');
   return;
  }
 }
 assert.fail('Walret Pop Box decisions '+JSON.stringify(choices));
});

for(const listen of [false,true])test(listen?'installed Jester sings an original voice sample after the player releases the Pop Box':
 'installed Jester hears the loose Pop Box song and selects a response from its authored retail Brain',originalWalret,async t=>{
 const read=path=>readFileSync(new URL(path,tree));
 const songs=new Map([1,2,3,4].map(i=>{
  const name='JB_TUNE'+i+'.WAV';return ['\\songs\\'+name,read('songs/'+name)];
 }));
 const heardTunes=[],voices=[],eggWaves=new Map(stockTraySound('JE').waves);
 for(const stem of ['JE_EGOT1','JE_SING1','JE_SING2','JE_SING3','JE_SING4','JE_SING5'])
  eggWaves.set(stem,read('eggs/JESTER/odd/sounds/'+stem+'.wav'));
 const {indexedDB}=memoryOrigin(),hatch=hatchAtStageRate(t);
 const prepare=scene=>{
  const selected=readOddballzSpeciesBrain(read('eggs/JESTER/odx/text/JE.rdb'),scene.brainDefaults);
  assert.ok(selected);scene.eggBrainTables=new Map([['JE',{RDB:selected}]]);
  scene.popBoxTunes=[...songs.keys()];
  scene.createShelfSound=rng=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,bytes:new Map(),
   eggWaves:new Map([['JE',eggWaves]]),popBoxSongs:songs},{running:true,playWave(bytes){
    if(bytes){
     for(const [name,pcm] of songs)if(pcm.equals(bytes))heardTunes.push(name);
     for(const [name,pcm] of eggWaves)if(name.startsWith('JE_SING')&&pcm.equals(bytes))voices.push(name);
    }
    return 1;
   }},rng,()=>100);
 };
 async function visit(work){
  const services={},writes=[];
  const close=await bindOddballzCreatureProfiles(services,{openStorage:()=>openOddballzStorage({indexedDB}),onFailure:assert.fail});
  try{
   const game=await hatch('JESTER','JE',1,scene=>{
    Object.assign(scene,services);prepare(scene);
     scene.deferAmbientGestures=true;
    scene.writeCreatureProfile=delta=>{
     const write=services.writeCreatureProfile(delta);writes.push(write);return write;
    };
   });
   work(game);
  }finally{try{await Promise.all(writes);}finally{close();}}
 }
 if(listen){
  await visit(game=>{
   startJesterPopBoxSong(game,heardTunes);
   const {cat}=game.w,heard=voices.length;
   for(let tick=0;tick<180&&cat.gs.state===29&&voices.length===heard;tick++)game.step();
   assert.ok(voices.length>heard,JSON.stringify({state:cat.gs.state,local:cat.sm.state,action:cat.being.sprite.current,cues:cat.being.sprite.cues}));
  });
  return;
 }
 await visit(game=>{
  const row=startJesterPopBoxSong(game,heardTunes);
  rewardJesterPopBoxSong(game,row);
  returnHatchedCatToFunnel(game);
  assert.equal(game.w.egg.holder,game.w.shelf);
 });
 await visit(({w})=>{
  assert.deepEqual([w.cat.code,w.cat.shown,w.cat.inEgg],['JE',1,0]);
  const bank=w.brain.events,row=new DataView(bank.buffer,bank.byteOffset+117*20,20);
  assert.deepEqual([row.getInt16(2,true),row.getInt16(4,true),row.getInt16(8,true),row.getInt16(10,true)],[250,50,251,75]);
  assert.notEqual(w.cat.field9295,251,'the prior song cannot receive the new visit’s reward');
 });
});

function startJesterPopBoxSong({w,pointer,step},heardTunes){
 const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+117*20,20);
 assert.deepEqual(Array.from({length:10},(_,i)=>row.getInt16(i*2,true)),[80,250,50,100,251,50,100,-1,0,100]);
 const box=w.jack,at=w.cat.heard.length;
 pointer.moveTo(box.middle.x,box.middle.y);step();pointer.leftDown();step();
 assert.deepEqual([box.holder,box.held],[null,1]);
 pointer.moveTo(570,320);step();step();pointer.leftUp();step();
 assert.deepEqual([box.held,box.field7fc7],[0,1]);
 assert.equal(heardTunes.at(-1),w.shell.popBoxTunes[box.field7fcb].filename);
 const events=w.cat.heard.slice(at).filter(([verb])=>verb==='event').map(([,id])=>id);
 assert.ok(events.includes(109)&&events.includes(117),'Pop Box events '+events.join(','));
 for(let tick=0;tick<8&&!w.brain.history.some(record=>record[1]===117);tick++)step();
 const choice=w.brain.history.find(record=>record[1]===117);
 assert.equal(choice?.[2],251,'Brain history '+JSON.stringify(w.brain.history));
 const {cat}=w;
 assert.deepEqual(cat.responsePacket.slice(0,6),[20,117,251,-1,-1,80]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field94b3],[29,86,20]);
 assert.deepEqual(cat.learningPacket.slice(0,3),[20,117,251]);
 return row;
}
function rewardJesterPopBoxSong({w,pointer,step},row){
 const {cat,jack:box}=w;
 const before=row.getInt16(10,true),other=row.getInt16(4,true);
 const coat=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3,0,1],[1,2,3,4,5,6,7,8,9],0,
  (x,y)=>x>=0&&y>=0&&x<w.stage.width&&y<w.stage.height&&
   [w.shelf,box].every(({rect})=>x<rect.left||x>=rect.right||y<rect.top||y>=rect.bottom));
 assert.ok(coat,'the singing Jester exposes coat clear of the Shelf and Pop Box');
 const touch=bindStageTouch(w,pointer);touch('pointerdown',8,coat.x,coat.y);step();
 assert.deepEqual([...cat.gs.history.slice(0,2)],[6,29]);
 assert.deepEqual([row.getInt16(4,true),row.getInt16(10,true),cat.field9295],[other,before+25,-1]);
 touch('pointerup',8,coat.x,coat.y);step();
 assert.deepEqual([w.shell.left[0],box.held,cat.held,cat.shown],[0,0,0,1]);
}

test('stock Lips responds to a player switching off the playpen light',originalWalret,async t=>{
 const {w,pointer,step}=await hatchAtStageRate(t)('LIPS','LP',1,scene=>{
  scene.deferAmbientGestures=true;
  const bank=readFileSync(new URL('eggs/LIPS/odx/text/LP.rdb',tree));
  scene.eggBrainTables=new Map([['LP',{RDB:readOddballzSpeciesBrain(bank,scene.brainDefaults)}]]);
 });
 const {cat}=w,light=w.resolveSprite(26);
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+162*20,20);
 assert.deepEqual([2,8,14].map(offset=>row.getInt16(offset,true)),[226,90,182]);
 const toggle=()=>{
  pointer.moveTo(light.middle.x,light.middle.y);step();
  pointer.leftDown();step();pointer.leftUp();step();
 };
 const choices=[];
 for(let press=0;press<4;press++){
  toggle();assert.equal(w.lightsOn,false);
  for(let tick=0;tick<4&&cat.responsePacket[1]!==162;tick++)step();
  choices.push(cat.responsePacket.slice(0,3));
  if(cat.responsePacket[1]===162&&cat.responsePacket[2]===226)break;
  toggle();assert.equal(w.lightsOn,true);
  for(let tick=0;tick<5;tick++)step();
 }
 assert.deepEqual(choices[0],[26,162,182]);
 assert.deepEqual(choices.at(-1),[26,162,226],JSON.stringify(choices));
 assert.deepEqual([cat.gs.state,cat.targetType],[15,26]);
});

test('stock Quadrapus consults its original darkness response after 2520 updates with the light off',originalWalret,async t=>{
 const {w,pointer,step}=await hatchAtStageRate(t)('QUADRPUS','QP',1,scene=>{
  const bytes=readFileSync(new URL('eggs/QUADRPUS/odx/text/QP.rdb',tree));
  scene.eggBrainTables=new Map([['QP',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {cat,brain}=w,light=w.resolveSprite(26);
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 const row=new DataView(brain.events.buffer,brain.events.byteOffset+164*20,20);
 const responses=[251,243,192];
 assert.deepEqual([2,8,14].map(offset=>row.getInt16(offset,true)),responses);
 const selected=[],choose=brain.chooseEvent;
 brain.chooseEvent=event=>{
  const packet=choose(event);
  if(event===164)selected.push([light.field7f75,packet[2],packet[5]]);
  return packet;
 };
 const darkEvents=()=>cat.heard.filter(([kind,id])=>kind==='event'&&id===164).length;

 pointer.moveTo(light.middle.x,light.middle.y);step();pointer.leftDown();step();
 assert.deepEqual([w.lightsOn,light.field7f73,light.field7f75],[false,0,0]);
 pointer.leftUp();pointer.moveTo(240,100);
 for(let tick=1;tick<2520;tick++){
  if(tick%800===0)pointer.moveTo(240+tick/8,100);
  step();
 }
 assert.deepEqual([w.lightsOn,light.field7f75,darkEvents()],[false,2519,0]);
 // 1150:799e tests the incremented dark time. 1150:79d2 pushes 0xa4
 // before Cat's event receiver (+234), enabling the stock QP.RDB row.
 step();
 assert.deepEqual([w.lightsOn,light.field7f75,darkEvents()],[false,2520,1]);
 assert.equal(selected.length,1);
 assert.equal(selected[0][0],2520);
 assert.ok(responses.includes(selected[0][1]),JSON.stringify(selected));
 assert.equal(selected[0][2],50);
 step();assert.equal(darkEvents(),1);
});

test('stock Lips reacts when the player relights the playpen after more than 28 dark ticks',originalWalret,async t=>{
 const {w,pointer,step}=await hatchAtStageRate(t)('LIPS','LP',1,scene=>{
  scene.deferAmbientGestures=true;
  const bytes=readFileSync(new URL('eggs/LIPS/odx/text/LP.rdb',tree));
  scene.eggBrainTables=new Map([['LP',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {cat}=w,light=w.resolveSprite(26),choices=[];
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 assert.ok(w.retail);
 const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+161*20,20);
 assert.deepEqual([2,8,14].map(offset=>row.getInt16(offset,true)),[189,212,283]);
 const trace=cat.being.sprite.trace=[];
 let entry=null;
 const advance=()=>{
  const before=[...cat.gs.history],local=cat.field9455?30:28,from=trace.length;
  step();
  if(!entry&&cat.learningPacket?.[1]===161&&cat.learningPacket[2]===212&&cat.gs.state===8){
   entry={before,after:[...cat.gs.history],local,from};
  }
 };
 const click=()=>{
  pointer.moveTo(light.middle.x,light.middle.y);advance();pointer.leftDown();advance();pointer.leftUp();advance();
 };
 for(let visit=0;visit<5&&!entry;visit++){
  click();assert.equal(w.lightsOn,false);
  for(let tick=0;tick<32;tick++)advance();
  assert.ok(!w.lightsOn&&light.field7f75>28);
  const start=cat.heard.length;
  click();assert.equal(w.lightsOn,true);
  for(let tick=0;tick<3&&!entry&&cat.responsePacket[1]!==161;tick++)advance();
  const events=cat.heard.slice(start).filter(([op])=>op==='event').map(([,id])=>id);
  assert.ok(events.includes(161)&&!events.includes(163),JSON.stringify(events));
  choices.push(cat.responsePacket.slice(0,3));
 }
 assert.ok(entry,JSON.stringify(choices));
 assert.deepEqual(cat.learningPacket.slice(0,3),[26,161,212]);
 assert.ok(w.brain.history.some(packet=>packet[1]===161&&packet[2]===212));
 assert.deepEqual(entry.after,[8,...entry.before.slice(0,-1)]);
 assert.equal(cat.gs.state,8);
 assert.ok(cat.sm.history.includes(entry.local));
 assert.ok(trace.slice(entry.from).some(([verb,action])=>verb==='play'&&action===(entry.local===28?179:213)));
});

test('stock Lips in a dark room with a loose Pop Box wakes and chooses to play with a Grub the hand lets go on the floor',originalWalret,async t=>{
 const records=JSON.parse(readFileSync(new URL('index.json',tree))).creatures;
 const {w,pointer,step}=await hatchAtStageRate(t)('LIPS','LP',1,scene=>{
  scene.eggs[0].name=records.find(row=>row.code==='LP').name;
  const bank=readFileSync(new URL('eggs/LIPS/odx/text/LP.rdb',tree));
  scene.eggBrainTables=new Map([['LP',{RDB:readOddballzSpeciesBrain(bank,scene.brainDefaults)}]]);
  scene.popBoxTunes=[1,2,3,4].map(i=>'\\songs\\JB_TUNE'+i+'.WAV');
 },otherRetailTrayEggs(records,'LP')),{cat,jack}=w,light=w.resolveSprite(26);
 assert.equal(cat.awakeTimes[1],2);
 pointer.moveTo(jack.middle.x,jack.middle.y);step();pointer.leftDown();step();
 assert.equal(jack.held,1);
 pointer.moveTo(cat.middle.x+80,cat.middle.y);step();step();pointer.leftUp();step();
 assert.equal(jack.holder,null);assert.equal(jack.held,0);
 pointer.moveTo(light.middle.x,light.middle.y);pointer.leftDown();step();
 assert.equal(w.lightsOn,false);
 let scheduled=cat.field920f===280&&cat.sliders[1].value===100;
 pointer.leftUp();step();pointer.moveTo(1240,20);
 for(let tick=0;tick<40&&!scheduled;tick++){step();scheduled=cat.field920f===280&&cat.sliders[1].value===100;}
 assert.ok(scheduled,'the dark calendar pass woke Lips: Energy '+cat.sliders[1].value);
 // Directed. The earlier form waited for the first Grub to leave the Jar with no hand on it. A hidden Grub
 // presents itself only through 1100:002f, and once any egg is out of the crate (1150:2fe3) that routine stops on
 // rand()%101 < 99 before its four other gates: at most 1% of a Grub's 20-update checks. That was a rare visit.
 // Here the hand takes a Grub from the Jar and lets it go on the floor, 200 or more from Lips, and the Cat's own
 // poll (10e0:2669) reacts to it. Its play arm is the one under test and is directed two ways, both named:
 // - sliders. Not afraid (Fear under 50), no approach (sliders 2 and 3 under 50), no inspection (slider 5 under
 //   50), no seeking (Liveliness 10 or more), play (sliders 2 or 3 under 50, Liveliness under 50).
 // - every draw of the release updates is 50: each predicate's 10% fallback is declined and its 90% roll taken,
 //   and global 15 does not chase the loose Grub instead (1170:0043, global 16 when rand()%101 < slider 1 / 3).
 // - which Grub the Jar gives. The Jar draws it on the press (1150:772a, rand()%3+9) and type 9 has Lips's poison
 //   flavor (7), which plays without a choice. Every draw of the take's two updates is 50: 50%3+9 is type 11,
 //   flavor 5.
 for(const [slider,value] of [[0,30],[2,30],[3,30],[5,30],[7,30]])cat.sliders[slider].setValue(value);
 const draw=w.random.next;w.random.next=()=>50;
 let grub;
 try{grub=takeTrainingGrub({w,pointer,step});}finally{w.random.next=draw;}
 assert.equal(grub.type,11);
 const x=cat.middle.x<w.stage.width/2?cat.middle.x+320:cat.middle.x-320,y=Math.max(120,Math.min(w.stage.height-120,cat.middle.y));
 pointer.moveTo(x,y);step();step();step();
 assert.notEqual(grub.field7f71,cat.field9225,'the offered Grub is not the poison flavor, which plays without a choice');
 assert.ok(Math.hypot(cat.middle.x-grub.middle.x,cat.middle.y-grub.middle.y)>=200,'the Grub is let go away from Lips');
 const playing=()=>cat.gs.state===15&&cat.targetType===grub.type;
 w.random.next=()=>50;
 try{
  pointer.leftUp();
  for(let tick=0;tick<6&&!playing();tick++)step();
 }finally{w.random.next=draw;}
 assert.deepEqual([grub.held,w.held],[0,0]);
 assert.ok(playing(),'Lips chose to play with the released Grub: '+JSON.stringify({globals:[...cat.gs.history],
  locals:[...cat.sm.history],target:cat.targetType,reacted:cat.field917f,size:cat.baseSize,grub:grub.behavior.state}));
 assert.equal(cat.field94b5,grub.type);
 assert.equal(jack.holder,null);assert.equal(w.lightsOn,false);
});

test('hatched Lips reaches its stock Grub Jar action from a directed attack arrival and the player retrieves a Grub',originalWalret,async t=>{
 const {w,step,pointer}=await hatchAtStageRate(t)('LIPS','LP',1);
 const {cat}=w,{sprite,body}=cat.being,jar=w.resolveSprite(15);
 // Reproduce the knock-off flag written by a successful Shelf swat, then
 // stage the last contact of local 25. The native dispatcher owns local 13.
 jar.field7e3b=1;step();assert.equal(jar.holder===null,true);
 cat.targetType=15;setOddballzGlobal(w,1);clearOddballzScript(sprite,2,body);
 cat.sm.state=cat.sm.next=25;
 Object.assign(cat,{field94b5:15,field94b1:0,field94b9:1,field94a1:0,field93e7:0});
 const {width,height}=cat.baseSize,r=body.targetRectangle(width,height,3);
 moveOddballzSprite(jar,(r.left+r.right)>>1,(r.top+r.bottom)>>1,w.stage);
 Object.assign(sprite,{targetSprite:jar,targetWidth:width,targetHeight:height,targetDivisor:3});
 const actions=sprite.trace=[];
 for(let tick=0;tick<200&&!cat.sm.history.includes(13);tick++)step();
 assert.ok(cat.sm.history.includes(13),JSON.stringify({locals:[...cat.sm.history],global:cat.gs.state}));
 assert.ok(actions.some(([verb,id])=>verb==='play'&&(id===586||id===605)));
 pointer.moveTo(jar.middle.x,jar.middle.y);pointer.leftDown();step();
 const held=w.foodOwners.filter(owner=>owner.held).map(owner=>owner.type);
 assert.ok(held.length===1&&held[0]>=9&&held[0]<=11,JSON.stringify(held));
 assert.equal(jar.holder===w.shelf,true);pointer.leftUp();step();
});

test('stock Modvark walks to the shelved Pop Box and strikes the shelf at its authored swat cue',originalWalret,async()=>{
 const {w,step}=await hatchFirstRetailEgg('MODVARK','AE',5,scene=>{
  scene.deferAmbientGestures=true;
  scene.popBoxTunes=[1,2,3,4].map(i=>'\\songs\\JB_TUNE'+i+'.WAV');
 }),{cat,jack}=w;
 assert.equal(jack.holder,w.shelf);
 let walking=false,swatting=false;
 for(let i=0;i<3000;i++){
  step();
  if(swatting&&w.shelf.field7e39&&cat.targetType===20){
   assert.equal(jack.holder,w.shelf);
   return;
  }
  if(cat.gs.state!==15||cat.targetType!==20)continue;
  if(cat.sm.state===25){
   walking=true;
   assert.equal(cat.field94b5,20);
  }
  if(walking&&cat.sm.state===54)swatting=true;
 }
 assert.fail('Modvark did not strike the shelved Pop Box; walked='+walking+', swatting='+swatting);
});

test('stock Zott approaches the shelved Atomic Ball and strikes the ball the hand throws',originalWalret,async t=>{
 const {w,pointer,step}=await hatchAtStageRate(t)('ZOTT','AN',1),{cat,magnet}=w;
 assert.equal(cat.field9221,18);
 const options=w.openToyOptions();options.preview(105,1);options.accept();
 pointer.moveTo(magnet.middle.x,magnet.middle.y);step();pointer.leftDown();step();
 assert.equal(magnet.held,1);
 pointer.moveTo(760,440);step();step();pointer.leftUp();step();
 assert.equal(magnet.holder,null);
 // Zott's OddLove is Jester, a download: in the retail crate too it misses its partner 210 updates after the
 // hatch (10c0:28a9, event 172) and answers 244. That is another behaviour; its count is put back to zero here,
 // a full 0xd20 updates away.
 cat.oddLoveTicks=0;
 // The released Gravitron still pushes Zott once (10c0:28a9: the push counter passes 40 and a 50% roll queues
 // event 84, which answers 220, global 34) and Zott runs from it. That push comes some 40 updates after the
 // release, so play is entered only once it has been heard and the flight is over; a wait on the state alone
 // entered play before the push on one run and after it on another.
 const pushed=()=>cat.heard.some(([kind,id])=>kind==='event'&&id===84);
 for(let tick=0;tick<400&&!pushed();tick++)step();
 assert.ok(pushed(),'the released Gravitron pushed Zott');
 for(let tick=0;tick<1200&&[28,34,17,18,26].includes(cat.gs.state);tick++)step();
 assert.ok(![28,34,17,18,26].includes(cat.gs.state),'the flight from the Gravitron ended: '+[...cat.gs.history]);
 // Directed. An untouched room reaches play with the shelved Atomic Ball only through local 14's look list, on
 // a minority of visits; the earlier form also pinned the navigation search that happened to precede it. The
 // ball is made the target and global 15 entered as 10e8:2be8 does for any shelved toy. Every draw of that entry
 // (1170:0043) is 100: no excited prelude. A shelved toy is never chased, so the entry walks (local 24).
 const play=()=>{
  const draw=w.random.next;w.random.next=()=>100;
  try{cat.targetType=19;setOddballzGlobal(w,15);}finally{w.random.next=draw;}
  assert.deepEqual([cat.gs.state,cat.targetType,cat.field94b5],[15,19,19]);
 };
 // The answers that lead to play clear the interrupted script first (1110:1e34 case c6). Without that, local 24
 // first plays out whatever the flight from the Gravitron left queued, for more than 200 updates.
 clearOddballzScript(cat.being.sprite,2,cat.being.body);
 play();
 for(let tick=0;tick<600&&cat.sm.state!==25;tick++)step();
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType],[15,25,19],JSON.stringify({globals:[...cat.gs.history],
  locals:[...cat.sm.history],action:cat.being.sprite.action,packet:cat.responsePacket}));
 assert.equal(w.resolveSprite(19).holder,w.shelf);assert.equal(magnet.holder,null);
 assert.equal(magnet.held,0);assert.equal(w.shell.magnetOnlyWhenHeld,true);
 const ball=w.atomicBall,start=cat.heard.length;
 pointer.moveTo(ball.middle.x,ball.middle.y);step();pointer.leftDown();step();
 assert.equal(ball.held,1);assert.equal(ball.holder,null);
 // Release near Zott, keeping the horizontal delta under the native event-103 threshold.
 const direction=cat.middle.x<w.stage.width/2?1:-1;
 const x=cat.middle.x+direction*80,y=cat.middle.y;
 pointer.moveTo(x,y);step();step();
 pointer.moveTo(x-direction*12,y);pointer.leftUp();step();
 assert.equal(ball.held,0);assert.ok(ball.speed>0&&ball.speed<=50);
 assert.ok(cat.heard.slice(start).some(([kind,id])=>kind==='event'&&id===102));
 // Play that ends before any hit (two swats out of reach of the rolling ball, 1170:05c0) is entered again. For the
 // loose ball the same draws of 100 also decline the chase (global 16 when rand()%101 < slider 1 / 3).
 let entries=1;
 for(let tick=0;tick<1200;tick++){
  if((cat.gs.state!==15||cat.targetType!==19)&&ball.holder===null&&!ball.held&&entries<5){play();entries++;}
  const striking=cat.gs.state===15&&cat.sm.state===54&&cat.targetType===19;
  step();
  // 1170:06cc sets the loose target's +7e39 only on an in-range strike.
  if(striking&&ball.field7e39){
   // +184 receives the swat vector; each authored reach exceeds the fast-drop threshold.
   assert.ok(ball.speed>50);assert.equal(ball.fraction.x,0);
   assert.equal(ball.holder,null);assert.equal(ball.held,0);
   return;
  }
 }
 assert.fail('Zott did not strike the thrown ball: '+JSON.stringify({entries,globals:[...cat.gs.history],
  locals:[...cat.sm.history],target:cat.targetType,packet:cat.responsePacket}));
});

// The end of the swat, which the test above carried as its last part through four forms. After a hit the room
// of that test is busy (the loose Gravitron, the chase drawn by the swat's own redirect, an attack), and the end
// could be reached there only by entering play again and again. It is checked here in a room with nothing else
// loose. Directed: the hand drops the Atomic Ball beside Zott; the ball is made the target and global 15 entered
// as 10e0:38fa does, every draw of that entry (1170:0043) at 100 (no prelude, no chase); Energy is 10, so the
// swat count of 1170:05c0 (slider 1 / 20) is passed by the first swat, a 50% roll enters local 55, and 1170:14cd
// leaves for idle when 10b8:0000 declines. 10 and not 0: under 5 the calendar pass queues the tired event 166.
test('stock Zott at low Energy ends its swat of the loose Atomic Ball and returns to idle',originalWalret,async t=>{
 const {w,pointer,step}=await hatchAtStageRate(t)('ZOTT','AN',1),{cat}=w,ball=w.atomicBall;
 // Zott misses Jester in the retail crate too (event 172, 210 updates after the hatch); that count is put back.
 cat.oddLoveTicks=0;
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 assert.notEqual(cat.gs.state,28,'the first-hatch state ended');
 pointer.moveTo(ball.middle.x,ball.middle.y);step();pointer.leftDown();step();
 assert.equal(ball.held,1);
 const direction=cat.middle.x<w.stage.width/2?1:-1,x=cat.middle.x+direction*80,y=cat.middle.y;
 pointer.moveTo(x,y);step();step();
 pointer.moveTo(x-direction*12,y);pointer.leftUp();step();
 assert.deepEqual([ball.held,ball.holder],[0,null]);
 pointer.moveTo(direction>0?40:w.stage.width-40,40);step();step();step();
 // AN.lnz makes Zott's Energy a square wave (slider mode 4): its next update publishes 100 again, and a value set
 // once lasted for the entry only (one visit ended this test at Energy 100, in the chase). Directed: the wave's
 // update is suspended and Energy put back to 10 on every slider pass for the rest of the test.
 const energy=cat.sliders[1];
 assert.equal(energy.mode,4);
 t.mock.method(energy,'update',function(){if(this.value!==10){this.previous=this.value;this.value=10;}});
 energy.setValue(10);
 clearOddballzScript(cat.being.sprite,2,cat.being.body);
 const draw=w.random.next;w.random.next=()=>100;
 try{cat.targetType=19;setOddballzGlobal(w,15);}finally{w.random.next=draw;}
 assert.deepEqual([cat.gs.state,cat.targetType,cat.field94b5],[15,19,19]);
 const locals=new Set();
 let tick=0;
 for(;tick<1500&&cat.gs.state===15;tick++){locals.add(cat.sm.state);step();}
 const seen=JSON.stringify({ticks:tick,locals:[...locals],globals:[...cat.gs.history],recent:[...cat.sm.history],
  energy:cat.sliders[1].value,target:cat.targetType,packet:cat.responsePacket});
 assert.notEqual(cat.gs.state,15,'play ended: '+seen);
 assert.ok(locals.has(25)&&locals.has(54),'Zott walked to the ball and swatted: '+seen);
 assert.ok([...locals].every(local=>[24,25,54,55].includes(local)),seen);
 // Global 15 enters idle only from local 55 (1170:14cd) for a loose toy. Idle's chooser can enter its own choice
 // on the same update (rest, at this Energy), so idle is read from the history.
 const globals=[...cat.gs.history],left=globals.indexOf(15);
 assert.ok(left>0&&globals[left-1]===5,'the swat left for idle: '+seen);
 assert.equal(ball.holder,null);assert.equal(ball.held,0);assert.equal(cat.attachedType,0);
});

test('captured Gravitron is swallowed by stock Walret and its authored cue selects Brain response 219 on the next stage tick',originalWalret,async()=>{
 const resolve=await loadStockOddballzTransformResolver();
 const {w,step}=hatchModernWalret(1,true,resolve,null,({w,pointer,step})=>{
  const magnet=w.magnet;pointer.moveTo(magnet.middle.x,magnet.middle.y);step();pointer.leftDown();step();
  assert.equal(magnet.held,1);
  pointer.moveTo(250,120);step();step();pointer.leftUp();step();assert.equal(magnet.holder,null);
 });
 const {cat,magnet,brain}=w,{sprite,body}=cat.being;
 // Captured-target checkpoint at local 7 entry. The original local selects
 // and advances its own stock SCP actions from here, including the bite cue.
 for(let i=0;i<20&&(sprite.cues&21);i++)step();
 assert.equal(sprite.cues&21,0,'the preceding hatch action has cleared its mouth cues');
 clearOddballzScript(sprite,2,body);
 cat.targetType=18;cat.gs.state=cat.gs.next=1;cat.sm.state=cat.sm.next=7;
 const heard=cat.heard.length;
 stepOddballzEatingTarget(w,1,0,assert.fail);
 assert.equal(cat.attachedType,18);
 let hidden=false,biteCue=false;
 for(let i=0;i<320&&!cat.events.includes(83);i++){
  const previous=sprite.cues;
  step();
  if(!hidden&&(previous&1)&&magnet.holder===cat&&magnet.shown===0)hidden=true;
  if(cat.events.includes(83))biteCue=(previous&16)!==0;
 }
 assert.ok(hidden,'the mouth animation hid the Magnet before the response');
 assert.ok(cat.events.includes(83),'the stock script issued its bite cue');
 assert.ok(biteCue,'local 7 consumed the previous frame’s authored cue 4');
 assert.ok(cat.heard.slice(heard).some(row=>row[0]==='event'&&row[1]===83));
 assert.ok(brain.recent.some(([id,detail])=>id===83&&detail===-1));
 step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[18,83,219]);
 assert.deepEqual(cat.learningPacket.slice(0,3),[18,83,219]);
 assert.ok(brain.history.some(row=>row[1]===83&&row[2]===219));
 assert.ok(cat.gs.history.includes(33),'the accepted response entered swallowed-Magnet behavior');
 if(cat.gs.state===33){
  for(let i=0;i<600&&cat.gs.state===33;i++)step();
 }
 assert.notEqual(cat.gs.state,33,'Walret left the swallowed-Magnet behavior');
});

test('releasing a held BigMetalBall beside stock Walret dispatches its retail learned response',originalWalret,async()=>{
 const resolve=await loadStockOddballzTransformResolver();
 const {w,pointer,step}=hatchModernWalret(1,true,resolve,null,({w,pointer,step})=>{
  assert.equal(typeof w.processCatEvents,'function');
  assert.equal(w.cat.inEgg,1);
  const ball=w.bigMetalBall;
  pointer.moveTo(ball.middle.x,ball.middle.y);step();pointer.leftDown();step();
  assert.equal(ball.held,1);
  pointer.moveTo(300,100);step();
 });
 const {cat,bigMetalBall:ball}=w;
 assert.equal(ball.held,1);assert.equal(cat.gs.state,9);
 // The original drop adds 20 to Y. Rest the hand a tick before releasing
 // so the release produces event 70 and no throw impulse.
 pointer.moveTo(cat.middle.x-180,cat.middle.y-20);step();step();
 const start=cat.heard.length;
 pointer.leftUp();step();
 const events=cat.heard.slice(start).filter(row=>row[0]==='event').map(row=>row[1]);
 assert.ok(events.includes(70),JSON.stringify(events));
 const [source,event,response]=cat.responsePacket;
 assert.deepEqual([source,event],[17,70]);
 const globalByResponse=new Map([[189,26],[215,18]]);
 assert.ok(globalByResponse.has(response));
 assert.equal(cat.gs.state,globalByResponse.get(response));
 if(response===189){
  assert.equal(cat.sm.state,79);
  assert.ok(cat.being.sprite.history.includes(0x2c4));
 }
 assert.deepEqual(cat.learningPacket.slice(0,3),[17,70,response]);
});

// Local 79 for response 92 (1110:2b10 case 5c) gives each attached eye its own
// rand()%101<50 roll, so one visit in four ejects neither. The drop itself is
// checked on every visit; the first visit whose roll frees an eye is returned.
async function ejectStockWalretEye(prepareScene=null){
 const resolve=await loadStockOddballzTransformResolver(),visits=[];
 for(let seed=1;seed<=12;seed++){
  const {w,pointer,step}=hatchModernWalret(seed,true,resolve,prepareScene,({w,pointer,step})=>{
   const ball=w.bigMetalBall;pointer.moveTo(ball.middle.x,ball.middle.y);step();pointer.leftDown();step();
   assert.equal(ball.held,1);pointer.moveTo(300,100);step();
  });
  const {cat,bigMetalBall:ball}=w,eyes=[12,13].map(type=>w.resolveSprite(type));
  const x=cat.middle.x,y=cat.middle.y-45;
  pointer.moveTo(x,y);step();step();
  const start=cat.heard.length,attached=eyes.map(eye=>eye.sm.state);
  pointer.leftUp();step();
  const events=cat.heard.slice(start).filter(row=>row[0]==='event').map(row=>row[1]);
  const geometry=JSON.stringify({seed,events,cat:cat.rect,ball:ball.middle,pointer:[x,y]});
  assert.ok(events.includes(74),geometry);assert.ok(!events.includes(70),geometry);
  assert.deepEqual(cat.responsePacket.slice(0,3),[17,74,92],geometry);
  assert.deepEqual([cat.gs.state,cat.sm.state],[26,79]);assert.ok(cat.being.sprite.history.includes(1019));
  assert.ok(cat.timedEmotions.includes(96));assert.equal(cat.being.model.extraFuzz[0],5);
  assert.deepEqual(attached,[1,1],'both eyes were attached before the drop');
  const loose=eyes.filter(eye=>eye.shown&&eye.holder===null);
  visits.push({seed,eyes:eyes.map(eye=>[eye.type,eye.shown,eye.holder?.type??null,eye.behavior.state,eye.sm.state])});
  if(loose.length)return {w,pointer,step,loose};
 }
 assert.fail('no visit ejected an eye: '+JSON.stringify(visits));
}
test('stock Walret recovers a loose eye without the player carrying it back',originalWalret,async()=>{
 const {w,step,loose}=await ejectStockWalretEye(),eye=loose[0];
 const seen=new Set();
 for(let tick=0;tick<900&&eye.shown;tick++){
  seen.add([eye.behavior.state,eye.sm.state,eye.field8239].join('/'));step();
 }
 assert.equal(eye.shown,0,JSON.stringify({seen:[...seen],timer:eye.field823d,eye:eye.middle,cat:w.cat.middle}));
 assert.equal(eye.holder===w.resolveSprite(3),true);
});
test('holding an ejected stock Walret eye plays its authored dangling voice before the hand releases it',originalWalret,async()=>{
 const retail=['GR_IDLE1','GR_IDLE2','GR_IDLE3','GR_IDLE4','GR_IDLE5','GR_IDLE6','GR_FEAR2'];
 const {bundle,hashes}=stockSharedWaveBundle([...retail,'EY_IDLE4','EY_IDLE5','EY_IDLE6'],
  ['EY_IDLE1','EY_IDLE2','EY_IDLE3','GR_IDL10','GR_IDL11','GR_IDL12']);
 const resources=await loadOddballzShelfWaves(bundle),expected=[...retail,'EY_IDLE3'].map(stem=>hashes.get(stem));
 resources.eggWaves=new Map([['WA',stockTraySound('WA').waves]]);
 let eye,clock=100;
 const heard=[];
 const {w,pointer,step,loose}=await ejectStockWalretEye(scene=>{
  scene.createShelfSound=rng=>createOddballzShelfSound(resources,{get running(){return !!eye;},playWave(bytes,flags){
   if(bytes&&eye){const hash=createHash('sha256').update(bytes).digest('hex');
    if(expected.includes(hash))heard.push({hash,flags,id:eye.soundRequest.id,held:eye.held});
   }
   return 1;
  }},rng,()=>clock);
 });
 eye=w.list.findLast(owner=>loose.includes(owner));
 pointer.moveTo(eye.middle.x,eye.middle.y);pointer.leftDown();step();
 assert.deepEqual([eye.held,eye.field8235,eye.sm.state],[1,5,6]);
 for(let i=0;i<300&&!heard.length;i++){clock+=ODDBALLZ_UPDATE_MS;step();}
 assert.ok(heard.length,'holding the eye never played an available eye voice');
 const {id,hash,flags,held}=heard[0];
 assert.ok(id>=169&&id<=176);assert.deepEqual([hash,flags,held],[expected[id-169],7,1]);
 pointer.moveTo(w.cat.middle.x,w.cat.middle.y);step();
 pointer.leftUp();step();
 assert.deepEqual([eye.held,eye.shown,eye.holder===w.resolveSprite(3)],[0,0,true]);
});
test('dropping the held Seismo-Ball directly onto stock Walret selects its hit response and squashes its coat',originalWalret,async()=>{
 const {w,pointer,step,loose}=await ejectStockWalretEye(),{cat}=w;
 // Food +f0 uses its inclusive rectangle. Click the frontmost eye if both
 // cover the same point, then carry it back over Walret's current face.
 const eye=w.list.findLast(owner=>loose.includes(owner));
 pointer.moveTo(eye.middle.x,eye.middle.y);pointer.leftDown();step();
 assert.deepEqual([eye.held,eye.field8235,eye.sm.state],[1,5,6]);
 pointer.moveTo(cat.middle.x,cat.middle.y);step();
 pointer.leftUp();step();
 assert.deepEqual([eye.held,eye.holder,eye.shown,eye.behavior.state,eye.sm.state],[0,w.resolveSprite(3),0,1,1]);
 assert.equal(eye.soundRequest.id,67);
 assert.equal(w.shapePercentages[eye.type===12?70:72],0);
});

test('transformed Walret reaches the shelved LightSwitch, swats it and keeps playing on public stage ticks',originalWalret,()=>{
 const {w,step}=hatchModernWalret(),cat=w.cat,light=w.resolveSprite(26),sprite=cat.being.sprite;
 installWalretForms(w);w.applySelectedCatTransformation(9227);cat.field920f=0;cat.sliders[11].setValue(10);
 const states=new Set();let struck=false;
 for(let tick=0;tick<600&&w.lightsOn;tick++){
  step();
  states.add(cat.gs.state+'/'+cat.sm.state);
  if(!w.lightsOn)struck=Boolean(sprite.cues&32);
 }
 assert.ok(struck,JSON.stringify({states:[...states],cat:cat.middle,target:light.middle,
  action:sprite.action,gait:cat.field94bd,swat:cat.field949d,passes:cat.field93e7}));
 assert.ok(states.has('15/25')&&states.has('15/54'));
 assert.deepEqual([light.field7f73,light.soundRequest.id],[0,65]);
 const updates=w.updates,frames=sprite.updates;
 for(let tick=0;tick<8;tick++)step();
 assert.equal(w.updates,updates+8);assert.ok(sprite.updates>=frames+8);assert.equal(cat.shown,1);
});

test('transformed Walret with a due play check walks toward the registered LightSwitch on the next script tick',originalWalret,()=>{
 const {w,step}=hatchModernWalret(),cat=w.cat,{sprite,body}=cat.being,switchOwner=w.resolveSprite(26);
 assert.equal(cat.field9227,100,'WA.lnz [Clumsiness]');
 assert.equal(cat.field9221,22,'WA.lnz [Favorite Toy] overrides the MASTER LightSwitch with Fire');
 assert.deepEqual([cat.field9223,cat.being.model.alignToFoodOffset],[5,[13,30]],'WA.lnz food preferences after hatch');
 assert.deepEqual(Array.from(cat.farminatorSwitches),[51,13,8,28,51]);
 assert.ok(switchOwner.holder===w.shelf);
 // The hatch and Shelf are public. The transformation and due timer are the
 // preconditions for the periodic selector 26 (10e0:0fb9). Its real state
 // handlers choose the target, queue targetSprite4 and select the WA.SCP gait.
 cat.field920d=0;cat.field920f=0;cat.sliders[11].setValue(10);
 sprite.trace=[];
 for(let i=0;i<220&&sprite.targetSprite!==switchOwner;i++)step();
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType],[15,25,26]);
 assert.ok(sprite.targetSprite===switchOwner,'walking retained the stage owner');
 const width=Math.trunc(cat.baseSize.width*3/2),height=Math.trunc(cat.baseSize.height*3/2);
 assert.ok(sprite.trace.some(([event,verb,id,x,y,d])=>event==='verb'&&verb==='targetSprite4'&&id===26&&x===width&&y===height&&d===3));
 assert.deepEqual([sprite.targetWidth,sprite.targetHeight,sprite.targetDivisor],[width,height,3]);
 const {x,y}=switchOwner.middle;
 const aim=body.aimAtTarget;
 let aimed=false;
 body.aimAtTarget=point=>{
  assert.deepEqual(point,{x,y});
  const being=cat.being,rect=being.publishedRect,pose=being.poseOf(body.state),at=3*being.model.keyBalls.nose;
  const dx=(pose.positions[at]+rect.left-pose.bounds.left-x)<<16>>16;
  const dy=(pose.positions[at+1]+rect.top-pose.bounds.top-y)<<16>>16;
  assert.ok(dx||dy,'the shelved switch is beyond the nose');
  let expected=Math.trunc(Math.atan2(dy,dx)*256/6.28318530717959)+64;
  if(expected>128)expected-=256;
  aim(point);
  assert.deepEqual([sprite.fudgers[0].mode,sprite.fudgers[0].target],[1,expected]);
  aimed=true;
 };
 const answer=stepOddballzScript(sprite,body);
 assert.ok(aimed);assert.equal(answer&2,0,'the distant shelved switch is outside the projected head rectangle');
 assert.ok(sprite.targetSprite===switchOwner);
});

test('retail hatching the Starter Kit Walret posts the demo egg warning on emergence',originalWalret,async()=>{
 const {w,step}=hatchModernWalret(1,false,null,scene=>{
  scene.eggs.find(egg=>egg.code==='WA').demoEggOnly=true;
  const bytes=readFileSync(new URL('eggs/WALRET/odd/text/WA.sdb',tree));
  scene.eggBrainTables=new Map([['WA',{SDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 },({w})=>assert.notEqual(w.shell.field4,19,'the loose egg does not issue the warning before emergence'));
 assert.deepEqual([w.cat.code,w.cat.shown,w.shell.field4],['WA',1,19]);
 const {bindOddballzDemoEgg}=await import('../../web/oddballz/app.js'),nodes=new Map();
 const doc={createElement:()=>({}),getElementById(id){
  if(!nodes.has(id))nodes.set(id,Object.assign(new EventTarget(),{focus(){},replaceChildren(...children){this.children=children;},
   show(){this.open=true;},close(){this.open=false;}}));
  return nodes.get(id);
 }};
 const path='dialogs/618 Demo Egg Only.json',key='program/dialogs/618';
 const entry=JSON.parse(readFileSync(new URL('program/module.json',tree))).entries.find(row=>row.file===path);
 const dispatch=await bindOddballzDemoEgg(doc,w,{manifest:{files:{[key]:{source:{module:'program',...entry}}}},
  file:()=>readFileSync(new URL('program/'+path,tree))});
 assert.equal(dispatch(),true);assert.equal(w.shell.field4,0);
 assert.equal(doc.getElementById('demo-egg-title').textContent,'Demo Egg Only');
 assert.equal(doc.getElementById('demo-egg-help').textContent,'Help');
 assert.equal(doc.getElementById('demo-egg-message').children.length,3);
 const ok=doc.getElementById('demo-egg-ok');assert.equal(ok.textContent,'OK');
 ok.dispatchEvent(new Event('click'));assert.equal(dispatch(),false);
 const visit=w.crate.out[0],updates=w.updates;
 step();assert.equal(w.crate.out[0],visit);assert.equal(w.updates,updates+1);
 assert.deepEqual([w.cat.code,w.cat.shown,w.cat.inEgg,w.shell.field4],['WA',1,0,0]);
});

test('modern Walret hatches with five ticking Food owners and returns through the funnel after right pickup',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret();
 assert.notEqual(w.shell.field4,19,'historical full-egg scenes without edition metadata remain quiet');
 const point=oddballzCreatureBallPoint(w.cat,36);pointer.moveTo(point.x,point.y);pointer.rightDown();step();
 assert.deepEqual([w.cat.sm.state,w.cat.held,w.held],[0x23,1,1]);
 const shelf=w.shelf.rect;pointer.moveTo(shelf.left+40,shelf.top-80);step();step();
 assert.equal(w.crate.funnel,1);
 pointer.rightUp();step();step();assert.deepEqual([w.cat.sm.state,w.cat.held,w.held],[0x25,0,0]);
 for(let i=0;i<120&&!w.cat.inEgg;i++)step();
 assert.deepEqual([w.cat.inEgg,w.cat.shown,w.crate.funnel],[1,0,0]);
 assert.deepEqual(w.crate.out,[]);assert.equal(w.egg.holder,w.shelf);
});

test('Egg Info follows the live Walret and preserves its age after the funnel without durable storage',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret();
 const strings=new Map(Object.entries(JSON.parse(readFileSync(new URL('program/strings.json',tree),'utf8'))).map(([id,text])=>[Number(id),text]));
 const info={trayCount:2,entries:[{code:'WA',name:'Walret',tray:1,slot:7,collected:true,description:'',defaultNotes:''}],
  welcome:{defaultNotes:''},collection:{defaultNotes:''},strings};
 assert.equal(w.scene.creatureProfiles,undefined);
 const selected=()=>{const out=w.crate.out[0];return createOddballzEggInfo(w,info,out?w.crate.eggs.find(e=>e.tray===out.tray&&e.slot===out.slot+1).code:null);};
 assert.equal(selected().page.age,strings.get(7101));
 const point=oddballzCreatureBallPoint(w.cat,36);pointer.moveTo(point.x,point.y);pointer.rightDown();step();
 pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();pointer.rightUp();step();step();
 for(let tick=0;tick<120&&w.crate.out.length;tick++)step();
 assert.deepEqual(w.crate.out,[]);assert.equal(w.catProfile.readProfileInt(20,0,1,6),1);
 const book=selected();assert.equal(book.page.kind,'welcome');book.move(1,book.page);
 assert.equal(book.page.age,strings.get(7101));
});

test('Egg Info browsing from a hatched Walret reads an inactive Honker name and age from its own slot',originalWalret,()=>{
 const honker=originalEggScene('HONKER','HK').scene.eggs[0];
 const {w}=hatchModernWalret(1,false,null,scene=>{
  scene.eggs.push(honker);
  scene.creatureProfiles={integers:new Map([['1/0/20',60]]),eggNames:new Map([['1/0','Holly'],['1/6','Wally']])};
 });
 const entries=w.crate.eggs.map(e=>({...e,name:e.code==='HK'?'Honker':'Walret',collected:true,description:'',defaultNotes:''}))
  .sort((a,b)=>a.slot-b.slot);
 const info={entries,trayCount:2,welcome:{defaultNotes:''},collection:{defaultNotes:''},
  strings:new Map([[7101,'Just Hatched'],[7104,'Young Adult']])};
 assert.deepEqual(w.crate.out,[{tray:1,slot:6}]);
 const book=createOddballzEggInfo(w,info,'WA');
 assert.deepEqual([book.page.name,book.page.age,book.page.breed],['Wally','Just Hatched','Walret']);
 book.move(-1,book.page);
 assert.deepEqual([book.page.name,book.page.age,book.page.breed],['Holly','Young Adult','Honker']);
 book.move(1,book.page);
 assert.deepEqual([book.page.name,book.page.age],['Wally','Just Hatched']);
});

test('a stock Walret first return offers naming only for an unnamed first-time slot',originalWalret,()=>{
 for(const [name,first,offer] of [['',1,true],['Wally',1,false],['',0,false]]){
  const writes=[];
  const {w,pointer,step}=hatchModernWalret(1,false,null,scene=>{
   scene.eggNameAvailable=true;
   scene.creatureProfiles={integers:new Map([['1/6/99',first]]),eggNames:new Map([['1/6',name]])};
   scene.writeCreatureProfile=delta=>writes.push(delta);
  });
  assert.notEqual(w.shell.field4,16);assert.equal(w.cat.justHatched,1);
  const p=oddballzCreatureBallPoint(w.cat,36);pointer.moveTo(p.x,p.y);pointer.rightDown();step();
  pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();pointer.rightUp();step();step();
  for(let tick=0;tick<120&&w.crate.out.length;tick++)step();
  assert.deepEqual(w.crate.out,[]);assert.equal(w.cat.justHatched,0);
  assert.equal(w.shell.field4===16,offer);
  if(offer)assert.deepEqual([w.shell.field20c,w.shell.field20e],[0,6]);
  assert.equal(w.catProfile.readProfileInt(99,1,1,6),0);
  assert.equal(writes.filter(delta=>delta.values?.some(([key])=>key===99)).length,first);
 }
});

test('an unnamed stock Walret keeps its one-time naming prompt consumed after a failed first-return write and departure',originalWalret,async()=>{
 const {indexedDB}=memoryOrigin(),observer=await openOddballzStorage({indexedDB});
 const firstTime=profiles=>profiles.integers.get('1/6/99')??1;
 try{
  for(const first of [true,false]){
   const win=new EventTarget(),services={},writes=[],attempts=[],failures=[];
   let game;
   const retire=await bindOddballzCreatureProfiles(services,{win,
    checkpoint:options=>game.w.checkpointActiveCreature(options),
    onFailure:key=>failures.push(key),
    async openStorage(){
     const storage=await openOddballzStorage({indexedDB});
     return {...storage,writeCreatureProfile(delta){
      if(delta.values?.some(([id,value])=>id===99&&value===0)){
       attempts.push([delta.tray,delta.slot]);
       if(first&&attempts.length===1)return Promise.reject(Error('first-return write failed'));
      }
      const write=storage.writeCreatureProfile(delta);writes.push(write);return write;
     }};
    }});
   try{
    game=hatchModernWalret(1,false,null,scene=>Object.assign(scene,services,{eggNameAvailable:true}));
    const {w,pointer,step}=game,point=oddballzCreatureBallPoint(w.cat,36);
    pointer.moveTo(point.x,point.y);pointer.rightDown();step();assert.equal(w.cat.held,1);
    pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();pointer.rightUp();step();
    for(let tick=0;tick<180&&w.crate.out.length;tick++)step();
    assert.deepEqual(w.crate.out,[]);
    assert.equal(w.shell.field4===16,first);
    if(first)assert.deepEqual([w.shell.field20c,w.shell.field20e],[0,6]);
    await Promise.all(writes);
    assert.deepEqual(failures,first?['oddballz.profileSaveFailed']:[]);
    assert.equal(firstTime(await observer.readCreatureProfiles()),first?1:0);
    win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:false}));
    await Promise.all(writes);
    const profile=await observer.readCreatureProfiles();
    assert.equal(firstTime(profile),0);assert.ok(!profile.eggNames?.has('1/6'));
    assert.deepEqual(attempts,first?[[1,6],[1,6]]:[]);
   }finally{retire();}
  }
 }finally{observer.close();}
});

test('the playpen window title follows tray pickup, a committed name edit and return',originalWalret,async()=>{
 const {bindOddballzPlaypenTitle}=await import('../../web/oddballz/app.js');
 let saveFails=true;
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>{
  scene.eggs[0].name=scene.creatures.get('WA').name;
  scene.creatureProfiles={eggNames:new Map()};
  scene.writeEggInfo=async()=>{if(saveFails)throw Error('write failed');};
 });
 const doc={title:'Oddballz'};
 bindOddballzPlaypenTitle(doc,w);
 const strings=JSON.parse(readFileSync(new URL('program/strings.json',tree)));
 assert.equal(doc.title,strings[7802]);
 const touch=bindStageTouch(w,pointer),egg=w.scene.eggs[0];
 step();step();w.publishShelfContents();
 const slot=w.shelf.contents.slots[12+egg.slot],x=(slot.left+slot.right)>>1,y=(slot.top+slot.bottom)>>1;
 touch('pointerdown',1,x,y);step();
 assert.deepEqual([w.egg.held,w.egg.code],[1,'WA']);
 assert.equal(doc.title,strings[7801].replace('%s',egg.name));
 const info=createOddballzEggInfo(w,{entries:[{...egg,collected:true,defaultNotes:'',description:''}],
  trayCount:2,welcome:{},collection:{},strings:new Map()},'WA');
 const nickname='Wally $&';
 await assert.rejects(info.accept({name:nickname,notes:''}),/write failed/);
 assert.equal(doc.title,strings[7801].replace('%s',egg.name));
 saveFails=false;
 await info.accept({name:nickname,notes:''});
 assert.equal(doc.title,strings[7800].replace('%s',()=>nickname).replace('%s',()=>egg.name));
 touch('pointermove',1,500,360);step();step();
 touch('pointermove',1,x,y);step();step();touch('pointerup',1,x,y);step();
 assert.deepEqual([w.egg.held,w.crate.out.length,doc.title],[0,0,strings[7802]]);
});

test('fresh stock playpen applies the opening-day hunger decision before its first egg is selected',originalWalret,()=>{
 function start(day){
  const {w}=modernEggWorld('WALRET','WA',1,false,null,[],null,()=>new Date(2026,10,day,12,5));
  assert.deepEqual([w.shell.eggTray,w.shell.eggSlot,w.shelf.field7f73,w.cat.gs.state,w.cat.inEgg],[-1,-1,1,28,1]);
  return {values:w.cat.sliders.map(slider=>slider.value),rng:w.random.state};
 }
 const early=start(2),away=start(3);
 assert.equal(early.values[1],100);
 assert.deepEqual([away.values[0],away.values[1],away.values[8]],[early.values[0],Math.max(50,early.values[0]),0]);
 assert.notEqual(away.rng,early.rng);
});

test('a stock egg recalled after midnight uses the opening date until the playpen reopens',originalWalret,async()=>{
 const {indexedDB}=memoryOrigin();
 let day=18;
 async function visit(openAgain){
  const store=await openOddballzStorage({indexedDB}),profiles=await store.readCreatureProfiles(),writes=[];
  try{
   const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>{
    scene.creatureProfiles=profiles;
    scene.writeCreatureProfile=delta=>{const save=store.writeCreatureProfile(delta);writes.push(save);return save;};
   },()=>new Date(2026,10,day,day===18?23:0,5));
   function hatch(age){
    const slot=oddballzCrateRects(w.crate,w.place).slots[6];
    pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();pointer.leftDown();step();
    assert.deepEqual([w.egg.code,w.egg.held],['WA',1]);
    pointer.moveTo(500,360);step();step();pointer.leftUp();step();
    for(let i=0;i<500&&w.cat.inEgg;i++)step();
    assert.deepEqual([w.cat.code,w.cat.inEgg,w.cat.shown,w.cat.age],['WA',0,1,age]);
   }
   hatch(openAgain?7:1);
   if(!openAgain){
    const p=oddballzCreatureBallPoint(w.cat,36);
    pointer.moveTo(p.x,p.y);pointer.rightDown();step();assert.equal(w.cat.held,1);
    pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();pointer.rightUp();step();
    for(let i=0;i<180&&w.crate.out.length;i++)step();
    assert.deepEqual(w.crate.out,[]);w.publishShelfContents();
    day=19;hatch(1);
   }
   w.checkpointActiveCreature();await Promise.all(writes);
   const rows=(await store.readCreatureProfiles()).integers;
   assert.deepEqual([20,55,56,57].map(id=>rows.get('1/6/'+id)),[openAgain?7:1,openAgain?19:18,11,126]);
  }finally{try{await Promise.all(writes);}finally{store.close();}}
 }
 await visit(false);await visit(true);
});

test('returning a named Walret egg unhatched on the next day preserves its last played visit',originalWalret,async()=>{
 const {indexedDB}=memoryOrigin();
 const savedVisit=profiles=>[profiles.eggNames.get('1/6'),...[20,55,56,57,99].map(id=>profiles.integers.get('1/6/'+id))];
 async function visit(recall){
  const store=await openOddballzStorage({indexedDB}),writes=[];
  try{
   const profiles=await store.readCreatureProfiles();
   const prepare=scene=>{
    scene.eggNameAvailable=true;scene.creatureProfiles=profiles;
    scene.writeCreatureProfile=delta=>{const pending=store.writeCreatureProfile(delta);writes.push(pending);return pending;};
   };
   if(!recall){
    const {w,pointer,step}=hatchModernWalret(1,false,null,prepare,null,()=>new Date(2026,10,18,12,5));
    const point=oddballzCreatureBallPoint(w.cat,36);
    pointer.moveTo(point.x,point.y);pointer.rightDown();step();
    pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();pointer.rightUp();step();
    for(let tick=0;tick<180&&w.crate.out.length;tick++)step();
    assert.deepEqual([w.crate.out,w.shell.field4,w.shell.field20c,w.shell.field20e],[[],16,0,6]);
    await Promise.all(writes);
    await store.writeEggInfo({tray:1,slot:6,name:'Wally'});
   }else{
    assert.deepEqual(savedVisit(profiles),['Wally',1,18,11,126,0]);
    const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],prepare,()=>new Date(2026,10,19,12,5));
    const slot=oddballzCrateRects(w.crate,w.place).slots[6];
    pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();pointer.leftDown();step();
    assert.deepEqual([w.egg.code,w.egg.held,w.shell.eggTray,w.shell.eggSlot],['WA',1,1,6]);
    pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();
    assert.equal(w.crate.funnel,1);pointer.leftUp();step();
    assert.equal(w.egg.falling,1);
    for(let tick=0;tick<180&&w.crate.out.length;tick++){
     assert.equal(w.cat.sm.state,84);step();
    }
    assert.deepEqual([w.crate.out,w.cat.sm.state,w.cat.shown,w.egg.holder,w.crate.funnel],[[],84,0,w.shelf,0]);
    assert.notEqual(w.shell.field4,16);w.checkpointActiveCreature();
    await Promise.all(writes);
   }
  }finally{store.close();}
 }
 await visit(false);await visit(true);
 const reopened=await openOddballzStorage({indexedDB});
 try{assert.deepEqual(savedVisit(await reopened.readCreatureProfiles()),['Wally',1,18,11,126,0]);}
 finally{reopened.close();}
});

function bindStageTouch(w,pointer,win=new EventTarget(),surface=new EventTarget()){
 const bounds={left:12,top:24,width:w.stage.width/2,height:w.stage.height/2};
 const canvas=Object.assign(surface,{dataset:{},getBoundingClientRect:()=>bounds});
 bindOddballzPlaypenPointer({canvas,win,playpen:{world:w,pointer}});
 return (type,id,x,y)=>{
  const event=Object.assign(new Event(type,{cancelable:true}),{pointerId:id,pointerType:'touch',
   clientX:bounds.left+x/2,clientY:bounds.top+y/2});
  Object.defineProperty(event,'timeStamp',{value:1000+ODDBALLZ_UPDATE_MS*w.updates});
  canvas.dispatchEvent(event);
 };
}

test('dropping the stock Walret egg and tapping next tray between updates leaves the egg on the floor and turns the tray',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>{
  const {tray,slot}=scene.eggs.find(egg=>egg.code==='WA'),key=tray+'/'+(slot-1)+'/';
  const rows=[[20,7],...stockVisitDateRows()];
  scene.creatureProfiles={integers:new Map(rows.map(([id,value])=>[key+id,value]))};
 });
 const touch=bindStageTouch(w,pointer);
 step();step();
 const slot=oddballzCrateRects(w.crate,w.place).slots[6];
 touch('pointerdown',1,(slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();
 touch('pointermove',1,500,360);step();step();
 assert.deepEqual([w.egg.code,w.egg.held,w.held],['WA',1,1]);
 const at={...w.egg.middle},button=w.shelf.contents.buttons[11];
 const x=(button.left+button.right)>>1,y=(button.top+button.bottom)>>1;
 touch('pointerup',1,500,360);touch('pointerdown',2,x,y);touch('pointerup',2,x,y);
 step();
 assert.deepEqual([w.egg.held,w.held,w.crate.tray],[0,0,1]);assert.equal(w.egg.holder,null);
 assert.deepEqual(w.egg.middle,at);
 step();assert.equal(w.shelf.pressedButton,11);
 step();assert.equal(w.crate.tray,2);assert.deepEqual(w.crate.out,[{tray:1,slot:6}]);
 assert.deepEqual(w.egg.middle,at);
 // 10d8:0626 loads the floor egg’s original slot even while the Shelf displays another tray.
 for(let tick=0;tick<500&&w.cat.inEgg;tick++)step();
 assert.deepEqual([w.cat.code,w.cat.inEgg,w.cat.shown,w.cat.age],['WA',0,1,7]);
 assert.deepEqual([w.crate.tray,w.shell.eggTray,w.shell.eggSlot,w.crate.out],[2,1,6,[{tray:1,slot:6}]]);
});

test('a hardware right click on the tray preserves the preceding finger drop of Walret on the floor',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA'),canvas=new EventTarget(),win=new EventTarget();
 const touch=bindStageTouch(w,pointer,win,canvas);
 step();step();
 const slot=oddballzCrateRects(w.crate,w.place).slots[6],x=(slot.left+slot.right)>>1,y=(slot.top+slot.bottom)>>1;
 touch('pointerdown',1,x,y);step();touch('pointermove',1,500,360);step();step();
 assert.deepEqual([w.egg.held,w.held],[1,1]);
 touch('pointerup',1,500,360);
 const bounds=canvas.getBoundingClientRect(),click={clientX:bounds.left+x/2,clientY:bounds.top+y/2,button:2,detail:1};
 canvas.dispatchEvent(Object.assign(new Event('mousedown',{cancelable:true}),click,{buttons:2}));
 step();
 assert.deepEqual([w.shell.x[0],w.shell.y[0],w.shell.right[0],w.egg.held,w.egg.holder===null],[500,360,0,0,true]);
 assert.deepEqual(w.crate.out,[{tray:1,slot:6}]);
 step();assert.deepEqual([w.shell.x[0],w.shell.y[0],w.shell.right[0]],[x,y,1]);
 win.dispatchEvent(Object.assign(new Event('mouseup'),click,{buttons:0}));step();
 assert.deepEqual([w.shell.right[0],w.egg.code,w.egg.holder===null],[0,'WA',true]);
});

test('cancelling the first stock Walret drag drops its egg before a new finger touches the tray',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA'),touch=bindStageTouch(w,pointer);
 step();step();
 const slot=oddballzCrateRects(w.crate,w.place).slots[6],x=(slot.left+slot.right)>>1,y=(slot.top+slot.bottom)>>1;
 touch('pointerdown',1,x,y);step();
 touch('pointermove',1,500,360);step();step();
 assert.deepEqual([w.egg.held,w.held],[1,1]);
 touch('pointercancel',1,0,0);touch('pointerdown',2,x,y);step();
 assert.deepEqual([w.shell.x[0],w.shell.y[0],w.egg.held,w.held],[500,360,0,0]);
 assert.deepEqual(w.crate.out,[{tray:1,slot:6}]);
 assert.equal(w.egg.holder,null);
 step();assert.deepEqual([w.shell.x[0],w.shell.y[0],w.shell.left[0],w.egg.held],[x,y,1,0]);
 touch('pointerup',2,x,y);step();
});

test('a first touch drag starting in stock Walret’s tray samples the egg before the moving finger',originalWalret,()=>{
 for(const timing of ['sampled','completed','moving','mouse activity']){
  const {w,pointer,step}=modernEggWorld('WALRET','WA'),win=new EventTarget(),touch=bindStageTouch(w,pointer,win);
  step();step();
  const slot=oddballzCrateRects(w.crate,w.place).slots[6];
  touch('pointerdown',1,(slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);
  if(timing==='sampled')step();
  touch('pointermove',1,500,360);
  if(timing==='mouse activity'){
   for(const type of ['mousemove','mouseup'])win.dispatchEvent(Object.assign(new Event(type),{button:0,buttons:0,clientX:20,clientY:32}));
  }
  if(timing==='completed')touch('pointerup',1,500,360);
  step();
  if(timing==='completed'){assert.deepEqual(w.crate.out,[]);assert.equal(w.held,0);continue;}
  assert.deepEqual([w.egg.code,w.egg.held,w.crate.out],['WA',1,[{tray:1,slot:6}]],timing);
  step();assert.deepEqual([w.shell.x[0],w.shell.y[0]],[500,360]);
  touch('pointerup',1,500,360);step();assert.equal(w.egg.held,0);
 }
});

test('a touch starting in the stock tray gap keeps Walret home when the finger slips inside before a tick',originalWalret,()=>{
 for(const tickAfterDown of [true,false]){
  const {w,pointer,step}=modernEggWorld('WALRET','WA'),touch=bindStageTouch(w,pointer);
  step();step();
  const slots=oddballzCrateRects(w.crate,w.place).slots,slot=slots[6];
  const gap=slot.right+1,inside=slot.right-2,y=(slot.top+slot.bottom)>>1;
  assert.ok(gap<slots[7].left);
  assert.ok(oddballzOnCrate(w.crate,w.place,gap,y,w.shelf));
  touch('pointerdown',1,gap,y);
  if(tickAfterDown)step();
  touch('pointermove',1,inside,y);step();
  assert.deepEqual([w.crate.out,w.egg.held,w.egg.holder===w.shelf],[[],0,true],
   tickAfterDown?'press sampled in gap':'press and slip between updates');
  step();assert.deepEqual([w.shell.x[0],w.shell.y[0]],[inside,y]);
  touch('pointerup',1,inside,y);step();
  assert.deepEqual(w.crate.out,[]);
 }
});

test('a mouse click between nearby tray taps lets the next touch pick up the stock Walret egg',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA'),win=new EventTarget(),canvas=new EventTarget();
 const touch=bindStageTouch(w,pointer,win,canvas);
 step();step();
 const slot=oddballzCrateRects(w.crate,w.place).slots[6],y=(slot.top+slot.bottom)>>1;
 touch('pointerdown',1,slot.right+2,y);step();touch('pointerup',1,slot.right+2,y);step();
 assert.deepEqual(w.crate.out,[]);
 const click={button:0,detail:1,clientX:212,clientY:174};
 canvas.dispatchEvent(Object.assign(new Event('mousedown',{cancelable:true}),click,{buttons:1}));step();
 win.dispatchEvent(Object.assign(new Event('mouseup'),click,{buttons:0}));step();
 touch('pointerdown',2,slot.right-2,y);step();
 assert.deepEqual([w.shell.left[0],w.shell.leftDouble[0],w.egg.code,w.egg.held],[1,0,'WA',1]);
 assert.deepEqual(w.crate.out,[{tray:1,slot:6}]);
});

test('a quick tap just inside the stock Walret tray slot picks its egg despite a two-pixel finger wobble',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA'),touch=bindStageTouch(w,pointer);
 step();step();
 const slot=oddballzCrateRects(w.crate,w.place).slots[6],y=(slot.top+slot.bottom)>>1;
 // The public canvas is displayed at half the authored stage resolution.
 touch('pointerdown',1,slot.right-2,y);touch('pointerup',1,slot.right+2,y);
 step();
 assert.deepEqual([w.shell.left[0],w.shell.x[0],w.shell.y[0]],[1,slot.right-2,y]);
 assert.deepEqual([w.egg.code,w.egg.held,w.crate.out],['WA',1,[{tray:1,slot:6}]]);
 step();
 assert.deepEqual([w.shell.left[0],w.shell.x[0],w.egg.held],[0,slot.right+2,0]);
});

test('crossing the stock Shelf tab during the first egg drag does not activate the tab',originalWalret,()=>{
 for(const fromEgg of [true,false]){
  const {w,pointer,step}=modernEggWorld('WALRET','WA'),touch=bindStageTouch(w,pointer);
  step();step();
  const tab=w.shelf.contents.buttons[6],slot=oddballzCrateRects(w.crate,w.place).slots[6];
  const start=fromEgg?slot:tab,open=w.shelf.field7f73,offset=w.shelf.buttonFrameOffsets[6];
  touch('pointerdown',1,(start.left+start.right)>>1,(start.top+start.bottom)>>1);
  const x=fromEgg?(tab.left+tab.right)>>1:500,y=fromEgg?(tab.top+tab.bottom)>>1:360;
  touch('pointermove',1,x,y);step();
  assert.equal(w.egg.held,Number(fromEgg));assert.notEqual(w.shelf.pressedButton,6);
  touch('pointerup',1,x,y);step();
  assert.deepEqual([w.shelf.field7f73,w.shelf.buttonFrameOffsets[6]],[open,offset]);
 }
});

test('dismissing File over stock Walret’s egg leaves it in the tray until the next press',originalWalret,()=>{
 for(const pointerType of ['mouse','touch']){
  const {w,pointer,step}=modernEggWorld('WALRET','WA');step();step();
  const canvas=Object.assign(new EventTarget(),{dataset:{},focus(){},getBoundingClientRect:()=>({left:0,top:0,width:w.stage.width,height:w.stage.height})});
  // The page's bar is the shared one (bindOddballzMenubar): File is opened on it, as a press on its heading does.
  const nodes={'odd-file-exit':new EventTarget(),'oddballz-back':{click(){}},'oddballz-playpen':canvas};
  const listeners=[];
  const doc={getElementById:id=>nodes[id],addEventListener(type,fn,capture){if(type==='pointerdown')listeners.push({fn,capture});}};
  const bar=nodes['oddballz-menubar']=menuElement(doc,'NAV',{id:'oddballz-menubar',parentElement:{clientHeight:600}});bar.ownerDocument=menuDocument(doc);
  const menu={get open(){return oddballzMenuOpen(bar);}};
  const win=new EventTarget();bindOddballzMenubar(doc);bar.children[0].click();assert.equal(menu.open,true);
  bindOddballzPlaypenPointer({canvas,doc,win,playpen:{world:w,pointer}});
  const area=oddballzCrateRects(w.crate,w.place).slots[6],point={clientX:(area.left+area.right)>>1,clientY:(area.top+area.bottom)>>1,button:0,detail:1,pointerType,pointerId:1};
  const send=type=>Object.assign(new Event(type,{cancelable:true}),point);
  function press(){
   const down=send('pointerdown');
   const outside={type:down.type,target:canvas,preventDefault:()=>down.preventDefault(),stopPropagation(){this.stopped=true;}};
   for(const l of listeners)if(l.capture)l.fn(outside);
   if(!outside.stopped)canvas.dispatchEvent(down);
   for(const l of listeners)if(!l.capture&&!outside.stopped)l.fn(outside);
   if(pointerType==='mouse'&&!down.defaultPrevented)canvas.dispatchEvent(send('mousedown'));
  }
  press();step();assert.equal(menu.open,false);assert.deepEqual(w.crate.out,[],pointerType);
  canvas.dispatchEvent(send('pointerup'));win.dispatchEvent(send('mouseup'));step();
  press();step();assert.deepEqual([w.egg.code,w.egg.held],['WA',1],pointerType);
 }
});

test('returning by keyboard cannot take stock Walret with a mouse press left in another window',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA');step();step();
 const canvas=Object.assign(new EventTarget(),{dataset:{},getBoundingClientRect:()=>({left:0,top:0,width:w.stage.width,height:w.stage.height})});
 const win=new EventTarget();bindOddballzPlaypenPointer({canvas,win,playpen:{world:w,pointer}});
 const slot=oddballzCrateRects(w.crate,w.place).slots[6];
 const down=()=>canvas.dispatchEvent(Object.assign(new Event('mousedown',{cancelable:true}),{button:0,detail:1,clientX:(slot.left+slot.right)>>1,clientY:(slot.top+slot.bottom)>>1}));
 down();win.dispatchEvent(new Event('blur'));step();
 // The button was released in the other window. Keyboard focus emits no mousemove/buttons report.
 win.dispatchEvent(new Event('focus'));step();
 assert.deepEqual(w.crate.out,[]);assert.equal(w.egg.held,0);
 down();step();assert.deepEqual([w.egg.code,w.egg.held],['WA',1]);
});

test('right-grabbing outside stock Walret’s coat aligns its pickup ball under the moving mouse',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(),{cat}=w,b=cat.being;
 const canvas=Object.assign(new EventTarget(),{dataset:{},getBoundingClientRect:()=>({left:0,top:0,width:w.stage.width,height:w.stage.height})});
 const win=new EventTarget();bindOddballzPlaypenPointer({canvas,win,playpen:{world:w,pointer}});
 const mouse=(type,button,x,y)=>{
  const event=Object.assign(new Event(type,{cancelable:true}),{button,detail:1,clientX:x,clientY:y});
  (type==='mousedown'?canvas:win).dispatchEvent(event);
 };
 const corner=()=>{
  const p=oddballzCreatureBallPoint(b,36),size=Math.trunc(200*Math.fround(long(b.state,7)/b.model.scale));
  return {x:p.x-Math.trunc(size/2)+size,y:p.y-Math.trunc(size/2)};
 };
 let p=corner();
 mouse('mousedown',2,p.x+1,p.y);step();assert.deepEqual([w.shell.right[0],cat.held],[1,0]);
 mouse('mouseup',2,p.x+1,p.y);step();
 p=corner();mouse('mousedown',1,p.x,p.y);step();assert.deepEqual([w.shell.left[0],w.shell.right[0],cat.held],[0,0,0]);
 mouse('mouseup',1,p.x,p.y);step();

 p=corner();assert.equal(oddballzCreatureHitBall(b,p),-1,'the pickup corner hits no coat ball');
 mouse('mousedown',2,p.x,p.y);step();assert.deepEqual([cat.sm.state,cat.held,w.held],[0x23,1,1]);
 for(const [x,y] of [[510,325],[550,310]]){
  const halfDiameter=Math.trunc(((b.ballz.sizes[36]+b.model.sizeDiffs[36])*long(b.state,0x15)>>8)/2);
  assert.ok(halfDiameter>0);
  mouse('mousemove',2,x,y);step();
  assert.deepEqual(oddballzCreatureBallPoint(b,36),{x,y:y+halfDiameter});
 }
 assert.equal(w.crate.funnel,0);
 mouse('mouseup',2,550,310);step();assert.equal(cat.held,1,'the previous right sample still holds the creature');
 step();assert.deepEqual([cat.held,w.held,cat.inEgg],[0,0,0]);
 // Local 36 can finish its first script and enter the next activity in the same tick.
 const post=cat.sm.history.indexOf(0x24);
 assert.ok(post>=0&&cat.sm.history[post+1]===0x23,'the ordinary release went from dangling into post-dangling');
});

test('a right pickup interrupts stock Walret while it is rolling from Gravitron contact',originalWalret,async()=>{
 const {w,pointer,step}=hatchModernWalret(1,true,await loadStockOddballzTransformResolver(),scene=>{scene.deferAmbientGestures=true;});
 const {cat,magnet}=w;
 pointer.moveTo(magnet.middle.x,magnet.middle.y);step();pointer.leftDown();step();
 assert.equal(magnet.held,1);
 for(let tick=0;tick<4;tick++){pointer.moveTo(cat.middle.x,cat.middle.y);step();}
 pointer.leftUp();step();
 for(let tick=0;tick<25&&(cat.sm.state!==96||!cat.being.state[11]);tick++)step();
 assert.equal(cat.sm.state,96,JSON.stringify({cat:cat.middle,magnet:magnet.middle,polarity:magnet.field7f73,
  loose:w.list.filter(o=>o.holder===null).map(o=>o.type)}));
 const b=cat.being,p=oddballzCreatureBallPoint(b,36),roll=b.sprite.fudgers[1],tilt=b.sprite.fudgers[2];
 // 10d8:1788 publishes the previous roll before applying this tick's
 // acceleration and converting the updated physical angle into a signed WORD.
 const angleWord=radians=>Math.trunc(Math.atan2(Math.sin(radians),Math.cos(radians))*(-128/Math.PI));
 const published=angleWord(cat.angle-cat.field94e5),pending=angleWord(cat.angle);
 assert.ok(published!==0&&published!==pending&&Math.abs(pending)<=70,'a live roll is still changing within the dangling limits');
 assert.deepEqual([cat.gs.state,b.state[10],b.state[11],roll.value],[9,0,published,pending]);
 pointer.moveTo(p.x,p.y);pointer.rightDown();step();
 assert.deepEqual([cat.sm.state,cat.held],[0x23,1]);
 // The pickup (10e0:5b93) enters local 0x23 through 10c0:3b0e, which leaves
 // out 0x23, 0x24, 0x25 and 0x0b before it tests tilt and roll (decompiled.c
 // 48094-48096), and the dangling entry (10e0:5e5d) starts the swing without
 // an alignment. So a roll carried in from local 96 is not walked back to zero
 // over five frames here; this test expected that from before the port had
 // the exclusion.
 assert.deepEqual([roll.mode,roll.alignmentFrames,roll.alignmentValue,tilt.alignmentFrames],[0,0,0,0]);
 for(let tick=0;tick<5;tick++)step();
 assert.deepEqual([cat.sm.state,cat.held,roll.mode,tilt.mode],[0x23,1,0,0]);
 pointer.rightUp();step();step();
 assert.equal(cat.held,0);
});

async function beginStockQuadrapusWindowReaction(){
 const stage=await hatchFirstRetailEgg('QUADRPUS','QP',1,scene=>{
  const table=readFileSync(new URL('eggs/QUADRPUS/odx/text/QP.rdb',tree));
  scene.eggBrainTables=new Map([['QP',{RDB:readOddballzSpeciesBrain(table,scene.brainDefaults)}]]);
 });
 const {w,step}=stage,{cat}=w;
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 assert.notEqual(cat.gs.state,28);
 const idle=[cat.gs.state,cat.sm.state,w.random.state];
 w.event(1);processOddballzCatEvents(w);
 assert.deepEqual([cat.gs.state,cat.sm.state,w.random.state],idle,'stock event 1 alone has no eligible response');
 // Use the original selector's forced choice for one of the two authored responses.
 w.brain.forced=181;
 w.event(20);
 processOddballzCatEvents(w);
 assert.equal(w.brain.lastSelected,181);
 assert.equal(cat.gs.state,20);
 assert.ok([22,24,25].includes(cat.sm.state),String(cat.sm.state));
 return stage;
}

test('a hatched Quadrapus can act on its stock window-event response and resume play',originalWalret,async()=>{
 const {w,step}=await beginStockQuadrapusWindowReaction(),{cat}=w;
 for(let i=0;i<500&&cat.gs.state===20;i++)step();
 assert.notEqual(cat.gs.state,20,'the reaction finished on ordinary playpen updates');
 assert.equal(cat.shown,1);
});

test('a free coat stroke interrupts the stock Quadrapus window reaction',originalWalret,async()=>{
 const {w,pointer,step}=await beginStockQuadrapusWindowReaction(),{cat}=w;
 const point=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3],[1,2,3,4,5,6,7,8,9],0,
  (x,y)=>x>=0&&x<w.stage.width&&y>=0&&y<w.shelf.rect.top);
 assert.ok(point,'the window reaction leaves an exposed coat ball in the playpen');
 pointer.moveTo(point.x,point.y);pointer.leftDown();step();
 assert.deepEqual([...cat.gs.history.slice(0,2)],[6,20]);
 assert.deepEqual([cat.held,cat.shown,w.shell.left[0]],[0,1,1]);
 pointer.leftUp();step();assert.equal(w.held,0);
});

test('withdrawing held Quadrapus from the open funnel lets the player drop it back in the playpen',originalWalret,async()=>{
 const writes=[];
 const {w,pointer,step}=await hatchFirstRetailEgg('QUADRPUS','QP',1,scene=>{
  scene.writeCreatureProfile=delta=>writes.push(delta);
 });
 const {cat,crate,shelf}=w,egg=w.scene.eggs.find(e=>e.code==='QP'),selectedSlot={tray:egg.tray,slot:egg.slot-1};
 const before=writes.length,body=oddballzCreatureBallPoint(cat.being,36);
 pointer.moveTo(body.x,body.y);pointer.rightDown();step();
 assert.deepEqual([cat.sm.state,cat.held,crate.funnel],[0x23,1,0]);
 pointer.moveTo(shelf.rect.left+40,shelf.rect.top-80);step();step();
 assert.deepEqual([cat.sm.state,cat.held,crate.funnel],[0x23,1,1]);
 pointer.moveTo(500,360);step();step();
 assert.deepEqual([cat.sm.state,cat.held,crate.funnel],[0x23,1,0]);
 pointer.rightUp();step();step();
 const release=cat.sm.history.indexOf(0x24);
 assert.ok(release>=0&&cat.sm.history[release+1]===0x23,'ordinary post-dangling followed the hold');
 assert.deepEqual([cat.held,w.held,cat.inEgg,cat.shown],[0,0,0,1]);
 assert.deepEqual(crate.out,[selectedSlot]);assert.equal(writes.length,before);
});

for(const replaceFinger of [false,true])test(replaceFinger?
 'a replacement second finger waits for both right-up samples of stock Walret’s funnel release':
 'touch takes a stock egg from the tray and returns its hatched Walret with a two-finger drag',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>{scene.eggNameAvailable=true;}),touch=bindStageTouch(w,pointer);
 const entry=w.scene.eggs.find(e=>e.code==='WA'),slot=oddballzCrateRects(w.crate,w.place).slots[entry.slot-1];
 step();step();
 touch('pointerdown',1,(slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();
 assert.deepEqual([w.egg.code,w.egg.held],['WA',1]);
 touch('pointermove',1,500,360);step();step();touch('pointerup',1,500,360);step();
 for(let i=0;i<300&&w.cat.inEgg;i++)step();
 assert.deepEqual([w.cat.code,w.cat.inEgg,w.cat.shown],['WA',0,1]);
 const point=oddballzCreatureBallPoint(w.cat.being,36);
 touch('pointerdown',2,point.x,point.y);step();
 touch('pointerdown',3,point.x+20,point.y+20);step();step();
 assert.deepEqual([w.cat.sm.state,w.cat.held,w.held],[0x23,1,1]);
 const x=w.shelf.rect.left+40,y=w.shelf.rect.top-80;
 touch('pointermove',2,x,y);step();step();assert.equal(w.crate.funnel,1);
 touch('pointerup',3,point.x+20,point.y+20);
 touch('pointermove',2,500,360);
 if(replaceFinger){
  touch('pointerdown',4,560,380);touch('pointerup',4,560,380);
 }
 step();
 assert.deepEqual([w.shell.x[0],w.shell.y[0],...w.shell.right.slice(0,2)],[x,y,0,1],
  'the funnel receives the release even if the remaining finger has already left it');
 step();
 assert.deepEqual([w.shell.x[0],w.shell.y[0],...w.shell.right.slice(0,2),w.cat.held,w.cat.sm.state],
  [replaceFinger?x:500,replaceFinger?y:360,0,0,0,0x25]);
 if(replaceFinger){
  step();
  assert.deepEqual([w.shell.x[0],w.shell.y[0],...w.shell.right.slice(0,2),w.cat.held],[500,360,1,0,0],
   'the replacement tap reaches its own anchor after the carry ends');
 }
 for(let i=0;i<180&&!w.cat.inEgg;i++)step();
 assert.deepEqual([w.cat.inEgg,w.cat.shown,w.held,w.crate.out.length],[1,0,0,0]);
 assert.deepEqual([w.shell.field4,w.shell.field20c,w.shell.field20e],[16,0,6]);
 touch('pointerup',2,500,360);
 assert.equal(w.egg.holder,w.shelf);
});

test('two-finger funnel return lets the next tray slot hatch Dynaroo after a transformed Walret',originalWalret,()=>{
 const di=originalEggScene('DYNAROO','DI').scene;
 const writes=[],learned=new Map();
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,true,()=>null,di.eggs,scene=>{
  scene.creatureProfiles={learned};scene.writeCreatureProfile=d=>writes.push(d);
 });
 w.scene.creatures.set('DI',di.creatures.get('DI'));
 w.scene.catSoundTables.set('\\ptzfiles\\odd\\di\\di_snd.txt',readFileSync(new URL('eggs/DYNAROO/odd/text/DI_SND.txt',tree)));
 const {cat}=w,live=cat.being,touch=bindStageTouch(w,pointer);
 function hatch(code){
  const egg=w.scene.eggs.find(e=>e.code===code),r=oddballzCrateRects(w.crate,w.place).slots[egg.slot-1];
  pointer.moveTo(Math.trunc((r.left+r.right)/2),Math.trunc((r.top+r.bottom)/2));step();step();
  pointer.leftDown();step();assert.deepEqual([w.egg.code,w.egg.held],[code,1]);
  if(code==='DI'){
   assert.deepEqual([cat.code,w.shell.eggSlot],['WA',7]);
   const count=writes.length;w.checkpointActiveCreature();
   assert.equal(writes.length,count,'holding the next egg cannot checkpoint the previous Cat into its slot');
  }
  pointer.moveTo(500,360);step();step();pointer.leftUp();step();
  assert.deepEqual(cat.transformationPacket.slice(0,3),[14,40,-1]);
  for(let i=0;i<300&&cat.inEgg;i++)step();
  assert.deepEqual([cat.code,cat.inEgg,cat.shown],[code,0,1]);
 }
 function carryHome(){
  const p=oddballzCreatureBallPoint(live,36);
  touch('pointerdown',1,p.x,p.y);step();
  assert.equal(cat.field7e53,1,'the first finger was sampled on the Cat');
  touch('pointerdown',2,p.x+20,p.y+20);step();step();
  assert.deepEqual([cat.held,cat.sm.state],[1,0x23]);
  const x=w.shelf.rect.left+40,y=w.shelf.rect.top-80;
  touch('pointermove',1,x,y);step();step();assert.equal(w.crate.funnel,1);
  touch('pointerup',2,x+20,y+20);touch('pointerup',1,x,y);step();step();
  for(let i=0;i<180&&!cat.inEgg;i++)step();
  assert.deepEqual([cat.inEgg,cat.shown,w.held,w.egg.holder===w.shelf],[1,0,0,true]);
  assert.deepEqual(w.crate.out,[]);
  // The playpen draws the Shelf after this update. Its draw publishes the
  // returned Egg's full crate hit rectangle before the next pointer sample.
  w.publishShelfContents();
 }
 hatch('WA');
 installWalretForms(w);w.applySelectedCatTransformation(9227);
 assert.equal(cat.field920d,9227);carryHome();
 const saved=learned.get('WA');
 assert.ok(saved&&writes.some(delta=>delta.code==='WA'&&delta.brain===saved));
 const trace=cat.being.sprite.trace=[];hatch('DI');
 assert.ok(learned.get('WA')===saved,'loading Dynaroo does not resave Walret after its funnel return closed the Brain file');
 assert.equal(cat.being,live);assert.equal(cat.field920d,-1);assert.equal(cat.name,'Dynaroo');
 assert.deepEqual([w.shell.eggTray,w.shell.eggSlot,live.ballz.added],[1,7,96]);
 assert.ok(trace.some(([verb,frame])=>verb==='frame'&&frame===2406));
 carryHome();
});
test('Walret responds to its current Grub with a trick from the stock Brain and script library',originalWalret,()=>{
 const {w,step}=hatchModernWalret(1,true,()=>null),{cat}=w;
 step();
 cat.targetType=9;
 w.event(25);
 const trace=cat.being.sprite.trace=[];
 processOddballzCatEvents(w);
 assert.equal(cat.sm.state,99);
 assert.equal(cat.being.sprite.lookSprite,w.resolveSprite(9));
 assert.equal(cat.field921d,3);
 assert.equal(cat.field921f,17);
 assert.equal(cat.field9225,9);
 assert.ok([252,253,254].includes(cat.field9273));
 assert.deepEqual(cat.responsePacket.slice(0,2),[9,25]);
 assert.ok(trace.some(([verb,id])=>verb==='play'&&id===0x391+cat.field9273-252));
});

function takeTrainingGrub({w,pointer,step}){
 const r=w.resolveSprite(15).rect;
 pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);
 step();pointer.leftDown();step();
 const grub=w.foodOwners.find(owner=>owner.held);
 assert.ok(grub,'the pointer took a Grub from the Jar');
 return grub;
}

for(const loose of [false,true])test('stock Lips notices a Jar Grub with the Transformer '+(loose?'loose':'shelved'),originalWalret,async()=>{
 const game=modernEggWorld('LIPS','LP',1,true,await loadStockOddballzTransformResolver(),[],scene=>{
  const bytes=readFileSync(new URL('eggs/LIPS/odx/text/LP.rdb',tree));
  scene.eggBrainTables=new Map([['LP',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {w,pointer,step}=game,{cat}=w,gun=w.resolveSprite(16);
 if(loose){
  pointer.moveTo(gun.middle.x,gun.middle.y);step();pointer.leftDown();step();assert.equal(gun.held,1);
  pointer.moveTo(430,320);step();step();step();pointer.leftUp();step();
  assert.equal(gun.holder,null);assert.equal(gun.held,0);
 }
 const slot=oddballzCrateRects(w.crate,w.place).slots[w.scene.eggs[0].slot-1];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();pointer.leftDown();step();
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let i=0;i<500&&cat.inEgg;i++)step();
 assert.deepEqual([cat.code,cat.inEgg],['LP',0]);
 const grub=takeTrainingGrub(game),event=22+5*(grub.type-9);
 for(let i=0;i<3&&cat.responsePacket[2]!==224;i++)step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[grub.type,event,224]);
 const history=[...cat.gs.history];
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,cat.attachedType],[41,24,grub.type,0]);
 if(loose){
  assert.equal(cat.field9503,16);
  assert.deepEqual(history.slice(0,2),[41,42]);
  assert.deepEqual([...cat.sm.history.slice(0,2)],[24,24]);
 }
 else{
  assert.equal(gun.holder,w.shelf);
  assert.deepEqual(history.slice(0,3),[41,5,42]);
 }
});
test('stock Modvark responds to a swallowed Jar Grub with action 1005',originalWalret,async t=>{
 const game=await hatchAtStageRate(t)('MODVARK','AE',1,scene=>{
  const bytes=readFileSync(new URL('eggs/MODVARK/odx/text/AE.rdb',tree));
  scene.eggBrainTables=new Map([['AE',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {w,pointer,step}=game,{cat}=w;
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 assert.notEqual(cat.gs.state,28,'Modvark completed its first hatch before the food offer');
 const grub=takeTrainingGrub(game),event=24+5*(grub.type-9);
 assert.notEqual(grub.field7f71,cat.field9225,'Modvark can eat the offered flavor');
 const trace=cat.being.sprite.trace=[];
 // The released Grub derives throw velocity from three physical pointer
 // samples. Hold it still beside the Cat before letting it go.
 pointer.moveTo(cat.middle.x+16,cat.middle.y);step();step();step();pointer.leftUp();step();
 for(let i=0;i<240&&!trace.some(([verb,id])=>verb==='play'&&id===1005);i++)step();
 assert.ok(w.brain.recent.some(([id,flavor])=>id===event&&flavor===grub.field7f71),
  'the swallow cue recorded the offered Grub and its flavor');
 assert.deepEqual(cat.responsePacket.slice(1,3),[event,239]);
 assert.deepEqual([cat.gs.state,cat.sm.state],[26,79]);
 assert.ok(trace.some(([verb,id])=>verb==='play'&&id===1005));
});
for(const chase of [false,true])test('stock Honker follows the second held Jar Grub after its authored playing response '+
 (chase?'starts a chase':'with no chase'),originalWalret,async t=>{
 const records=JSON.parse(readFileSync(new URL('index.json',tree))).creatures;
 const game=await hatchAtStageRate(t)('HONKER','HK',1,scene=>{
  scene.eggs[0].name=records.find(egg=>egg.code==='HK').name;
  const rdb=readFileSync(new URL('eggs/HONKER/odx/text/HK.rdb',tree));
  scene.eggBrainTables=new Map([['HK',{RDB:readOddballzSpeciesBrain(rdb,scene.brainDefaults)}]]);
 },otherRetailTrayEggs(records,'HK'));
 const {w,pointer,step}=game,{cat}=w;
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 // HK.RDB rows 22, 27 and 32 (a Grub taken from the Jar) are the same row:
 // 198 (80), 209 (80), 216 (20). Which Grub the Jar gives and which answer is
 // drawn belong to the visit, so the two authored answers under test are
 // selected through the Brain's forced word when that row is consulted.
 const choose=w.brain.chooseEvent,wanted=[209,198];let attempt=0;
 w.brain.chooseEvent=index=>{
  if(index===22||index===27||index===32){
   w.brain.forced=wanted[attempt];
   // A zero readiness value makes the original one-third chase threshold zero.
   if(attempt===1&&!chase)cat.sliders[1].setValue(0);
  }
  return choose(index);
 };
 for(;attempt<2;attempt++){
  const grub=takeTrainingGrub(game),event=22+(grub.type-9)*5;
  assert.equal(grub.holder,null);
  pointer.moveTo(390+80*attempt,310);
  for(let tick=0;tick<6&&!(cat.responsePacket[0]===grub.type&&cat.responsePacket[1]===event);tick++)step();
  if(attempt===1){
   assert.deepEqual(cat.responsePacket.slice(0,3),[grub.type,event,198]);
   assert.deepEqual([grub.held,w.held,cat.targetType,cat.gs.state,cat.sm.state],[1,1,grub.type,41,25]);
   // 10c0:2d87 polls held Grubs after dispatching the winning Brain packet.
   // GS15 can immediately enter GS16 before the poll runs.
   const transitions=chase?[41,16,15]:[41,15];
   assert.deepEqual(Array.from(cat.gs.history.slice(0,transitions.length)),transitions);
   return;
  }
  assert.deepEqual(cat.responsePacket.slice(0,3),[grub.type,event,209]);
  // Leave the offered Grub on the floor and let its response priority expire
  // before pulling the next original Jar occupant.
  step();step();pointer.leftUp();step();
  for(let tick=0;tick<125&&cat.emotionCooldown>0;tick++)step();
 }
});
test('stock Honker notices its missing Jar Grub while the Seismo drop keeps priority',originalWalret,async()=>{
 const game=await hatchFirstRetailEgg('HONKER','HK',3,scene=>{
  const bytes=readFileSync(new URL('eggs/HONKER/odx/text/HK.rdb',tree));
  scene.eggBrainTables=new Map([['HK',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {w,pointer,step}=game,{cat}=w,grub=takeTrainingGrub(game);
 // Which Grub the Jar gives is the visit's draw, and HK.RDB rows 26, 31 and
 // 36 (that Grub gone) are the same row: 185, 184, 208 at 50 each. The drop
 // row 70 is the common one: 189 or 215 at 10 each. The two answers checked
 // below are selected through the Brain's forced word on those rows.
 const choose=w.brain.chooseEvent;
 w.brain.chooseEvent=index=>{
  if(index===70)w.brain.forced=215;
  else if(index===26||index===31||index===36)w.brain.forced=184;
  return choose(index);
 };
 pointer.moveTo(350,230);step();step();pointer.leftUp();step();
 assert.equal(grub.holder,null);
 const ball=w.resolveSprite(17);
 pointer.moveTo(ball.middle.x,ball.middle.y);step();pointer.leftDown();step();assert.equal(ball.held,1);
 for(let i=0;i<3;i++){
  pointer.moveTo(pointer.x+grub.middle.x-ball.middle.x,pointer.y+grub.middle.y-ball.middle.y);step();
 }
 const event=26+5*(grub.type-9),trace=cat.being.sprite.trace=[];
 pointer.leftUp();step();
 assert.deepEqual([grub.behavior.state,grub.sm.state],[4,10]);
 for(let i=0;i<150&&!w.brain.history.some(row=>row[1]===event);i++)step();
 assert.deepEqual([grub.shown,grub.holder===w.resolveSprite(3)],[0,true]);
 assert.ok(w.brain.history.some(row=>row[1]===event&&row[2]===184),JSON.stringify(w.brain.history));
 assert.deepEqual(cat.responsePacket.slice(0,3),[17,70,215]);
 assert.ok(cat.emotionCooldown>0);
 assert.ok(!trace.some(([kind,id])=>kind==='play'&&id===705));
});
test('stock Quadrapus sees a loose Grub disappear while the Seismo-Ball reaction has priority',originalWalret,async()=>{
 const game=await hatchFirstRetailEgg('QUADRPUS','QP',4,scene=>{
  const bytes=readFileSync(new URL('eggs/QUADRPUS/odx/text/QP.rdb',tree));
  scene.eggBrainTables=new Map([['QP',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {w,pointer,step}=game,{cat}=w,grub=takeTrainingGrub(game);
 pointer.moveTo(350,230);step();step();pointer.leftUp();step();
 assert.equal(grub.holder,null);assert.equal(grub.held,0);
 const toy=w.resolveSprite(17);
 pointer.moveTo(toy.middle.x,toy.middle.y);step();pointer.leftDown();step();assert.equal(toy.held,1);
 for(let i=0;i<3;i++){
  pointer.moveTo(pointer.x+grub.middle.x-toy.middle.x,pointer.y+grub.middle.y-toy.middle.y);step();
 }
 const event=26+5*(grub.type-9),trace=cat.being.sprite.trace=[];
 pointer.leftUp();step();
 assert.deepEqual([grub.behavior.state,grub.sm.state],[4,10]);
 for(let i=0;i<150&&!w.brain.history.some(row=>row[1]===event);i++)step();
 assert.deepEqual([grub.shown,grub.holder===w.resolveSprite(3)],[0,true]);
 assert.ok(w.brain.history.some(row=>row[1]===event&&row[2]===294));
 assert.deepEqual(cat.responsePacket.slice(0,3),[17,70,189]);
 assert.ok(cat.emotionCooldown>0);
 assert.ok(!trace.some(([verb,id])=>verb==='play'&&id===996));
});
function hatchStockSkorch(hatch=hatchFirstRetailEgg,seed=1){
 return hatch('SKORCH','PF',seed,scene=>{
  const bytes=readFileSync(new URL('eggs/SKORCH/odx/text/PF.rdb',tree));
  scene.eggBrainTables=new Map([['PF',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
  scene.creatureProfiles={toyOptions:new Map([[0x81,scene.eggs[0].tray-1]])};
 });
}

test('stock Skorch greets the Locopop the player picks back up after directed floor response 200',originalWalret,async()=>{
 const {w,pointer,step}=await hatchStockSkorch(undefined,2),{cat,brain,lollipop}=w;
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 pointer.moveTo(lollipop.middle.x,lollipop.middle.y);step();pointer.leftDown();step();
 assert.deepEqual([lollipop.held,w.held,lollipop.holder],[1,1,null]);
 // Let go well clear of the muzzle. The stationary gentle drop sends 91;
 // picking the same loose object up again sends 90 (priority 25).
 pointer.moveTo(820,300);step();step();pointer.leftUp();step();
 assert.equal(lollipop.held,0);assert.ok(cat.heard.some(([kind,id])=>kind==='event'&&id===91));
 for(let i=0;i<180&&cat.responsePacket[5]>25&&cat.emotionCooldown>0;i++)step();
 pointer.moveTo(lollipop.middle.x,lollipop.middle.y);step();
 const at=cat.heard.length,actions=cat.being.sprite.trace=[];
 brain.forced=200;pointer.leftDown();step();
 assert.ok(cat.heard.slice(at).some(([kind,id])=>kind==='event'&&id===90));
 assert.deepEqual(cat.responsePacket.slice(0,3),[25,90,200],JSON.stringify(cat.responsePacket));
 assert.deepEqual([cat.gs.state,cat.targetType,lollipop.held],[14,25,1]);
 // LOLP.scp action 1 plays frames 0..30. The update after frame 30
 // can offer food before Skorch walks. Move the still-held toy aside
 // for that sample, then return to the same stationary meeting point.
 const x=Math.trunc(w.stage.width/2),y=Math.trunc(w.stage.height/2);
 const seen=new Set();
 let movedAside=0;
 for(let i=0;i<220&&cat.gs.state===14&&!actions.some(([verb,id])=>verb==='play'&&id===925);i++){
  seen.add(cat.sm.state);
  let targetX=x;
  if(lollipop.body.state[0]===30){
   const inward=cat.middle.x<x?1:-1;
   targetX=Math.max(30,Math.min(w.stage.width-30,cat.middle.x+260*inward));
   movedAside++;
  }
  pointer.moveTo(targetX,y);
  step();
 }
 assert.ok(seen.has(25)&&cat.sm.state===53&&actions.some(([verb,id])=>verb==='play'&&id===925),
  JSON.stringify({seen:[...seen],packet:cat.responsePacket,cat:cat.rect,toy:lollipop.rect,
   movedAside,local:cat.sm.state,contacts:cat.field94b9,walks:cat.field93e7}));
 assert.equal(lollipop.held,1);pointer.leftUp();step();assert.equal(w.held,0);
});

// These public visits exercise each authored response to removing Fire.
// Return Fire to the shelf between offers. Grinnz can choose another
// response or another variant before playing the one under observation.
for(const [label,seed] of [[1,13],[2,6]])test('stock Grinnz reacts when the player lifts Fire off the shelf, seed '+label,originalWalret,async()=>{
 const {w,pointer,step}=await hatchFirstRetailEgg('GRINNZ','GZ',seed,scene=>{
  const bytes=readFileSync(new URL('eggs/GRINNZ/odx/text/GZ.rdb',tree));
  scene.eggBrainTables=new Map([['GZ',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
  scene.creatureProfiles={toyOptions:new Map([[0x81,scene.eggs[0].tray-1]])};
 });
 const {cat}=w,fire=w.resolveSprite(22);
 const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+140*20,20);
 assert.deepEqual([2,8,14].map(offset=>row.getInt16(offset,true)),[300,186,-1]);
 assert.equal(fire.holder===w.shelf,true);
 const trace=cat.being.sprite.trace=[];
 const expected=label===1?186:300,action=expected===186?707:1002;
 let entry=null,lifts=0;
 for(let lift=0;lift<(label===1?6:3)&&!entry;lift++){
  lifts++;
  if(label===2)for(let wait=0;wait<10;wait++)step();
  pointer.moveTo(fire.middle.x,fire.middle.y);step();step();
  const start=trace.length;
  pointer.leftDown();step();
  assert.equal(fire.held,1);
  for(let tick=0;tick<8&&!entry;tick++){
   entry=trace.slice(start).find(([verb,id,variant])=>verb==='play'&&id===action&&variant===(label===1?0:1));
   if(!entry)step();
  }
  if(!entry){
   pointer.leftUp();step();step();w.publishShelfContents();assert.equal(fire.holder===w.shelf,true);
   if(label===1)for(let tick=0;tick<120&&cat.gs.state===26;tick++)step();
  }
 }
 assert.deepEqual(cat.responsePacket.slice(0,2),[22,140]);
 const response=cat.responsePacket[2];
 assert.equal(response,expected);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType],[26,79,22]);
 if(response===186)assert.equal(cat.sliders[11].value,30);
 assert.ok(entry,'the original emotional action started');
 if(label===2)assert.equal(lifts,2);
 assert.equal(entry[2],label===1?0:1);
 // GZ.scp: 707/0 → 293/0 uses 526..534; 1002/1 → 996 → 216/0 uses
 // 1876..1896. In this stage run 1877 is the first displayed pose of 216.
 let frames=null;const firstPose=response===186?526:1877;
 for(let tick=0;tick<120&&cat.gs.state===26&&!frames;tick++){
  const first=cat.being.body.state[0],at=trace.length;step();
  const frame=cat.being.body.state[0];
  if(cat.shown&&first===firstPose&&frame===first+1&&trace.slice(at).some(([verb,id])=>verb==='frame'&&id===frame))frames=[first,frame];
 }
 assert.deepEqual(frames,[firstPose,firstPose+1]);
 assert.ok(trace.slice(trace.indexOf(entry)+1).some(([verb,id,variant])=>verb==='play'&&id===(response===186?293:216)&&variant===0));
});

test('stock Zott reacts when the player returns the Gravitron to its shelf slot',originalWalret,async t=>{
 const {w,pointer,step}=await hatchAtStageRate(t)('ZOTT','AN',1,scene=>{
  const bytes=readFileSync(new URL('eggs/ZOTT/odx/text/AN.rdb',tree));
  scene.eggBrainTables=new Map([['AN',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {cat,magnet}=w,choices=[];
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 const bank=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+78*20,20);
 assert.deepEqual([2,8,14].map(offset=>bank.getInt16(offset,true)),[198,186,206]);
 const trace=cat.being.sprite.trace=[];
 const energy=cat.sliders[1],setEnergy=energy.setValue,acceptedEnergy=[];
 t.mock.method(energy,'setValue',function(value){
  setEnergy.call(this,value);
  if(cat.field9273===206)acceptedEnergy.push([value,this.value]);
 });
 for(let attempt=0;attempt<6&&cat.field9273!==206;attempt++){
  const start=cat.heard.length;
  assert.equal(magnet.holder===w.shelf,true);
  pointer.moveTo(magnet.middle.x,magnet.middle.y);step();step();
  pointer.leftDown();step();assert.equal(magnet.held,1);
  step();pointer.leftUp();step();step();
  assert.deepEqual([magnet.held,magnet.holder===w.shelf],[0,true]);
  const events=cat.heard.slice(start).filter(([kind])=>kind==='event').map(([,id])=>id);
  assert.ok(events.includes(77)&&events.indexOf(78)>events.indexOf(77),JSON.stringify(events));
  choices.push(cat.responsePacket.slice(0,3));
  if(cat.field9273!==206)for(let tick=0;tick<12;tick++)step();
 }
 assert.deepEqual(cat.responsePacket.slice(0,3),[18,78,206],JSON.stringify(choices));
 assert.deepEqual(acceptedEnergy[0],[20,20]);
 // AN.lnz configures energy as a mode-4 square wave. Its next update
 // publishes 100 at this point in the stock clock cycle.
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.sliders[11].value,energy.mode,energy.value],[26,79,20,4,100]);
 assert.ok(trace.some(([verb,action])=>verb==='play'&&action===932),'Zott played its scripted Gravitron return reaction');
});

test('stock Skorch plays its Gravitron pickup reaction when the player lifts it from the shelf',originalWalret,async()=>{
 const {w,pointer,step}=await hatchStockSkorch(),{cat,magnet}=w;
 const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+77*20,20);
 assert.deepEqual([2,8,14].map(offset=>row.getInt16(offset,true)),[297,198,209]);
 const trace=cat.being.sprite.trace=[];
 // PF.RDB row 77 is 297, 198 and 209 at 50 each. Action 999 belongs to 297, so that answer is selected when the
 // row is consulted (one visit drew it on the second lift, another on the first).
 const choose=w.brain.chooseEvent;
 w.brain.chooseEvent=index=>{if(index===77)w.brain.forced=297;return choose(index);};
 assert.equal(magnet.holder===w.shelf,true);
 pointer.moveTo(magnet.middle.x,magnet.middle.y);step();step();
 pointer.leftDown();step();assert.equal(magnet.held,1);
 for(let i=0;i<4&&cat.responsePacket[1]!==77;i++)step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[18,77,297]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType],[26,79,18]);
 const action=trace.find(([verb,id])=>verb==='play'&&id===999);
 assert.equal(action?.[2],0);
 // PF.scp 999/0 starts with action 152 (frame 2406 twice), then calls
 // action 216. Its first two displayed sequence frames are 1877 and 1878.
 const poses=[cat.being.body.state[0]];
 for(let i=0;i<80&&cat.gs.state===26&&poses.at(-1)!==1878;i++){
  step();poses.push(cat.being.body.state[0]);
 }
 assert.ok(poses.includes(2406),JSON.stringify(poses));
 assert.deepEqual([cat.shown,...poses.slice(-2)],[1,1877,1878],JSON.stringify(poses));
 for(let i=0;i<240&&cat.gs.state===26&&cat.field9273===297;i++)step();
 assert.equal(cat.gs.state,7);
 assert.equal(magnet.held,1);
 const events=cat.heard.length;
 pointer.leftUp();step();
 assert.deepEqual([magnet.held,magnet.holder===w.shelf],[0,true]);
 assert.ok(cat.heard.slice(events).some(([kind,id])=>kind==='event'&&id===78));
});

test('stock Quadrapus reacts to returning the Robo Pogo to its shelf',originalWalret,async()=>{
 const {w,pointer,step}=await hatchFirstRetailEgg('QUADRPUS','QP',1,scene=>{
  const bytes=readFileSync(new URL('eggs/QUADRPUS/odx/text/QP.rdb',tree));
  scene.eggBrainTables=new Map([['QP',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const pogo=w.resolveSprite(21),{cat}=w,trace=cat.being.sprite.trace=[],returns=[];
 const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+122*20,20);
 assert.deepEqual([2,8,14].map(offset=>row.getInt16(offset,true)),[186,207,198]);
 for(let lift=0;lift<5;lift++){
  assert.equal(pogo.holder===w.shelf,true);
  pointer.moveTo(pogo.middle.x,pogo.middle.y);step();step();
  pointer.leftDown();step();assert.equal(pogo.held,1);
  step();step();pointer.leftUp();step();
  assert.deepEqual([pogo.held,pogo.holder===w.shelf],[0,true]);
  for(let i=0;i<4&&cat.responsePacket[1]!==122;i++)step();
  returns.push(cat.responsePacket.slice(0,3));
  if(cat.responsePacket[1]===122&&cat.responsePacket[2]===207)break;
  w.publishShelfContents();
 }
 assert.deepEqual(returns.at(-1),[21,122,207],JSON.stringify(returns));
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType],[26,79,21]);
 assert.deepEqual([cat.sliders[11].value,cat.sliders[1].value],[0,20]);
 const action=trace.find(([verb,id])=>verb==='play'&&id===933);
 assert.ok(action);
 // Both QP.scp variants call 334 (pose 1876), then 216 (1876..1896).
 const poses=[cat.being.body.state[0]];
 for(let i=0;i<80&&cat.field9273===207&&poses.at(-1)!==1878;i++){
  step();poses.push(cat.being.body.state[0]);
 }
 assert.deepEqual([cat.shown,...poses.slice(-2)],[1,1877,1878],JSON.stringify(poses));
 assert.equal(pogo.holder===w.shelf,true);
});

test('stock Lips watches Fire and plays its fear reaction when lifted from the shelf',originalWalret,async()=>{
 const {w,pointer,step}=await hatchFirstRetailEgg('LIPS','LP',2,scene=>{
  scene.deferAmbientGestures=true;
  const bytes=readFileSync(new URL('eggs/LIPS/odx/text/LP.rdb',tree));
  scene.eggBrainTables=new Map([['LP',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {cat}=w,fire=w.resolveSprite(22),trace=cat.being.sprite.trace=[];
 const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+140*20,20);
 assert.deepEqual([2,8,14].map(offset=>row.getInt16(offset,true)),[183,182,184]);
 assert.equal(fire.holder===w.shelf,true);
 pointer.moveTo(fire.middle.x,fire.middle.y);step();step();
 pointer.leftDown();step();assert.equal(fire.held,1);
 for(let i=0;i<4&&cat.responsePacket[1]!==140;i++)step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[22,140,184]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType],[26,79,22]);
 assert.deepEqual([cat.sliders[11].value,cat.sliders[1].value,cat.sliders[7].value],[10,90,80]);
 const variant=trace.find(([verb,id])=>verb==='play'&&id===705)?.[2];
 // LP.scp 705/1 calls action 488, opening with sequence 8598..8616.
 assert.equal(variant,1);
 const poses=[cat.being.body.state[0]];
 for(let i=0;i<80&&cat.field9273===184&&poses.at(-1)!==8599;i++){step();poses.push(cat.being.body.state[0]);}
 assert.deepEqual([cat.shown,...poses.slice(-2)],[1,8598,8599],JSON.stringify(poses));
 pointer.leftUp();step();
 assert.deepEqual([fire.held,fire.holder===w.shelf],[0,true]);
});

test('stock Skorch reacts when the player lifts Fire off the shelf',originalWalret,async()=>{
 const {w,pointer,step}=await hatchStockSkorch(withoutAmbientGestures(hatchFirstRetailEgg)),fire=w.resolveSprite(22),{cat}=w;
 assert.equal(fire.holder===w.shelf,true);
 pointer.moveTo(fire.middle.x,fire.middle.y);step();step();
 const trace=cat.being.sprite.trace=[];
 pointer.leftDown();step();
 assert.equal(fire.held,1);
 for(let tick=0;tick<4&&cat.responsePacket[1]!==140;tick++)step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[22,140,185]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType],[26,79,22]);
 assert.deepEqual([cat.sliders[11].value,cat.sliders[1].value],[20,80]);
 const variant=trace.find(([verb,id])=>verb==='play'&&id===706)?.[2];
 assert.equal(variant,0);
 // PF.scp action 706/0 calls action 185, whose sequence starts at 9170.
 for(let i=0;i<60&&cat.gs.state===26&&cat.being.body.state[0]!==9170;i++)step();
 assert.equal(cat.being.body.state[0],9170);step();
 assert.deepEqual([cat.shown,cat.being.body.state[0]],[1,9171]);
});

test('stock Skorch snubs Fire when the player lifts it again from the shelf',originalWalret,async()=>{
 const {w,pointer,step}=await hatchStockSkorch(undefined,2),{cat}=w,fire=w.resolveSprite(22);
 const trace=cat.being.sprite.trace=[],choices=[];
 for(let lift=0;lift<6;lift++){
  assert.equal(fire.holder===w.shelf,true);
  pointer.moveTo(fire.middle.x,fire.middle.y);step();step();
  pointer.leftDown();step();assert.equal(fire.held,1);
  for(let tick=0;tick<4&&cat.responsePacket[1]!==140;tick++)step();
  choices.push(cat.responsePacket.slice(0,3));
  if(cat.responsePacket[1]===140&&cat.responsePacket[2]===187)break;
  pointer.leftUp();step();step();w.publishShelfContents();
 }
 assert.deepEqual(cat.responsePacket.slice(0,3),[22,140,187],JSON.stringify(choices));
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType],[10,66,22]);
 assert.equal(cat.being.sprite.lookSprite,fire);
 assert.ok(trace.some(([verb,id])=>verb==='play'&&id===457));
 pointer.leftUp();step();
 assert.equal(fire.held,0);assert.equal(cat.gs.state,10);
 const touch=bindStageTouch(w,pointer);
 const point=exposedPetContact(cat.being,[0,1,41,42,49,50,51,52,53,54],[6],0);
 assert.ok(point,'the snubbing pose exposes a region-six coat ball');
 touch('pointerdown',7,point.x,point.y);step();
 assert.equal(cat.gs.state,6,'a free finger on the exposed coat interrupts snubbing');
 assert.equal(cat.being.sprite.reverseTrack,0);
 touch('pointerup',7,point.x,point.y);step();
});

test('stock Skorch finishes its region-six touch animation after finger release',originalWalret,async()=>{
 const {w,pointer,step}=await hatchStockSkorch(),{cat}=w,{sprite,body}=cat.being;
 const touch=bindStageTouch(w,pointer),trace=sprite.trace=[];
 // 1160:1a51 maps these balls to region 6. Only use a point whose
 // frontmost ball still belongs to that region in Skorch's current pose.
 const balls=[0,1,41,42,49,50,51,52,53,54];
 let last=null;
 for(let tick=0;tick<160&&cat.sm.state!==51;tick++){
  const p=exposedPetContact(cat.being,balls,[6],tick%7-3);
  if(p){touch(last?'pointermove':'pointerdown',7,p.x,p.y);last=p;}
  step();
 }
 assert.ok(last,'Skorch must expose a region-six ball');
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.pettingHistory?.[0],w.shell.left[0]],[6,51,1,1]);
 assert.ok(trace.some(([verb,action])=>verb==='play'&&action===312));
 touch('pointerup',7,last.x,last.y);
 // PF.scp action 312/0 runs sequence2(5369,5391). The local 51
 // receiver (1160:16bc) continues that physical response with the hand up.
 const frames=new Set();
 for(let tick=0;tick<180&&cat.gs.state===6;tick++){
  step();assert.deepEqual([w.shell.left[0],w.shell.right[0],cat.held],[0,0,0]);
  const frame=body.state[0];
  if(cat.sm.state===51&&cat.shown&&frame>=5369&&frame<=5391)frames.add(frame);
 }
 assert.ok(frames.size>=2,'expected successive poses from the original Skorch script after release');
 const history=Array.from(cat.gs.history),petting=history.indexOf(6);
 assert.ok(petting>0&&history[petting-1]===5,'expected the completed reaction to return to idle: '+history);
});

test('stock Skorch reacts to a finger on its tail after hatching and finishes the reaction after release',originalWalret,async()=>{
 const {w,pointer,step}=await hatchStockSkorch(),{cat}=w,{sprite,body}=cat.being;
 const touch=bindStageTouch(w,pointer),trace=sprite.trace=[];
 // PF.lnz tail1..tail6 are base balls 43..48. Cat +460 maps them to
 // region 7 only when a tail ball wins the current pose's frontmost hit.
 const tail=[48,47,46,45,44,43];
 let last=null,traceStart=0;
 for(let tick=0;tick<160&&cat.sm.state!==51;tick++){
  const point=exposedPetContact(cat.being,tail,[7],tick%7-3);
  if(point){touch(last?'pointermove':'pointerdown',7,point.x,point.y);last=point;}
  traceStart=trace.length;step();
 }
 assert.ok(last,'Skorch exposed a tail ball');
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.pettingHistory?.[0],w.shell.left[0],cat.held],[6,51,1,1,0]);
 // 1160:1bc5 chooses one of three sequences using the live sliders and RNG.
 const actions=trace.slice(traceStart).filter(([verb])=>verb==='play').map(([,id])=>id);
 assert.deepEqual(actions,[216],'stock seed 1 tail reaction');
 touch('pointerup',7,last.x,last.y);
 const poses=new Set();
 for(let tick=0;tick<240&&cat.gs.state===6;tick++){
  step();assert.deepEqual([w.shell.left[0],w.shell.right[0],cat.held],[0,0,0]);
  if(cat.shown&&cat.sm.state===51)poses.add(body.state[0]);
 }
 assert.ok(poses.size>=2,'the tail reaction played successive visible poses after release');
 const history=[...cat.gs.history],petting=history.indexOf(6);
 assert.ok(petting>0&&history[petting-1]===5,'expected idle after the tail reaction, saw '+history);
});

test('stock Walret chases the whistling empty hand after authored response 197',originalWalret,async()=>{
 const {w,pointer,step}=await hatchGrownStockEgg('WALRET','WA',1),{cat,brain}=w;
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 const row=new DataView(brain.events.buffer,brain.events.byteOffset+15*20,20);
 assert.deepEqual(Array.from({length:10},(_,i)=>row.getInt16(i*2,true)),[99,200,15,100,198,90,100,197,60,100]);
 pointer.moveTo(cat.middle.x+160,cat.middle.y+10);step();
 brain.forced=197;pointer.leftDoubleClick();step(); // Choose WA.RDB's chase at the whistle only.
 assert.deepEqual(cat.responsePacket.slice(0,3),[5,15,197]);
 assert.deepEqual([cat.gs.state,cat.targetType,cat.field94b5,w.held],[16,5,5,0]);
 const start={...cat.middle};
 for(let i=0;i<160&&cat.gs.state===16&&cat.middle.x===start.x&&cat.middle.y===start.y;i++)step();
 assert.ok(cat.middle.x!==start.x||cat.middle.y!==start.y,'Walret moved toward the empty hand');
});

test('a nearby Liqui-Food drop rewards stock Skorch’s naturally chosen whistle response across visits',originalWalret,async()=>{
 const visit=savedTrainingVisits('SKORCH','PF');
 const choices=events=>{
  const row=new DataView(events.buffer,events.byteOffset+15*20,20);
  return [2,8,14].map(offset=>[row.getInt16(offset,true),row.getInt16(offset+2,true)]);
 };
 const before=[[200,50],[213,30],[198,30]]; // PF.rdb event 15.
 const rewarded=await visit(game=>{
  const {w,pointer,step}=game,{cat,brain}=w,tube=w.resolveSprite(24);
  assert.deepEqual(choices(brain.events),before);
  pointer.moveTo(240,200);step();pointer.leftDoubleClick();step();
  assert.deepEqual(cat.learningPacket.slice(0,3),[5,15,213]);
  assert.deepEqual([cat.gs.state,cat.targetType],[13,5]);
  pointer.moveTo(tube.middle.x,tube.middle.y);step();pointer.leftDown();step();
  assert.equal(tube.held,1);
  pointer.moveTo(cat.middle.x+20,cat.middle.y);step();step();
  assert.deepEqual(cat.learningPacket.slice(0,3),[5,15,213]);
  assert.deepEqual(choices(brain.events),before);
  const start=cat.heard.length,rate=cat.being.model.learningRate;assert.ok(rate>0);
  pointer.leftUp();step();
  assert.ok(cat.heard.slice(start).some(([kind,id])=>kind==='event'&&id===49));
  assert.deepEqual([tube.held,tube.holder,cat.field9295],[0,null,-1]);
  const after=[[200,50],[213,Math.min(100,30+rate)],[198,30]];
  assert.deepEqual(choices(brain.events),after);
  returnHatchedCatToFunnel(game);
  return after;
 });
 await visit(({w},profiles)=>{
  assert.deepEqual(choices(profiles.learned.get('PF').events),rewarded);
  assert.deepEqual(choices(w.brain.events),rewarded);
 });
});

test('stock Skorch licks the whistling hand and stops when the player moves away',originalWalret,async t=>{
 const {w,pointer,step}=await hatchStockSkorch(hatchAtStageRate(t)),{cat}=w;
 const cursor=w.resolveSprite(5),locals=new Set();
 pointer.moveTo(240,200);step();pointer.leftDoubleClick();step();
 assert.deepEqual(cat.learningPacket.slice(0,3),[5,15,213]);
 assert.deepEqual([cat.gs.state,cat.targetType],[13,5]);
 for(let i=0;i<160&&cat.gs.state===13&&cat.sm.state!==52;i++){
  locals.add(cat.sm.state);
  if(cat.sm.state===24||cat.sm.state===25){
   const head=oddballzCreatureBallPoint(cat.being,7,{...cat.rect});
   pointer.moveTo(pointer.x+head.x-cursor.middle.x,pointer.y+head.y-cursor.middle.y);
  }
  step();
 }
 assert.deepEqual([cat.gs.state,cat.sm.state],[13,52],JSON.stringify({locals:[...locals],history:cat.sm.history}));
 assert.ok(cat.sm.history.includes(26),'Skorch first aligned with the offered hand');
 assert.ok(cat.being.sprite.history.includes(219),'Skorch played the cursor lick');
 pointer.moveTo(pointer.x+6,pointer.y);step();
 for(let i=0;i<20&&cat.sm.state===52;i++)step();
 assert.ok(cat.gs.history.some((state,i)=>state===7&&cat.gs.history[i+1]===13),
  JSON.stringify({goals:cat.gs.history,local:cat.sm.state}));
});

for(const byTouch of [false,true])test(byTouch?'stock Skorch follows a touchscreen double-tap whistle and accepts a one-finger coat stroke':
 'stock Skorch follows the whistling hand on its authored response 200',originalWalret,async()=>{
 const {w,pointer,step}=await hatchStockSkorch();
 const {cat}=w;
 const touch=byTouch?bindStageTouch(w,pointer):null;
 function firstTap(x,y){
  if(touch){touch('pointerdown',1,x,y);step();touch('pointerup',1,x,y);}
  else{pointer.moveTo(x,y);step();}
 }
 function whistle(x,y){
  if(touch){touch('pointerdown',2,x,y);step();touch('pointerup',2,x,y);}
  else{pointer.leftDoubleClick();step();}
  assert.equal(w.shell.leftDouble[0],1);
 }
 firstTap(240,200);whistle(240,200);
 assert.deepEqual(cat.responsePacket.slice(0,3),[5,15,213]);
 assert.deepEqual([cat.gs.state,cat.targetType],[13,5]);
 // Allow the first whistle’s native 112-tick cooldown to expire.
 for(let tick=0;tick<113;tick++)step();
 firstTap(750,240);
 const mood=cat.sliders[11].value,fear=cat.sliders[7].value;
 whistle(750,240);
 assert.deepEqual(cat.responsePacket.slice(0,3),[5,15,200]);
 assert.deepEqual([cat.sliders[11].value,cat.sliders[7].value],[Math.min(100,mood+30),Math.max(0,fear-25)]);
 assert.deepEqual([cat.gs.state,cat.targetType,cat.field94b5],[14,5,5]);
 const handX=w.resolveSprite(5).middle.x,startDistance=Math.abs(cat.middle.x-handX);
 let walked=false;
 for(let i=0;i<120&&!walked&&cat.gs.state===14;i++){
  step();walked=cat.sm.state===25&&Math.abs(cat.middle.x-handX)<startDistance;
 }
 assert.ok(walked,'Skorch moved across the playpen toward the whistling hand');
 const coat=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3],[3,4,8,9],0);
 assert.ok(coat,'the following Skorch has an exposed coat patch');assert.equal(w.held,0);
 if(touch)touch('pointerdown',3,coat.x,coat.y);
 else{pointer.moveTo(coat.x,coat.y);pointer.leftDown();}
 step();
 assert.deepEqual(Array.from(cat.gs.history.slice(0,2)),[6,14],
  'Skorch accepts a free-hand stroke while following the player’s whistle');
 assert.deepEqual([cat.held,w.shell.left[0]],[0,1]);
 if(touch)touch('pointerup',3,coat.x,coat.y);else pointer.leftUp();
 step();assert.deepEqual([w.shell.left[0],w.shell.right[0]],[0,0]);
});

test('stock 102 plays action 996 after a playpen whistle, accepts tickling and returns through the funnel',originalWalret,async()=>{
 const {w,step,pointer}=await hatchFirstRetailEgg('102','DA',57005,scene=>{
  scene.deferAmbientGestures=true;
  const bytes=readFileSync(new URL('eggs/102/odx/text/DA.rdb',tree));
  scene.eggBrainTables=new Map([['DA',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
  scene.creatureProfiles={toyOptions:new Map([[0x81,scene.eggs[0].tray-1]])};
 });
 const {cat}=w,trace=cat.being.sprite.trace=[];
 pointer.moveTo(240,200);step();pointer.leftDoubleClick();step();
 for(let i=0;i<20&&!trace.some(([verb,id])=>verb==='play'&&id===996);i++)step();
 assert.ok(w.brain.history.some(row=>row[1]===15&&row[2]===294),JSON.stringify(w.brain.history));
 assert.deepEqual(cat.responsePacket.slice(1,3),[15,294]);
 assert.deepEqual([cat.gs.state,cat.sm.state],[26,79]);
 assert.ok(trace.some(([verb,id])=>verb==='play'&&id===996));
 const balls=[36,4,5,30,31,7,8,9,10,11,29,2,3],regions=[3,4,8,9];
 const touch=bindStageTouch(w,pointer);
 let point=exposedPetContact(cat.being,balls,regions,0);
 assert.ok(point,'action 996 must expose a coat ball for the stroke');
 touch('pointerdown',1,point.x,point.y);step();
 assert.deepEqual([cat.gs.state,cat.sm.state],[6,47]);
 assert.equal(cat.gs.history[1],26);
 for(let tick=0;tick<100&&cat.sm.state===47;tick++){
  const next=exposedPetContact(cat.being,balls,regions,tick%7-3);
  if(next){point=next;touch('pointermove',1,point.x,point.y);}
  step();
 }
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.pettingHistory[0]],[6,48,2]);
 const reverse=[...balls].reverse(),{sprite,body}=cat.being;
 // 1160:0a3d queues action 112 for contact history 3 when the stroke
 // loses contact. The finger can still be down while the body moves.
 // DA.scp action 112/0 is sequence2(7380,7405).
 const tickleFrames=new Set();
 for(let tick=0;tick<1000&&cat.gs.state===6&&tickleFrames.size<2;tick++){
  const next=exposedPetContact(cat.being,tick%2?balls:reverse,regions,tick%9-4);
  if(next){point=next;touch('pointermove',1,point.x,point.y);}
  step();
  const frame=body.state[0];
  if(cat.sm.state===48&&cat.pettingHistory[0]===3&&sprite.action===112&&cat.shown&&frame>=7380&&frame<=7405){
   assert.deepEqual([w.shell.left[0],cat.held],[1,0]);
   tickleFrames.add(frame);
  }
 }
 assert.equal(tickleFrames.size,2,'expected the promoted stroke to play two visible action 112 poses');
 touch('pointerup',1,point.x,point.y);step();
 assert.deepEqual([w.shell.left[0],w.shell.right[0],cat.held],[0,0,0]);
 for(let i=0;i<900&&cat.gs.state===6;i++)step();
 assert.notEqual(cat.gs.state,6,'102 must finish the released stroke before being picked up');

 const at=oddballzCreatureBallPoint(cat.being,36);
 touch('pointerdown',2,at.x,at.y);step();
 touch('pointerdown',3,at.x+20,at.y+20);step();step();
 assert.deepEqual([cat.sm.state,cat.held,w.held],[35,1,1]);
 const x=w.shelf.rect.left+40,y=w.shelf.rect.top-80;
 touch('pointermove',2,x,y);step();step();assert.equal(w.crate.funnel,1);
 touch('pointerup',3,at.x+20,at.y+20);step();step();
 touch('pointerup',2,x,y);
 for(let i=0;i<180&&w.crate.out.length;i++)step();
 assert.deepEqual([cat.inEgg,cat.shown,w.held,w.crate.out,w.crate.tray],[1,0,0,[],w.scene.eggs[0].tray]);
});
test('the stock Grub Jar runs out and offers the returned Grub again after a funnel drop',originalWalret,async()=>{
 const game=modernEggWorld('WALRET','WA',1,true,await loadStockOddballzTransformResolver(),[],useRetailWalretBrain);
 const {w,pointer,step}=game,jar=w.resolveSprite(15),grubs=w.foodOwners.filter(g=>g.type<=11);
 const released=[];
 for(const x of [250,450,650]){
  const grub=takeTrainingGrub(game);
  assert.ok(!released.includes(grub));released.push(grub);
  pointer.moveTo(x,260);step();step();pointer.leftUp();step();
  assert.deepEqual([grub.held,grub.holder],[0,null]);
 }
 assert.equal(released.length,grubs.length);
 pointer.moveTo(jar.middle.x,jar.middle.y);step();pointer.leftDown();step();
 assert.deepEqual([w.held,jar.held,jar.holder===w.shelf],[0,0,true]);
 assert.ok(grubs.every(grub=>!grub.held&&grub.sm.state!==1));
 pointer.leftUp();step();
 const returned=released[2],point=returned.middle;
 pointer.moveTo(point.x,point.y);step();pointer.leftDown();step();
 assert.deepEqual([returned.held,returned.sm.state],[1,6]);
 pointer.moveTo(w.shelf.rect.left+50,w.shelf.rect.top-80);step();step();
 assert.equal(w.crate.funnel,1);
 pointer.leftUp();step();
 assert.deepEqual([returned.held,returned.sm.state,w.crate.funnelBusy],[0,8,1]);
 for(let i=0;i<60&&returned.sm.state!==1;i++)step();
 assert.deepEqual([returned.sm.state,returned.shown,returned.holder===w.resolveSprite(3),w.crate.funnel],[1,0,true,0]);
 assert.deepEqual(grubs.filter(grub=>grub.sm.state===1).map(g=>g.type),[returned.type]);
 assert.equal(takeTrainingGrub(game),returned);
 assert.deepEqual([returned.shown,returned.held,returned.sm.state],[1,1,6]);
 pointer.leftUp();step();
});
function holdJarGrubForTrick(game,followHead=false){
 const {w,pointer,step}=game,grub=takeTrainingGrub(game);
 assert.notEqual(grub.field7f71,w.cat.field9225,'a poison Grub immediately exits local 99');
 assert.notEqual(grub.type,w.cat.field921d+8,'the favorite Grub provokes a separate food response');
 pointer.moveTo(w.cat.middle.x+16,w.cat.middle.y);
 step();
 assert.equal(w.cat.targetType,grub.type);
 assert.equal(w.cat.gs.state,41,'the stage enters the held-food training state');
 assert.ok([24,25,99].includes(w.cat.sm.state),'the Cat approaches the Grub or starts the selected trick');
 for(let tick=0;tick<220&&w.cat.sm.state!==99;tick++){
  if(followHead){
   // GS41 gives targetSprite4 the base dimensions and divisor 4. Hold
   // the actual Grub in front of the moving head, allowing for its grip.
   const {cat}=w,reach=cat.being.body.targetRectangle(cat.baseSize.width,cat.baseSize.height,4);
   pointer.moveTo(pointer.x+((reach.left+reach.right)>>1)-grub.middle.x,
                  pointer.y+((reach.top+reach.bottom)>>1)-grub.middle.y);
  }
  step();
 }
 if(w.cat.sm.state!==99){
  const {cat}=w,{sprite,body}=cat.being;
  assert.fail('Held Grub could not start its trick: '+JSON.stringify({global:cat.gs.state,local:cat.sm.state,
   target:cat.field94b5,vmTarget:sprite.targetSprite?.type,grub:grub.middle,cat:cat.middle,
   window:body.targetRectangle(cat.baseSize.width,cat.baseSize.height,4),yaw:body.state[9],
   approach:cat.field94b9,walks:cat.field93e7,actions:sprite.history.slice(0,5),events:cat.heard.slice(-10)}));
 }
 assert.deepEqual(w.cat.responsePacket.slice(0,2),[grub.type,25+(grub.type-9)*5]);
 const [,event,response]=w.cat.responsePacket,bank=w.brain.events;
 const row=new DataView(bank.buffer,bank.byteOffset+event*20,20);
 const slot=[2,8,14].find(offset=>row.getInt16(offset,true)===response);
 assert.ok(slot,'the performing response belongs to the Grub event');
 const before=row.getInt16(slot+2,true);
 return {grub,event,response,row,slot,before};
}

async function hatchJesterForGrub(profileServices){
 const game=await hatchFirstRetailEgg('JESTER','JE',1,scene=>{
  Object.assign(scene,profileServices);
  const bytes=readFileSync(new URL('eggs/JESTER/odx/text/JE.rdb',tree));
  scene.eggBrainTables=new Map([['JE',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 for(let i=0;i<240&&game.w.cat.gs.state===28;i++)game.step();
 return game;
}

test('stock Jester follows a withheld Jar Grub after finishing its unrewarded trick',originalWalret,async t=>{
 const {indexedDB}=memoryOrigin(),doc=new EventTarget(),profileServices={};
 let game,hiddenWrite;
 const close=await bindOddballzCreatureProfiles(profileServices,{doc,openStorage:()=>openOddballzStorage({indexedDB}),onFailure:assert.fail,
  checkpoint:options=>{hiddenWrite=game.w.checkpointActiveCreature(options);}});
 t.after(close);
 game=await hatchJesterForGrub(profileServices);
 const {w,pointer,step}=game,{cat}=w;
 const {grub,row,slot,before,response,event}=holdJarGrubForTrick(game,true);
 const x=cat.middle.x<w.stage.width/2?w.stage.width-75:75,y=Math.min(cat.middle.y,w.shelf.rect.top-60);
 pointer.moveTo(x,y);step();
 assert.ok(Math.hypot(cat.middle.x-grub.middle.x,cat.middle.y-grub.middle.y)>300,'the held Grub moved out of trick range');
 let origin=null,walked=false;
 for(let tick=0;tick<300&&!walked;tick++){
  step();assert.deepEqual([grub.held,w.shell.left[0]],[1,1]);
  if(cat.gs.state!==41||cat.field94b5!==grub.type||![24,25].includes(cat.sm.state))continue;
  origin??={...cat.middle};
  if(cat.sm.state===25)walked=(cat.middle.x-origin.x)*Math.sign(x-origin.x)>8;
 }
 const rate=cat.being.model.learningRate;
 assert.equal(row.getInt16(slot+2,true),before>rate?before-rate:2*rate,'the unrewarded trick weakened its selected row');
 if(before>rate)assert.equal(row.getInt16(slot,true),response);
 assert.ok(walked,'Jester should walk back toward the withdrawn reward: '+JSON.stringify({global:cat.gs.state,local:cat.sm.state,target:cat.field94b5,origin,cat:cat.middle,grub:grub.middle}));
 // A suspended tab may never receive pagehide. Read Jester's changed trick
 // from a separate connection while the playpen still owns the held Grub.
 doc.visibilityState='hidden';doc.dispatchEvent(new Event('visibilitychange'));await hiddenWrite;
 const reopened=await openOddballzStorage({indexedDB});
 try{
  const {learned}=await reopened.readCreatureProfiles(),saved=learned.get('JE').events;
  const restored=new DataView(saved.buffer,saved.byteOffset+event*20,20);
  assert.equal(restored.getInt16(slot+2,true),row.getInt16(slot+2,true));assert.equal(grub.held,1);
 }finally{reopened.close();}
 pointer.leftUp();step();
});

test('stock Modvark reacts to the player shaking the empty hand',originalWalret,async()=>{
 const {w,pointer,step}=await hatchFirstRetailEgg('MODVARK','AE',2,scene=>{
  const bytes=readFileSync(new URL('eggs/MODVARK/odx/text/AE.rdb',tree));
  scene.eggBrainTables=new Map([['AE',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {cat}=w,trace=cat.being.sprite.trace=[];
 const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+16*20,20);
 assert.deepEqual([2,8,14].map(offset=>row.getInt16(offset,true)),[216,188,209]);
 const begin=cat.heard.length;
 for(let tick=0;tick<210&&cat.field9273!==188;tick++){
  pointer.moveTo(tick%2?700:730,450);step();
 }
 assert.ok(cat.heard.slice(begin).some(([kind,id])=>kind==='event'&&id===16));
 assert.deepEqual(cat.responsePacket.slice(0,3),[5,16,188]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,cat.sliders[11].value],[26,79,5,50]);
 const action=trace.find(([verb,id])=>verb==='play'&&id===862);
 assert.equal(action?.[2],0);
 // AE.scp 862/0 calls action 216, displaying sequence 1876..1896.
 const poses=[cat.being.body.state[0]];
 for(let i=0;i<60&&cat.field9273===188&&poses.at(-1)!==1878;i++){step();poses.push(cat.being.body.state[0]);}
 assert.deepEqual([cat.shown,...poses.slice(-2)],[1,1877,1878],JSON.stringify(poses));
});

function hatchStockFeedingDynaroo(prepareScene,beforeStep){
 return hatchFirstRetailEgg('DYNAROO','DI',1,scene=>{
  const bytes=readFileSync(new URL('eggs/DYNAROO/odx/text/DI.rdb',tree));
  scene.eggBrainTables=new Map([['DI',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
  prepareScene?.(scene);
 },beforeStep);
}

test('stock Dynaroo approaches and greets the Atomic Ball the player lifts from the shelf',originalWalret,async t=>{
 const records=JSON.parse(readFileSync(new URL('index.json',tree))).creatures;
 const {w,pointer,step}=await hatchAtStageRate(t)('DYNAROO','DI',2,scene=>{
  scene.eggs[0].name=records.find(egg=>egg.code==='DI').name;
  const bytes=readFileSync(new URL('eggs/DYNAROO/odx/text/DI.rdb',tree));
  scene.eggBrainTables=new Map([['DI',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 },otherRetailTrayEggs(records,'DI'));
 const {cat,atomicBall:ball}=w;
 assert.equal(cat.being.model.oddLoveBreedName,'Modvark');
 assert.equal(cat.hasOddLovePartner,true);
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 const actions=cat.being.sprite.trace=[];
 const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+99*20,20);
 assert.deepEqual([2,8,14].map(offset=>row.getInt16(offset,true)),[200,-1,-1]);
 pointer.moveTo(ball.middle.x,ball.middle.y);step();pointer.leftDown();step();
 assert.deepEqual([ball.held,...cat.responsePacket.slice(0,3)],[1,19,99,200]);
 pointer.moveTo(Math.trunc(w.stage.width/2),Math.trunc(w.stage.height/2));step();
 const seen=new Set();let offered=false;
 for(let i=0;i<220&&cat.gs.state===14&&!actions.some(([verb,id])=>verb==='play'&&id===925);i++){
  seen.add(cat.sm.state);
  // Let Dynaroo walk into the room, then bring the held ball up to its
  // face. The native script tests against a rectangle projected from the
  // head, so a ball parked at the room's centre can stay out of reach.
  if(cat.sm.state===25&&Math.hypot(cat.middle.x-ball.middle.x,cat.middle.y-ball.middle.y)<160){
   const face=oddballzCreatureBallPoint(cat,cat.being.model.keyBalls.nose);
   pointer.moveTo(pointer.x+face.x-ball.middle.x,pointer.y+face.y-ball.middle.y);
   offered=true;
  }
  step();
 }
 assert.ok(offered&&seen.has(25)&&actions.some(([verb,id])=>verb==='play'&&id===925),
  JSON.stringify({offered,locals:[...seen],packet:cat.responsePacket,cat:cat.middle,toy:ball.middle,contact:cat.field94b9,pan:cat.being.state[9]}));
 assert.equal(ball.held,1);pointer.leftUp();step();assert.equal(ball.held,0);
});

test('stock Dynaroo accepts a coat stroke once the captured Jar Grub has disappeared',originalWalret,async()=>{
 const game=await hatchStockFeedingDynaroo(),{w,pointer,step}=game,{cat}=w;
 const {grub}=trainWithJarGrub(game,true);
 let captured=false;
 for(let tick=0;tick<480;tick++){
  if(cat.gs.state===1&&cat.sm.state===7&&cat.attachedType===grub.type)captured=true;
  if(captured&&grub.behavior.state===1)break;
  step();
 }
 assert.equal(captured,true,'Dynaroo caught the released Grub in its mouth');
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,cat.attachedType,w.held],[1,7,grub.type,0,0]);
 assert.deepEqual([9,10,11].map(id=>w.resolveSprite(id).behavior.state),[1,1,1]);
 const point=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3],[3,4,8,9],0);
 assert.ok(point,'the feeding Dynaroo exposes a coat ball');
 const touch=bindStageTouch(w,pointer);
 touch('pointerdown',2,point.x,point.y);step();
 assert.deepEqual([...cat.gs.history.slice(0,2)],[6,1]);
 assert.deepEqual([cat.attachedType,cat.trackAttachment,grub.behavior.state],[0,0,1]);
 touch('pointerup',2,point.x,point.y);step();
});

test('stock Dynaroo eats a Jar Grub released by the hand and reacts to its actual flavor',originalWalret,async()=>{
 const {read,hashes,bundle}=stockSharedWaveBundle(['SWAL3','SWAL4'],['EATG5','EATG6','EATG7','EATG8','SWAL2']);
 const resources=await loadOddballzShelfWaves(bundle),voices=new Map(stockTraySound('DI').waves);
 const table=stockTraySound('DI').table.toString('latin1').split(/\r?\n/);
 const module='eggs/DYNAROO/odd',entries=JSON.parse(read(module+'/module.json')).entries;
 const mealSlots=new Map();
 for(const id of [168,169,170,171,27,28,29,30,131,132,133,275]){
  const name=table[id+1].trim(),stem=name.split('\\').at(-1).slice(0,-4);
  if(name.startsWith('SOUNDS\\')){assert.ok(hashes.has(stem),name);mealSlots.set(id,hashes.get(stem));continue;}
  const row=entries.find(r=>r.type==='WAV'&&r.name===stem);assert.ok(row,name);
  voices.set(stem,read(module+'/'+row.file));mealSlots.set(id,row.sha256);
 }
 resources.eggWaves=new Map([['DI',voices]]);
 let ticks=100;const heard=[];
 const game=await hatchStockFeedingDynaroo(scene=>{
  scene.createShelfSound=rng=>createOddballzShelfSound(resources,{running:true,playWave(bytes){
   if(bytes)heard.push(createHash('sha256').update(bytes).digest('hex'));return 1;
  }},rng,()=>ticks);
 },()=>{ticks+=30;});
 const {w,step}=game,{cat}=w;
 const {grub,event:trick,response,before,after,row}=trainWithJarGrub(game,true);
 // Each Jar occupant has its own flavor and two rows in DI.RDB. The
 // normal Jar draw chooses which stock rows the release exercises.
 const food={
  9:{flavor:7,event:24,tricks:[260,257,254],reactions:[233,239]},
  10:{flavor:11,event:29,tricks:[259,255,253],reactions:[232,239]},
  11:{flavor:5,event:34,tricks:[258,252,256],reactions:[235,217]},
 }[grub.type];
 assert.ok(food,'the Jar offered one of its three stock Grubs');
 const {event,flavor,tricks,reactions}=food;
 assert.deepEqual([grub.field7f71,cat.field9225,trick],[flavor,2,event+1]);
 assert.equal(grub.held,0);
 const seen=new Set(),start=heard.length;
 for(let i=0;i<480&&cat.responsePacket[1]!==event;i++){
  seen.add([cat.gs.state,cat.sm.state,cat.targetType].join('/'));step();
 }
 assert.ok(w.brain.recent.some(([id,taste])=>id===event&&taste===flavor),JSON.stringify([...seen]));
 assert.ok(tricks.includes(response),'the performed trick belongs to the offered Grub');
 assert.deepEqual([before,after],[10,35]);
 assert.deepEqual([2,8,14].map(at=>[row.getInt16(at,true),row.getInt16(at+2,true)]),
  tricks.map(id=>[id,id===response?35:10]));
 assert.ok(reactions.includes(cat.responsePacket[2]),'Dynaroo selected a reaction from its authored swallow row');
 assert.deepEqual(cat.responsePacket,[grub.type,event,cat.responsePacket[2],-1,-1,100,112]);
 assert.deepEqual([...seen],['1/2','1/3','1/7','7/23'].map(state=>state+'/'+grub.type));
 const bite=new Set([168,169,170,171,27,28,29,30].map(id=>mealSlots.get(id)));
 const swallow=new Set([131,132,133,275].map(id=>mealSlots.get(id)));
 const meal=heard.slice(start).filter(hash=>bite.has(hash)||swallow.has(hash));
 assert.deepEqual(meal.map(hash=>bite.has(hash)?'bite':'swallow'),['bite','swallow'],JSON.stringify(meal));
});

test('stock Jester interrupts its trick when the player shakes the held Jar Grub',originalWalret,async()=>{
 const game=await hatchJesterForGrub();
 const {w,pointer,step}=game,{cat}=w,{sprite}=cat.being;
 const trace=sprite.trace=[];
 const {grub,event,response}=holdJarGrubForTrick(game,true);
 const choices={25:[268,257,255],30:[259,261,253],35:[258,252,256]};
 assert.ok(choices[event]?.includes(response),'Jester selected a trick from its held-Grub row');
 const action=response<=261?913+response-252:963+response-262;
 assert.ok(trace.some(([verb,id])=>verb==='play'&&id===action),'Jester started its authored trick');
 const x=pointer.x,y=pointer.y;let interrupted=false,finished=false;
 for(let tick=0;tick<120&&!finished;tick++){
  pointer.moveTo(x+(tick%2?6:-6),y);
  // +20c evaluates short direction runs in the preceding block of 20.
  const directions=cat.cursorDirections;
  let turns=0,repeats=0;
  for(let i=1;i<20;i++){
   if(directions[i]===directions[i-1])repeats++;
   else{if(repeats<4)turns++;repeats=0;}
  }
  const evaluate=cat.field93ab===20&&cat.sm.state===99&&turns>=10;
  const start=trace.length;
  step();
  assert.deepEqual([grub.held,w.shell.left[0]],[1,1]);
  const consumed=trace.slice(start).some(([verb,name,value])=>verb==='verb'&&name==='disableFudgeAim1'&&value===0);
  if(evaluate&&cat.field93ab===0){
   // 10e0:052f calls +70(0). Its VM tail disables fudge aiming and
   // aligns the next pose; dropping the Grub would instead reward the trick.
   const stack=sprite.levels[0];
   const pending=stack.words[stack.top-3]===OP.disableFudgeAim&&stack.words[stack.top-2]===0&&stack.words[stack.top-1]===OP.alignScripts;
   interrupted||=pending||consumed;
  }
  finished=interrupted&&consumed;
 }
 assert.ok(finished,'expected Jester to finish its interrupted action while the hand still held the Grub; '+JSON.stringify({event,response,local:cat.sm.state,interrupted,recent:trace.slice(-8)}));
 pointer.leftUp();step();
});

function trainWithJarGrub(game,followHead=false){
 const {w,pointer,step}=game;
 const {grub,event,response,row,slot,before}=holdJarGrubForTrick(game,followHead);
 pointer.leftUp();
 for(let tick=0;tick<5&&grub.held;tick++)step();
 assert.equal(grub.held,0);
 assert.equal(row.getInt16(slot+2,true),before+w.cat.being.model.learningRate);
 assert.notEqual(w.cat.sm.state,99,'the Cat leaves the trick when it reacts to the nearby reward');
 step();
 assert.equal(row.getInt16(slot+2,true),before+w.cat.being.model.learningRate,'the following tick adds no second reward');
 return {grub,event,response,row,slot,before,after:row.getInt16(slot+2,true)};
}

async function walretStorageVisit(indexedDB,work,initialize,seed=1){
 const store=await openOddballzStorage({indexedDB}),writes=[];
 try{
  const profiles=await store.readCreatureProfiles();
  const game=hatchModernWalret(seed,true,()=>null,scene=>{
   scene.creatureProfiles=profiles;
   if(initialize)initialize(scene,profiles);
   scene.writeCreatureProfile=delta=>{const write=store.writeCreatureProfile(delta);writes.push(write);return write;};
  });
  return work(game,profiles,()=>{
   const count=writes.length;game.w.checkpointActiveCreature();assert.equal(writes.length,count+1);
  });
 }finally{try{await Promise.all(writes);}finally{store.close();}}
}

function verifyWalretTrickOnHatch({w,step},reward){
 const {cat}=w,trace=cat.being.sprite.trace=[];
 for(let tick=0;tick<300&&cat.sm.state===0x53;tick++)step();
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field9273],[26,79,reward.response]);
 const action=reward.response<=261?913+reward.response-252:963+reward.response-262;
 assert.ok(trace.some(([kind,id])=>kind==='play'&&id===action),'the learned stock action ran on rehatch');
}

for(const [title,almostLearned] of [
 ['rewards the performed trick and preserves its weight after reopening',false],
 ['finishes learning a trick and performs it at the next hatch',true],
])test('holding a Grub from the Jar near Walret '+title,originalWalret,async()=>{
 const {indexedDB}=memoryOrigin();
 const reward=await walretStorageVisit(indexedDB,(game,profiles,checkpoint)=>{
  const {w,step}=game,{grub,event,response,row,slot,after}=trainWithJarGrub(game);
  const rewardedState=w.cat.gs.state,biteEvent=24+5*(grub.type-9);
  let ateGrub=false,biteHeard=false;
  for(let tick=0;tick<180&&!(tick>=60&&ateGrub&&biteHeard);tick++){
   step();
   biteHeard||=w.brain.recent.some(([id,flavor])=>id===biteEvent&&flavor===grub.field7f71);
   if(grub.shown===0&&grub.holder===w.resolveSprite(3)&&grub.behavior.state===1&&grub.sm.state===1)ateGrub=true;
  }
  assert.ok(w.cat.active,`Walret remains active after its food reaction in global ${rewardedState}`);
  assert.ok(ateGrub,'the released Grub returns to its hidden owner during the eating animation');
  assert.ok(biteHeard,`Walret should register event ${biteEvent} for the released Grub`);
  assert.equal(row.getInt16(slot+2,true),after,'leaving the Grub in the room does not add rewards');
  checkpoint();return {event,response,slot,after};
 },(scene,profiles)=>{
  scene.deferAmbientGestures=true;
  if(!almostLearned)return;
  const brain=structuredClone(scene.brainDefaults),row=new DataView(brain.events.buffer,brain.events.byteOffset+25*20,20);
  for(const offset of [4,10,16])row.setInt16(offset,65,true);
  profiles.learned.set('WA',brain);
 },2);
 await walretStorageVisit(indexedDB,game=>{
  const bank=game.w.brain.events,row=new DataView(bank.buffer,bank.byteOffset+reward.event*20,20);
  assert.deepEqual([row.getInt16(reward.slot,true),row.getInt16(reward.slot+2,true)],[reward.response,reward.after]);
  if(almostLearned){assert.equal(reward.after,70);verifyWalretTrickOnHatch(game,reward);}
 },scene=>{scene.deferAmbientGestures=true;},2);
});

test('retail Walret learns its authored Grub Jar response from 10 to 15 and restores it from IndexedDB',originalWalret,async()=>{
 const {indexedDB}=memoryOrigin(),source=readFileSync(new URL('eggs/WALRET/odx/text/WA.rdb',tree));
 const install=scene=>{
  scene.deferAmbientGestures=true;
  const bank=readOddballzSpeciesBrain(source,scene.brainDefaults);
  assert.ok(bank);
  scene.eggBrainTables=new Map([['WA',{RDB:bank}]]);
 };
 const trickRows=bytes=>{
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),rows=[];
  for(const event of [25,30,35])for(const offset of [2,8,14]){
   const at=20*event+offset;
   rows.push([event,view.getInt16(at,true),view.getInt16(at+2,true)]);
  }
  return rows;
 };
 const earned=await walretStorageVisit(indexedDB,(game,_profiles,checkpoint)=>{
  const before=trickRows(game.w.brain.events);
  assert.deepEqual(before,[[25,256,10],[25,255,10],[25,254,10],
   [30,253,10],[30,252,10],[30,260,10],[35,258,10],[35,259,10],[35,257,10]]);
  const {event,response,before:initial,after}=trainWithJarGrub(game,true);
  assert.deepEqual([initial,after],[10,15]);
  const expected=before.map(([id,action,weight])=>[id,action,id===event&&action===response?15:weight]);
  assert.deepEqual(trickRows(game.w.brain.events),expected);
  checkpoint();return expected;
 },install,2);
 await walretStorageVisit(indexedDB,({w},profiles)=>{
  assert.deepEqual(trickRows(profiles.learned.get('WA').events),earned);
  assert.deepEqual(trickRows(w.brain.events),earned);
 },install);
});

test('fresh Walret learns a stock trick from 30 to 70 through player rewards across IndexedDB visits and performs it on rehatch',
 {...originalWalret,timeout:60000},async()=>{
 const {indexedDB}=memoryOrigin(),weights=new Map();
 let learned;
 for(let visit=0;visit<24&&!learned;visit++){
  await walretStorageVisit(indexedDB,(game,profiles,checkpoint)=>{
   for(const saved of weights.values()){
    const bytes=game.w.brain.events,row=new DataView(bytes.buffer,bytes.byteOffset+saved.event*20,20);
    assert.deepEqual([row.getInt16(saved.slot,true),row.getInt16(saved.slot+2,true)],[saved.response,saved.after]);
   }
   let trained;
   try{trained=trainWithJarGrub(game,true);}catch(error){
    throw Error('Walret default-table visit '+(visit+1)+'; previous rewards '+JSON.stringify([...weights.values()]),{cause:error});
   }
   const {event,response,slot,before,after}=trained,key=event+'/'+response;
   assert.equal(before,weights.get(key)?.after??30);
   assert.equal(after,before+5);
   const reward={event,response,slot,after};weights.set(key,reward);
   checkpoint();
   if(after===70)learned=reward;
  },(scene,profiles)=>{
   scene.deferAmbientGestures=true;
   assert.equal(profiles.learned.has('WA'),visit!==0);
  },visit===0?2:1);
 }
 assert.ok(learned,'24 visits should teach at least one of the stock tricks');
 await walretStorageVisit(indexedDB,(game,profiles)=>{
  const saved=profiles.learned.get('WA').events,row=new DataView(saved.buffer,saved.byteOffset+learned.event*20,20);
  assert.deepEqual([row.getInt16(learned.slot,true),row.getInt16(learned.slot+2,true)],[learned.response,70]);
  verifyWalretTrickOnHatch(game,learned);
 },scene=>{scene.deferAmbientGestures=true;});
});

test('a hand-rewarded Lips trick gains thirty points and survives funnel return into a fresh playpen',originalWalret,async()=>{
 const {indexedDB}=memoryOrigin(),store=await openOddballzStorage({indexedDB}),writes=[];
 let reward;
 try{
  const profiles=await store.readCreatureProfiles();
  const game=await hatchFirstRetailEgg('LIPS','LP',1,scene=>{
   scene.deferAmbientGestures=true;
   scene.creatureProfiles=profiles;
   scene.writeCreatureProfile=delta=>{const pending=store.writeCreatureProfile(delta);writes.push(pending);return pending;};
  });
  const {w,pointer,step}=game,{cat}=w;
  // LP.lnz specifies poison flavor 7 and learning rate 30. Neither Lips
  // nor MASTER.lnz defines a favorite Grub. This first offer is edible.
  assert.deepEqual([cat.field921d,cat.field9225,cat.being.model.learningRate],[0,7,30]);
  reward=trainWithJarGrub(game,true);
  assert.deepEqual([reward.grub.type,reward.grub.field7f71],[10,11]);
  assert.deepEqual([reward.before,reward.after],[30,60]);
  const p=oddballzCreatureBallPoint(cat,36);
  pointer.moveTo(p.x,p.y);pointer.rightDown();step();
  assert.equal(cat.held,1);
  pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();
  assert.equal(w.crate.funnel,1);pointer.rightUp();step();step();
  for(let tick=0;tick<180&&!cat.inEgg;tick++)step();
  assert.deepEqual([cat.inEgg,w.crate.out.length,w.egg.holder===w.shelf],[1,0,true]);
 }finally{try{await Promise.all(writes);}finally{store.close();}}
 const reopened=await openOddballzStorage({indexedDB});
 try{
  const profiles=await reopened.readCreatureProfiles();
  const {w}=await hatchFirstRetailEgg('LIPS','LP',1,scene=>{scene.creatureProfiles=profiles;});
  for(const bank of [profiles.learned.get('LP').events,w.brain.events]){
   const row=new DataView(bank.buffer,bank.byteOffset+reward.event*20,20);
   assert.deepEqual([row.getInt16(reward.slot,true),row.getInt16(reward.slot+2,true)],[reward.response,60]);
  }
 }finally{reopened.close();}
});

function assertRehatchEnteredIdle(cat){
 // The retail idle chooser can enter its selected global during idle entry.
 // The newest egg-state transition records the hatch destination in either case.
 const egg=cat.gs.history.indexOf(28);
 assert.ok(egg>0,'the returning egg completed its global transition');
 assert.equal(cat.gs.history[egg-1],5,'the returning egg entered idle');
}

function assertReturningPoseDrawn(w,background,empty){
 const {surface}=drawOddballzWorld(w,background),r=w.cat.being.rect;
 assert.ok(r.right<w.shelf.rect.left,'the returning creature is clear of the Incubator');
 let changed=0;
 for(let y=Math.max(0,r.top);y<Math.min(r.bottom,surface.height);y++){
  for(let x=Math.max(0,r.left);x<Math.min(r.right,surface.width);x++){
   const at=y*surface.width+x;if(surface.pixels[at]!==empty[at])changed++;
  }
 }
 assert.ok(changed>0,'the returning creature changed the playpen pixels inside its published pose');
}

for(const [code,directory] of [['QP','QUADRPUS'],['AN','ZOTT'],['DI','DYNAROO'],['AE','MODVARK']]){
 test(code+' retail funnel recall carries the creature home and displays its second hatch',originalWalret,async()=>{
  const pictures=await openStockOddballzPictures(),read=name=>readFileSync(new URL(name,tree));
  const eggDir='eggs/'+directory+'/odd';
  const {w,pointer,step}=modernEggWorld(directory,code,1,false,null,[],scene=>{
   const rgb=readOddballzPalette(read('common/base/text/PAL.out'));
   scene.colours=oddballzColourLookup(rgb);scene.drawing.index=scene.colours.index;
   scene.shelf=pictures.filmstrip('common/base','SHLF');scene.funnel=pictures.filmstrip('common/base','FUNL');
   scene.eggs[0].filmstrip=pictures.filmstrip(eggDir,code);
   const body=scene.creatures.get(code),materials=new Map();
   body.textures=n=>{
    const name=body.model.textureList[n].name.split('\\').at(-1).toUpperCase();
    if(!materials.has(name))materials.set(name,readOddballzTexture(pictures.bitmap('art/textures/'+name),rgb,scene.colours));
    return materials.get(name);
   };
   const bank=readOddballzSpeciesBrain(read('eggs/'+directory+'/odx/text/'+code+'.rdb'),scene.brainDefaults);
   assert.ok(bank);scene.eggBrainTables=new Map([[code,{RDB:bank}]]);
  });
  const {cat}=w,egg=w.scene.eggs[0],selected={tray:egg.tray,slot:egg.slot-1};
  function hatch(){
   const bounds=oddballzCrateRects(w.crate,w.place).slots[selected.slot];
   pointer.moveTo((bounds.left+bounds.right)>>1,(bounds.top+bounds.bottom)>>1);step();step();
   pointer.leftDown();step();
   assert.deepEqual([w.egg.held,w.egg.code,w.crate.out],[1,code,[selected]]);
   pointer.moveTo(500,360);step();step();pointer.leftUp();step();
   for(let i=0;i<500&&cat.inEgg;i++)step();
   assert.deepEqual([cat.code,cat.inEgg,cat.shown,cat.age],[code,0,1,1]);
  }
  hatch();
  const point=oddballzCreatureBallPoint(cat.being,36);
  pointer.moveTo(point.x,point.y);pointer.rightDown();step();
  assert.deepEqual([cat.held,w.held,cat.sm.state],[1,1,35]);
  pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();
  assert.equal(w.crate.funnel,1);
  pointer.rightUp();step();step();
  for(let i=0;i<180&&w.crate.out.length;i++)step();
  assert.deepEqual([cat.inEgg,cat.shown,cat.held,w.crate.out.length],[1,0,0,0]);
  assert.equal(w.catProfile.readProfileInt(20,0,selected.tray,selected.slot),1);
  const background=createOddballzSurface(w.stage.width,w.stage.height);
  const empty=drawOddballzWorld(w,background).surface.pixels.slice();
  const trace=cat.being.sprite.trace=[];
  hatch();
  const actions=trace.filter(([kind])=>kind==='play').map(([,action])=>action);
  assert.ok(actions.some(action=>[720,1008,1010].includes(action))&&!actions.includes(1020),'the saved egg ran its returning hatch action');
  assertReturningPoseDrawn(w,background,empty);
 });
}

// One return visit: Walret hatches, receives the learned Grub response under test (none, a saved profile row or eight
// rewards), goes home through the funnel and hatches again from its tray slot. 10d8:0626 consults the learned
// responses (1120:1d5a) only after rand() % 101 < 75. roll is that draw on a visit that consulted them, else null.
function hatchReturnedWalret(seed,response){
 stageElapsed=0; // Each visit starts its own playpen clock, as a test of that seed alone would.
 const {w,pointer,step}=hatchModernWalret(seed,true,()=>null),{cat}=w,being=cat.being;
 assert.equal(cat.age,1);
 if(response===252){
  for(let i=0;i<8;i++)w.brain.reinforceResponse([9,25,response],being.model.learningRate);
 }else if(response!==null){
  // Supply an existing learned profile row before the funnel saves it.
  const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+25*20,20);
  row.setInt16(2,210,true);row.setInt16(4,90,true);
 }
 const centre=oddballzCreatureBallPoint(cat,36);
 pointer.moveTo(centre.x,centre.y);pointer.rightDown();step();
 assert.deepEqual([cat.held,cat.sm.state],[1,0x23]);
 pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();
 assert.equal(w.crate.funnel,1);pointer.rightUp();step();step();
 for(let i=0;i<180&&!cat.inEgg;i++)step();
 assert.deepEqual([cat.inEgg,cat.shown,w.crate.out.length,w.egg.holder===w.shelf],[1,0,0,true]);
 w.publishShelfContents();

 const slot=oddballzCrateRects(w.crate,w.place).slots[6];
 pointer.moveTo(Math.trunc((slot.left+slot.right)/2),Math.trunc((slot.top+slot.bottom)/2));step();step();
 pointer.leftDown();step();assert.deepEqual([w.egg.code,w.shell.eggTray,w.shell.eggSlot,w.egg.held],['WA',1,6,1]);
 const trace=being.sprite.trace=[],heardAt=cat.heard.length,select=w.brain.selectHatchResponse;
 let roll=null;
 w.brain.selectHatchResponse=()=>{roll=((w.random.state>>>16)&0x7fff)%101;return select();};
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 assert.deepEqual([cat.sm.state,cat.age],[0x53,1],'the selected tray slot restores its age before exitEgg chooses an action');
 for(let i=0;i<300&&cat.inEgg;i++)step();
 assert.equal(cat.being,being);
 assert.deepEqual([cat.inEgg,cat.shown,cat.out,cat.age,w.egg.holder===w.shelf],[0,1,1,1,true]);
 const entered=trace.findLastIndex(([verb,id])=>verb==='play'&&id===0x98);
 assert.ok(entered>=0);
 const actions=trace.slice(entered+1).filter(([verb])=>verb==='play').map(([,id])=>id);
 assert.ok(!actions.includes(0x3fc),'the first-hatch action must not replay');
 // A return visit plays 720 when rand() % 101 < 33, else 1008 or 1010 by 1090:1f6d's rand() % 2. Any visit can take
 // any of the three. oddballz-hatch-fudgers.test.mjs directs those draws.
 assert.ok(actions.some(id=>[0x2d0,0x3f0,0x3f2].includes(id)),'the returning hatch played 720, 1008 or 1010');
 for(let i=0;i<300&&cat.sm.state===0x53;i++)step();
 return {cat,trace,heard:cat.heard.slice(heardAt),roll};
}
for(const [title,response,expectedAction] of [
 ['Walret hatches a second time from its returned egg with its saved age and returning-creature script',null,null],
 ['Walret recalls a saved learned response on its second hatch',210,0x15a],
 ['Walret performs its reinforced stock trick when it hatches again',252,0x391],
])test(title,originalWalret,()=>{
 // 10d8:0626 performs the learned response on 75 visits in 101. Each seed is one ordinary visit (the original seeds
 // rand() from the clock at 11a0:052e). With a learned response the test checks the first visit from seed 5 whose
 // roll is below 75. Every visit before it must end like a hatch without a learned response, with event 43 and idling.
 const declined=[];
 for(let seed=response===null?1:5;declined.length<8;seed++)try{
  const {cat,trace,heard,roll}=hatchReturnedWalret(seed,response);
  const hatchEvent=heard.some(([kind,id])=>kind==='event'&&id===43);
  if(response!==null&&roll!==null){
   assert.ok(roll<75,'the learned response follows a roll below 75');
   assert.deepEqual([cat.gs.state,cat.sm.state,cat.field9273],[26,0x4f,response]);
   assert.ok(trace.some(([verb,id])=>verb==='play'&&id===expectedAction));
   assert.ok(!hatchEvent);
   return;
  }
  assertRehatchEnteredIdle(cat);
  assert.ok(hatchEvent,'the completed hatch queued its original event');
  if(response===null)return;
  declined.push(seed);
 }catch(error){throw Error('return visit with seed '+seed,{cause:error});}
 assert.fail('no visit rolled below 75 for the learned response, seeds '+declined.join(', '));
});
for(const [from,to,outgoing,wanted,age,expected] of [
 ['WA','LP','Walret','Walret',18,[171,43]],
 ['WA','LP','Walret','Walret',17,[43]],
 ['LP','WA','Lipsoid','Lips',18,[43]],
])test('mature return hatch '+from+' to '+to+' at age '+age+' queues the authored events in order',originalWalret,()=>{
 const lips=originalEggScene('LIPS','LP').scene;
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,true,()=>null,lips.eggs);
 w.scene.creatures.set('LP',lips.creatures.get('LP'));
 w.scene.catSoundTables.set('\\ptzfiles\\odd\\lp\\lp_snd.txt',readFileSync(new URL('eggs/LIPS/odd/text/LP_SND.txt',tree)));
 const {cat}=w;
 function takeAndDrop(code){
  const egg=w.scene.eggs.find(e=>e.code===code),slot=oddballzCrateRects(w.crate,w.place).slots[egg.slot-1];
  pointer.moveTo(Math.trunc((slot.left+slot.right)/2),Math.trunc((slot.top+slot.bottom)/2));step();step();
  pointer.leftDown();step();assert.deepEqual([w.egg.code,w.egg.held],[code,1]);
  pointer.moveTo(500,360);step();step();pointer.leftUp();step();
  assert.equal(cat.sm.state,0x53);
 }
 takeAndDrop(from);
 for(let i=0;i<300&&cat.inEgg;i++)step();
 assert.deepEqual([cat.inEgg,cat.being.model.breedName],[0,outgoing]);
 const point=oddballzCreatureBallPoint(cat,36);
 pointer.moveTo(point.x,point.y);pointer.rightDown();step();assert.equal(cat.held,1);
 pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();assert.equal(w.crate.funnel,1);
 pointer.rightUp();step();step();
 for(let i=0;i<180&&!cat.inEgg;i++)step();
 assert.deepEqual([cat.inEgg,cat.previousBreedName,w.egg.holder===w.shelf],[1,outgoing,true]);
 w.publishShelfContents();
 // Seed the incoming egg's saved age and last-visit date for this session.
 const incoming=w.scene.eggs.find(e=>e.code===to);
 for(const [id,value] of [[20,age],...stockVisitDateRows()])w.catProfile.writeProfileInt(id,value,incoming.tray,incoming.slot-1);
 takeAndDrop(to);
 assert.deepEqual([cat.age,cat.being.model.oddLoveBreedName],[age,wanted]);
 const heardAt=cat.heard.length;
 for(let i=0;i<300&&cat.sm.state===0x53;i++)step();
 assertRehatchEnteredIdle(cat);assert.equal(cat.inEgg,0);
 const hatchEvents=cat.heard.slice(heardAt).filter(([kind,id])=>kind==='event'&&(id===171||id===43));
 assert.deepEqual(hatchEvents.map(([,id])=>id),expected);
});
for(const [gesture,title] of [
 ['mouse','the retail Incubator plays the refusal WAV when Lips is pressed while Walret is out'],
 ['drag','a touch starting on a second Incubator egg keeps its refusal when the finger moves before a tick'],
 ['tap','a completed tap on the edge of a second Incubator egg keeps the slot touched at press'],
])test(title,originalWalret,()=>{
 const lips=originalEggScene('LIPS','LP').scene.eggs[0];
 const wave=readFileSync(new URL('sounds/base/sounds/MUTATE18.wav',tree)),heard=[];
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,true,null,[lips],scene=>{
  scene.createShelfSound=rng=>createOddballzShelfSound({
   table:scene.stageContents.shelf.defaultSounds,bytes:new Map([['MUTATE18.WAV',wave]])
  },{running:true,playWave(bytes){if(bytes)heard.push(Buffer.from(bytes));return 1;}},rng,()=>100);
 });
 function aim(egg){
  const r=w.shelf.contents.slots[12+egg.slot];
  pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();
 }
 step();step();aim(w.crate.eggs.find(e=>e.code==='WA'));pointer.leftDown();step();
 assert.deepEqual([w.egg.code,w.egg.held],['WA',1]);
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();aim(lips);
 assert.equal(w.shelf.contents.home[12+lips.slot],1);assert.equal(heard.length,0);
 const touch=gesture==='mouse'?null:bindStageTouch(w,pointer);
 const slot=w.shelf.contents.slots[12+lips.slot],y=pointer.y;
 if(gesture==='drag'){
  touch('pointerdown',1,pointer.x,y);
  touch('pointermove',1,480,270);
 }else if(gesture==='tap'){
  touch('pointerdown',1,slot.right,y);
  touch('pointerup',1,slot.right+1,y);
 }else pointer.leftDown();
 step();
 assert.equal(heard.length,1,'the first sample must refuse the second egg');
 assert.deepEqual(heard,[wave]);
 assert.equal(new TextDecoder().decode(w.textTips.tipBuffer.subarray(0,w.textTips.tipBuffer.indexOf(0))),
  'To play with other Oddballz, first drop this one in the funnel.');
 if(gesture==='mouse'){
  // The stage may have all program TextTips and no per-egg STB files.
  // Inspect the real draw callback before this FLH-only fixture needs toy pixels.
  assert.ok(!w.scene.eggTipTables);assert.equal(w.textTips.shown,1);
  const inspected=Error('program hint painted'),background=createOddballzSurface(w.stage.width,w.stage.height);
  w.scene.textPlatform={systemColorIndex:id=>id,drawText(surface,bytes,r){
   assert.equal(new TextDecoder().decode(bytes),'To play with other Oddballz, first drop this one in the funnel.');
   assert.equal(r.bottom,w.stage.height);assert.equal(surface.pixels[w.textTips.rect.top*surface.width],0);
   throw inspected;
  }};
  assert.throws(()=>drawOddballzWorld(w,background),error=>error===inspected);
 }
 if(gesture==='drag'){
  step();assert.deepEqual([w.shell.x[0],w.shell.y[0]],[480,270]);
  touch('pointerup',1,480,270);
 }else if(gesture==='mouse')pointer.leftUp();
 step();
 assert.equal(w.shell.left[0],0);
 if(gesture==='tap')assert.deepEqual([w.shell.x[0],w.shell.y[0]],[slot.right+1,y]);
 assert.deepEqual([w.egg.code,w.egg.held,w.crate.out.length,w.shelf.contents.home[12+lips.slot]],['WA',0,1,1]);
 assert.deepEqual(heard,[wave]);
});
test('holding the stock Atomic Ball over a hatched Walret plays its growth recording as the visible creature grows',originalWalret,async()=>{
 const {bundle,hashes}=stockSharedWaveBundle(['STRETCH2','STRETCH1'],['GROW2','MUTATE11']);
 const resources=await loadOddballzShelfWaves(bundle),heard=[];
 let ticks=100;
 const {w,pointer,step}=await hatchFirstRetailEgg('WALRET','WA',1,scene=>{
  useRetailWalretBrain(scene);
  scene.createShelfSound=random=>createOddballzShelfSound(resources,{running:true,playWave(bytes){
   if(bytes)heard.push(createHash('sha256').update(bytes).digest('hex'));return 1;
  }},random,()=>ticks);
 },()=>{ticks+=40;});
 const {cat,atomicBall:ball}=w;
 pointer.moveTo(ball.middle.x,ball.middle.y);step();pointer.leftDown();step();assert.equal(ball.held,1);
 const original=cat.being.state[0x15],body=cat.being.state[7],start=heard.length;
 const names=new Map([[128,'STRETCH2'],[127,'STRETCH1'],[55,'GROW2'],[82,'MUTATE11']]);
 let id=null;
 const admit=ball.sound.admit;
 ball.sound.admit=(request,shell)=>{if(names.has(request.id))id=request.id;return admit(request,shell);};
 for(let i=0;i<90&&id===null;i++){
  pointer.moveTo(pointer.x+cat.middle.x-ball.middle.x,pointer.y+cat.middle.y-ball.middle.y);step();
 }
 assert.equal(ball.held,1);assert.ok(names.has(id),'the held ball reached a native growth cue');
 assert.ok(cat.being.state[0x15]>original&&cat.being.state[7]>body,'visible ball and model scales increased');
 assert.ok(heard.slice(start).includes(hashes.get(names.get(id))),'the selected growth recording played');
 pointer.leftUp();step();assert.equal(ball.held,0);
});
test('pressing the empty retail Flavorizer slot explains the tool while the loose Dropper stays on the floor',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,true);
 const drop=w.resolveSprite(23),tip=w.textTips,requests=[],show=tip.showTip;
 tip.showTip=id=>{requests.push(id);show(id);};
 step();step();
 const home={...drop.middle};
 pointer.moveTo(home.x,home.y);step();pointer.leftDown();step();assert.equal(drop.held,1);
 pointer.moveTo(450,400);step();step();pointer.leftUp();step();
 assert.equal(drop.holder,null);assert.equal(drop.held,0);assert.equal(w.held,0);
 requests.length=0;
 pointer.moveTo(home.x,home.y);step();
 assert.ok(!requests.includes(9029),'moving over the slot alone does not request its tool instructions');
 pointer.leftDown();step();
 assert.ok(requests.includes(9029),'the Shelf requests the Flavorizer instructions on the press');
 assert.equal(new TextDecoder().decode(tip.tipBuffer.subarray(0,tip.tipBuffer.indexOf(0))),
  'Dress up your Oddballz in wild colors and textures with the Flavorizer.');
 assert.equal(drop.holder,null);assert.equal(w.held,0);
 pointer.leftUp();step();
 const ball=w.bigMetalBall,ballHome={...ball.middle};
 pointer.moveTo(ballHome.x,ballHome.y);step();pointer.leftDown();step();assert.equal(ball.held,1);
 assert.ok(requests.includes(0x233d));
 pointer.moveTo(360,320);step();step();pointer.leftUp();step();assert.equal(ball.holder,null);
 requests.length=0;pointer.moveTo(ballHome.x,ballHome.y);step();pointer.leftDown();step();
 assert.ok(!requests.includes(0x233d),'the Seismo-Ball tip requires the ball to be home');
 pointer.leftUp();step();
 w.shell.field442=0;pointer.moveTo(home.x,home.y);step();pointer.leftDown();step();
 assert.ok(!requests.includes(9029),'disabled on-screen tips skip the slot request');
});

test('retail flavor arrows select the Dropper and its tip flavors the Lollipop and Slime separately',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(1,true,()=>null,scene=>{
  scene.colours=oddballzColourLookup(readOddballzPalette(readFileSync(new URL('common/base/text/PAL.out',tree))));
 });
 const {cat,shelf,lollipop,slimeFood}=w,dropper=w.resolveSprite(23);
 const flavors=()=>[dropper.field7f71,lollipop.field7f71,slimeFood.field7f71];
 const originalLocopop=lollipop.model.colours[6];
 function select(button){
  const r=shelf.contents.buttons[button];
  pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();
  pointer.leftDown();step();pointer.leftUp();step();
 }
 function flavorToy(toy){
  pointer.moveTo(dropper.middle.x,dropper.middle.y);step();pointer.leftDown();step();
  assert.equal(dropper.held,1);
  for(let i=0;i<30&&toy.field7f71!==dropper.field7f71;i++){
   pointer.moveTo(pointer.x+toy.middle.x-dropper.middle.x,pointer.y+toy.middle.y-dropper.middle.y-16);
   step();
  }
  assert.equal(toy.field7f71,dropper.field7f71);
  const home=shelf.contents.slots[11];
  pointer.moveTo((home.left+home.right)>>1,(home.top+home.bottom)>>1);step();pointer.leftUp();step();
  assert.equal(dropper.holder,shelf);
 }
 assert.deepEqual(flavors(),[8,8,11]);
 const previous=cat.heard.length;
 select(8);assert.deepEqual(flavors(),[9,8,11]);
 assert.ok(w.brain.recent.some(([event,flavor])=>event===14&&flavor===9));
 flavorToy(lollipop);assert.deepEqual(flavors(),[9,9,11]);
 for(let i=0;i<4;i++)select(7);
 assert.deepEqual(flavors(),[5,9,11]);
 assert.ok(w.brain.recent.some(([event,flavor])=>event===13&&flavor===5));
 flavorToy(slimeFood);assert.deepEqual(flavors(),[5,9,5]);
 assert.deepEqual([shelf.field8269,shelf.field8267],[8,4]);
 const preferences=cat.heard.slice(previous).filter(([kind,id])=>kind==='event'&&(id===13||id===14));
 assert.deepEqual(preferences.map(([,id])=>id),[14,13]);
 const redraws=[],restore=restoreColorMenu(w,()=>redraws.push(flavors())),updates=w.updates;
 const tinted=lollipop.model.colours[6];assert.notEqual(tinted,originalLocopop);
 restore('tube');
 assert.deepEqual([shelf.field8269,shelf.field8267],[8,10]);assert.equal(lollipop.model.colours[6],tinted);
 restore('lollipop');
 assert.deepEqual([shelf.field8269,shelf.field8267],[7,10]);assert.equal(lollipop.model.colours[6],originalLocopop);
 assert.deepEqual(redraws,[[5,9,11],[5,8,11]]);assert.equal(w.updates,updates);
 const grubs=[9,10,11].map(type=>w.resolveSprite(type)),eyes=[12,13].map(type=>w.resolveSprite(type));
 const eyesBefore=eyes.map(eye=>eye.field7f71);
 restore('grubz');assert.deepEqual(grubs.map(grub=>grub.field7f71),[7,5,11]);
 assert.deepEqual(eyes.map(eye=>eye.field7f71),eyesBefore);
 const writes=[];
 for(const owner of [lollipop,slimeFood,...grubs]){
  let value=owner.field7f71;
  Object.defineProperty(owner,'field7f71',{get:()=>value,set:next=>{value=next;writes.push(owner.type);},configurable:true});
 }
 restore('everything');
 assert.deepEqual(writes,[24,9,10,11,25,25]);
 assert.deepEqual(flavors(),[5,8,11]);assert.equal(w.updates,updates);
});

// DI.lnz names flavor 5 as its favorite; AE.lnz names the same flavor as poison.
// Feed both worlds the same three arrow clicks and observe the stock Brain and SCP.
for(const [directory,code,event,response,action] of [
 ['DYNAROO','DI',13,240,1018],['MODVARK','AE',14,241,1017]
])test(code+' reacts to flavor five after hatching and three ordinary shelf clicks',originalWalret,async()=>{
 const {w,pointer,step}=await hatchFirstRetailEgg(directory,code,1),{cat,shelf}=w,dropper=w.resolveSprite(23);
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 assert.notEqual(cat.gs.state,28);
 assert.equal(dropper.field7f71,8);
 const start=cat.heard.length;
 for(const flavor of [7,6,5]){
  const r=shelf.contents.buttons[7];
  pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();
  pointer.leftDown();step();pointer.leftUp();step();
  assert.equal(dropper.field7f71,flavor);
 }
 const preferences=cat.heard.slice(start).filter(([kind,id])=>kind==='event'&&(id===13||id===14));
 assert.deepEqual(preferences,[['event',event]]);
 assert.ok(w.brain.recent.some(([id,flavor])=>id===event&&flavor===5));
 assert.deepEqual([cat.field9273,cat.gs.state,cat.sm.state,cat.being.sprite.history[0]],[response,26,79,action]);
});

test('retail Walret finishes the poison swatch reaction and resumes playpen navigation',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(1,true,()=>null),{cat}=w;
 const arrow=w.shelf.contents.buttons[8];
 pointer.moveTo((arrow.left+arrow.right)>>1,(arrow.top+arrow.bottom)>>1);step();
 pointer.leftDown();step();pointer.leftUp();step();
 assert.deepEqual([w.shell.field404,cat.field9225,cat.field9273,cat.gs.state,cat.sm.state],[8,9,241,26,79]);
 assert.equal(cat.being.sprite.history[0],1017);
 for(let tick=0;tick<240&&cat.gs.state===26&&cat.sm.state===79;tick++)step();
 assert.deepEqual([cat.approach.target,cat.approach.action,cat.approach.mode],[5,147,1]);
 assert.equal(cat.gs.state,7);assert.equal(cat.being.model.field7881,0);
 const before=cat.being.sprite.updates;
 for(let i=0;i<8;i++)step();
 assert.ok(cat.being.sprite.updates>before);
});

test('retail shelf arrows select a patterned Dropper and Walret draws the saved pattern after reopening even when an older playpen closes last',originalWalret,async t=>{
 const {createOddballzPaintPreview}=await import('../../web/oddballz/texture.js');
 const {indexedDB}=memoryOrigin(),rgb=readOddballzPalette(readFileSync(new URL('common/base/text/PAL.out',tree)));
 const pictures=await openStockOddballzPictures();
 function prepare(scene){
  const colours=oddballzColourLookup(rgb);
  const decoded=new Map();
  const patterns=pictures.texturePaths.map(path=>({name:'\\'+path.replaceAll('/','\\'),get pixels(){
   if(!decoded.has(path))decoded.set(path,readOddballzTexture(pictures.bitmap(path),rgb,colours));
   return decoded.get(path);
  }}));
  // Preserve the full selector catalog while decoding only the previews used by this visit.
  colours.patterns=[];
  patterns.forEach((pattern,i)=>Object.defineProperty(colours.patterns,i,{get:()=>createOddballzPaintPreview(pattern.pixels)}));
  scene.colours=colours;scene.paintPatterns=patterns;
  Object.assign(scene.drawing,{index:colours.index,paintPatterns:patterns});
  const entry=scene.creatures.get('WA');
  entry.textures=slot=>patterns.find(p=>p.name.toLowerCase()===entry.model.textureList[slot].name.toLowerCase()).pixels;
 }
 const selected='\\art\\textures\\ANT4.BMP',affected=[];
 async function openTab(){
  const store=await openOddballzStorage({indexedDB}),services={},win=new EventTarget(),writes=[];
  let game,lastCoat;
  const retire=await bindOddballzCreatureProfiles(services,{win,openStorage:async()=>({...store,
   writeCreatureProfile(delta){
    if(delta.paint!=null)lastCoat=delta.paint;
    const write=store.writeCreatureProfile(delta);writes.push(write);return write;
   }}),onFailure:assert.fail,checkpoint:options=>game.w.checkpointActiveCreature(options)});
  t.after(retire);
  return {
   hatch(){
    game=hatchModernWalret(1,true,()=>null,scene=>{Object.assign(scene,services);prepare(scene);});
    return game;
   },
   async close(){
    win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:false}));
    await Promise.all(writes);game=null;return lastCoat;
   }
  };
 }
 const older=await openTab(),painter=await openTab();
 older.hatch().step(); // This hatched Walret stays unpainted in the first tab.
 {
  const {w,pointer,step}=painter.hatch();
  assert.equal(w.shell.field404,7);assert.equal(w.scene.paintPatterns[0].name,selected);
  const arrow=()=>w.shelf.contents.buttons[8];
  for(let next=8;next<=16;next++){
   const r=arrow();pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();
   pointer.leftDown();step();assert.equal(w.shell.field404,next-1);
   pointer.leftUp();step();assert.equal(w.shell.field404,next);
   if(next===8){
    assert.equal(w.cat.field9225,9);
    assert.ok(w.brain.recent.some(([event,flavor])=>event===14&&flavor===9));
    assert.ok(w.brain.history.some(([,event,response])=>event===14&&response===241));
   }
  }
  const drop=w.resolveSprite(23),home={...drop.middle};
  assert.equal(drop.field7f71,17);
  pointer.moveTo(drop.middle.x,drop.middle.y);step();pointer.leftDown();step();
  assert.deepEqual([drop.holder,drop.held],[null,1]);
  const {being}=w.cat;
  for(let tick=0;tick<28&&!affected.length;tick++){
   const point=oddballzCreatureBallPoint(being,36,w.cat.rect);
   pointer.moveTo(pointer.x+point.x-drop.middle.x,pointer.y+point.y-drop.middle.y-16);step();
   for(let i=0;i<being.ballz.balls;i++)if(being.ballz.paintFlags[i]&&being.ballz.materialTextures[i]?.name===selected)affected.push(i);
  }
  assert.ok(affected.length,'the chosen pattern reached Walret through the held tip');
  pointer.moveTo(home.x,home.y);step();pointer.leftUp();step();assert.ok(drop.holder===w.shelf);
  const point=oddballzCreatureBallPoint(w.cat,36);
  pointer.moveTo(point.x,point.y);pointer.rightDown();step();assert.equal(w.cat.held,1);
  pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();pointer.rightUp();step();step();
  for(let i=0;i<180&&!w.cat.inEgg;i++)step();
  assert.deepEqual([w.cat.inEgg,w.cat.shown,w.egg.holder===w.shelf,w.crate.out.length],[1,0,true,0]);
  const rows=(await painter.close()).split('\r\n');
  for(const i of affected)assert.ok(rows.includes(i+' '+selected+' 0'));
 }
 const olderCoat=await older.close();
 assert.equal(typeof olderCoat,'string','the earlier playpen checkpoint submitted its own coat');
 for(const i of affected)assert.ok(!olderCoat.split('\r\n').includes(i+' '+selected+' 0'));
 await walretStorageVisit(indexedDB,({w,step})=>{
  step();
  const {being}=w.cat,{ballz}=being,pattern=w.scene.paintPatterns[0];
  for(const i of affected){
   assert.equal(ballz.materialTextures[i].name,selected);
   assert.equal(ballz.materialTextures[i].pixels,pattern.pixels);
   assert.equal(ballz.textureFlags[i],0);
  }
  // Compare at one pose so a change of animation cannot account for a pixel difference.
  const frame=oddballzCreatureDrawing(being),withoutPattern=ballz.materialTextures.slice();
  for(const i of affected)withoutPattern[i]=null;
  function render(materialTextures){
   const surface=createOddballzSurface(256,256);
   drawOddballzBallzFrame(surface,being.scene,{...frame,point:{x:32,y:32},drawState:copyOddballzDrawState(frame.drawState),ballz:{...ballz,materialTextures}});
   return surface.pixels;
  }
  const plain=render(withoutPattern);
  assert.ok(render(ballz.materialTextures).some((pixel,i)=>pixel!==plain[i]),'restored pattern changes Walret’s visible pixels');
 },prepare);
});
test('retail Robo Pogo follows the cursor and Walret then wanders after a playpen shelf drop',originalWalret,async()=>{
 const pictures=await openStockOddballzPictures();
 const {w,pointer,step}=hatchModernWalret(1,false,null,scene=>{
  scene.stageContents.shelf.filmstrips.set('\\art\\flmstrps\\Wind.flm',pictures.filmstrip('common/retail','WIND'));
 });
 const pogo=w.resolveSprite(21),frame=()=>pogo.player.strip.frames[pogo.player.current];
 assert.equal(w.roboPogo,pogo);assert.equal(pogo.holder,w.shelf);
 pointer.moveTo(pogo.middle.x,pogo.middle.y);step();pointer.leftDown();step();
 assert.deepEqual([pogo.holder,pogo.held,pogo.field7f73],[null,1,40]);
 assert.equal(frame().name,'TakeOutA');assert.ok(frame().pixels.some(index=>index!==frame().pixels[0]));
 pointer.moveTo(710,360);for(let tick=0;tick<12;tick++)step();
 pointer.leftUp();step();assert.equal(pogo.held,0);
 assert.ok(w.cat.heard.some(([kind,id])=>kind==='event'&&id===124),'ordinary release');
 pointer.moveTo(1000,220);
 const distance=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
 function turnsToward(target){
  for(let tick=0;tick<30;tick++){
   const idle=pogo.player.pos===pogo.player.top,angle=pogo.angle;
   step();
   if(!idle||angle===pogo.angle)continue;
   const bearing=Math.atan2(target.middle.y-pogo.middle.y,target.middle.x-pogo.middle.x);
   if(distance(pogo.angle,bearing)<distance(angle,bearing))return true;
  }
  return false;
 }
 const changeFollow=async mode=>{const options=w.openToyOptions();options.preview(108,mode);await options.accept();};
 assert.equal(w.shell.roboPogoFollow,0);assert.ok(turnsToward(w.cursorSprite),'turn toward the hand');
 await changeFollow(1);assert.ok(turnsToward(w.cat),'turn toward the hatched Oddball');
 assert.equal(pogo.field7f75,0);
 await changeFollow(2);
 const origin={...pogo.middle},frames=new Set(),drifts=new Set();
 for(let tick=0;tick<20;tick++){step();frames.add(frame().name);drifts.add(pogo.field7f75);}
 assert.ok([...drifts].some(drift=>drift!==0),'Nobody accumulates its own turning drift');
 assert.ok(frames.has('PlayLoopA1')&&frames.has('PlayLoopA2'),'authored hop and stop frames');
 assert.notDeepEqual(pogo.middle,origin);
});
test('fresh stock Walret laughs from its occupied tray slot and a resumed profile keeps its age',originalWalret,()=>{
 const base=new URL('eggs/WALRET/odd/',tree),waves=new Map();
 for(const stem of ['WA_LAFF1','WA_LAFF2','WA_LAFF3','WA_LAFF4','WA_EGGG1'])
  waves.set(stem,readFileSync(new URL('sounds/'+stem+'.wav',base)));
 const integers=new Map([['1/6/20',19]]),writes=[],heard=[];
 function create(){
  return modernEggWorld('WALRET','WA',1,false,null,[],scene=>{
   scene.creatureProfiles={integers};
   scene.writeCreatureProfile=delta=>writes.push(delta);
   scene.createShelfSound=rng=>createOddballzShelfSound({
    table:scene.stageContents.shelf.defaultSounds,bytes:new Map(),eggWaves:new Map([['WA',waves]])
   },{running:true,playWave(bytes){if(bytes)heard.push(Buffer.from(bytes));return 1;}},rng,()=>100);
  });
 }
 {
  const {w,step}=create();
  assert.equal(w.crate.newEggCount,1);assert.deepEqual(writes,[{newEggSlots:[{tray:1,slot:6}]}]);
  for(let i=0;i<6;i++)step();
  assert.equal(w.cat.field9259,6);assert.deepEqual(heard,[]);
  step();
  const id=w.cat.eggVoiceRequest.id;
  assert.ok(id>=214&&id<=219);
  const stem=['WA_LAFF1','WA_LAFF2','WA_LAFF3','WA_LAFF4','WA_LAFF1','WA_LAFF3'][id-214];
  assert.deepEqual(heard,[waves.get(stem)]);assert.deepEqual([w.cat.field9259,w.cat.field925b],[7,10]);
 }
 heard.length=0;
 const {w,step}=create();
 assert.equal(w.crate.newEggCount,0);assert.equal(integers.get('1/6/20'),19);
 for(let i=0;i<7;i++)step();
 assert.equal(w.cat.field9259,7);assert.equal(writes.length,1);
 for(const bytes of heard)assert.deepEqual(bytes,waves.get('WA_EGGG1'));
});

test('turning the tray selects Grinnz for the delayed voice and switches back to Walret on pickup',originalWalret,()=>{
 const gz=originalEggScene('GRINNZ','GZ').scene,heard=[],sources=new Map();
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,gz.eggs,scene=>{
  scene.creatures.set('GZ',gz.creatures.get('GZ'));
  const bytes=new Map();
  for(const stem of ['EC_ROTA1','PULL1','PUT2']){
   const wav=readFileSync(new URL('sounds/base/sounds/'+stem+'.wav',tree));
   sources.set(stem,wav);bytes.set(stem+'.WAV',wav);
  }
  scene.createShelfSound=random=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,bytes,
   eggWaves:new Map(['WA','GZ'].map(code=>[code,stockTraySound(code).waves]))},
   {running:true,playWave(wave){if(wave)heard.push(Buffer.from(wave));return 1;}},random,()=>100);
 });
 const hover=r=>{pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();step();};
 const turn=(button,tray)=>{
  hover(w.shelf.contents.buttons[button]);pointer.leftDown();step();pointer.leftUp();step();
  assert.equal(w.crate.tray,tray);assert.deepEqual(heard.at(-1),sources.get('EC_ROTA1'));
  w.publishShelfContents();
 };
 const take=(code,slot)=>{
  hover(w.shelf.contents.slots[13+slot]);heard.length=0;
  pointer.leftDown();step();assert.deepEqual([w.egg.code,w.egg.held],[code,1]);
  const id=w.cat.eggVoiceRequest.id;
  assert.ok(id===176||id===177);
  const stem=code==='WA'?'WA_EGGG1':'GZ_EGGG'+(id-175);
  assert.deepEqual(heard,[stockTraySound(code).waves.get(stem),sources.get('PULL1')]);
  pointer.leftUp();step();assert.deepEqual(w.crate.out,[]);assert.deepEqual(heard.at(-1),sources.get('PUT2'));
  w.publishShelfContents();
 };
 turn(11,2);heard.length=0;
 // 10e0:0bea waits out the tray-change delay before visiting slot zero.
 assert.equal(w.cat.field9259,-1);assert.ok(w.cat.field925b>0);
 for(let tick=0;tick<18&&w.cat.field9259<1;tick++)step();
 assert.equal(w.cat.field9259,1);
 const id=w.cat.eggVoiceRequest.id;assert.ok(id>=214&&id<=219);
 const voice=stockTraySound('GZ').waves.get('GZ_LAFF'+(id-213));
 assert.deepEqual(heard,voice?[voice]:[]); // GZ_SND names LAFF5 but its ODD does not contain that WAV.
 take('GZ',0);turn(10,1);take('WA',6);
});

test('a physical Egg +164 pickup edge keeps both sounds and suppresses the hand and event 37',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA');
 const slot=oddballzCrateRects(w.crate,w.place).slots[6];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();
 const events=[],cursors=[],event=w.event,cursor=w.cursor;
 w.event=id=>{events.push(id);event(id);};
 w.cursor=(base,reset)=>{cursors.push(base);cursor(base,reset);};
 w.egg.field7e3b=1;step();
 assert.equal(w.egg.code,'WA');assert.equal(w.egg.holder,null);
 assert.ok([176,177].includes(w.cat.eggVoiceRequest.id));
 assert.equal(w.egg.soundRequest.id,98);assert.equal(w.egg.held,0);
 assert.equal(events.includes(37),false);assert.equal(cursors.includes(5),false);
});

test('double-clicking the playpen whistles to the hatched Walret and records the call in its Brain',originalWalret,()=>{
 const whistle=readFileSync(new URL('sounds/base/sounds/WHISTLE1.wav',tree)),heard=[];
 let ticks=100;
 const {w,pointer,step}=hatchModernWalret(1,false,null,scene=>{
  scene.createShelfSound=rng=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,
   bytes:new Map(),eggWaves:new Map([['WA',stockTraySound('WA').waves]]),sharedCatWaves:new Map([['WHISTLE1',whistle]])},
   {running:true,playWave(bytes){if(bytes&&whistle.equals(bytes))heard.push(bytes);return 1;}},rng,()=>ticks);
 });
 assert.equal(heard.length,0);
 pointer.moveTo(240,200);step();ticks+=60000;
 pointer.leftDoubleClick();step();
 assert.equal(heard.length,1,'Walret slots 139 and 140 both select the installed WHISTLE1 waveform');
 assert.ok(w.brain.recent.some(([event,detail])=>event===15&&detail===-1));
 step();assert.equal(heard.length,1,'the sampled double-click latch lasted one update');
});

test('a stock Walret floor egg can be picked up again and thrown with either mouse button',originalWalret,()=>{
 for(const button of ['left','right']){
  const {w,pointer,step}=modernEggWorld('WALRET','WA');
  const slot=oddballzCrateRects(w.crate,w.place).slots[6];
  pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();
  pointer.leftDown();step();pointer.moveTo(420,300);step();step();pointer.leftUp();step();
  const egg=w.egg;
  assert.deepEqual([egg.code,egg.shown,egg.holder,egg.held,egg.speed,w.cat.sm.state],['WA',1,null,0,0,84]);
  pointer.moveTo(egg.middle.x,egg.middle.y);pointer[button+'Down']();step();
  assert.deepEqual([egg.held,w.held,w.cat.sm.state],[1,1,84]);
  const before=egg.middle.x;
  pointer.moveTo(pointer.x+300,pointer.y);pointer[button+'Up']();step();
  // 1130:0d0a caps the inherited left throw at 200. Egg +f0 uses
  // 1130:0b58 directly on a right release. Both slide with Egg friction.
  const travel=(button==='left'?200:300)*egg.friction;
  assert.deepEqual([egg.held,w.held,egg.speed,egg.middle.x-before],[0,0,travel,Math.trunc(travel)]);
  assert.deepEqual(w.crate.out,[{tray:1,slot:6}]);
 }
});

test('newborn Walret follows its sliding shell until the hatch cue releases it',originalWalret,()=>{
 const lips=originalEggScene('LIPS','LP').scene;
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,true,()=>null,lips.eggs);
 w.scene.creatures.set('LP',lips.creatures.get('LP'));
 const {egg,cat}=w,slot=w.shelf.contents.slots[19],samples=[],centre=w.centreCat;
 // 10d8:0626 reads Egg +30 then calls Cat +08 on each update until cue zero.
 // Capture the published rectangle before the next script may change its bounds.
 w.centreCat=(x,y)=>{
  centre(x,y);
  if(cat.sm.state!==83)return;
  const r=cat.being.rect;
  samples.push({shown:cat.shown,out:cat.out,eggX:egg.middle.x,eggY:egg.middle.y,
   catX:Math.trunc((r.left+r.right)/2),catY:Math.trunc((r.top+r.bottom)/2)});
 };
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();pointer.leftDown();step();
 assert.deepEqual([egg.code,egg.held],['WA',1]);
 pointer.moveTo(500,360);step();step();const start=egg.middle.x;
 // 1158:0608 stops a gentle release (speed <= 50 after friction).
 // An 80-pixel final mouse delta selects the throw branch on this tick.
 pointer.moveTo(580,360);pointer.leftUp();step();
 assert.equal(egg.speed,80*egg.friction);
 assert.ok(egg.middle.x>start,'the released egg slid before its hatch update');
 for(let tick=0;tick<300&&cat.inEgg;tick++)step();
 assert.deepEqual([cat.code,cat.inEgg,cat.shown,egg.holder===w.shelf],['WA',0,1,true]);
 const visible=samples.filter(sample=>sample.shown);
 assert.ok(new Set(visible.map(sample=>sample.eggX)).size>=2,
  'expected shell motion across visible newborn poses: '+JSON.stringify(visible.slice(0,6)));
 for(const sample of samples){
  assert.equal(sample.out,0);assert.deepEqual([sample.catX,sample.catY],[sample.eggX,sample.eggY]);
 }
 const released=samples.length;step();assert.equal(samples.length,released);
});

test('stock Lips paints its original split shell before its newborn body appears',originalWalret,async()=>{
 const pictures=await openStockOddballzPictures(),strip=pictures.filmstrip('eggs/LIPS/odd','LP');
 const {w,pointer,step}=modernEggWorld('LIPS','LP',1,false,null,[],scene=>{
  scene.shelf=pictures.filmstrip('common/base','SHLF');scene.funnel=pictures.filmstrip('common/base','FUNL');
  scene.eggs[0].filmstrip=strip;
  scene.colours=oddballzColourLookup(readOddballzPalette(readFileSync(new URL('common/base/text/PAL.out',tree))));
  scene.drawing.index=scene.colours.index;
 });
 const {egg,cat}=w,slot=w.shelf.contents.slots[12+w.crate.eggs[0].slot];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();pointer.leftDown();step();
 assert.deepEqual([egg.code,egg.held,egg.rect.right-egg.rect.left,egg.rect.bottom-egg.rect.top],['LP',1,37,50]);
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let i=0;i<500&&cat.sm.state!==83;i++)step();
 assert.equal(cat.sm.state,83);
 step();
 // 10d8:0626 opens the shell before showing the body. These are LP.FLH
 // frame 2's independently read coordinates and the final DroppedA frame.
 const first=strip.frames[2],last=strip.frames[10];
 assert.deepEqual([first.name,first.left,first.top,first.right,first.bottom,last.width,last.height,last.flags],
  ['DroppedA',179,137,223,189,5,3,4]);
 assert.deepEqual([egg.player.current,egg.shown,cat.shown,cat.inEgg],[2,1,0,1]);
 assert.deepEqual([egg.rect.right-egg.rect.left,egg.rect.bottom-egg.rect.top],[44,52]);
 const background=createOddballzSurface(w.stage.width,w.stage.height),clear=w.scene.colours.index(253);
 background.pixels.fill(clear);
 const {surface}=drawOddballzWorld(w,background);
 // The authenticated LP.FLM is bottom-up; stage pixel rows run top-down.
 for(let y=0;y<first.height;y++){
  const src=(first.height-y-1)*first.stride,dst=(egg.rect.top+y)*surface.width+egg.rect.left;
  assert.deepEqual([...surface.pixels.subarray(dst,dst+first.width)],[...first.pixels.subarray(src,src+first.width)]);
 }
 step();assert.deepEqual([egg.player.current,egg.shown,cat.shown],[3,1,1]);
 for(let i=0;i<100&&cat.inEgg;i++)step();
 assert.deepEqual([cat.code,cat.shown,cat.inEgg,cat.age,egg.holder===w.shelf],['LP',1,0,1,true]);
});

test('a stock Walret egg rebounds from the room wall and can be caught at its new position',originalWalret,async()=>{
 const pictures=await openStockOddballzPictures();
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>prepareWalretStageArt(scene,pictures)),{egg}=w;
 const slot=oddballzCrateRects(w.crate,w.place).slots[6];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();
 pointer.leftDown();step();pointer.moveTo(1000,300);step();step();
 pointer.moveTo(1200,300);pointer.leftUp();step();
 assert.deepEqual([egg.code,egg.held,w.held,egg.angle,egg.speed],['WA',0,0,0,200*egg.friction]);
 for(let i=0;i<3&&egg.angle===0;i++)step();
 // 1130:253f clips the moving rectangle at the right wall and reflects the
 // direction. The Egg's zero spread leaves that reflection undisturbed.
 assert.ok(Math.cos(egg.angle)<-.9999);assert.equal(egg.rect.right,w.stage.width);
 const wall={...egg.middle};step();
 assert.ok(egg.rect.right<wall.x);assert.deepEqual([egg.shown,egg.holder,w.cat.inEgg],[1,null,1]);
 const background=createOddballzSurface(w.stage.width,w.stage.height);
 const clear=w.scene.colours.index(253);background.pixels.fill(clear);
 const {surface}=drawOddballzWorld(w,background),frame=egg.player.strip.frames[egg.player.current];
 let opaque=0;
 for(let y=0;y<frame.height;y++)for(let x=0;x<frame.width;x++){
  const index=frame.pixels[(frame.height-1-y)*frame.stride+x];if(index===clear)continue;
  assert.equal(surface.pixels[(egg.rect.top+y)*surface.width+egg.rect.left+x],index);opaque++;
 }
 assert.ok(opaque>0);assert.equal(surface.pixels[wall.y*surface.width+wall.x],clear);
 const catchPoint={...egg.middle};pointer.moveTo(catchPoint.x,catchPoint.y);pointer.rightDown();step();
 assert.deepEqual([egg.held,w.held,egg.hold.x,egg.hold.y],[1,1,catchPoint.x,catchPoint.y]);
 pointer.rightUp();step();
 assert.deepEqual([egg.speed,egg.held,w.held],[0,0,0]);
 assert.deepEqual(w.crate.out,[{tray:1,slot:6}]);
});

test('holding the right button over opening stock Walret requires a fresh press to carry the hatchling',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA'),{cat,egg}=w;
 const slot=oddballzCrateRects(w.crate,w.place).slots[6];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();
 pointer.leftDown();step();pointer.moveTo(420,300);step();step();pointer.leftUp();step();
 for(let i=0;i<300&&!(cat.sm.state===83&&cat.shown);i++)step();
 assert.deepEqual([cat.sm.state,cat.shown,cat.out,egg.takeable],[83,1,0,0]);
 pointer.moveTo(egg.middle.x,egg.middle.y);pointer.rightDown();step();
 assert.deepEqual([egg.held,cat.held,w.held],[0,0,0]);
 for(let i=0;i<100&&cat.inEgg;i++)step();
 assert.deepEqual([cat.code,cat.out,cat.inEgg,cat.shown,cat.age],['WA',1,0,1,1]);
 const aim=()=>{const point=oddballzCreatureBallPoint(cat.being,36);pointer.moveTo(point.x,point.y);};
 aim();step();
 assert.deepEqual([w.shell.right[0],w.shell.right[1],cat.held,w.held],[1,1,0,0]);
 pointer.rightUp();step();aim();pointer.rightDown();step();
 assert.deepEqual([cat.sm.state,cat.held,w.held,egg.holder===w.shelf],[35,1,1,true]);
});

test('a player catches the moving Walret egg with the other button and holds it through a wobble before hatching',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA'),{egg,cat}=w;
 const slot=oddballzCrateRects(w.crate,w.place).slots[6];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();
 pointer.leftDown();step();pointer.moveTo(420,300);step();step();
 const before=egg.middle.x;
 pointer.moveTo(500,300);pointer.leftUp();step();
 assert.ok(egg.speed>0&&egg.middle.x>before);assert.equal(egg.held,0);
 const first=egg.middle.x;step();assert.ok(egg.middle.x>first,'the loose egg travelled for another update');
 const intercept={...egg.middle};pointer.moveTo(intercept.x,intercept.y);pointer.rightDown();step();
 assert.deepEqual([egg.held,w.held,egg.hold.x,egg.hold.y,cat.sm.state],[1,1,intercept.x,intercept.y,84]);
 const wobble=egg.player.strip.frames.indexOf(egg.player.strip.named('WobblesA'));
 assert.ok(wobble>=0);
 let sawWobble=false;
 for(let i=0;i<500&&!sawWobble;i++){
  step();sawWobble=egg.player.current===wobble||egg.player.words.slice(0,egg.player.top).includes(wobble);
  assert.deepEqual([egg.hold.x,egg.hold.y,cat.inEgg,cat.sm.state],[intercept.x,intercept.y,1,84]);
 }
 assert.ok(sawWobble,'the caught egg ran the native in-egg wobble in the stationary hand');
 pointer.rightUp();step();
 assert.deepEqual([egg.held,w.held,egg.speed],[0,0,0],'the gentle release replaced the old throw velocity');
 for(let i=0;i<500&&cat.inEgg;i++)step();
 assert.deepEqual([cat.code,cat.inEgg,cat.shown,cat.age,egg.holder===w.shelf],['WA',0,1,1,true]);
 assert.deepEqual(w.crate.out,[{tray:1,slot:6}]);
});

for(const button of ['left','right'])test('a fast '+button+' release onto the incubator edge returns the loose egg before its first hatch',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA');
 const slot=oddballzCrateRects(w.crate,w.place).slots[6],egg=w.egg;
 const home=()=>pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);
 home();step();step();pointer.leftDown();step();
 pointer.moveTo(420,300);step();step();pointer.leftUp();step();
 assert.deepEqual([egg.held,egg.holder,w.cat.inEgg,w.cat.sm.state],[0,null,1,84]);
 pointer.moveTo(egg.middle.x,egg.middle.y);pointer[button+'Down']();step();
 assert.equal(egg.held,1);
 const r=w.shelf.contents.crateBounds;
 assert.ok(egg.rect.right<r.left,'the loose egg is still clear of the crate');
 const events=[],forward=w.event;w.event=id=>{events.push(id);forward(id);};
 // Release at the inclusive corner with no intervening update. Both +f0
 // paths call 1150:2814 on the current hand point before computing a throw.
 pointer.moveTo(r.right,r.bottom);pointer[button+'Up']();step();
 assert.deepEqual([w.held,egg.held,egg.holder===w.shelf,w.crate.out.length],[0,0,true,0]);
 assert.ok(events.includes(38)&&!events.includes(41),'expected a direct crate return rather than a throw: '+events);
 assert.equal(w.catProfile.readProfileInt(99,1,1,6),1,'an unhatched return is still a first visit');
 w.publishShelfContents();home();step();pointer.leftDown();step();
 assert.deepEqual([egg.code,egg.held,w.shell.eggTray,w.shell.eggSlot],['WA',1,1,6]);
 const trace=w.catSprite.trace=[];
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let i=0;i<500&&w.cat.inEgg;i++)step();
 assert.deepEqual([w.cat.inEgg,w.cat.shown,w.cat.age],[0,1,1]);
 assert.ok(trace.some(([verb,id])=>verb==='play'&&id===1020),'the first actual hatch plays the newborn action');
});

test('releasing the other mouse button over Honker puts Walret away and requires a fresh press to hatch Honker',originalWalret,()=>{
 const walret=originalEggScene('WALRET','WA').scene.eggs[0];
 const {w,pointer,step}=modernEggWorld('HONKER','HK',1,false,null,[walret]);
 const win=new EventTarget(),canvas=Object.assign(new EventTarget(),{dataset:{},
  getBoundingClientRect:()=>({left:0,top:0,width:w.stage.width,height:w.stage.height})});
 bindOddballzPlaypenPointer({canvas,win,playpen:{world:w,pointer}});
 const center=r=>({x:(r.left+r.right)>>1,y:(r.top+r.bottom)>>1});
 const slots=w.shelf.contents.slots,wa=center(slots[19]),hk=center(slots[13]),floor={x:500,y:360};
 function mouse(type,button,buttons,point){
  (type==='mousedown'?canvas:win).dispatchEvent(Object.assign(new Event(type,{cancelable:true}),
   {button,buttons,clientX:point.x,clientY:point.y}));
  step();
 }
 mouse('mousemove',0,0,wa);mouse('mousedown',0,1,wa);
 assert.deepEqual([w.egg.code,w.egg.held,w.crate.out],['WA',1,[{tray:1,slot:6}]]);
 mouse('mousemove',0,1,floor);step();mouse('mousedown',2,3,floor);
 assert.deepEqual([w.shell.left[0],w.shell.right[0],w.egg.held],[1,1,1]);
 // 1158:024a releases the shared held flag. 1150:2e4b returns the egg
 // actually out, even though the pointer is over another occupied slot.
 mouse('mouseup',2,1,hk);w.publishShelfContents();
 assert.deepEqual([w.egg.holder===w.shelf,w.crate.out,w.shell.left[0],w.held],[true,[],1,0]);
 assert.deepEqual([w.shelf.contents.home[13],w.shelf.contents.home[19]],[1,1]);
 step();assert.deepEqual(w.crate.out,[]);
 mouse('mouseup',0,0,hk);mouse('mousedown',0,1,hk);
 assert.deepEqual([w.egg.code,w.egg.held,w.shell.eggSlot],['HK',1,0]);
 mouse('mousemove',0,1,floor);step();mouse('mouseup',0,0,floor);
 for(let i=0;i<500&&w.cat.inEgg;i++)step();
 assert.deepEqual([w.cat.code,w.cat.inEgg,w.cat.shown,w.cat.age],['HK',0,1,1]);
 assert.equal(w.catProfile.readProfileInt(99,1,1,6),1);
});

test('returning downloaded 102 over Skorch with the right button still down leaves both eggs home until a fresh pickup',{
 skip:originalWalret.skip||!existsSync(new URL('eggs/102/odd/text/DA.tag',tree))||!existsSync(new URL('eggs/SKORCH/odd/text/PF.tag',tree))
},()=>{
 const extra=originalEggScene('102','DA').scene.eggs[0];
 const {w,pointer,step}=modernEggWorld('SKORCH','PF',1,false,null,[extra]);
 const skorch=w.crate.eggs.find(row=>row.code==='PF');
 assert.deepEqual([extra.tray,extra.slot,skorch.tray,skorch.slot],[1,12,1,11],'the installed TAGs name neighboring slots');
 const hover=slot=>{
  const r=w.shelf.contents.slots[12+slot];
  pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();
 };
 hover(extra.slot);pointer.leftDown();step();
 assert.deepEqual([w.egg.code,w.egg.held,w.crate.out],['DA',1,[{tray:1,slot:11}]]);
 pointer.moveTo(500,360);step();step();pointer.rightDown();step();
 hover(skorch.slot);pointer.leftUp();step();w.publishShelfContents();
 // 1130:0ed6 returns the egg on left release. The independent right arm
 // at 1158:024a needs a new press and excludes the Shelf as holder.
 assert.deepEqual([w.shell.right[0],w.held,w.egg.holder===w.shelf,w.crate.out],[1,0,true,[]]);
 assert.deepEqual([w.shelf.contents.home[24],w.shelf.contents.home[23]],[1,1]);
 step();pointer.rightUp();step();assert.deepEqual(w.crate.out,[]);
 pointer.leftDown();step();
 assert.deepEqual([w.egg.code,w.egg.held,w.shell.eggSlot,w.crate.out],['PF',1,10,[{tray:1,slot:10}]]);
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let tick=0;tick<500&&w.cat.inEgg;tick++)step();
 assert.deepEqual([w.cat.code,w.cat.name,w.cat.inEgg,w.cat.shown,w.cat.age],['PF','Skorch',0,1,1]);
 assert.equal(w.catProfile.readProfileInt(99,1,1,11),1,'returning 102 unopened preserves its first visit');
});

test('stock Walret egg pickup plays the selected voice before PULL1 and a direct tray return plays PUT2',originalWalret,()=>{
 const source=path=>readFileSync(new URL(path,tree));
 const voice=source('eggs/WALRET/odd/sounds/WA_EGGG1.wav');
 const pull=source('sounds/base/sounds/PULL1.wav'),put=source('sounds/base/sounds/PUT2.wav'),waves=[];
 const open=source('sounds/base/sounds/EC_OPEN1.wav'),close=source('sounds/base/sounds/EC_CLOS1.wav');
 function prepare(scene){
  const table=source('common/base/text/ODDSND.txt');
  scene.stageContents.shelf.defaultSounds=table;
  scene.createShelfSound=rng=>createOddballzShelfSound({table,
   bytes:new Map([['PULL1.WAV',pull],['PUT2.WAV',put],['EC_OPEN1.WAV',open],['EC_CLOS1.WAV',close]]),
   eggWaves:new Map([['WA',stockTraySound('WA').waves]])},
   {running:true,playWave(bytes,flags){if(bytes){assert.equal(flags,7);waves.push(Buffer.from(bytes));}return 1;}},rng,()=>100);
 }
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],prepare);
 const slot=oddballzCrateRects(w.crate,w.place).slots[w.scene.eggs[0].slot-1];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();
 pointer.leftDown();step();
 assert.equal(w.egg.held,1);assert.deepEqual(waves,[voice,pull]);
 assert.ok([176,177].includes(w.cat.eggVoiceRequest.id));assert.equal(w.cat.field925b,10);
 assert.equal(w.egg.soundRequest.id,98);
 pointer.leftUp();step();
 assert.equal(w.egg.holder,w.shelf);assert.deepEqual(w.crate.out,[]);
 assert.deepEqual(waves,[voice,pull,put]);assert.equal(w.egg.soundRequest.id,99);
 w.publishShelfContents();step();step();step();pointer.leftDown();step();
 assert.equal(w.egg.held,1);
 pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();
 assert.equal(w.crate.funnel,1);pointer.leftUp();step();assert.equal(w.egg.falling,1);
 for(let i=0;i<60&&w.egg.falling;i++)step();
 assert.deepEqual([w.egg.holder===w.shelf,w.crate.funnel,w.crate.out.length],[true,0,0]);
 assert.deepEqual(waves,[voice,pull,put,voice,pull,open,close]);
});

// All seven retail SCPs play sound 180 or 181 in action 720. Most of their
// native sound tables alias both slots to the same egg-local recording.
for(const [directory,code,variants] of [
 ['HONKER','HK',[1,2]],['QUADRPUS','QP',[1,1]],['ZOTT','AN',[2,2]],['WALRET','WA',[1,1]],
 ['DYNAROO','DI',[2,2]],['MODVARK','AE',[1,1]],['LIPS','LP',[2,2]]
])test(code+' retail first hatch plays the egg-local PCM selected by its original action 720',originalWalret,()=>{
 const names=variants.map(n=>code+'_EGOT'+n);
 const sounds=new Map(stockTraySound(code).waves);
 for(const stem of new Set(names))sounds.set(stem,readFileSync(new URL('eggs/'+directory+'/odd/sounds/'+stem+'.wav',tree)));
 const waves=[],started=[],destination={};
 const device=createOddballzWaveDevice({destination,
  createBuffer(channels,frames,rate){
   const pcm=Array.from({length:channels},()=>new Float32Array(frames));
   return {rate,pcm,getChannelData:i=>pcm[i]};
  },
  createBufferSource(){return {connect(to){assert.equal(to,destination);},start(){started.push(this.buffer);},stop(){},disconnect(){}};}
 });
 function prepare(scene){
  const soundResources={table:scene.stageContents.shelf.defaultSounds,bytes:new Map(),eggWaves:new Map([[code,sounds]])};
  scene.createShelfSound=rng=>createOddballzShelfSound(soundResources,{running:true,playWave(bytes,flags){
   if(bytes!==null)waves.push({bytes,flags});
   return device.playWave(bytes,flags);
  }},rng,()=>100);
 }
 const {w,pointer,step}=modernEggWorld(directory,code,1,false,null,[],prepare);
 assert.equal(w.crate.newEggCount,1);
 const slot=oddballzCrateRects(w.crate,w.place).slots[w.scene.eggs[0].slot-1],trace=w.catSprite.trace=[];
 pointer.moveTo(Math.trunc((slot.left+slot.right)/2),Math.trunc((slot.top+slot.bottom)/2));step();step();
 pointer.leftDown();step();assert.deepEqual([w.egg.code,w.egg.held],[code,1]);
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let tick=0;tick<500&&w.cat.inEgg;tick++)step();
 assert.deepEqual([w.cat.code,w.cat.shown,w.cat.inEgg],[code,1,0]);
 assert.ok(trace.some(([verb,id])=>verb==='play'&&id===720));
 const selected=trace.find(([verb,name,id])=>verb==='sound'&&name==='soundPlay2'&&(id===180||id===181));
 assert.ok(selected,'the egg-out script selected one of its two sound slots');
 const stem=names[selected[2]-180],expected=sounds.get(stem);
 assert.equal(w.cat.sound.table.names[selected[2]],'PTZFILES\\ODD\\'+code+'\\SOUNDS\\'+stem+'.WAV');
 const index=waves.findIndex(({bytes,flags})=>flags===7&&expected.equals(bytes));
 assert.ok(index>=0,'the active Wave device received the selected '+code+' egg-out sample');
 assert.ok(started[index]?.pcm.some(channel=>channel.some(sample=>sample!==0)),'that exact WAV started a non-silent PCM source');
});

function prepareWalretStageArt(scene,pictures){
 scene.shelf=pictures.filmstrip('common/base','SHLF');scene.funnel=pictures.filmstrip('common/base','FUNL');
 scene.eggs[0].filmstrip=pictures.filmstrip('eggs/WALRET/odd','WA');
 scene.colours=oddballzColourLookup(readOddballzPalette(readFileSync(new URL('common/base/text/PAL.out',tree))));
 scene.drawing.index=scene.colours.index;
}

for(const [seed,event,name] of [[1,5,'folding'],[2,6,'reopening']])test('stock Modvark reacts to the player '+name+' the Shelf',originalWalret,async()=>{
 const pictures=await openStockOddballzPictures();
 const {w,pointer,step}=modernEggWorld('MODVARK','AE',seed,true,await loadStockOddballzTransformResolver(),[],scene=>{
  scene.shelf=pictures.filmstrip('common/base','SHLF');
  const bytes=readFileSync(new URL('eggs/MODVARK/odx/text/AE.rdb',tree));
  scene.eggBrainTables=new Map([['AE',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {cat,shelf}=w,slot=oddballzCrateRects(w.crate,w.place).slots[w.scene.eggs[0].slot-1];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);
 step();step();pointer.leftDown();step();pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 function pressTab(){
  w.publishShelfContents();
  const r=shelf.contents.buttons[6];
  pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();pointer.leftDown();step();
  assert.equal(shelf.pressedButton,6);
 }
 // A held tab commits on release. For folding, release on the first active
 // Cat update so event 5 is read before +220 can play a periodic overlay.
 if(event===5)pressTab();
 for(let i=0;i<500&&cat.inEgg;i++)step();
 assert.deepEqual([cat.code,cat.inEgg],['AE',0]);
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 if(event===6){
  pressTab();pointer.leftUp();step();
  assert.equal(shelf.field7f73,0);
  for(let tick=0;tick<4;tick++)step();
  // Fold and reopen share source 1 and response 285. +588 ignores that
  // repeat while its 112-update cooldown is still active.
  for(let tick=0;tick<112&&cat.field9273===285&&cat.emotionCooldown>0;tick++)step();
  pressTab();
 }
 const trace=cat.being.sprite.trace=[];
 pointer.leftUp();step();
 assert.equal(shelf.field7f73,event===5?0:1);
 let entry=null;
 for(let tick=0;tick<4&&!entry;tick++){
  entry=trace.find(([verb,id])=>verb==='play'&&id===987);
  if(!entry)step();
 }
 assert.deepEqual(cat.responsePacket.slice(0,3),[1,event,285]);
 assert.deepEqual([cat.gs.state,cat.sm.state],[26,79]);
 assert.ok(entry);
 // AE.scp 987/0 plays 260 (818..824); 987/1 plays 334 then 517 (4245..4265).
 const [low,high]=entry[2]===0?[818,824]:[4245,4265];
 let pair=null;
 for(let tick=0;tick<100&&cat.gs.state===26&&!pair;tick++){
  const previous=cat.being.body.state[0];step();const current=cat.being.body.state[0];
  if(cat.shown&&previous>=low&&current<=high&&current===previous+1)pair=[previous,current];
 }
 assert.ok(pair,'Modvark must show consecutive frames of its authored Shelf reaction');
 assert.deepEqual([entry[2],...pair],event===5?[1,4245,4246]:[0,819,820]);
});

test('stock Grinnz restores its coat after a Shelf fold and a Flavorizer stroke',originalWalret,async t=>{
 const pictures=await openStockOddballzPictures();
 const {w,pointer,step}=await hatchAtStageRate(t)('GRINNZ','GZ',1,scene=>{
  scene.shelf=pictures.filmstrip('common/base','SHLF');
  scene.creatureProfiles={toyOptions:new Map([[0x81,scene.eggs[0].tray-1]])};
  const rdb=readFileSync(new URL('eggs/GRINNZ/odx/text/GZ.rdb',tree));
  scene.eggBrainTables=new Map([['GZ',{RDB:readOddballzSpeciesBrain(rdb,scene.brainDefaults)}]]);
 });
 const {cat,shelf}=w,{model,ballz}=cat.being;
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 const selections=t.mock.method(w.brain,'chooseEvent');
 const clickTab=()=>{
  w.publishShelfContents();const r=shelf.contents.buttons[6],open=shelf.field7f73;
  pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();
  pointer.leftDown();step();pointer.leftUp();step();assert.equal(shelf.field7f73,1-open);
 };
 for(let i=0;i<7&&!cat.field9211;i++){clickTab();step();}
 const choices=selections.mock.calls.filter(call=>call.arguments[0]===5).map(call=>call.result[2]);
 assert.ok(choices.includes(171),'Shelf fold choices '+JSON.stringify(choices));
 assert.equal(cat.field9211,1);
 if(!shelf.field7f73)clickTab();
 // The browser draw pass moves the toys from ShelfLimbo back to their slots.
 w.publishShelfContents();
 const original=model.colours.slice(),drop=w.resolveSprite(23);
 assert.equal(drop.holder===shelf,true,'the reopened Shelf displays the Flavorizer');
 pointer.moveTo(drop.middle.x,drop.middle.y);step();pointer.leftDown();step();assert.equal(drop.held,1);
 let painted=-1;
 for(let i=0;i<28&&painted<0&&cat.field9211;i++){
  const p=oddballzCreatureBallPoint(cat,36);
  pointer.moveTo(pointer.x+p.x-drop.middle.x,pointer.y+p.y-drop.middle.y-16);step();
  painted=original.findIndex((colour,ball)=>model.colours[ball]!==colour&&ballz.paintFlags[ball]===1);
 }
 assert.ok(cat.shown&&painted>=0,'the Flavorizer changed a visible body area during response 171');
 pointer.moveTo(1000,140);step();pointer.leftUp();step();
 for(let i=0;i<640&&cat.field9211;i++)step();
 assert.deepEqual([cat.field9211,model.colours[painted],ballz.paintFlags[painted]],[0,original[painted],0]);
});

test('returning enlarged stock Grinnz through the funnel leaves Walret at its own hatch scale',originalWalret,async t=>{
 const pictures=await openStockOddballzPictures(),walret=originalEggScene('WALRET','WA').scene;
 const {w,pointer,step}=await hatchAtStageRate(t)('GRINNZ','GZ',1,scene=>{
  scene.shelf=pictures.filmstrip('common/base','SHLF');
  scene.creatureProfiles={toyOptions:new Map([[0x81,scene.eggs[0].tray-1]])};
  scene.creatures.set('WA',walret.creatures.get('WA'));
  scene.eggBrainTables=new Map([['GRINNZ','GZ'],['WALRET','WA']].map(([folder,id])=>[id,{
   RDB:readOddballzSpeciesBrain(readFileSync(new URL('eggs/'+folder+'/odx/text/'+id+'.rdb',tree)),scene.brainDefaults)
  }]));
 },walret.eggs);
 const {cat,shelf}=w;
 const hasGrowth=()=>cat.timedEmotions.some((id,i)=>i%2===0&&id===176);
 const click=r=>{
  pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();
  pointer.leftDown();step();pointer.leftUp();step();
 };
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 for(let i=0;i<8&&!hasGrowth();i++){
  w.publishShelfContents();click(shelf.contents.buttons[6]);step();
 }
 assert.ok(hasGrowth(),'reopening the Shelf enlarged Grinnz');
 assert.ok(w.shapePercentages[8]>0&&w.shapePercentages[6]>0);
 const p=oddballzCreatureBallPoint(cat,36);pointer.moveTo(p.x,p.y);pointer.rightDown();step();
 assert.equal(cat.held,1);pointer.moveTo(shelf.rect.left+40,shelf.rect.top-80);step();step();
 assert.deepEqual([w.crate.funnel,hasGrowth()],[1,true]);pointer.rightUp();step();step();
 for(let i=0;i<180&&w.crate.out.length;i++)step();
 assert.deepEqual([cat.inEgg,w.crate.out.length,w.crate.tray],[1,0,2]);
 w.publishShelfContents();click(shelf.contents.buttons[10]);w.publishShelfContents();assert.equal(w.crate.tray,1);
 const slot=shelf.contents.slots[12+walret.eggs[0].slot];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();pointer.leftDown();step();
 assert.deepEqual([w.egg.held,w.egg.code],[1,'WA']);
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let i=0;i<500&&cat.inEgg;i++)step();
 assert.deepEqual([cat.code,cat.inEgg,cat.shown,hasGrowth()],['WA',0,1,false]);
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 assert.deepEqual([w.shapePercentages[8],w.shapePercentages[6]],[0,0]);
 assert.deepEqual([cat.being.state[21],cat.being.state[7]],[cat.being.model.ballScale,cat.being.model.scale]);
});

// The earlier form, "after a passive hatch", waited for Grub 9 to leave the Jar with no hand on it. A hidden Grub
// presents itself only through 1100:002f, and once any egg is out of the crate (1150:2fe3) that routine stops on
// rand()%101 < 99 before its four other gates: at most 1% of a Grub's 20-update checks. That was a rare visit.
test('stock Modvark pounces on a Jar Grub the hand lets go on the floor and throws it from its grip',originalWalret,async t=>{
 const game=await hatchModvark(hatchAtStageRate(t),1),{w,pointer,step}=game;
 const {cat}=w;
 giveRetailOddLovePartner(cat);
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 assert.notEqual(cat.gs.state,28,'the first-hatch state ended');
 // 10b0:21a3 (the pounce's end) holds a captured Grub in the paw (local 5) only for Swat Type 0.
 assert.notEqual(cat.being.model.swatType,1);
 // Directed, three things, each named:
 // - the hand takes a Grub from the Jar and lets it go beside Modvark;
 // - the Grub is made the target and global 1 entered, the attack arm of the Cat's own reaction (10e0:2669: a
 //   Grub within 200). +917f is set as that reaction sets it, so the poll does not choose again. A pounce that
 //   misses and gives up (10b0:0ca1) is followed by another entry;
 // - in the grip, local 5 (10c8:0963) throws when rand()%101 < Liveliness / 2 and otherwise eats, carries or
 //   wrestles. Every draw of the grip's updates is 20: under 90 (no walk-off), under Liveliness / 2 (the throw).
 let grub,held=false,thrown=false,sawRelease=false,entries=0,offers=0;
 const offer=()=>{
  grub=takeTrainingGrub(game);offers++;
  const x=cat.middle.x<w.stage.width/2?cat.middle.x+160:cat.middle.x-160;
  pointer.moveTo(x,Math.max(120,Math.min(w.stage.height-120,cat.middle.y)));step();step();step();pointer.leftUp();step();
  assert.deepEqual([grub.held,w.held,grub.holder],[0,0,null]);
 };
 // This profile's Happiness sits near 90, and over 90 the calendar pass queues event 169 (10e0:152a), which
 // AE.RDB answers with the flight 237: it took Modvark out of the grip on the first run of this form. Happiness
 // is put at 50 with each entry; a grip lost to any other answer is followed by another entry as well.
 const attack=()=>{cat.sliders[11].setValue(50);cat.targetType=grub.type;setOddballzGlobal(w,1);cat.field917f=1;entries++;};
 assert.ok(cat.sliders[0].value>40,'Liveliness / 2 is over 20');
 offer();attack();
 const state=()=>JSON.stringify({held,thrown,sawRelease,entries,offers,globals:[...cat.gs.history],locals:[...cat.sm.history],
  target:cat.targetType,attached:cat.attachedType,grub:grub.behavior.state,packet:cat.responsePacket});
 for(let tick=0;tick<2400;tick++){
  if(!thrown){
   // A Grub that went back into the Jar is taken out again; an attack that ended is entered again.
   if(grub.behavior.state===1&&offers<4){offer();attack();}
   else if(cat.gs.state!==1&&entries<8)attack();
  }
  // The pounce's last update enters the grip and steps it at once (10c0:3b0e), and an empty script lets local 5
  // choose on that same update: the grip can come and go between two looks at the state. So the draws are 20
  // through the pounce (local 3) as well. There they change nothing until its end, where a miss then walks back
  // to the Grub (10b0:0ca1: rand()%101 < Energy) and a capture enters the grip.
  if(cat.gs.state===1&&(cat.sm.state===3||cat.sm.state===5)){
   const draw=w.random.next;w.random.next=()=>20;
   try{step();}finally{w.random.next=draw;}
  }else step();
  held||=cat.gs.state===1&&cat.sm.history.includes(5);
  if(cat.sm.state===8&&!thrown){
   thrown=true;
   assert.ok(cat.sm.history.includes(5),'Modvark held the Grub before the throw: '+state());
   assert.equal(cat.field94d1,grub.type);
   assert.equal(cat.attachedType,grub.type);
  }
  if(thrown&&!cat.attachedType&&cat.being.sprite.lookSprite===grub)sawRelease=true;
  if(thrown&&cat.sm.state!==8){
   assert.ok(sawRelease,'the throw released the Grub and turned Modvark to look at it: '+state());
   assert.equal(cat.inEgg,0);
   assert.deepEqual([cat.attachedType,grub.held,w.held],[0,0,0]);
   return;
  }
 }
 assert.fail('Modvark did not finish throwing the Grub: '+state());
});

test('a one-finger coat stroke interrupts stock Modvark mid-flight on its happy return visit',originalWalret,async t=>{
 const {w,cat,pointer,advance,seen}=await reachStockModvarkFlight(hatchAtStageRate(t));
 assert.deepEqual([seen.flight.event,cat.gs.state,cat.sm.state,cat.attachedType,w.held],[169,39,25,0,0]);
 const point=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3],[3,4,8,9],0);
 assert.ok(point,'the moving stock creature exposes its coat');
 const touch=bindStageTouch(w,pointer);
 touch('pointerdown',5,point.x,point.y);advance();
 assert.deepEqual([cat.gs.state,cat.gs.history[1]],[6,39]);
 touch('pointerup',5,point.x,point.y);advance();
 assert.deepEqual([w.shell.left[0],cat.held,w.held],[0,0,0]);
 // Petting samples release at script boundaries. Let it finish without
 // steering the next Brain choice, then catch the independently animated Cat.
 const poses=new Set();
 let grip;
 for(let tick=0;tick<900&&!grip;tick++){
  advance();
  if(cat.gs.state===6||cat.gs.state===39||cat.inEgg||!cat.shown)continue;
  const p=oddballzCreatureBallPoint(cat,36);
  if(p.x<0||p.y<0||p.x>=w.stage.width||p.y>=w.stage.height)continue;
  poses.add(cat.being.body.state[0]);
  if(poses.size>=2)grip=p;
 }
 assert.ok(grip,'Modvark shows two distinct onstage poses after petting ends');
 assert.equal(cat.attachedType,0);
 pointer.moveTo(grip.x,grip.y);pointer.rightDown();advance();
 assert.deepEqual([cat.held,w.held,cat.sm.state],[1,1,35],'the player can catch the moving creature again');
 pointer.rightUp();advance();
});

test('stock Modvark watches the picked-up Dropper then flies across the playpen',originalWalret,async t=>{
 const seen=await observeStockModvarkFlight(hatchAtStageRate(t));
 assert.deepEqual([seen.watch.event,seen.flight.event],[151,169]);
});

test('stock Modvark chooses Eat Objects after a passive hatch',originalWalret,async t=>{
 const result=await observeStockModvarkMischief(withoutAmbientGestures(hatchAtStageRate(t)),10,32);
 assert.equal(result.activity,32,JSON.stringify(result));
});

test('stock Modvark chooses Make a Mess from directed retail idle entry',originalWalret,async t=>{
 const result=await observeStockModvarkMischief(hatchAtStageRate(t),6,31,true);
 assert.equal(result.activity,31,JSON.stringify(result));
});

test('stock Walret flings the gathered Dropper after collecting it',originalWalret,()=>
 exerciseStockGatheringFling(exerciseStockGathering(()=>hatchModernWalret(1,true))));

function popBoxPickupChecks(w,pointer,step){
 const {cat,jack,stage}=w;
 function exposedBoxPoint(){
  // The box publishes its lower 55 pixels for the inclusive hit test.
  // Avoid both the spring head and the creature's published and current coat.
  const r=jack.clampRect,hit=r.left||r.top||r.right||r.bottom?r:jack.rect;
  const left=Math.max(0,hit.left,jack.rect.left),right=Math.min(stage.width-1,hit.right,jack.rect.right-1);
  const top=Math.max(0,hit.top,jack.rect.top),bottom=Math.min(stage.height-1,hit.bottom,jack.rect.bottom-1);
  if(left>right||top>bottom)return;
  for(const y of [bottom,(bottom+top)>>1,top])for(const x of [left,right,(left+right)>>1]){
   const point={x,y},c=cat.being;
   if(oddballzCreatureHitBall(c,point,0,0,c.publishedRect)===-1&&
      oddballzCreatureHitBall(c,point,0,0,c.rect)===-1)return point;
  }
 }
 const geometry=()=>JSON.stringify({body:jack.rect,hit:jack.clampRect,cat:cat.being.publishedRect});
 return {geometry,tryDuringCarry(){
  const p=exposedBoxPoint();
  if(!p)return false;
  pointer.moveTo(p.x,p.y);pointer.leftDown();step();
  assert.deepEqual([w.shell.x[0],w.shell.y[0],w.shell.left[0],w.held,jack.held,cat.attachedType,jack.field5f],
   [p.x,p.y,1,0,0,20,1],geometry());
  pointer.leftUp();pointer.moveTo(8,8);
  return true;
 },pickUpAfterRelease(){
  let p=exposedBoxPoint();
  for(let i=0;i<50&&!p&&!cat.attachedType;i++){step();p=exposedBoxPoint();}
  assert.ok(p&&!cat.attachedType,'no exposed point on the naturally released box: '+geometry());
  pointer.moveTo(p.x,p.y);pointer.leftDown();step();
  assert.deepEqual([jack.held,w.held,cat.attachedType],[1,1,0],geometry());
 }};
}

test('stock Zott starts Gathering when the loose Pop Box finishes its Single',originalWalret,async t=>{
 const read=path=>readFileSync(new URL(path,tree));
 const songs=new Map([1,2,3,4].map(i=>['\\songs\\JB_TUNE'+i+'.WAV',read('songs/JB_TUNE'+i+'.WAV')]));
 const {w,pointer,step}=await hatchAtStageRate(t)('ZOTT','AN',1,scene=>{
  const rdb=readOddballzSpeciesBrain(read('eggs/ZOTT/odx/text/AN.rdb'),scene.brainDefaults);
  scene.eggBrainTables=new Map([['AN',{RDB:rdb}]]);scene.popBoxTunes=[...songs.keys()];
  scene.createShelfSound=rng=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,
   bytes:new Map(),eggWaves:new Map([['AN',stockTraySound('AN').waves]]),popBoxSongs:songs},
   {running:true,playWave:()=>1},rng);
 });
 const {cat,jack}=w;
 const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+118*20,20);
 assert.deepEqual(Array.from({length:10},(_,i)=>row.getInt16(i*2,true)),[75,223,50,100,-1,50,100,-1,50,100]);
 // The 300-tick Single outlasts the 112-tick priority window for the
 // song-start response (117/251, priority 80). Expiry has priority 75.
 const options=w.openToyOptions();options.preview(107,1);await options.accept();
 await w.openPopBoxTuneSelection().accept(['\\songs\\JB_TUNE3.WAV']);
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 let expired=false;
 const draw=w.random.next;
 for(let play=0;play<2&&!expired;play++){
  pointer.moveTo(jack.middle.x,jack.middle.y);step();pointer.leftDown();step();assert.equal(jack.held,1);
  pointer.moveTo(570,320);step();step();pointer.leftUp();step();
  assert.deepEqual([jack.held,jack.holder,jack.field7fc7],[0,null,1]);
  pointer.moveTo(8,8);
  for(let i=0;i<305&&!expired;i++){
   const elapsed=jack.field7fc9,at=cat.heard.length,open=jack.field7fd3;
   // Directed. A closed box whose Single runs out draws rand()%5 (1158:5ce6): four in five the lid opens and the
   // head springs (119), one in five the box resets with event 118 at once and springs later, when the creature
   // comes within 70 of it, which ends the Gathering that 118 started (one visit took that arm). The expiry
   // under test is the open box's (stopSong), so every draw of the closed box's expiry update is 51: 51%5 is 1,
   // the lid opens.
   if(elapsed===300&&!open)w.random.next=()=>51;
   try{step();}finally{w.random.next=draw;}
   expired=elapsed===300&&open===1&&cat.heard.slice(at).some(([kind,id])=>kind==='event'&&id===118);
   if(!jack.field7fc7)break;
  }
  // The closed box's expiry springs the head (119). Let it emerge;
  // dropping the now-open box starts a Single whose expiry takes stopSong.
  if(!expired)for(let i=0;i<40&&!jack.field7fd3;i++)step();
 }
 assert.ok(expired,'no natural Single expiry emitted 118: '+JSON.stringify(cat.heard.slice(-10)));
 const pickup=popBoxPickupChecks(w,pointer,step);
 let chose=false,carried=false,refused=false,lastCarryGeometry;
 const states=new Set();
 for(let i=0;i<1800;i++){
  states.add([cat.gs.state,cat.sm.state,cat.field9503].join('/'));
  if(cat.gs.state===24&&w.brain.history.some(p=>p[1]===118&&p[2]===223))chose=true;
  if(chose&&cat.attachedType===20){
   assert.deepEqual([cat.attachedBall,cat.trackAttachment,jack.field5f,jack.held],[7,1,1,0]);carried=true;
   if(!refused&&cat.sm.state===25&&cat.field94f9===70){
    refused=pickup.tryDuringCarry();
    if(!refused)lastCarryGeometry=pickup.geometry();
   }
  }
  const slot=cat.field9505.indexOf(20);
  if(chose&&carried&&slot>=0){
   assert.deepEqual([cat.attachedType,jack.field5f,jack.held,jack.holder],[0,0,0,null]);
   assert.deepEqual(Array.from(cat.field9551.subarray(slot*2,slot*2+2)),[jack.middle.x,jack.middle.y]);
   assert.ok(refused,'no exposed pickup sampled during Zott’s carry: '+JSON.stringify({lastCarryGeometry,states:[...states]}));
   pickup.pickUpAfterRelease();
   return;
  }
  if(chose&&cat.gs.state!==24||!chose&&i>=4)break;
  // Directed. Local 71's release cue asks the box to leave the grip (+7e37); in its next update the box, let go
  // by a creature and not by the hand, draws rand()%101 (1158:5ce6, decompiled.c 89023; pop-box.js handEdges):
  // 25 in 101 it starts a Single at once. This Brain answers that Single's event 117 with 251 (priority 80,
  // singing), which ends the Gathering before local 71 has recorded the place (one visit took that arm). The
  // set-down is under test, so every draw of that one update is 51: no Single.
  if(jack.field7e37)w.random.next=()=>51;
  try{step();}finally{w.random.next=draw;}
 }
 assert.fail(JSON.stringify({chose,carried,states:[...states],history:w.brain.history,packet:cat.responsePacket}));
});

test('stock Walret gathers the loose Pop Box at its mouth and sets it down after a directed Gathering entry',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(1,true),{cat,jack,stage}=w;
 pointer.moveTo(jack.middle.x,jack.middle.y);step();pointer.leftDown();step();
 assert.equal(jack.held,1);
 pointer.moveTo(Math.trunc(stage.width/8),Math.trunc(stage.height*0.6));step();step();step();
 pointer.leftUp();step();assert.deepEqual([jack.holder,jack.held,jack.speed],[null,0,0]);
 pointer.moveTo(8,8);step();
 // GS31 does not initialize the candidate limit on a fresh hatch. GS24 does,
 // then lets the original local 69 choose among the actual loose objects.
 keepGatheringAtWalkingPace(cat);
 setOddballzGlobal(w,24);
 const walkStep=()=>{keepGatheringAtWalkingPace(cat);step();};
 const pickup=popBoxPickupChecks(w,pointer,walkStep);
 let picked=false,carried=false,refused=false,setDown=false,first,lastCarryGeometry;
 const visits=new Set();
 for(let tick=0;tick<1800&&cat.gs.state===24;tick++){
  visits.add(cat.sm.state+'/'+cat.field9503);
  if(cat.sm.state===70&&cat.field9503===20)picked=true;
  if(cat.attachedType===20){
   assert.deepEqual([cat.attachedBall,cat.trackAttachment,jack.field5f,jack.held,w.held],[7,1,1,0,0]);
   const point=oddballzCreatureBallPoint(cat.being,7);
   if(point.x===jack.middle.x&&point.y===jack.middle.y){
    first??={...jack.middle};
    if(cat.field94f9===70&&cat.sm.state===25&&(point.x!==first.x||point.y!==first.y))carried=true;
   }
   if(carried&&!refused&&cat.sm.state===25){
    refused=pickup.tryDuringCarry();
    if(!refused)lastCarryGeometry=pickup.geometry();
   }
  }
  if(cat.sm.state===71)setDown=true;
  const slot=cat.field9505.indexOf(20);
  if(slot>=0){
   assert.ok(picked&&carried&&setDown,'pickup, tracked travel, and put-down: '+[...visits]);
   assert.deepEqual([cat.attachedType,jack.field5f,jack.holder,jack.held],[0,0,null,0]);
   assert.deepEqual(Array.from(cat.field9551.subarray(2*slot,2*slot+2)),[jack.middle.x,jack.middle.y]);
   assert.ok(refused,'no exposed Jack pickup point was sampled while carrying: '+lastCarryGeometry);
   pickup.pickUpAfterRelease();
   return;
  }
  walkStep();
 }
 assert.fail('Gathering did not complete the Pop Box return: '+JSON.stringify({visits:[...visits],state:cat.gs.state,packet:cat.responsePacket}));
});

test('a coat stroke releases the Dropper a stock Walret is carrying during directed Gathering',originalWalret,()=>{
 exerciseStockGathering(()=>hatchModernWalret(2,true),({w,pointer,step},dropper)=>{
  const {cat}=w;
  const point=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3],[3,4,8,9],0);
  assert.ok(point,'the walking creature exposes its coat');
  assert.deepEqual([cat.attachedType,dropper.field5f,w.held],[23,1,0]);
  const touch=bindStageTouch(w,pointer);
  touch('pointerdown',2,point.x,point.y);step();
  assert.deepEqual([...cat.gs.history.slice(0,2)],[6,24]);
  assert.deepEqual([cat.attachedType,cat.trackAttachment,dropper.field5f,dropper.holder===null,dropper.held],[0,0,0,true,0]);
  touch('pointerup',2,point.x,point.y);step();
 });
});

test('a returning happy stock Honker takes the directed event 169 response 238 into a walking leg',originalWalret,async t=>{
 const {w,pointer,step}=await hatchAtStageRate(t)('HONKER','HK',1,scene=>{
  const bank=readOddballzSpeciesBrain(readFileSync(new URL('eggs/HONKER/odx/text/HK.rdb',tree)),scene.brainDefaults);
  const row=new DataView(bank.events.buffer,bank.events.byteOffset+169*20,20);
  assert.deepEqual(Array.from({length:10},(_,i)=>row.getInt16(i*2,true)),[50,238,10,100,181,100,100,-1,100,100]);
  scene.eggBrainTables=new Map([['HK',{RDB:bank}]]);
  const {tray,slot}=scene.eggs[0],prefix=tray+'/'+(slot-1)+'/';
  scene.creatureProfiles={integers:new Map([[17,100],[20,8],...stockVisitDateRows()].map(([id,v])=>[prefix+id,v]))};
 });
 const {cat,brain}=w,choose=brain.chooseEvent,seen=new Set();let selected=false;
 t.mock.method(brain,'chooseEvent',function(event){
  if(event===169&&!selected)this.forced=238;
  const packet=choose.call(this,event);
  if(event===169&&packet[2]===238)selected=true;
  return packet;
 });
 const after=w.afterScript;
 w.afterScript=function(...args){if(cat.gs.state===40)seen.add(cat.sm.state);return after.apply(this,args);};
 for(let i=0;i<900&&!(seen.has(98)&&(seen.has(24)||seen.has(25)));i++)step();
 assert.ok(selected,'the normal calendar published the high-Happiness event');
 assert.ok(seen.has(98)&&(seen.has(24)||seen.has(25)),'original walking locals '+JSON.stringify([...seen]));
 assert.equal(cat.gs.state,40);
 const point=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3],[3,4,8,9],0);
 assert.ok(point,'walking Honker exposes a coat ball');
 const finger=bindStageTouch(w,pointer);
 finger('pointerdown',3,point.x,point.y);step();
 assert.deepEqual([cat.gs.state,cat.gs.history[1]],[6,40],'the stroke interrupts the walking leg');
 finger('pointerup',3,point.x,point.y);step();
 assert.deepEqual([w.shell.left[0],w.held,cat.held],[0,0,0]);
});

function hatchStockIdleHonker(hatch=hatchFirstRetailEgg){
 return hatch('HONKER','HK',1,scene=>{
  const bytes=readFileSync(new URL('eggs/HONKER/odx/text/HK.rdb',tree));
  scene.eggBrainTables=new Map([['HK',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
}
test('stock Honker leaves begging and resumes idle activity with the hand stationary',originalWalret,async t=>{
 const {w,step}=await hatchStockIdleHonker(hatchAtStageRate(t));
 const {cat}=w,hand=w.resolveSprite(5),point={...hand.middle};
 giveRetailOddLovePartner(cat);
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 assert.notEqual(cat.gs.state,28,'the first-hatch state ended');
 // Directed. An untouched Honker begs at the Tube only after hunger or the 5% arm of the idle chooser sends it
 // there, some 1,800 updates into a visit, and the earlier form pinned that visit's seven globals. The chooser's
 // own arm is entered directly (10b8:18a8: +94ed = 3, target 24, global 3), which walks to the shelved Tube
 // without the play detour of 10d0:00d8. On arrival 10f0:22c2 begs (local 38), or with the bars shut and a 25%
 // roll plays with the Shelf instead (global 15); that visit is left and the arm entered again.
 const visitTube=()=>{
  cat.field94ed=3;cat.targetType=24;setOddballzGlobal(w,3);
  assert.deepEqual([cat.gs.state,cat.targetType,cat.field94b5],[3,24,24]);
 };
 visitTube();
 let before,after,entries=1;
 for(let i=0;i<2800&&!after;i++){
  if(!before&&cat.gs.state!==3&&entries<6){visitTube();entries++;}
  const begging=cat.sm.state===38;
  if(begging)before=[cat.gs.state,cat.sm.state,cat.targetType];
  step();
  if(begging&&cat.sm.state!==38)after=[cat.gs.state,cat.sm.state,cat.targetType];
 }
 const state=JSON.stringify({before,after,entries,globals:[...cat.gs.history],locals:[...cat.sm.history],
  food:cat.sliders[4].value,packet:cat.responsePacket});
 assert.deepEqual(hand.middle,point);
 assert.deepEqual(before,[3,38,24],state);
 assert.ok(after,state);
 // Local 38 (10d0:0546) leaves for idle unless Honker is hungry, when it returns to global 3. Idle's chooser can
 // enter its own choice on the same update, so idle is read from the history: the global entered after feeding.
 const globals=[...cat.gs.history];
 assert.ok(globals.some((global,i)=>global===5&&globals[i+1]===3),'begging ended in idle: '+state);
 assert.notEqual(cat.sm.state,38);
});

function recallStockEggForReaction({w,step,pointer},beforeResponse){
 const {cat}=w,code=cat.code;
 const point=oddballzCreatureBallPoint(cat.being,36);
 pointer.moveTo(point.x,point.y);pointer.rightDown();step();
 assert.deepEqual([cat.held,w.held,cat.sm.state],[1,1,35]);
 pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();
 assert.equal(w.crate.funnel,1);
 pointer.rightUp();step();step();
 for(let i=0;i<180&&w.crate.out.length;i++)step();
 assert.deepEqual([cat.inEgg,cat.shown,w.crate.out.length],[1,0,0]);
 w.publishShelfContents(); // The normal shelf draw publishes the returned egg's hit rectangle.
 const slot=w.shelf.contents.slots[12+w.scene.eggs[0].slot];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();
 pointer.leftDown();step();assert.deepEqual([w.egg.code,w.egg.held],[code,1]);
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 const begin=cat.heard.length;
 for(let i=0;i<720&&!cat.heard.slice(begin).some(([kind,id])=>kind==='event'&&id===43);i++)step();
 assert.ok(cat.heard.slice(begin).some(([kind,id])=>kind==='event'&&id===43));
 const trace=cat.being.sprite.trace=[];
 beforeResponse?.();
 step();
 return trace;
}

test('stock Zott notices the absent Jester after hatching in the seven-egg playpen',originalWalret,async t=>{
 const records=JSON.parse(readFileSync(new URL('index.json',tree))).creatures;
 const {w,step}=await hatchAtStageRate(t)('ZOTT','AN',1,scene=>{
  scene.eggs[0].name='Zott';
  scene.eggs.push(...otherRetailTrayEggs(records,'AN'));
  const bytes=readFileSync(new URL('eggs/ZOTT/odx/text/AN.rdb',tree));
  scene.eggBrainTables=new Map([['AN',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {cat}=w,row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+172*20,20);
 assert.equal(cat.being.model.oddLoveBreedName,'Jester');
 assert.equal(w.scene.eggs.length,7);assert.ok(!w.scene.eggs.some(egg=>egg.name==='Jester'));
 assert.deepEqual([2,8,14].map(at=>row.getInt16(at,true)),[244,-1,-1]);
 for(let tick=0;tick<240&&!cat.events.includes(172);tick++)step();
 assert.ok(cat.events.includes(172),'the live Cat queued its missing OddLove event');
 step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[8,172,244]);
});

test('stock Walret recognizes the installed Lips TAG and leaves its OddLove timer dormant',originalWalret,async t=>{
 const records=JSON.parse(readFileSync(new URL('index.json',tree))).creatures;
 const {w,step}=await hatchAtStageRate(t)('WALRET','WA',1,scene=>{
  scene.eggs[0].name='Walret';scene.eggs.push(...otherRetailTrayEggs(records,'WA'));
  useRetailWalretBrain(scene);
 });
 const {cat}=w;
 assert.equal(cat.being.model.oddLoveBreedName,'Lips');
 assert.equal(w.scene.eggs.find(egg=>egg.code==='LP').name,'Lips');
 // The LP LNZ calls the breed Lipsoid; 1118:217f compares the installed TAG.
 assert.deepEqual([cat.hasOddLovePartner,cat.oddLoveTicks],[true,3150]);
 for(let tick=0;tick<211;tick++)step();
 assert.equal(cat.oddLoveTicks,3150);
 assert.ok(!cat.heard.some(([kind,id])=>kind==='event'&&id===172));
});

test('stock Zott shows its own reaction when the player recalls its egg',originalWalret,async t=>{
 const sounds=['AN_ODDD1','AN_ODDD2','AN_XTRA3','AN_XTRA4','AN_XTRA5'];
 const waves=new Map(sounds.map(name=>[name,readFileSync(new URL('eggs/ZOTT/odd/sounds/'+name+'.wav',tree))]));
 const heard=[];
 const game=await hatchAtStageRate(t)('ZOTT','AN',6,scene=>{
  scene.deferAmbientGestures=true;
  const bytes=readFileSync(new URL('eggs/ZOTT/odx/text/AN.rdb',tree));
  scene.eggBrainTables=new Map([['AN',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
  const eggWaves=new Map([['AN',new Map([...stockTraySound('AN').waves,...waves])]]);
  scene.createShelfSound=random=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,
   bytes:new Map(),eggWaves},{running:true,playWave(data){if(data)heard.push(Buffer.from(data));return 1;}},random,()=>100);
 });
 const {w}=game,{cat}=w,row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+43*20,20);
 assert.deepEqual([2,8,14].map(offset=>row.getInt16(offset,true)),[230,295,-1]);
 let trace,heardAt;
 const responses=[];
 for(let visit=0;visit<4;visit++){
  trace=recallStockEggForReaction(game,()=>{heardAt=heard.length;});
  responses.push(cat.responsePacket.slice(0,3));
  if(cat.field9273===295&&cat.responsePacket[1]===43)break;
  for(let tick=0;tick<300&&cat.gs.state===26;tick++)game.step();
 }
 assert.deepEqual(responses,[[14,43,230],[14,43,230],[14,43,295]]);
 assert.deepEqual([cat.code,cat.shown,cat.gs.state,cat.sm.state],['AN',1,26,79]);
 const action=trace.find(([verb,id])=>verb==='play'&&id===997);
 assert.equal(action?.[2],2);
 let previous,pair;
 for(let tick=0;tick<220&&cat.gs.state===26&&!pair;tick++){
  const pose=cat.being.body.state[0];
  if(pose===8409&&previous===8408)pair=[previous,pose];
  previous=pose;game.step();
 }
 assert.deepEqual(pair,[8408,8409]);
 const candidates=sounds.slice(2);
 assert.ok(heard.slice(heardAt).some(data=>candidates.some(name=>waves.get(name).equals(data))),'original Zott Wave reached the playback owner');
 for(let tick=0;tick<300&&cat.gs.state===26;tick++)game.step();
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.approach.target,cat.targetType,cat.shown,cat.responsePacket[2]],[7,23,5,14,1,295]);
});

test('installed mature Snowbo recognizes its own breed when the player returns and recalls it',originalWalret,async t=>{
 const records=JSON.parse(readFileSync(new URL('index.json',tree))).creatures;
 const game=await hatchAtStageRate(t)('SNOWBO','SM',1,scene=>{
  scene.deferAmbientGestures=true;
  const bytes=readFileSync(new URL('eggs/SNOWBO/odx/text/SM.rdb',tree));
  scene.eggBrainTables=new Map([['SM',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
  scene.creatureProfiles={integers:new Map([[20,18],...stockVisitDateRows()].map(([id,value])=>['1/5/'+id,value])),
   eggNames:new Map([['1/5','Flurry']])};
 },otherRetailTrayEggs(records,'SM'));
 const {bindOddballzPlaypenTitle}=await import('../../web/oddballz/app.js');
 const title={};bindOddballzPlaypenTitle(title,game.w);
 const {cat}=game.w;
 for(let i=0;i<300&&cat.sm.state===83;i++)game.step();
 assert.deepEqual([cat.code,cat.age,cat.being.model.breedName,cat.being.model.oddLoveBreedName],['SM',18,'Snowbo','Snowbo']);
 const begin=cat.heard.length;
 recallStockEggForReaction(game);
 const events=cat.heard.slice(begin).filter(([kind,id])=>kind==='event'&&(id===171||id===43));
 assert.deepEqual(events.map(([,id])=>id),[171,43]);
 assert.deepEqual([cat.shown,cat.inEgg,cat.age,cat.previousBreedName],[1,0,18,'Snowbo']);
 assert.match(title.title,/Flurry/);
});

for(const pickUp of [false,true])test('stock Norvil reacts to a returning hatch with its own authored action'+
 (pickUp?' and can be picked up mid-animation and recalled again':''),originalWalret,async t=>{
 const game=await hatchAtStageRate(t)('NORVIL','NV',1,scene=>{
  scene.deferAmbientGestures=true;
  const bytes=readFileSync(new URL('eggs/NORVIL/odx/text/NV.rdb',tree));
  scene.eggBrainTables=new Map([['NV',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {w,step}=game,{cat}=w,egg=w.scene.eggs[0];
 assert.deepEqual([cat.code,egg.tray,egg.slot],['NV',1,3]);
 const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+43*20,20);
 assert.deepEqual([2,8,14].map(offset=>row.getInt16(offset,true)),[230,297,298]);
 const responses=[];
 for(let visit=0;visit<4;visit++){
  const trace=recallStockEggForReaction(game);
  responses.push(cat.responsePacket.slice(0,3));
  if(cat.responsePacket[1]===43&&cat.field9273===298){
   assert.deepEqual(cat.responsePacket.slice(0,3),[14,43,298]);
   assert.deepEqual([cat.shown,cat.gs.state,cat.sm.state],[1,26,79]);
   const action=trace.find(([verb,id])=>verb==='play'&&id===1000);
   assert.equal(action?.[2],0);
   // NV.scp 1000 calls 216, whose first sequence runs from 1876 through 1896.
   let previous,advanced=false;
   for(let tick=0;tick<420&&cat.gs.state===26;tick++){
    const frame=cat.being.body.state[0];
    if(previous>=1876&&frame<=1896&&frame===previous+1){
     advanced=true;
     if(pickUp){
      assert.deepEqual([cat.sm.state,cat.responsePacket[2],cat.held],[79,298,0]);
      // The helper grabs ball 36, carries the living creature to the open
      // funnel, waits for its tray return and takes the same egg back out.
      recallStockEggForReaction(game);
      assert.deepEqual([cat.code,cat.inEgg,cat.shown,cat.held,w.egg.held,w.held],['NV',0,1,0,0,0]);
      assert.deepEqual(w.crate.out,[{tray:1,slot:2}]);
      return;
     }
    }
    previous=frame;step();
   }
   assert.ok(advanced,'Norvil displayed consecutive frames of action 216');
   assert.deepEqual([cat.gs.state,cat.sm.state,cat.approach.target,cat.targetType,cat.shown,cat.responsePacket[2]],[7,23,5,14,1,298]);
   return;
  }
  for(let tick=0;tick<300&&cat.gs.state===26;tick++)step();
 }
 assert.fail('Norvil recall selections '+JSON.stringify(responses));
});

test('stock Honker selects its own Brain reaction when its returning hatch completes',originalWalret,async()=>{
 const game=await hatchStockIdleHonker(),{w,step}=game,{cat}=w;
 const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+43*20,20);
 assert.deepEqual([2,8,14].map(offset=>row.getInt16(offset,true)),[230,213,234]);
 let trace=recallStockEggForReaction(game);
 // Each return makes a new choice from HK.RDB. Exercise the whole 230
 // animation on a visit where Honker actually selects it.
 for(let visit=1;cat.responsePacket[2]!==230&&visit<4;visit++){
  assert.deepEqual(cat.responsePacket.slice(0,2),[14,43]);
  assert.ok([213,234].includes(cat.responsePacket[2]));
  for(let tick=0;tick<300&&cat.gs.state===26;tick++)step();
  trace=recallStockEggForReaction(game);
 }
 assert.deepEqual([cat.code,cat.inEgg,cat.shown],['HK',0,1]);
 assert.deepEqual(cat.responsePacket.slice(0,3),[14,43,230]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType],[26,79,14]);
 const action=trace.find(([verb,id])=>verb==='play'&&id===1022);
 // HK.SCP action 1022 ends with body action 792, 450 or 216.
 const endings=[[10361,10362],[8574,8575],[1895,1896]];
 assert.ok(action&&Number.isInteger(action[2])&&endings[action[2]]);
 const poses=[cat.being.body.state[0]];
 for(let i=0;i<300&&cat.gs.state===26&&cat.field9273===230;i++){
  step();
  const frame=cat.being.body.state[0];if(poses.at(-1)!==frame)poses.push(frame);
 }
 assert.deepEqual(poses.slice(-3,-1),endings[action[2]]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.shown],[7,23,1]);
 assert.deepEqual(cat.responsePacket.slice(0,3),[14,43,230]);
});

test('stationary hand in a stock Honker playpen reaches the first full idle timer',originalWalret,async()=>{
 const {w,step}=await hatchStockIdleHonker(),{cat}=w,hand=w.resolveSprite(5),point={...hand.middle};
 const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+21*20,20);
 assert.deepEqual([2,8,14].map(offset=>row.getInt16(offset,true)),[206,223,222]);
 // Which of row 21's three answers is drawn belongs to the visit (206 on one clock, 222 on another). The one whose
 // activity this test follows, 222, is selected through the Brain's forced word when the row is consulted.
 const choose=w.brain.chooseEvent;
 w.brain.chooseEvent=index=>{if(index===21)w.brain.forced=222;return choose(index);};
 for(let i=0;i<2800&&!cat.events.includes(21);i++)step();
 assert.deepEqual(hand.middle,point);
 assert.equal(cat.field93d9,2520);
 assert.ok(cat.events.includes(21));step();
 assert.deepEqual(cat.responsePacket,[5,21,222,-1,-1,75,112]);
 assert.deepEqual([cat.gs.state,cat.sm.state],[32,69]);
});

test('stationary hand in a stock Dynaroo playpen triggers its retail idle-hand reaction',originalWalret,async t=>{
 const {w,step}=await hatchAtStageRate(t)('DYNAROO','DI',5,scene=>{
  scene.deferAmbientGestures=true;
  const bytes=readFileSync(new URL('eggs/DYNAROO/odx/text/DI.rdb',tree));
  scene.eggBrainTables=new Map([['DI',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {cat}=w,hand=w.resolveSprite(5),point={...hand.middle};
 for(let tick=0;tick<2800&&!cat.events.includes(21);tick++)step();
 assert.deepEqual(hand.middle,point);assert.equal(cat.field93d9,2520);
 assert.ok(cat.events.includes(21));
 step();
 // This seed chooses the third alternative. The neighboring directed
 // response test exercises 242 from the same original three-entry row.
 assert.deepEqual(cat.responsePacket.slice(0,3),[5,21,243],JSON.stringify(w.brain.history));
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.sliders[11].value],[26,79,100]);
});

test('stationary hand in a stock Lips playpen admits its original collection response',originalWalret,()=>
 exerciseStockCollectionResponse(hatchFirstRetailEgg,true));

test('direct event 21 on stock Lips selects its authored collection response',originalWalret,()=>
 exerciseStockCollectionResponse(hatchFirstRetailEgg,false));

async function throwAtomicBallForWalret(seed,from,to,prepareVisit=()=>{}){
 const resolve=await loadStockOddballzTransformResolver();
 // Walret's original OddLove partner is Lips. On a seven-egg retail
 // installation the missing-partner event 172 must not interrupt Fetch.
 const records=JSON.parse(readFileSync(new URL('index.json',tree))).creatures;
 const stage=modernEggWorld('WALRET','WA',seed,true,resolve,otherRetailTrayEggs(records,'WA'),scene=>{useRetailWalretBrain(scene);prepareVisit(scene);});
 const {w,pointer,step}=hatchWalretOnStage(stage);
 assert.equal(w.cat.hasOddLovePartner,true);
 const {cat,atomicBall:ball,brain}=w;
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 // Native food polling can interrupt Fetch while a loose Grub is present.
 // Put visible Grubs away through the funnel before offering the Atomic Ball.
 for(const grub of w.foodOwners.filter(owner=>owner.type<=11&&owner.shown&&owner.holder===null)){
  pointer.moveTo(grub.middle.x,grub.middle.y);pointer.leftDown();step();
  assert.equal(grub.held,1,'pick up the loose Grub before offering the ball');
  pointer.moveTo(w.shelf.rect.left+50,w.shelf.rect.top-80);step();step();
  assert.equal(w.crate.funnel,1);
  pointer.leftUp();step();
  for(let tick=0;tick<60&&grub.sm.state!==1;tick++)step();
  assert.deepEqual([grub.sm.state,grub.shown],[1,0]);
 }
 assert.equal(ball.holder,w.shelf);
 pointer.moveTo(ball.middle.x,ball.middle.y);step();pointer.leftDown();step();
 assert.equal(ball.held,1);assert.equal(ball.holder,null);
 pointer.moveTo(...from);step();step();
 const start=cat.heard.length;
 pointer.moveTo(...to);pointer.leftUp();step();
 assert.equal(ball.held,0);
 assert.ok(cat.heard.slice(start).some(([kind,id])=>kind==='event'&&id===103),'a fast hand release must emit event 103');
 for(let tick=0;tick<8&&!brain.history.some(row=>row[1]===103);tick++)step();
 const selected=brain.history.find(row=>row[1]===103);
 assert.equal(selected?.[2],195,'Atomic Ball response history '+JSON.stringify(brain.history));
 assert.deepEqual([cat.gs.state,cat.field9503,cat.targetType,cat.field94b5],[30,19,19,19]);
 assert.ok(cat.sm.state===24||cat.sm.state===25,'Fetch walks toward the loose ball');
 return {w,step,pointer};
}

test('stock Walret starts Fetch after the player throws the Atomic Ball and accepts a stroke after a directed affection choice',originalWalret,async()=>{
 const {w,pointer,step}=await throwAtomicBallForWalret(1,[310,260],[385,260],scene=>{
  const {tray,slot}=scene.eggs.find(egg=>egg.code==='WA'),prefix=tray+'/'+(slot-1)+'/';
  const rows=[[17,100],...stockVisitDateRows()];
  scene.creatureProfiles={integers:new Map(rows.map(([id,value])=>[prefix+id,value]))};
 });
 const {cat,brain}=w;
 // Model the last protected Fetch tick just before the calendar is due.
 // The real countdown expires, then Happiness >90 queues 169 for the next update.
 cat.emotionCooldown=1;cat.field920f=1;
 step();step();
 assert.deepEqual([cat.gs.state,cat.emotionCooldown,cat.events.includes(169)],[30,0,true]);
 // WA.RDB offers 221, 181 and 213. At 1178:0ef8 the first twenty rolls
 // divert a happy creature into Greeting. Choose the hand-approach branch.
 const draw=w.random.next,previous=brain.forced;
 let choseApproach=false;
 brain.forced=213;
 w.random.next=function(){
  const value=draw.call(this);
  if(!choseApproach&&cat.gs.entering&&cat.gs.state===13){
   choseApproach=true;return 20;
  }
  return value;
 };
 try{step();}finally{w.random.next=draw;brain.forced=previous;}
 assert.ok(choseApproach);
 assert.deepEqual(cat.responsePacket.slice(0,3),[8,169,213]);
 assert.deepEqual([w.cat.gs.state,w.cat.targetType],[13,5],'the affectionate response turns Walret toward the hand');
 const coat=exposedPetContact(w.cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3],[3,4,8,9],0);
 assert.ok(coat,'Walret must expose a pettable coat point while approaching the hand');
 const touch=bindStageTouch(w,pointer);
 touch('pointerdown',3,coat.x,coat.y);step();
 assert.deepEqual(Array.from(w.cat.gs.history.slice(0,2)),[6,13],'stroking the approaching creature starts petting');
 touch('pointerup',3,coat.x,coat.y);step();
});

test('stock Walret retrieves the thrown Atomic Ball and brings it back to the hand',originalWalret,async t=>{
 const {w,step,pointer}=await throwAtomicBallForWalret(1,[525,330],[465,330]);
 const {cat,atomicBall:ball}=w;
 pointer.moveTo(465,350);
 const hand=w.resolveSprite(5),{body,sprite}=cat.being,rectangle=body.targetRectangle;
 const contacts=[];
 let secondContact=-1,metHand=false,pickedUp=false,released=false,arrival;
 // 1070:27f4 checks the Cursor against the live gait rectangle. Retain
 // the second contact that can enter LS71 at 10f0:31dd.
 t.mock.method(body,'targetRectangle',(...args)=>{
  const box=rectangle.apply(body,args),target=sprite.targetSprite;
  if(cat.gs.state===30&&cat.sm.state===25&&cat.targetType===5&&target?.middle){
   const {x,y}=target.middle;
   const inside=x>=box.left&&x<=box.right&&y>=box.top&&y<=box.bottom;
   if(inside&&cat.field94b9===1&&target===hand)secondContact=w.updates+1;
   if(inside||contacts.at(-1)?.type!==target.type){
    contacts.push({update:w.updates,type:target.type,working:cat.field94b5,count:cat.field93e7,
     previousContact:cat.field94b9,inside,point:[x,y],hand:{...hand.middle},box});
    if(contacts.length>16)contacts.shift();
   }
  }
  return box;
 });
 for(let tick=0;tick<900&&cat.gs.state===30&&cat.sm.state!==72;tick++){
  const held=cat.attachedType===19&&cat.attachedBall===7&&ball.field5f===1;
  if(held&&!pickedUp){
   pickedUp=true;
   // 10f0:31dd uses Seriousness to choose the give-back animation. Apply
   // that precondition once the stock Brain and body have caught the ball.
   cat.sliders[3].setValue(100);
  }
  const givingBack=held&&cat.sm.state===71;
  if(givingBack&&secondContact===w.updates)metHand=true;
  const last=cat.sm.state,walking=cat.field94b5,passes=cat.field93e7;
  step();
  if(last!==71&&cat.sm.state===71)arrival={update:w.updates,last,walking,passes,working:cat.field94b5,
   cat:{...cat.middle},hand:{...hand.middle},ball:{...ball.middle}};
  if(givingBack&&!cat.attachedType&&!ball.field5f&&(cat.being.sprite.cues&4))released=true;
 }
 assert.ok(pickedUp,'Walret picked up the moving ball at mouth ball 7');
 assert.ok(metHand,'the gait rectangle included the live hand as Walret began giving back the ball: '+JSON.stringify({arrival,contacts}));
 assert.ok(released,'the return animation released the ball on cue 2: '+JSON.stringify({
  global:cat.gs.state,locals:[...cat.sm.history],attachment:cat.attachedType,target:cat.targetType}));
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field93a5,cat.field93a7],[30,72,ball.middle.x,ball.middle.y]);
});

test('a whistle during stock Walret’s Fetch return plays the cue and leaves Brain event 15 unsent',originalWalret,async()=>{
 const {w,step,pointer}=await throwAtomicBallForWalret(1,[525,330],[465,330]);
 const {cat,atomicBall:ball,brain,shell}=w;
 pointer.moveTo(465,350);
 const returning=()=>cat.sm.state===25&&cat.field94b5===5&&cat.attachedSprite===ball;
 for(let tick=0;tick<900&&cat.gs.state===30&&!returning();tick++)step();
 assert.deepEqual([cat.gs.state,cat.targetType,returning(),cat.attachedBall,ball.field5f,w.held,w.grabWait],
  [30,5,true,7,1,0,0]);

 // 10c0:2ab4–2b8f starts the whistle before checking Fetch's working
 // target. Only after that check would it send and record event 15.
 const trace=cat.trace=[],before=cat.heard.length;
 pointer.leftDoubleClick();step();
 assert.equal(shell.leftDouble[0],1);
 const whistles=()=>trace.filter(([kind,id])=>kind==='sound'&&(id===0x8b||id===0x8c));
 assert.equal(whistles().length,1);
 assert.equal(cat.heard.slice(before).some(([kind,event])=>kind==='event'&&event===15),false);
 assert.equal(brain.recent.some(([event])=>event===15),false);
 assert.deepEqual([cat.gs.state,cat.targetType,cat.attachedSprite===ball,cat.attachedBall],[30,5,true,7]);
 step();
 assert.equal(whistles().length,1,'the click is consumed on its first update');
});

test('dragging the Shelf interrupts stock Walret’s funnel return and leaves it available for pickup',originalWalret,()=>{
 const {w,step,pointer}=hatchModernWalret(1,true,()=>null,scene=>{scene.eggNameAvailable=true;});
 const {cat,shelf,crate}=w;
 for(let tick=0;tick<300&&cat.gs.state===28;tick++)step();
 function pickUpWalret(){
  const coat=oddballzCreatureBallPoint(cat.being,36);
  pointer.moveTo(coat.x,coat.y);pointer.rightDown();step();
  assert.deepEqual([cat.held,cat.sm.state,w.held],[1,35,1]);
 }
 pickUpWalret();
 pointer.moveTo(shelf.rect.left+40,shelf.rect.top-80);step();step();
 assert.equal(crate.funnel,1);pointer.rightUp();step();step();
 assert.deepEqual([cat.sm.state,cat.held,crate.funnelBusy],[37,0,1]);
 const actions=cat.being.sprite.trace=[],start={...w.place};
 const grip={x:start.x+3,y:start.y+30};
 pointer.moveTo(grip.x,grip.y);pointer.leftDown();step();
 assert.equal(shelf.held,1);assert.ok(cat.being.rect.top<shelf.rect.top+50);
 pointer.moveTo(grip.x-70,grip.y);step();
 assert.deepEqual(w.place,{x:start.x-70,y:start.y});
 assert.deepEqual([crate.funnel,crate.funnelBusy,cat.out,cat.z],[0,0,1,0]);
 assert.ok(actions.some(([kind,action])=>kind==='play'&&action===44));
 step();pointer.leftUp();step();
 for(let tick=0;tick<180&&cat.sm.state===37;tick++)step();
 assert.notEqual(cat.sm.state,37);assert.notEqual(w.shell.field4,16);
 assert.deepEqual([cat.code,cat.inEgg,cat.shown,cat.justHatched,crate.out],['WA',0,1,1,[{tray:1,slot:6}]]);
 pickUpWalret();
});

test('carrying stock Walret into the funnel releases its mouth-held Atomic Ball before the fall',originalWalret,async()=>{
 const {w,step,pointer}=await throwAtomicBallForWalret(1,[525,330],[465,330]);
 const {cat,atomicBall:ball,shelf}=w;
 pointer.moveTo(465,350);
 // Once Walret has collected the ball, the walk back to the hand retains
 // its mouth grip. Local 70's own leave would drop it before this point.
 for(let tick=0;tick<900&&cat.gs.state===30&&!(cat.sm.state===25&&cat.targetType===5&&cat.attachedType===19);tick++)step();
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,cat.attachedType,cat.attachedBall,ball.field5f],[30,25,5,19,7,1]);
 const p=oddballzCreatureBallPoint(cat.being,36);
 pointer.moveTo(p.x,p.y);pointer.rightDown();step();
 assert.deepEqual([cat.held,cat.sm.state,cat.attachedType],[1,35,19]);
 pointer.moveTo(shelf.rect.left+40,shelf.rect.top-80);step();step();
 assert.equal(w.crate.funnel,1);pointer.rightUp();step();
 assert.deepEqual([cat.sm.state,cat.attachedType,ball.field5f],[35,19,1]);
 step();
 assert.deepEqual([cat.sm.state,cat.held,cat.attachedType,cat.attachedBall,ball.field5f],[37,0,0,-1,0]);
 assert.equal(ball.shown,1);
 assert.ok(ball.holder===null);
});

test('stock Walret carries a loose Dropper to the Gathering meeting point',originalWalret,()=>
 exerciseStockGathering(()=>hatchModernWalret(1,true)));

test('stroking stock Walret during Fetch releases the mouth-held Atomic Ball',originalWalret,async()=>{
 const {w,pointer,step}=await throwAtomicBallForWalret(1,[525,330],[465,330]);
 const {cat,atomicBall:ball}=w;
 pointer.moveTo(465,350);
 let coat;
 for(let tick=0;tick<900&&cat.gs.state===30&&!coat;tick++){
  if(cat.attachedType===19&&cat.attachedBall===7&&ball.field5f===1){
   for(const id of [36,4,5,30,31,7,8,9,10,11,29,2,3]){
    const p=exposedPetContact(cat.being,[id],[3,4,8,9],0),r=ball.rect;
    if(p&&(p.x<r.left||p.x>r.right||p.y<r.top||p.y>r.bottom)){coat=p;break;}
   }
  }
  if(!coat)step();
 }
 assert.ok(coat,'the fetched ball must be attached while a separate coat point is exposed');
 assert.equal(ball.held,0);
 pointer.moveTo(coat.x,coat.y);pointer.leftDown();step();
 assert.deepEqual([cat.gs.history[0],cat.gs.history[1],cat.attachedType,ball.field5f,ball.held],[6,30,0,0,0]);
 assert.ok(ball.holder===null);assert.equal(ball.shown,1);
 pointer.leftUp();step();
});

test('stock Walret eats a loose Lollipop with the gathering limit from GS24',originalWalret,async()=>{
 const resolve=await loadStockOddballzTransformResolver();
 exerciseStockEatEverything(()=>hatchModernWalret(6,true,resolve,scene=>{
  scene.deferAmbientGestures=true;useRetailWalretBrain(scene);
 }));
});

test('stock Walret in Eat Everything swallows the loose Transformer and drifts on authored response 236',originalWalret,async()=>{
 const resolve=await loadStockOddballzTransformResolver();
 const {w,pointer,step}=exerciseStockEatEverything(()=>hatchModernWalret(6,true,resolve,useRetailWalretBrain),16);
 const {cat}=w,coat=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11],[3,4,8,9],0);
 assert.ok(coat,'the drifting pose exposes a coat point');
 pointer.moveTo(coat.x,coat.y);pointer.leftDown();step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[16,62,236]);
 const drift=[0,2,1].map(i=>cat.being.sprite.fudgers[i]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.friction],[38,95,1],
  JSON.stringify({activity:[cat.gs.state,cat.sm.state],drift:drift.map(f=>f.drift),hand:[w.held,cat.held]}));
 // The strength-five push reaches +184 as two whole numbers (1090:1daf truncates each product), and the speed
 // is their length: 5 only at angles where both products are whole (3,4 or 5,0), otherwise down to 4 (4,0).
 // The angle is the visit's draw; 5 was one visit's and 4.47 (4,2) another's.
 assert.ok(cat.speed>=4&&cat.speed<=5,'a strength-five push, truncated per axis: '+cat.speed);
 assert.ok(drift.every(f=>!f.aimDisabled&&Math.abs(f.drift)===2),'coat contact applies strength-five drift on all three axes');
 const point={...cat.middle};
 pointer.leftUp();step();
 assert.ok(cat.middle.x!==point.x||cat.middle.y!==point.y,'the pushed Walret moves after the player lets go');
 assert.deepEqual([w.held,cat.held,cat.shown],[0,0,1]);
});

test('stock Walret completes eating a loose Seismo-Ball whose swallow has no authored response and releases it on funnel return',originalWalret,async()=>{
 const resolve=await loadStockOddballzTransformResolver();
 const {w,pointer,step}=exerciseStockEatEverything(()=>hatchModernWalret(6,true,resolve,useRetailWalretBrain),17);
 const ball=w.resolveSprite(17),p=oddballzCreatureBallPoint(w.cat,36);
 assert.ok(ball.holder===w.cat);assert.equal(ball.shown,0);
 pointer.moveTo(p.x,p.y);pointer.rightDown();step();
 assert.deepEqual([w.cat.held,w.cat.sm.state],[1,35]);
 pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();
 assert.equal(w.crate.funnel,1);pointer.rightUp();step();
 for(let tick=0;tick<180&&ball.holder===w.cat;tick++)step();
 assert.ok(ball.holder===null,'returning Walret left the swallowed ball in its holder');assert.equal(ball.shown,1);
 assert.deepEqual(ball.middle,{x:oddballzFunnelX(w.shelf.rect),y:w.shelf.rect.top});
 assert.deepEqual([ball.speed,ball.angle],[40,-Math.PI/2]);
 for(let tick=0;tick<180&&w.crate.out.length;tick++)step();
 assert.deepEqual([w.cat.inEgg,w.crate.out],[1,[]]);
});

test('directed Walret fold-back ejects two carried toys at the closed Incubator frame',originalWalret,async()=>{
 const pictures=await openStockOddballzPictures();
 const {w,pointer,step}=await hatchFirstRetailEgg('WALRET','WA',1,scene=>prepareWalretStageArt(scene,pictures));
 const {cat,shelf}=w;
 w.publishShelfContents();
 const tab=shelf.contents.buttons[9];
 pointer.moveTo((tab.left+tab.right)>>1,(tab.top+tab.bottom)>>1);step();pointer.leftDown();step();pointer.leftUp();step();
 assert.equal(shelf.player.current,shelf.player.strip.named('ShlfB').index);
 assert.equal(shelf.rect.right-shelf.rect.left,196);
 // Arrange the result of the local40 swallow cue for two genuine stage toys.
 const toys=[w.resolveSprite(17),w.resolveSprite(25)];
 for(const toy of toys){hideOddballzPhysicalOwner(toy);setOddballzPhysicalHolder(toy,cat,w);}
 setOddballzGlobal(w,28);
 assert.equal(cat.sm.state,82);
 for(let tick=0;tick<200&&cat.sm.state===82;tick++)step();
 assert.equal(cat.sm.state,84);
 const outlet={x:oddballzFunnelX(shelf.rect),y:shelf.rect.top};
 for(const toy of toys){
  assert.ok(toy.holder===null);assert.equal(toy.shown,1);
  assert.deepEqual(toy.middle,outlet);assert.deepEqual([toy.speed,toy.angle],[40,-Math.PI/2]);
 }
});

test('a stock Walret folding back into its egg realigns both nonzero body angles after the visit save',originalWalret,async()=>{
 const {w,step}=await hatchFirstRetailEgg('WALRET','WA',1);
 const {cat}=w,{sprite,body}=cat.being;
 // The stock animations choose their own angles. Arrange a tilted and rolled
 // final pose at the native save boundary to exercise both conditional banks.
 const save=w.saveSelectedCreature;
 let saved=false;
 w.saveSelectedCreature=()=>{
  const result=save();
  if(cat.sm.state===84){
   saved=true;
   body.state[10]=19;body.state[11]=-7;
   sprite.fudgers[2].setNow(19);sprite.fudgers[1].setNow(-7);
  }
  return result;
 };
 setOddballzGlobal(w,28);
 assert.equal(cat.sm.state,82);
 for(let tick=0;tick<200&&cat.sm.state===82;tick++)step();
 assert.deepEqual([cat.sm.state,cat.inEgg,cat.shown,saved],[84,1,0,true]);
 assert.equal(sprite.swing,0);
 for(const bank of [sprite.fudgers[2],sprite.fudgers[1]])
  assert.deepEqual([bank.alignmentValue,bank.alignmentFrames,bank.mode],[0,5,3]);
});

test('shaking a dangling Walret releases the Seismo-Ball it swallowed in Eat Everything',originalWalret,async()=>{
 const resolve=await loadStockOddballzTransformResolver();
 // The existing stock observation directly selects Eat Everything. After the
 // authored swallow, all pickup, shake detection and release use stage input.
 const {w,pointer,step}=exerciseStockEatEverything(()=>hatchModernWalret(6,true,resolve,useRetailWalretBrain),17);
 const {cat}=w,ball=w.resolveSprite(17);
 assert.equal(ball.holder===cat,true);assert.equal(ball.shown,0);
 const p=oddballzCreatureBallPoint(cat,36);
 pointer.moveTo(p.x,p.y);pointer.rightDown();step();
 assert.deepEqual([cat.held,cat.sm.state],[1,35]);
 const heard=cat.heard.length;
 for(let tick=0;tick<44&&cat.shakeTicks===0;tick++){
  pointer.moveTo(440+(tick%2)*32,320);step();
 }
 assert.ok(cat.heard.slice(heard).some(([kind,event])=>kind==='event'&&event===18),'the hand motion was recognized');
 assert.equal(cat.shakeTicks,2,'dangling starts and increments the ejection counter in the detecting update');
 for(let count=3;count<=19;count++){
  step();assert.equal(cat.shakeTicks,count);assert.equal(ball.holder===cat,true);assert.equal(ball.shown,0);
 }
 step();assert.equal(cat.shakeTicks,0);assert.equal(ball.holder,null);assert.equal(ball.shown,1);
 assert.equal(cat.held,1,'the toy comes out while the right button still holds Walret');
});

for(const activity of [31,32])test('Walret leaves a loose Lollipop alone on first gathering decision '+activity,originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(6,true,()=>null),{cat,lollipop}=w;
 pointer.moveTo(lollipop.middle.x,lollipop.middle.y);step();pointer.leftDown();step();
 assert.equal(lollipop.held,1);
 pointer.moveTo(670,390);step();step();pointer.leftUp();step();
 assert.equal(lollipop.holder,null);assert.equal(cat.field94fd,0);
 // Let the hatch and its first watch animation finish before entering the activity.
 for(let tick=0;tick<1200&&cat.gs.state===9;tick++)step();
 assert.notEqual(cat.gs.state,9);
 setOddballzGlobal(w,activity);
 for(let tick=0;tick<480&&cat.gs.state===activity;tick++)step();
 assert.deepEqual([...cat.gs.history].slice(0,2),[7,activity],JSON.stringify({global:cat.gs.state,local:cat.sm.state,localHistory:Array.from(cat.sm.history),action:cat.being.sprite.action,updates:cat.being.sprite.updates,decision:cat.field94fb}));
 assert.ok(cat.sm.history.includes(69));assert.equal(cat.field94fb,1);
 assert.equal(cat.attachedType,0);assert.equal(lollipop.holder,null);
});

async function floorLollipopStage(t,route){
 const {createOddballzPlaypen}=await import('../../web/oddballz/playpen.js');
 const pictures=await openStockOddballzPictures();
 // One stock visit supplies the same playpen history up to the floor choice.
 let elapsed=102;
 const nowDescriptor=Object.getOwnPropertyDescriptor(performance,'now');
 Object.defineProperty(performance,'now',{configurable:true,value:()=>elapsed});
 t.after(()=>{if(nowDescriptor)Object.defineProperty(performance,'now',nowDescriptor);else delete performance.now;});
 const records=JSON.parse(readFileSync(new URL('index.json',tree))).creatures;
 const openedAt=stockPlaypenClock().getTime();
 return exerciseFloorLollipop((seed,resolve,place)=>{
  const {scene,random}=modernEggScene('WALRET','WA',seed,true,resolve,otherRetailTrayEggs(records,'WA'),useRetailWalretBrain,()=>elapsed);
  // Base response 172 gives the creature the playpen's indexed pattern.
  scene.tile=pictures.filmstrip('common/base','PLAY').frames[0];
  if(route==='gather'||route==='directed fling')scene.eggInfoAvailable=true;
  const walret=scene.eggs.find(egg=>egg.code==='WA'),slot=`${walret.tray}/${walret.slot-1}`;
  // The lively, moderate-mood profile is used for floor feeding. The
  // other visits favour Gathering.
  const traits=['feed','early pickup','early pickup continues'].includes(route)?[[6,95],[17,55]]:[[11,100]];
  scene.creatureProfiles={...scene.creatureProfiles,integers:new Map(
   [...stockVisitDateRows(),...traits].map(([id,value])=>[`${slot}/${id}`,value]))};
  const game=createOddballzPlaypen({...scene,randomState:random.state},{width:1280,height:757},{readLocalTime:()=>new Date(openedAt+elapsed),retainTrace:false});
  const advance=()=>{elapsed+=ODDBALLZ_UPDATE_MS;game.update();};
  // Wait until the retail tray has introduced Walret in slot seven.
  for(let tick=0;tick<160&&game.world.cat.field9259!==7;tick++)advance();
  assert.equal(game.world.cat.field9259,7);
  const stage=hatchWalretOnStage({w:game.world,pointer:game.pointer,step:advance},place);
  assert.equal(stage.w.crate.newEggCount,7);
  assert.equal(stage.w.shelfSound.soundContext.readTicks(),elapsed);
  assert.equal(stage.w.cat.hasOddLovePartner,true);
  assert.ok(traits.every(([id])=>stage.w.cat.sliders[id-6].value>=50),'the hatch loaded the stock profile traits');
  return stage;
 },route,takeTrainingGrub);
}
test('stock Walret notices a loose Lollipop and feeds when offered',originalWalret,t=>floorLollipopStage(t,'feed'));
test('stock Walret abandons its loose Lollipop approach after a high-mood response',originalWalret,t=>floorLollipopStage(t,'high mood'));
test('stock Walret chooses the loose Pop Box at the start of Gathering',originalWalret,async t=>{
 const {draw,candidates,type}=await floorLollipopStage(t,'gather selection');
 t.diagnostic(`Gathering drew ${draw} over [${candidates.join(', ')}] and selected ${type}`);
});
test('stock Walret flings the loose Lollipop after a directed Make a Mess entry',originalWalret,t=>floorLollipopStage(t,'directed fling'));
test('stock Walret releases the Lollipop when high mood interrupts Make a Mess',originalWalret,t=>floorLollipopStage(t,'make a mess interrupted'));
test('stock Walret walks to gather the floor Lollipop and feeds when offered',originalWalret,t=>floorLollipopStage(t,'gather'));
test('stock Walret interrupts floor feeding when its Lollipop is taken on the first lick',originalWalret,t=>floorLollipopStage(t,'early pickup'));
test('stock Walret resumes feeding from the hand when its Lollipop is taken on the first lick',originalWalret,t=>floorLollipopStage(t,'early pickup continues'));
for(const walking of [false,true])test(walking?'petting stock Walret interrupts its walk to a distant loose Lollipop':
 'petting stock Walret interrupts the approach to a loose Lollipop before its first lick',originalWalret,async()=>{
 const {w,pointer,step}=hatchModernWalret(6,true,await loadStockOddballzTransformResolver(),useRetailWalretBrain),{cat,lollipop}=w;
 pointer.moveTo(lollipop.middle.x,lollipop.middle.y);step();pointer.leftDown();step();
 for(let tick=0;tick<8&&cat.responsePacket[1]!==88;tick++)step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[25,88,201]);
 assert.deepEqual([cat.gs.state,cat.sm.state,lollipop.held,cat.attachedType],[4,45,1,0]);
 if(walking)pointer.moveTo(cat.middle.x>w.stage.width/2?100:w.stage.width-100,170);
 else pointer.moveTo(670,390);
 step();step();
 pointer.leftUp();step();
 assert.equal(lollipop.holder?.type??null,null,'the player released the Lollipop clear of the Shelf');
 if(walking){
  for(let tick=0;tick<180&&cat.gs.state===4&&cat.sm.state!==25;tick++)step();
  assert.deepEqual([cat.gs.state,cat.sm.state,lollipop.held,cat.attachedType],[4,25,0,0],JSON.stringify(cat.responsePacket));
 }else assert.deepEqual([cat.gs.state,cat.sm.state,lollipop.held,cat.attachedType],[4,45,0,0],JSON.stringify(cat.responsePacket));
 const clamp=lollipop.clampRect,r=clamp.left||clamp.top||clamp.right||clamp.bottom?clamp:lollipop.rect;
 const point=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3],[3,4,8,9],0,
  (x,y)=>x<r.left||x>r.right||y<r.top||y>r.bottom);
 assert.ok(point,'Walret exposes its coat while approaching the floor toy');
 assert.equal(cat.field94e1,0,'the approach has not produced a lick');
 pointer.moveTo(point.x,point.y);pointer.leftDown();step();
 assert.equal(cat.field7e53,1);
 assert.deepEqual([...cat.gs.history.slice(0,2)],[6,4]);
 assert.deepEqual([lollipop.held,lollipop.holder,lollipop.z,cat.attachedType],[0,null,0,0]);
 assert.ok(!w.brain.recent.some(([event])=>event===95),'the stroke did not register a first lick');
 assert.deepEqual([...lollipop.model.drawOmitted.slice(2,9)],[0,0,0,0,0,0,0]);
 pointer.leftUp();step();
});
async function offerStockLollipop(seed,pickupResponse,feedingEvent){
 const {w,pointer,step}=hatchModernWalret(seed,true,await loadStockOddballzTransformResolver(),useRetailWalretBrain);
 const {cat,lollipop}=w;
 pointer.moveTo(lollipop.middle.x,lollipop.middle.y);step();pointer.leftDown();step();
 assert.equal(lollipop.held,1);
 const seen=new Set();
 let pickup=cat.responsePacket[1]===88?cat.responsePacket.slice(0,3):null;
 let feeding=cat.field9273===201?cat.responsePacket.slice(0,3):null;
 for(let tick=0;tick<320&&!cat.heard.some(([kind,id])=>kind==='event'&&id===95);tick++){
  const p=oddballzCreatureBallPoint(cat.being,55,cat.rect);
  pointer.moveTo(p.x,p.y);step();
  if(!pickup&&cat.responsePacket[1]===88)pickup=cat.responsePacket.slice(0,3);
  if(!feeding&&cat.field9273===201)feeding=cat.responsePacket.slice(0,3);
  if(cat.gs.state===4)seen.add(cat.sm.state);
 }
 assert.deepEqual(pickup,[25,88,pickupResponse],
  JSON.stringify({seed,history:w.brain.history,packet:cat.responsePacket,states:[...seen]}));
 assert.deepEqual(feeding,[25,feedingEvent,201]);
 assert.ok(seen.has(43));
 assert.ok(w.brain.recent.some(([id,flavour])=>id===95&&flavour===lollipop.field7f71));
 assert.deepEqual([cat.attachedType,lollipop.held],[25,1]);
 return {w,pointer,step};
}
async function offerAndReleaseStockLollipop(seed,pickupResponse,feedingEvent){
 const {w,pointer,step}=await offerStockLollipop(seed,pickupResponse,feedingEvent);
 pointer.leftUp();step();
 return {w,pointer,step};
}
for(const [seed,pickupResponse,feedingEvent] of [[2,209,98],[6,201,88]]){
 test('stock Walret responds to picking up its Lollipop and feeds after event '+feedingEvent,originalWalret,async()=>{
  const {w,pointer,step}=await offerAndReleaseStockLollipop(seed,pickupResponse,feedingEvent);
  if(feedingEvent!==88)return;
  const {cat,lollipop}=w;
  assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,lollipop.held,w.held],[4,44,25,0,0]);
  const at=cat.heard.length;
  pointer.moveTo(lollipop.middle.x,lollipop.middle.y);pointer.leftDown();step();
  assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,lollipop.held,w.held,cat.field7e53],[4,43,25,1,1,0]);
  assert.ok(cat.heard.slice(at).some(([kind,id])=>kind==='event'&&id===90));
  pointer.leftUp();step();
 });
}
test('stock Walret lets go of its Lollipop when stroked during self-feeding',originalWalret,async()=>{
 const {w,pointer,step}=await offerAndReleaseStockLollipop(6,201,88),{cat,lollipop}=w;
 for(let tick=0;tick<8&&cat.sm.state===43;tick++)step();
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,lollipop.held,w.held],[4,44,25,0,0]);
 // The inherited physical release already resets depth while the mouth still owns the toy.
 assert.deepEqual([cat.field9211,cat.being.ballz.field14ea,lollipop.z],[1,0,0]);
 assert.deepEqual([...lollipop.model.drawOmitted.slice(2,9)],[1,1,1,1,1,1,1]);
 // A press on the Lollipop itself takes it back into the hand before the Cat polls.
 const clamp=lollipop.clampRect;
 const pickup=clamp.left||clamp.top||clamp.right||clamp.bottom?clamp:lollipop.rect;
 const point=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3,1,16,17,18,19,20,21],
  [3,4,8,9],0,(x,y)=>x<pickup.left||x>pickup.right||y<pickup.top||y>pickup.bottom);
 assert.ok(point,'Walret exposes a coat ball outside the Lollipop pickup rectangle');
 const touch=bindStageTouch(w,pointer),heard=cat.heard.length;
 touch('pointerdown',2,point.x,point.y);step();
 // 10c0:25eb claims a left press on the Cat (+7e53), independently of a physical pickup (+7e43).
 const physicalHolders=w.list.filter(owner=>owner.field5b&&owner.held).map(owner=>owner.type);
 assert.deepEqual([w.held,cat.field7e53,cat.held,lollipop.held,physicalHolders],[1,1,0,0,[]]);
 assert.deepEqual([...cat.gs.history.slice(0,2)],[6,4]);
 assert.deepEqual([cat.attachedType,cat.field9211,cat.being.ballz.field14ea,lollipop.z],[0,0,1,0]);
 assert.deepEqual([...lollipop.model.drawOmitted.slice(2,9)],[0,0,0,0,0,0,0]);
 assert.ok(cat.heard.slice(heard).some(([kind,id])=>kind==='event'&&id===97));
 touch('pointerup',2,point.x,point.y);step();
});
test('stock Walret lines up with a Lollipop pulled away and released between updates',originalWalret,async()=>{
 const {w,pointer,step}=await offerStockLollipop(6,201,88),{cat,lollipop}=w;
 const before=cat.field94e1,heard=cat.heard.length;
 // The pointer release moves the loose Locopop before the Cat samples
 // mouth distance. Begging then sees that the toy is already on the floor.
 pointer.moveTo(pointer.x+180,pointer.y);pointer.leftUp();step();
 assert.deepEqual([cat.gs.state,cat.sm.state,lollipop.held,lollipop.holder,cat.attachedType],[4,46,0,null,0],
  JSON.stringify({packet:cat.responsePacket,history:[...cat.sm.history],toy:lollipop.middle,press:[pointer.x,pointer.y]}));
 assert.deepEqual([...cat.sm.history.slice(0,3)],[46,38,43]);
 assert.ok(cat.being.sprite.history.includes(294),'floor alignment queued its final positioning action');
 assert.ok(cat.heard.slice(heard).some(([kind,event])=>kind==='event'&&event===97));
 // WA.RDB inherits the common event-97 choice, 203. It is consumed before
 // the next coat sample and ends the floor alignment in this stock visit.
 step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[25,97,203]);
 assert.deepEqual([cat.gs.state,cat.sm.state],[26,79]);
 assert.deepEqual([cat.field94e1,cat.attachedType,lollipop.held,lollipop.holder,lollipop.z],[before,0,0,null,0]);
 assert.deepEqual([...lollipop.model.drawOmitted.slice(2,9)],[0,0,0,0,0,0,0]);
});
test('stock Modvark knocks its favorite Lollipop off the shelf and the hand catches it',originalWalret,
 t=>exerciseFavoriteLollipopCatch(hatchAtStageRate(t)));

test('retail Walret feeds from the offered Lollipop and records its actual flavour',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(),{cat,lollipop}=w;
 pointer.moveTo(lollipop.middle.x,lollipop.middle.y);step();pointer.leftDown();step();
 assert.equal(lollipop.held,1);
 const face=()=>oddballzCreatureBallPoint(cat.being,55,cat.rect);
 const offer=()=>{const p=face();pointer.moveTo(p.x,p.y);};
 offer();step();step();
 // Start from the feeding decision. Its targeting, approach, lick animation
 // and flavour feedback then advance through ordinary stage ticks.
 clearOddballzScript(cat.being.sprite,1,cat.being.body);setOddballzGlobal(w,4);
 const seen=new Set();
 for(let tick=0;tick<300&&!cat.heard.some(([kind,id])=>kind==='event'&&id===95);tick++){
  seen.add(cat.sm.state);offer();step();
 }
 assert.ok(seen.has(43),'reached the mouth with the held Lollipop: '+[...seen]);
 assert.ok(cat.heard.some(([kind,id])=>kind==='event'&&id===95),'stock lick cue notified the Brain: '+[...seen]);
 assert.ok(w.brain.recent.some(([id,flavour])=>id===95&&flavour===lollipop.field7f71),'recorded the actual toy flavour');
 assert.equal(cat.attachedType,25);assert.ok(cat.field94e1>0);
 const releases=cat.heard.filter(([kind,id])=>kind==='event'&&id===97).length;
 pointer.leftUp();step();
 assert.equal(cat.sm.state,44);assert.equal(lollipop.held,0);
 assert.equal(cat.heard.filter(([kind,id])=>kind==='event'&&id===97).length,releases,'handoff to self-feeding');
 const first=cat.field94e1;
 for(let tick=0;tick<300&&cat.sm.state===44&&cat.field94e1===first;tick++)step();
 assert.ok(cat.field94e1>first,'the released toy reached its own lick cue');
 pointer.moveTo(lollipop.middle.x,lollipop.middle.y);step();pointer.leftDown();step();
 assert.equal(lollipop.held,1);assert.equal(cat.sm.state,43,'regains the offered toy at its mouth');
 const slot=w.shelf.contents.toyBounds;
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();pointer.leftUp();step();
 assert.equal(lollipop.holder,w.shelf);
 for(let tick=0;tick<8;tick++)step();
 assert.equal(cat.attachedType,0);assert.equal(cat.field9211,0);
});

test('retail Lollipop leaves the shelf, drops on the floor, and returns to its slot on a second pickup',originalWalret,async()=>{
 const pictures=await openStockOddballzPictures(),cues=new Map(),heard=[];
 for(const [name,edition] of [['PULL1','base'],['PUT2','base']])
  cues.set(name+'.WAV',readFileSync(new URL('sounds/'+edition+'/sounds/'+name+'.wav',tree)));
 const {w,step,pointer}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>{
  prepareWalretStageArt(scene,pictures);
  scene.createShelfSound=rng=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,bytes:cues},
   {running:true,playWave(bytes){if(bytes!==null)heard.push(bytes);return 1;}},rng,()=>100);
 });
 const toy=w.resolveSprite(25),background=createOddballzSurface(w.stage.width,w.stage.height);
 background.pixels.fill(w.scene.colours.index(15));
 const draw=()=>drawOddballzWorld(w,background).surface;
 const before=draw(),home={...toy.middle};
 assert.equal(toy.holder,w.shelf);assert.equal(w.shelf.contents.home[8],1);
 const take=()=>{pointer.moveTo(toy.middle.x,toy.middle.y);step();pointer.leftDown();step();};
 take();assert.deepEqual([toy.held,toy.shown,toy.holder,w.held],[1,1,null,1]);
 assert.ok(cues.get('PULL1.WAV').equals(heard.at(-1)));
 pointer.moveTo(570,320);step();step();
 const carried=draw();
 assert.equal(w.shelf.contents.home[8],0);
 const changed=(r,a,b)=>{
  for(let y=Math.max(0,r.top);y<Math.min(w.stage.height,r.bottom);y++){
   for(let x=Math.max(0,r.left);x<Math.min(w.stage.width,r.right);x++){
    const at=y*w.stage.width+x;if(a.pixels[at]!==b.pixels[at])return true;
   }
  }
  return false;
 };
 assert.ok(changed(toy.rect,carried,before),'LOLP is visible at the hand');
 pointer.leftUp();step();assert.deepEqual([toy.held,toy.holder,toy.shown,w.held],[0,null,1,0]);
 const floor={...toy.rect};
 assert.ok(changed(floor,draw(),before),'LOLP remains on the floor after release');
 take();assert.deepEqual([toy.held,toy.holder],[1,null]);
 pointer.moveTo(home.x,home.y);step();pointer.leftUp();step();
 assert.deepEqual([toy.holder,toy.held,toy.shown,w.held],[w.shelf,0,0,0]);
 assert.ok(cues.get('PUT2.WAV').equals(heard.at(-1)));
 const returned=draw();assert.equal(w.shelf.contents.home[8],1);assert.equal(changed(floor,returned,before),false);
 assert.deepEqual(w.cat.heard.filter(([kind,id])=>kind==='event'&&id>=88&&id<=92).map(([,id])=>id),[88,91,90,89]);
});

test('retail Shelf draws its published eggs without a second pass over the roster',originalWalret,async()=>{
 const pictures=await openStockOddballzPictures();
 const {w,step}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>prepareWalretStageArt(scene,pictures));
 step();
 const background=createOddballzSurface(w.stage.width,w.stage.height),{crate}=w;
 const draw=()=>drawOddballzWorld(w,background).surface.pixels;
 const egg=crate.eggs[0],out={tray:egg.tray,slot:egg.slot-1};
 // Render the reference with the original roster filter and slot sort.
 const publish=w.publishShelfContents;
 w.publishShelfContents=()=>({home:publish().home});
 const open=draw();crate.out.push(out);const away=draw();crate.out.pop();
 crate.tray++;const otherTray=draw();crate.tray--;
 w.publishShelfContents=publish;
 assert.ok(!open.every((pixel,i)=>pixel===away[i]),'taking Walret removes its egg art');
 let filters=0;
 const filter=crate.eggs.filter;
 crate.eggs.filter=function(...args){filters++;return filter.apply(this,args);};
 assert.deepEqual(draw(),open);
 crate.out.push(out);assert.deepEqual(draw(),away);crate.out.pop();
 crate.tray++;assert.deepEqual(draw(),otherTray);crate.tray--;
 assert.deepEqual(draw(),open);
 assert.equal(filters,0,'the shelf already published the tray and its occupied slots');
});

test('retail Shelf handle follows the pointer, carries the shelved toys and stops at the stage edge',originalWalret,async()=>{
 const pictures=await openStockOddballzPictures();
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>prepareWalretStageArt(scene,pictures));
 const {shelf}=w,background=createOddballzSurface(w.stage.width,w.stage.height);
 const draw=()=>drawOddballzWorld(w,background);
 const events=[],forward=w.event;w.event=n=>{events.push(n);forward(n);};
 step();draw();
 const start={...w.place},toy={...w.lollipop.rect},x=start.x+3,y=start.y+30;
 pointer.moveTo(x,y+1);step();pointer.leftDown();step();assert.equal(shelf.held,0);pointer.leftUp();step();
 pointer.moveTo(x,y);step();pointer.leftDown();step();
 assert.deepEqual([shelf.held,w.held,shelf.holder],[1,1,null]);
 pointer.moveTo(x-70,y-50);step();draw();
 assert.deepEqual(w.place,{x:start.x-70,y:start.y-50});
 assert.equal(w.lollipop.rect.left,toy.left-70);assert.equal(w.lollipop.rect.top,toy.top-50);
 assert.equal(w.lollipop.holder,shelf);
 pointer.moveTo(0,0);step();draw();assert.deepEqual(w.place,{x:0,y:0});
 pointer.leftUp();step();assert.deepEqual([shelf.held,w.held,shelf.holder,shelf.speed],[0,0,null,0]);
 assert.deepEqual(events.filter(n=>n>=2&&n<=4),[2,3]);assert.equal(shelf.fielda7,1);
 // Cat +f0 tests its projected balls even before hatch. At the origin this
 // ball lies over the handle and the Cat precedes the Shelf for pointer input.
 pointer.moveTo(10,10);step();pointer.leftDown();step();
 assert.deepEqual([w.cat.inEgg,w.cat.shown,w.cat.field7e53,w.held,shelf.held],[1,0,1,1,0]);
 pointer.leftUp();step();
 assert.deepEqual([w.cat.field7e53,w.held,shelf.held],[0,0,0]);
 assert.deepEqual(events.filter(n=>n>=2&&n<=4),[2,3]);
});

for(const failHidden of [false,true])test('dragging the stock Shelf restores its released position after '+(failHidden?'a failed hidden save retried on departure':'a hidden-tab save'),originalWalret,async t=>{
 const {indexedDB}=memoryOrigin(),win=new EventTarget(),doc=new EventTarget(),services={},failures=[],writes=[];
 let game,pending,failNext=failHidden;
 const retire=await bindOddballzCreatureProfiles(services,{win,doc,
  async openStorage(){
   const store=await openOddballzStorage({indexedDB});
   return {...store,async writeToyOptions(changes){
    if(changes.has(1)){
     writes.push(changes.get(1));
     if(failNext){failNext=false;throw new DOMException('Injected storage failure','QuotaExceededError');}
    }
    return store.writeToyOptions(changes);
   }};
  },
  onFailure:(key,error)=>failures.push([key,error.name]),
  checkpoint:()=>{pending=game.w.checkpointShelfPosition();}
 });
 t.after(retire);
 game=modernEggWorld('WALRET','WA',1,false,null,[],scene=>Object.assign(scene,services));
 const {w,pointer,step}=game,start={...w.place},grip={x:start.x+3,y:start.y+30};
 pointer.moveTo(grip.x,grip.y);step();pointer.leftDown();step();
 assert.deepEqual([w.shelf.held,w.held],[1,1]);
 pointer.moveTo(grip.x-70,grip.y-50);step();step();pointer.leftUp();step();
 const position={x:start.x-70,y:start.y-50};
 assert.deepEqual(w.place,position);assert.deepEqual([w.shelf.held,w.held,w.shelf.speed],[0,0,0]);
 const {left,top,right,bottom}=w.shelf.rect,rect=[left,top,right,bottom];
 doc.visibilityState='hidden';doc.dispatchEvent(new Event('visibilitychange'));await pending;
 assert.deepEqual(writes,[rect]);
 async function reopen(){
  const db=await openOddballzStorage({indexedDB});
  try{
   const profiles=await db.readCreatureProfiles();
   return modernEggWorld('WALRET','WA',1,false,null,[],scene=>{scene.creatureProfiles=profiles;}).w.place;
  }finally{db.close();}
 }
 assert.deepEqual(await reopen(),failHidden?start:position);
 assert.deepEqual(failures,failHidden?[['oddballz.profileSaveFailed','QuotaExceededError']]:[]);
 win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:false}));await pending;
 assert.deepEqual(writes,failHidden?[rect,rect]:[rect]);
 if(failHidden)assert.deepEqual(await reopen(),position);
});

test('retail Shelf handle throws from its right end using the two sampled pointer positions',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('WALRET','WA');
 const {shelf}=w,startX=w.place.x,gripX=shelf.rect.right-3,gripY=shelf.rect.top+30;
 const events=[],forward=w.event;w.event=n=>{events.push(n);forward(n);};
 pointer.moveTo(gripX,gripY);step();pointer.leftDown();step();
 assert.equal(shelf.held,1);
 pointer.moveTo(gripX-240,gripY);pointer.leftUp();step();
 assert.deepEqual([...w.shell.x.slice(0,2)],[gripX-240,gripX]);
 assert.deepEqual([shelf.held,w.held,shelf.speed,w.place.x],[0,0,100,startX-100]);
 assert.deepEqual(events.filter(n=>n>=2&&n<=4),[2,4]);
});

test('stock Grinnz approaches the thrown Shelf when its authored chase response is selected',originalWalret,async t=>{
 const {w,pointer,step}=await hatchAtStageRate(t)('GRINNZ','GZ',1,scene=>{
  scene.creatureProfiles={toyOptions:new Map([[0x81,scene.eggs[0].tray-1]])};
  const bytes=readFileSync(new URL('eggs/GRINNZ/odx/text/GZ.rdb',tree));
  scene.eggBrainTables=new Map([['GZ',{RDB:readOddballzSpeciesBrain(bytes,scene.brainDefaults)}]]);
 });
 const {cat,shelf}=w,x=shelf.rect.right-3,y=shelf.rect.top+30;
 pointer.moveTo(x,y);step();pointer.leftDown();step();assert.equal(shelf.held,1);
 // Stock GZ.rdb gives event 4 three equally weighted choices: 198, 229 and 197.
 // Direct just that selection; the handle and release generate the event.
 w.brain.forced=197;
 const heard=cat.heard.length;
 pointer.moveTo(x-240,y);pointer.leftUp();step();
 assert.deepEqual([shelf.held,w.held],[0,0]);
 assert.ok(cat.heard.slice(heard).some(([kind,id])=>kind==='event'&&id===4));
 for(let n=0;n<3&&cat.responsePacket[1]!==4;n++)step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[1,4,197]);
 assert.deepEqual([...cat.gs.history.slice(0,2)],[15,16]);
 assert.equal(cat.field94b5,1);
 assert.ok([24,25].includes(cat.sm.state),'the walking controller approaches the Shelf');
});

for(const edgeOffset of [0,1])test('a loose Walret egg drops beside the closed incubator '+(edgeOffset?'one pixel outside its funnel corridor':'at the inclusive funnel edge'),originalWalret,async()=>{
 const pictures=await openStockOddballzPictures();
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>prepareWalretStageArt(scene,pictures));
 const {egg,shelf,crate}=w,events=[],forward=w.event;
 w.event=id=>{events.push(id);forward(id);};
 const moveToRect=r=>pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);
 const publish=()=>w.publishShelfContents();
 step();step();publish();moveToRect(shelf.contents.slots[19]);pointer.leftDown();step();
 assert.deepEqual([egg.code,egg.held],['WA',1]);
 pointer.moveTo(480,320);step();step();pointer.leftUp();step();
 assert.deepEqual([egg.held,egg.holder,w.cat.inEgg],[0,null,1]);
 moveToRect(shelf.contents.buttons[9]);pointer.leftDown();step();pointer.leftUp();step();publish();
 assert.equal(shelf.field7f77,0);
 assert.equal(shelf.rect.right-shelf.rect.left,196,'the authored ShlfB frame must be active');
 moveToRect(egg.rect);pointer.leftDown();step();assert.equal(egg.held,1);
 const x=shelf.rect.right-187+edgeOffset,y=shelf.rect.top-80;
 pointer.moveTo(x,y);step();step();
 pointer.moveTo(pointer.x+x-egg.middle.x,pointer.y+y-egg.middle.y);step();step();
 const middle=egg.middle;
 assert.deepEqual([middle.x,middle.y],[shelf.rect.left+9+edgeOffset,y]);
 assert.equal(crate.funnel,0);
 events.length=0;pointer.leftUp();step();
 // At the edge 0608 enters the fall but cancels it in the same update
 // because the funnel is closed. 28e0 clears busy only on an open→closed edge.
 // The Cat ticks after the egg. Its in-egg wobble roll (10d8:0386, rand()%101<=1)
 // can admit the hatch on this same update, and local 83's entry (10d8:0626)
 // then forbids pickup again; otherwise the released egg stays takeable.
 assert.deepEqual([events.includes(40),egg.held,egg.falling,egg.takeable,crate.funnelBusy],
  [edgeOffset===1,0,0,w.cat.sm.state===83?0:1,edgeOffset===0?1:0]);
 assert.deepEqual(crate.out,[{tray:1,slot:6}]);
});

test('the legacy retail Shelf tray arrows restore the occupied tray and cancel a drag off the button',originalWalret,async()=>{
 const {scene,random}=originalEggScene();
 prepareWalretStageArt(scene,await openStockOddballzPictures());
 scene.creatureProfiles={toyOptions:new Map([[0x81,1]])};
 const w=createOddballzWorld(scene,{width:640,height:480},random),pointer=createOddballzPointer(),step=()=>updateOddballzWorld(w,pointer);
 const background=createOddballzSurface(640,480),surface=createOddballzSurface(640,480);
 const draw=()=>drawOddballzWorld(w,background,surface),base=scene.shelf.named('ShlfA');
 const move=name=>{
  const f=scene.shelf.named(name);
  pointer.moveTo(w.place.x-base.left+((f.left+f.right)>>1),w.place.y-base.top+((f.top+f.bottom)>>1));step();
 };
 assert.equal(w.crate.tray,2);draw();
 const egg=scene.shelf.named('EggG'),x=w.place.x-base.left+egg.left,y=w.place.y-base.top+egg.top;
 const slot=()=>Array.from({length:egg.height},(_,dy)=>surface.pixels.slice((y+dy)*surface.width+x,(y+dy)*surface.width+x+egg.width));
 const empty=slot();
 move('EgCr_Button0A');pointer.leftDown();step();pointer.moveTo(1,1);step();pointer.leftUp();step();
 assert.equal(w.crate.tray,2);
 move('EgCr_Button0A');pointer.leftDown();step();pointer.leftUp();step();draw();
 assert.equal(w.crate.tray,1);assert.notDeepEqual(slot(),empty);
 move('EgCr_Button1A');pointer.leftDown();step();pointer.leftUp();step();draw();
 assert.equal(w.crate.tray,2);assert.deepEqual(slot(),empty);
});

test('the legacy retail Shelf Quit button paints its pressed frame and exits only on an inside release',originalWalret,async()=>{
 const {scene,random}=originalEggScene();
 prepareWalretStageArt(scene,await openStockOddballzPictures());
 const w=createOddballzWorld(scene,{width:640,height:480},random),pointer=createOddballzPointer(),step=()=>updateOddballzWorld(w,pointer);
 const background=createOddballzSurface(640,480),surface=createOddballzSurface(640,480);
 const draw=()=>drawOddballzWorld(w,background,surface);
 const base=scene.shelf.named('ShlfA'),button=scene.shelf.named('Shlf_Button5A');
 const x=w.place.x-base.left+button.left,y=w.place.y-base.top+button.top;
 const crop=()=>Array.from({length:button.height},(_,dy)=>surface.pixels.slice((y+dy)*surface.width+x,(y+dy)*surface.width+x+button.width));
 const hover=()=>{pointer.moveTo(x+(button.width>>1),y+(button.height>>1));step();};
 let exits=0;const {bindOddballzQuitCommand}=await import('../../web/oddballz/app.js');
 const dispatch=bindOddballzQuitCommand(w,{click(){exits++;}});
 assert.equal(scene.stageContents,undefined);draw();const resting=crop();
 hover();pointer.leftDown();step();draw();
 assert.notDeepEqual(crop(),resting,'the authored pressed picture is displayed');
 pointer.moveTo(1,1);step();pointer.leftUp();step();draw();
 assert.deepEqual(crop(),resting);assert.equal(dispatch(),false);
 hover();pointer.leftDown();step();pointer.leftUp();step();
 assert.equal(w.shell.field4,13);assert.equal(dispatch(),true);assert.equal(dispatch(),false);assert.equal(exits,1);
});

test('retail Shelf Quit cancels a drag-out and posts the exit command on an inside release',originalWalret,async()=>{
 const pictures=await openStockOddballzPictures();
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>prepareWalretStageArt(scene,pictures));
 const {shelf}=w,surface=createOddballzSurface(w.stage.width,w.stage.height);
 let exits=0;
 const {bindOddballzQuitCommand}=await import('../../web/oddballz/app.js');
 const dispatchQuit=bindOddballzQuitCommand(w,{click(){exits++;}});
 drawOddballzWorld(w,surface);
 const quit=shelf.contents.buttons[5],hover=()=>{pointer.moveTo((quit.left+quit.right)>>1,(quit.top+quit.bottom)>>1);step();};
 hover();pointer.leftDown();step();
 assert.equal(shelf.buttonFrameOffsets[5],1,'the stock Quit control is pressed');
 pointer.moveTo(400,200);step();pointer.leftUp();step();
 assert.deepEqual([shelf.buttonFrameOffsets[5],w.shell.field4],[0,0]);
 assert.equal(dispatchQuit(),false);assert.equal(exits,0);
 hover();pointer.leftDown();step();pointer.leftUp();step();
 assert.deepEqual([shelf.buttonFrameOffsets[5],w.shell.field4],[0,13]);
 assert.equal(dispatchQuit(),true);assert.equal(dispatchQuit(),false);
 assert.deepEqual([w.shell.field4,exits],[0,1]);
});

test('retail Shelf tab cancels a drag-out and returns toys and the egg after minimize and restore',originalWalret,async()=>{
 const pictures=await openStockOddballzPictures();
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>prepareWalretStageArt(scene,pictures));
 const {shelf}=w,background=createOddballzSurface(w.stage.width,w.stage.height);
 const draw=()=>drawOddballzWorld(w,background);
 const moveToRect=r=>pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);
 const tab=()=>shelf.contents.buttons[6];
 const events=[],forward=w.event;w.event=n=>{events.push(n);forward(n);};
 draw();moveToRect(tab());step();pointer.leftDown();step();
 assert.equal(shelf.buttonFrameOffsets[6],1);
 pointer.moveTo(400,200);step();pointer.leftUp();step();draw();
 assert.deepEqual([shelf.field7f73,shelf.buttonFrameOffsets[6]],[1,0]);
 const home={...w.lollipop.rect},eggSlot={...shelf.contents.slots[19]};
 const acceptsEgg=()=>oddballzOnCrate(w.crate,w.place,eggSlot.left,eggSlot.top,shelf);
 assert.equal(acceptsEgg(),true);
 moveToRect(tab());step();pointer.leftDown();step();pointer.leftUp();step();draw();
 assert.deepEqual([shelf.field7f73,shelf.buttonFrameOffsets[6],shelf.player.current],[0,2,shelf.player.strip.named('ShlfC').index]);
 assert.equal(w.lollipop.holder,w.resolveSprite(3));assert.equal(w.egg.holder,w.resolveSprite(3));
 assert.equal(acceptsEgg(),false);
 moveToRect(home);step();pointer.leftDown();step();assert.equal(w.held,0);pointer.leftUp();step();
 moveToRect(tab());step();pointer.leftDown();step();pointer.leftUp();step();draw();
 assert.deepEqual([shelf.field7f73,shelf.buttonFrameOffsets[6],shelf.player.current],[1,0,shelf.player.strip.named('ShlfA').index]);
 assert.deepEqual(events.filter(n=>n===5||n===6),[5,6]);
 assert.equal(w.lollipop.holder,shelf);assert.equal(w.egg.holder,shelf);
 assert.equal(acceptsEgg(),true);
 moveToRect(w.lollipop.rect);step();pointer.leftDown();step();assert.equal(w.lollipop.held,1);
});

test('retail egg tray arrows wrap across the spare tray and select Grinnz without duplicating the loose egg',originalWalret,
 ()=>exerciseRetailEggTray(modernEggWorld,tree));
test('retail egg tray profile reopens on the browsed tray with an egg out and follows its automatic funnel return',originalWalret,
 ()=>exerciseSavedRetailTray(modernEggWorld,tree));
test('saved Grinnz tray becomes an empty spare in retail-only play and recovers its egg when the roster returns',originalWalret,
 ()=>exerciseChangedRetailRoster(modernEggWorld,tree));
test('suspending a playpen before visibilitychange saves the pointer-selected Grinnz tray for a fresh visit',originalWalret,
 ()=>exerciseSuspendedRetailTray(modernEggWorld,tree));

test('retail crate tab closes only the egg compartment and restores its authored slot for pickup',originalWalret,async()=>{
 const pictures=await openStockOddballzPictures();
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>prepareWalretStageArt(scene,pictures));
 const {shelf}=w,background=createOddballzSurface(w.stage.width,w.stage.height);
 function draw(){drawOddballzWorld(w,background);}
 function hover(r){pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();}
 function clickTab(i){hover(shelf.contents.buttons[i]);pointer.leftDown();step();pointer.leftUp();step();draw();}
 const events=[],forward=w.event;
 w.event=n=>{events.push(n);forward(n);};
 draw();
 const slot={...shelf.contents.slots[19]},acceptsEgg=()=>oddballzOnCrate(w.crate,w.place,slot.left,slot.top,shelf);
 clickTab(9);
 assert.deepEqual([shelf.field7f73,shelf.field7f77,shelf.buttonFrameOffsets[9],shelf.player.current],
  [1,0,2,shelf.player.strip.named('ShlfB').index]);
 assert.equal(w.lollipop.holder,shelf);assert.equal(w.egg.holder,w.resolveSprite(3));assert.equal(acceptsEgg(),false);
 hover(slot);pointer.leftDown();step();assert.equal(w.egg.held,0);pointer.leftUp();step();
 clickTab(6);clickTab(6);
 assert.equal(shelf.player.current,shelf.player.strip.named('ShlfB').index);
 assert.equal(w.egg.holder,w.resolveSprite(3));assert.equal(acceptsEgg(),false);
 clickTab(9);
 assert.deepEqual([shelf.field7f73,shelf.field7f77,shelf.buttonFrameOffsets[9],shelf.player.current],
  [1,1,0,shelf.player.strip.named('ShlfA').index]);
 assert.deepEqual(events.filter(n=>n===5||n===6),[5,5,6,6]);
 assert.equal(w.egg.holder,shelf);assert.equal(acceptsEgg(),true);
 hover(shelf.contents.slots[19]);pointer.leftDown();step();assert.equal(w.egg.held,1);assert.equal(w.egg.code,'WA');
});

test('reselecting the displayed Flavorizer swatch keeps the other playpen’s saved color and retries a failed change',originalWalret,async()=>{
 const {indexedDB}=memoryOrigin(),a=await openOddballzStorage({indexedDB}),b=await openOddballzStorage({indexedDB});
 try{
  const profiles=await a.readCreatureProfiles(),writes=[];
  let failNext=false;
  const {w,pointer,step}=modernEggWorld('WALRET','WA',1,true,null,[],scene=>{
   scene.creatureProfiles=profiles;
   scene.writeToyOptions=changes=>{
    const write=failNext?Promise.resolve(false):a.writeToyOptions(changes);
    failNext=false;writes.push(write);return write;
   };
  });
  async function pick(row){
   const p=w.flavorPicker;pointer.moveTo(p.middle.x,p.middle.y);step();pointer.leftDown();step();step();
   assert.equal(p.field7f7b,1);
   const r=p.swatches[row];pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();pointer.leftUp();step();
   assert.equal(p.field7f7b,0);await Promise.all(writes);
  }
  await b.writeToyOptions(new Map([[50,10]]));
  await pick(5);
  assert.equal(w.shell.field404,7);assert.equal((await b.readCreatureProfiles()).toyOptions.get(50),10);
  assert.equal(writes.length,0);
  failNext=true;await pick(3);
  assert.equal(w.shell.field404,5);assert.equal((await b.readCreatureProfiles()).toyOptions.get(50),10);
  await pick(5);assert.equal((await b.readCreatureProfiles()).toyOptions.get(50),5);
  await pick(5);assert.equal(writes.length,2);
 }finally{a.close();b.close();}
});
test('retail VIEW picker draws six swatches and commits the row under the released pointer',originalWalret,async()=>{
 const pictures=await openStockOddballzPictures();
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[],scene=>{
  prepareWalretStageArt(scene,pictures);
  scene.stageContents.shelf.filmstrips.set('\\art\\flmstrps\\View.flm',pictures.filmstrip('common/base','VIEW'));
 });
 const picker=w.flavorPicker,slot={...picker.rect},background=createOddballzSurface(w.stage.width,w.stage.height);
 background.pixels.fill(w.scene.colours.index(15));
 assert.equal(picker.holder,w.shelf);assert.equal(w.shell.field404,7);
 pointer.moveTo(picker.middle.x,picker.middle.y);step();pointer.leftDown();step();step();
 assert.deepEqual([picker.field7f7b,w.held,picker.holder,picker.rect.left,picker.rect.top],[1,1,null,slot.right,slot.top-137]);
 assert.deepEqual([...picker.selectors],[2,3,4,5,6,7]);
 const {surface}=drawOddballzWorld(w,background),at=(x,y)=>surface.pixels[y*surface.width+x];
 const base=picker.player.strip.named('BaseA');
 // Compare the first opaque pixel on the authored top border with the stage.
 const top=base.pixels.subarray((base.height-1)*base.stride,(base.height-1)*base.stride+base.width);
 const clear=w.scene.colours.index(253),border=top.findIndex(pixel=>pixel!==clear);
 assert.ok(border>=0);assert.equal(at(picker.rect.left+border,picker.rect.top),top[border]);
 for(const [i,r] of picker.swatches.entries()){
  const y=(r.top+r.bottom)>>1;
  assert.equal(at(r.left,y),w.scene.colours.index(10+(i+2)*10));
  assert.equal(at(r.right,y),w.scene.colours.index(19+(i+2)*10));
 }
 const choice=picker.swatches[3];pointer.moveTo((choice.left+choice.right)>>1,(choice.top+choice.bottom)>>1);step();
 assert.equal(w.shell.field404,7);pointer.leftUp();step();
 assert.deepEqual([w.shell.field404,w.dropper.field7f71,picker.field7f7b,w.held,picker.holder],[5,6,0,0,w.shelf]);
});

test('stock Grinnz responds when the player pulls the Lollipop away after a lick',originalWalret,async()=>{
 const {w,pointer,step}=await hatchFirstRetailEgg('GRINNZ','GZ',1,scene=>{
  const data=readFileSync(new URL('eggs/GRINNZ/odx/text/GZ.rdb',tree));
  scene.eggBrainTables=new Map([['GZ',{RDB:readOddballzSpeciesBrain(data,scene.brainDefaults)}]]);
  // Reopen on Grinnz's own installed tray, then drag its egg out normally.
  scene.creatureProfiles={toyOptions:new Map([[0x81,1]])};
 });
 const {cat,lollipop}=w;pointer.moveTo(lollipop.middle.x,lollipop.middle.y);step();
 pointer.leftDown();step();assert.equal(lollipop.held,1);
 const trace=cat.being.sprite.trace=[];
 for(let i=0;i<500&&!w.brain.recent.some(([id])=>id===95);i++){
  const face=oddballzCreatureBallPoint(cat.being,55,cat.rect);pointer.moveTo(face.x,face.y);step();
 }
 assert.deepEqual([cat.sm.state,cat.attachedType],[43,25],JSON.stringify({packet:cat.responsePacket,history:w.brain.history}));
 assert.ok(w.brain.recent.some(([id,flavor])=>id===95&&flavor===lollipop.field7f71));
 pointer.moveTo(cat.middle.x<640?1200:80,100);
 for(let i=0;i<10&&cat.responsePacket[1]!==97;i++)step();
 assert.deepEqual(cat.responsePacket.slice(0,3),[25,97,299],JSON.stringify({history:w.brain.history,packet:cat.responsePacket}));
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,lollipop.held],[26,79,0,1]);
 assert.ok(trace.some(([verb,action])=>verb==='play'&&action===1001));
 pointer.leftUp();step();
});

test('downloaded Grinnz hatches from tray two with its original coat and egg-out voice and returns through the funnel',originalWalret,async()=>{
 const pictures=await openStockOddballzPictures(),read=path=>readFileSync(new URL(path,tree));
 const heard=[],eggWaves=new Map(stockTraySound('GZ').waves),materials=new Map();
 for(const stem of ['GZ_EGOT1','GZ_EGOT2'])eggWaves.set(stem,read('eggs/GRINNZ/odd/sounds/'+stem+'.wav'));
 const others=JSON.parse(read('index.json')).creatures.filter(row=>row.origin==='retail').map(({code,egg})=>{
  const [name,tray,slot]=read(egg+'/odd/text/'+code+'.tag').toString('latin1').trim().split(/\s+/);
  const frames=readOddballzFrameTable(read(egg+'/odd/filmstrips/'+code+'.json'));
  return {name,code,tray:Number(tray),slot:Number(slot),filmstrip:{frames,named:n=>frames.find(f=>f.name===n)}};
 });
 const {w,pointer,step}=modernEggWorld('GRINNZ','GZ',1,false,null,others,scene=>{
  const rgb=readOddballzPalette(read('common/base/text/PAL.out'));
  scene.colours=oddballzColourLookup(rgb);scene.drawing.index=scene.colours.index;
  scene.shelf=pictures.filmstrip('common/base','SHLF');scene.funnel=pictures.filmstrip('common/base','FUNL');
  scene.eggs[0].filmstrip=pictures.filmstrip('eggs/GRINNZ/odd','GZ');
  for(const stem of ['SUEDE10','PURP'])materials.set(stem,readOddballzTexture(pictures.bitmap('art/textures/'+stem+'.BMP'),rgb,scene.colours));
  const being=scene.creatures.get('GZ');
  being.textures=n=>materials.get(being.model.textureList[n].name.split('\\').at(-1).slice(0,-4).toUpperCase());
  const trayWaves=new Map(others.map(({code})=>[code,stockTraySound(code).waves]));trayWaves.set('GZ',eggWaves);
  scene.createShelfSound=rng=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,bytes:new Map(),eggWaves:trayWaves},
   {running:true,playWave(bytes){if(bytes)heard.push(bytes);return 1;}},rng,()=>100);
 });
 const {cat,shelf,crate}=w,hover=r=>{pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();};
 assert.equal(crate.tray,1);
 hover(shelf.contents.buttons[11]);pointer.leftDown();step();pointer.leftUp();step();w.publishShelfContents();
 assert.equal(crate.tray,2);assert.equal(shelf.contents.home[13],1);
 hover(shelf.contents.slots[13]);pointer.leftDown();step();
 assert.deepEqual([w.egg.code,w.egg.held,w.shell.eggTray,w.shell.eggSlot],['GZ',1,2,0]);
 const trace=w.catSprite.trace=[];
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let tick=0;tick<500&&cat.inEgg;tick++)step();
 assert.deepEqual([cat.code,cat.name,cat.age,cat.inEgg,cat.shown],['GZ','Grinnz',1,0,1]);
 assert.ok(trace.some(([verb,id])=>verb==='play'&&id===720));
 const selected=trace.find(([verb,op,id])=>verb==='sound'&&op==='soundPlay2'&&(id===180||id===181));
 assert.ok(selected,'GZ.scp emitted the egg-out cue');
 const stem=selected[2]===180?'GZ_EGOT1':'GZ_EGOT2';
 assert.ok(heard.some(bytes=>eggWaves.get(stem).equals(bytes)),'the selected GZ sound reached the Wave device');
 const {ballz,rect}=cat.being;
 assert.ok(ballz.materialsReady);
 const parents=w.scene.creatures.get('GZ').parents;
 // 10c0:4ac3 copies the primary texture indices even while scaling the
 // hatchling toward the Little one. Listing a bitmap does not assign it.
 const used=new Set();
 for(let i=0;i<ballz.balls+ballz.added;i++){
  const n=parents.primary.textures[i],owner=ballz.materialTextures[i];
  if(n<0){assert.equal(owner,null);continue;}
  const material=parents.primary.textureList[n],stem=material.name.split('\\').at(-1).slice(0,-4).toUpperCase();
  assert.equal(owner.name,material.name);assert.equal(owner.pixels===materials.get(stem),true);
  assert.equal(ballz.textureFlags[i],material.flag);used.add(stem);
 }
 assert.deepEqual([...used],['SUEDE10']);
 assert.ok(parents.secondary.textureList.some(material=>material.name.toUpperCase().endsWith('\\PURP.BMP')));
 const frame=oddballzCreatureDrawing(cat.being);
 function paintCoat(materialTextures){
  const out=createOddballzSurface(rect.right-rect.left+16,rect.bottom-rect.top+16);
  drawOddballzBallzFrame(out,cat.being.scene,{...frame,point:{x:8,y:8},drawState:copyOddballzDrawState(frame.drawState),
   ballz:{...ballz,materialTextures}});
  return out.pixels;
 }
 const plain=paintCoat(ballz.materialTextures.map(()=>null));
 assert.ok(paintCoat(ballz.materialTextures).some((pixel,i)=>pixel!==plain[i]),'the authored suede changes visible hatchling pixels');
 const bg=createOddballzSurface(w.stage.width,w.stage.height),clear=w.scene.colours.index(15);
 bg.pixels.fill(clear);
 const {surface}=drawOddballzWorld(w,bg);
 let painted=0;
 for(let y=Math.max(0,rect.top);y<Math.min(surface.height,rect.bottom);y++)
  for(let x=Math.max(0,rect.left);x<Math.min(surface.width,rect.right);x++)
   if(surface.pixels[y*surface.width+x]!==clear)painted++;
 assert.ok(painted>0,'the hatched GZ body painted its playpen rectangle');
 const point=oddballzCreatureBallPoint(cat.being,36,rect);
 pointer.moveTo(point.x,point.y);pointer.rightDown();step();assert.equal(cat.held,1);
 pointer.moveTo(shelf.rect.left+40,shelf.rect.top-80);step();step();assert.equal(crate.funnel,1);
 pointer.rightUp();step();
 for(let tick=0;tick<180&&crate.out.length;tick++)step();
 assert.deepEqual([cat.inEgg,cat.shown,crate.tray,crate.out],[1,0,2,[]]);
});

function otherRetailTrayEggs(records,code){
 return records.filter(row=>row.origin==='retail'&&row.code!==code).map(row=>{
  const frames=readOddballzFrameTable(readFileSync(new URL(row.egg+'/odd/filmstrips/'+row.code+'.json',tree)));
  return {...row,filmstrip:{frames,named:name=>frames.find(frame=>frame.name===name)}};
 });
}

for(const [code,directory] of [
 ['HK','HONKER'],['QP','QUADRPUS'],['AN','ZOTT'],['WA','WALRET'],['DI','DYNAROO'],['AE','MODVARK'],['LP','LIPS'],
 ['GZ','GRINNZ'],['NV','NORVIL'],['SM','SNOWBO'],['DA','102'],['PF','SKORCH'],['JE','JESTER'],
])test('stock RDB pointer hatch '+code+' selects the installed egg Brain',originalWalret,()=>{
 const read=path=>readFileSync(new URL(path,tree)),records=JSON.parse(read('index.json')).creatures;
 const selected=records.find(row=>row.code===code);
 const otherEggs=otherRetailTrayEggs(records,code);
 const source=read(selected.egg+'/odx/text/'+code+'.rdb');
 let expected;
 const {w,pointer,step}=modernEggWorld(directory,code,1,true,()=>assert.fail('Hatching requested a transformation'),otherEggs,scene=>{
  expected=readOddballzSpeciesBrain(source,scene.brainDefaults);
  assert.ok(expected);scene.eggBrainTables=new Map([[code,{RDB:expected}]]);
 });
 assert.equal(Buffer.compare(w.brain.events,w.scene.brainDefaults.events),0,'common event bytes before hatch');
 const hover=r=>{pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();step();};
 if(selected.tray===2){
  hover(w.shelf.contents.buttons[11]);pointer.leftDown();step();pointer.leftUp();step();w.publishShelfContents();
 }
 assert.equal(w.crate.tray,selected.tray);
 hover(w.shelf.contents.slots[12+selected.slot]);pointer.leftDown();step();
 assert.deepEqual([w.egg.code,w.egg.held,w.shell.eggSlot],[code,1,selected.slot-1]);
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let tick=0;tick<500&&w.cat.inEgg;tick++)step();
 assert.deepEqual([w.cat.code,w.cat.name,w.cat.inEgg,w.cat.shown],[code,selected.name,0,1]);
 for(const bank of ['events','responses','groups'])assert.equal(Buffer.compare(w.brain[bank],expected[bank]),0,bank);
 // Check a row directly against the original text independently of the sparse parser.
 const grub=source.toString('latin1').split(/\r?\n/).find(line=>/^\s*25\s/.test(line)).trim().split(/\s+/).map(Number);
 const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+25*20,20);
 assert.deepEqual(Array.from({length:10},(_,i)=>row.getInt16(i*2,true)),grub.slice(1));
 const start=w.updates;
 for(let tick=0;tick<6;tick++)step();
 assert.deepEqual([w.updates,w.cat.code,w.cat.shown],[start+6,code,1]);
});

for(const [code,directory,name,slot,otherCode,voices] of [
 ['NV','NORVIL','Norvil',3,'SM',['NV_EGOT1','NV_EGOT2']],
 ['SM','SNOWBO','Snowbo',6,'NV',['SM_EGOT2','SM_EGOT2']],
 ['DA','102','102',12,'PF',['DA_EGOT1','DA_EGOT1']],
 ['PF','SKORCH','Skorch',11,'DA',['PF_EGOT2','PF_EGOT2']],
 ['JE','JESTER','Jester',5,'NV',['JE_EGOT1','JE_EGOT1']]
])test('installed '+name+' hatches beside the other download, wears its authored coat and returns to tray one',originalWalret,async()=>{
 const records=JSON.parse(readFileSync(new URL('index.json',tree))).creatures;
 const pictures=await openStockOddballzPictures();
 const read=path=>readFileSync(new URL(path,tree)),heard=[],coatBytes=new Map();
 const others=records.filter(row=>row.origin==='retail'||row.code===otherCode).map(row=>({
  ...row,filmstrip:pictures.filmstrip(row.egg+'/odd',row.code)
 }));
 const {w,pointer,step}=modernEggWorld(directory,code,1,false,null,others,scene=>{
  const rgb=readOddballzPalette(read('common/base/text/PAL.out'));
  scene.colours=oddballzColourLookup(rgb);scene.drawing.index=scene.colours.index;
  scene.shelf=pictures.filmstrip('common/base','SHLF');scene.funnel=pictures.filmstrip('common/base','FUNL');
  scene.eggs[0].filmstrip=pictures.filmstrip('eggs/'+directory+'/odd',code);
  if(code!=='JE'){
   const bank=readOddballzSpeciesBrain(read('eggs/'+directory+'/odx/text/'+code+'.rdb'),scene.brainDefaults);
   assert.ok(bank);scene.eggBrainTables=new Map([[code,{RDB:bank}]]);
  }
  const other=records.find(row=>row.code===otherCode);
  scene.creatures.set(otherCode,originalEggScene(other.egg.split('/').at(-1),otherCode).scene.creatures.get(otherCode));
  for(const id of [code,otherCode]){
   const body=scene.creatures.get(id);
   const stems={NV:['HAIR10'],SM:['ANT4'],DA:['DALMAT1','DALMAT2','DALMAT4'],PF:['A3','FEATHERS','LAVA','SNAKE1'],
    JE:['ANT4','HAIR10','EIGHTBAL','HAPPY','SAD','EYE']}[id];
   const folder=records.find(row=>row.code===id).egg+'/odd',pixels=new Map();
   for(const stem of stems){
    const local=id==='DA'||id==='PF'||id==='JE'&&['EIGHTBAL','HAPPY','SAD','EYE'].includes(stem);
    const bmp=local?pictures.moduleBitmap(folder,stem):pictures.bitmap('art/textures/'+stem+'.BMP');
    pixels.set('\\ART\\TEXTURES\\'+stem+'.BMP',readOddballzTexture(bmp,rgb,scene.colours));
   }
   coatBytes.set(id,pixels);
   body.textures=n=>pixels.get(body.model.textureList[n].name.toUpperCase());
  }
  const eggWaves=new Map(scene.eggs.map(egg=>[egg.code,new Map(stockTraySound(egg.code).waves)]));
  for(const stem of new Set(voices))eggWaves.get(code).set(stem,read('eggs/'+directory+'/odd/sounds/'+stem+'.wav'));
  scene.createShelfSound=rng=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,bytes:new Map(),eggWaves},
   {running:true,playWave(bytes){if(bytes)heard.push(bytes);return 1;}},rng,()=>100);
 });
 const {cat,crate,shelf}=w,trace=w.catSprite.trace=[];
 assert.ok(w.canHatch(otherCode)&&w.canHatch(code));assert.equal(crate.tray,1);
 const rect=shelf.contents.slots[12+slot];pointer.moveTo((rect.left+rect.right)>>1,(rect.top+rect.bottom)>>1);step();step();
 pointer.leftDown();step();assert.deepEqual([w.egg.code,w.egg.held,w.shell.eggSlot],[code,1,slot-1]);
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let tick=0;tick<500&&cat.inEgg;tick++)step();
 assert.deepEqual([cat.code,cat.name,cat.age,cat.inEgg,cat.shown],[code,name,1,0,1]);
 const cue=trace.find(([verb,op,id])=>verb==='sound'&&op==='soundPlay2'&&(id===180||id===181));
 assert.ok(cue);assert.ok(trace.some(([verb,id])=>verb==='play'&&id===720));
 const expected=read('eggs/'+directory+'/odd/sounds/'+voices[cue[2]-180]+'.wav');
 assert.ok(heard.some(bytes=>expected.equals(bytes)),name+' played its authored egg-out voice');
 const {being}=cat,{ballz}=being;
 const live=ballz.materialTextures.filter(Boolean);
 assert.ok(live.length);
 for(const owner of live)assert.equal(owner.pixels===coatBytes.get(code).get(owner.name.toUpperCase()),true);
 const frame=oddballzCreatureDrawing(being);
 const draw=materialTextures=>{
  const surface=createOddballzSurface(being.rect.right-being.rect.left+16,being.rect.bottom-being.rect.top+16);
  drawOddballzBallzFrame(surface,being.scene,{...frame,point:{x:8,y:8},drawState:copyOddballzDrawState(frame.drawState),
   ballz:{...ballz,materialTextures}});
  return surface.pixels;
 };
 const untextured=draw(ballz.materialTextures.map(()=>null));
 assert.ok(draw(ballz.materialTextures).some((colour,i)=>colour!==untextured[i]),'authored materials change visible '+name+' pixels');
 if(code==='JE')assert.equal(being.header===w.scene.creatures.get('JE').header,true);
 drawOddballzWorld(w,createOddballzSurface(w.stage.width,w.stage.height));
 if(code!=='JE'){
  const button=shelf.contents.buttons[11];
  pointer.moveTo((button.left+button.right)>>1,(button.top+button.bottom)>>1);step();step();
  pointer.leftDown();step();pointer.leftUp();step();
  assert.deepEqual([crate.tray,crate.out],[2,[{tray:1,slot:slot-1}]]);
 }
 const center=oddballzCreatureBallPoint(being,36,being.rect);
 pointer.moveTo(center.x,center.y);pointer.rightDown();step();assert.equal(cat.held,1);
 pointer.moveTo(shelf.rect.left+40,shelf.rect.top-80);step();step();assert.equal(crate.funnel,1);
 pointer.rightUp();step();
 for(let tick=0;tick<180&&crate.out.length;tick++)step();
 assert.deepEqual([cat.inEgg,cat.shown,crate.tray,crate.out],[1,0,1,[]]);
 if(code==='JE'){
  drawOddballzWorld(w,createOddballzSurface(w.stage.width,w.stage.height));
  const neighbor=records.find(row=>row.code===otherCode),home=shelf.contents.slots[12+neighbor.slot];
  pointer.moveTo((home.left+home.right)>>1,(home.top+home.bottom)>>1);step();step();
  pointer.leftDown();step();assert.deepEqual([w.egg.code,w.egg.held],[otherCode,1]);
  pointer.moveTo(500,360);step();step();pointer.leftUp();step();
  for(let tick=0;tick<500&&cat.inEgg;tick++)step();
  assert.deepEqual([cat.code,cat.inEgg,cat.shown],[otherCode,0,1]);
  assert.equal(cat.being.header===w.scene.header,true);
  assert.equal(cat.being.frames.loaded.length,340);
 }else{
  const background=createOddballzSurface(w.stage.width,w.stage.height);
  const empty=drawOddballzWorld(w,background).surface.pixels.slice();
  assert.equal(w.catProfile.readProfileInt(20,0,1,slot-1),1);
  const home=shelf.contents.slots[12+slot];
  pointer.moveTo((home.left+home.right)>>1,(home.top+home.bottom)>>1);step();step();
  pointer.leftDown();step();
  assert.deepEqual([w.egg.code,w.egg.held,w.shell.eggTray,w.shell.eggSlot],[code,1,1,slot-1]);
  const recall=being.sprite.trace=[];
  pointer.moveTo(500,360);step();step();pointer.leftUp();step();
  for(let tick=0;tick<500&&cat.inEgg;tick++)step();
  assert.deepEqual([cat.code,cat.name,cat.inEgg,cat.shown,cat.age],[code,name,0,1,1]);
  const actions=recall.filter(([kind])=>kind==='play').map(([,action])=>action);
  assert.ok(actions.some(action=>[720,1008,1010].includes(action))&&!actions.includes(1020));
  assertReturningPoseDrawn(w,background,empty);
 }
});

test('switching Walret and Jester replaces cached clips and keeps the selected library through transformation and restore',originalWalret,()=>{
 const je=originalEggScene('JESTER','JE').scene,local=je.creatures.get('JE'),requests=[];
 const read=path=>readFileSync(new URL(path,tree));
 const form=readOddballzLnzModel(read('eggs/JESTER/odd/lnz/FUTURE10.lnz'),readOddballzLnzModel(read('common/base/lnz/MASTER.lnz')));
 const {w}=modernEggWorld('WALRET','WA',1,false,(code,id)=>{
  assert.deepEqual([code,id],['JE',9238]);return{model:form,stem:'FUTURE10',textures:local.textures};
 },je.eggs,scene=>{
  const common=scene.animations,own=local.animations;
  scene.animations=n=>{requests.push(['common',n]);return common(n);};
  local.animations=n=>{requests.push(['Jester',n]);return own(n);};
  scene.creatures.set('JE',local);
 });
 const select=code=>{
  const egg=w.scene.eggs.find(row=>row.code===code);
  w.shell.eggTray=egg.tray;w.shell.eggSlot=egg.slot-1;w.loadCreature(code);
 };
 const frame=(owner,n)=>{
  const b=w.cat.being,header=owner==='Jester'?local.header:w.scene.header;
  assert.equal(b.header===header,true);
  requests.length=0;b.frames.frame(header.animations[n].first);
  assert.deepEqual(requests,[[owner,n]]);
 };
 select('WA');frame('common',10);
 select('JE');frame('Jester',10);frame('Jester',339);
 w.applySelectedCatTransformation(9238);frame('Jester',339);
 w.applySelectedCatTransformation(0);frame('Jester',10);
 select('WA');frame('common',10);
 select('JE');frame('Jester',10);
});

async function assertOriginalHatchFrame(w){
 const creature=w.cat.being,frame=creature.state[0],record=await hatchBaseFrameRecord(creature,w.scene.animations);
 const header=readFileSync(new URL('common/base/animations/ODD.bhd',tree));
 const endOf=bank=>header.readUInt16LE(1430+2*bank);
 let bank=0;
 while(frame>=endOf(bank))bank++;
 const local=frame-(bank?endOf(bank-1):0),table=header.readUInt16LE(0);
 const path=module=>new URL('common/'+module+'/animations/ODD'+bank+'.bdt',tree);
 const bytes=readFileSync(existsSync(path('base'))?path('base'):path('retail'));
 const offset=header.readUInt32LE(table+4*frame);
 const end=frame+1===endOf(bank)?bytes.readUInt32LE(0):header.readUInt32LE(table+4*(frame+1));
 assert.deepEqual(record,{bank,local,offset,size:end-offset,frameSha256:createHash('sha256').update(bytes.subarray(offset,end)).digest('hex')});
}

test('modern Honker hatches from slot one, draws with its authored omissions and returns through the funnel',originalWalret,async()=>{
 const pictures=await openStockOddballzPictures();
 function prepare(scene){
  const rgb=readOddballzPalette(readFileSync(new URL('common/base/text/PAL.out',tree)));
  scene.colours=oddballzColourLookup(rgb);scene.drawing.index=scene.colours.index;
  const egg=scene.eggs[0],body=scene.creatures.get('HK');
  scene.shelf=pictures.filmstrip('common/base','SHLF');scene.funnel=pictures.filmstrip('common/base','FUNL');
  egg.filmstrip=pictures.filmstrip('eggs/HONKER/odd','HK');
  const material=name=>readOddballzTexture(pictures.bitmap('art/textures/'+name+'.BMP'),rgb,scene.colours);
  const plush=material('PLUSH'),images=[plush,plush,material('HAIR10')];
  body.textures=slot=>images[slot];
 }
 const {w,pointer,step}=modernEggWorld('HONKER','HK',1,false,null,[],prepare),{cat}=w;
 assert.ok(w.canHatch('HK'));assert.deepEqual([w.scene.eggs[0].tray,w.scene.eggs[0].slot],[1,1]);
 const home=oddballzCrateRects(w.crate,w.place).slots[0],trace=w.catSprite.trace=[];
 pointer.moveTo(Math.trunc((home.left+home.right)/2),Math.trunc((home.top+home.bottom)/2));step();step();
 pointer.leftDown();step();assert.deepEqual([w.egg.code,w.egg.held,w.shell.eggSlot],['HK',1,0]);
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let tick=0;tick<500&&cat.inEgg;tick++)step();
 assert.deepEqual([cat.code,cat.inEgg,cat.shown],['HK',0,1]);
 assert.ok(trace.some(([verb,action])=>verb==='play'&&action===0x98),'the registered HK script ran the exitEgg action');
 const background={...w.stage,pixels:new Uint8Array(w.stage.width*w.stage.height).fill(w.scene.colours.index(15))};
 const {model}=cat.being;
 assert.deepEqual(model.whiskers.map(({start,end})=>[start,end]),[[30,57],[30,58],[30,59],[31,60],[31,61],[31,62]]);
 assert.ok(model.whiskers.every(({start})=>model.drawOmitted[start]===1));
 const phase=w.whiskerPhase,rng=w.random.state;
 const {surface}=drawOddballzWorld(w,background),rect=cat.being.rect;
 // 1030:85b5 skips the ball and its attached whiskers when +43c9 is set.
 assert.deepEqual([w.whiskerPhase,w.random.state],[phase,rng],'Honker’s omitted muzzle anchors produce no whisker strokes or twitch draws');
 let visible=false;
 for(let y=Math.max(0,rect.top);y<Math.min(rect.bottom,surface.height)&&!visible;y++){
  const row=y*surface.width;
  for(let x=Math.max(0,rect.left);x<Math.min(rect.right,surface.width);x++){
   if(surface.pixels[row+x]!==background.pixels[row+x]){visible=true;break;}
  }
 }
 assert.ok(visible,'the hatched Honker is drawn on the stage');
 await assertOriginalHatchFrame(w);
 const centre=oddballzCreatureBallPoint(cat,36);
 pointer.moveTo(centre.x,centre.y);pointer.rightDown();step();
 assert.deepEqual([cat.held,cat.sm.state],[1,0x23]);
 pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();
 assert.equal(w.crate.funnel,1);pointer.rightUp();step();step();
 for(let tick=0;tick<180&&!cat.inEgg;tick++)step();
 assert.deepEqual([cat.inEgg,cat.shown,w.crate.funnel],[1,0,0]);assert.deepEqual(w.crate.out,[]);
 drawOddballzWorld(w,background);
 pointer.moveTo(Math.trunc((home.left+home.right)/2),Math.trunc((home.top+home.bottom)/2));
 step();pointer.leftDown();step();assert.deepEqual([w.egg.code,w.egg.held],['HK',1]);
});

test('modern Dynaroo hatches from authored tray slot 8 and plays its original first-hatch script',originalWalret,async()=>{
 const {w,pointer,step}=modernEggWorld('DYNAROO','DI'),cat=w.cat;
 const selected=w.scene.eggs[0],creature=w.scene.creatures.get(selected.code);
 assert.deepEqual([creature.name,selected.tray,selected.slot],['Dynaroo',1,8]);
 const slot=oddballzCrateRects(w.crate,w.place).slots[7];
 pointer.moveTo(Math.trunc((slot.left+slot.right)/2),Math.trunc((slot.top+slot.bottom)/2));
 step();step();pointer.leftDown();step();
 assert.deepEqual([w.egg.code,w.egg.held,w.shell.eggTray,w.shell.eggSlot],['DI',1,1,7]);
 const trace=w.catSprite.trace=[];
 for(let i=0;i<20;i++){pointer.moveTo(pointer.x-25,pointer.y-8);step();}
 pointer.leftUp();step();
 for(let tick=0;tick<500&&cat.inEgg;tick++)step();
 assert.deepEqual([cat.code,cat.age,cat.inEgg,cat.shown],['DI',1,0,1]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,cat.field94c7],[9,32,5,0]);
 assert.equal(w.egg.holder,w.shelf);assert.equal(cat.being.sprite,w.catSprite);
 assert.ok(w.foodOwners.every(food=>food.sprite.updates>1));
 assert.ok(trace.some(([verb,action])=>verb==='play'&&action===0x98));
 assert.ok(trace.some(([verb,action])=>verb==='play'&&action===0x3fc));
 assert.ok(trace.some(([verb,frame])=>verb==='frame'&&frame===2406),'DI.scp action 152 shows original BDT frame 2406');
 await assertOriginalHatchFrame(w);
 assert.equal(cat.being.ballz.balls,67);assert.equal(cat.being.ballz.added,96);
 assert.deepEqual([...cat.being.ballz.shown].flatMap((value,i)=>value>0?[i]:[]),[94,95]);
 const updates=cat.being.updates;step();assert.ok(cat.being.updates>updates);
});

test('stroking stock Walret plays the authored vocal pose when its emotion layer signals cue 18',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(),{cat}=w,{being}=cat,{sprite}=being;
 const balls=[36,4,5,30,31,7,8,9,10,11,29,2,3],regions=[3,4,8,9];
 const trace=sprite.trace=[];
 assert.equal(being.model.vocalType,0);
 const contact=exposedPetContact(being,balls,regions,0);
 assert.ok(contact);pointer.moveTo(contact.x,contact.y);step();pointer.leftDown();
 let cue=false,queued=false;
 for(let tick=0;tick<360;tick++){
  const point=exposedPetContact(being,balls,regions,[0,2,4,2,0,-2,-4,-2][tick%8]);
  if(point)pointer.moveTo(point.x,point.y);
  const start=trace.length;step();
  const events=trace.slice(start);
  if(queued&&events.some(([kind,layer,frame])=>kind==='layer frame'&&layer===0&&frame>=1104&&frame<=1118)){
   pointer.leftUp();step();return;
  }
  if(cat.gs.state!==6||!(sprite.layerCues&(1<<18)))continue;
  cue=true;
  assert.ok(events.some(([kind,layer,id,variant,count])=>kind==='layer play'&&layer===0&&id===841&&variant===0&&count===1),
   'native Cat +f4 must queue Walret’s vocal action after the state machines emit layer cue 18');
  queued=true;
 }
 assert.fail(JSON.stringify({cue,queued,local:cat.sm.state,layerActions:[...new Set(trace.filter(r=>r[0]==='layer play').map(r=>r[2]))]}));
});

function hatchLegacyWalretForPetting(){
 const {scene,random}=originalEggScene();
 const w=createOddballzWorld(scene,{width:1280,height:757},random),pointer=createOddballzPointer();
 const step=()=>updateOddballzWorld(w,pointer),cat=w.cat;
 assert.equal(w.foodOwners,undefined);assert.ok(!w.textTips);
 pointer.moveTo(1014,589);step();step();pointer.leftDown();step();
 for(let tick=0;tick<20;tick++){pointer.moveTo(pointer.x-25,pointer.y-8);step();}
 pointer.leftUp();step();
 for(let tick=0;tick<300&&cat.inEgg;tick++)step();
 assert.deepEqual([cat.inEgg,cat.shown,cat.code],[0,1,'WA']);
 return {w,pointer,step,cat};
}

test('legacy Walret accepts a moving coat stroke after hatching without Grubs or TextTips',originalWalret,()=>{
 const {w,pointer,step,cat}=hatchLegacyWalretForPetting();
 const contact=offset=>exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3],[3,4,8,9],offset);
 const start=contact(0);assert.ok(start);pointer.moveTo(start.x,start.y);step();pointer.leftDown();
 let active=0;
 for(let tick=0;tick<90&&active<8;tick++){
  const point=contact([0,2,4,2,0,-2,-4,-2][tick%8]);
  if(point)pointer.moveTo(point.x,point.y);
  step();if(cat.gs.state===6&&cat.sm.state===0x30)active++;
 }
 assert.equal(active,8,'Walret entered and sustained the original coat-stroking action');
 assert.equal(cat.held,0);pointer.leftUp();
 for(let tick=0;tick<900&&cat.gs.state===6;tick++)step();
 assert.notEqual(cat.gs.state,6);assert.deepEqual([w.shell.left[0],cat.inEgg,cat.shown],[0,0,1]);
});

test('legacy Walret promotes repeated strokes into tickling and keeps playing after release without TextTips',originalWalret,()=>{
 const {w,pointer,step,cat}=hatchLegacyWalretForPetting();
 const balls=[36,4,5,30,31,7,8,9,10,11,29,2,3],reverse=[...balls].reverse();
 let sawTickle=false;
 pointer.leftDown();
 for(let tick=0;tick<1000&&!sawTickle;tick++){
  const point=exposedPetContact(cat.being,tick%2?balls:reverse,[3,4,8,9],tick%9-4);
  if(point)pointer.moveTo(point.x,point.y);
  step();
  sawTickle=cat.gs.state===6&&cat.pettingHistory[0]>2&&w.hand.set>=220&&w.hand.set<=229;
 }
 assert.ok(sawTickle,'repeated coat contact promoted the response and displayed the tickle hand');
 pointer.leftUp();
 for(let tick=0;tick<900&&cat.gs.state===6;tick++)step();
 assert.notEqual(cat.gs.state,6);
 const previous=cat.being.updates;
 for(let tick=0;tick<4;tick++)step();
 assert.ok(cat.being.updates>previous);assert.deepEqual([w.shell.left[0],cat.held,cat.inEgg,cat.shown],[0,0,0,1]);
});

test('modern Walret responds to a continuous left-hand stroke and continues playing after release',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(2),cat=w.cat,being=cat.being;
 const balls=[36,4,5,30,31,7,8,9,10,11,29,2,3],regions=[3,4,8,9];
 let point=exposedPetContact(being,balls,regions,0);
 if(point)pointer.moveTo(point.x,point.y);
 step();pointer.leftDown();
 const pettingTip=w.scene.stageContents.tipStrings.get(0x2358);
 let activeTicks=0,sawPettingTip=false;
 for(let tick=0;tick<90&&activeTicks<8;tick++){
  point=exposedPetContact(being,balls,regions,[0,2,4,2,0,-2,-4,-2][tick%8]);
  if(point)pointer.moveTo(point.x,point.y);
  step();
  if(cat.gs.state===6&&cat.sm.state===0x30)activeTicks++;
  if(w.textTips.tipBuffer)sawPettingTip||=pettingTip.equals(w.textTips.tipBuffer.subarray(0,pettingTip.length));
 }
 assert.equal(activeTicks,8,`expected active stroking, global ${cat.gs.state}, local ${cat.sm.state}`);
 assert.ok(cat.sm.history.includes(0x2f),'entered beginPetting');
 assert.equal(w.shell.left[0],1);assert.equal(cat.held,0);
 assert.ok(sawPettingTip,'the registered TextTips owner received the original petting hint');
 assert.equal(pettingTip.toString('latin1'),
  'Petting is a great way to reward your Oddballz for doing something you like.');
 pointer.leftUp();
 let sawRelease=false;
 // Release is sampled only at completed actions, with a 20% chance per sample.
 for(let tick=0;tick<900&&cat.gs.state===6;tick++){
  step();sawRelease||=cat.sm.history.includes(0x31)||cat.sm.history.includes(0x32);
 }
 assert.ok(sawRelease,'expected a release transition; global '+cat.gs.state+' local '+cat.sm.state+
  ', local history '+Array.from(cat.sm.history)+', action '+being.sprite.current);
 // Both native release locals (1160:11f4 and 1160:1564) may request
 // emotion 248 and enter GS26 as the hand lifts.
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field9273],[26,79,248],
  'release state, local action and accepted response '+Array.from(cat.responsePacket));
 const previous=being.updates;for(let tick=0;tick<4;tick++)step();
 assert.ok(being.updates>previous);assert.deepEqual([w.shell.left[0],cat.inEgg,cat.shown],[0,0,1]);
});

function exposedPetContact(being,balls,regions,offset,accept){
 const shell={left:[1],x:[0],y:[0]};
 for(const ball of balls){
  const p=oddballzCreatureBallPoint(being,ball);
  for(const dx of [offset,0,3,-3,6,-6]){
   shell.x[0]=p.x+dx;shell.y[0]=p.y;
   if((!accept||accept(shell.x[0],shell.y[0]))&&regions.includes(oddballzCreaturePetRegion(being,shell)))return {x:shell.x[0],y:shell.y[0]};
  }
 }
 return null;
}

for(const [directory,code] of [['JESTER','JE'],['SKORCH','PF'],['NORVIL','NV'],['SNOWBO','SM'],['102','DA'],['GRINNZ','GZ']]){
 test(code+' accepts a single-finger stroke on its newly hatched body'+(code==='GZ'?' and reacts when that finger moves to a sensitive paw then settles after release':code==='JE'?' and plays its own repeated-tickle animation':''),originalWalret,()=>{
  const others=code==='GZ'?otherRetailTrayEggs(JSON.parse(readFileSync(new URL('index.json',tree))).creatures,code):[];
  const {w,pointer,step}=modernEggWorld(directory,code,1,false,null,others,scene=>{scene.deferAmbientGestures=code==='GZ';}),{cat}=w,touch=bindStageTouch(w,pointer);
  const egg=w.scene.eggs[0];
  if(egg.tray===2){
   step();step();const button=w.shelf.contents.buttons[11],x=(button.left+button.right)>>1,y=(button.top+button.bottom)>>1;
   touch('pointerdown',3,x,y);touch('pointerup',3,x,y);step();step();w.publishShelfContents();
  }
  assert.equal(w.crate.tray,egg.tray);
  const slot=oddballzCrateRects(w.crate,w.place).slots[egg.slot-1];
  step();step();touch('pointerdown',1,(slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();
  assert.deepEqual([w.egg.code,w.egg.held],[code,1]);
  touch('pointermove',1,500,360);step();step();touch('pointerup',1,500,360);step();
  for(let tick=0;tick<500&&cat.inEgg;tick++)step();
  assert.deepEqual([cat.code,cat.inEgg,cat.shown],[code,0,1]);

  const balls=[36,4,5,30,31,7,8,9,10,11,29,2,3];
  let last=null;
  for(let tick=0;tick<100&&!(cat.gs.state===6&&cat.sm.state===0x30);tick++){
   const point=exposedPetContact(cat.being,balls,[3,4,8,9],tick%7-3);
   if(point){touch(last?'pointermove':'pointerdown',2,point.x,point.y);last=point;}
   step();
  }
  assert.deepEqual([cat.gs.state,cat.sm.state,cat.pettingHistory[0]],[6,0x30,2]);
  assert.deepEqual([cat.held,w.shell.left[0],w.shell.right[0]],[0,1,0]);
  if(code==='JE'){
   const reverse=[...balls].reverse(),tip=w.scene.stageContents.tipStrings.get(0x2365);
   const {sprite,body}=cat.being,observed=[];
   let promoted=false,tickleHand=false,tickleFrame=false;
   for(let tick=0;tick<1000&&!(promoted&&tickleHand&&tickleFrame);tick++){
    const point=exposedPetContact(cat.being,tick%2?balls:reverse,[3,4,8,9],tick%9-4);
    if(point){touch('pointermove',2,point.x,point.y);last=point;}
    step();assert.deepEqual([w.shell.left[0],w.shell.right[0],cat.held],[1,0,0]);
    const shown=w.textTips.tipBuffer;
    promoted||=cat.pettingHistory[0]>2&&Boolean(shown&&tip.equals(shown.subarray(0,tip.length)));
    tickleHand||=w.hand.set>=220&&w.hand.set<=229;
    if(cat.pettingHistory[0]>2){
     if(observed.at(-1)?.[0]!==sprite.action&&observed.length<16)observed.push([sprite.action,body.state[0]]);
     const frame=body.state[0];
     tickleFrame||=(sprite.action===199&&frame>=6892&&frame<=6904)||(sprite.action===200&&frame>=6904&&frame<=6923);
    }
   }
   assert.deepEqual({promoted,tickleHand,tickleFrame},{promoted:true,tickleHand:true,tickleFrame:true},JSON.stringify(observed));
  }
  if(code==='GZ'){
   const paws=[16,17,18,19,20,21,22,23,34,35,63,64],trace=cat.being.sprite.trace=[];
   let pawContact=false;
   for(let tick=0;tick<180&&cat.sm.state!==51;tick++){
    const point=exposedPetContact(cat.being,paws,[5],tick%7-3);
    if(point){touch('pointermove',2,point.x,point.y);last=point;pawContact=true;}
    step();
   }
   assert.ok(pawContact,'Grinnz must expose a region-5 ball to the same held finger');
   assert.deepEqual([cat.gs.state,cat.sm.state,cat.pettingHistory[0],w.shell.left[0],w.shell.right[0]],[6,51,1,1,0]);
   assert.ok(trace.some(([verb,action])=>verb==='play'&&action===594),'the sensitive paw selected the original region-5 action');
  }
  touch('pointerup',2,last.x,last.y);step();
  assert.deepEqual([cat.held,w.shell.left[0],w.shell.right[0]],[0,0,0]);
  if(code==='GZ'){
   // 1160:16bc lets the sensitive-paw script finish before returning to idle.
   const frames=new Set();
   for(let tick=0;tick<240&&cat.gs.state===6&&cat.sm.state===51;tick++){
    if(cat.shown)frames.add(cat.being.body.state[0]);
    step();
   }
   assert.ok(frames.size>1,'the released Grinnz plays the paw reaction across multiple visible poses');
   const history=[...cat.gs.history],petting=history.indexOf(6);
   assert.ok(petting>0&&history[petting-1]===5,'expected normal idle immediately after paw irritation, saw '+history);
  }
 });
}

for(const [directory,code] of [['QUADRPUS','QP'],['ZOTT','AN'],['DYNAROO','DI'],['MODVARK','AE'],['LIPS','LP']]){
 test(code+' accepts its first held stroke and repeated tickling on the hatched stock model',originalWalret,()=>{
  const {w,pointer,step}=modernEggWorld(directory,code),{cat}=w;
  const slot=oddballzCrateRects(w.crate,w.place).slots[w.scene.eggs[0].slot-1];
  pointer.moveTo(Math.trunc((slot.left+slot.right)/2),Math.trunc((slot.top+slot.bottom)/2));
  step();step();pointer.leftDown();step();
  assert.deepEqual([w.egg.code,w.egg.held],[code,1]);
  pointer.moveTo(500,360);step();step();pointer.leftUp();step();
  for(let tick=0;tick<500&&cat.inEgg;tick++)step();
  assert.deepEqual([cat.code,cat.inEgg,cat.shown],[code,0,1]);

  // The small LNZ and animated pose determine which base balls can actually
  // be touched. Aim the public hand at a visible ordinary petting region.
  const balls=[36,4,5,30,31,7,8,9,10,11,29,2,3];
  let down=false,active=false;
  for(let tick=0;tick<100&&!active;tick++){
   const point=exposedPetContact(cat.being,balls,[3,4,8,9],tick%7-3);
   if(point){
    pointer.moveTo(point.x,point.y);
    if(!down){pointer.leftDown();down=true;}
   }
   step();active=cat.gs.state===6&&cat.sm.state===0x30;
  }
  assert.ok(active,'expected active petting, got global '+cat.gs.state+' local '+cat.sm.state);
  assert.equal(cat.pettingHistory[0],2);
  assert.deepEqual([cat.held,w.shell.left[0]],[0,1]);
  const reverse=[...balls].reverse(),tip=w.scene.stageContents.tipStrings.get(0x2365);
  let promoted=false,tickleHand=false;
  for(let tick=0;tick<1000&&!(promoted&&tickleHand);tick++){
   const point=exposedPetContact(cat.being,tick%2?balls:reverse,[3,4,8,9],tick%9-4);
   if(point)pointer.moveTo(point.x,point.y);
   step();
   const shown=w.textTips.tipBuffer;
   promoted||=cat.pettingHistory[0]>2&&Boolean(shown&&tip.equals(shown.subarray(0,tip.length)));
   tickleHand||=w.hand.set>=220&&w.hand.set<=229;
  }
  assert.deepEqual({promoted,tickleHand},{promoted:true,tickleHand:true},
   code+' local '+cat.sm.state+', recent contacts '+cat.pettingHistory.slice(0,10));
  pointer.leftUp();step();assert.equal(w.shell.left[0],0);
 });
}

for(const extraFinger of [false,true])
test(`a second finger picks up stock Zott during an active coat stroke and returns it with ${extraFinger?'a third finger resting on the stage':'only the first finger remaining'}`,originalWalret,async()=>{
 const {w,pointer,step}=await hatchFirstRetailEgg('ZOTT','AN',1),{cat,crate}=w;
 const touch=bindStageTouch(w,pointer),balls=[36,4,5,30,31,7,8,9,10,11,29,2,3];
 let point;
 for(let tick=0;tick<120;tick++){
  const next=exposedPetContact(cat.being,balls,[3,4,8,9],tick%7-3);
  if(next){touch(point?'pointermove':'pointerdown',1,next.x,next.y);point=next;}
  step();
  if(cat.gs.state===6&&cat.sm.state===48&&cat.pettingHistory[0]===2)break;
 }
 assert.deepEqual([cat.code,cat.gs.state,cat.sm.state,cat.held,w.shell.left[0]],['AN',6,48,0,1]);
 // Keep contact 1 on the visible body as contact 2 changes the held button.
 const body=oddballzCreatureBallPoint(cat.being,36);
 touch('pointermove',1,body.x,body.y);touch('pointerdown',2,body.x+20,body.y+20);
 step();step();
 assert.deepEqual([cat.sm.state,cat.held,w.held,w.shell.left[0],w.shell.right[0]],[35,1,1,0,1]);
 const x=w.shelf.rect.left+40,y=w.shelf.rect.top-80;
 touch('pointermove',1,x,y);step();step();assert.equal(crate.funnel,1);
 if(extraFinger)touch('pointerdown',3,x+20,y+20);
 touch('pointerup',2,body.x+20,body.y+20);step();step();
 for(let i=0;i<180&&crate.out.length;i++)step();
 assert.deepEqual([cat.inEgg,cat.shown,w.held,crate.out,w.shell.left[0],w.shell.right[0]],[1,0,0,[],0,0]);
 if(extraFinger)touch('pointerup',3,x+20,y+20);
 touch('pointerup',1,x,y);step();
 assert.deepEqual([w.egg.held,crate.out],[0,[]]);
});

function resumeWalretPetting(withTiltAndRoll=false){
 const {w,pointer,step}=hatchModernWalret(),{cat}=w,touch=bindStageTouch(w,pointer);
 const balls=[36,4,5,30,31,7,8,9,10,11,29,2,3],reverse=[...balls].reverse();
 let last=null;
 const stroke=(id,tick)=>{
  const point=exposedPetContact(cat.being,tick%2?balls:reverse,[3,4,8,9],tick%7-3);
  if(point){touch(last?'pointermove':'pointerdown',id,point.x,point.y);last=point;}
  step();
 };
 for(let tick=0;tick<200;tick++){
  stroke(1,tick);
  if(cat.gs.state===6&&cat.sm.state===0x30&&cat.field93fd!==-1)break;
 }
 assert.deepEqual([cat.gs.state,cat.sm.state],[6,0x30]);
 assert.notEqual(cat.field93fd,-1,'the active stroke sampled the cursor');
 touch('pointerup',1,last.x,last.y);last=null;step();
 for(let tick=0;tick<900&&cat.gs.state===6&&cat.sm.state!==0x31;tick++)step();
 assert.deepEqual([cat.gs.state,cat.sm.state,w.shell.left[0]],[6,0x31,0]);
 const after=w.afterScript;
 let tiltedFrames=0;
 if(withTiltAndRoll){
  // Entry can immediately step a second action. Give every frame it
  // publishes the directed pose, including the final one read by 10c0:3b0e.
  w.afterScript=()=>{
   after();
   if(cat.sm.state===0x30&&cat.sm.entering){
    cat.being.body.state[10]=6;cat.being.body.state[11]=-4;
    tiltedFrames++;
   }
  };
 }
 // 1160:11f4 samples the new hand at a completed action. Keep it moving
 // across exposed ordinary regions until the release receiver re-enters local 48.
 for(let tick=0;tick<120&&cat.sm.state===0x31;tick++)stroke(2,tick);
 w.afterScript=after;
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.held,w.shell.left[0]],[6,0x30,0,1]);
 assert.deepEqual([...cat.sm.history.slice(0,2)],[0x30,0x31]);
 const alignments=cat.being.sprite.fudgers.slice(1,3).map(f=>[f.mode,f.alignmentFrames,f.alignmentValue]);
 if(withTiltAndRoll){assert.ok(tiltedFrames>0);assert.deepEqual(alignments,[[3,5,0],[3,5,0]]);}
 touch('pointerup',2,last.x,last.y);step();assert.equal(w.shell.left[0],0);
}
test('a second touch resumes stock Walret petting during its release action',originalWalret,()=>resumeWalretPetting());
test('resuming petting with directed nonzero tilt and roll aligns both over five frames',originalWalret,()=>resumeWalretPetting(true));

test('modern Walret reacts to a held region 5 or 6 contact with its authored upset action',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(),cat=w.cat,being=cat.being;
 const balls=[16,17,18,19,20,21,22,23,34,35,63,64,0,1,41,42,49,50,51,52,53,54];
 const trace=being.sprite.trace=[];
 pointer.leftDown();
 for(let tick=0;tick<90&&!cat.sm.history.includes(0x33);tick++){
  const point=exposedPetContact(being,balls,[5,6],0);
  if(point)pointer.moveTo(point.x,point.y);
  step();
 }
 assert.ok(cat.sm.history.includes(0x33),'Cat entered the upset petting state');
 assert.equal(cat.pettingHistory[0],1);
 assert.ok(trace.some(([verb,action])=>verb==='play'&&(action===0x252||action===0x138)),'Walret queued action 594 or 312');
 pointer.leftUp();step();
 assert.equal(w.shell.left[0],0);assert.equal(cat.held,0);
});

test('a held region 5 stroke lets stock Walret play its original paw Wave',originalWalret,()=>{
 const sharedCatWaves=new Map(['PAW1','PAW2'].map(stem=>[stem,readFileSync(new URL('sounds/base/sounds/'+stem+'.wav',tree))]));
 const heard=[];
 const {w,pointer,step}=hatchModernWalret(1,false,null,scene=>{
  scene.createShelfSound=random=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,bytes:new Map(),
   eggWaves:new Map([['WA',stockTraySound('WA').waves]]),sharedCatWaves},
   {running:true,playWave(bytes,flags){if(bytes)heard.push([Buffer.from(bytes),flags]);return 1;}},random,()=>100);
 });
 const {cat}=w,being=cat.being,trace=being.sprite.trace=[];
 const balls=[16,17,18,19,20,21,22,23,34,35,63,64,0,1,41,42,49,50,51,52,53,54];
 const paw=()=>trace.find(([event,verb,id])=>event==='sound'&&verb==='soundPlay2'&&(id===91||id===92));
 for(let tick=0;tick<160&&!paw();tick++){
  const point=exposedPetContact(being,balls,[5],0);
  if(point){pointer.moveTo(point.x,point.y);if(!pointer.left)pointer.leftDown();}
  step();
 }
 assert.ok(trace.some(([verb,action])=>verb==='play'&&action===594),'the held stroke reached the region 5 response');
 const selected=paw();assert.ok(selected,'the action played its paw sound');
 const stem=selected[2]===91?'PAW1':'PAW2';
 assert.equal(cat.sound.table.names[selected[2]],'SOUNDS\\'+stem+'.WAV');
 assert.ok(heard.some(([bytes,flags])=>flags===7&&bytes.equals(sharedCatWaves.get(stem))));
 pointer.leftUp();step();
});

test('modern Walret promotes repeated moving contact and displays the original over-tickling hint',originalWalret,()=>{
 const {w,pointer,step}=hatchModernWalret(),cat=w.cat,being=cat.being;
 const hint=w.scene.stageContents.tipStrings.get(0x2365);
 const balls=[36,4,5,30,31,7,8,9,10,11,29,2,3],reverseBalls=[...balls].reverse();
 let sawHint=false,sawTickleHand=false;
 pointer.leftDown();
 for(let tick=0;tick<1000&&!(sawHint&&sawTickleHand);tick++){
  // Move the hand between two exposed patches of the body on successive
  // updates. 1160:1ef0 treats a motionless hand as a possible end of petting.
  const list=tick%2?balls:reverseBalls;
  const point=exposedPetContact(being,list,[3,4,8,9],(tick%9)-4);
  if(point)pointer.moveTo(point.x,point.y);
  step();
  if(w.textTips.tipBuffer)sawHint||=hint.equals(w.textTips.tipBuffer.subarray(0,hint.length));
  if(w.hand.set>=220&&w.hand.set<=229)sawTickleHand=true;
 }
 assert.ok(sawHint,'repetition advanced contact history and showed tip 0x2365');
 assert.ok(sawTickleHand,'the live cursor showed a frame from tickle run 12');
 assert.equal(hint.toString('latin1'),'Over-tickling may cause strange reactions...be careful!');
 assert.ok(cat.pettingHistory[0]>2);assert.equal(cat.held,0);
 pointer.leftUp();step();assert.equal(w.shell.left[0],0);
});

test('one moving finger pets Honker and reaches its original over-tickling hint and hand',originalWalret,()=>{
 const {w,pointer,step}=modernEggWorld('HONKER','HK'),{cat}=w;
 const slot=oddballzCrateRects(w.crate,w.place).slots[0];
 pointer.moveTo(Math.trunc((slot.left+slot.right)/2),Math.trunc((slot.top+slot.bottom)/2));
 step();step();pointer.leftDown();step();assert.equal(w.egg.code,'HK');
 pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let tick=0;tick<500&&cat.inEgg;tick++)step();
 assert.deepEqual([cat.code,cat.inEgg,cat.shown],['HK',0,1]);

 const bounds={left:12,top:18,width:w.stage.width/2,height:w.stage.height/2};
 const canvas=Object.assign(new EventTarget(),{dataset:{},getBoundingClientRect:()=>bounds});
 bindOddballzPlaypenPointer({canvas,win:new EventTarget(),playpen:{world:w,pointer}});
 const finger=(type,{x,y})=>canvas.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{
  pointerType:'touch',pointerId:1,clientX:bounds.left+x/2,clientY:bounds.top+y/2
 }));
 const hints=w.scene.stageContents.tipStrings;
 const shows=id=>{const text=hints.get(id);return w.textTips.tipBuffer&&text.equals(w.textTips.tipBuffer.subarray(0,text.length));};
 // Both muzzle anchors are omitted on Honker. Follow exposed ordinary body
 // regions as the original script changes its pose during the stroke.
 const balls=[36,2,3,6,12,13,24,25,26,29,32,33,38,39,40],reverse=[...balls].reverse();
 let last=null,active=false,rewardHint=false,tickleHint=false,tickleHand=false;
 for(let tick=0;tick<1000&&!(active&&rewardHint&&tickleHint&&tickleHand);tick++){
  const p=exposedPetContact(cat.being,tick%2?balls:reverse,[3,4,8,9],tick%9-4);
  if(p){finger(last?'pointermove':'pointerdown',p);last=p;}
  step();
  if(last)assert.deepEqual([w.shell.left[0],w.shell.right[0],cat.held],[1,0,0]);
  active||=cat.gs.state===6&&cat.sm.state===0x30&&cat.pettingHistory[0]===2;
  rewardHint||=Boolean(shows(0x2358));
  tickleHint||=cat.pettingHistory?.[0]>2&&Boolean(shows(0x2365));
  tickleHand||=w.hand.set>=220&&w.hand.set<=229;
 }
 assert.deepEqual({active,rewardHint,tickleHint,tickleHand},{active:true,rewardHint:true,tickleHint:true,tickleHand:true});
 finger('pointerup',last);step();
 assert.deepEqual([w.shell.left[0],w.shell.right[0],cat.held],[0,0,0]);
});

test('modern Walret falls asleep during prolonged stage petting and accepts touch after the periodic contact clear',originalWalret,()=>{
 const seed=2,{w,pointer,step}=hatchModernWalret(seed),cat=w.cat;
 const balls=[36,4,5,30,31,7,8,9,10,11,29,2,3],reverse=[...balls].reverse();
 let reachedPetting=false,highestContact=0;
 pointer.leftDown();
 for(let tick=0;tick<1400&&cat.gs.state!==8;tick++){
  const point=exposedPetContact(cat.being,tick%2?balls:reverse,[3,4,8,9],tick%9-4);
  if(point)pointer.moveTo(point.x,point.y);
  step();reachedPetting||=cat.gs.state===6;
  highestContact=Math.max(highestContact,cat.pettingHistory?.[0]??0);
 }
 assert.ok(reachedPetting);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field9455],[8,30,1],
  'seed '+seed+' reached contact '+highestContact+' and active tick '+cat.field94e3);
 // 1178:049b begins sleep with action 0xd5 and steps the script at once. When the interrupted petting action has no
 // frame left, that step already starts the nested action (playAction2) of the chosen 0xd5 script. 1068:6fb0 records
 // an action before the transitions it plays to reach its start state, so the nested action and those transitions can
 // be newer than 0xd5 in the history. The visit's draws decide which of the two happens.
 const {history,library}=cat.being.sprite,asleep=history.indexOf(0xd5),nested=new Set();
 for(let k=0;k<library.actions[0xd5].count;k++){
  for(const verb of decodeOddballzScript(library,oddballzScriptAt(library,0xd5,k)))if(verb.name==='playAction2')nested.add(verb.operands[0]);
 }
 assert.ok(asleep>=0&&history.slice(0,asleep).every(id=>nested.has(id)||library.actions[id].transition!==0),
  'sleep began with action 0xd5 and only its own script followed it: '+history.join(','));
 assert.equal(cat.held,0);
 pointer.leftUp();
 const remaining=cat.field920f;
 assert.ok(Number.isInteger(remaining)&&remaining>=0&&remaining<=280);
 for(let before=remaining;before>0;before--){
  assert.equal(cat.field920f,before);step();
  assert.equal(cat.field9455,1,'the retained contact must survive each positive countdown tick');
 }
 assert.equal(cat.field920f,0);step();
 assert.deepEqual([cat.field920f,cat.field9455,w.shell.left[0]],[280,0,0]);
 assert.deepEqual([cat.gs.state,cat.sm.state],[8,30],'Walret remains asleep at the periodic clear');
 const touch=exposedPetContact(cat.being,balls,[3,4,8,9],0);
 assert.ok(touch,'expected an exposed ball after the periodic clear');
 pointer.moveTo(touch.x,touch.y);pointer.leftDown();step();
 assert.deepEqual([cat.gs.state,w.shell.left[0],cat.held],[6,1,0]);
 assert.ok(cat.sm.state===0x2f||cat.sm.state===0x30,'fresh touch starts the native petting handler');
 // +208 sets the resting-origin marker. +468 consumes it immediately if
 // the begin-petting script finished on the press.
 if(cat.sm.state===0x2f)assert.equal(cat.field9457,1);
 else assert.equal(cat.pettingHistory[0],3);
 pointer.leftUp();step();assert.equal(w.shell.left[0],0);
});

test('Walret saves real Slime Tube fullness at the funnel and starts its same-day return at native fullness 50',originalWalret,async()=>{
 const {indexedDB}=memoryOrigin(),writes=[],services={},win=new EventTarget();
 const store=await openOddballzStorage({indexedDB});
 await store.writeCreatureProfile({tray:1,slot:1,values:[[10,73]]});
 let game,departure;
 const retire=await bindOddballzCreatureProfiles(services,{win,openStorage:async()=>({...store,
  writeCreatureProfile(delta){
   if(delta.code==='WA'&&delta.brain){
    const saved=new Map(delta.values);
    departure={tray:delta.tray,slot:delta.slot,fullness:saved.get(10),age:saved.get(20),live:game.w.cat.sliders[4].value};
   }
   const write=store.writeCreatureProfile(delta);writes.push(write);return write;
  }}),onFailure:assert.fail,checkpoint:options=>game.w.checkpointActiveCreature(options)});
 try{
  game=hatchModernWalret(1,true,()=>null,scene=>Object.assign(scene,services));
  const {w,pointer,step}=game,{cat}=w,tube=w.resolveSprite(24),amount=tube.field7f73;
  pointer.moveTo(tube.middle.x,tube.middle.y);step();pointer.leftDown();step();
  pointer.moveTo(cat.middle.x+20,cat.middle.y);step();step();pointer.leftUp();step();
  // Same explicit hunger precondition as the stock idle-bowl case. From here
  // the native feeding, pickup, funnel and profile owners do all state writes.
  cat.sliders[4].setValue(0);
  let before;
  for(let i=0;i<1400&&tube.field7f73===amount;i++){before=cat.sliders[4].value;step();}
  assert.equal(tube.field7f73,amount-5);assert.ok(cat.sliders[4].value>before);
  const r=tube.rect,coat=exposedPetContact(cat.being,[36,4,5,30,31,7,8,9,10,11,29,2,3,0,1],
   [1,2,3,4,5,6,7,8,9],0,(x,y)=>x>=0&&y>=0&&x<w.stage.width&&y<w.stage.height&&
    (x<r.left||x>=r.right||y<r.top||y>=r.bottom));
  assert.ok(coat);pointer.moveTo(coat.x,coat.y);pointer.rightDown();step();assert.equal(cat.held,1);
  pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();assert.equal(w.crate.funnel,1);
  pointer.rightUp();step();step();
  for(let i=0;i<180&&w.crate.out.length;i++)step();
  assert.equal(w.crate.out.length,0);assert.ok(departure);
  assert.deepEqual([departure.tray,departure.slot,departure.age,departure.fullness],[1,6,1,departure.live]);
  assert.notEqual(departure.fullness,50);
 }finally{try{await Promise.all(writes);}finally{retire();}}
 const reopened=await openOddballzStorage({indexedDB});
 try{
  const profiles=await reopened.readCreatureProfiles();
  assert.deepEqual(['1/6/10','1/6/20','1/1/10'].map(key=>profiles.integers.get(key)),[departure.fullness,1,73]);
  const {w,pointer,step}=modernEggWorld('WALRET','WA',1,true,()=>null,[],scene=>{scene.creatureProfiles=profiles;});
  const slot=oddballzCrateRects(w.crate,w.place).slots[6];
  pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();pointer.leftDown();step();
  assert.equal(w.egg.code,'WA');pointer.moveTo(500,360);step();step();pointer.leftUp();step();
  for(let i=0;i<300&&w.cat.sm.state===0x54;i++)step();
  assert.deepEqual([w.cat.code,w.cat.sm.state,w.cat.inEgg,w.cat.age,w.cat.sliders[4].value],['WA',0x53,1,1,50]);
  for(let i=0;i<300&&w.cat.inEgg;i++)step();
  assert.deepEqual([w.cat.shown,w.cat.inEgg,w.cat.age],[1,0,1]);
 }finally{reopened.close();}
});

test('Walret funnel save survives fresh worlds with same-day age, learned response, paint and next-day growth',originalWalret,async()=>{
 const {indexedDB}=memoryOrigin();
 const learnedRow=brain=>new DataView(brain.events.buffer,brain.events.byteOffset+25*20,20);
 async function visit(day,work,failFunnelSave=false){
  const store=await openOddballzStorage({indexedDB}),writes=[],errors=[];
  const services={},win=new EventTarget();
  let game,refused=false;
  const retire=await bindOddballzCreatureProfiles(services,{win,
   openStorage:async()=>({...store,writeCreatureProfile(delta){
    if(failFunnelSave&&!refused&&delta.code==='WA'&&delta.brain&&delta.paint?.startsWith('76\r\n\r\n168 1')){
     refused=true;throw Error('First funnel save interrupted');
    }
    const write=store.writeCreatureProfile(delta);writes.push(write);return write;
   }}),onFailure:(key,error)=>errors.push(error.message),checkpoint:options=>game.w.checkpointActiveCreature(options)});
  try{
   const profiles=services.creatureProfiles;
   game=modernEggWorld('WALRET','WA',1,true,()=>null,[],scene=>Object.assign(scene,services),()=>new Date(2026,10,day,12,5));
   const {w,pointer,step}=game,slot=oddballzCrateRects(w.crate,w.place).slots[6];
   pointer.moveTo(Math.trunc((slot.left+slot.right)/2),Math.trunc((slot.top+slot.bottom)/2));step();step();
   pointer.leftDown();step();assert.deepEqual([w.egg.code,w.egg.held],['WA',1]);
   pointer.moveTo(500,360);step();step();pointer.leftUp();step();
   assert.equal(w.cat.sm.state,0x53);
   for(let i=0;i<300&&w.cat.inEgg;i++)step();
   assert.deepEqual([w.cat.code,w.cat.inEgg,w.cat.shown],['WA',0,1]);
   work(game,profiles);
   if(failFunnelSave){
    assert.equal(refused,true);assert.deepEqual(errors,['First funnel save interrupted']);
    assert.equal(w.crate.out.length,0);
    win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:false}));
   }else assert.deepEqual(errors,[]);
  }finally{try{await Promise.all(writes);}finally{retire();}}
 }
 await visit(18,({w,pointer,step},profiles)=>{
  assert.equal(profiles.learned.size,0);assert.equal(w.cat.age,1);
  assert.ok(!w.scene.eggNameAvailable,'the standalone playpen has no naming dialog');
  assert.equal(w.catProfile.readProfileInt(99,1,1,6),1);
  const {cat}=w,{model,ballz}=cat.being;
  // Distinguish this profile's selected learned row and live paint from stock.
  const row=learnedRow(w.brain);row.setInt16(2,210,true);row.setInt16(4,90,true);
  const p=oddballzCreatureBallPoint(cat,36);pointer.moveTo(p.x,p.y);pointer.rightDown();step();
  // The birth cue sets age 1 after age maintenance. The pickup tick runs
  // 28a9's age-model publication, so these edits reach the active age-1 model.
  assert.deepEqual([cat.held,cat.age,cat.lastAge],[1,1,1]);
  model.colours[0]=168;model.eyelidColour=76;ballz.paintFlags[0]=1;
  pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();assert.equal(w.crate.funnel,1);
  assert.deepEqual([model.colours[0],model.eyelidColour,ballz.paintFlags[0]],[168,76,1]);
  pointer.rightUp();step();step();for(let i=0;i<180&&!cat.inEgg;i++)step();
  assert.deepEqual([cat.inEgg,cat.shown,w.egg.holder===w.shelf,w.crate.out.length],[1,0,true,0]);
  assert.notEqual(w.shell.field4,16);
  assert.equal(profiles.integers.get('1/6/99'),0,'the first return clears First Time without a naming dialog');
  assert.match(profiles.paint.get('WA'),/^76\r\n\r\n168 1\r\n/,'the funnel saved the active eyelid and first ball');
 },true);
 for(const [day,age] of [[18,1],[19,7]])await visit(day,({w},profiles)=>{
  assert.equal(profiles.integers.get('1/6/20'),1);
  assert.equal(profiles.integers.get('1/6/99'),0);
  assert.ok(profiles.learned.has('WA'));assert.match(profiles.paint.get('WA'),/^76\r\n\r\n168 1\r\n/,'the original paint text survived reopening');
  const row=learnedRow(w.brain),{model,ballz}=w.cat.being;
  assert.deepEqual([row.getInt16(2,true),row.getInt16(4,true)],[210,90]);
  assert.deepEqual([model.colours[0],model.eyelidColour,ballz.paintFlags[0]],[168,76,1]);
  assert.equal(w.cat.age,age);
 });
});

for(const [name,directory,code,slotIndex,first,grown] of [
 ['Quadrapus','QUADRPUS','QP',1,[105,97],[109,98]],
 ['Dynaroo','DYNAROO','DI',7,[103,88],[107,90]],
])test(name+' retains its grown body after a cross-month absence and a second funnel save',originalWalret,async()=>{
 const {indexedDB}=memoryOrigin();
 async function visit(date,saved,age,scale,ballScale,putAway){
  const store=await openOddballzStorage({indexedDB}),writes=[];
  try{
   const profiles=await store.readCreatureProfiles();
   const savedRows=[20,55,56,57].map(id=>profiles.integers.get('1/'+slotIndex+'/'+id));
   assert.deepEqual(savedRows,saved);
   const {w,pointer,step}=modernEggWorld(directory,code,1,true,null,[],scene=>{
    scene.creatureProfiles=profiles;
    scene.writeCreatureProfile=delta=>{const write=store.writeCreatureProfile(delta);writes.push(write);return write;};
   },()=>date);
   const {cat}=w,slot=oddballzCrateRects(w.crate,w.place).slots[slotIndex];
   pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();
   pointer.leftDown();step();assert.deepEqual([w.egg.code,w.egg.held],[code,1]);
   pointer.moveTo(500,360);step();step();pointer.leftUp();step();
   for(let tick=0;tick<500&&cat.inEgg;tick++)step();
   step(); // 28a9 publishes the new age model after the first-hatch cue.
   assert.deepEqual([cat.code,cat.inEgg,cat.shown,cat.age,cat.lastAge],[code,0,1,age,age]);
   assert.deepEqual([cat.being.model.scale,cat.being.model.ballScale],[scale,ballScale]);
   if(code==='QP'){
    // 10c0:5485. The adult has only 24→37 at 70%; SMALL adds five
    // tail rows. Unequal counts blend the adult list toward neutral (100).
    const percent=age===1?99:97,being=cat.being,model=being.model;
    assert.deepEqual(model.shape.project,[{anchor:24,ball:37,percent}]);
    const frame=being.state[0],rendered=being.frames.frame(frame),header=w.scene.header;
    const bank=header.animations.findIndex(({first,count})=>first<=frame&&frame<first+count);
    const raw=readOddballzBallzFrames(w.scene.animations(bank),header,bank)[frame-header.animations[bank].first];
    // Isolate the final Project pass from all the other authored age/pose
    // changes. Use fresh BDT coordinates and no live Ballz mutable storage.
    shapeOddballzFrames([raw],{balls:header.balls,fresh:false},{...model,shape:{...model.shape,project:[]}});
    const p=raw.positions,noseBefore=Array.from(p.subarray(37*3,38*3));
    for(let axis=0;axis<3;axis++){
     const head=p[24*3+axis],product=(noseBefore[axis]-head)*percent;
     p[37*3+axis]=head+Math.trunc(((product<<16)>>16)/100);
    }
    assert.notDeepEqual(Array.from(p.subarray(37*3,38*3)),noseBefore);
    assert.deepEqual(rendered.positions,p,'visible QP frame uses its age-specific nose and omits the five SMALL tail projects');
   }
   if(putAway){
    const p=oddballzCreatureBallPoint(cat.being,36);
    pointer.moveTo(p.x,p.y);pointer.rightDown();step();assert.equal(cat.held,1);
    pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();pointer.rightUp();step();step();
    for(let tick=0;tick<180&&!cat.inEgg;tick++)step();
    assert.deepEqual([cat.inEgg,cat.shown,w.crate.out.length],[1,0,0]);
   }
  }finally{try{await Promise.all(writes);}finally{store.close();}}
 }
 // Adult and SMALL body/ball scale pairs: QP 168/118 and 104/96;
 // DI 162/117 and 102/87 ([Default Scales] in their original LNZ files).
 // 34f4 uses signed truncation to blend those values at each restored age.
 await visit(new Date(2026,10,30,12),Array(4).fill(undefined),1,...first,true);
 await visit(new Date(2026,11,4,12),[1,30,11,126],7,...grown,true);
 await visit(new Date(2026,11,4,17),[7,4,12,126],7,...grown,false);
});

test('stock Modvark grows during a visit and keeps its age on a same-day hatch',originalWalret,async t=>{
 const {indexedDB}=memoryOrigin(),date=new Date(2026,10,30,12),threshold=0xc4e0;
 for(const firstVisit of [true,false]){
  const store=await openOddballzStorage({indexedDB}),writes=[];
  try{
   const profiles=await store.readCreatureProfiles(),key='1/8/';
   assert.deepEqual([20,55,56,57].map(id=>profiles.integers.get(key+id)),
    firstVisit?Array(4).fill(undefined):[7,30,11,126]);
   const game=modernEggWorld('MODVARK','AE',1,true,null,[],scene=>{
    scene.creatureProfiles=profiles;
    scene.writeCreatureProfile=delta=>{const write=store.writeCreatureProfile(delta);writes.push(write);return write;};
   },()=>date);
   const {w,pointer,step}=game,{cat}=w,slot=oddballzCrateRects(w.crate,w.place).slots[8];
   pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();
   pointer.leftDown();step();assert.deepEqual([w.egg.code,w.egg.held],['AE',1]);
   pointer.moveTo(500,360);step();step();pointer.leftUp();step();
   for(let i=0;i<500&&cat.inEgg;i++)step();
   step();assert.deepEqual([cat.code,cat.inEgg,cat.shown],['AE',0,1]);
   const model=()=>[cat.age,cat.lastAge,cat.being.model.scale,cat.being.model.ballScale];
   // AE.lnz: 140/112; AE_SMALL.lnz: 96/100. Native signed interpolation
   // changes body scale but leaves ball scale at 101 across this age boundary.
   assert.deepEqual(model(),firstVisit?[1,1,97,101]:[7,7,100,101]);
   assert.ok(cat.ageTicks>=0&&cat.ageTicks<500);
   if(firstVisit){
    const refresh=t.mock.method(w,'refreshCatAgeModel');
    cat.ageTicks=threshold-2; // Direct only the elapsed time before this native update.
    step();assert.deepEqual([cat.ageTicks,...model(),refresh.mock.callCount()],[threshold-1,1,1,97,101,0]);
    step();assert.deepEqual([cat.ageTicks,...model(),refresh.mock.callCount()],[0,7,7,100,101,1]);
    step();assert.deepEqual([cat.ageTicks,...model(),refresh.mock.callCount()],[1,7,7,100,101,1]);
    refresh.mock.restore();
    returnHatchedCatToFunnel(game);
   }
  }finally{try{await Promise.all(writes);}finally{store.close();}}
 }
});

test('returning Quadrapus writes its visit date at hatch setup and saves earned age on departure before emergence',originalWalret,async()=>{
 const {indexedDB}=memoryOrigin(),store=await openOddballzStorage({indexedDB}),writes=[];
 const brainWrites=[];
 const date=new Date(2026,11,4,12),rows=p=>[20,55,56,57].map(id=>p.integers.get('1/1/'+id));
 try{
  await store.writeCreatureProfile({tray:1,slot:1,values:[[20,1],[55,30],[56,11],[57,126]]});
  const profiles=await store.readCreatureProfiles();
  const {w,pointer,step}=modernEggWorld('QUADRPUS','QP',1,true,null,[],scene=>{
   scene.creatureProfiles=profiles;
   scene.writeCreatureProfile=delta=>{if(delta.brain)brainWrites.push(delta.code);
    const write=store.writeCreatureProfile(delta);writes.push(write);return write;};
  },()=>date);
  const slot=oddballzCrateRects(w.crate,w.place).slots[1];
  pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();
  pointer.leftDown();step();assert.equal(w.egg.held,1);
  w.checkpointActiveCreature();
  await Promise.all(writes);assert.deepEqual(rows(await store.readCreatureProfiles()),[1,30,11,126]);
  pointer.moveTo(500,360);step();step();pointer.leftUp();step();
  for(let tick=0;tick<300&&w.cat.sm.state===0x54;tick++)step();
  assert.deepEqual([w.cat.code,w.cat.sm.state,w.cat.inEgg,w.cat.age],['QP',0x53,1,7]);
  await Promise.all(writes);
  assert.deepEqual(rows(await store.readCreatureProfiles()),[1,4,12,126],'setup writes the date before saving the live age');
  w.checkpointActiveCreature();
  w.checkpointActiveCreature();
  await Promise.all(writes);
  assert.deepEqual(brainWrites,['QP'],'the second save has no active Brain filename');
 }finally{store.close();}
 const reopened=await openOddballzStorage({indexedDB});
 try{assert.deepEqual(rows(await reopened.readCreatureProfiles()),[7,4,12,126]);}
 finally{reopened.close();}
});

test('Grinnz and Honker can each be named and recalled from slot one on their own tray',originalWalret,async()=>{
 const {indexedDB}=memoryOrigin(),read=path=>readFileSync(new URL(path,tree));
 const eggs=JSON.parse(read('index.json')).creatures.filter(row=>row.code==='GZ'||row.code==='HK');
 assert.deepEqual(eggs.map(({code,tray,slot})=>[code,tray,slot]),[['HK',1,1],['GZ',2,1]]);
 const names=new Map();
 let grinnzPaint,formStem,honkerPaint,honkerRows;
 async function visit(egg,returnName){
  const store=await openOddballzStorage({indexedDB}),writes=[];
  try{
   const profiles=await store.readCreatureProfiles(),key=egg.tray+'/0';
   assert.deepEqual(profiles.eggNames??new Map(),names);
   const sibling=eggs.find(row=>row!==egg),frames=readOddballzFrameTable(read(sibling.egg+'/odd/filmstrips/'+sibling.code+'.json'));
   const transform=egg.code==='GZ'&&returnName?await loadStockOddballzTransformResolver({GZ:'GRINNZ'}):null;
   const {w,pointer,step}=modernEggWorld(egg.egg.split('/').at(-1),egg.code,1,Boolean(transform),transform,
    [{...sibling,filmstrip:{frames,named:name=>frames.find(frame=>frame.name===name)}}],scene=>{
     scene.eggs[0].name=egg.name;
     scene.colours=oddballzColourLookup(readOddballzPalette(read('common/base/text/PAL.out')));
     if(transform)scene.eggBrainTables=new Map([['GZ',{RDB:readOddballzSpeciesBrain(read('eggs/GRINNZ/odx/text/GZ.rdb'),scene.brainDefaults)}]]);
     scene.creatureProfiles=profiles;
     scene.writeCreatureProfile=delta=>writes.push(store.writeCreatureProfile(delta));
     scene.writeEggInfo=delta=>{const write=store.writeEggInfo(delta);writes.push(write);return write;};
    });
   const naming=bindStockEggNameFixture(w),{cat}=w;
   const hover=r=>{pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();step();};
   for(const {tray} of eggs)assert.equal(w.catProfile.readProfileInt(99,1,tray,0),names.has(tray+'/0')?0:1);
   if(w.crate.tray!==egg.tray){
    hover(w.shelf.contents.buttons[11]);pointer.leftDown();step();pointer.leftUp();step();w.publishShelfContents();
   }
   hover(w.shelf.contents.slots[13]);pointer.leftDown();step();
   assert.deepEqual([w.egg.held,w.egg.code,w.shell.eggTray,w.shell.eggSlot],[1,egg.code,egg.tray,0]);
   pointer.moveTo(500,360);step();step();pointer.leftUp();step();
   for(let i=0;i<500&&cat.inEgg;i++)step();
   assert.deepEqual([cat.inEgg,cat.shown,cat.code,cat.age],[0,1,egg.code,1]);
   if(!returnName)assert.equal(profiles.integers.get(key+'/20'),cat.age);
   if(honkerRows){
    assert.deepEqual([...profiles.integers].filter(([id])=>id.startsWith('1/0/')),honkerRows);
    assert.equal(profiles.paint.get('HK'),honkerPaint);
   }
   step();
   if(transform){
    const {being}=cat,drop=w.resolveSprite(23),home={...drop.middle};
    const gun=w.resolveSprite(16);
    pointer.moveTo(home.x,home.y);step();pointer.leftDown();step();assert.equal(drop.held,1);
    for(let i=0;i<40&&!being.ballz.paintFlags.includes(1);i++){
     const p=oddballzCreatureBallPoint(being,36,cat.rect);
     pointer.moveTo(pointer.x+p.x-drop.middle.x,pointer.y+p.y-drop.middle.y-16);step();
    }
    const ball=being.ballz.paintFlags.indexOf(1);
    assert.ok(ball>=0,'Flavorizer must mark Grinnz before the Transformer is fired');
    grinnzPaint={ball,colour:being.model.colours[ball]};
    pointer.moveTo(home.x,home.y);step();pointer.leftUp();step();assert.ok(drop.holder===w.shelf);
    for(let i=0;i<240&&cat.gs.state===28;i++)step();
    pointer.moveTo(gun.middle.x,gun.middle.y);step();pointer.leftDown();step();assert.equal(gun.held,1);
    for(let i=0;i<3;i++){
     const r=cat.rect;pointer.moveTo(((r.left+r.right)>>1)+95,((r.top+r.bottom)>>1)-15);step();
    }
    pointer.leftUp();
    for(let i=0;i<60&&cat.field920d===-1;i++)step();
    assert.notEqual(cat.field920d,-1,JSON.stringify(w.brain.history));
    formStem=transform('GZ',cat.field920d).stem;assert.notEqual(formStem,'GZ');
    assert.ok(w.brain.recent.some(([event])=>event===64));
   }else if(egg.code==='GZ'){
    assert.equal(cat.field920d,-1);
    const {ball,colour}=grinnzPaint;
    assert.deepEqual([cat.being.ballz.paintFlags[ball],cat.being.model.colours[ball]],[1,colour]);
    assert.equal(profiles.paint.get('GZ').split('\r\n')[2+ball],colour+' 1');
    assert.ok(profiles.paint.has('GZ/'+formStem),'the funnel saved the coat of the transformed model for Grinnz and its form');
   }
   const point=oddballzCreatureBallPoint(cat,36);
   pointer.moveTo(point.x,point.y);pointer.rightDown();step();assert.equal(cat.held,1);
   pointer.moveTo(w.shelf.rect.left+40,w.shelf.rect.top-80);step();step();
   if(transform)assert.equal(transform('GZ',cat.field920d)?.stem,formStem,'the transformed creature reaches the funnel');
   assert.equal(w.crate.funnel,1);pointer.rightUp();step();
   for(let i=0;i<180&&w.crate.out.length;i++)step();
   assert.deepEqual([w.crate.out.length,cat.inEgg,w.crate.tray],[0,1,egg.tray]);
   if(returnName){
    assert.deepEqual([w.shell.field4,w.shell.field20c,w.shell.field20e],[16,egg.tray-1,0]);
    naming.submit(egg.name,returnName);await Promise.all(writes);
    names.set(key,returnName);assert.deepEqual(profiles.eggNames,names);
    if(egg.code==='HK'){
     const saved=await store.readCreatureProfiles();
     honkerPaint=saved.paint.get('HK');assert.ok(honkerPaint);
     honkerRows=[...saved.integers].filter(([id])=>id.startsWith('1/0/'));
    }
   }else assert.notEqual(w.shell.field4,16);
   assert.equal(naming.dispatch(),false);
  }finally{try{await Promise.all(writes);}finally{store.close();}}
 }
 await visit(eggs[0],'Holly');await visit(eggs[1],'Grin');
 await visit(eggs[1]);await visit(eggs[0]);
});

// Region seven has a disposition-dependent reaction (1160:1bc5). NV.scp
// and SM.scp both use these frame ranges, with their own nested actions.
function touchDownloadRegionSeven(w,pointer,step){
 const {cat}=w,{sprite,body}=cat.being,touch=bindStageTouch(w,pointer);
 const balls=[43,44,45,46,47,48],ranges=new Map([[8,[725,736]],[109,[8841,8851]],
  [185,[9170,9200]],[216,[1876,1896]]]);
 let last=null;
 for(let tick=0;tick<180&&cat.sm.state!==51;tick++){
  const p=exposedPetContact(cat.being,balls,[7],tick%7-3);
  if(p){touch(last?'pointermove':'pointerdown',1,p.x,p.y);last=p;}
  step();
 }
 assert.ok(last,cat.code+' must expose a region-seven ball');
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.pettingHistory?.[0],w.shell.left[0]],[6,51,1,1]);
 touch('pointerup',1,last.x,last.y);
 const poses=new Set();
 for(let tick=0;tick<240&&cat.gs.state===6;tick++){
  step();
  const range=ranges.get(sprite.action),frame=body.state[0];
  if(cat.shown&&cat.sm.state===51&&range&&frame>=range[0]&&frame<=range[1]){
   poses.add(frame);
  }
 }
 assert.ok(poses.size>=2,cat.code+' must visibly complete its authored region-seven reaction');
 const history=Array.from(cat.gs.history),index=history.indexOf(6);
 assert.ok(index>0&&history[index-1]===5,'region-seven release should return to idle, saw '+history);
 return touch;
}

for(const pair of [['JE','GZ'],['SM','NV'],['DA','PF']]){
 test('downloaded '+pair.join(' and ')+' retain separate funnel saves in fresh playpens',originalWalret,async()=>{
  const {indexedDB}=memoryOrigin(),read=path=>readFileSync(new URL(path,tree));
  const eggs=JSON.parse(read('index.json')).creatures.filter(row=>pair.includes(row.code));
  const expected=new Map();
  const names=new Map([['SM','Flurry'],['NV','Nori']]);
  async function visit(code,save,day=18){
   const store=await openOddballzStorage({indexedDB}),writes=[];
   try{
    const profiles=await store.readCreatureProfiles(),egg=eggs.find(egg=>egg.code===code);
    const key=egg.tray+'/'+(egg.slot-1);
    const visitRows=()=>[55,56,57,99].map(id=>profiles.integers.get(key+'/'+id));
    if(!save&&names.has(code)){
     assert.equal(profiles.eggNames.get(key),names.get(code));
     assert.deepEqual(visitRows(),[18,11,126,0],'last completed visit before the new hatch');
    }
    const other=eggs.find(row=>row.code!==code),frames=readOddballzFrameTable(read(other.egg+'/odd/filmstrips/'+other.code+'.json'));
    const {w,pointer,step}=modernEggWorld(egg.egg.split('/').at(-1),code,1,true,()=>assert.fail('Funnel revisit requested a transformation'),
     [{...other,filmstrip:{frames,named:name=>frames.find(frame=>frame.name===name)}}],scene=>{
      scene.creatureProfiles=profiles;scene.writeCreatureProfile=delta=>{writes.push(store.writeCreatureProfile(delta));};
      if(names.has(code)){
       scene.eggs[0].name=egg.name;scene.eggNameAvailable=true;
       scene.writeEggInfo=delta=>{const write=store.writeEggInfo(delta);writes.push(write);return write;};
      }
      scene.eggBrainTables=new Map([[code,{RDB:readOddballzSpeciesBrain(read(egg.egg+'/odx/text/'+code+'.rdb'),scene.brainDefaults)}]]);
     },()=>new Date(2026,10,day,12,5));
    const hover=r=>{pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();step();};
    if(egg.tray===2){
     hover(w.shelf.contents.buttons[11]);pointer.leftDown();step();pointer.leftUp();step();w.publishShelfContents();
    }
    hover(w.shelf.contents.slots[12+egg.slot]);pointer.leftDown();step();
    assert.deepEqual([w.egg.code,w.egg.held,w.shell.eggTray,w.shell.eggSlot],[code,1,egg.tray,egg.slot-1]);
    pointer.moveTo(500,360);step();step();pointer.leftUp();step();
    for(let tick=0;tick<500&&w.cat.inEgg;tick++)step();
    const cat=w.cat,being=cat.being;
    assert.deepEqual([cat.code,cat.inEgg],[code,0]);step();
    if(day===18)assert.equal(cat.age,1);
    else assert.ok(cat.age>1,'next-day visit must grow from the saved age');
    if(!save&&names.has(code)){
     // 10c0:1a22 publishes today's date while initializing the returning Cat.
     assert.deepEqual(visitRows(),[day,11,126,0]);
     if(day!==18)return;
    }
    const bank=w.brain.events,row=new DataView(bank.buffer,bank.byteOffset+25*20,20);
    if(!save){
     const mark=expected.get(code);
     assert.equal(profiles.integers.get(egg.tray+'/'+(egg.slot-1)+'/20'),1);
     assert.equal(Buffer.compare(profiles.learned.get(code).events,mark.brain),0);
     assert.equal(Buffer.compare(bank,mark.brain),0);
     assert.equal(profiles.paint.get(code),mark.paint);
     assert.deepEqual([being.model.colours[0],being.ballz.paintFlags[0]],[mark.colour,1]);
     return;
    }
    const touch=names.has(code)?touchDownloadRegionSeven(w,pointer,step):null;
    const point=oddballzCreatureBallPoint(cat,36);
    if(touch){
     touch('pointerdown',2,point.x,point.y);step();
     touch('pointerdown',3,point.x+20,point.y+20);step();step();
    }else{pointer.moveTo(point.x,point.y);pointer.rightDown();step();}
    assert.equal(cat.held,1);
    // Mark the active coat and one authored Grub response through the same
    // Ballz and Brain methods called by the Dropper and successful reward.
    paintOddballzBall(being,0,pair.indexOf(code)?4:12,w);
    assert.equal(being.ballz.paintFlags[0],1);
    const old=row.getInt16(4,true),response=row.getInt16(2,true);
    w.brain.reinforceResponse([9,25,response],being.model.learningRate);
    assert.equal(row.getInt16(4,true),Math.min(100,old+being.model.learningRate));
    const mark={colour:being.model.colours[0],brain:bank.slice()};
    const x=w.shelf.rect.left+40,y=w.shelf.rect.top-80;
    if(touch)touch('pointermove',2,x,y);else pointer.moveTo(x,y);
    step();step();assert.equal(w.crate.funnel,1);
    if(touch){
     touch('pointerup',3,point.x+20,point.y+20);step();step();touch('pointerup',2,x,y);
    }else{pointer.rightUp();step();}
    for(let tick=0;tick<180&&w.crate.out.length;tick++)step();
    assert.deepEqual([cat.inEgg,cat.shown,w.crate.tray,w.crate.out],[1,0,egg.tray,[]]);
    if(touch){
     assert.deepEqual([w.shell.field4,w.shell.field20c,w.shell.field20e],[16,egg.tray-1,egg.slot-1]);
     bindStockEggNameFixture(w).submit(egg.name,names.get(code));
    }
    mark.paint=profiles.paint.get(code);assert.ok(mark.paint);expected.set(code,mark);
   }finally{try{await Promise.all(writes);}finally{store.close();}}
  }
  for(const code of pair)await visit(code,true);
  for(const code of pair)await visit(code,false);
  for(const code of pair)if(names.has(code))await visit(code,false,19);
  assert.notEqual(expected.get(pair[0]).colour,expected.get(pair[1]).colour);
 });
}

// Port deviation (docs oddballz/creature-behaviour.md "Transformation coats"): the original's COW.SAV is one file for every egg that
// provides COW.LNZ (1030:63d7 and 6772 name it from the LNZ path). The page keeps a form's coat for its egg.
async function cowFormWorld(store,directory,code){
 const read=name=>readFileSync(new URL(name,tree)),master=readOddballzLnzModel(read('common/base/lnz/MASTER.lnz'));
 assert.equal(JSON.parse(read('program/strings.json'))[9227].toLowerCase(),'\\ptzfiles\\odd\\cow.lnz');
 const profiles=await store.readCreatureProfiles(),writes=[];
 const cow=readOddballzLnzModel(read('eggs/'+directory+'/odd/lnz/COW.lnz'),master);
 const {w,pointer,step}=modernEggWorld(directory,code,1,false,null,[],scene=>{
  scene.creatureProfiles=profiles;
  scene.writeCreatureProfile=delta=>{const write=store.writeCreatureProfile(delta);writes.push(write);return write;};
  scene.resolveTransformation=(selected,id)=>{
   assert.equal(selected,code);assert.equal(id,9227);
   return {stem:'COW',model:cow,textures:scene.creatures.get(code).textures};
  };
 });
 const slot=oddballzCrateRects(w.crate,w.place).slots[w.scene.eggs[0].slot-1];
 pointer.moveTo(Math.trunc((slot.left+slot.right)/2),Math.trunc((slot.top+slot.bottom)/2));step();step();
 pointer.leftDown();step();pointer.moveTo(500,360);step();step();pointer.leftUp();step();
 for(let tick=0;tick<500&&w.cat.inEgg;tick++)step();
 step();assert.deepEqual([w.cat.code,w.cat.inEgg,w.cat.lastAge,w.cat.age],[code,0,1,1]);
 w.applySelectedCatTransformation(9227);
 return {w,cow,settle:()=>Promise.all(writes)};
}
test('Walret and Honker each keep their own COW coat across fresh worlds',originalWalret,async()=>{
 const {indexedDB}=memoryOrigin(),store=await openOddballzStorage({indexedDB});
 try{
  for(const [directory,code,colour] of [['WALRET','WA',168],['HONKER','HK',76]]){
   const {w,cow,settle}=await cowFormWorld(store,directory,code);
   const {model,ballz}=w.cat.being;
   // The positive transform resets the incoming paint even when a COW coat exists.
   assert.deepEqual([model.colours[0],ballz.paintFlags[0]],[cow.coloursBackup[0],0]);
   model.colours[0]=colour;ballz.paintFlags[0]=1;
   w.checkpointActiveCreature();await settle();
   const {paint}=await store.readCreatureProfiles();
   assert.deepEqual([...paint.keys()].sort(),(code==='WA'?['WA','WA/COW']:['HK','HK/COW','WA','WA/COW']));
   assert.equal(paint.get(code+'/COW').split('\r\n')[2],colour+' 1');
   assert.equal(paint.get('WA/COW').split('\r\n')[2],'168 1','Honker\'s COW coat leaves Walret\'s as it was');
  }
 }finally{store.close();}
});
test('a COW coat an earlier page saved under the form name alone is taken once, by an egg without its own, if it is that model\'s',originalWalret,async()=>{
 const made=await openOddballzStorage({indexedDB:memoryOrigin().indexedDB});
 let coat;
 try{
  const {w,settle}=await cowFormWorld(made,'WALRET','WA');
  w.cat.being.model.colours[0]=168;w.cat.being.ballz.paintFlags[0]=1;
  w.checkpointActiveCreature();await settle();
  coat=(await made.readCreatureProfiles()).paint.get('WA/COW');
 }finally{made.close();}
 assert.equal(coat.split('\r\n')[2],'168 1');
 const other=coat.split('\r\n');other[2]='76 1';
 for(const [why,old,own,colour] of [
  ['it is this model\'s coat',coat,undefined,168],
  ['it names a texture this model does not list',coat.trimEnd()+'\r\n0 \\art\\textures\\nosuch.bmp 0\r\n\r\n',undefined,null],
  ['it has one colour row more than this model has paintable balls',coat.replace('168 1\r\n','168 1\r\n40 0\r\n'),undefined,null],
  ['the egg has its own coat for the form',coat,other.join('\r\n'),76],
 ]){
  const store=await openOddballzStorage({indexedDB:memoryOrigin().indexedDB});
  try{
   await store.writeCreatureProfile({values:[],paintStem:'COW',paint:old});
   if(own)await store.writeCreatureProfile({values:[],paintStem:'WA/COW',paint:own});
   const {w,cow,settle}=await cowFormWorld(store,'WALRET','WA');
   await settle();
   const {model,ballz}=w.cat.being,fresh=[cow.coloursBackup[0],0];
   assert.deepEqual([model.colours[0],ballz.paintFlags[0]],fresh,why+': the transformation starts from the form\'s own coat');
   w.restoreCatPaint();await settle();
   assert.deepEqual([model.colours[0],ballz.paintFlags[0]],colour===null?fresh:[colour,1],why);
   const {paint}=await store.readCreatureProfiles();
   assert.equal(paint.get('COW'),old,why+': the old coat is left where it was');
   assert.equal(paint.get('WA/COW'),colour===null?undefined:own??old,why);
  }finally{store.close();}
 }
});
