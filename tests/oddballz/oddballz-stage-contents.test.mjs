import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createOddballzWorld,updateOddballzWorld} from '../../web/oddballz/world.js';
import {createOddballzPointer} from '../../web/oddballz/input.js';
import {readOddballzBallzHeader} from '../../web/oddballz/ballz.js';
import {createOddballzRandom} from '../../web/oddballz/raster.js';
import {createOddballzSoundSharedState} from '../../web/oddballz/sound-queue.js';
import {initializeOddballzStageContents} from '../../web/oddballz/stage-contents.js';
import {startOddballzFood} from '../../web/oddballz/food.js';
import {createOddballzSnow,triggerOddballzFireSnow} from '../../web/oddballz/snow.js';
import {drawOddballzJackHead} from '../../web/oddballz/jack-head.js';
import {createOddballzShelfSound,loadOddballzShelfWaves} from '../../web/oddballz/shelf-sound.js';
import {bindOddballzGeneralOptions} from '../../web/oddballz/app.js';
import {putOddballzPhysicalInShelf} from '../../web/oddballz/physical-owner.js';
import {createOddballzSprite,moveOddballzSprite} from '../../web/oddballz/egg.js';
import {readOddballzStageContentsFixture} from './oddballz-stage-contents-fixture.mjs';
import {stockSharedWaveBundle} from './oddballz-stock-wave-fixture.mjs';
const stage={width:640,height:480};
const original={skip:!existsSync(new URL('../../resources/oddballz/common/retail/lnz/LOLP.lnz',import.meta.url))&&'Original shelf and food resources unavailable'};
const world=strip=>createOddballzWorld({shelf:strip,eggs:[]},stage,createOddballzRandom(123));

test('General Options keeps Show Popup Help independent from on-screen tips across playpens',original,()=>{
 const strip=readOddballzStageContentsFixture().strip,options=new Map([[0x60,0]]),writes=[];
 function openPlaypen(){
  const scene={shelf:strip,eggs:[],creatureProfiles:{toyOptions:options},writeToyOptions:changes=>writes.push([...changes])};
  return createOddballzWorld(scene,stage,createOddballzRandom(123));
 }
 const w=openPlaypen();assert.equal(w.shell.field440,1);assert.equal(w.shell.field442,0);
 const form=new EventTarget(),open=new EventTarget(),cancel=new EventTarget(),popup=Object.assign(new EventTarget(),{focus(){}});
 const row={hidden:true},dialog={show(){this.open=true;},close(){this.open=false;},querySelector:()=>form};
 const nodes={'oddballz-general':open,'odd-general-dialog':dialog,'odd-general-popup':popup,
  'odd-general-popup-row':row,'odd-general-tips-row':{},'odd-general-cancel':cancel};
 const doc={getElementById:id=>nodes[id]};
 bindOddballzGeneralOptions(doc,w);assert.equal(row.hidden,true);
 w.shelfPopup={};bindOddballzGeneralOptions(doc,w);assert.equal(row.hidden,false);
 // Unticked, the row is saved at once; Cancel puts it back and saves that.
 const untick=()=>{popup.checked=false;popup.dispatchEvent(new Event('change'));};
 open.dispatchEvent(new Event('click'));assert.equal(popup.checked,true);
 untick();assert.equal(w.shell.field440,0);cancel.dispatchEvent(new Event('click'));assert.equal(w.shell.field440,1);
 open.dispatchEvent(new Event('click'));assert.equal(popup.checked,true);
 untick();form.dispatchEvent(new Event('submit',{cancelable:true}));
 assert.deepEqual(writes,[[[0x3a,0]],[[0x3a,1]],[[0x3a,0]]]);assert.equal(w.shell.field440,0);
 const resumed=openPlaypen();assert.equal(resumed.shell.field440,0);assert.equal(resumed.shell.field442,0);
});

test('stock Auto-feed opens and closes the shelved Slime Food dispenser through General Options',original,()=>{
 const f=readOddballzStageContentsFixture(),read=path=>readFileSync(new URL('../../resources/oddballz/'+path,import.meta.url));
 const scene={shelf:f.strip,eggs:[],stageContents:f.resources,measureTextHeight:f.platform.measureTextHeight,
  header:readOddballzBallzHeader(read('common/base/animations/ODD.bhd')),animations:n=>read('common/base/animations/ODD'+n+'.bdt'),drawing:{},
  createShelfSound:rng=>createOddballzShelfSound({table:f.resources.shelf.defaultSounds,bytes:new Map()},{running:false,playWave(){return 1;}},rng,()=>100)};
 const w=createOddballzWorld(scene,stage,createOddballzRandom(1)),pointer=createOddballzPointer();
 const form=new EventTarget(),open=new EventTarget(),feed=Object.assign(new EventTarget(),{focus(){}});
 const nodes={'oddballz-general':open,'odd-general-dialog':{show(){this.open=true;},close(){this.open=false;},querySelector:()=>form},
  'odd-general-feed':feed,'odd-general-feed-row':{},'odd-general-tips-row':{},'odd-general-cancel':new EventTarget()};
 bindOddballzGeneralOptions({getElementById:id=>nodes[id]},w);
 // The box applies as it is changed; Enter closes the window and keeps it.
 const setFeed=checked=>{
  open.dispatchEvent(new Event('click'));feed.checked=checked;feed.dispatchEvent(new Event('change'));form.dispatchEvent(new Event('submit',{cancelable:true}));
 };
 const tube=w.resolveSprite(24);assert.equal(tube.holder,w.shelf);
 const last=w.shelf.field8263-1;assert.ok(last>0&&last<20);
 pointer.moveTo(639,0);updateOddballzWorld(w,pointer);assert.equal(w.shell.field43c,0);
 setFeed(true);
 for(let frame=1;frame<=last;frame++){
  updateOddballzWorld(w,pointer);assert.deepEqual([w.shell.field43c,w.shelf.field8265],[1,frame]);
 }
 setFeed(false);
 for(let frame=last-1;frame>=0;frame--){
  updateOddballzWorld(w,pointer);assert.deepEqual([w.shell.field43c,w.shelf.field8265],[0,frame]);
 }
 assert.equal(tube.holder,w.shelf);
});

for(const [seed,action,label,first,last] of [[1,10,'fear',147,152],[2,21,'idle',169,177]])
test('pulling a Grub from its jar plays the '+label+' voice chosen by its own GRUB script layer',original,async()=>{
 const f=readOddballzStageContentsFixture(),heard=[];
 const read=path=>readFileSync(new URL('../../resources/oddballz/'+path,import.meta.url));
 const base=['GR_FEAR3','GR_FEAR5','EY_IDLE1','EY_IDLE2','EY_IDLE3','GR_IDL10','GR_IDL11','GR_IDL12'];
 const retail=['GR_FEAR1','GR_FEAR4','EY_IDLE4','EY_IDLE5','EY_IDLE6'];
 const resources=await loadOddballzShelfWaves(stockSharedWaveBundle(retail,base).bundle);
 const scene={shelf:f.strip,eggs:[],stageContents:f.resources,measureTextHeight:f.platform.measureTextHeight,
  header:readOddballzBallzHeader(read('common/base/animations/ODD.bhd')),animations:n=>read('common/base/animations/ODD'+n+'.bdt'),drawing:{},
  createShelfSound:rng=>createOddballzShelfSound(resources,
   {running:true,playWave(bytes,flags){if(bytes!==null)heard.push({bytes,flags});return 1;}},rng,()=>100)};
 const w=createOddballzWorld(scene,stage,createOddballzRandom(seed)),p=createOddballzPointer();
 const candidates=w.foodOwners.slice(0,3);
 for(const g of candidates)g.sprite.trace=[];
 // The first +f4 restricts the Shelf's own drag hitbox to its top strip.
 // Give it that ordinary update before pressing the visible Jar.
 p.moveTo(0,0);updateOddballzWorld(w,p);
 const jar=w.resolveSprite(15),{left,top,right,bottom}=jar.rect;
 const x=Math.trunc((left+right)/2),y=Math.trunc((top+bottom)/2);
 assert.equal(jar.holder,w.shelf);assert.ok(y>w.shelf.clampRect.bottom);
 let directed=0;
 if(action===21){
  // 1108:1490 queues the selected Grub's pickup event, then chooses the
  // layer on its very next draw. Keep the native advance and direct only
  // this choice. The original script still chooses its variant and sound.
  const next=w.random.next;
  w.random.next=()=>{
   const value=next();
   const held=candidates.find(food=>food.held);
   if(held&&w.cat.events.includes(22+(held.type-9)*5)){
    w.random.next=next;directed++;return value|1;
   }
   return value;
  };
 }
 p.moveTo(x,y);p.leftDown();updateOddballzWorld(w,p);
 assert.equal(directed,Number(action===21));
 const grub=candidates.find(g=>g.held);assert.ok(grub,'the press selected a real Food owner');
 const layer=grub.sprite.trace.find(([verb])=>verb==='layer play');
 assert.equal(layer?.[2],action,'the selected Grub should use its authored '+label+' layer, got '+JSON.stringify(layer));
 for(let tick=0;tick<4&&!heard.length;tick++)updateOddballzWorld(w,p);
 const sound=grub.sprite.trace.find(([verb,name,id])=>verb==='sound'&&name==='soundPlay3'&&id>=first&&id<=last);
 assert.ok(sound);
 const stem=/^GR\\([A-Z0-9_]+)\.WAV$/.exec(grub.sound.table.names[sound[2]])[1];
 assert.ok(base.includes(stem)||retail.includes(stem));
 const wave=read('sounds/'+(base.includes(stem)?'base':'retail')+'/sounds/'+stem+'.wav');
 assert.equal(grub.sprite.soundActor,grub);assert.equal(grub.sprite.soundShell,w.shell);
 assert.equal(grub.soundRequest.id,sound[2]);assert.equal(heard.length,1);
 assert.ok(wave.equals(heard[0].bytes));assert.equal(heard[0].flags,7);
});

test('Fire releases Snow at DroppedA1, plays its authored sound, and queues Cat event 147 once',original,()=>{
 const f=readOddballzStageContentsFixture(),w=world(f.strip);
 const wave=readFileSync(new URL('../../resources/oddballz/sounds/retail/sounds/FE_SPRA1.wav',import.meta.url)),heard=[];
 const sound=createOddballzShelfSound({table:f.resources.shelf.defaultSounds,bytes:new Map([['FE_SPRA1.WAV',wave]])},
  {running:true,playWave(bytes){if(bytes!==null)heard.push(bytes);return 1;}},w.random,()=>100);
 sound.bindShell(w.shell);
 initializeOddballzStageContents(w,f.resources,{...f.platform,soundContext:sound.soundContext});
 const fire=w.resolveSprite(22),snow=w.resolveSprite(29),p=fire.player;
 p.current=p.strip.named('DroppedA1').index;
 triggerOddballzFireSnow(fire,w);assert.equal(snow.holder,w.limboSprite);
 putOddballzPhysicalInShelf(fire,0,w);moveOddballzSprite(fire,200,160,w.stage);
 p.current=p.strip.named('DroppedA').index;
 triggerOddballzFireSnow(fire,w);assert.equal(snow.holder,w.limboSprite);assert.deepEqual(heard,[]);
 p.current=p.strip.named('DroppedA1').index;
 snow.field7fc1=11;snow.model.field7881=1;
 triggerOddballzFireSnow(fire,w);
 assert.equal(snow.holder,null);assert.equal(snow.shown,1);assert.equal(snow.z,0);
 assert.deepEqual(snow.middle,{x:200,y:148});assert.equal(snow.state[9],64);
 assert.deepEqual([snow.sprite.fudgers[17].value,snow.sprite.fudgers[18].value],[-100,60]);
 assert.deepEqual([snow.field7fc1,snow.model.field7881,snow.field7f73,snow.sprite.history[0]],[0,0,1,1]);
 assert.equal(fire.soundRequest.id,49);assert.equal(heard.length,1);assert.ok(wave.equals(heard[0]));
 assert.ok(w.cat.events.includes(147));
 triggerOddballzFireSnow(fire,w);
 assert.equal(heard.length,1);assert.equal(w.cat.events.filter(n=>n===147).length,1);
});

test('Pop Box Head borrows the Jack strip, publishes the spring bounds, and draws the selected face after the dotted spring',original,()=>{
 const f=readOddballzStageContentsFixture(),w=world(f.strip);
 initializeOddballzStageContents(w,f.resources,f.platform);
 const head=w.jackHead,frame=w.jack.player.strip.named('HeadA');
 assert.equal(head.takeable,0);
 const face={left:20-Math.trunc(frame.width/2),top:34-Math.trunc(frame.height/2)};
 face.right=face.left+frame.width;face.bottom=face.top+frame.height;
 const body={left:7,right:19,top:86,bottom:100};
 head.updateFrame(body,face,frame.index);
 assert.equal(head.player===w.jack.player,true);assert.equal(head.name,'Head');
 assert.deepEqual(head.rect,{left:Math.min(12,face.left),top:Math.min(92,face.top),right:Math.max(14,face.right),bottom:Math.max(94,face.bottom)});
 assert.notEqual(head.bodyRect,body);assert.notEqual(head.headRect,face);
 // Give the authored geometry one opaque pixel; verify it is the face layer.
 frame.pixels=new Uint8Array(frame.height*frame.stride).fill(253);
 frame.pixels[(frame.height-1-Math.trunc(frame.height/2))*frame.stride+Math.trunc(frame.width/2)]=88;
 const surface={width:128,height:128,pixels:new Uint8Array(128*128)};
 drawOddballzJackHead(head,surface,{index:id=>id===244?71:id});
 assert.equal(surface.pixels[34*128+20],88);
 const dots=[];
 for(let y=40;y<100;y++)for(let x=0;x<128;x++)if(surface.pixels[y*128+x]===71)dots.push([x,y]);
 const expected=[];
 for(let y=46;y<=98;y+=4)for(const dy of [0,1])for(const x of [20,21])expected.push([x,y+dy]);
 assert.deepEqual(dots,expected);
});

test('starter Snow enters Limbo without reading retail model resources',()=>{
 const shelf=createOddballzSprite(1),limbo=createOddballzSprite(4);
 const context={retail:0,shelf,stage,stageRoot:'',resolveSprite:type=>type===1?shelf:limbo,
  soundContext:{shared:createOddballzSoundSharedState(),readTicks:()=>0,play(){},onOverflow(){}}};
 const resources={defaultSounds:new TextEncoder().encode('Sounds root path=S\none\n\n'),
  get snow(){assert.fail('starter read a retail model');}};
 const snow=createOddballzSnow(resources,context);
 assert.equal(snow.name,'Snow');assert.equal(snow.field7fc5,0);assert.equal(snow.holder,limbo);
 assert.equal(snow.model,null);assert.equal(snow.body,undefined);assert.ok(snow.sound);
});

test('older retail packages start with their original represented owners when Snow is absent',original,()=>{
 const f=readOddballzStageContentsFixture(),w=world(f.strip);
 delete f.resources.shelf.snow;
 f.resources.shelf.filmstrips.delete('\\art\\flmstrps\\Qurk.flm');
 initializeOddballzStageContents(w,f.resources,f.platform);
 assert.equal(w.list.some(owner=>owner.type===29),false);
 assert.equal(w.list.some(owner=>owner.type===28),false);
 assert.equal(w.resolveSprite(25).holder,w.shelf);
});

test('early ShelfLimbo enters the native null holder before Limbo registration and Food setup stops at its missing model',()=>{
 const base={name:'ShlfA',index:0,left:0,top:0,right:30,bottom:18,width:30,height:18};
 const w=world({frames:[base],named:()=>base});
 const sounds=new TextEncoder().encode('Sounds root path=S\none\n\n');
 const soundContext={shared:createOddballzSoundSharedState(),readTicks:()=>0,play(){},onOverflow(){}};
 assert.throws(()=>initializeOddballzStageContents(w,{shelf:{defaultSounds:sounds},food:{foods:new Map()}},{soundContext}),/Food resources have no type9/);
 assert.equal(w.resolveSprite(3).holder,null);assert.equal(w.resolveSprite(26).holder,w.shelf);
 assert.deepEqual(w.list.map(s=>s.type),[14,8,26,7,6,5,4,3,2,1]);
 const point=w.resolveSprite(6),other=w.resolveSprite(7);
 for(const owner of [point,other]){
  assert.deepEqual([owner.name,owner.shown,owner.holder],['Utility',0,null]);
  assert.deepEqual(owner.rect,{left:0,top:0,right:0,bottom:0});
  assert.deepEqual(owner.middle,{x:0,y:0});
 }
 assert.notEqual(point.sound,other.sound);
 moveOddballzSprite(point,123,-17,w.stage);
 assert.deepEqual(point.rect,{left:123,top:-17,right:123,bottom:-17});
 assert.deepEqual(point.middle,{x:123,y:-17});
 assert.equal(point.shown,0);assert.deepEqual(other.middle,{x:0,y:0});
});

test('stage registers retail toys, five food bodies and secondary TextTips in the authored order',original,()=>{
 const f=readOddballzStageContentsFixture(),w=world(f.strip),before=w.list.slice();
 initializeOddballzStageContents(w,f.resources,f.platform);
 assert.deepEqual(w.list.map(s=>s.type),[37,32,25,24,23,29,22,21,20,28,19,18,17,16,15,14,13,12,11,10,9,8,26,7,6,5,4,3,2,1]);
 assert.equal(w.jackHead.holder,w.limboSprite);assert.equal(w.jackHead.player===w.jack.player,true);
 const snow=w.resolveSprite(29);
 assert.deepEqual([snow.name,snow.takeable,snow.friction,snow.spread,snow.field7f45],['Snow',0,1,0,-1]);
 assert.deepEqual([snow.field7f73,snow.field7fc1,snow.field7fc3,snow.field7fc5],[0,0,0,0]);
 assert.equal(snow.holder,w.limboSprite);assert.equal(snow.shown,0);assert.equal(snow.bodyMode,0);
 assert.equal(snow.field266b,0x7fcb);assert.equal(snow.sprite.throwDeceleration,3);
 assert.notEqual(snow.model,f.resources.shelf.snow.model);
 assert.ok(snow.ballz.materialTextures.some(slot=>slot?.pixels===f.resources.shelf.snow.textures(1)));
 for(const owner of before)assert.equal(w.resolveSprite(owner.type),owner);
 assert.deepEqual(w.secondarySprites,[w.textTips]);assert.equal(w.resolveSprite(30),w.textTips);
 assert.equal(w.textTips.holder,w.limboSprite);assert.equal(w.resolveSprite(3).holder,null);
 assert.deepEqual(w.foodOwners.map(o=>o.type),[9,10,11,12,13]);
 for(const o of w.foodOwners){
  assert.equal(o,w.resolveSprite(o.type));assert.equal(o.holder,w.resolveSprite(3));assert.equal(o.behavior.state,0);
  assert.ok(o.body&&o.model&&o.sound);startOddballzFood(o);assert.equal(o.behavior.state,1);
 }
 const lollipop=w.resolveSprite(25);assert.equal(lollipop.bodyMode,0);assert.equal(lollipop.holder,w.shelf);
 assert.equal(w.resolveSprite(20).player.strip.named('HeadA').index,w.resolveSprite(20).field7f7d);
 assert.equal(w.resolveSprite(24).field5b,1);
 assert.deepEqual([w.shelf.field825d,w.shelf.field825f,w.shelf.field8263,w.shelf.field8265],[5,0,7,0]);
 const layout=w.publishShelfContents(),jar=w.resolveSprite(15),frame=f.strip.named('GJarA'),base=f.strip.named('ShlfA');
 assert.equal(w.shelf.contents,layout);assert.deepEqual(Array.from(layout.home.slice(0,13)),Array(13).fill(1));
 assert.equal(jar.rect.left,w.place.x+frame.left-base.left);assert.equal(jar.rect.bottom,w.place.y+frame.bottom-base.top);
 const left=jar.rect.left;w.place.x+=17;assert.equal(w.publishShelfContents(),layout);assert.equal(jar.rect.left,left+17);
 assert.equal(w.egg.rect.left,layout.crateBounds.left);assert.equal(w.egg.holder,w.shelf);
});
