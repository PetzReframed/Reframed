// A detached eye in the Food's secondary state 3 (1100:0af9, decompiled.c 64518). The port stopped there for an eye;
// the original runs the same routine for Grubz and eyes: +228 (1100:31ae) first, then the eye's stored point.
// The fixtures are copied from oddballz-food-owner.test.mjs (made-up one-ball model and scripts; no game files).
import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzSoundSharedState} from '../../web/oddballz/sound-queue.js';
import {ODDBALLZ_SCRIPT_TEXT} from '../../web/oddballz/script.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
const api=()=>import('../../web/oddballz/food.js');
function scriptBytes(actionCount=1){
 const pool=[4,30000,0,30064],bytes=new Uint8Array(ODDBALLZ_SCRIPT_TEXT.length+1+8+16*actionCount+4+2*pool.length),v=new DataView(bytes.buffer);
 let at=0;for(const c of ODDBALLZ_SCRIPT_TEXT)bytes[at++]=c.charCodeAt(0);at++;
 const word=n=>{v.setInt16(at,n,true);at+=2;};
 for(const n of [2,1,0,actionCount])word(n);
 for(let i=0;i<actionCount;i++){
  for(const n of [1,1,1,0,0,0])word(n);
  v.setUint32(at,0,true);at+=4;
 }
 v.setUint32(at,pool.length,true);at+=4;for(const n of pool)word(n);
 return bytes;
}
function fixture(balls=1){
 const events=[],model=emptyOddballzLnzModel();model.keyBalls.chest=0;
 model.eyelidColourBackup=4; //the parsed1513 backup, required by real7756
 model.textures[0]=0;model.textureList[0]={name:'tiny.bmp',flag:1};
 for(let i=0;i<4;i++)model.defaultFactors[i].set([50,0,0,0,0]);
 const header={balls,frames:1,sizes:new Int16Array(balls).fill(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)};
 const animation=new Uint8Array(23+6*balls),v=new DataView(animation.buffer);v.setUint32(0,animation.length,true);v.setUint16(4,11,true);
 v.setInt16(21,20,true);v.setInt16(23,-10,true);v.setInt16(25,5,true);
 const pixels=new Uint8Array(8192).fill(25),sounds=new TextEncoder().encode('Sounds root path=SOUNDS\none\n\n');
 let draws=0,reads=0,textureHook=null,resolveHook=null,stopHook=null;
 const random={next(){events.push('random');return ++draws;}};
 const entries=new Map(Array.from({length:5},(_,i)=>[i+9,{type:i+9,model,scripts:scriptBytes(),sounds,textures(n){
  assert.equal(n,0);events.push('material');textureHook?.();return pixels;
 }}]));
 const resources={foods:entries,header,animations(n){assert.equal(n,0);events.push('animation');reads++;return animation;},
  stateNames:Array.from({length:13},(_,i)=>`primary${i}`),behaviorStateNames:Array.from({length:7},(_,i)=>`secondary${i}`)};
 const shelf=createOddballzSprite(1),shelfLimbo=createOddballzSprite(3),owners=new Map([[1,shelf],[3,shelfLimbo]]);
 const shared=createOddballzSoundSharedState({resetCallbackCount(){}});
 const context={random,stage:{width:640,height:480},stageRoot:'ROOT',
  readTicks(){assert.fail('construct/start must not update slider clocks or drain sound');},
  readProfileInt(key,value){events.push(['profile',key,value]);return value;},
  resolveSprite(type){events.push(['resolve',type]);resolveHook?.(type);return owners.get(type)??assert.fail(`missing actual borrowed owner ${type}`);},
  soundContext:{shared,readTicks(){assert.fail('construct/start must not read sound clock');},play(){assert.fail('no playback');},onOverflow(){assert.fail('no overflow');},
   stopBackend(){events.push('stop');stopHook?.(this);}}};
 return{model,resources,context,events,pixels,shared,shelf,shelfLimbo,owners,draws:()=>draws,reads:()=>reads,
  onTexture(fn){textureHook=fn;},onResolve(fn){resolveHook=fn;},onStop(fn){stopHook=fn;}};
}
const make=(m,f,type=9)=>m.createOddballzFoodOwner(type,f.resources,f.context);
async function manualJar(){
 const m=await api(),f=fixture(48),{createOddballzGrubJar}=await import('../../web/oddballz/physical-owner.js');
 f.context.shelf=f.shelf;f.context.readTicks=()=>0;f.shelf.field7f79=0;
 f.context.soundContext.readTicks=()=>0;
 const jar=createOddballzGrubJar({defaultSounds:f.resources.foods.get(9).sounds},f.context);
 jar.clampRect={left:40,top:60,right:70,bottom:90};f.owners.set(15,jar);
 f.owners.set(4,createOddballzSprite(4));f.owners.set(5,createOddballzSprite(5));
 const cat=createOddballzCat();cat.sm.state=0x23;cat.baseSize={width:100,height:100};f.owners.set(8,cat);
 const foods=[];for(const type of [9,10,11]){
  f.resources.foods.get(type).scripts=scriptBytes(48);const food=make(m,f,type);m.startOddballzFood(food);foods.push(food);f.owners.set(type,food);
 }
 const shell={x:[70,70],y:[90,90],left:[1,0],right:[0,0]};
 const tips=[],cursors=[];f.owners.set(30,{type:30,showTip(id){tips.push(id);}});
 const world={...f.context,cat,shell,screenSaver:false,physicalPointer:{x:[70,70,70],y:[90,90,90]},crate:{funnel:0},held:0,grabWait:0,
  cursor(base,reset){cursors.push([base,reset]);},cursorGo(base){cursors.push([base]);}};
 f.events.length=0;
 const {pointOddballzGrubJar}=await import('../../web/oddballz/grub-jar.js');
 return{jar,world,f,foods,tips,cursors,point:()=>pointOddballzGrubJar(jar,world)};
}
async function looseEyeWalk(type){
 const m=await api(),{world,f}=await manualJar();
 for(const id of [12,13]){
  f.resources.foods.get(id).scripts=scriptBytes(48);f.owners.set(id,make(m,f,id));
 }
 const eye=f.owners.get(type),other=f.owners.get(25-type),utility=createOddballzSprite(7);
 f.owners.set(7,utility);
 const tube=createOddballzSprite(24);tube.middle={x:160,y:220};f.owners.set(24,tube);
 world.shell.left=[0,0];world.shell.field214=0;world.debugWord=0;world.crate.out=[{tray:1,slot:0}];
 world.cat.middle={x:520,y:320};
 const positions=new Int16Array(48);positions.set([41,43,0,65,67,0],42);
 world.cat.being={sprite:{fudgers:createOddballzScriptFudgers()},model:f.model,ballz:{balls:16,added:0},
  rect:{left:400,top:200},poseOf:()=>({bounds:{left:0,top:0},positions})};
 world.shapePercentages=new Int16Array(179).fill(100);
 Object.assign(eye,{field8259:0,field825b:0,field8239:8,field823d:0,field8245:2,holder:null});
 eye.sm.state=3;eye.behavior.state=2;other.sm.state=3;other.field8239=8;
 f.context.random.next=()=>99;
 return {m,world,f,eye,other,utility};
}

for(const type of [12,13])
test('eye type '+type+' in secondary 3 returns to the creature once the Shelf egg is gone, instead of stopping the playpen',async()=>{
 const {m,world,f,eye}=await looseEyeWalk(type);
 Object.assign(eye,{field8259:0,field825b:2,field825d:90,field825f:70,field8239:8,field823d:0x3139,holder:null});
 eye.sm.state=3;eye.behavior.state=3;eye.sliders[0].setValue(0);
 world.crate.out.length=0;
 for(let tick=0;tick<5&&eye.behavior.state!==1;tick++)m.tickOddballzFood(eye,world);
 assert.deepEqual([eye.holder,eye.shown,eye.behavior.state,eye.sm.state],[f.shelfLimbo,0,1,1]);
});

test('an eye in secondary 3 with its egg out takes its stored point while +825b counts down and stays in state 3',async()=>{
 const {m,world,eye}=await looseEyeWalk(12);
 Object.assign(eye,{field8259:0,field825b:2,field825d:90,field825f:70,field8239:8,field823d:0x3139,holder:null});
 eye.sm.state=3;eye.behavior.state=3;eye.sliders[0].setValue(0);
 for(const remaining of [1,0]){
  m.tickOddballzFood(eye,world);
  assert.deepEqual([eye.behavior.state,eye.field825b],[3,remaining]);
 }
});
