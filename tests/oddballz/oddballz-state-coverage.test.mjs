// The creature's state table (10c0:0158 global, 10c0:3c0b local): the states closed last. Global 22 failSafe
// (10a8:0000), local 65 failSafeState (10a8:002f), local 100 shootGrubs (1198:1389), and globals 2 and 16 and locals
// 5, 6, 9, 12 and 38 with a target the dispatch once refused. The creatures are built here from made-up inputs; only
// the last test reads the asset tree (resources/oddballz/) and is skipped, with the reason, when it is absent.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readdirSync,readFileSync} from 'node:fs';
import {createOddballzCat,setOddballzGlobal,tickOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP,playOddballzAction,readOddballzScripts} from '../../web/oddballz/script.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';

// A creature with a two-frame script for every action, out of its egg, and one sprite of each type a response can
// name as its source (10e0:3aa5): the Shelf 1, the hand 5, the creature 8, a Grub 9, an eye 12, 14, the Grub Jar 15
// and the Light Switch 26, with the Shelf's store 3 and Limbo 4 as holders.
function fixture({retail=false}={}){
 const cat=createOddballzCat(),sprite=createOddballzScriptSprite({next:()=>0});
 sprite.fudgers=createOddballzScriptFudgers();
 const body={state:new Int16Array(0x5cc),defaultGlue:0,ballCount:67,lookPoint:()=>({x:50,y:50}),alignedFrame(){},endOfUpdate(){}};
 sprite.library={actions:Array(1000).fill({count:1,start:sprite.any,end:sprite.any,offset:0,glue:0}),pool:[5,OP.startPos,31,32,OP.endPos]};
 cat.being={sprite,body,model:{swatType:0}};
 cat.being.scriptBounds=cat.rect={left:25,top:30,right:60,bottom:80};
 cat.sliders=Array.from({length:15},()=>({value:50}));
 const owners=new Map([1,3,4,5,8,9,12,14,15,26].map(id=>[id,createOddballzSprite(id)]));
 for(const owner of owners.values()){owner.middle={x:300,y:200};owner.holder=null;}
 let draws=0;
 const w={cat,retail,stage:{width:800,height:600},shell:{leftDouble:[0],left:[0],right:[0]},cursorGo(){},afterScript(){},
  resolveSprite:id=>owners.get(id),random:{next(){draws++;return 99;}}};
 return{cat,sprite,body,w,owners,draws:()=>draws};
}
// The local machine already in a state, about to run its entering call on the next creature update.
function enterLocal(cat,state){cat.sm.state=state;cat.sm.entering=1;}
// Idling in a world without the event processor: global 5 with the passTheTime stand-in, local 21.
const idle=cat=>[cat.gs.state,cat.sm.state];

test('global 22 failSafe enters local 65, which clears the script and its layers, plays action 373 and then idles',()=>{
 const {cat,sprite,w,draws}=fixture();
 sprite.layerFirst.fill(7,0,3);sprite.layerRepeat.fill(4,0,3);
 setOddballzGlobal(w,22);
 assert.equal(sprite.history[0],373);
 assert.deepEqual(Array.from(sprite.layerFirst.slice(0,3)),[-1,-1,-1]);
 assert.deepEqual(Array.from(sprite.layerRepeat.slice(0,3)),[0,0,0]);
 assert.ok(sprite.updates>0,'the entering call goes on to the script');
 let ticks=0;
 while(cat.gs.state===22&&ticks<40){assert.equal(cat.sm.state,65);tickOddballzCat(w);ticks++;}
 assert.deepEqual(idle(cat),[5,21]);
 assert.deepEqual([cat.gs.history[0],cat.gs.history[1],cat.sm.history[0],cat.sm.history[1]],[5,22,21,65]);
 assert.equal(sprite.history[0],373,'no other action is played');
 assert.equal(draws(),0,'10a8:002f draws no random number');
});

test('local 100 shootGrubs idles at once in the Starter Kit without advancing the script',()=>{
 const {cat,sprite,w}=fixture({retail:false});
 enterLocal(cat,100);tickOddballzCat(w);
 assert.deepEqual(idle(cat),[5,21]);assert.equal(sprite.updates,0);
});

test('retail local 100 shootGrubs only advances the script: it never changes state, and not at all on leaving',()=>{
 const {cat,sprite,body,w,draws}=fixture({retail:true});
 playOddballzAction(sprite,7,-1,body);
 enterLocal(cat,100);tickOddballzCat(w);
 assert.ok(sprite.updates>0,'the entering call advances the script in the retail program');
 cat.sm.entering=0;
 for(let tick=0;tick<12;tick++){
  const before=sprite.updates;tickOddballzCat(w);
  assert.ok(sprite.updates>before);assert.deepEqual(idle(cat),[0,100]);
 }
 const before=sprite.updates;
 cat.sm.leaving=1;tickOddballzCat(w);cat.sm.leaving=0;
 assert.equal(sprite.updates,before);assert.deepEqual(idle(cat),[0,100]);
 assert.equal(sprite.history[0],7,'no action of its own');assert.equal(draws(),0);
});

for(const type of [0,5,8,14,15,26])test('Starter Kit global 2 hasVictim idles whatever the target, here type '+type,()=>{
 const {cat,sprite,w}=fixture({retail:false});
 cat.targetType=type;setOddballzGlobal(w,2);
 assert.deepEqual(idle(cat),[5,21]);assert.equal(sprite.updates,0);
});

for(const type of [8,14,15,26])test('global 16 chasing reads the holder of any target: type '+type+' in Limbo sends the creature to idling',()=>{
 const {cat,w,owners}=fixture({retail:true});
 owners.get(type).holder=owners.get(4);
 cat.targetType=type;setOddballzGlobal(w,16);
 assert.deepEqual(idle(cat),[5,21]);
 assert.deepEqual([cat.gs.history[0],cat.gs.history[1]],[5,16]);
});

for(const local of [5,6,9,12])for(const type of [5,8,14,15,26])
test('Starter Kit local '+local+' idles on entry with target type '+type+' instead of stopping the playpen',()=>{
 const {cat,sprite,w}=fixture({retail:false});
 // Locals 5 and 6 throw the actor they saved (+358, 10c8:24b8) when they are left.
 cat.targetType=type;cat.field94d1=type;
 enterLocal(cat,local);tickOddballzCat(w);
 assert.deepEqual(idle(cat),[5,21]);
 assert.deepEqual([cat.sm.history[0],sprite.updates,cat.attachedType],[21,0,0]);
});

test('retail local 6 wrestling idles for the Shelf itself before reading a holder or attaching it',()=>{
 const {cat,sprite,w,owners}=fixture({retail:true});
 cat.targetType=1;cat.field94d1=9;
 enterLocal(cat,6);tickOddballzCat(w);
 assert.deepEqual(idle(cat),[5,21]);
 assert.deepEqual([cat.attachedType,sprite.updates],[0,0]);
 assert.ok(!owners.get(1).field5f);
});

test('local 38 begs toward the hand (type 5) as it does toward a toy: it looks at it and starts action 593',()=>{
 const {cat,sprite,w,owners,draws}=fixture({retail:false});
 cat.targetType=5;
 enterLocal(cat,38);tickOddballzCat(w);
 assert.deepEqual(idle(cat),[0,38]);
 assert.equal(sprite.lookSprite,owners.get(5));
 assert.deepEqual([sprite.history[0],cat.field93a3,draws()],[593,1,1]);
});

const tree=new URL('../../resources/oddballz/',import.meta.url);
const reason=!existsSync(new URL('index.json',tree))&&'Original Oddballz assets are unavailable';
test('the tree: every creature\'s script library has the fail-safe action 373 with a variant to play',{skip:reason},()=>{
 const libraries=[new URL('common/retail/scripts/ODD.json',tree)];
 for(const egg of readdirSync(new URL('eggs/',tree))){
  const scripts=new URL('eggs/'+egg+'/odd/scripts/',tree);
  if(!existsSync(scripts))continue;
  for(const name of readdirSync(scripts))if(/\.json$/i.test(name))libraries.push(new URL(name,scripts));
 }
 assert.ok(libraries.length>1,'no egg script library found');
 for(const url of libraries){
  const row=readOddballzScripts(new Uint8Array(readFileSync(url))).actions[373];
  assert.ok(row&&row.count>=1,url.pathname+' has no action 373');
 }
});
