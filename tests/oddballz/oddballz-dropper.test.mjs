import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzFilmstripPlayer,createOddballzSprite,setOddballzSpriteRect} from '../../web/oddballz/egg.js';
import {paintOddballzBall,paintOddballzBodyArea,restoreOddballzPaint,saveOddballzPaint} from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {tickOddballzDropper} from '../../web/oddballz/dropper.js';
import {updateOddballzCatBlink} from '../../web/oddballz/states.js';

function body(){
 const model=emptyOddballzLnzModel(),ballz={balls:10,added:0,field0df8:1,paintFlags:new Int16Array(350),
  materialTextures:Array(350).fill(null),textureFlags:new Int16Array(350).fill(1)};
 model.areas.fill(-1);model.areas[9]=4;model.colours[9]=42;model.speckles.fill(-1);
 const positions=new Int16Array(30),radii=new Int16Array(10);
 positions[27]=10;positions[28]=16;radii[9]=4;
 return {ballz,model,drawState:{order:Array.from({length:10},(_,i)=>i)},poseOf:()=>({positions,radii,bounds:{left:0,top:0}})};
}

function scene(){
 const stage={width:800,height:600},owners=Array.from({length:38},(_,i)=>createOddballzSprite(i));
 const cat=owners[8],dropper=owners[23],sounds=[],events=[],recorded=[],hands=[],tips=[];
 const frames=['GrabbedA','DroppedA'].map(name=>({name,flags:4,left:0,top:0,right:10,bottom:10}));
 Object.assign(dropper,{field7f73:0,player:createOddballzFilmstripPlayer({frames}),
  sound:{requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},admit:r=>sounds.push(r.id)}});
 setOddballzSpriteRect(dropper,{left:95,top:95,right:105,bottom:105},stage);
 Object.assign(cat,{field9223:8,field9225:9,being:body()});
 for(const type of [9,10,11])Object.assign(owners[type],body());
 owners[30].showTip=n=>tips.push(n);
 const w={stage,cat,shelf:owners[1],shell:{rightDouble:[0],x:[100,100],y:[100,100],field404:7},
  resolveSprite:type=>owners[type],event:id=>events.push(id),cursor:(...args)=>hands.push(args),
  brain:{recordEvent:(...args)=>recorded.push(args)},random:{next:()=>assert.fail('unexpected RNG draw')}};
 return {w,owners,cat,dropper,sounds,events,recorded,hands,tips,tick:()=>tickOddballzDropper(dropper,w)};
}

test('a floor Flavorizer can be picked up over a loose eye when Grubs and hints are absent',()=>{
 const {w,owners,cat,dropper,tick,sounds,events}=scene(),eye=Object.assign(owners[12],body());
 const lookup=w.resolveSprite;
 w.resolveSprite=type=>[9,10,11,24,25,30].includes(type)?eye:lookup(type);
 const target={left:90,top:100,right:110,bottom:116};
 setOddballzSpriteRect(eye,target,w.stage);
 dropper.held=1;tick();
 assert.deepEqual([eye.field7f71,eye.model.colours[9],dropper.field7f73],[0,42,0]);
 assert.deepEqual(events,[153]);assert.deepEqual(sounds,[25]);
 assert.equal(w.shelf.field8267,undefined);assert.equal(w.shelf.field8269,undefined);
 dropper.was.held=1;setOddballzSpriteRect(cat,target,w.stage);tick();
 assert.deepEqual([cat.being.model.colours[9],dropper.field7f73],[82,14]);
 assert.deepEqual(events,[153,159]);assert.deepEqual(sounds,[25,24]);
});

test('Dropper paints all overlapping free Grubs and the front Cat ball, then waits fourteen ticks',()=>{
 const {w,owners,cat,dropper,tick,sounds,events,recorded,tips}=scene(),box={left:90,top:100,right:110,bottom:116};
 for(const i of [8,9,10,11])setOddballzSpriteRect(owners[i],box,w.stage);
 owners[10].holder=owners[1];dropper.held=1;tick();
 assert.deepEqual([events,recorded,tips,sounds],[[153,159],[[159,8]],[0x2345],[25,24]]);
 assert.deepEqual([cat.being.model.colours[9],owners[9].model.colours[9],owners[11].model.colours[9]],[82,82,82]);
 assert.deepEqual([owners[9].field7f71,owners[10].field7f71,owners[11].field7f71,dropper.field7f73],[8,0,8,14]);
 dropper.was.held=1;w.shell.field404=8;
 for(let i=0;i<13;i++)tick();
 assert.equal(dropper.field7f73,1);assert.deepEqual(sounds,[25,24]);
 tick();assert.deepEqual([cat.field9199,events.at(-1),recorded.at(-1),dropper.field7f73],[6,160,[160,9],14]);
});

test('Dropper shelf pickup, right pickup, fast release and put-away use their separate cues and events',()=>{
 const {owners,dropper,tick,sounds,events,hands}=scene();dropper.was.holder=owners[1];dropper.heldRight=1;
 tick();assert.deepEqual([sounds,events,hands],[[25],[151],[[4,1]]]);
 dropper.was.holder=null;tick();assert.deepEqual([sounds,events],[[25,25],[151]]);
 dropper.heldRight=0;dropper.was.held=1;dropper.speed=80;dropper.friction=1;tick();
 assert.deepEqual([dropper.player.current,sounds.at(-1),events.at(-1),hands.at(-1)],[1,24,155,[0,0]]);
 dropper.was.held=0;dropper.holder=owners[1];tick();
 assert.deepEqual([sounds.at(-1),events.at(-1),hands.at(-1)],[26,152,[0,0]]);
});

test('Dropper area paint preserves shading, restores original texture and skips protected and temporary balls',()=>{
 const b=body(),{model,ballz}=b,pixels=new Uint8Array(8192);
 model.areas.fill(4);model.eyes=[0,1];model.irises=[2,3];
 Object.assign(model.keyBalls,{nose:4,nostril1:5,nostril2:6,head:7});
 model.added=[{group:0},{group:1}];model.colours.fill(201);model.colours[7]=170;model.colours[9]=38;
 model.textures[9]=0;model.textureList[0]={name:'Original.bmp',flag:0};ballz.textureFlags[9]=0;
 ballz.materialTextures[9]={name:'Previous.bmp',pixels:new Uint8Array(8192)};b.scene={textures:i=>{assert.equal(i,0);return pixels;}};
 paintOddballzBodyArea(b,9,7);
 assert.deepEqual([...model.colours.slice(0,12)],[201,201,201,201,201,201,201,80,82,88,82,201]);
 assert.deepEqual([...ballz.paintFlags.slice(0,12)],[0,0,0,0,0,0,0,1,1,1,1,0]);assert.equal(model.eyelidColour,80);
 assert.equal(ballz.materialTextures[9].pixels,pixels);assert.equal(ballz.materialTextures[9].name,'Original.bmp');
 assert.equal(ballz.textureFlags[9],1);assert.equal(ballz.field0df8,0);
});

test('painted blink reaches a permanent added ball through its base body area',()=>{
 const being=body(),{ballz,model}=being;
 ballz.balls=67;
 being.state=new Int16Array(32);
 model.added=[{group:0},{group:1},{group:0}];
 model.areas[67]=model.areas[68]=4; // Base ball 9 is eligible.
 model.areas[69]=model.areas[14]=7; // Base ball 14 is skipped.
 model.colours.fill(42);
 const sounds=[],cat={being,gs:{state:4},field9211:1,field9467:0,field9465:0,
  sound:{requestDefaults:{},admit:r=>sounds.push(r.id)}};
 updateOddballzCatBlink({cat,shell:{},random:{next:()=>7}});
 assert.deepEqual([ballz.paintFlags[9],...ballz.paintFlags.slice(67,70)],[1,1,0,0]);
 assert.deepEqual([model.colours[9],...model.colours.slice(67,70)],[82,82,42,42]);
 assert.deepEqual(sounds,[95]);
});

test('Dropper pattern paint survives save and reload, with Shift preserving the material on later solid paint',()=>{
 const filename='\\art\\textures\\PLUSH.BMP',pixels=new Uint8Array(8192);
 const w={shell:{shift:false},scene:{paintPatterns:[{name:filename,pixels}]}};
 for(const shift of [false,true]){
  w.shell.shift=shift;
  const b=body();paintOddballzBall(b,9,16,w);
  const saved=saveOddballzPaint(b.ballz,b.model);
  assert.ok(saved.includes('9 '+filename+' '+(shift?-32768:0)));
  const loaded=body();restoreOddballzPaint(loaded.ballz,saved.toLowerCase(),loaded.model,w.scene);
  assert.equal(loaded.ballz.materialTextures[9].pixels,pixels);assert.equal(loaded.ballz.textureFlags[9],shift?-32768:0);
  paintOddballzBall(loaded,9,7,w);
  assert.equal(loaded.model.colours[9],82);assert.equal(loaded.ballz.materialTextures[9]?.pixels??null,shift?pixels:null);
 }
});
