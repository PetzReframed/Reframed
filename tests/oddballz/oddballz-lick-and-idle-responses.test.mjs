import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {stockSharedWaveBundle} from './oddballz-stock-wave-fixture.mjs';
import {initializeOddballzCatSound} from '../../web/oddballz/cat-sound.js';
import {createOddballzShelfSound,loadOddballzShelfWaves} from '../../web/oddballz/shelf-sound.js';
import {processOddballzCatEvents} from '../../web/oddballz/cat-events.js';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzScriptSprite,pushOddballzScript,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';

function respond(event,id,licks,bindSound){
 const random={next:()=>0},cat=createOddballzCat(),sprite=createOddballzScriptSprite(random),shell={};
 const body={state:new Int16Array(0x5cc),defaultGlue:0,ballCount:67,endOfUpdate(){},frameFlags:()=>0};
 const row={start:sprite.any,end:sprite.any,count:1,offset:0,glue:0};
 sprite.library={actions:{554:row,984:row,985:row,991:row,992:row},pool:[5,OP.startPos,15,16,OP.endPos]};sprite.trace=[];
 cat.being={sprite,body,scriptBounds:cat.rect,model:{field7881:0}};
 cat.field9273=-1;cat.field94e3=licks;cat.events[0]=event;cat.inEgg=0;
 // Local 79 clears with mode zero: it finishes the interrupted script first.
 pushOddballzScript(sprite,[10,11,OP.actionDone],body);
 const sounds=[];
 if(!bindSound)cat.sound={requestDefaults:{field3a:0,field3c:12,field40:97,field44:95},
  admit(request,owner){assert.equal(owner,shell);sounds.push({...request});}};
 let updates=0;
 const w={cat,random,shell,afterScript(){updates++;},brain:{pendingCount:0,chooseEvent:e=>[0,e,id,-1,-1,80,0]}};
 if(bindSound)bindSound(w);
 processOddballzCatEvents(w);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field9273,cat.emotionCooldown,updates],[26,79,id,112,1]);
 assert.equal(cat.targetType,event===9?1:event===97?25:event===149?22:8);assert.equal(sprite.lookSprite,0);
 return{actions:sprite.trace.filter(row=>row[0]==='play').map(row=>row[1]),sounds};
}

test('Walret response 203 submits the original retail Wave only while licks remain',
 {skip:!existsSync(new URL('../../resources/oddballz/index.json',import.meta.url))&&'Original Oddballz tables unavailable'},async()=>{
 const {read,bundle,hashes}=stockSharedWaveBundle(['LO_TRIP1']);
 const resources=await loadOddballzShelfWaves(bundle),heard=[];
 const path='\\ptzfiles\\odd\\wa\\wa_snd.txt',table=read('eggs/WALRET/odd/text/WA_SND.txt');
 const bindSound=w=>{
  w.cat.being.model.sounds=path;w.scene={catSoundTables:new Map([[path,table]])};w.shell.active=true;
  w.shelfSound=createOddballzShelfSound(resources,{running:true,playWave(bytes){
   if(bytes)heard.push(createHash('sha256').update(bytes).digest('hex'));return 1;
  }},w.random,()=>570);
  w.shelfSound.bindShell(w.shell);w.shelfSound.selectEgg('WA');initializeOddballzCatSound(w);
 };
 assert.deepEqual(respond(97,203,8,bindSound).actions,[554,554]);
 assert.deepEqual(heard,[hashes.get('LO_TRIP1')]);
 heard.length=0;
 assert.deepEqual(respond(97,203,12,bindSound).actions,[]);
 assert.deepEqual(heard,[]);
});

test('response 203 counts remaining Lollipop licks and plays the selected Cat cue once',()=>{
 for(const [event,licks,count] of [[97,0,10],[97,8,2],[97,10,0],[97,-1,0],[170,10,1]]){
  const {actions,sounds}=respond(event,203,licks);
  assert.deepEqual(actions,Array(count).fill(554));
  assert.deepEqual(sounds,count?[{loop:0,pan:12,pitch:97,volume:95,id:64,filenameFlag:0}]:[]);
 }
});

test('response 283 enters the emotional reaction and plays action 985 without a direct sound',()=>{
 const {actions,sounds}=respond(170,283,0);
 assert.deepEqual(actions,[985]);assert.deepEqual(sounds,[]);
});

test('camera responses 289 and 290 each play their original local 79 pose',()=>{
 for(const [response,action] of [[289,991],[290,992]]){
  const result=respond(9,response,0);
  assert.deepEqual(result.actions,[action]);assert.deepEqual(result.sounds,[]);
 }
});

test('Snow spray event 149 dispatches response 282 to action 984 without training the Cat',()=>{
 let cat,previous;
 const {actions,sounds}=respond(149,282,0,w=>{
  cat=w.cat;previous=cat.learningPacket?.slice();
 });
 assert.deepEqual(actions,[984]);assert.deepEqual(sounds,[]);
 assert.deepEqual(cat.learningPacket,previous);
 assert.deepEqual(cat.responsePacket.slice(0,3),[22,149,282]);
});
