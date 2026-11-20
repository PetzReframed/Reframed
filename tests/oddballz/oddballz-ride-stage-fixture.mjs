import assert from 'node:assert/strict';
import {clearOddballzFilmstrip,moveOddballzSprite,queueOddballzFilmstrip} from '../../web/oddballz/egg.js';
import {putOddballzPhysicalInShelf} from '../../web/oddballz/physical-owner.js';
import {clearOddballzScript} from '../../web/oddballz/script.js';
import {setOddballzGlobal} from '../../web/oddballz/states.js';

export function walretRidesLooseToy(hatch,type){
 const game=hatch(),{w,step}=game,cat=w.cat,{sprite,body}=cat.being,toy=w.resolveSprite(type);
 assert.equal(toy.holder,w.shelf);
 // Start from the saved walking observation, immediately before local25 samples
 // the target again. The hatched Cat and the toy use their stock assets.
 putOddballzPhysicalInShelf(toy,0,w);w.centreCat(450,250);
 moveOddballzSprite(toy,cat.middle.x-12,cat.middle.y,w.stage);
 if(type===21){
  // This saved walking observation starts with the Pogo loose and discharged.
  // 1158:7e11 queues TiredA on discharge; the ordinary toy ticks publish it.
  clearOddballzFilmstrip(toy.player);queueOddballzFilmstrip(toy.player,'TiredA');
 }
 clearOddballzScript(sprite,2,body);cat.gs.state=15;cat.sm.state=25;
 cat.targetType=cat.field94b5=type;cat.field94a1=1;cat.field94a3=toy.middle.x;cat.field94a5=toy.middle.y;
 body.state[9]=0;
 step();assert.deepEqual([cat.gs.state,cat.sm.state,cat.z],[23,68,5000]);
 assert.ok(sprite.history.includes(702),'stock jump action was issued');
 let landed=false,balanced=false;
 for(let ticks=0;ticks<200&&cat.gs.state===23;ticks++){
  if(cat.field93a3&&sprite.lookSprite===w.resolveSprite(5))landed=true;
  if(sprite.history.includes(612)){balanced=true;break;}
  step();
 }
 assert.ok(landed,'stock jump action emitted its landing cue and tracked the cursor');
 assert.ok(balanced,'the toy kept the rider through a complete jump');
 return game;
}

export function walretApproachesBall(hatch){
 const {w,step}=hatch(),cat=w.cat,{sprite}=cat.being,ball=w.resolveSprite(17);
 // A play decision for the shelved Ball is the setup. The real global15
 // receiver starts alignment and then admits the ordinary walking gait.
 cat.targetType=17;clearOddballzScript(sprite,1,cat.being.body);setOddballzGlobal(w,15);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field94b5],[15,24,17]);
 putOddballzPhysicalInShelf(ball,0,w);
 moveOddballzSprite(ball,cat.middle.x-180,cat.middle.y,w.stage);
 const seen=new Set();let armed=false;
 for(let i=0;i<240;i++){
  seen.add(cat.gs.state+'/'+cat.sm.state);
  if(cat.field94a1===1)armed=true;
  if(cat.gs.state===23||cat.gs.state!==15)break;
  step();
 }
 const evidence=JSON.stringify({states:[...seen],history:[...cat.sm.history],target:cat.targetType,walking:cat.field94b5,passes:cat.field93e7,cat:cat.middle,ball:ball.middle,bodyState:sprite.current,actions:[...sprite.history]});
 assert.ok(seen.has('15/25')&&armed,evidence);
 assert.deepEqual([cat.gs.state,cat.sm.state],[23,68],evidence);
}

export function takeAndReturnMetalBall(start){
 const {w,pointer,step}=start(),ball=w.resolveSprite(17);
 w.publishShelfContents();const socket={...ball.middle},seen=(id)=>w.cat.heard.some(row=>row[0]==='event'&&row[1]===id);
 pointer.moveTo(socket.x,socket.y);step();pointer.leftDown();step();
 assert.equal(ball.held,1);assert.equal(ball.holder,null);assert.ok(seen(67));
 assert.equal(ball.soundRequest.id,98);assert.equal(ball.player.current,ball.player.strip.named('GrabbedA').index);
 pointer.moveTo(300,100);step();step();pointer.leftUp();step();
 assert.equal(ball.held,0);assert.equal(ball.holder,null);assert.ok(seen(70));
 assert.equal(ball.soundRequest.id,5);assert.equal(ball.player.current,ball.player.strip.named('DroppedA').index);
 pointer.moveTo(ball.middle.x,ball.middle.y);step();pointer.leftDown();step();assert.equal(ball.held,1);
 pointer.moveTo(socket.x,socket.y);step();pointer.leftUp();step();
 assert.equal(ball.holder,w.shelf);assert.equal(ball.shown,0);assert.equal(ball.soundRequest.id,99);assert.ok(seen(68));
}
