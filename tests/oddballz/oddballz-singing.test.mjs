import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP,playOddballzLayeredAction,pushOddballzScript,readOddballzScripts} from '../../web/oddballz/script.js';
import {createOddballzCat,tickOddballzCat} from '../../web/oddballz/states.js';
import {readOddballzSoundTable} from '../../web/oddballz/sound-table.js';
import {initializeOddballzCatSound} from '../../web/oddballz/cat-sound.js';
import {createOddballzShelfSound} from '../../web/oddballz/shelf-sound.js';
import {readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {readOddballzBallzFrames,readOddballzBallzHeader} from '../../web/oddballz/ballz.js';
import {stepOddballzGlobalSinging,stepOddballzSingASong} from '../../web/oddballz/singing.js';

function singing(draws=[]){
 const sprite=createOddballzScriptSprite({next:()=>0}),body={state:new Int16Array(0x5cc),ballCount:67,defaultGlue:0,endOfUpdate(){}};
 sprite.current=sprite.planned=24;sprite.any=0;sprite.trace=[];
 sprite.library={actions:Array(880).fill({count:1,start:24,end:24,offset:0,glue:0}),pool:[4,OP.startPos,31,OP.endPos]};
 const cat={being:{sprite,body,model:{singType:0}},songNotes:Int16Array.from({length:24},(_,i)=>870+i%9)};
 const w={cat,afterScript(){},random:{next(){assert.ok(draws.length,'unexpected song draw');return draws.shift();}}};
 return {w,cat,sprite,body};
}

test('Cat post-state layer cue 18 selects the original vocal pose and repeat count',()=>{
 for(const [type,layer,expected] of [[0,true,[841,1]],[1,true,[818,3]],[2,true,[857,1]],[3,true,[]],[1,false,[]]]){
  const {w,sprite,body,cat:{being}}=singing();
  w.cat=createOddballzCat();w.cat.being=being;being.model.vocalType=type;
  w.shell={leftDouble:[0],left:[1],right:[0]};
  w.cat.sm.state=22; // A live script frame returns before local 22's next decision.
  pushOddballzScript(sprite,[OP.cueCode,18,31,32],body);
  if(layer){
   sprite.library.pool.push(6,OP.startPos,OP.cueCode,18,32,OP.endPos);
   sprite.library.actions[735]={...sprite.library.actions[735],offset:4};
   playOddballzLayeredAction(sprite,735,0,1,1,body);
  }
  sprite.trace.length=0;tickOddballzCat(w);
  assert.equal(sprite.cues,1<<18);
  assert.equal(sprite.layerCues,layer?1<<18:0);
  assert.deepEqual(sprite.trace.filter(e=>e[0]==='layer play'),expected.length?
   [['layer play',0,expected[0],0,expected[1]]]:[]);
 }
});

test('singing global displays tip 9100 only on enabled entry before entering local 86',()=>{
 for(const enabled of [0,1]){
  const seen=[],tips={field7f73:enabled,showTip:id=>seen.push(id)};
  const w={resolveSprite(type){assert.equal(type,30);seen.push('lookup');return tips;}};
  stepOddballzGlobalSinging(w,1,n=>seen.push(n));stepOddballzGlobalSinging(w,0,assert.fail);
  assert.deepEqual(seen,enabled?['lookup','lookup',9100,86]:['lookup',86]);
 }
 const locals=[];
 stepOddballzGlobalSinging({resolveSprite:()=>null},1,id=>locals.push(id));
 assert.deepEqual(locals,[86]);
});

test('singing draws all 24 notes before scheduling the authored repeating actions',()=>{
 const notes=Array.from({length:24},(_,i)=>i);
 const draws=[49,74,9,0,4,...notes,10,10,74,19,74];
 const {w,cat,sprite}=singing(draws);cat.being.model.singType=1;
 stepOddballzSingASong(w,1,0,assert.fail);
 assert.deepEqual(draws,[]);assert.deepEqual([cat.field94e1,cat.field94df,cat.field9809,cat.field93e7],[879,1,5,0]);
 assert.deepEqual(Array.from(cat.songNotes),notes.map(n=>870+n%9));
 assert.deepEqual(sprite.trace.filter(row=>row[0]==='play').map(row=>row[1]),[879,714,879,879,879,459,216,216]);
});

test('singing cues select the first beat present and use the correct phrase for each song',()=>{
 const arrangements=[[0,0,0,1],[0,1,0,1],[0,0,1,0],[0,0,1,1],[0,0,1,2]];
 for(const [i,phrases] of arrangements.entries()){
  for(const [j,row] of phrases.entries()){
   const {w,cat,sprite,body}=singing();
   Object.assign(cat,{field93a3:1,field93e7:j,field9809:i+1,field94df:0});
   pushOddballzScript(sprite,[OP.cueCode,15,OP.cueCode,8,31,OP.cueCode,15,32,33],body);
   stepOddballzSingASong(w,0,0,assert.fail);stepOddballzSingASong(w,0,0,assert.fail);
   assert.equal(cat.field93e7,j+1);
   assert.deepEqual(sprite.trace.filter(e=>e[0]==='layer play').map(e=>e[2]),[cat.songNotes[8*row],cat.songNotes[8*row+7]]);
  }
 }
});

const walret=new URL('../../resources/oddballz/eggs/WALRET/odd/',import.meta.url),scp=new URL('scripts/WA.json',walret);
const jester=new URL('../../resources/oddballz/eggs/JESTER/odd/',import.meta.url);
test('Jester singing handler plays its authored accessory frames through the end of local clip 10',
 {skip:!existsSync(new URL('scripts/JE.json',jester))&&'Original Jester resources unavailable'},()=>{
 const {w,cat,sprite,body}=singing();
 const read=path=>readFileSync(new URL(path,jester));
 sprite.library=readOddballzScripts(read('scripts/JE.json'));
 cat.being.model=readOddballzLnzModel(read('lnz/JE.lnz'),readOddballzLnzModel(read('../../../common/base/lnz/MASTER.lnz')));
 assert.equal(cat.being.model.vocalType,2);
 const header=readOddballzBallzHeader(read('animations/ODD.bhd')),range=header.animations[10];
 const frames=readOddballzBallzFrames(read('animations/ODD10.bdt'),header,10);
 assert.deepEqual(range,{first:403,count:23});
 Object.assign(cat,{field93a3:1,field93e7:0,field9809:1,field94df:1});
 pushOddballzScript(sprite,[OP.cueCode,8,...Array(16).fill(31)],body);
 stepOddballzSingASong(w,0,0,assert.fail);
 assert.equal(sprite.layerAction[1],857);
 for(let expected=416;expected<=425;expected++){
  stepOddballzSingASong(w,0,0,assert.fail);
  assert.equal(body.state[0x46+1],expected);
  assert.equal(frames[expected-range.first].positions.length,3*header.balls);
 }
});
test('singing with vocal type two queues the special voice and the second animation layer',()=>{
 const {w,cat,sprite,body}=singing();
 const bytes=s=>new TextEncoder().encode(s+'\0');
 const model=readOddballzLnzModel(bytes('[Vocal Type]\n2\n[Sing Type]\n1'));
 cat.being.model=readOddballzLnzModel(bytes('[Sing Type]\nbad'),model);
 assert.deepEqual([model.vocalType,model.singType],[2,1]);
 Object.assign(cat,{field93a3:1,field93e7:0,field9809:1,field94df:1});
 pushOddballzScript(sprite,[OP.cueCode,8,31,32],body);
 stepOddballzSingASong(w,0,0,assert.fail);
 assert.deepEqual(sprite.trace.filter(e=>e[0]==='layer play').map(e=>e.slice(1,3)),[[0,764],[1,857]]);
});

test('singing Walret plays a note from its own SCP and sound table', {skip:!existsSync(scp)&&'Original Walret resources unavailable'},()=>{
 const {w,cat,sprite,body}=singing();
 sprite.library=readOddballzScripts(readFileSync(scp));
 const raw=readFileSync(new URL('text/WA_SND.txt',walret)),table=readOddballzSoundTable(raw,'');
 const waves=new Map();
 for(const name of table.names.slice(254,263)){
  const stem=name.split('\\').at(-1).slice(0,-4);
  if(!waves.has(stem))waves.set(stem,readFileSync(new URL('sounds/'+stem+'.wav',walret)));
 }
 const heard=[],filename='\\ptzfiles\\odd\\wa\\wa_snd.txt';
 w.random=sprite.random;w.shell={width:640,active:true};cat.middle={x:320,y:240};
 w.scene={catSoundTables:new Map([[filename,raw]])};cat.being.model.sounds=filename;
 w.shelfSound=createOddballzShelfSound({table:raw,bytes:new Map(),eggWaves:new Map([['WA',waves]])},
  {running:true,playWave(bytes,flags){if(bytes)heard.push([Buffer.from(bytes),flags]);return 1;}},w.random,()=>570);
 w.shelfSound.bindShell(w.shell);w.shelfSound.selectEgg('WA');initializeOddballzCatSound(w);
 Object.assign(cat,{field93a3:1,field93e7:0,field9809:1,field94df:0});
 pushOddballzScript(sprite,[OP.cueCode,8,...Array(64).fill(31)],body);
 stepOddballzSingASong(w,0,0,assert.fail);
 assert.equal(sprite.layerAction[0],870);
 const played=()=>sprite.trace.find(([kind,name])=>kind==='sound'&&/^sound(?:Play|Queue)/.test(name));
 for(let tick=0;tick<60&&!played();tick++)stepOddballzSingASong(w,0,0,assert.fail);
 assert.ok(played(),'the selected note has an authored sound verb');
 const stem=table.names[played()[2]].split('\\').at(-1);
 assert.match(stem,/^WA_SING[1-7]\.WAV$/);
 assert.deepEqual(heard,[[waves.get(stem.slice(0,-4)),7]]);
});
