import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
import {createOddballzEgg,createOddballzFilmstripPlayer} from '../../web/oddballz/egg.js';
import {createOddballzCat,ODDBALLZ_STATE,tickOddballzCat} from '../../web/oddballz/states.js';

function fixture(value){
 const cat=createOddballzCat(),egg=createOddballzEgg(),observed=[];
 cat.sm.state=ODDBALLZ_STATE.inEgg;
 cat.sliders=createOddballzCatSliderBank(()=>assert.fail('mode zero never reads the clock'));
 cat.sliders[7].setValue(value);
 egg.code='tiny';egg.player=createOddballzFilmstripPlayer({frames:['WobblesA','GrabbedA'].map(name=>({name,flags:4}))});
 const w={cat,egg,crate:{out:[{tray:1,slot:0}]},shell:{leftDouble:[0],left:[0],right:[0]},cursorGo(){},
  grabWait:0,retail:true,screenSaver:false,random:{next(){return 0;}},
  canHatch(code){observed.push(code);return false;}};
 return {w,cat,egg,observed};
}
test('Cat tick restores behind-Shelf depth only outside fear and without positive-area overlap',()=>{
 for(const [state,depth,left,top,expected] of [
  [5,-20000,19,10,-20000],[5,-20000,20,10,0],[5,-20000,10,20,0],
  [5,-20000,21,10,0],[17,-20000,21,10,-20000],[5,-10400,21,10,-10400]
 ]){
  const {w,cat}=fixture(0);cat.gs.state=state;cat.z=depth;
  Object.assign(cat.rect,{left,top,right:left+10,bottom:top+10});
  let reads=0;
  w.resolveSprite=id=>{assert.equal(id,1);reads++;return {rect:{left:10,top:10,right:20,bottom:20}};};
  const reached=Error('reached the following hand update');
  w.cursorGo=()=>{throw reached;};
  assert.throws(()=>tickOddballzCat(w),error=>error===reached);
  assert.equal(cat.z,expected);assert.equal(reads,state!==17&&depth===-20000?1:0);
 }
});
test('in-egg wobble changes actual slider seven before comparing the live value with fifty',()=>{
 for(const [before,expected,allowed] of [[50,49,true],[51,50,false],[0,0,true]]){
  const {w,cat,egg,observed}=fixture(before);cat.fear=allowed?100:0;
  tickOddballzCat(w);
  assert.deepEqual(egg.player.words,[0,1]);assert.equal(cat.sliders[7].value,expected);
  assert.deepEqual(observed,allowed?['tiny']:[]);
 }
});
test('in-egg falling branch updates fear after queuing both wobble frames and skips the hatch roll',()=>{
 const {w,cat,egg,observed}=fixture(36),slider=cat.sliders[7],set=slider.setValue;
 egg.falling=1;const draws=[];
 w.random.next=()=>{draws.push(egg.player.words.slice());return 0;};
 slider.setValue=function(value){assert.deepEqual(egg.player.words,[0,1]);set.call(this,value);};
 tickOddballzCat(w);
 assert.equal(slider.value,35);assert.equal(draws.length,3);assert.deepEqual(observed,[]);
});
test('in-egg wobble and high-fear hatch bypasses read the native debug word independently of screen-saver mode',()=>{
 for(const [debugWord,screenSaver] of [[0,true],[1,false]]){
  for(const firstRoll of [0,99]){
   const {w,cat,egg,observed}=fixture(80);
   Object.assign(w,{debugWord,screenSaver});
   let draws=0;
   w.random.next=()=>draws++===0?firstRoll:0;
   tickOddballzCat(w);
   const wobbled=firstRoll===0||debugWord!==0;
   assert.equal(cat.sliders[7].value,wobbled?79:80);
   assert.deepEqual(egg.player.words,wobbled?[0,1]:[]);
   assert.deepEqual(observed,debugWord?['tiny']:[]);
  }
 }
});
test('in-egg hatch eligibility reads the physical held flag independently of draw visibility',()=>{
 for(const [shown,physical,eligible] of [[0,1,false],[1,0,true]]){
  const {w,egg,observed}=fixture(0);
  Object.assign(egg,{shown,field5b:physical,held:1});
  tickOddballzCat(w);
  assert.deepEqual(observed,eligible?['tiny']:[]);
 }
});
test('in-egg hatch gate rereads fear after RNG and leaves the slider alone when no egg is out',()=>{
 const {w,cat,observed}=fixture(50),slider=cat.sliders[7];let draws=0;
 w.random.next=()=>{if(++draws===4)slider.setValue(88);return 0;};
 tickOddballzCat(w);assert.equal(draws,4);assert.equal(slider.value,88);assert.deepEqual(observed,[]);
 w.crate.out=[];tickOddballzCat(w);assert.equal(draws,5);assert.equal(slider.value,88);
});
