import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {stockSharedWaveBundle} from './oddballz-stock-wave-fixture.mjs';
import {playOddballzResponseSound} from '../../web/oddballz/response-sound.js';
import {existsSync,readFileSync} from 'node:fs';
import {loadStockOddballzTransformResolver} from './oddballz-stock-transform-fixture.mjs';
import {createOddballzShelfSound,loadOddballzShelfWaves} from '../../web/oddballz/shelf-sound.js';
import {createOddballzSoundOwner} from '../../web/oddballz/sound-queue.js';
import {readOddballzScripts,oddballzScriptAt,decodeOddballzScript} from '../../web/oddballz/script.js';
import {prepareOddballzPhysicalSound,playOddballzPhysicalSound} from '../../web/oddballz/physical-owner.js';
const encode=s=>new TextEncoder().encode(s);
const filename='\\ptzfiles\\odd\\wa\\wa_snd.txt',wave=Uint8Array.of(82,73,70,70,13);
const table=encode('Sounds root path=.\n'+'one\n'.repeat(13)+'SOUNDS\\CAMOFLG1.WAV\n');
const modules=async()=>[await import('../../web/oddballz/cat-sound.js'),await import('../../web/oddballz/bundle.js')];
function stage(soundFile=true,catDrop){
 const played=[],shell={active:true},shelfSound=createOddballzShelfSound({
  table:encode('Sounds root path=Sounds\none\n'),bytes:new Map(),catCamouflage:soundFile?wave:null,catDrop
 },{running:true,playWave(bytes,flags){if(bytes)played.push([Array.from(bytes),flags]);return 1;}},{next:()=>42},()=>570);
 shelfSound.bindShell(shell);
 return {played,shell,shelfSound,random:{next:()=>42},scene:{catSoundTables:new Map([[filename,table]])},
  cat:{being:{model:{sounds:'sounds'},ballz:{textureOverride:null}}}};
}
test('Cat reuses its shared-device sound owner through hidden startup and hatch and clears camouflage before slot 13',async()=>{
 const [{initializeOddballzCatSound:init,refreshOddballzPettingSound:refresh}]=await modules();
 const w=stage(),c=w.cat,b=c.being.ballz;init(w);
 const sound=c.sound;assert.equal(sound.table,null);
 c.being.model.sounds=filename.toUpperCase();init(w);
 assert.equal(c.sound,sound);assert.equal(sound.table.names[13],'SOUNDS\\CAMOFLG1.WAV');
 refresh(w);assert.deepEqual(w.played,[]);assert.equal(sound.secondaryId,-1);
 b.textureOverride={};refresh(w);assert.equal(b.textureOverride,null);
 assert.equal(sound.secondaryId,13);assert.deepEqual(w.played,[[Array.from(wave),7]]);
 assert.deepEqual(c.soundRequest,{loop:0,pan:0,pitch:100,volume:100,id:13,filenameFlag:0});
 c.being.model.sounds='missing';init(w);assert.equal(c.sound,sound);assert.equal(sound.table,null);assert.equal(sound.nameCount,0);
});
test('Cat camouflage admission with absent Wave files records the native zero-duration playback',async()=>{
 const [{initializeOddballzCatSound:init,refreshOddballzPettingSound:refresh}]=await modules();
 const w=stage(false),c=w.cat;c.being.model.sounds=filename;init(w);c.being.ballz.textureOverride={};
 refresh(w);assert.equal(c.being.ballz.textureOverride,null);assert.deepEqual(w.played,[]);
 assert.equal(c.sound.secondaryId,13);assert.equal(c.sound.secondaryDeadline,570);
 c.sound.admit=()=>{throw Error('device');};c.being.ballz.textureOverride={};
 assert.throws(()=>refresh(w),/device/);assert.equal(c.being.ballz.textureOverride,null);assert.equal(c.soundRequest.id,13);
});
test('Cat table loader authenticates the hatchable egg module and distinguishes legacy bundles',async()=>{
 const [,api]=await modules(),sum=createHash('sha256').update(table).digest('hex');
 const row={size:table.length,resource:{size:table.length,sha256:sum},source:{module:'eggs/WALRET/odd',name:'WA_SND',type:'TXT',path:'text/WA_SND.txt'}};
 const bundle={manifest:{hatchable:[{code:'WA'}],eggs:[{code:'WA',sourceModule:'EGGZ/WALRET/WALRET.ODD'}],files:{}},file:async()=>table};
 assert.equal(await api.loadOddballzCatSoundTables(bundle),null);
 for(const stem of ['DY_DROP2','DY_PICK1','DY_PUT1','POP2'])bundle.manifest.files['sounds/'+stem]={};
 assert.equal(await api.loadOddballzCatSoundTables(bundle),null,'the compact Flavorizer shares DY_DROP2 with the Cat');
 bundle.manifest.files['cat-sounds/WA']=row;
 const data=await api.loadOddballzCatSoundTables(bundle);assert.equal(data.get(filename).length,table.length);
 // An egg of the crate has a tray voice even without a hatchable model.
 bundle.manifest.eggs.push({code:'GZ',sourceModule:'EGGZ/GRINNZ/GRINNZ.ODD'});
 bundle.manifest.files['cat-sounds/GZ']={...row,source:{module:'eggs/GRINNZ/odd',name:'GZ_SND',type:'TXT',path:'text/GZ_SND.txt'}};
 const withDownload=await api.loadOddballzCatSoundTables(bundle);
 assert.deepEqual(withDownload.get('\\ptzfiles\\odd\\gz\\gz_snd.txt'),data.get(filename));
 row.source.module='common/base';await assert.rejects(()=>api.loadOddballzCatSoundTables(bundle),/source/);
});

const tree=new URL('../../resources/oddballz/',import.meta.url);
test('Grinnz tray slot 218 stays silent while neighboring slot 219 plays its own GZ_LAFF6', {skip:!existsSync(new URL('index.json',tree))},async()=>{
 const [{initializeOddballzCatSound:init,playOddballzEggVoice:voice}]=await modules();
 const root=new URL('eggs/GRINNZ/odd/',tree),table=readFileSync(new URL('text/GZ_SND.txt',root));
 const name='\\ptzfiles\\odd\\gz\\gz_snd.txt',next=readFileSync(new URL('sounds/GZ_LAFF6.wav',root)),played=[];
 const w=stage();w.scene.catSoundTables=new Map([[name,table]]);
 w.shelfSound=createOddballzShelfSound({table,bytes:new Map(),eggWaves:new Map([['GZ',new Map([['GZ_LAFF6',next]])]])},
  {running:true,playWave(bytes){if(bytes)played.push(Buffer.from(bytes));return 1;}},w.random,()=>570);
 w.shelfSound.bindShell(w.shell);init(w);
 voice(w,'GZ',218);
 assert.equal(w.cat.sound.table.names[218],'PTZFILES\\ODD\\GZ\\SOUNDS\\GZ_LAFF5.WAV');
 assert.deepEqual([w.cat.sound.secondaryId,w.cat.sound.secondaryDeadline,w.cat.field925b],[218,570,10]);
 assert.deepEqual(played,[]);voice(w,'GZ',219);assert.deepEqual(played,[next]);
});
test('tray voice scheduling preserves native scan, chance, occupied-slot and delay ordering',async()=>{
 const [{tickOddballzTrayVoices:tick}]=await modules();
 const w=stage(),cat=w.cat,rolls=[];
 w.random.next=()=>{assert.ok(rolls.length,'unexpected draw');return rolls.shift();};
 w.crate={tray:1,eggs:[{code:'WA',tray:1,slot:1}],out:[],newEggCount:0,startupVoices:true};
 Object.assign(cat,{field9259:-1,field925b:2,field925d:0});
 tick(w);tick(w);assert.equal(cat.field9259,-1);tick(w);assert.equal(cat.field9259,0);
 rolls.push(50);tick(w);assert.deepEqual([cat.field9259,cat.field925b,w.crate.startupVoices],[1,0,true]);
 for(let i=1;i<12;i++)tick(w);
 assert.deepEqual([cat.field9259,cat.field925d,w.crate.startupVoices],[-2,1,false]);
 rolls.push(101,11);tick(w);assert.deepEqual(rolls,[]);assert.equal(cat.field925b,0);
 rolls.push(101,0,1);tick(w);assert.deepEqual(rolls,[]);assert.equal(cat.field925b,10);
 cat.field9259=0;w.crate.startupVoices=true;w.crate.out=[{tray:1,slot:0}];tick(w);
 assert.deepEqual([cat.field9259,cat.field925b,w.crate.startupVoices],[-2,10,false]);
 w.crate.out=[];cat.field9259=0;cat.field925b=0;rolls.push(49,0);tick(w);
 assert.deepEqual([cat.field9259,cat.field925b,rolls.length],[1,10,0]);
});
test('tray registration clears only Brand New Egg for installed slots and preserves legacy profiles',async()=>{
 const [{initializeOddballzTrayVoices:init}]=await modules(),w=stage();
 const other='1/7/20',integers=new Map([[other,31],['1/1/137',0],['3/2/137',1]]),writes=[];
 w.crate={eggs:[{tray:1,slot:1,code:'WA'},{tray:1,slot:2,code:'WA'}]};
 w.scene.creatureProfiles={integers};w.scene.writeCreatureProfile=delta=>writes.push(delta);
 // The native registration gate is 1090:0f63 (debug), independent of edition.
 w.retail=false;init(w);assert.deepEqual([w.crate.trayVoicesAvailable,w.crate.startupVoices],[false,false]);
 assert.equal(w.crate.newEggCount,1);
 assert.deepEqual(writes,[{newEggSlots:[{tray:1,slot:0}]}]);
 assert.deepEqual([...integers],[[other,31],['1/1/137',0],['3/2/137',1],['1/0/137',0]]);
 w.shelfSound.hasTrayVoice=()=>true;init(w);
 assert.deepEqual([w.crate.trayVoicesAvailable,w.crate.startupVoices],[true,true]);assert.equal(w.crate.newEggCount,0);assert.equal(writes.length,1);
});
test('shared creature recordings start four independent reads and keep their original catalog order',{skip:!existsSync(new URL('index.json',tree))},async()=>{
 const stems=['THUD1','GROW2','MUTATE11','STRETCH1','STRETCH2'];
 const {bundle,hashes}=stockSharedWaveBundle(stems.slice(3),stems.slice(0,3));
 const read=bundle.file,entered=Promise.withResolvers(),release=Promise.withResolvers(),started=[];
 bundle.file=async key=>{
  const stem=key.split('/').at(-1);
  if(stems.includes(stem)){started.push(stem);entered.resolve();await release.promise;}
  return read(key);
 };
 const pending=loadOddballzShelfWaves(bundle);
 await Promise.race([entered.promise,pending]);
 const first=started.slice();release.resolve();
 const {sharedCatWaves}=await pending;
 assert.deepEqual(first,stems.slice(0,4));assert.deepEqual(started,stems);
 assert.deepEqual([...sharedCatWaves.keys()].filter(stem=>stems.includes(stem)),stems);
 for(const stem of stems)assert.equal(createHash('sha256').update(sharedCatWaves.get(stem)).digest('hex'),hashes.get(stem));
});

test('all thirteen original egg tables play Cat response 203 slot 64 from the shared retail Wave', {skip:!existsSync(new URL('index.json',tree))&&'Original Oddballz tables unavailable'},async()=>{
 const [{initializeOddballzCatSound:init,playOddballzCatSound:cue}]=await modules();
 const {read,hashes,bundle}=stockSharedWaveBundle(['LO_TRIP1']);
 const resources=await loadOddballzShelfWaves(bundle),w=stage(),heard=[];
 let ticks=570;
 w.shelfSound=createOddballzShelfSound(resources,{running:true,playWave(bytes){
  if(bytes)heard.push(createHash('sha256').update(bytes).digest('hex'));return 1;
 }},w.random,()=>ticks);w.shelfSound.bindShell(w.shell);
 for(const [code,dir] of Object.entries({HK:'HONKER',QP:'QUADRPUS',AN:'ZOTT',WA:'WALRET',DI:'DYNAROO',AE:'MODVARK',LP:'LIPS',
  DA:'102',GZ:'GRINNZ',JE:'JESTER',NV:'NORVIL',PF:'SKORCH',SM:'SNOWBO'})){
  const path='\\ptzfiles\\odd\\'+code.toLowerCase()+'\\'+code.toLowerCase()+'_snd.txt';
  w.cat.being.model.sounds=path;w.scene.catSoundTables.set(path,read('eggs/'+dir+'/odd/text/'+code+'_SND.txt'));
  w.shelfSound.selectEgg(code);init(w);ticks+=60000;heard.length=0;cue(w,64);
  assert.deepEqual(heard,[hashes.get('LO_TRIP1')],code);
 }
 delete bundle.manifest.files['sounds/LO_TRIP1'];
 assert.equal((await loadOddballzShelfWaves(bundle)).sharedCatWaves.has('LO_TRIP1'),false);
});
test('all thirteen original action 719 Grub bites and swallows resolve their authored recordings',{skip:!existsSync(new URL('index.json',tree))},async()=>{
 const [{initializeOddballzCatSound:init,playOddballzCatSound:cue}]=await modules();
 const {bundle,read,hashes}=stockSharedWaveBundle(['EATS7','EATS8','SWAL3','SWAL4'],['EATG5','EATG6','EATG7','EATG8','SWAL2']);
 const sharedFile=bundle.file,eggFiles=new Map(),expected=new Map(),tables=new Map();
 bundle.manifest.eggs=[];
 for(const {egg,code} of JSON.parse(read('index.json')).creatures){
  const dir=egg.split('/').at(-1);
  bundle.manifest.eggs.push({code,sourceModule:'EGGZ/'+dir+'/'+dir+'.ODD'});
  const table=read(egg+'/odd/text/'+code+'_SND.txt'),lines=table.toString('latin1').split(/\r?\n/);
  const script=readOddballzScripts(read(egg+'/odd/scripts/'+code+'.json'));
  const words=n=>decodeOddballzScript(script,oddballzScriptAt(script,719,n)).filter(op=>op.word===30048).map(op=>op.operands);
  const swallow=[131,132,133,275],bites=[[168,169,170,171],[27,28,29,30]];
  assert.equal(script.actions[719].count,2,code);
  for(const [n,bite] of bites.entries())assert.deepEqual(words(n),[bite,swallow],code);
  const entries=JSON.parse(read(egg+'/odd/module.json')).entries,slots=new Map();
  for(const id of [...bites.flat(),...swallow]){
   const name=lines[id+1].trim(),stem=name.split('\\').at(-1).slice(0,-4);
   if(name.startsWith('SOUNDS\\')){assert.ok(hashes.has(stem),name);slots.set(id,hashes.get(stem));continue;}
   const path='sounds/'+stem+'.wav',key='cat-waves/'+code+'/'+stem;
   const row=entries.find(r=>r.file===path&&r.type==='WAV'&&r.name===stem);
   assert.ok(row,name);
   bundle.manifest.files[key]={size:row.size,resource:{size:row.size,sha256:row.sha256},source:{module:egg+'/odd',type:'WAV',name:stem,path}};
   if(!eggFiles.has(key))eggFiles.set(key,read(egg+'/odd/'+path));
   slots.set(id,row.sha256);
  }
  expected.set(code,slots);tables.set(code,table);
 }
 bundle.file=key=>eggFiles.get(key)??sharedFile(key);
 const resources=await loadOddballzShelfWaves(bundle),w=stage(),heard=[];let ticks=100;
 w.shelfSound=createOddballzShelfSound(resources,{running:true,playWave(bytes){
  if(bytes)heard.push(createHash('sha256').update(bytes).digest('hex'));return 1;
 }},w.random,()=>ticks);
 w.shelfSound.bindShell(w.shell);assert.equal(tables.size,13);
 for(const [code,table] of tables){
  const path='\\ptzfiles\\odd\\'+code.toLowerCase()+'\\'+code.toLowerCase()+'_snd.txt';
  w.cat.being.model.sounds=path;w.scene.catSoundTables.set(path,table);w.shelfSound.selectEgg(code);init(w);
  for(const [id,hash] of expected.get(code)){
   ticks+=60000;heard.length=0;cue(w,id);assert.deepEqual(heard,[hash],code+' slot '+id);
  }
 }
});

test('older playpen sound bundles still mount the original funnel without meal Waves',{skip:!existsSync(new URL('index.json',tree))},async()=>{
 const {bundle,hashes}=stockSharedWaveBundle([]);
 const resources=await loadOddballzShelfWaves(bundle);
 assert.equal(createHash('sha256').update(resources.bytes.get('EC_SUCK1.WAV')).digest('hex'),hashes.get('EC_SUCK1'));
 assert.equal(resources.sharedCatWaves.has('EATG5'),false);
 assert.equal(resources.eggWaves.size,0);
});

test('Walret response 178 can play both retail BOING and MUTATE13 recordings',{skip:!existsSync(new URL('index.json',tree))},async()=>{
 const [{initializeOddballzCatSound:init}]=await modules();
 const stems=['BOING','MUTATE13'];
 const {read,hashes,bundle}=stockSharedWaveBundle(stems),heard=[],w=stage();
 const resources=await loadOddballzShelfWaves(bundle);
 let ticks=100;
 w.shelfSound=createOddballzShelfSound(resources,{running:true,playWave(bytes){
  if(bytes)heard.push(createHash('sha256').update(bytes).digest('hex'));return 1;
 }},w.random,()=>ticks);
 w.shelfSound.bindShell(w.shell);
 w.cat.being.model.sounds=filename;
 w.scene.catSoundTables.set(filename,read('eggs/WALRET/odd/text/WA_SND.txt'));
 init(w);w.cat.responseSoundRequest={};
 // WA.RDB event 107 can select paired-shape response 178. Direct only
 // the two +564 sound-choice rolls to exercise its two distinct filenames.
 for(const [index,slot] of [[3,7],[4,83]]){
  ticks+=60000;
  const rolls=[0,index];
  playOddballzResponseSound(w.cat,178,{random:{next:()=>rolls.shift()},readShell:()=>w.shell});
  assert.deepEqual(rolls,[]);
  assert.equal(w.cat.responseSoundRequest.id,slot);
 }
 assert.deepEqual(heard,stems.map(stem=>hashes.get(stem)));
});
test('all thirteen original egg tables play their two whistle slots from the prepared Wave modules',{skip:!existsSync(new URL('index.json',tree))&&'Original Oddballz tables unavailable'},async()=>{
 const [{initializeOddballzCatSound:init,playOddballzCatSound:cue}]=await modules();
 const {read,hashes,bundle}=stockSharedWaveBundle(['WHISTLE2'],['WHISTLE1']);
 const resources=await loadOddballzShelfWaves(bundle),w=stage(),heard=[];
 let ticks=100;
 w.shelfSound=createOddballzShelfSound(resources,{running:true,playWave(bytes){
  if(bytes)heard.push(createHash('sha256').update(bytes).digest('hex'));return 1;
 }},w.random,()=>ticks);w.shelfSound.bindShell(w.shell);
 for(const [code,dir] of Object.entries({HK:'HONKER',QP:'QUADRPUS',AN:'ZOTT',WA:'WALRET',DI:'DYNAROO',AE:'MODVARK',LP:'LIPS',
  DA:'102',GZ:'GRINNZ',JE:'JESTER',NV:'NORVIL',PF:'SKORCH',SM:'SNOWBO'})){
  const path='\\ptzfiles\\odd\\'+code.toLowerCase()+'\\'+code.toLowerCase()+'_snd.txt';
  w.cat.being.model.sounds=path;w.scene.catSoundTables.set(path,read('eggs/'+dir+'/odd/text/'+code+'_SND.txt'));
  w.shelfSound.selectEgg(code);init(w);heard.length=0;
  for(const id of [139,140]){ticks+=60000;cue(w,id);}
  assert.deepEqual(heard,[hashes.get('WHISTLE1'),hashes.get(code==='WA'?'WHISTLE1':'WHISTLE2')],code);
 }
 delete bundle.manifest.files['sounds/WHISTLE1'];delete bundle.manifest.files['sounds/WHISTLE2'];
 const older=await loadOddballzShelfWaves(bundle);
 assert.equal(older.sharedCatWaves.has('WHISTLE1')||older.sharedCatWaves.has('WHISTLE2'),false);
});

test('freezing plays the original Wave through both the Fire and Walret sound tables',{skip:!existsSync(new URL('index.json',tree))},async()=>{
 const {read,hashes,bundle}=stockSharedWaveBundle(['ZZ_XTR1']),heard=[];
 const resources=await loadOddballzShelfWaves(bundle),w=stage();
 let ticks=100;
 w.shelfSound=createOddballzShelfSound(resources,{running:true,playWave(bytes){
  if(bytes)heard.push(createHash('sha256').update(bytes).digest('hex'));return 1;
 }},w.random,()=>ticks);
 w.shelfSound.bindShell(w.shell);
 const context=w.shelfSound.soundContext,fire={type:22,sound:createOddballzSoundOwner(context.shared,{...context,random:w.random})};
 fire.sound.setup(resources.table,'');playOddballzPhysicalSound(fire,295,w.shell);
 w.cat.being.model.sounds=filename;w.scene.catSoundTables.set(filename,read('eggs/WALRET/odd/text/WA_SND.txt'));
 const [{initializeOddballzCatSound}]=await modules();
 initializeOddballzCatSound(w);ticks+=60000;playOddballzPhysicalSound(w.cat,295,w.shell);
 assert.deepEqual(heard,[hashes.get('ZZ_XTR1'),hashes.get('ZZ_XTR1')]);
 delete bundle.manifest.files['sounds/ZZ_XTR1'];
 assert.equal((await loadOddballzShelfWaves(bundle)).sharedCatWaves.has('ZZ_XTR1'),false);
});

test('stock Grub jar action 21 resolves all nine original sounds through the food owner', {skip:!existsSync(new URL('index.json',tree))},async()=>{
 const stems=['EY_IDLE1','EY_IDLE2','EY_IDLE3','EY_IDLE4','EY_IDLE5','EY_IDLE6','GR_IDL10','GR_IDL11','GR_IDL12'];
 const {read,hashes,bundle}=stockSharedWaveBundle(stems.slice(3,6),[...stems.slice(0,3),...stems.slice(6)]);
 const lib=readOddballzScripts(read('common/base/scripts/GRUB.json'));
 const resources=await loadOddballzShelfWaves(bundle),w=stage(),heard=[];
 let ticks=100;
 w.shelfSound=createOddballzShelfSound(resources,{running:true,playWave(bytes){
  if(bytes)heard.push(createHash('sha256').update(bytes).digest('hex'));return 1;
 }},w.random,()=>ticks);
 w.shelfSound.bindShell(w.shell);
 const ctx=w.shelfSound.soundContext,grub={type:9,sound:createOddballzSoundOwner(ctx.shared,{...ctx,random:w.random})};
 grub.sound.setup(read('common/base/text/GR_SND.txt'),'');
 assert.equal(lib.actions[21].count,3);
 for(let n=0;n<3;n++){
  const action=decodeOddballzScript(lib,oddballzScriptAt(lib,21,n)),cue=action[1];
  assert.equal(cue.name,'soundPlay3');
  for(const id of cue.operands){
   assert.equal(grub.sound.table.names[id],'GR\\'+stems[id-169]+'.WAV');
   ticks+=60000;playOddballzPhysicalSound(grub,id,w.shell);
  }
 }
 assert.deepEqual(heard,stems.map(stem=>hashes.get(stem)));
 delete bundle.manifest.files['sounds/EY_IDLE3'];
 await assert.rejects(loadOddballzShelfWaves(bundle),/EY_IDLE3/);
 for(const stem of stems)delete bundle.manifest.files['sounds/'+stem];
 assert.equal((await loadOddballzShelfWaves(bundle)).bytes.has('GR\\EY_IDLE1.WAV'),false);
});

test('stock dangling eye action 21 plays its eight available Waves through its own food table', {skip:!existsSync(new URL('index.json',tree))},async()=>{
 const stems=['GR_IDLE1','GR_IDLE2','GR_IDLE3','GR_IDLE4','GR_IDLE5','GR_IDLE6','GR_FEAR2','EY_IDLE3','EY_FEAR2'];
 const {read,hashes,bundle}=stockSharedWaveBundle([...stems.slice(0,7),'EY_IDLE4','EY_IDLE5','EY_IDLE6'],
  ['EY_IDLE1','EY_IDLE2','EY_IDLE3','GR_IDL10','GR_IDL11','GR_IDL12']);
 const lib=readOddballzScripts(read('common/base/scripts/GRUB.json')),resources=await loadOddballzShelfWaves(bundle);
 const w=stage(),heard=[];let ticks=100;
 const shelf=createOddballzShelfSound(resources,{running:true,playWave(bytes){
  if(bytes)heard.push(createHash('sha256').update(bytes).digest('hex'));return 1;
 }},w.random,()=>ticks);
 shelf.bindShell(w.shell);
 const ctx=shelf.soundContext,eye={type:12,sound:createOddballzSoundOwner(ctx.shared,{...ctx,random:w.random})};
 eye.sound.setup(read('common/base/text/EY_SND.txt'),'');
 for(let variant=0;variant<3;variant++){
  const cue=decodeOddballzScript(lib,oddballzScriptAt(lib,21,variant))[1];
  assert.equal(cue.name,'soundPlay3');
  for(const id of cue.operands){
   assert.equal(eye.sound.table.names[id],'EY\\'+stems[id-169]+'.WAV');
   ticks+=60000;playOddballzPhysicalSound(eye,id,w.shell);
  }
 }
 assert.deepEqual(heard,stems.slice(0,8).map(stem=>hashes.get(stem)));
 assert.equal(resources.bytes.get('EY\\EY_IDLE3.WAV'),resources.bytes.get('GR\\EY_IDLE3.WAV'));
 delete bundle.manifest.files['sounds/GR_IDLE4'];
 await assert.rejects(loadOddballzShelfWaves(bundle),/GR_IDLE4/);
});

test('stock held Lollipop contact plays POP from the physical toy table', {skip:!existsSync(new URL('index.json',tree))},async()=>{
 const {hashes,bundle}=stockSharedWaveBundle(['POP']);
 const resources=await loadOddballzShelfWaves(bundle),w=stage(),heard=[];
 const output={running:true,playWave(bytes){
  if(bytes)heard.push(createHash('sha256').update(bytes).digest('hex'));return 1;
 }};
 w.shelfSound=createOddballzShelfSound(resources,output,w.random,()=>570);
 w.shelfSound.bindShell(w.shell);
 const context=w.shelfSound.soundContext,lollipop={type:25,sound:createOddballzSoundOwner(context.shared,{...context,random:w.random})};
 lollipop.sound.setup(resources.table,'');
 playOddballzPhysicalSound(lollipop,95,w.shell);
 assert.deepEqual(heard,[hashes.get('POP')]);
 assert.equal(resources.bytes.get('POP.WAV'),resources.sharedCatWaves.get('POP'));
});

test('stock Gravitron Cat sounds use the selected egg table for each pop and queued repeat 296', {skip:!existsSync(new URL('index.json',tree))&&'Original Oddballz tables unavailable'},async()=>{
 const [{initializeOddballzCatSound:init,playOddballzCatSound:cue}]=await modules();
 const {read,hashes,bundle}=stockSharedWaveBundle(['POP','POP1','ZZ_XTR2']);
 const resources=await loadOddballzShelfWaves(bundle);
 const w=stage(),heard=[];let ticks=570;
 w.shelfSound=createOddballzShelfSound(resources,{running:true,playWave(bytes){
  if(bytes)heard.push(createHash('sha256').update(bytes).digest('hex'));return 1;
 }},w.random,()=>ticks);w.shelfSound.bindShell(w.shell);
 for(const [code,dir] of [['HK','HONKER'],['QP','QUADRPUS'],['AN','ZOTT'],['WA','WALRET'],['DI','DYNAROO'],['AE','MODVARK'],['LP','LIPS']]){
  const path='\\ptzfiles\\odd\\'+code.toLowerCase()+'\\'+code.toLowerCase()+'_snd.txt';
  w.cat.being.model.sounds=path;w.scene.catSoundTables.set(path,read('eggs/'+dir+'/odd/text/'+code+'_SND.txt'));
  w.shelfSound.selectEgg(code);init(w);
  for(const [index,stem] of (code==='WA'?['POP2','POP2','POP2']:['POP','POP1','POP2']).entries()){
   ticks+=60000;heard.length=0;cue(w,95+index);
   assert.deepEqual(heard,[hashes.get(stem)],code+' Cat slot '+(95+index));
  }
  ticks+=60000;heard.length=0;cue(w,296);
  assert.deepEqual(heard,[hashes.get('ZZ_XTR2')],code+' direct 296');
  const owner=w.cat.sound;owner.clear();owner.enqueueIndexed(prepareOddballzPhysicalSound(w.cat,296));
  assert.equal(owner.count,1);assert.equal(heard.length,1);
  ticks+=60000;owner.drain();
  assert.equal(owner.count,0);assert.deepEqual(heard,[hashes.get('ZZ_XTR2'),hashes.get('ZZ_XTR2')],code+' repeated 296');
 }
});
test('stock transform string blocks resolve Walret Dog and BlackDog, shared Pig, and Lips Turkey', {skip:!existsSync(new URL('index.json',tree))&&'Original Oddballz models unavailable'},async()=>{
 const resolve=await loadStockOddballzTransformResolver(),expected={HK:7,WA:9,LP:8,AN:8,AE:8,QP:6,DI:8};
 const names=JSON.parse(readFileSync(new URL('program/strings.json',tree),'utf8'));
 for(const code of Object.keys(expected)){
  let count=0;
  for(let id=9200;id<=9250;id++){
   const form=resolve(code,id);if(!form)continue;
   count++;assert.equal(form.stem,names[id].split('\\').pop().slice(0,-4).toUpperCase());
   for(const n of new Set(form.model.textures))if(n>=0){
    const pixels=form.textures(n);
    if(form.model.textureList[n]?.name)assert.equal(pixels.length,8192,code+' '+id+' texture '+n);
    else assert.equal(pixels,null);
   }
  }
  assert.equal(count,expected[code],code);
 }
 assert.equal(resolve('WA',9200),null);assert.equal(resolve('LP',9200).model.swatType,1);
 assert.equal(resolve('WA',9228),null);
 const cow=resolve('HK',9228);assert.equal(cow.stem,'COW2');
 assert.deepEqual([2,3].map(n=>cow.textures(n).length),[8192,8192]);
 const dog=resolve('WA',9249).model,blackDog=resolve('WA',9250).model;
 assert.deepEqual([dog.eyelidColour,blackDog.eyelidColour],[15,35]);
 assert.deepEqual(blackDog.keyBalls,dog.keyBalls);
 assert.equal(blackDog.textureList[0].name.toUpperCase(),'\\ART\\TEXTURES\\HAIR10.BMP');
 assert.deepEqual([dog.textureList[1].flag,blackDog.textureList[1].flag],[0,1]);
 assert.equal(blackDog.textureList[1].name.toUpperCase(),'\\ART\\TEXTURES\\DALMAT1.BMP');
 assert.equal(resolve('WA',9201).model.valid,1);assert.equal(resolve('LP',9201).model.valid,1);
});

test('every hatchable Cat table plays its authored periodic cue through the shared Wave device', {skip:!existsSync(new URL('index.json',tree))&&'Original Oddballz tables unavailable'},async()=>{
 const [{initializeOddballzCatSound:init,playOddballzCatSound:cue}]=await modules();
 const drop=readFileSync(new URL('sounds/retail/sounds/DY_DROP2.wav',tree));
 for(const [directory,code] of [['HONKER','HK'],['QUADRPUS','QP'],['ZOTT','AN'],['WALRET','WA'],['DYNAROO','DI'],['MODVARK','AE'],['LIPS','LP']]){
  const w=stage(true,drop),path='\\ptzfiles\\odd\\'+code.toLowerCase()+'\\'+code.toLowerCase()+'_snd.txt';
  w.cat.being.model.sounds=path;
  w.scene.catSoundTables.set(path,readFileSync(new URL('eggs/'+directory+'/odd/text/'+code+'_SND.txt',tree)));
  init(w);assert.equal(w.cat.sound.table.names[24],'SOUNDS\\DY_DROP2.WAV');
  cue(w,24);assert.equal(w.played.length,1,code);assert.equal(w.played[0][1],7);
  assert.equal(createHash('sha256').update(Uint8Array.from(w.played[0][0])).digest('hex'),
   'a547e8fa7166c2f5e7a168b88d426ed80cb9423a4b54ad9c8304eac14cf8c2e3',code);
 }
});

test('Cat cue 24 follows its active table, including when an older bundle has no drop Wave',async()=>{
 const [{initializeOddballzCatSound:init,playOddballzCatSound:cue}]=await modules();
 for(const [name,heard] of [['DY_DROP2',[]],['CAMOFLG1',[[Array.from(wave),7]]]]){
  const w=stage();w.cat.being.model.sounds=filename;
  w.scene.catSoundTables.set(filename,encode('Sounds root path=.\n'+'one\n'.repeat(24)+'SOUNDS\\'+name+'.WAV\n'));
  init(w);cue(w,24);assert.deepEqual(w.played,heard);
 }
});

test('Honker hatch cues use the original table paths and leave the Wave device when another egg is selected', {skip:!existsSync(new URL('index.json',tree))&&'Original Oddballz tables unavailable'},async()=>{
 const [{initializeOddballzCatSound:init,playOddballzCatSound:cue}]=await modules();
 const hk=name=>readFileSync(new URL('eggs/HONKER/odd/'+name,tree)),stems=['HK_EGOT1','HK_EGOT2'];
 const entries=new Map(stems.map(stem=>[stem,hk('sounds/'+stem+'.wav')]));
 const w=stage(),heard=[],digest=bytes=>createHash('sha256').update(bytes).digest('hex');let ticks=570;
 w.shelfSound=createOddballzShelfSound({table,bytes:new Map(),eggWaves:new Map([['HK',entries]])},
  {running:true,playWave(bytes){if(bytes)heard.push(digest(bytes));return 1;}},w.random,()=>ticks);
 w.shelfSound.bindShell(w.shell);
 const path='\\ptzfiles\\odd\\hk\\hk_snd.txt';w.cat.being.model.sounds=path;w.scene.catSoundTables.set(path,hk('text/HK_SND.txt'));init(w);
 for(const selected of ['HK','WA']){
  w.shelfSound.selectEgg(selected);
  for(const [i,stem] of stems.entries()){
   assert.equal(w.cat.sound.table.names[180+i],'PTZFILES\\ODD\\HK\\SOUNDS\\'+stem+'.WAV');
   heard.length=0;ticks+=60000;cue(w,180+i);
   assert.deepEqual(heard,selected==='HK'?[digest(entries.get(stem))]:[]);
  }
 }
});

test('six other retail first-hatch scripts share one authenticated Wave across IDs 180 and 181 per egg', {skip:!existsSync(new URL('index.json',tree))&&'Original Oddballz tables unavailable'},async()=>{
 const [{initializeOddballzCatSound:init,playOddballzCatSound:cue}]=await modules();
 const {readOddballzScripts,oddballzScriptAt,decodeOddballzScript}=await import('../../web/oddballz/script.js');
 const bytes=path=>readFileSync(new URL(path,tree)),digest=data=>createHash('sha256').update(data).digest('hex');
 const w=stage(),heard=[],eggWaves=new Map();let ticks=570,total=0;
 w.shelfSound=createOddballzShelfSound({table,bytes:new Map(),eggWaves},
  {running:true,playWave(data){if(data)heard.push(digest(data));return 1;}},w.random,()=>ticks);
 w.shelfSound.bindShell(w.shell);
 for(const [code,folder,stem,size] of [['QP','QUADRPUS','QP_EGOT1',47660],['AN','ZOTT','AN_EGOT2',43175],
  ['WA','WALRET','WA_EGOT1',35797],['DI','DYNAROO','DI_EGOT2',28195],['AE','MODVARK','AE_EGOT1',35014],['LP','LIPS','LP_EGOT2',28195]]){
  const root='eggs/'+folder+'/odd/',wave=bytes(root+'sounds/'+stem+'.wav'),lib=readOddballzScripts(bytes(root+'scripts/'+code+'.json'));
  for(let variant=0;variant<lib.actions[1020].count;variant++)
   assert.equal(decodeOddballzScript(lib,oddballzScriptAt(lib,1020,variant)).find(v=>v.name==='playAction2').operands[0],720,code);
  assert.deepEqual(decodeOddballzScript(lib,oddballzScriptAt(lib,720,0)).find(v=>v.name==='soundPlay2').operands,[180,181],code);
  assert.equal(wave.length,size);total+=size;
  eggWaves.set(code,new Map([[stem,wave]]));w.shelfSound.selectEgg(code);
  const path='\\ptzfiles\\odd\\'+code.toLowerCase()+'\\'+code.toLowerCase()+'_snd.txt';
  w.cat.being.model.sounds=path;w.scene.catSoundTables.set(path,bytes(root+'text/'+code+'_SND.txt'));init(w);
  for(const id of [180,181]){
   assert.equal(w.cat.sound.table.names[id],'PTZFILES\\ODD\\'+code+'\\SOUNDS\\'+stem+'.WAV');
   heard.length=0;ticks+=60000;cue(w,id);assert.deepEqual(heard,[digest(wave)],code+' '+id);
  }
 }
 assert.equal(total,218036);
});

test('swatting and transformation cues use the active egg module before the shared Waves', {skip:!existsSync(new URL('index.json',tree))&&'Original Oddballz tables unavailable'},async()=>{
 const [{initializeOddballzCatSound:init,playOddballzCatSound:cue}]=await modules();
 const bytes=path=>readFileSync(new URL(path,tree));
 const shared=new Map([['THUD1','base'],['GROW2','base'],['MUTATE11','base'],['STRETCH1','retail'],['STRETCH2','retail']].map(([stem,edition])=>[stem,bytes('sounds/'+edition+'/sounds/'+stem+'.wav')]));
 const eggWaves=new Map([['WA',new Map([['COW',bytes('eggs/WALRET/odd/sounds/COW.wav')]])],['LP',new Map([['TURKEY1',bytes('eggs/LIPS/odd/sounds/TURKEY1.wav')]])]]);
 const w=stage(),heard=[],digest=data=>createHash('sha256').update(data).digest('hex');let ticks=570;
 w.shelfSound=createOddballzShelfSound({table,bytes:new Map(),sharedCatWaves:shared,eggWaves},
  {running:true,playWave(data){if(data)heard.push(digest(data));return 1;}},w.random,()=>ticks);
 w.shelfSound.bindShell(w.shell);
 for(const [directory,code] of [['WALRET','WA'],['LIPS','LP']]){
  const path='\\ptzfiles\\odd\\'+code.toLowerCase()+'\\'+code.toLowerCase()+'_snd.txt';
  w.cat.being.model.sounds=path;w.scene.catSoundTables.set(path,bytes('eggs/'+directory+'/odd/text/'+code+'_SND.txt'));
  for(const [id,stem] of [[136,'THUD1'],[128,code==='WA'?'GROW2':'STRETCH2'],[127,code==='WA'?'GROW2':'STRETCH1'],
   [55,'GROW2'],[82,code==='WA'?'GROW2':'MUTATE11'],[137,'TURKEY1'],[17,'COW']]){
   w.shelfSound.selectEgg(code);init(w);
   assert.equal(w.cat.sound.table.names[id],'SOUNDS\\'+stem+'.WAV');
   heard.length=0;ticks+=60000;cue(w,id);
   const expected=shared.get(stem)??eggWaves.get(code).get(stem);
   assert.deepEqual(heard,expected?[digest(expected)]:[],code+' '+id);
  }
 }
});

test('all thirteen selected Cat tables resolve Scary roars from their authored egg modules',{skip:!existsSync(new URL('index.json',tree))&&'Original Oddballz tables unavailable'},async()=>{
 const [{initializeOddballzCatSound:init,playOddballzCatSound:cue}]=await modules();
 const {read,bundle}=stockSharedWaveBundle([]),files=bundle.manifest.files,previous=bundle.file,raw=new Map();
 const tables=new Map(),expected=new Map();bundle.manifest.eggs=[];
 for(const {code,egg} of JSON.parse(read('index.json')).creatures){
  const dir=egg.split('/').pop();bundle.manifest.eggs.push({code,sourceModule:'EGGZ/'+dir+'/'+dir+'.ODD'});
  const table=read(egg+'/odd/text/'+code+'_SND.txt');tables.set(code,table);
  const stems=table.toString('latin1').split(/\r?\n/).slice(245,247).map(name=>name.trim().split('\\').at(-1).slice(0,-4));
  const hashes=[];
  for(const stem of stems){
   const path='sounds/'+stem+'.wav',owner=['odd','odx'].map(ext=>egg+'/'+ext).find(m=>existsSync(new URL(m+'/'+path,tree)));
   if(!owner){assert.equal(code,'SM');hashes.push(null);continue;}
   const row=JSON.parse(read(owner+'/module.json')).entries.find(r=>r.file===path&&r.type==='WAV');
   const key='cat-waves/'+code+'/'+stem;raw.set(key,read(owner+'/'+path));
   files[key]={size:row.size,resource:{size:row.size,sha256:row.sha256},source:{module:owner,path,type:'WAV',name:stem}};
   hashes.push(row.sha256);
  }
  expected.set(code,hashes);
 }
 bundle.file=key=>raw.get(key)??previous(key);
 const resources=await loadOddballzShelfWaves(bundle),w=stage(),heard=[];let now=100;
 w.shelfSound=createOddballzShelfSound(resources,{running:true,playWave(bytes){if(bytes)heard.push(createHash('sha256').update(bytes).digest('hex'));return 1;}},w.random,()=>now);
 w.shelfSound.bindShell(w.shell);assert.equal(tables.size,13);
 for(const [code,table] of tables){
  const path='\\ptzfiles\\odd\\'+code.toLowerCase()+'\\'+code.toLowerCase()+'_snd.txt';
  w.cat.being.model.sounds=path;w.scene.catSoundTables.set(path,table);w.shelfSound.selectEgg(code);init(w);
  for(const [i,hash] of expected.get(code).entries()){
   now+=60000;heard.length=0;cue(w,244+i);assert.deepEqual(heard,hash?[hash]:[],code+' slot '+(244+i));
  }
 }
 const wa='cat-waves/WA/WA_ROAR1';files[wa].source.module='eggs/WALRET/odd';
 await assert.rejects(loadOddballzShelfWaves(bundle));
 delete files[wa];assert.equal((await loadOddballzShelfWaves(bundle)).eggWaves.get('WA')?.has('WA_ROAR1')??false,false);
});
