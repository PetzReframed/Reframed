//1030:3c19 Ballz+58, called by food0719 with drawnstate and a stage point.
//Actual two-ball pose/cache/body; no food owner or publication is fabricated.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createUnloadedOddballzMode1Body} from '../../web/oddballz/creature.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzBallz} from '../../web/oddballz/ballz.js';
const setLong=(words,i,value)=>{words[i]=value;words[i+1]=value>>16;};
function fixture({chest=1,x0=-7,x1=14}={}){
 let reads=0,draws=0;const model=emptyOddballzLnzModel();model.keyBalls.chest=chest;
 const header={balls:2,frames:1,sizes:Int16Array.of(10,10),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)};
 const animation=new Uint8Array(35),v=new DataView(animation.buffer);v.setUint32(0,35,true);v.setUint16(4,11,true);
 for(const [i,value]of [x0,3,0,x1,-8,0].entries())v.setInt16(21+2*i,value,true);
 const ballz=createOddballzBallz(header,model);ballz.tilt=0;
 const c=createUnloadedOddballzMode1Body({model,ballz,header,animations:()=>{reads++;return animation;},random:{next(){draws++;return 1;}},stage:{width:640,height:480},scene:null});
 setLong(c.drawn,7,256);setLong(c.drawn,0x15,256);
 const poseOf=c.poseOf,calls=[];c.poseOf=words=>{calls.push(words);return poseOf(words);};
 return{c,calls,reads:()=>reads,draws:()=>draws};
}
const out=()=>({left:901,top:902,right:903,bottom:904});
const bounds=words=>Array.from(words.slice(0x3a,0x3e));

function targetFixture(){
 const f=fixture(),{c}=f;c.model.keyBalls.nose=1;c.model.keyBalls.head=0;
 c.state.set(c.drawn);Object.assign(c.publishedRect,{left:100,top:200,right:141,bottom:231});
 return f;
}

test('target aim projects the working nose into the published rectangle before setting the pan bank',()=>{
 const {c,calls}=targetFixture(),bank=c.sprite.fudgers[0];
 // Nose (14,-8) minus local origin (-17,-18), translated by (100,200).
 bank.setDrift(13);c.body.aimAtTarget({x:131,y:210});assert.equal(bank.mode,2);
 c.body.aimAtTarget({x:129,y:209});assert.equal(bank.mode,1);assert.equal(bank.target,82); // atan2(1,2) + a quarter turn.
 c.body.aimAtTarget({x:131-65536,y:210});assert.equal(bank.target,82);
 assert.deepEqual(calls,[c.state,c.state,c.state]);assert.equal(c.rect.left,0);
});

test('target rectangle uses head, signed tilt and pan products, and truncated signed half extents',()=>{
 const {c}=targetFixture();
 // Head (-7,3) gives stage point (110,221); odd extents drop the remainder.
 assert.deepEqual(c.body.targetRectangle(7,9,2),{left:107,top:217,right:113,bottom:225});
 c.state[9]=-32;c.state[10]=32;
 const pose=c.poseOf(c.state),x=100+pose.positions[0]-pose.bounds.left,y=200+pose.positions[1]-pose.bounds.top;
 // Width -15, height 20 give diagonal 25. At tilt +32/pan -32 the
 // tables give (cos,sin,sin)=(181,181,-181): the offsets are -12,+17.
 assert.deepEqual(c.body.targetRectangle(-15,20,1),{left:x+19,top:y-27,right:x+5,bottom:y-7});
 assert.deepEqual(c.body.targetRectangle(15,20,-2),{left:x-12,top:y-2,right:x+2,bottom:y+18});
});

test('target geometry poses before raw-key and zero-divisor failures',()=>{
 const {c,calls}=targetFixture();c.model.keyBalls.nose=-1;
 assert.throws(()=>c.body.aimAtTarget({x:0,y:0}),/ball -1 addresses unrepresented pose storage/);
 c.model.keyBalls.head=999;
 assert.throws(()=>c.body.targetRectangle(1,2,0),/ball 999 addresses unrepresented pose storage/);
 c.model.keyBalls.head=0;
 assert.throws(()=>c.body.targetRectangle(1,2,0),/nonzero divisor/);
 assert.deepEqual(calls,[c.state,c.state,c.state]);assert.deepEqual(bounds(c.state),[-17,-18,24,13]);
});

test('rectangleAtPoint uses native chest anchor and normalized extents rather than bounding-box centering',()=>{
 const f=fixture(),{c}=f,rect=out(),point={x:100,y:200};
 assert.equal(c.body.rectangleAtPoint(c.drawn,point,rect),rect);
 assert.deepEqual(rect,{left:86,top:208,right:127,bottom:239});
 assert.deepEqual(bounds(c.drawn),[-17,-18,24,13]);assert.deepEqual(point,{x:100,y:200});
 assert.deepEqual(f.calls,[c.drawn,c.drawn],'native +40 pose then +5c point query reuse the same words');assert.equal(f.reads(),1);assert.equal(f.draws(),150);
});

test('every negative chest selector uses actual ball0 rather than a special rectangle center',()=>{
 for(const chest of [-1,-11,-32768,0]){
  const f=fixture({chest}),rect=out();f.c.body.rectangleAtPoint(f.c.drawn,{x:100,y:200},rect);
  assert.deepEqual(rect,{left:107,top:197,right:148,bottom:228},`chest${chest}`);assert.equal(f.reads(),1);
 }
});

test('odd negative target coordinates retain native subtraction without half-size rounding',()=>{
 const {c}=fixture(),rect=out();c.body.rectangleAtPoint(c.drawn,{x:-5,y:-9},rect);
 assert.deepEqual(rect,{left:-19,top:-1,right:22,bottom:30});
});

test('target-minus-anchor and each final edge addition wrap independently as signed WORDs',()=>{
 const {c}=fixture(),rect=out();c.body.rectangleAtPoint(c.drawn,{x:-32760,y:32764},rect);
 assert.deepEqual(rect,{left:32762,top:-32764,right:-32733,bottom:-32733});
});

test('wide real pose bounds retain signed width overflow rather than normalizing the result',()=>{
 const {c}=fixture({x0:-20000,x1:20000}),rect=out();c.body.rectangleAtPoint(c.drawn,{x:-30000,y:0},rect);
 assert.deepEqual(bounds(c.drawn),[-20010,-18,20010,13]);
 assert.deepEqual(rect,{left:15536,top:8,right:-9980,bottom:39});
});

test('query updates only supplied BallState bounds, retains working/public owners and restores bounds on cache hits',()=>{
 const f=fixture(),{c}=f,working=c.state.slice(),saved=c.drawn.slice(),rectOwner=c.rect,published=c.publishedRect,cached=c.scriptBounds;
 const banks=c.sprite.fudgers.map(bank=>[bank.value,bank.once,bank.mode]);
 c.rect.left=80;c.rect.top=90;c.rect.right=100;c.rect.bottom=110;
 const currentRect={...c.rect},point={x:100,y:200},rect=out();
 c.body.rectangleAtPoint(c.drawn,point,rect);for(let i=0x3a;i<0x3e;i++)saved[i]=c.drawn[i];
 assert.deepEqual(c.drawn,saved);assert.deepEqual(c.state,working);assert.equal(c.rect,rectOwner);assert.deepEqual(c.rect,currentRect);
 assert.equal(c.publishedRect,published);assert.deepEqual(published,{left:0,top:0,right:0,bottom:0});assert.equal(c.scriptBounds,cached);assert.deepEqual(cached,{left:0,top:0,right:0,bottom:0});
 assert.equal(c.middle,undefined);assert.equal(c.pose,null);assert.equal(c.sprite.updates,0);assert.deepEqual(c.sprite.fudgers.map(bank=>[bank.value,bank.once,bank.mode]),banks);
 c.drawn.fill(777,0x3a,0x3e);c.body.rectangleAtPoint(c.drawn,point,rect);
 assert.deepEqual(bounds(c.drawn),[-17,-18,24,13]);assert.deepEqual(rect,{left:86,top:208,right:127,bottom:239});assert.equal(f.reads(),1);assert.equal(f.draws(),150);assert.equal(f.calls.length,4);
});

test('required-pose failure leaves output untouched and invalid-anchor guard retains the earlier native bounds copy',()=>{
 const first=fixture(),a=out();first.c.drawn[0]=99;
 assert.throws(()=>first.c.body.rectangleAtPoint(first.c.drawn,{x:100,y:200},a),/no frame99|no frame 99/i);
 assert.deepEqual(a,out());assert.equal(first.reads(),0);
 const second=fixture({chest:999}),b=out();
 assert.throws(()=>second.c.body.rectangleAtPoint(second.c.drawn,{x:100,y:200},b),error=>error.name==='Error'&&/no ball 999/i.test(error.message));
 assert.deepEqual(b,{left:-17,top:-18,right:24,bottom:13});assert.deepEqual(bounds(second.c.drawn),[-17,-18,24,13]);
 assert.equal(second.calls.length,1);assert.equal(second.reads(),1);assert.equal(second.c.middle,undefined);
});
