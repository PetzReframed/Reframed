//Small original-shaped byte inputs; no original assets, rendering or game scripts.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {checkOddballzManifest,loadOddballzCreature,loadOddballzHatching,ODDBALLZ_BUNDLE_FORMAT} from '../../web/oddballz/bundle.js';
import {openStockOddballzPictures} from './oddballz-stock-pictures-fixture.mjs';
import {readOddballzPalette,oddballzColourLookup} from '../../web/oddballz/art.js';
import {readOddballzTexture} from '../../web/oddballz/texture.js';
const hash=b=>createHash('sha256').update(b).digest('hex');
const text=s=>new TextEncoder().encode(s);
function fixture(){
 const manifest={format:ODDBALLZ_BUNDLE_FORMAT,files:{},eggs:[{code:'WA',name:'Walret',tray:1,slot:1,sourceModule:'EGGZ/MixedFolder/OtherName.ODD'}],downloads:[],playpens:[],
  creature:{code:'WA',name:'Walret',animation:0,frame:0,textures:[]},
  hatchable:[{code:'WA',name:'Walret',textures:[],littleOne:{name:'KiD.lNz',file:'creatures/WA/little_one'}}]},data=new Map(),calls=[];
 function put(key,raw,{padded=false,source}={}){
  const bytes=padded?new Uint8Array(Math.ceil(raw.length/512)*512):raw.slice();if(padded)bytes.set(raw);
  const digest=hash(bytes);manifest.files[key]={size:bytes.length,sha256:digest,file:digest+'.bin',resource:{size:raw.length,sha256:hash(raw)}};
  if(source)manifest.files[key].source=source;data.set(key,bytes);
 }
 const source=name=>({module:'eggs/WA/odd',type:'LNZ',name,path:`lnz/${name}.lnz`});
 put('creature/master',text('[Extra Sounds]\n17\n\n'),{padded:true});
 put('creatures/WA/lnz',text('[Little one]\nKiD.lNz\n\n[Extra Sounds]\n31\n\n'),{padded:true,source:source('WA')});
 put('creatures/WA/little_one',text('[Default Linez File]\n\\ptzfiles\\odd\\master.lnz\n\n'),{padded:true,source:source('KID')});
 put('creatures/WA/scripts',text('not executed'));
 const header=new Uint8Array(3834),v=new DataView(header.buffer);
 for(const [at,value]of [[0,3830],[2,14],[4,11],[6,1],[8,1],[28,10],[1428,1],[1430,1]])v.setUint16(at,value,true);
 put('creature/header',header);put('creature/animations',Uint8Array.of(7));manifest.files['creature/animations'].parts=[{size:1,sha256:hash(Uint8Array.of(7))}];
 const bundle={manifest,async file(key){calls.push(key);assert.ok(data.has(key),`unexpected resource ${key}`);return data.get(key);}};
 return{manifest,data,calls,bundle,put};
}

test('retail Startup Screens resolve the authored page order and five original DIBs only on page visits',{skip:!existsSync(new URL('../../resources/oddballz/index.json',import.meta.url))},async()=>{
 const {loadOddballzStartupScreens}=await import('../../web/oddballz/bundle.js');
 const root=new URL('../../resources/oddballz/',import.meta.url),read=path=>readFileSync(new URL(path,root));
 const pictures=await openStockOddballzPictures(),folder='startup/retail',files={},reads=[];
 const table=JSON.parse(read(folder+'/strings.json')),entries=JSON.parse(read(folder+'/module.json')).entries;
 const strings=Buffer.concat(Array.from({length:16},(_,i)=>{
  const data=Buffer.from(table[992+i]??'','latin1');return Buffer.concat([Buffer.from([data.length]),data]);
 }));
 for(const entry of entries){
  const key=folder+'/'+(entry.type===6?'strings/63':entry.name===2005?'order':'dialogs/'+entry.name);
  files[key]={size:entry.size,resource:{size:entry.size,sha256:entry.sha256},source:{module:folder,type:entry.type,name:entry.name,path:entry.file,size:entry.size,sha256:entry.sha256}};
 }
 const program=JSON.parse(read('program/module.json')).entries;
 for(const id of [2000,2100,2200,2300,2301]){
  const e=program.find(e=>e.type===2&&e.name===id);
  files[folder+'/art/'+id]={source:{module:'program',type:2,name:id,path:e.file,size:e.size,sha256:e.sha256}};
 }
 const bundle={manifest:{stageContents:1,files},async file(key){
  reads.push(key);const src=files[key].source;
  return src.type===6?strings:src.type===2?pictures.moduleBitmap('program',src.name):read(src.module+'/'+src.path);
 }};
 const book=await loadOddballzStartupScreens(bundle);
 assert.deepEqual(reads,[folder+'/strings/63']);assert.deepEqual(book.pages,[2001,2002,2003,2004,2005]);
 assert.deepEqual([book.exit,book.done],['Exit','Done']);
 for(const [i,pageId] of book.pages.entries()){
  const {template,pictures:art}=await book.page(pageId),ids=[[2000],[2100],[2200],[2300,2301],[]][i];
  assert.deepEqual([...art.keys()],ids.map((_,index)=>6000+index));
  for(const [index,id] of ids.entries()){
   assert.equal(hash(art.get(6000+index).subarray(14)),program.find(row=>row.name===id&&row.type===2).sha256);
  }
  assert.equal(template.caption,['Welcome to Oddballz','Oddballz Characters','Oddballz Toys','Catz and Dogz','How To Order'][i]);
 }
 files[folder+'/art/2301'].source.sha256='0'.repeat(64);
 await assert.rejects(()=>book.page(2004),/Invalid original startup artwork 2301/);
});
test('retail Egg Info introductory cards decode the two original program DIBs on their respective page visits',{
 skip:!existsSync(new URL('../../resources/oddballz/index.json',import.meta.url))
},async()=>{
 const {loadOddballzEggInfo}=await import('../../web/oddballz/bundle.js');
 const {manifest,put,bundle}=fixture();
 Object.assign(manifest,{stageContents:1,eggInfo:1,eggs:[]});
 for(const block of [441,442,444,445,447,582])
  put('egg-info/strings/'+block,new Uint8Array(16),{source:{module:'program',type:6,name:block,path:'strings.json'}});
 for(const stem of ['ODDBALLZ','HOW2CLCT'])for(const ext of ['inf','def'])
  put('egg-info/common/'+stem+'/'+ext,text(stem),{source:{module:'common/base',type:ext.toUpperCase(),name:stem,path:'text/'+stem+'.'+ext}});
 const rows=JSON.parse(readFileSync(new URL('../../resources/oddballz/program/module.json',import.meta.url))).entries;
 const pictures=await openStockOddballzPictures(),reads=[];
 const expected=[
  ['welcome',2000,146,99,15716,'3d751c90461db3121f331374473fd5cf93b8b405b8359bd86bdf92b81f4d051c'],
  ['collection',56,80,120,10664,'340ba5936afc3bb8b91133eadbb7b1f32a3384c3f3805e687484971baff34d41']
 ];
 for(const [,id] of expected){
  const row=rows.find(row=>row.type===2&&row.name===id);
  manifest.files['egg-info/art/'+id]={source:{module:'program',type:2,name:id,path:row.file,size:row.size,sha256:row.sha256}};
 }
 const book=await loadOddballzEggInfo({manifest,file(key){
  if(!key.startsWith('egg-info/art/'))return bundle.file(key);
  const id=manifest.files[key].source.name;reads.push(id);return pictures.moduleBitmap('program',id);
 }});
 assert.deepEqual(reads,[]);
 for(const [page,id,width,height,size,digest] of expected){
  const bmp=Buffer.from(await book[page].picture());
  assert.equal(reads.at(-1),id);
  assert.deepEqual([bmp.readInt32LE(18),bmp.readInt32LE(22),bmp.length-14,hash(bmp.subarray(14))],[width,height,size,digest]);
 }
 assert.deepEqual(reads,[2000,56]);
});
const scene={rgb:new Uint8Array(768),colours:{index:i=>i,lookup:new Uint8Array(32768)}};

test('advertised Jester loads only its original common portrait model and textures on page demand',{
 skip:!existsSync(new URL('../../resources/oddballz/index.json',import.meta.url))
},async()=>{
 const {loadOddballzEggInfo}=await import('../../web/oddballz/bundle.js');
 const {manifest,put,bundle,calls}=fixture();
 Object.assign(manifest,{stageContents:1,eggInfo:1,eggs:[]});
 for(const block of [441,442,444,445,447,582])
  put('egg-info/strings/'+block,new Uint8Array(16),{source:{module:'program',type:6,name:block,path:'strings.json'}});
 const common='common/base',root='egg-info/portraits/common/',modelKey=root+'JE/lnz';
 const read=path=>readFileSync(new URL('../../resources/oddballz/'+common+'/'+path,import.meta.url));
 for(const stem of ['ODDBALLZ','HOW2CLCT'])for(const ext of ['inf','def'])
  put('egg-info/common/'+stem+'/'+ext,text(stem),{source:{module:common,type:ext.toUpperCase(),name:stem,path:'text/'+stem+'.'+ext}});
 put('egg-info/entries/JE/tag',read('text/JE.tag'),{source:{module:common,type:'TAG',name:'JE',path:'text/JE.tag'}});
 const old=await loadOddballzEggInfo(bundle);assert.equal(old.entries[0].loadPortraitSource,undefined);
 put('creature/master',read('lnz/MASTER.lnz'),{padded:true});
 put(modelKey,read('lnz/JE.lnz'),{padded:true,source:{module:common,type:'LNZ',name:'JE',path:'lnz/JE.lnz'}});
 const art=await openStockOddballzPictures(),rgb=readOddballzPalette(read('text/PAL.out')),colours=oddballzColourLookup(rgb);
 const expected=new Map();
 for(const stem of ['HAIR10','BLUPURP']){
  const bmp=art.moduleBitmap(common,stem),key=root+'textures/'+stem;
  put(key,bmp,{source:{module:common,type:'BMP',name:stem,path:'bitmaps/'+stem+'.jxl'}});
  manifest.files[key].picture={size:bmp.length,sha256:hash(bmp)};
  expected.set(stem,readOddballzTexture(bmp,rgb,colours));
 }
 calls.length=0;
 const book=await loadOddballzEggInfo(bundle),entry=book.entries[0];
 assert.equal(entry.collected,false);assert.equal(await entry.loadPortraitSource({rgb,colours},AbortSignal.abort()),null);
 assert.ok(calls.every(key=>!key.startsWith(root)&&key!=='creature/master'));
 const source=await entry.loadPortraitSource({rgb,colours});
 assert.deepEqual(calls.filter(key=>key.startsWith(root)),[modelKey,root+'textures/HAIR10',root+'textures/BLUPURP']);
 assert.equal(source.model.getInfo.first,2416);assert.equal(source.model.getInfo.count,20);
 for(const [slot,texture] of source.model.textureList.entries()){
  if(!texture.name)continue;
  const stem=texture.name.split('\\').pop().split('.')[0].toUpperCase();
  assert.deepEqual(source.textures(slot),expected.get(stem));
 }
 manifest.files[root+'textures/HAIR10'].source.module='eggs/JESTER/odd';
 await assert.rejects(entry.loadPortraitSource({rgb,colours}),/resource source/);
 assert.equal(book.entries[0].name,entry.name);assert.deepEqual(manifest.eggs,[]);
});

for(const spec of [
 {name:'Walret',code:'WA',dir:'WALRET',folder:'common/base',clip:97,offset:10,first:2416,count:20,
  scale:100,pan:40,head:[-30,0,-10],lid:30,tilt:10,sha:'c057dffd0bd148c8118c9986f08ce8991bd6fbbd7fa10100d38821ca7228cd8e'},
 {name:'Jester',code:'JE',dir:'JESTER',folder:'eggs/JESTER/odd',clip:10,offset:0,first:403,count:22,
  scale:90,pan:-50,head:[25,-6,-9],lid:0,tilt:0,sha:'db23912fdb54653008de587daf26e1f5791ce1776a58c8d1b6c71696cf098150'}
])test('retail Egg Info poses use the adult '+spec.name+' and its original clip without changing the living Cat',{
 skip:!existsSync(new URL('../../resources/oddballz/index.json',import.meta.url))
},async()=>{
 const {createOddballzEggInfo}=await import('../../web/oddballz/egg-info.js');
 const {readOddballzLnzModel}=await import('../../web/oddballz/lnz.js');
 const {createOddballzBallz,readOddballzBallzHeader,readOddballzBallzFrames,poseOddballzFrame,realizeOddballzMaterials}=await import('../../web/oddballz/ballz.js');
 const {shapeOddballzFrames}=await import('../../web/oddballz/shape.js');
 const root=new URL('../../resources/oddballz/',import.meta.url),read=path=>readFileSync(new URL(path,root));
 const model=readOddballzLnzModel(read('eggs/'+spec.dir+'/odd/lnz/'+spec.code+'.lnz'),readOddballzLnzModel(read('common/base/lnz/MASTER.lnz')));
 const expectedModel=structuredClone(model),header=readOddballzBallzHeader(read(spec.folder+'/animations/ODD.bhd'));
 const bytes=read(spec.folder+'/animations/ODD'+spec.clip+'.bdt'),calls=[];
 assert.equal(hash(bytes),spec.sha);
 const library={header,animations(n){calls.push(n);assert.equal(n,spec.clip);return bytes;}};
 const entry={code:spec.code,name:spec.name,tray:1,slot:1,collected:true,description:'',defaultNotes:''};
 const source={parents:{primary:model,secondary:{}},model:{}};
 const scene={creatures:new Map([[spec.code,source]])};
 // Walret uses the playpen's common library. Jester overrides it beside the LNZ.
 Object.assign(spec.code==='JE'?source:scene,library);
 const world={scene,cat:{sliders:[]}},intro={defaultNotes:'',description:''};
 const book=createOddballzEggInfo(world,{entries:[entry],welcome:intro,collection:intro,strings:new Map(),trayCount:2},null);
 assert.equal(book.page.portrait,undefined);book.move(1);
 const portrait=book.page.portrait();
 assert.deepEqual(calls,[]);
 assert.deepEqual([portrait.first,portrait.count,portrait.center,portrait.state.scale,portrait.state.ballScale,portrait.state.pan,portrait.state.head],
  [spec.first,spec.count,1,spec.scale,spec.scale,spec.pan,spec.head]);
 assert.deepEqual([portrait.draw.eyelids,portrait.draw.eyelidTilts],[[spec.lid,spec.lid],[spec.tilt,spec.tilt]]);
 const ballz=createOddballzBallz(header,expectedModel),frames=readOddballzBallzFrames(bytes,header,spec.clip);
 shapeOddballzFrames(frames,ballz,expectedModel);
 const state={scale:spec.scale,axes:{x:0,y:0,z:0},ballScale:spec.scale,pan:spec.pan,head:spec.head,tilt:0,roll:0};
 for(const i of [0,16,spec.count-1]){
  const p=poseOddballzFrame(frames[spec.offset+i],ballz,expectedModel,state);
  assert.deepEqual(portrait.pose(i),p);
 }
 assert.deepEqual(calls,[spec.clip]);
 assert.throws(()=>portrait.pose(spec.count),/portrait frame/);
 const {drawOddballzBallzFrame,createOddballzDrawState}=await import('../../web/oddballz/draw.js');
 const {createOddballzSpanTables,createOddballzRandom}=await import('../../web/oddballz/raster.js');
 const rgb=readOddballzPalette(read('common/base/text/PAL.out')),colours=oddballzColourLookup(rgb);
 const tables=createOddballzSpanTables(),art=await openStockOddballzPictures(),images=new Map();
 const localRows=JSON.parse(read('eggs/'+spec.dir+'/odd/module.json')).entries;
 source.textures=slot=>{
  const stem=model.textureList[slot].name.split('\\').pop().split('.')[0].toUpperCase();
  if(!images.has(stem)){
   const bmp=localRows.some(row=>row.type==='BMP'&&row.name===stem)?art.moduleBitmap('eggs/'+spec.dir+'/odd',stem):art.bitmap('art/textures/'+stem+'.BMP');
   images.set(stem,readOddballzTexture(bmp,rgb,colours));
  }
  return images.get(stem);
 };
 scene.drawing={tables,index:colours.index,textures:source.textures};
 const liveRandom=world.random=createOddballzRandom(518),initial=liveRandom.state;
 // COLORREF 0x00bbggrr. Choose three distinct channel nibbles, so indexing
 // COLOR_BTNFACE as a palette entry or reading it as RGB would be detectable.
 const capture={width:177,height:175,buttonFace:0xa26d34,colours,randomState:initial};
 const sequence=portrait.indexedFrames(capture),background=colours.lookup[0xa63];
 const referenceState=createOddballzDrawState(createOddballzRandom(initial));referenceState.eyelidMemory={angle:0};
 realizeOddballzMaterials(ballz,expectedModel,scene.drawing);
 let previous;
 for(let i=0;i<2;i++){
  const actual=sequence.next().value;
  const p=poseOddballzFrame(frames[spec.offset+i],ballz,expectedModel,state);
  // 37c0..392f centres the model RECT in the actual control (88,87);
  // 9c8b then pads the DIB on the right, without moving the model.
  const {left,right,top,bottom}=p.bounds;
  const point={x:88-Math.trunc((left+right)/2)+left,y:87-Math.trunc((top+bottom)/2)+top};
  const reference={width:180,height:175,pixels:new Uint8Array(180*175).fill(background)};
  drawOddballzBallzFrame(reference,scene.drawing,{pose:p,model:expectedModel,ballz,drawState:referenceState,point,
   state:{eyelids:[spec.lid,spec.lid],eyelidTilts:[spec.tilt,spec.tilt]}});
  assert.ok(new Set(reference.pixels).size>4,'the original painted coat was drawn');
  assert.equal(actual.pixels[0],background);
  assert.deepEqual(actual,reference);
  if(previous)assert.notEqual(actual.pixels.buffer,previous.pixels.buffer);
  previous=actual;
 }
 scene.rgb=rgb;scene.colours=colours;world.whiskerPhase=17;world.lightsOn=true;
 assert.equal(await book.page.portraitDisplay(AbortSignal.abort()),null);
 const display=await book.page.portraitDisplay();
 assert.deepEqual([display.width,display.height,display.frames.length],[177,175,spec.count]);
 assert.equal(display.palette,rgb);
 const expectedFrames=portrait.indexedFrames({...capture,buttonFace:0xc8d0d4,whiskerPhase:17});
 for(const frame of display.frames){
  const expected=expectedFrames.next().value;
  assert.equal(frame.width,180);
  assert.deepEqual(frame.pixels,expected.pixels);
 }
 assert.equal(liveRandom.state,initial);
 assert.equal(world.whiskerPhase,17);
 assert.deepEqual(world.cat,{sliders:[]});
 assert.deepEqual(model,readOddballzLnzModel(read('eggs/'+spec.dir+'/odd/lnz/'+spec.code+'.lnz'),readOddballzLnzModel(read('common/base/lnz/MASTER.lnz'))));
});

for(const loadScene of [loadOddballzHatching,loadOddballzCreature]){
 test(loadScene.name+' checks a bounded group of animation hashes at once and retains clip order',async t=>{
  const f=fixture(),count=11;
  const header=new Uint8Array(3830+4*count);
  header.set(f.data.get('creature/header'));
  const view=new DataView(header.buffer);
  view.setUint16(8,count,true);view.setUint16(1428,count,true);
  for(let i=0;i<count;i++)view.setUint16(1430+2*i,i+1,true);
  f.put('creature/header',header);
  f.put('creature/lnz',f.data.get('creatures/WA/lnz'));
  f.put('creature/scripts',f.data.get('creatures/WA/scripts'));
  const clips=Array.from({length:count},(_,i)=>Uint8Array.of(i,255-i));
  f.put('creature/animations',Uint8Array.from(clips.flatMap(bytes=>[...bytes])));
  const set=f.data.get('creature/animations');
  const records=f.manifest.files['creature/animations'].parts=clips.map(bytes=>({size:bytes.length,sha256:hash(bytes)}));
  const crypto=globalThis.crypto.subtle,digest=crypto.digest.bind(crypto);
  let active=0,peak=0;
  const issued=[];
  t.mock.method(crypto,'digest',async(algorithm,bytes)=>{
   if(bytes.buffer!==set.buffer)return digest(algorithm,bytes);
   issued.push(bytes[0]);active++;peak=Math.max(peak,active);
   try{await new Promise(resolve=>setImmediate(resolve));return await digest(algorithm,bytes);}
   finally{active--;}
  });
  const loaded=await loadScene(f.bundle,scene);
  for(let i=0;i<count;i++)assert.deepEqual(loaded.animations(i),clips[i]);
  assert.ok(peak>1&&peak<=4,'simultaneous per-animation checks: '+peak);
  issued.length=0;
  for(const index of [5,6])records[index].sha256='0'.repeat(64);
  await assert.rejects(loadScene(f.bundle,scene),/animation 5 is not the resource its manifest names/);
  assert.equal(active,0,'all issued digests settled before reporting the bad clip');
  assert.deepEqual(issued,[0,1,2,3,4,5,6,7],'no later group is started after corruption');
 });
}

test('sourceModule preserves exact original path case and old manifest metadata remains optional',()=>{
 const {manifest}=fixture();assert.equal(checkOddballzManifest(manifest),manifest);
 assert.equal(manifest.eggs[0].sourceModule,'EGGZ/MixedFolder/OtherName.ODD');
 delete manifest.eggs[0].sourceModule;delete manifest.hatchable[0].littleOne;
 assert.equal(checkOddballzManifest(manifest),manifest);assert.equal(Object.hasOwn(manifest.eggs[0],'sourceModule'),false);
});

test('present sourceModule metadata rejects traversal, backslashes, absolute paths and nonODD sources in either catalog',()=>{
 for(const collection of ['eggs','downloads'])for(const path of [null,'','../X.ODD','EGGZ/../X.ODD','EGGZ\\X.ODD','/EGGZ/X.ODD','C:/EGGZ/X.ODD','EGGZ/X.ODX','EGGZ//X.ODD']){
  const {manifest}=fixture();manifest[collection]=[{...manifest.eggs[0],sourceModule:path}];
  assert.throws(()=>checkOddballzManifest(manifest),/manifest is not valid/,`${collection}:${path}`);
 }
});

test('present littleOne metadata must name the exact linked item and a supported original filename',()=>{
 for(const littleOne of [null,{}, {name:'KiD.lNz',file:'../little_one'}, {name:'',file:'creatures/WA/little_one'},
  {name:'../KiD.lnz',file:'creatures/WA/little_one'},{name:'KiD.lnz',file:'creatures/OTHER/little_one'}]){
  const {manifest}=fixture();manifest.hatchable[0].littleOne=littleOne;
  assert.throws(()=>checkOddballzManifest(manifest),/manifest is not valid/);
 }
});

test('hatching consumes the startup clock seed in the fuzz tables before gameplay',async()=>{
 const {oddballzStartupSeed}=await import('../../web/oddballz/raster.js');
 for(const [ms,seed] of [[0,0],[16.999,0],[17,1],[34,2],[65536*17+51,3],[2**32+68,4]]){
  assert.equal(oddballzStartupSeed(ms),seed);
 }
 const seed=oddballzStartupSeed(17*548);
 const first=await loadOddballzHatching(fixture().bundle,scene,seed);
 const replay=await loadOddballzHatching(fixture().bundle,scene,seed);
 const reference=await loadOddballzHatching(fixture().bundle,scene);
 let state=seed;
 for(let i=0;i<65024;i++)state=(Math.imul(state,0x015a4e35)+1)>>>0;
 assert.equal(first.randomState,state);assert.equal(replay.randomState,state);
 assert.deepEqual(replay.drawing.tables.starts,first.drawing.tables.starts);
 assert.notDeepEqual(reference.drawing.tables.starts[7],first.drawing.tables.starts[7]);
 assert.notEqual(reference.randomState,state);
});

test('hatching exposes separately parsed raw parents with independent MASTER inheritance and no fabricated oldbundle parent',async()=>{
 const f=fixture(),loaded=await loadOddballzHatching(f.bundle,scene),entry=loaded.creatures.get('WA');
 assert.ok(entry.parents,'linked resource must expose its two raw owners');
 assert.equal(entry.model,entry.parents.primary);assert.notEqual(entry.parents.primary,entry.parents.secondary);
 assert.equal(entry.parents.primary.littleOne,'KiD.lNz');assert.equal(entry.parents.primary.extraSounds,31);assert.equal(entry.parents.secondary.extraSounds,17);
 assert.notEqual(entry.parents.primary.colours,entry.parents.secondary.colours);
 assert.equal(f.calls.filter(key=>key==='creatures/WA/little_one').length,1);
 const old=fixture();delete old.manifest.hatchable[0].littleOne;
 const legacy=(await loadOddballzHatching(old.bundle,scene)).creatures.get('WA');
 assert.equal(Object.hasOwn(legacy,'parents'),false);assert.equal(legacy.model.extraSounds,31);
 assert.equal(old.calls.includes('creatures/WA/little_one'),false);
});

test('hatching decodes the shared MASTER text once and keeps both parent models independent',async t=>{
 const f=fixture();
 // The marker is an ignored comment byte present once in the shared source.
 const marker=0xfc,master=Uint8Array.of(59,marker,10,...text('[Extra Sounds]\n17\n\n'));
 f.put('creature/master',master,{padded:true});
 const fromCharCode=String.fromCharCode;let markerReads=0;
 t.mock.method(String,'fromCharCode',function(...codes){
  for(const code of codes)if(code===marker)markerReads++;
  return fromCharCode(...codes);
 });
 const {creatures}=await loadOddballzHatching(f.bundle,scene),{primary,secondary}=creatures.get('WA').parents;
 assert.deepEqual([primary.extraSounds,secondary.extraSounds],[31,17]);
 const inherited=secondary.defaultFactors[0][0];
 primary.defaultFactors[0][0]=inherited+1;
 assert.equal(secondary.defaultFactors[0][0],inherited);
 assert.equal(markerReads,1);
});

test('Flavorizer catalogue shares one decoded bitmap with shelf previews and saved paint restoration',async()=>{
 const f=fixture(),key='textures/PURP.bmp';
 const bitmap=new Uint8Array(1078+8192),v=new DataView(bitmap.buffer);
 v.setUint16(0,0x4d42,true);v.setUint32(2,bitmap.length,true);v.setUint32(10,1078,true);
 v.setUint32(14,40,true);v.setInt32(18,128,true);v.setInt32(22,64,true);
 v.setUint16(26,1,true);v.setUint16(28,8,true);bitmap.fill(67,1078);
 f.data.set(key,bitmap);f.manifest.files[key]={picture:{size:bitmap.length,sha256:hash(bitmap)}};
 f.manifest.paintPatterns=['PURP'];f.manifest.hatchable[0].textures=['PURP'];
 const host={...scene,colours:{...scene.colours}},loaded=await loadOddballzHatching(f.bundle,host);
 const [pattern]=loaded.paintPatterns;
 assert.equal(pattern.name,'\\art\\textures\\PURP.BMP');assert.equal(pattern.pixels.length,8192);
 assert.equal(pattern.pixels[0],67);
 assert.equal(loaded.drawing.paintPatterns,loaded.paintPatterns);
 assert.equal(host.colours.patterns[0].pixels,pattern.pixels);
 assert.deepEqual(f.calls.filter(name=>name===key),[key]);
 // A global bitmap can also be stored directly in a content-addressed file.
 f.put(key,bitmap);
 const direct=await loadOddballzHatching(f.bundle,host);
 assert.deepEqual(direct.paintPatterns[0].pixels,pattern.pixels);
});

test('linked parent rejects source identity, original hash, padding and primary-token mismatches',async()=>{
 const damage=[
  f=>{f.manifest.files['creatures/WA/little_one'].source.module='eggs/OTHER/odd';},
  f=>{f.manifest.files['creatures/WA/little_one'].source.type='TXT';},
  f=>{f.manifest.files['creatures/WA/little_one'].source.name='OTHER';},
  f=>{f.manifest.files['creatures/WA/little_one'].source.path='lnz/OTHER.lnz';},
  f=>{f.data.get('creatures/WA/little_one')[0]^=1;},
  f=>{f.data.get('creatures/WA/little_one')[511]=1;},
  f=>{f.manifest.hatchable[0].littleOne.name='Other.lnz';},
 ];
 for(const mutate of damage){const f=fixture();mutate(f);await assert.rejects(()=>loadOddballzHatching(f.bundle,scene),error=>error.name==='Error'&&/parent|resource|Little|little|source/i.test(error.message));}
});

const tree=new URL('../../resources/oddballz/',import.meta.url);
test('Jester loads the selected original header and three local clips alongside inherited common clips',{skip:!existsSync(new URL('index.json',tree))},async()=>{
 const f=fixture(),read=path=>readFileSync(new URL(path,tree)),module='eggs/JESTER/odd';
 f.manifest.eggs.push({code:'JE',name:'Jester',tray:1,slot:5,sourceModule:'EGGZ/JESTER/JESTER.ODD'});
 const h={code:'JE',name:'Jester',textures:[],animationOverrides:{header:'creatures/JE/header',clips:{}}};
 f.manifest.hatchable.push(h);
 f.put('creatures/JE/lnz',text('[Extra Sounds]\n1\n'));f.put('creatures/JE/scripts',text('unused'));
 f.put('creature/header',read('common/base/animations/ODD.bhd'));
 // Only the inherited clip exercised by this loader test needs its original payload.
 const common=Array.from({length:340},(_,n)=>n===11?read('common/base/animations/ODD11.bdt'):Uint8Array.of(7));
 f.put('creature/animations',Buffer.concat(common));f.manifest.files['creature/animations'].parts=common.map(b=>({size:b.length,sha256:hash(b)}));
 const put=(key,type,name,path)=>f.put(key,read(module+'/'+path),{source:{module,type,name,path}});
 put(h.animationOverrides.header,'BHD','ODD','animations/ODD.bhd');
 for(const n of [10,339,340]){
  const key=h.animationOverrides.clips[n]='creatures/JE/animations/'+n;
  put(key,'BDT','ODD'+n,'animations/ODD'+n+'.bdt');
 }
 const loaded=await loadOddballzHatching(f.bundle,scene),je=loaded.creatures.get('JE');
 assert.deepEqual([loaded.header.frames,je.header.frames,je.header.animations[339].count,je.header.animations[340].count],[11158,11242,77,0]);
 for(const n of [10,339,340])assert.equal(hash(je.animations(n)),hash(read(module+'/animations/ODD'+n+'.bdt')));
 assert.equal(je.animations(11)===loaded.animations(11),true);assert.equal(hash(je.animations(11)),hash(common[11]));
 assert.equal(loaded.creatures.get('WA').header,undefined);
 assert.throws(()=>je.animations(341),/no animation 341/);
 const clip=h.animationOverrides.clips[339];
 delete h.animationOverrides.clips[339];
 await assert.rejects(loadOddballzHatching(f.bundle,scene),/shared animation 339/);
 h.animationOverrides.clips[339]=clip;
 f.manifest.files[h.animationOverrides.clips[10]].source.module='common/base';
 await assert.rejects(loadOddballzHatching(f.bundle,scene),/resource source/);
});
test('two installed eggs can resolve the same texture basename to distinct module pixels',async()=>{
 const {manifest,bundle,put,calls}=fixture();
 for(const [code,pixel,slot] of [['DA',67,12],['PF',88,11]]){
  const folder=code==='DA'?'102':'SKORCH',key='creatures/'+code,file=key+'/textures/MARK';
  manifest.eggs.push({code,name:folder,tray:1,slot,sourceModule:'EGGZ/'+folder+'/'+folder+'.ODD'});
  manifest.hatchable.push({code,name:folder,textures:['MARK'],textureOverrides:{MARK:file}});
  put(key+'/lnz',text('[Texture List]\n\\art\\textures\\mark.bmp  1\n\n'),{padded:true});put(key+'/scripts',text('unused'));
  const bmp=new Uint8Array(1078+8192),v=new DataView(bmp.buffer);
  v.setUint16(0,0x4d42,true);v.setUint32(2,bmp.length,true);v.setUint32(10,1078,true);v.setUint32(14,40,true);
  v.setInt32(18,128,true);v.setInt32(22,64,true);v.setUint16(26,1,true);v.setUint16(28,8,true);bmp.fill(pixel,1078);
  put(file,bmp,{source:{module:'eggs/'+folder+'/odd',type:'BMP',name:'MARK',path:'bitmaps/MARK.jxl'}});
  manifest.files[file].picture={size:bmp.length,sha256:hash(bmp)};
 }
 const {creatures}=await loadOddballzHatching(bundle,scene);
 assert.equal(creatures.get('DA').textures(0)[0],67);assert.equal(creatures.get('PF').textures(0)[0],88);
 assert.equal(creatures.get('DA').textures(0)===creatures.get('PF').textures(0),false);
 assert.ok(!calls.includes('textures/MARK.bmp'));
 manifest.hatchable.at(-1).textureOverrides.MARK='creatures/DA/textures/MARK';
 assert.throws(()=>checkOddballzManifest(manifest),/manifest is not valid/);
});

test('102 and Skorch load both authored parents and their own module bitmap records', {skip:!existsSync(new URL('index.json',tree))},async()=>{
 const {manifest,bundle,put,calls,data}=fixture(),pictures=await openStockOddballzPictures();
 const read=path=>readFileSync(new URL(path,tree));
 const rgb=readOddballzPalette(read('common/base/text/PAL.out')),colours=oddballzColourLookup(rgb);
 const expected=new Map();
 for(const [code,folder,stems] of [['DA','102',['DALMAT1','DALMAT2','DALMAT4']],['PF','SKORCH',['SNAKE1','A3','LAVA','FEATHERS']]]){
  const module='eggs/'+folder+'/odd',key='creatures/'+code,little=code+'_SMALL';
  manifest.eggs.push({code,name:folder,tray:1,slot:code==='DA'?12:11,sourceModule:'EGGZ/'+folder+'/'+folder+'.ODD'});
  const h={code,name:folder,textures:stems,textureOverrides:{},littleOne:{file:key+'/little_one',name:code==='PF'?'PF_small.lnz':'da_small.lnz'}};
  manifest.hatchable.push(h);
  for(const [name,suffix] of [[code,'/lnz'],[little,'/little_one']]){
   const path='lnz/'+name+'.lnz';put(key+suffix,read(module+'/'+path),{padded:true,source:{module,type:'LNZ',name,path}});
  }
  put(key+'/scripts',read(module+'/scripts/'+code+'.scp'));
  for(const stem of stems){
   const file=key+'/textures/'+stem,bmp=pictures.moduleBitmap(module,stem);
   put(file,bmp,{source:{module,type:'BMP',name:stem,path:'bitmaps/'+stem+'.jxl'}});
   manifest.files[file].picture={size:bmp.length,sha256:hash(bmp)};
   h.textureOverrides[stem]=file;expected.set(file,readOddballzTexture(bmp,rgb,colours));
  }
 }
 const names=JSON.parse(read('program/strings.json'));
 for(let block=576;block<=579;block++){
  const raw=[];
  for(let i=0;i<16;i++){
   const bytes=Buffer.from(names[(block-1)*16+i]??'','latin1');raw.push(bytes.length,...bytes);
  }
  put('transforms/names/'+block,Uint8Array.from(raw),{source:{module:'program',type:6,name:block,path:'strings.json'}});
 }
 const module='eggs/102/odd',form='transforms/DA/odd/FUTURE10';
 put(form,read(module+'/lnz/FUTURE10.lnz'),{padded:true,source:{module,type:'LNZ',name:'FUTURE10',path:'lnz/FUTURE10.lnz'}});
 const alias='transforms/textures/DA/odd/DALMAT1',scoped='creatures/DA/textures/DALMAT1',global='textures/DALMAT1.bmp';
 const shared=pictures.bitmap('art/textures/DALMAT1.BMP');
 assert.equal(hash(shared),manifest.files[scoped].picture.sha256);
 put(global,shared);manifest.files[global].picture={...manifest.files[scoped].picture};
 manifest.paintPatterns=['DALMAT1'];
 const elephant='transforms/textures/base/ELFANT10',elephantBmp=pictures.moduleBitmap('common/base','ELFANT10');
 put(elephant,elephantBmp,{source:{module:'common/base',type:'BMP',name:'ELFANT10',path:'bitmaps/ELFANT10.jxl'}});
 manifest.files[elephant].picture={size:elephantBmp.length,sha256:hash(elephantBmp)};
 for(const stem of ['DALMAT1','DALMAT2','DALMAT4']){
  const key='transforms/textures/DA/odd/'+stem,src='creatures/DA/textures/'+stem;
  manifest.files[key]={...manifest.files[src],picture:{...manifest.files[src].picture}};data.set(key,data.get(src));
 }
 // The bundle.file fixture supplies restored BMPs. A different package for
 // the same BMP still requires a read and shares only the decoded pixels.
 const second='transforms/textures/DA/odd/DALMAT2';
 manifest.files[second].sha256=hash(text('alternate lossless representation'));
 manifest.files[second].file=manifest.files[second].sha256+'.bin';
 const {creatures,paintPatterns,resolveTransformation}=await loadOddballzHatching(bundle,{rgb,colours});
 const transformed=resolveTransformation('DA',9238);
 assert.deepEqual(transformed.model.textureList.filter(m=>m.name).map(m=>m.name.split('\\').at(-1).toLowerCase()),
  ['elfant10.bmp','dalmat1.bmp','dalmat2.bmp','dalmat4.bmp']);
 assert.equal(hash(transformed.textures(0)),hash(readOddballzTexture(elephantBmp,rgb,colours)));
 assert.equal(transformed.textures(1)===creatures.get('DA').textures(1),true);
 assert.equal(transformed.textures(1)===paintPatterns[0].pixels,true);
 assert.equal(transformed.textures(2)===creatures.get('DA').textures(0),true);
 assert.equal(transformed.textures(3)===creatures.get('DA').textures(2),true);
 assert.equal(calls.filter(key=>key===second).length,1);
 assert.equal(calls.filter(key=>[global,scoped,alias].includes(key)).length,1);
 for(const code of ['DA','PF']){
  const entry=creatures.get(code),{primary,secondary}=entry.parents;
  for(const [i,material] of primary.textureList.entries()){
   if(!material.name)continue;
   const stem=material.name.split('\\').at(-1).slice(0,-4).toUpperCase();
   assert.equal(hash(entry.textures(i)),hash(expected.get('creatures/'+code+'/textures/'+stem)));
  }
  if(code==='DA'){
   assert.match(primary.textureList[2].name,/dalmat4\.bmp$/i);
   assert.match(secondary.textureList[2].name,/dalmat2\.bmp$/i);
  }
 }
 // A second declaration of an already verified package must still agree on
 // the restored length and digest. A different package must prove its own bytes.
 const rowAlias=manifest.files[alias];
 rowAlias.picture.size--;
 await assert.rejects(()=>loadOddballzHatching(bundle,{rgb,colours}),/Conflicting bitmap/);
 rowAlias.picture.size++;
 const corrupt=data.get(alias).slice();corrupt[corrupt.length-1]^=1;
 rowAlias.sha256=hash(corrupt);rowAlias.file=rowAlias.sha256+'.bin';data.set(alias,corrupt);
 await assert.rejects(()=>loadOddballzHatching(bundle,{rgb,colours}),/Invalid bitmap/);
 manifest.files[alias]={...manifest.files[scoped]};data.set(alias,data.get(scoped));
 const row=manifest.files['creatures/PF/textures/A3'];
 row.source.module='eggs/102/odd';
 await assert.rejects(()=>loadOddballzHatching(bundle,{rgb,colours}),/resource source/);
});
