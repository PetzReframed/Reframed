import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {createOddballzLollipop} from '../../web/oddballz/lollipop.js';
import {readOddballzBallzFrames} from '../../web/oddballz/ballz.js';
import * as api from '../../web/oddballz/bundle.js';
import * as physical from '../../web/oddballz/physical-owner.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzSoundSharedState} from '../../web/oddballz/sound-queue.js';

const record=data=>({size:data.length,sha256:createHash('sha256').update(data).digest('hex')});
function fixture(){
 const files={},blobs=new Map(),requests=[];
 function put(key,data,metadata={}){
  const row=record(data),file=row.sha256+'.bin';files[key]={...row,file,...metadata};blobs.set(file,data);
 }
 for(const [stem,pixel] of [['RGUN',11],['VIEW',33],['MOLE',55],['BALL',77],['FOOD',99],['MAGN',110],['JACK',120],['WIND',130],['FIRE',140],['DROP',150],['RBUL',180],['QURK',190]]){
  const flh=new Uint8Array(52),table=new DataView(flh.buffer),flm=Uint8Array.of(pixel,0,0,0);
  table.setUint32(0,101,true);table.setUint16(4,1,true);table.setUint16(6,1,true);table.setUint16(8,1,true);
  table.setUint16(16,1,true);table.setUint16(18,1,true);
  const sheet=new Uint8Array(1082),bmp=new DataView(sheet.buffer);
  sheet.set([66,77]);bmp.setUint32(2,sheet.length,true);bmp.setUint32(10,1078,true);bmp.setUint32(14,40,true);
  bmp.setUint32(18,4,true);bmp.setUint32(22,1,true);bmp.setUint16(26,1,true);bmp.setUint16(28,8,true);sheet.set(flm,1078);
  put('filmstrips/'+stem+'.flh',flh);put('filmstrips/'+stem+'.flm',sheet,{picture:record(sheet),frames:record(flm)});
 }
 const sounds=new TextEncoder().encode('Sounds root path=Sounds\none\n\n'),padded=new Uint8Array(512);padded.set(sounds);
 put('common/default_sounds',padded,{resource:record(sounds),source:{module:'common/base',type:'TXT',name:'ODDSND',path:'text/ODDSND.txt'}});
 const manifest={format:api.ODDBALLZ_BUNDLE_FORMAT,files,eggs:[],playpens:[]};
 async function open(){
  return api.openOddballzBundle({unpack:async bytes=>bytes,fetch:async url=>{
   const name=url.slice(api.ODDBALLZ_BUNDLE_ROUTE.length);requests.push(name);
   if(name==='manifest.json')return {ok:true,status:200,json:async()=>manifest};
   const bytes=blobs.get(name);return {ok:!!bytes,status:bytes?200:404,arrayBuffer:async()=>bytes.slice().buffer};
  }});
 }
 return {files,requests,open,put};
}

const retail=new URL('../../resources/oddballz/common/retail/',import.meta.url);
const readRetail=path=>new Uint8Array(readFileSync(new URL(path.endsWith('.scp')?path.slice(0,-4)+'.json':path,retail)));
function addRetailModel(f,owner,stem,read){
 for(const [key,path] of [['model','lnz/'+stem+'.lnz'],['header','animations/'+stem+'.bhd'],['scripts','scripts/'+stem+'.scp'],
  ['animation0','animations/'+stem+'0.bdt'],['animation1','animations/'+stem+'1.bdt']]){
  const raw=read(path),[name,extension]=path.split('/')[1].split('.');
  const bytes=key==='model'?new Uint8Array(Math.ceil(raw.length/512)*512):raw;
  if(key==='model')bytes.set(raw);
  f.put(owner+'/'+key,bytes,{resource:record(raw),source:{module:'common/retail',path,type:extension.toUpperCase(),name}});
 }
}

test('Snow package authenticates each required animation and accepts manifests predating Snow',async()=>{
 const old=fixture();assert.equal(Object.hasOwn(await api.loadOddballzShelfResources(await old.open()),'snow'),false);
 for(const change of ['missing','source']){
  const f=fixture();addRetailModel(f,'snow','SNOW',()=>Uint8Array.of(1));
  if(change==='missing')delete f.files['snow/animation1'];else f.files['snow/animation1'].source.name='SNOW0';
  await assert.rejects(()=>f.open().then(api.loadOddballzShelfResources),change==='missing'?/no resource snow\/animation1/:/source.*SNOW1/);
 }
});

test('Snow loads its own HAIR10 pixels in an egg-free bundle and rejects an absent picture',
 {skip:!existsSync(new URL('lnz/SNOW.lnz',retail))},async()=>{
 const f=fixture();addRetailModel(f,'snow','SNOW',readRetail);
 const palette={rgb:new Uint8Array(768),colours:{index:n=>n,lookup:new Uint8Array(32768)}};
 const bmp=new Uint8Array(1078+128*64),header=new DataView(bmp.buffer);
 bmp.set([66,77]);header.setUint32(2,bmp.length,true);header.setUint32(10,1078,true);
 header.setUint32(14,40,true);header.setUint32(18,128,true);header.setUint32(22,64,true);
 header.setUint16(26,1,true);header.setUint16(28,8,true);
 bmp.fill(15,1078);bmp[1078]=16;
 await assert.rejects(()=>f.open().then(bundle=>api.loadOddballzShelfResources(bundle,palette)),/textures\/HAIR10\.bmp/);
 f.put('textures/HAIR10.bmp',bmp,{picture:record(bmp)});
 const {snow}=await api.loadOddballzShelfResources(await f.open(),palette);
 const pixels=snow.textures(1);
 assert.equal(pixels.length,128*64);assert.equal(pixels[0],15);assert.equal(pixels[63*128],16);
 assert.equal(snow.textures(0),pixels);assert.equal(snow.textures(2),pixels);
});

test('shelf resources distinguish an old bundle from partially declared or misidentified Lollipop resources',async()=>{
 const old=fixture();assert.equal(Object.hasOwn(await api.loadOddballzShelfResources(await old.open()),'lollipop'),false);
 for(const change of ['missing','source']){
  const f=fixture();addRetailModel(f,'lollipop','LOLP',()=>Uint8Array.of(1));
  if(change==='missing')delete f.files['lollipop/animation1'];else f.files['lollipop/animation1'].source.name='LOLP0';
  await assert.rejects(()=>f.open().then(api.loadOddballzShelfResources),change==='missing'?/no resource lollipop\/animation1/:/source.*LOLP1/);
 }
});

test('retail Shelf loads both original LOLP animations and constructs the hidden model-backed type25',
 {skip:!existsSync(new URL('module.json',retail))},async()=>{
 const f=fixture();addRetailModel(f,'lollipop','LOLP',readRetail);
 const resources=await api.loadOddballzShelfResources(await f.open()),lollipop=resources.lollipop;
 const shelf=createOddballzSprite(1);
 const owner=createOddballzLollipop(resources,{retail:true,shelf,stage:{width:640,height:480},stageRoot:'ODD',
  resolveSprite:type=>{assert.equal(type,1);return shelf;},random:{next:()=>37},
  soundContext:{shared:createOddballzSoundSharedState(),readTicks:assert.fail,play:assert.fail,onOverflow:assert.fail}});
 assert.equal(owner.holder,shelf);assert.equal(owner.shown,0);assert.equal(owner.bodyMode,0);
 assert.notEqual(owner.model,lollipop.model);assert.equal(owner.library,owner.sprite.library);
 assert.equal(lollipop.header.animations.length,2);
 for(let n=0;n<2;n++)assert.equal(readOddballzBallzFrames(lollipop.animations(n),lollipop.header,n).length,lollipop.header.animations[n].count);
 assert.throws(()=>lollipop.animations(2),/no animation 2/);
});

test('a complete Lollipop catalog decodes its own padded model and keeps both BDT resources in header order',async()=>{
 const f=fixture(),header=new Uint8Array(3838),view=new DataView(header.buffer);
 for(const [offset,value] of [[0,3830],[2,14],[4,11],[6,1],[8,2],[1428,2],[1430,1],[1432,2]])view.setUint16(offset,value,true);
 const bytes={'lnz/LOLP.lnz':new TextEncoder().encode('[Default Scales]\n83\n91\n\n'),'animations/LOLP.bhd':header,
  'scripts/LOLP.scp':Uint8Array.of(30),'animations/LOLP0.bdt':Uint8Array.of(11),'animations/LOLP1.bdt':Uint8Array.of(22)};
 addRetailModel(f,'lollipop','LOLP',path=>bytes[path]);
 const {lollipop}=await api.loadOddballzShelfResources(await f.open());
 assert.deepEqual([lollipop.model.scale,lollipop.model.ballScale],[83,91]);
 assert.deepEqual(lollipop.header.animations,[{first:0,count:1},{first:1,count:1}]);
 assert.deepEqual([lollipop.scripts[0],lollipop.animations(0)[0],lollipop.animations(1)[0]],[30,11,22]);
});

test('shelf filmstrip bundle supplies verified pixels to the real Raygun, Flavor, Molecule and BigMetalBall owners',async()=>{
 const f=fixture(),resources=await api.loadOddballzShelfResources(await f.open()),strips=resources.filmstrips;
 const rayPath='\\art\\flmstrps\\RGun.flm',viewPath='\\art\\flmstrps\\View.flm';
 const molePath='\\art\\flmstrps\\Mole.flm';
 const ballPath='\\art\\flmstrps\\Ball.flm';
 const foodPath='\\art\\flmstrps\\Food.flm';
 const magnPath='\\art\\flmstrps\\Magn.flm',jackPath='\\art\\flmstrps\\Jack.flm';
 const windPath='\\art\\flmstrps\\Wind.flm',firePath='\\art\\flmstrps\\Fire.flm',dropPath='\\art\\flmstrps\\Drop.flm';
 const bulletPath='\\art\\flmstrps\\RBul.flm';
 const quarkPath='\\art\\flmstrps\\Qurk.flm';
 assert.deepEqual(new Set(strips.keys()),new Set([rayPath,viewPath,molePath,ballPath,foodPath,magnPath,jackPath,windPath,firePath,dropPath,bulletPath,quarkPath]));
 assert.equal(strips.get(quarkPath).frames[0].pixels[0],190);
 assert.equal(strips.get(bulletPath).frames[0].pixels[0],180);
 assert.equal(strips.get(magnPath).frames[0].pixels[0],110);
 assert.equal(strips.get(jackPath).frames[0].pixels[0],120);
 const shelf=createOddballzSprite(1),unused=()=>assert.fail('unexpected random, clock or playback call');
 const shared=createOddballzSoundSharedState({resetCallbackCount(){}});
 const context={shelf,retail:true,resolveSprite(type){assert.equal(type,1);return shelf;},stageRoot:'ODD',random:{next:unused},
  soundContext:{shared,readTicks:unused,play:unused,onOverflow:unused,stopBackend:unused,platform:{readMode:unused}}};
 const ray=physical.createOddballzRaygun(resources,context),view=physical.createOddballzFlavor(resources,context);
 const mole=physical.createOddballzMolecule(resources,context);
 const ball=physical.createOddballzBigMetalBall(resources,context);
 const food=physical.createOddballzSlimeFood(resources,context);
 const wind=physical.createOddballzWind(resources,context),fire=physical.createOddballzFire(resources,context),drop=physical.createOddballzDropper(resources,context);
 for(const [owner,path,pixel,option] of [[ray,rayPath,11,0],[view,viewPath,33,1],[mole,molePath,55,0],[ball,ballPath,77,0],[food,foodPath,99,1],
  [wind,windPath,130,0],[fire,firePath,140,0],[drop,dropPath,150,1]]){
  assert.equal(owner.player.strip,strips.get(path));assert.equal(owner.player.strip.frames[0].pixels[0],pixel);
  assert.equal(owner.player.option,option);assert.equal(owner.holder,shelf);
  assert.deepEqual(owner.sound.table,{root:'ODD\\Sounds\\',names:['one']});
 }
 assert.equal(new Set([ray.player.queue,view.player.queue,mole.player.queue,ball.player.queue,food.player.queue]).size,5);
});

test('older bundles open without ODDSND but explicit shelf construction resources require it',async()=>{
 const f=fixture();delete f.files['common/default_sounds'];
 const bundle=await f.open();await assert.rejects(()=>api.loadOddballzShelfResources(bundle),/ODDSND/i);
});

test('shelf resources reject a common sound table from another source',async()=>{
 const f=fixture();f.files['common/default_sounds'].source.module='common/retail';
 await assert.rejects(()=>f.open().then(api.loadOddballzShelfResources),/source/i);
});

test('shelf filmstrip bundle checks all declared pairs before any asset fetch',async()=>{
 for(const missing of ['all',...['RGUN','VIEW','MOLE','BALL','FOOD','MAGN','JACK','WIND','FIRE','DROP','RBUL','QURK'].flatMap(stem=>[stem+'.flh',stem+'.flm']),'picture and frames','frames']){
  const f=fixture();
  if(missing==='all')for(const key of Object.keys(f.files))delete f.files[key];
  else if(missing==='picture and frames'){delete f.files['filmstrips/VIEW.flm'].frames;delete f.files['filmstrips/VIEW.flm'].picture;}
  else if(missing==='frames')delete f.files['filmstrips/VIEW.flm'].frames;
  else delete f.files['filmstrips/'+missing];
  const bundle=await f.open();assert.deepEqual(f.requests,['manifest.json']);
  await assert.rejects(()=>api.loadOddballzShelfFilmstrips(bundle),error=>error.name==='Error'&&/filmstrip/i.test(error.message));
  assert.deepEqual(f.requests,['manifest.json'],missing);
 }
});

test('earlier shelf bundles with three base strips or with the additional retail Ball open',async()=>{
 for(const hasBall of [false,true]){
  const f=fixture();
  for(const kind of ['flh','flm']){
   for(const stem of ['FOOD','MAGN','JACK','WIND','FIRE','DROP','RBUL','QURK'])delete f.files['filmstrips/'+stem+'.'+kind];
   if(!hasBall)delete f.files['filmstrips/BALL.'+kind];
  }
  const {filmstrips}=await api.loadOddballzShelfResources(await f.open());
  assert.equal(filmstrips.size,hasBall?4:3);
  assert.equal(filmstrips.has('\\art\\flmstrps\\Ball.flm'),hasBall);
 }
});

test('shelf filmstrip bundle propagates a reconstructed VIEW frame hash failure',async()=>{
 const f=fixture();f.files['filmstrips/VIEW.flm'].frames.sha256='0'.repeat(64);
 const bundle=await f.open();
 await assert.rejects(()=>api.loadOddballzShelfFilmstrips(bundle),/VIEW.*frames.*not the file/);
});
