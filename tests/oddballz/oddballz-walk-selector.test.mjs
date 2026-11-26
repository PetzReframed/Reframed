// Local 25 (performLocomote), 10f0:05e6: the movement table at 0f52 and the
// arrival table at 1f7b. Component tests on a Cat built here: no original
// file is read, so nothing is skipped when resources/oddballz is absent.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {oddballzWalkApproach,stepOddballzLocomotion} from '../../web/oddballz/locomotion.js';
import {createOddballzScriptSprite} from '../../web/oddballz/script.js';

// A second writing of the decompiled switch on [bp-12], statement by
// statement, with the routine's own locals: [bp-10]/[bp-12] the yaw limits,
// [bp-0e] the contact test, and the four arguments of the +7c target call.
function decompiledApproach(movement,target,{retail,fear,site,runAcross}){
 const own=[1,1],twice=[2,1];
 let low=-0x60,high=0x60,inside='inside',width=own,height=own,divisor;
 switch(movement){
  case 1:
   if(target===0xf)divisor=3;
   else{width=height=twice;divisor=4;low=-0x80;high=0x80;}
   inside='notOutside';break;
  case 3:case 0x20:width=height=twice;divisor=4;inside='notOutside';break;
  case 5:case 7:divisor=4;break;
  case 0xc:
   if(retail){width=[1,2];divisor=10;}else divisor=4;
   break;
  case 0xd:case 0xe:divisor=3;break;
  case 0xf:width=height=[3,2];divisor=3;inside='notOutside';break;
  case 0x10:width=height=twice;divisor=1;low=-0x80;high=0x80;inside='chase';break;
  case 0x11:
   width=height=twice;
   if(target===1||fear!==0){divisor=4;inside='always';}
   else{divisor=5;inside='notOutside';}
   low=-0x80;high=0x80;break;
  case 0x14:width=height=twice;divisor=4;break;
  case 0x15:
   width=height=twice;divisor=4;low=-0x80;high=0x80;
   if(runAcross===1)inside='always';
   break;
  case 0x18:case 0x1e:case 0x1f:case 0x2a:divisor=4;inside='always';low=-0x80;high=0x80;break;
  case 0x1c:width=height=twice;divisor=4;low=-0x80;high=0x80;break;
  case 0x21:divisor=4;inside='always';break;
  case 0x24:
   divisor=4;
   if(site===0x4b){inside='never';low=-0x80;high=0x80;}
   break;
  case 0x27:case 0x28:divisor=3;low=-0x80;high=0x80;break;
  case 0x29:divisor=4;low=-0x80;high=0x80;inside='notOutside';break;
  default:divisor=4;
 }
 assert.equal(low,-high);
 return {width,height,divisor,limit:high,bounds:inside};
}

test('the walking movement table gives every global state and target type the decompiled rectangle, yaw limit and contact test',()=>{
 let pairs=0;
 // Movement 0 is a timed-out walk. Globals 1 to 43 are the whole state table.
 for(let movement=0;movement<=43;movement++)for(let target=0;target<=37;target++){
  pairs++;
  for(const retail of [true,false])for(const fear of [0,1,2,3])for(const site of [0,75,76,87,88])for(const runAcross of [0,1]){
   const fields={retail,fear,site,runAcross};
   const expected=decompiledApproach(movement,target,fields),actual=oddballzWalkApproach(movement,target,fields);
   // Global 33 replaces its yaw limit by the Magnet site after the table.
   if(movement===33)actual.limit=expected.limit;
   assert.deepEqual(actual,expected,`global ${movement}, target ${target}, ${JSON.stringify(fields)}`);
  }
 }
 assert.equal(pairs,44*38);
 const playing={width:[3,2],height:[3,2],divisor:3,limit:96,bounds:'notOutside'},fields={retail:true,fear:0,site:0,runAcross:0};
 assert.deepEqual(oddballzWalkApproach(15,13,fields),playing); // playing, right eye
 assert.deepEqual(oddballzWalkApproach(15,8,fields),playing);  // playing, the creature itself
});

// A Cat of 20 by 20 at (100, 100) on a 320 by 240 stage, in local 25 with an
// empty script. The target stands on the Cat's middle, so each update ends
// its script in contact with the target. The rectangle a walk asks for is
// pushed when a script ends and read by the script update after it, so
// boxes shows it on the second update. The Cat is a physical sprite of type
// 8 (its table 10c0:53d5 keeps the inherited +100 and +184), as in the game.
function walker(draws,state,target){
 const cat=Object.assign(createOddballzSprite(8),{middle:{x:100,y:100},baseSize:{width:20,height:20},rect:{left:90,top:90,right:110,bottom:110},
  gs:{state},sm:{state:25},sliders:Array.from({length:15},()=>({value:50})),
  targetType:target,field94b5:target,field94b7:1,field93a9:64,field94a1:0,field94b1:0,field94b9:0,field93e7:0});
 const owners=new Map(Array.from({length:37},(_,i)=>[i+1,{type:i+1,holder:null}]));
 owners.set(8,cat);owners.get(1).rect={left:80,right:200,top:40,bottom:160};owners.set(6,createOddballzSprite(6));
 if(target!==8){
  const owner=createOddballzSprite(target);owner.middle={x:100,y:100};owners.set(target,owner);
 }
 const w={cat,retail:true,stage:{width:320,height:240},shell:{navigationRect:{left:0,top:0,right:0,bottom:0}},
  resolveSprite:type=>owners.get(type),afterScript(){},
  random:{next(){assert.ok(draws.length,'unexpected walking draw');return draws.shift();}}};
 const sprite=createOddballzScriptSprite({next:()=>0});
 sprite.random=w.random;
 sprite.library={actions:Array(1030).fill({start:sprite.any,end:sprite.any,count:1,offset:0}),pool:[4,30000,0,30064]};
 sprite.fudgers=createOddballzScriptFudgers();sprite.targetSprite=owners.get(target);
 const boxes=[];
 const body={state:new Int16Array(0x5cc),endOfUpdate(){},alignedFrame(){},defaultGlue:0,ballCount:67,
  predictionPoint:()=>cat.middle,resolveSprite:w.resolveSprite,aimAtTarget(){},
  targetRectangle(width,height,divisor){boxes.push([width,height,divisor]);return cat.rect;}};
 cat.being={sprite,body,model:{swatType:0}};
 if(state===15){
  // The play approach starts from walking pose 169.
  sprite.current=169;sprite.states=170;sprite.transitions=new Int16Array(sprite.states*sprite.states);
 }
 const changes=[];
 const tick=()=>stepOddballzLocomotion(w,false,false,id=>changes.push(['local',id]),id=>changes.push(['global',id]));
 return {w,cat,owners,sprite,boxes,changes,tick};
}

test('soak, Honker and Dynaroo: playing toward the detached right eye (global 15, target 13) walks and arrives at swatting',()=>{
 const draws=[99,99],{cat,boxes,changes,tick}=walker(draws,15,13);
 tick();
 // Case 0f leaves a detached eye untracked.
 assert.deepEqual([cat.field94b9,cat.field94a1,changes],[1,0,[]]);
 tick();
 assert.deepEqual(boxes.at(-1),[30,30,3]);
 assert.deepEqual([cat.field94b9,cat.field94a1,changes,draws],[0,0,[['local',54]],[]]);
});

test('soak, Jester: playing with the creature itself as the target (global 15, target 8) walks, tracks the target and arrives at swatting',()=>{
 const draws=[99,99],{cat,boxes,changes,tick}=walker(draws,15,8);
 tick();
 // Type 8 is none of the untracked targets of case 0f.
 assert.deepEqual([cat.field94b9,cat.field94a1,cat.field94a3,cat.field94a5,cat.field7e67,changes],[1,1,100,100,0,[]]);
 tick();
 assert.deepEqual(boxes.at(-1),[30,30,3]);
 // The target has not moved (+7e67 clear), so the walk goes on and arms the tracking again before it arrives.
 assert.deepEqual([cat.field94b9,cat.field94a1,changes,draws],[0,1,[['local',54]],[]]);
});

test('playing (global 15) leaves the Shelf and a Robo Pogo charged above 41 untracked, and walks to Robo Pogo with gait 5',()=>{
 // 10f0:1098: the Shelf. A target on the Shelf is faced from the side (yaw of 64 or more).
 const shelf=walker([99],15,1);shelf.cat.being.body.state[9]=64;shelf.tick();
 assert.deepEqual([shelf.cat.field94b9,shelf.cat.field94a1],[1,0]);
 // 10f0:1059..1097: +1f4 of Robo Pogo (1158:c8c8, its +7f73) above 41.
 for(const [charge,tracked] of [[42,0],[41,1]]){
  const pogo=walker([99],15,21);pogo.owners.get(21).field7f73=charge;pogo.tick();
  assert.deepEqual([pogo.cat.field94b9,pogo.cat.field94a1],[1,tracked]);
 }
 // 10f0:35cf..364b: out of contact, the walk to Robo Pogo plays gait 5 after the navigation and contact rolls alone.
 const draws=[99,99],far=walker(draws,15,21);far.owners.get(21).field7f73=0;far.owners.get(21).middle={x:200,y:100};far.tick();
 assert.deepEqual([far.cat.field94b9,far.cat.field94bd,far.sprite.history[0],far.changes,draws],[0,5,5,[],[]]);
});

test('a walker can follow an occupied Robo Pogo and mount a different free copy',()=>{
 for(const sameCopy of [true,false]){
  const {w,cat,owners,changes,tick}=walker([99,99],15,21);
  const target=owners.get(21);
  target.field7f73=0;
  const rider={cat:{ridingToy:sameCopy?target:createOddballzSprite(21)}};
  w.units=[rider,w];
  tick();
  assert.equal(cat.field94a1,1,'the walker still tracks a ridden Pogo');
  cat.being.body.state[9]=129;
  tick();
  assert.equal(changes.some(([kind,state])=>kind==='global'&&state===23),!sameCopy);
 }
});

test('a walker can follow a ridden or held Seismo-Ball and mount a free copy',()=>{
 for(const occupant of ['rider','holder','separate copy']){
  const {w,cat,owners,changes,tick}=walker(Array(14).fill(99),15,17);
  const target=owners.get(17);
  const other={cat:{ridingToy:occupant==='rider'?target:createOddballzSprite(17)}};
  if(occupant==='holder')target.field5f=1;
  w.units=[other,w];
  tick();
  assert.equal(cat.field94a1,1,'the walker still follows the Seismo-Ball');
  cat.being.body.state[9]=129;
  tick();
  assert.equal(changes.some(([kind,state])=>kind==='global'&&state===23),occupant==='separate copy');
 }
});

test('a blind Cat (global 27) reaching its eye takes the default rectangle and arrives at local 80',()=>{
 const draws=[99,99],{cat,boxes,changes,tick}=walker(draws,27,13);
 tick();
 assert.deepEqual([cat.field94b9,changes],[1,[]]);
 tick();
 assert.deepEqual([boxes.at(-1),cat.field94b9,changes,draws],[[20,20,4],0,[['local',80]],[]]);
});

test('a global state without an arrival case (26) takes the default: the hand moment of global 7',()=>{
 const draws=[99,99,2],{cat,boxes,changes,tick}=walker(draws,26,13);
 tick();
 assert.deepEqual([cat.field94b9,changes],[1,[]]);
 tick();
 assert.deepEqual([boxes.at(-1),cat.field94b9,changes,draws],[[20,20,4],0,[['global',7]],[]]);
 assert.deepEqual(cat.approach,{target:5,action:147,repeats:3,mode:1});
});

test('walking still stops for a global state outside the table of 43',()=>{
 for(const state of [0,44]){
  const draws=[99],{changes,tick}=walker(draws,state,13);
  assert.throws(tick,new RegExp('movement selector for global '+state+' and target 13'));
  assert.deepEqual([changes,draws],[[],[]]);
 }
});
