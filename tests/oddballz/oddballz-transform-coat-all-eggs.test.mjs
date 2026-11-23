// Transformation forms and their saved coats with every egg installed (docs oddballz/creature-behaviour.md "Transformation coats").
// The original names the saved coat after the form's LNZ alone, and several eggs carry their own model of one name
// (FUTURE10 is in 102, Jester, Norvil, Skorch and Snowbo): a coat one egg's form saved must not stop another's.
// The page keeps a form's coat for its egg (world.js; the world test covers that and coats saved the older way).
// The first tests need no asset. The last ones read a built bundle (ODDBALLZ_BUNDLE_DIR, or
// build/resources/oddballz/bundle: python -m tools.oddballz.assets bundle --include-food, which holds all thirteen
// eggs) through the page's own reader and are skipped without one that hatches all thirteen eggs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {oddballzPaintFits,restoreOddballzPaint} from '../../web/oddballz/ballz.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const folder=process.env.ODDBALLZ_BUNDLE_DIR?path.resolve(process.env.ODDBALLZ_BUNDLE_DIR):path.join(root,'build/resources/oddballz/bundle');
const ALL=['AE','AN','DA','DI','GZ','HK','JE','LP','NV','PF','QP','SM','WA'];
function hatchCodes(){
 try{return JSON.parse(fs.readFileSync(path.join(folder,'manifest.json'),'utf8')).hatchable?.map(egg=>egg.code).sort()??[];}catch{return [];}
}
const built=hatchCodes(),whole=ALL.every(code=>built.includes(code));
const needsBundle={skip:!whole&&'needs an Oddballz bundle with all thirteen eggs ('+folder+' hatches '+(built.join(', ')||'nothing')+')'};

// A body of two balls with one material, and the coat such a body saves (ballz.js snapshotOddballzPaint).
const body=()=>({ballz:{balls:2,paintFlags:new Int16Array(350),textureFlags:new Int16Array(350).fill(1),materialTextures:Array(350).fill(null),field0df8:0,field0dfa:1},
 model:{added:[],colours:Int16Array.of(40,50),eyelidColour:7,textureList:[{name:'\\art\\textures\\hair10.bmp',flag:0}]}});
const coat=(texture,rows=['41 1','51 0'])=>['9','',...rows,'','1 '+texture+' 0','',''].join('\r\n');

test('a saved coat fits a model that has its balls and its textures, or a shelf pattern of that name',()=>{
 const {ballz,model}=body();
 assert.equal(oddballzPaintFits(ballz,coat('\\ART\\TEXTURES\\HAIR10.BMP'),model,{}),true);
 assert.equal(oddballzPaintFits(ballz,coat('\\art\\textures\\dalmat4.bmp'),model,{paintPatterns:[{name:'\\art\\textures\\DALMAT4.BMP'}]}),true);
});

test('a coat saved by another egg\'s form of the same name is left unread and the model keeps its own',()=>{
 for(const [why,text] of [
  ['a texture this model does not list',coat('\\art\\textures\\dalmat4.bmp')],
  ['more balls than this model has',coat('\\art\\textures\\hair10.bmp',['41 1','51 0','61 0'])],
  ['fewer balls than this model has',coat('\\art\\textures\\hair10.bmp',['41 1'])],
  ['a texture on a ball this model does not have',['9','','41 1','51 0','','2 \\art\\textures\\hair10.bmp 0','',''].join('\r\n')],
 ]){
  const {ballz,model}=body();
  assert.equal(oddballzPaintFits(ballz,text,model,{}),false,why);
  restoreOddballzPaint(ballz,text,model,{});
  assert.deepEqual([model.eyelidColour,...model.colours,ballz.paintFlags[0],ballz.materialTextures[1],ballz.field0dfa],[7,40,50,0,null,0],why);
 }
});

async function openBuiltScene(){
 const {openOddballzBundle,loadOddballzPlaypen,loadOddballzHatching,ODDBALLZ_BUNDLE_ROUTE}=await import('../../web/oddballz/bundle.js');
 const {createBrowserPictureKeeper}=await import('../../web/shared/browser-picture-keep.js');
 const keeper=createBrowserPictureKeeper({Worker:null});
 const fetch=async url=>{
  const name=url.slice(ODDBALLZ_BUNDLE_ROUTE.length);
  if(!/^(?:manifest\.json|[a-f0-9]{64}\.bin)$/.test(name))return {ok:false,status:404};
  const bytes=fs.readFileSync(path.join(folder,name));
  return {ok:true,status:200,json:async()=>JSON.parse(bytes.toString('utf8')),arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};
 };
 const bundle=await openOddballzBundle({fetch,unpack:packed=>keeper.unpack(packed)});
 const scene=await loadOddballzPlaypen(bundle,{});
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 return scene;
}
// Every form (program strings 9200 to 9250, 10f8:04cd) an egg can take, with the model the page resolves for it.
function forms(scene){
 const out=[];
 for(const code of ALL)for(let id=9200;id<=9250;id++){
  const source=scene.resolveTransformation(code,id);
  if(source)out.push({code,id,source});
 }
 return out;
}

test('with all thirteen eggs every transformation form of every egg has every texture its balls use',needsBundle,async()=>{
 const scene=await openBuiltScene(),all=forms(scene),missing=[];
 assert.ok(ALL.every(code=>all.some(form=>form.code===code)),'every egg resolves at least one form');
 for(const {code,id,source} of all){
  assert.ok(source.model.valid,code+' '+id); // lnz.js marks a parsed model with 1
  // The textures the model's balls use (ballz.js realizeOddballzMaterials asks for exactly these). The parsed list
  // itself can hold rows no ball uses: Walret's DOG2 inherits DOG's three rows, its own list has one row and a
  // blank line, which keeps DOG's second name, and the scan then runs on into the comment lines and [Ballz Info]
  // (lnz.js, as 1058:1513 scans up to 50 lines until a name stays empty). Its balls use row 0 only.
  const used=new Set();
  for(let i=0;i<scene.header.balls+source.model.added.length;i++)if(source.model.textures[i]>=0)used.add(source.model.textures[i]);
  [...used].sort((a,b)=>a-b).forEach(n=>{
   const entry=source.model.textureList[n];
   if(!entry?.name){missing.push(code+' '+source.stem+': a ball uses texture row '+n+', which the list does not have');return;}
   try{
    const pixels=source.textures(n);
    if(!(pixels instanceof Uint8Array)||pixels.length!==8192)missing.push(code+' '+source.stem+' '+entry.name+': not 128 by 64');
   }catch(error){missing.push(code+' '+source.stem+' '+entry.name+': '+error.message);}
  });
 }
 assert.deepEqual(missing,[]);
});

// Which forms the original's data can ask of an egg (states.js selectOddballzTransformation, 10f8:02f4..04cd):
// response 102 to 152 is one fixed form, 153 any of the 51, and the Transformer's ray (154, 155) one of the five
// Farminator Switches the Cat copied from its egg's model when it was loaded (10c0:1a22). A form without a model
// stops the playpen (world.js applySelectedCatTransformation; 1058:168e raises in the original too), so every form
// that can be asked must be in the bundle. An egg has only its own few forms, not all 51.
test('with all thirteen eggs every form an egg\'s Farminator Switches or Brain can ask for has a model',needsBundle,async()=>{
 const scene=await openBuiltScene(),missing=[];
 for(const code of ALL){
  const creature=scene.creatures.get(code),asked=new Map();
  for(const word of (creature.parents?.primary??creature.model).farminatorSwitches)
   if(word>=1&&word<=51)asked.set(9199+word,'Farminator Switches');
  const editions=scene.eggBrainTables.get(code);
  assert.ok(editions&&Object.keys(editions).length>0,code+' has its Brain tables');
  for(const [edition,{events}] of Object.entries(editions)){
   const words=new DataView(events.buffer,events.byteOffset,events.byteLength);
   for(let event=0;event<198;event++)for(const at of [2,8,14]){
    const response=words.getInt16(event*20+at,true);
    assert.notEqual(response,153,code+' '+edition+' event '+event+': response 153 would ask any of the 51 forms');
    if(response>=102&&response<=152)asked.set(9200+response-102,edition+' event '+event);
   }
  }
  assert.ok(asked.size>0,code+' can be asked at least one form');
  for(const [id,why] of asked)if(!scene.resolveTransformation(code,id)?.model?.valid)missing.push(code+' '+id+' ('+why+')');
 }
 assert.deepEqual(missing,[]);
});

test('with all thirteen eggs a coat saved by one egg\'s form never stops another egg\'s form of the same name',needsBundle,async()=>{
 const scene=await openBuiltScene(),byStem=new Map();
 for(const form of forms(scene)){
  const owners=byStem.get(form.source.stem)??byStem.set(form.source.stem,[]).get(form.source.stem);
  if(!owners.some(other=>other.source===form.source))owners.push(form);
 }
 const paintable=(balls,model)=>balls+model.added.filter(row=>row.group===0).length;
 let shared=0,foreign=0;
 for(const [stem,owners] of byStem){
  if(owners.length<2)continue;
  shared++;
  for(const a of owners)for(const b of owners){
   if(a===b)continue;
   // The coat a's form saves: its eyelid, a row for each paintable ball, a row for each texture it lists.
   const balls=scene.header.balls,model=a.source.model;
   const text=['1','',...Array.from({length:paintable(balls,model)},()=>'40 0'),'',
    ...model.textureList.filter(entry=>entry?.name).map((entry,i)=>i+' '+entry.name+' 0'),'',''].join('\r\n');
   const ballz={balls,paintFlags:new Int16Array(350),textureFlags:new Int16Array(350),materialTextures:Array(350).fill(null),field0df8:0,field0dfa:1};
   const other=b.source.model,sceneOfB={paintPatterns:scene.paintPatterns,textures:b.source.textures};
   if(oddballzPaintFits(ballz,text,other,sceneOfB)){
    // It fits: then every texture it names is one b's egg can give.
    for(const entry of model.textureList)if(entry?.name){
     if(scene.paintPatterns?.some(pattern=>pattern.name.toLowerCase()===entry.name.toLowerCase()))continue;
     const n=other.textureList.findIndex(row=>row.name?.toLowerCase()===entry.name.toLowerCase());
     assert.equal(b.source.textures(n)?.length,8192,stem+': '+a.code+' on '+b.code+' '+entry.name);
    }
   }else{
    foreign++;
    const before=[other.eyelidColour,...other.colours];
    assert.doesNotThrow(()=>restoreOddballzPaint(ballz,text,other,sceneOfB),stem+': the coat of '+a.code+' on '+b.code);
    assert.deepEqual([other.eyelidColour,...other.colours],before,stem+': '+b.code+' keeps its own coat');
   }
  }
 }
 assert.ok(shared>0,'the eggs share at least one form name');
 assert.ok(foreign>0,'at least one shared name has models whose coats do not fit each other (102\'s dalmat4)');
});
