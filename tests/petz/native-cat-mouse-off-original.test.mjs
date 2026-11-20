import test from 'node:test';
import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {HUNTER,WORLD,POINTER,catMouseWorld,traceWorld} from './native-cat-mouse-fixture.js';

// Cats eat mice, off = original. The same recorded run three times: a male cat
// the test adopts, set to Liveliness 95 and Fullness 5 and knowing the Mouse
// (the cat the option would send hunting), in the Family Room with the start-up
// Mice, on the game's 1024 by 768 screen, the pointer resting on the floor.
//   absent: world.nativeCatsEatMice is not defined, as in every other test world;
//   off:    it is false, read through a counting getter (the game defines a getter too);
//   stub:   the port's rule is replaced through its seams by the original's
//           answers (not food; delete the eaten sprite), and reading the flag
//           throws.
// Every update's published frames, frame hash, random draw count and hash of
// the drawn values must be equal in the three runs, and so must every live
// actor's bytes at the end. The eat goal must never hold a Mouse, the cat must
// still stalk it as in the original, and the gates must have been reached: the
// stub is asked about a Mouse, and off reads the flag once per question.
const UPDATES=Number(process.env.PETZ_CAT_MOUSE_OFF_UPDATES??420),runs={};
function script(mode){
 return context=>observePlayerInteraction(context,async owners=>{
  const {world,heap,step}=owners,cat=catMouseWorld(owners),trace=traceWorld(world),lines=[];let reads=0,asked=0,mouseAsked=0,eatMouse=0,stalkMouse=0;
  cat.prepare({liveliness:95});
  // off: no seam; each question the rule is asked reads the flag once, through this getter.
  if(mode==='off')Object.defineProperty(world,'nativeCatsEatMice',{configurable:true,get(){reads++;return false;}});
  if(mode==='stub'){
   Object.defineProperty(world,'nativeCatsEatMice',{configurable:true,get(){throw Error('the flag was read');}});
   world.isNativeCatMouseFood=(_pet,sprite)=>{asked++;if(cat.mice.includes(sprite))mouseAsked++;return false;};world.takeNativeEatenMouseHome=()=>false;
  }
  for(let i=0;i<UPDATES;i++){
   step(`u${i}`,POINTER,false);lines.push(`${i} ${trace.line()}`);
   for(const goal of cat.goals())if(goal.mouse){if(goal.goal===23)eatMouse++;if(goal.plan===92)stalkMouse++;}
  }
  runs[mode]={lines,...trace.actors(heap),reads,asked,mouseAsked,eatMouse,stalkMouse,fullness:cat.fullness(),draws:trace.draws(),frames:trace.frames()};
  context.diagnostic(JSON.stringify({mode,reads,asked,mouseAsked,eatMouse,stalkMouse,fullness:cat.fullness(),draws:trace.draws(),frames:trace.frames(),last:lines.at(-1)}));
 },{...WORLD,primaryPet:HUNTER});
}
test('option absent',script('absent'));
test('option off',script('off'));
test('rule replaced by the original answers',script('stub'));
test('off, absent and the original answers give the same frames, random draws and actor bytes',()=>{
 const {absent,off,stub}=runs;assert.ok(absent&&off&&stub,'the three runs completed');
 for(const [name,run] of [['off',off],['stub',stub]]){
  assert.equal(run.lines.length,absent.lines.length);
  for(let i=0;i<absent.lines.length;i++)assert.equal(run.lines[i],absent.lines[i],`${name}: update ${i}`);
  assert.equal(run.masked,absent.masked,`${name}: every live actor byte but pointer tokens`);assert.equal(run.count,absent.count);
 }
 assert.ok(absent.draws>1000&&absent.frames>=UPDATES,'the run draws random numbers and publishes frames');
 for(const [name,run] of Object.entries(runs)){
  assert.equal(run.eatMouse,0,`${name}: the eat goal never holds a Mouse`);
  assert.ok(run.stalkMouse>0,`${name}: the cat still stalks the Mouse, as in the original`);
 }
 assert.ok(stub.mouseAsked>0,'the food gates were reached with a Mouse');
 assert.equal(off.reads,stub.asked,'off: each question the gates asked read the flag once, and nothing else differed');
 assert.equal('nativeCatsEatMice' in absent,false);assert.equal(absent.reads,0);
});
