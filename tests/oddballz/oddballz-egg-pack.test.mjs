import test from 'node:test';
import assert from 'node:assert/strict';
import {applyOddballzEggPack} from '../../web/oddballz/egg-pack.js';

const fingerprint='a'.repeat(64);
const blob=(digit,size=4)=>({file:digit.repeat(64)+'.bin',size,sha256:digit.repeat(64)});
function fixture(){
 const eggs=[{code:'JE',name:'Jester',tray:2,slot:1},{code:'GZ',name:'Grinnz',tray:2,slot:2}];
 const base={format:'oddballz-bundle-v1',stageContents:1,eggs:[],playpens:['PLAY'],downloads:eggs,hatchable:[],files:{}};
 for(const {code} of eggs)for(const key of ['eggs/'+code+'.flh','eggs/'+code+'.flm','cat-sounds/'+code,'egg-tips/'+code])
  base.files[key]=blob('1');
 base.files['egg-info/entries/JE/def']=blob('2');base.files['egg-info/entries/JE/name']=blob('3');
 const packs=eggs.map(egg=>({format:'oddballz-egg-pack-v1',baseManifestSha256:fingerprint,egg:{...egg},
  hatchable:{name:egg.name,code:egg.code,textures:[]},removedFiles:[],files:{
   ['creatures/'+egg.code+'/lnz']:blob('4'),['creatures/'+egg.code+'/scripts']:blob('5'),'transforms/base/morph':blob('6')}}));
 packs[0].removedFiles.push('egg-info/entries/JE/def');packs[0].files['egg-info/entries/JE/name']=blob('7');
 return {base,packs};
}
const apply=(base,installed,pack)=>applyOddballzEggPack(base,installed,pack,fingerprint);
test('independent Oddballz egg packs compose in application order and share identical descriptors',()=>{
 for(const reverse of [false,true]){
  const {base,packs}=fixture(),before=structuredClone(base);
  if(reverse)packs.reverse();
  const [first,second]=packs;
  second.files['transforms/base/morph']={sha256:'6'.repeat(64),size:4,file:'6'.repeat(64)+'.bin'};
  const partial=apply(base,base,first),merged=apply(base,partial,second);
  assert.deepEqual(base,before);
  assert.deepEqual(partial.downloads,[second.egg]);
  assert.deepEqual(merged.eggs,packs.map(pack=>pack.egg));
  assert.deepEqual(merged.hatchable,packs.map(pack=>pack.hatchable));assert.deepEqual(merged.downloads,[]);
  assert.equal(Object.hasOwn(merged.files,'egg-info/entries/JE/def'),false);
  assert.deepEqual(merged.files['egg-info/entries/JE/name'],blob('7'));
  assert.deepEqual(merged.files['transforms/base/morph'],blob('6'));
  assert.throws(()=>apply(base,merged,first),/installed|occupied/);
 }
});
test('Oddballz egg packs reject protected files, invalid identity, invalid removals and conflicting byte metadata',()=>{
 for(const change of [
  p=>p.baseManifestSha256='b'.repeat(64),p=>p.egg.slot++,p=>p.hatchable.name='another',
  p=>p.removedFiles.push(...p.removedFiles),p=>p.removedFiles.push('eggs/JE.flh'),
  p=>p.files[p.removedFiles[0]]=blob('1'),p=>p.files['cat-sounds/JE']=blob('1'),
  p=>p.files['creatures/GZ/lnz']=blob('5'),p=>p.files['transforms/base/../stage']=blob('8'),
  p=>p.files['creatures/JE/lnz']=blob('1',8),p=>p.files['creatures/JE/lnz'].file='wrong.bin',
  p=>Object.assign(p.files,JSON.parse('{"constructor":{}}')),
  p=>Object.defineProperty(p.files,'__proto__',{enumerable:true,value:blob('9')}),
  p=>p.hatchable.brainTables={RDB:'toString'},p=>p.hatchable.textures=['SUEDE10'],
 ]){
  const {base,packs:[pack]}=fixture(),before=structuredClone(base);
  change(pack);assert.throws(()=>apply(base,base,pack));assert.deepEqual(base,before);
 }
 const {base,packs:[p]}=fixture();
 base.eggs.push({code:'WA',name:'Walret',tray:2,slot:1});
 assert.throws(()=>apply(base,base,p),/occupied/);
});
test('Oddballz egg packs verify shared descriptors and dependencies against each pack’s own base',()=>{
 const {base,packs:[first,second]}=fixture();
 first.hatchable.textures=['COAT'];first.files['textures/COAT.bmp']=blob('8');
 const installed=apply(base,base,first);
 second.hatchable.textures=['COAT'];
 assert.throws(()=>apply(base,installed,second),/independent resource/);
 second.files['textures/COAT.bmp']=blob('8');
 second.files['transforms/base/morph']={...blob('6'),source:{module:'other'}};
 assert.throws(()=>apply(base,installed,second),/conflicting descriptors/);
 second.files['transforms/base/morph']=blob('6');
 assert.deepEqual(apply(base,installed,second).files['textures/COAT.bmp'],blob('8'));
});

test('merged Oddballz egg manifest retains the checked roster and bytes after either input changes',()=>{
 const {base,packs:[pack]}=fixture();
 const key='transforms/textures/JE/odx/STRIPE';
 pack.files[key]={...blob('9'),source:{module:'eggs/JESTER/odx'}};
 pack.files['transforms/JE/odd/TIGER']=blob('8');
 const merged=apply(base,base,pack);
 pack.files[key].source.module='changed';pack.hatchable.textures.push('CHANGED');
 base.files['eggs/JE.flh'].size++;base.downloads[0].name='changed';
 assert.equal(merged.files[key].source.module,'eggs/JESTER/odx');
 assert.deepEqual(merged.hatchable[0].textures,[]);
 assert.equal(merged.eggs[0].name,'Jester');assert.equal(merged.files['eggs/JE.flh'].size,4);
});

test('Oddballz egg packs enforce the canonical four-MiB limit on the combined manifest, including Unicode escapes',()=>{
 const {base,packs:[first,second]}=fixture();
 const model='creatures/JE/lnz';
 const limit=4*1024*1024;
 first.files[model].source={label:''};
 const empty=apply(base,base,first);
 const available=limit-(JSON.stringify(empty,null,1).length+1);
 // One astral character is two six-byte escapes; DEL is one six-byte escape.
 first.files[model].source.label='a'.repeat(available-18)+'😀\u007f';
 const atLimit=apply(base,base,first);
 assert.throws(()=>apply(base,atLimit,second),/size limit/);
 first.files[model].source.label+='a';
 assert.throws(()=>apply(base,base,first),/size limit/);
});
