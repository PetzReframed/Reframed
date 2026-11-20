//1408(0)/380d -> Ballz296c/0d0f/2154: real tiny geometry, no original assets.
//Model reconstruction and script loading are separate operations from this rebind.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createUnloadedOddballzCreature,publishOddballzCreatureRect} from '../../web/oddballz/creature.js';
import {createOddballzBallz,setOddballzAddedGroup} from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzScriptSprite,loadOddballzScripts} from '../../web/oddballz/script.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
const long=(words,i)=>(words[i]&65535)|(words[i+1]<<16);
const word=n=>(n<<16)>>16;
function geometry({balls=37,forward=false,head=100}={}){
 const model=emptyOddballzLnzModel();model.keyBalls.butt=3;model.keyBalls.neck=36;
 model.shape.head[0]=head;model.limbs[8][0]=1;
 const header={balls,frames:2,sizes:new Int16Array(balls).fill(20),animations:[{first:0,count:1},{first:1,count:1}],offsets:Uint32Array.of(7,7)},reads=[];
 const bytes=[20,40].map((x,n)=>{
  const out=new Uint8Array(7+14+6*balls+2),v=new DataView(out.buffer);v.setUint32(0,out.length,true);v.setUint16(4,11,true);
  v.setInt16(19,0x11+n,true);v.setInt16(21,x,true);
  v.setInt16(21+6*36+(forward?4:0),30,true);return out;
 });
 return{model,header,reads,bytes,scene:{tag:'replacement'},animations:n=>{reads.push(n);return bytes[n];}};
}
function fixture(){
 let draws=0;const random={next(){draws++;return 100;}},sprite=createOddballzScriptSprite(random);sprite.fudgers=createOddballzScriptFudgers();
 const g=geometry(),c=createUnloadedOddballzCreature({...g,ballz:createOddballzBallz(g.header,g.model),sprite,random,stage:{width:640,height:480}});
 draws=0;return{c,g,draws:()=>draws};
}
const reload=(c,g)=>c.reloadModel(g);
const added=(group,x=3)=>({group,x,y:4,z:5,size:12,area:8,colour:21,outline:22,speckle:23,fuzz:24,extraFuzz:25,outlineType:26,texture:-1});

test('model reload preserves the real body, inline history and76 controller owners without reset, pose or RNG',()=>{
 const {c,draws}=fixture(),g=geometry({balls:38});g.model.scale=91;g.model.ballScale=145;g.model.glueBall=2;
 c.state[0]=1;c.state[9]=25;c.state[0x1e]=17;c.state[0x20]=19;c.state[0x2f]=2;c.state[0x41]=-1;
 c.drawn.set(c.state);c.drawn[9]=-31;publishOddballzCreatureRect(c,{left:11,top:13,right:37,bottom:41});
 Object.assign(c.scriptBounds,{left:-8,top:-9,right:10,bottom:12});c.updates=7;c.sprite.frameCount=8;
 c.body.resolveSprite=()=>17;c.body.throwMotion=()=>18;
 const owners={body:c.body,state:c.state,drawn:c.drawn,rect:c.rect,published:c.publishedRect,middle:c.middle,bounds:c.scriptBounds,sprite:c.sprite,ballz:c.ballz,draw:c.drawState,
  sizes:c.ballz.sizes,groups:c.ballz.groups,mask:c.ballz.groupMask},banks=c.sprite.fudgers.slice();
 const expected=c.state.slice(),drawn=c.drawn.slice(),rect={...c.rect},point={...c.middle},bounds={...c.scriptBounds};
 expected[7]=91;expected[8]=0;expected[0x15]=145;expected[0x16]=0;
 c.sprite.fudgers[6].velocity=12.5;c.sprite.fudgers[17].setNow(29);
 const bankBefore=c.sprite.fudgers.map(b=>({...b}));reload(c,g);
 assert.equal(c.body,owners.body);assert.equal(c.state,owners.state);assert.equal(c.drawn,owners.drawn);
 assert.equal(c.rect,owners.rect);assert.equal(c.publishedRect,owners.published);assert.equal(c.middle,owners.middle);assert.equal(c.scriptBounds,owners.bounds);
 assert.equal(c.sprite,owners.sprite);assert.equal(c.ballz,owners.ballz);assert.equal(c.drawState,owners.draw);
 assert.equal(c.ballz.sizes,owners.sizes);assert.equal(c.ballz.groups,owners.groups);assert.equal(c.ballz.groupMask,owners.mask);
 assert.deepEqual(c.state,expected);assert.deepEqual(c.drawn,drawn);assert.deepEqual(c.rect,rect);assert.deepEqual(c.middle,point);assert.deepEqual(c.scriptBounds,bounds);
 c.sprite.fudgers.forEach((b,i)=>{assert.equal(b,banks[i]);assert.deepEqual(b,bankBefore[i]);});
 assert.deepEqual([c.updates,c.sprite.frameCount,c.body.resolveSprite(),c.body.throwMotion()],[7,8,17,18]);
 assert.equal(c.model,g.model);assert.equal(c.header,g.header);assert.equal(c.scene,g.scene);assert.equal(c.body.ballCount,38);assert.equal(c.body.defaultGlue,2);
 assert.deepEqual(g.reads,[]);assert.equal(draws(),0);assert.equal(c.library,null);assert.equal(c.sprite.library,null);
});

test('reload discards shaped animation and facing caches and applies fresh size shaping exactly once',()=>{
 //The native two-PI literal is slightly above2*Math.PI: half/quarter turns
 //truncate to127/-63, as the existing shape and angle fixtures pin.
 const {c,g:old}=fixture();const prior=c.poseOf(c.state);c.pose=prior;assert.equal(c.frames.facing(0),127);assert.deepEqual(old.reads,[0]);
 const g=geometry({forward:true,head:150});reload(c,g);
 assert.equal(c.pose,null);assert.ok(c.frames.loaded.every(v=>v===null));assert.equal(c.ballz.fresh,true);assert.equal(c.ballz.sizes[0],20);
 assert.equal(c.frames.facing(0),-63);assert.equal(c.ballz.sizes[0],30);assert.equal(c.frames.loaded[0][0].positions[0],30);
 const next=c.poseOf(c.state);assert.notEqual(next,prior);assert.equal(c.poseOf(c.state),next);assert.deepEqual(g.reads,[0]);
 assert.equal(c.body.frameFlags(1),0x12);assert.equal(c.ballz.sizes[0],30);assert.equal(c.frames.loaded[1][0].positions[0],60);
 assert.deepEqual(g.reads,[0,1]);assert.deepEqual(old.reads,[0]);assert.equal(c.ballz.fresh,false);
});

test('same active model identity still invalidates geometry after reconstructed fields change',()=>{
 const {c,g}=fixture(),before=c.poseOf(c.state);const saved=g.bytes[0].slice();
 g.model.shape.head[0]=150;reload(c,g);const next=c.poseOf(c.state);
 assert.notEqual(next,before);assert.equal(c.frames.loaded[0][0].positions[0],30);assert.equal(c.ballz.sizes[0],30);
 assert.deepEqual(g.bytes[0],saved,'source animation bytes are never shaped in place');assert.deepEqual(g.reads,[0,0]);
});

test('model reload rebuilds groups and added materials but preserves shade/depth and unchanged-mask sort state',()=>{
 const {c}=fixture(),g=geometry();g.model.added=[added(0),added(2,9)];g.model.groupCount=3;
 c.ballz.groupMask.set([1,0]);c.ballz.sizes[100]=777;c.ballz.tilt=12;
 c.drawState.full=false;c.drawState.order.reverse();c.drawState.shade[0]=-4;c.drawState.depth[0]=123;
 const shade=c.drawState.shade,depth=c.drawState.depth;reload(c,g);
 assert.equal(c.drawState.shade,shade);assert.equal(c.drawState.depth,depth);assert.equal(shade[0],-4);assert.equal(depth[0],123);assert.equal(c.drawState.full,false);
 assert.deepEqual(c.drawState.order,Int16Array.from({length:350},(_,i)=>i));assert.equal(c.ballz.tilt,12);assert.equal(c.ballz.sizes[100],777);
 assert.equal(c.ballz.groups[0],100);assert.equal(c.ballz.groups[2],0);assert.equal(c.ballz.groups[3],-1);assert.deepEqual(Array.from(c.ballz.groupMask),[1,0]);
 assert.deepEqual(Array.from(c.ballz.offsets),[3,4,5,0,0,0]);assert.deepEqual(Array.from(c.ballz.shown),[100,0]);assert.equal(c.ballz.added,1);
 assert.equal(c.ballz.sizes[37],12);assert.equal(c.ballz.sizes[38],0);assert.equal(c.ballz.limbs[8][38],1);
 for(const [name,value]of [['colours',21],['outlines',22],['speckles',23],['fuzz',24],['extraFuzz',25],['outlineTypes',26],['textures',-1]])assert.equal(g.model[name][38],value);
 setOddballzAddedGroup(c.ballz,g.model,c.drawState,2,100);assert.equal(c.ballz.added,2);assert.equal(c.drawState.full,true);
});

test('changed group mask requests full sort while an already pending sort is never cleared',()=>{
 const {c}=fixture(),g=geometry();g.model.groupCount=1;c.drawState.full=false;c.ballz.groupMask.set([5,0]);
 reload(c,g);assert.equal(c.drawState.full,true);assert.deepEqual(Array.from(c.ballz.groupMask),[1,0]);
 reload(c,g);assert.equal(c.drawState.full,true);
});

test('cache invalidation retains the existing circular replacement cursor',{concurrency:false},()=>{
 const original=Array.from;let cache;
 Array.from=function(source,...args){const answer=Reflect.apply(original,this,[source,...args]);
  if(source?.length===4&&answer.every(e=>e&&e.key===null&&e.pose===null))cache=answer;return answer;};
 try{
  const {c}=fixture();assert.ok(cache);c.poseOf(c.state);const second=c.state.slice();second[9]=1;c.poseOf(second);
  assert.ok(cache[1].key);assert.ok(cache[2].key);reload(c,geometry());assert.ok(cache.every(e=>e.key===null&&e.pose===null));
  c.poseOf(c.state);assert.ok(cache[3].key,'next miss follows old slot2');assert.equal(cache[0].key,null);
 }finally{Array.from=original;}
});

test('existing body callbacks and subsequent library reset use the reloaded geometry without replacing history',()=>{
 const {c,draws}=fixture(),g=geometry({balls:38,forward:true});g.model.glueBall=2;g.model.keyBalls.neck=0;
 publishOddballzCreatureRect(c,{left:20,top:30,right:60,bottom:70});c.drawn.set(c.state);c.state[0x20]=44;c.state[0x2f]=2;
 const body=c.body,drawn=c.drawn.slice(),point={...c.middle};reload(c,g);
 const pose=c.poseOf(c.state),p=body.lookPoint();
 assert.deepEqual(p,{x:word(pose.positions[0]+word(c.publishedRect.left-pose.bounds.left)),y:word(pose.positions[1]+word(c.publishedRect.top-pose.bounds.top))});
 const banks=c.sprite.fudgers.slice(),library={states:2,start:1,any:0,actions:[],pool:new Int16Array()};
 loadOddballzScripts(c.sprite,library,body);assert.equal(draws(),1);assert.equal(c.body,body);assert.deepEqual(c.drawn,drawn);assert.deepEqual(c.middle,point);
 assert.deepEqual([c.state[0x20],c.state[0x2f]],[0,1]);assert.equal(long(c.state,7),g.model.scale);assert.equal(long(c.state,0x15),g.model.ballScale);
 c.sprite.fudgers.forEach((b,i)=>assert.equal(b,banks[i]));assert.equal(c.body.defaultGlue,2);
});
