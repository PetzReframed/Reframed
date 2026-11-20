// Shelf1150:1cf4 state23 +Cat point virtual1080:02d6. Synthetic shelf and
// actual Cat state/sprite helpers; point snapshots supplied explicitly here.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzWorld} from '../../web/oddballz/world.js';
import {createOddballzPlaypen} from '../../web/oddballz/playpen.js';
import {createOddballzCat,ODDBALLZ_STATE as S} from '../../web/oddballz/states.js';
import {updateOddballzFunnel,openOddballzFunnel,oddballzCrateRects,setOddballzSpriteRect} from '../../web/oddballz/egg.js';
function fixture(){
 const base={left:0,top:0,right:400,bottom:100,width:400,height:100},small={left:0,top:0,right:8,bottom:8,width:8,height:8};
 const w=createOddballzWorld({shelf:{named:n=>n==='ShlfA'?base:small},eggs:[],creatures:new Map()},{width:640,height:480},{next:()=>100});
 const shelf=oddballzCrateRects(w.crate,w.place).shelf,point={x:shelf.left+50,y:shelf.top-30};
 w.cat=createOddballzCat();w.cat.sm.state=S.dangling;
 w.cat.being={middle:{...point},rect:{left:5000,top:5000,right:5001,bottom:5001},poseOf(){throw Error('funnel must not pose the creature');}};
 w.trace.length=0;return{w,shelf,point};
}

test('funnel opens for the actual dangling Cat and its published point without legacy creature alias',()=>{
 const{w}=fixture();assert.equal(w.creature,undefined);assert.equal(w.cat.dangling,0);
 updateOddballzFunnel(w);assert.equal(w.crate.funnel,1);assert.equal(w.funnel.shown,1);assert.deepEqual(w.trace,[['sound',0x2b]]);
 updateOddballzFunnel(w);assert.deepEqual(w.trace,[['sound',0x2b],['sound',0x2e]]);
});

test('only state23 enables the Cat branch; stale dangling flags and legacy aliases cannot open it',()=>{
 for(const state of [S.postDangling,S.suckedIntoFunnel,S.passTheTime,S.inEgg]){
  const{w,point}=fixture();w.cat.sm.state=state;w.cat.dangling=1;w.creature={dangling:1,middle:point};
  updateOddballzFunnel(w);assert.equal(w.crate.funnel,0,`state${state}`);assert.deepEqual(w.trace,[]);
 }
});

test('the Cat gate reads stored point, not current rect, shell cursor or ball pose',()=>{
 const{w,point}=fixture();w.shell.x[0]=30000;w.shell.y[0]=30000;
 updateOddballzFunnel(w);assert.equal(w.crate.funnel,1);
 openOddballzFunnel(w,0);w.trace.length=0;w.cat.being.middle={x:30000,y:30000};
 w.cat.being.rect={left:point.x,top:point.y,right:point.x,bottom:point.y};
 updateOddballzFunnel(w);assert.equal(w.crate.funnel,0);assert.deepEqual(w.trace,[]);
});

test('near-funnel inclusive edges apply to the published Cat point on all four sides',()=>{
 const f=fixture(),{left,right,top}=f.shelf;
 for(const [x,y,expected]of [[left,top,1],[right-187,top,1],[left+1,top-200,1],[left+1,top+10,1],
  [left-1,top,0],[right-186,top,0],[left+1,top-201,0],[left+1,top+11,0]]){
  const{w}=fixture();w.cat.being.middle={x,y};updateOddballzFunnel(w);assert.equal(w.crate.funnel,expected,`${x},${y}`);
 }
});

test('an active dangling Cat without a published point fails before opening instead of inventing a center',()=>{
 const{w}=fixture();delete w.cat.being.middle;
 assert.throws(()=>updateOddballzFunnel(w),/creature.*stored point/i);assert.equal(w.crate.funnel,0);
 w.cat.sm.state=S.passTheTime;assert.doesNotThrow(()=>updateOddballzFunnel(w),'inactive Cat does not read unavailable geometry');
});

test('leaving proximity closes an idle funnel but preserves a busy return and its loop sound',()=>{
 const{w}=fixture();updateOddballzFunnel(w);assert.equal(w.crate.funnel,1);
 w.cat.sm.state=S.postDangling;updateOddballzFunnel(w);assert.equal(w.crate.funnel,0);assert.equal(w.funnel.shown,0);
 openOddballzFunnel(w,1);w.crate.funnelBusy=1;w.trace.length=0;updateOddballzFunnel(w);
 assert.equal(w.crate.funnel,1);assert.equal(w.crate.funnelBusy,1);assert.deepEqual(w.trace,[['sound',0x2e]]);
});

test('held and just-dropped egg opening still works while Cat geometry is unavailable',()=>{
 for(const dropped of [false,true]){
  const{w,point}=fixture();w.cat.sm.state=S.inEgg;w.cat.being=null;
  setOddballzSpriteRect(w.egg,{left:point.x,top:point.y,right:point.x,bottom:point.y},w.stage);
  w.egg.held=dropped?0:1;w.egg.was.held=dropped?1:0;updateOddballzFunnel(w);
  assert.equal(w.crate.funnel,1);assert.deepEqual(w.trace,[['sound',0x2b]]);
 }
});

test('player playpen keeps funnel sound requests active without retaining a trace per held update',()=>{
 const base={left:0,top:0,right:400,bottom:100,width:400,height:100};
 const small={left:0,top:0,right:8,bottom:8,width:8,height:8};
 const scene={shelf:{named:n=>n==='ShlfA'?base:small},eggs:[],creatures:new Map()};
 const {world:w}=createOddballzPlaypen(scene,{width:640,height:480},{retainTrace:false});
 const shelf=oddballzCrateRects(w.crate,w.place).shelf;
 const x=shelf.left+50,y=shelf.top-30;
 setOddballzSpriteRect(w.egg,{left:x,top:y,right:x,bottom:y},w.stage);
 w.egg.held=1;
 const requests=[];
 w.shelfSound={open:()=>requests.push('open'),busy:()=>requests.push('busy'),close:()=>requests.push('close')};
 for(let i=0;i<33;i++)updateOddballzFunnel(w);
 assert.equal(w.crate.funnel,1);
 w.egg.held=0;w.egg.was.held=0;updateOddballzFunnel(w);
 assert.equal(w.crate.funnel,0);
 assert.deepEqual(requests,['open',...Array(32).fill('busy'),'close']);
 assert.deepEqual(w.trace,[]);
});

test('funnel checks the stored middle of dangling Food types 9 through 11 only',()=>{
 for(const type of [9,10,11,12,13]){
  const {w,point}=fixture();w.cat.sm.state=S.passTheTime;
  w.foodOwners=[9,10,11,12,13].map(id=>({type:id,sm:{state:id===type?6:1},middle:point}));
  w.list.push(...w.foodOwners);updateOddballzFunnel(w);
  assert.equal(w.crate.funnel,type<=11?1:0,`Food type ${type}`);
 }
});
