import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP,pushOddballzScript} from '../../web/oddballz/script.js';
import {stepOddballzFetch,stepOddballzFetchReturn} from '../../web/oddballz/fetch.js';
import {stepOddballzGatheringReturn} from '../../web/oddballz/gathering-return.js';

function fixture(draws=[]){
 const owners=Array.from({length:27},(_,id)=>createOddballzSprite(id)),cat=createOddballzCat();
 const sprite=createOddballzScriptSprite({next:()=>0});
 const body={state:new Int16Array(0x5cc),ballCount:67,defaultGlue:0,frameFlags:()=>0,endOfUpdate(){},alignedFrame(){}};
 const row={count:1,offset:0,start:sprite.any,end:sprite.any,glue:0};
 sprite.library={actions:Array(940).fill(row),pool:[5,OP.startPos,20,21,OP.endPos]};
 sprite.trace=[];cat.being={sprite,body,model:{extraSounds:0}};cat.sliders=Array.from({length:16},()=>({value:50}));
 cat.rect={left:10,top:20,right:30,bottom:40};
 const calls=[],local=id=>calls.push(['local',id]),global=id=>calls.push(['global',id]);
 const w={cat,stage:{width:320,height:240},resolveSprite:id=>owners[id],afterScript(){},
  random:{next(){assert.ok(draws.length,'unexpected fetch RNG draw');return draws.shift();}}};
 return {cat,owners,sprite,body,w,local,global,calls};
}

test('Fetch selects a released or hand-held stock toy in original type order and returns to idle when all are stored',()=>{
 const f=fixture([1]),{cat,owners,w,local,global,calls}=f;
 for(let id=16;id<=26;id++)owners[id].holder=owners[[1,3,4][id%3]];
 cat.targetType=5;stepOddballzFetch(w,true,false,local,global);
 owners[18].holder=null;owners[23].holder=owners[5];
 stepOddballzFetch(w,true,false,local,global);
 assert.deepEqual([cat.field94b5,cat.targetType,cat.field9503,cat.field94bb],[23,23,23,1]);
 cat.targetType=18;stepOddballzFetch(w,true,false,local,global);
 assert.deepEqual([cat.field94b5,cat.field9503,calls],[18,18,[['global',5],['local',24],['local',24]]]);
});

test('Fetch local 72 rolls for movement only when the retrieved toy leaves its saved point',()=>{
 const draws=[10,49],{cat,owners,sprite,body,w,local,global,calls}=fixture(draws);
 cat.field9503=23;cat.field93a5=65;cat.field93a7=40;cat.field93a3=0;
 owners[23].middle={x:65,y:40};
 pushOddballzScript(sprite,[17,18,19],body);
 stepOddballzFetchReturn(w,72,false,false,local,global);
 assert.deepEqual(draws,[10,49]);
 owners[23].middle.x++;
 stepOddballzFetchReturn(w,72,false,false,local,global);
 assert.deepEqual(draws,[49]);
 owners[23].middle.x--;
 stepOddballzFetchReturn(w,72,false,false,local,global);
 assert.deepEqual([cat.field93a3,draws,calls],[0,[],[['global',30]]]);
});

test('Fetch records and watches the returned Atomic Ball after the copy lookup changes',()=>{
 const draws=[10],{cat,owners,sprite,body,w,local,global,calls}=fixture(draws);
 const returned=owners[19],other=createOddballzSprite(19);
 returned.middle={x:65,y:40};other.middle={x:200,y:100};returned.field5f=1;
 cat.gs.state=30;cat.sm.state=71;cat.field9503=cat.attachedType=19;cat.attachedSprite=returned;
 w.resolveSprite=type=>type===19?(cat.attachedSprite??other):owners[type];
 sprite.library.actions[703]={...sprite.library.actions[703],offset:sprite.library.pool.length};
 sprite.library.pool.push(6,OP.startPos,OP.cueCode,2,110,OP.endPos);
 stepOddballzGatheringReturn(w,true,false,local,global);
 assert.deepEqual([cat.attachedType,returned.field5f,cat.returnedAtomicBall===returned],[0,0,true]);
 for(let tick=0;tick<4&&!calls.length;tick++)stepOddballzGatheringReturn(w,false,false,local,global);
 assert.deepEqual(calls.splice(0),[['local',72]]);
 assert.deepEqual([cat.field93a5,cat.field93a7],[65,40]);

 cat.sm.next=72;stepOddballzGatheringReturn(w,false,true,local,global);
 cat.sm.state=72;cat.field93a3=0;
 // Keep the wait animation running through both movement polls. Its first frame may be consumed by alignment.
 pushOddballzScript(sprite,[17,18,19,20,21],body);
 other.middle.x++;
 stepOddballzFetchReturn(w,72,false,false,local,global);
 assert.deepEqual(draws,[10],'movement of the other copy does not trigger the native roll');
 returned.middle.x++;
 stepOddballzFetchReturn(w,72,false,false,local,global);
 assert.deepEqual(draws,[],'movement of the returned copy triggers the native roll');
 assert.deepEqual(calls,[]);
 stepOddballzFetchReturn(w,72,false,true,local,global);
 assert.equal(cat.returnedAtomicBall,null);
});

test('Fetch local 73 checks the physical Cat rectangle inclusively before choosing the fling',()=>{
 const draws=[49],{cat,owners,sprite,body,w,local,global,calls}=fixture(draws);
 owners[5].middle={x:31,y:40};cat.field93a3=0;
 pushOddballzScript(sprite,[17,18,19],body);
 stepOddballzFetchReturn(w,73,false,false,local,global);
 assert.deepEqual(draws,[49]);
 owners[5].middle.x=30;
 stepOddballzFetchReturn(w,73,false,false,local,global);
 assert.deepEqual([cat.field93a3,draws,calls],[1,[],[['local',74]]]);
});
