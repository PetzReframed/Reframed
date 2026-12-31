import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import * as physical from '../../web/oddballz/physical-owner.js';
import {createOddballzSprite,clearOddballzFilmstrip,queueOddballzFilmstrip,stepOddballzFilmstrip} from '../../web/oddballz/egg.js';
import {readOddballzFilmstrip,readOddballzFrameTable} from '../../web/oddballz/art.js';
import {drawOddballzWorld} from '../../web/oddballz/world.js';
import {createOddballzSoundSharedState} from '../../web/oddballz/sound-queue.js';

const cases=[
 {name:'Raygun',type:16,path:'\\art\\flmstrps\\RGun.flm',option:0,af:1},
 {name:'BigMetalBall',type:17,path:'\\art\\flmstrps\\Ball.flm',option:0,af:1},
 {name:'Magnet',type:18,path:'\\art\\flmstrps\\Magn.flm',option:0,af:1},
 {name:'Molecule',type:19,path:'\\art\\flmstrps\\Mole.flm',option:0,af:1},
 {name:'Wind',type:21,path:'\\art\\flmstrps\\Wind.flm',option:0,af:1},
 {name:'Fire',type:22,path:'\\art\\flmstrps\\Fire.flm',option:0,af:1},
 {name:'Dropper',type:23,path:'\\art\\flmstrps\\Drop.flm',option:1,af:1},
 {name:'Slime Food Sprite',factory:'createOddballzSlimeFood',type:24,path:'\\art\\flmstrps\\Food.flm',option:1,af:1},
 {name:'Flavor',type:32,path:'\\art\\flmstrps\\View.flm',option:1,af:undefined}
];
function fixture(path){
 const flh=new Uint8Array(52),view=new DataView(flh.buffer),flm=Uint8Array.of(18,29,0,0);
 view.setUint32(0,101,true);view.setUint16(4,1,true);view.setUint16(6,2,true);view.setUint16(8,1,true);
 view.setInt16(16,2,true);view.setInt16(18,1,true);
 const strip=readOddballzFilmstrip(flh,flm),shelf=createOddballzSprite(1),lookups=[];
 const resources={filmstrips:new Map([[path,strip]]),defaultSounds:new TextEncoder().encode('Sounds root path=Sounds\none\n\n')};
 const unused=()=>assert.fail('unexpected playback, time or random call');
 const shared=createOddballzSoundSharedState({resetCallbackCount(){}});
 const context={shelf,retail:true,stageRoot:'ODD',random:{next:unused},resolveSprite(type){lookups.push(type);return shelf;},
  soundContext:{shared,readTicks:unused,play:unused,onOverflow:unused,stopBackend:unused,platform:{readMode:unused}}};
 return {strip,shelf,context,resources,lookups,flm};
}

function magnetStage(strip,width,height){
 const path='\\art\\flmstrps\\Magn.flm',f=fixture(path);
 f.resources.filmstrips.set(path,strip);
 const magnet=physical.createOddballzMagnet(f.resources,f.context),stage={width,height};
 const background={...stage,pixels:new Uint8Array(width*height).fill(7)};
 const w={magnet,stage,list:[magnet],shelf:f.shelf,shelfWidth:1,place:{x:0,y:0},
  scene:{colours:{index:id=>id},shelf:{named:()=>({height:1})}}};
 return {f,magnet,stage,background,w};
}

test('authored Magnet frames move and resize on the stage and disappear when shelved',()=>{
 // Two bottom-up, four-byte-stride images, with 253 transparent and 99 padding.
 const flm=Uint8Array.from([13,253,14,99, 11,12,253,99,
  23,24,99,99, 253,22,99,99, 21,253,99,99]);
 const flh=new Uint8Array(12+2*40),view=new DataView(flh.buffer);
 view.setUint32(0,101,true);view.setUint16(4,2,true);
 view.setUint16(6,3,true);view.setUint16(8,3,true);
 for(const [i,bounds] of [[6,8,9,10],[4,9,6,12]].entries()){
  const at=12+i*40;
  for(const [j,word] of bounds.entries())view.setInt16(at+2*j,word,true);
 }
 flh.set(new TextEncoder().encode('PlayLoopB'),28);
 view.setUint32(84,4,true);view.setUint32(88,8,true);
 const {f,magnet,w,background}=magnetStage(readOddballzFilmstrip(flh,flm),6,5);
 const pixels=()=>Array.from(drawOddballzWorld(w,background).surface.pixels);
 physical.putOddballzPhysicalInShelf(magnet,0,f.context);
 magnet.rect={left:2,top:1,right:5,bottom:3};
 clearOddballzFilmstrip(magnet.player);queueOddballzFilmstrip(magnet.player,'PlayLoopB');
 const expected=[
  [[2,1,5,3],[7,7,7,7,7,7, 7,7,11,12,7,7, 7,7,13,7,14,7, 7,7,7,7,7,7, 7,7,7,7,7,7]],
  [[0,2,2,5],[7,7,7,7,7,7, 7,7,7,7,7,7, 21,7,7,7,7,7, 7,22,7,7,7,7, 23,24,7,7,7,7]]
 ];
 for(const [i,[[left,top,right,bottom],image]] of expected.entries()){
  magnet.rect=stepOddballzFilmstrip(magnet.player,magnet.rect);
  assert.equal(magnet.player.current,i);
  assert.deepEqual(magnet.rect,{left,top,right,bottom});assert.deepEqual(pixels(),image);
 }
 physical.putOddballzPhysicalInShelf(magnet,1,f.context);
 assert.deepEqual(pixels(),Array(30).fill(7));
});

const magnetHeader=new URL('../../resources/oddballz/common/retail/filmstrips/MAGN.json',import.meta.url);
test('the retail Magnet draws its owned MAGN frames at their changing physical bounds',{skip:!existsSync(magnetHeader)},async()=>{
 const flh=await readFile(magnetHeader);
 const frames=readOddballzFrameTable(flh);
 assert.equal(frames.length,21);
 assert.deepEqual(frames.filter(frame=>frame.name).map(frame=>[frame.index,frame.name,frame.width,frame.height]),
  [[0,'GrabbedA',57,42],[1,'GrabLoopA',57,42],[5,'DroppedA',57,42],[6,'PlayLoopA',58,43],[18,'PlayLoopB',57,42]]);
 // Original geometry and stride, with one opaque marker per test frame.
 for(const frame of frames.slice(18)){
  frame.pixels=new Uint8Array(frame.stride*frame.height).fill(253);
  frame.pixels[(frame.height-1)*frame.stride]=frame.index;
 }
 const {f,magnet,stage,background,w}=magnetStage({frames},80,60);
 assert.equal(magnet.player.current,undefined);
 physical.putOddballzPhysicalInShelf(magnet,0,f.context);
 magnet.rect={left:10,top:12,right:67,bottom:54};
 clearOddballzFilmstrip(magnet.player);queueOddballzFilmstrip(magnet.player,'PlayLoopB');
 for(const [index,x,y] of [[18,10,12],[19,10,12],[20,9,10]]){
  magnet.rect=stepOddballzFilmstrip(magnet.player,magnet.rect);
  assert.equal(magnet.player.current,index);
  const {pixels}=drawOddballzWorld(w,background).surface;
  assert.equal(pixels[y*stage.width+x],index);assert.equal(pixels[y*stage.width+x+1],7);
 }
 physical.putOddballzPhysicalInShelf(magnet,1,f.context);
 assert.deepEqual(drawOddballzWorld(w,background).surface.pixels,background.pixels);
});

// Observe the allocated owner in this module instance only, including when the factory throws.
async function observe(type){
 const url=new URL('../../web/oddballz/physical-owner.js',import.meta.url),source=await readFile(url,'utf8');
 const marker='const owner=createOddballzSprite('+type+');';
 assert.equal(source.split(marker).length,2,'one actual sprite allocation for type '+type);
 const instrumented=source.replace(marker,marker+'observed=owner;')
  .replace(/from '([^']+)'/g,(_,path)=>'from '+JSON.stringify(new URL(path,url).href))+'\nexport let observed;';
 return import('data:text/javascript;base64,'+Buffer.from(instrumented).toString('base64'));
}

for(const {name,type,path,option,af,factory='createOddballz'+name} of cases){
 test(name+' owns its decoded filmstrip, named sound and actual Shelf holder',()=>{
  const f=fixture(path),a=physical[factory](f.resources,f.context),b=physical[factory](f.resources,f.context);
  assert.deepEqual([a.type,a.name,a.fieldaf,a.takeable],[type,name,af,1]);
  assert.equal(a.holder,f.shelf);assert.deepEqual([a.z,a.shown,a.field7e67,a.fieldb3,a.fieldb1],[-11000,0,1,1,1]);
  assert.deepEqual(f.lookups,[1,1,1,1]);assert.deepEqual([f.shelf.fieldb3,f.shelf.fieldb1],[1,1]);
  assert.deepEqual(a.sound.table,{root:'ODD\\Sounds\\',names:['one']});assert.notEqual(a.sound,b.sound);
  assert.equal(a.player.strip,f.strip);assert.equal(a.player.strip.frames[0].pixels.buffer,f.flm.buffer);
  assert.deepEqual([a.player.path,a.player.option,a.player.loaded,a.player.count],[path,option,1,1]);
  assert.deepEqual(a.player.words,[]);assert.equal(a.player.current,undefined);assert.equal(a.player.stepped,undefined);
  assert.notEqual(a.player,b.player);assert.notEqual(a.player.queue,b.player.queue);
  assert.equal(a.body,undefined);assert.equal(a.update,undefined);assert.equal(a.point,undefined);
 });

 test(name+' initializes physical fields before named sound and only then allocates its player',async()=>{
  const m=await observe(type),f=fixture(path),error=Error('sound input');
  Object.defineProperty(f.resources,'defaultSounds',{get(){
   const o=m.observed;assert.deepEqual([o.name,o.type,o.player,o.holder,o.field7e67],[name,type,null,null,0]);
   if(type===16)assert.deepEqual([o.friction,o.spread,o.field7f45],[0.75,1.0471975511965967,0.9]);
   else if(type===17)assert.deepEqual([o.friction,o.spread,o.field7f45,o.field7f73,o.field7f75,o.field7f77],[0.95,0,0.5,0,0,0]);
   else if(type===18)assert.deepEqual([o.friction,o.spread,o.field7f45,o.field7f73,o.field7f75,o.field7f77,o.field7f79],[0.9,1.0471975511965967,0,1,0,0,0]);
   else if(type===19)assert.deepEqual([o.friction,o.spread,o.field7f45,o.field7f73],[1,2.0943951023931935,-0.5,0]);
   else if(type===21)assert.deepEqual([o.friction,o.spread,o.field7f45,o.field7f7d,o.field7f7f,o.field7f87,o.field7f89,o.field7f75,o.field7f73],[0.85,1.0471975511965967,0.7,0,0,0,0,0,undefined]);
   else if(type===22)assert.deepEqual([o.friction,o.spread,o.field7f45],[0.75,1.0471975511965967,0.8]);
   else if(type===23)assert.deepEqual([o.friction,o.spread,o.field7f45,o.field7f73],[0.85,1.0471975511965967,0.65,0]);
   else if(type===24)assert.deepEqual([o.friction,o.spread,o.field7f45,o.field7f71,o.field7f73],[0.5,1.570796326794895,-2,11,100]);
   else assert.deepEqual([o.field7f73,o.field7f75,o.field7f77,o.field7f7b],[0,0,0,0]);
   assert.equal(typeof o.sound.setup,'function');assert.equal(o.sound.table,null);throw error;
  }});
  assert.throws(()=>m[factory](f.resources,f.context),e=>e===error);assert.deepEqual(f.lookups,[]);
 });

 test(name+' publishes its player and setup fields before reading the filmstrip',async()=>{
  const m=await observe(type),f=fixture(path),error=Error('filmstrip input');
  Object.defineProperty(f.resources,'filmstrips',{get(){
   const o=m.observed,p=o.player;assert.equal(o.sound.nameCount,1);
   assert.deepEqual([p.path,p.option,p.loaded,p.strip,p.queue,p.resourceId],[path,option,0,null,null,-1]);
   assert.deepEqual([o.fieldaf,o.field7e67,o.holder,o.z,o.shown],[undefined,0,null,0,1]);throw error;
  }});
  assert.throws(()=>m[factory](f.resources,f.context),e=>e===error);assert.deepEqual(f.lookups,[]);
 });

 test(name+' retains its completed filmstrip and flag stores if Shelf lookup fails',async()=>{
  const m=await observe(type),f=fixture(path),error=Error('Shelf lookup');
  f.context.resolveSprite=t=>{assert.equal(t,1);throw error;};
  assert.throws(()=>m[factory](f.resources,f.context),e=>e===error);
  const o=m.observed;assert.equal(o.player.strip,f.strip);assert.deepEqual([o.player.loaded,o.player.option,o.fieldaf],[1,option,af]);
  assert.deepEqual([o.field7e67,o.z,o.holder,o.shown],[1,-11000,null,1]);assert.deepEqual([f.shelf.fieldb3,f.shelf.fieldb1],[1,1]);
 });
}

test('BigMetalBall in non-retail goes directly to Limbo after named setup',()=>{
 const f=fixture('unused'),limbo=createOddballzSprite(4);f.context.retail=false;
 Object.defineProperty(f.resources,'filmstrips',{get(){assert.fail('non-retail filmstrip access');}});
 f.context.resolveSprite=type=>{f.lookups.push(type);return type===4?limbo:f.shelf;};
 const owner=physical.createOddballzBigMetalBall(f.resources,f.context);
 assert.deepEqual(f.lookups,[4,1]);assert.equal(owner.holder,limbo);
 assert.deepEqual([owner.sound.nameCount,owner.player,owner.fieldaf,owner.shown,owner.z],[1,null,undefined,0,-11000]);
 assert.equal(f.shelf.fieldb1,undefined);
});

test('BigMetalBall reads the edition after named setup and before acquiring a filmstrip or holder',async()=>{
 const m=await observe(17),f=fixture('unused');delete f.context.retail;
 assert.throws(()=>m.createOddballzBigMetalBall(f.resources,f.context),/retail/i);
 assert.deepEqual([m.observed.sound.nameCount,m.observed.player,m.observed.holder,m.observed.shown],[1,null,null,1]);
 assert.deepEqual(f.lookups,[]);
});

test('Slime Food in the non-retail edition has the native Food target flag and enters Limbo after sound setup',()=>{
 const f=fixture('unused'),limbo=createOddballzSprite(4);f.context.retail=false;
 Object.defineProperty(f.resources,'filmstrips',{get(){assert.fail('non-retail filmstrip access');}});
 f.context.resolveSprite=type=>{f.lookups.push(type);return type===4?limbo:f.shelf;};
 const owner=physical.createOddballzSlimeFood(f.resources,f.context);
 assert.deepEqual(f.lookups,[4,1]);assert.equal(owner.holder,limbo);
 assert.deepEqual([owner.type,owner.field5b,owner.takeable,owner.held,owner.field7f71,owner.field7f73],[24,1,1,0,11,100]);
 owner.takeable=0;assert.equal(owner.field5b,1);
 assert.deepEqual([owner.sound.nameCount,owner.player,owner.fieldaf,owner.shown,owner.z],[1,null,undefined,0,-11000]);
});

for(const [name,type] of [['Magnet',18],['Jack',20],['Wind',21],['Fire',22],['Dropper',23]])test(name+' in the non-retail edition enters actual Limbo without acquiring animation or drawing RNG',()=>{
 const f=fixture('unused'),limbo=createOddballzSprite(4);f.context.retail=false;
 Object.defineProperty(f.resources,'filmstrips',{get(){assert.fail('non-retail filmstrip access');}});
 f.context.resolveSprite=id=>{f.lookups.push(id);return id===4?limbo:f.shelf;};
 const owner=physical['createOddballz'+name](f.resources,f.context);
 assert.deepEqual([owner.type,owner.name,owner.sound.nameCount,owner.player,owner.fieldaf,owner.holder],[type,name,1,null,undefined,limbo]);
 assert.deepEqual(f.lookups,[4,1]);
 if(type===20)assert.deepEqual([owner.friction,owner.spread,owner.field7f45,owner.field61,owner.field7fd5,owner.field7f73],[0.6,1.570796326794895,1,37,1,undefined]);
});

function jackFixture(){
 const path='\\art\\flmstrps\\Jack.flm',f=fixture(path);
 const header=new Uint8Array(12+3*40),view=new DataView(header.buffer);
 view.setUint32(0,101,true);view.setUint16(4,3,true);
 for(const [i,name] of ['BodyA','HeadA','HeadB'].entries()){
  const at=12+40*i;
  view.setInt16(at,32000,true);view.setInt16(at+2,-2,true);view.setInt16(at+4,32002,true);view.setInt16(at+6,-1,true);
  header.set(new TextEncoder().encode(name),at+16);view.setUint32(at+36,4*i,true);
 }
 view.setUint32(12+2*40+32,4,true);
 f.resources.filmstrips.set(path,readOddballzFilmstrip(header,new Uint8Array(12)));return f;
}
test('Jack initializes HeadA bounds, sequence, motion and the signed native chooser before going into the Shelf',()=>{
 for(const [draws,selected] of [[[-3,4],58],[[21,5,2],61],[[1,100,1],60],[[1,100,-1],59]]){
  const f=jackFixture();let n=0;f.context.random.next=()=>draws[n++];
  const owner=physical.createOddballzJack(f.resources,f.context);
  assert.equal(n,draws.length);assert.deepEqual([owner.name,owner.type,owner.holder,owner.fieldaf],['Jack',20,f.shelf,undefined]);
  assert.deepEqual([owner.player.path,owner.player.option,owner.field7f7d,owner.field7f7f],['\\art\\flmstrps\\Jack.flm',0,1,2]);
  assert.deepEqual([owner.field7fa9,owner.field7fab,owner.field7f73,owner.field7f75,owner.field7f77,owner.field7f79],[-767,-1,0,0,2,1]);
  assert.deepEqual([owner.field7f91,owner.field7f99,owner.field7fa1,owner.field7fbf],[-1.570796326794895,20,0.99,draws[0]%20]);
  assert.deepEqual([owner.field7fcb,owner.field7fcd,owner.field7fcf,owner.field7fd1,owner.field7fd3],[selected,-1,0,0,0]);
 }
});
test('Jack selector failure retains the initialized head motion and skips Shelf placement',async()=>{
 const m=await observe(20),f=jackFixture(),failure=Error('chooser');let n=0;
 f.context.random.next=()=>{if(++n===3)throw failure;return n===1?17:5;};
 assert.throws(()=>m.createOddballzJack(f.resources,f.context),e=>e===failure);
 const o=m.observed;assert.deepEqual([o.sound.nameCount,o.player.loaded,o.field7fbf,o.field7fc7,o.field7fc9,o.field7fcb,o.holder],[1,1,17,0,0,undefined,null]);
 assert.deepEqual(f.lookups,[]);
});
