// Native exitEgg10d8:0626 tick1 andtick3, through actual script + creature body.
// One-ball/one-frame animation and tiny scripts; synthetic integration only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCat,tickOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzCreature} from '../../web/oddballz/creature.js';
import {createOddballzBallz} from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzShell} from '../../web/oddballz/input.js';
import {createOddballzEgg} from '../../web/oddballz/egg.js';
import {ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
const long=(w,i)=>(w[i]&65535)|(w[i+1]<<16);
function fixture(){
 let calls=0;const random={next(){calls++;return 100;}},trace=[],model=emptyOddballzLnzModel(),stage={width:640,height:480};
 model.scaleBounds={ball:[40,250],model:[30,200]};
 const animation=new Uint8Array(29),view=new DataView(animation.buffer);view.setUint32(0,29,true);view.setUint16(4,11,true);
 const header={balls:1,frames:1,sizes:Int16Array.of(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)};
 const library={states:2,start:1,any:0,actions:Array.from({length:0x3fd},()=>({count:1,start:1,end:1,glue:0,transition:0,offset:0})),pool:Int16Array.of(8,OP.startPos,0,0,0,0,0,OP.endPos)};
 const c=createOddballzCreature({model,ballz:createOddballzBallz(header,model),header,animations:()=>animation,library,random,stage,frame:0,scene:null});
 c.sprite.fudgers=createOddballzScriptFudgers();c.sprite.trace=trace;
 const cat=createOddballzCat();Object.assign(cat,{being:c,scaleBounds:model.scaleBounds,ticks:1,out:1,inEgg:0,trace});cat.sm.state=0x53;
 const w={cat,egg:createOddballzEgg(),stage,shell:createOddballzShell(stage),random,grabWait:0,retail:true,shapePercentages:new Int16Array(179).fill(55),
  cursorGo(){},afterScript(){c.pose=c.poseOf(c.state);c.updates++;}};
 calls=0;return{w,cat,c,banks:c.sprite.fudgers,trace,calls:()=>calls};
}
const tick=f=>tickOddballzCat(f.w);

test('hatch tick1 applies bank17 then18 one-shots before main action and publishes base-relative scales through the real body',()=>{
 const f=fixture(),events=[];
 for(const i of [17,18]){const method=f.banks[i].setNow;f.banks[i].setNow=function(n){events.push(['now',i,n]);return method.call(this,n);};}
 const update=f.c.body.endOfUpdate;f.c.body.endOfUpdate=function(...args){events.push(['body',f.c.state[0]]);return update.apply(this,args);};
 tick(f);assert.deepEqual(events.slice(0,3),[['now',17,-100],['now',18,-100],['body',0]]);
 assert.deepEqual([long(f.c.state,0x15),long(f.c.state,7)],[30,0]);assert.equal(f.banks[17].once,false);assert.equal(f.banks[18].once,false);
 assert.equal(f.c.sprite.action,0x3fc);assert.equal(f.cat.ticks,2);assert.equal(f.calls(),1);assert.equal(f.cat.sm.state,0x53);
});
test('first and returning retail hatches choose age-specific emergence actions before the independent flourish',()=>{
 for(const [age,rolls,actions] of [
  [0,[19],[1020,347]], [0,[20],[1020]],
  [1,[32,20],[720]], [1,[33,0,19],[1008,347]], [1,[33,1,20],[1010]]
 ]){
  const f=fixture(),remaining=[...rolls];f.cat.age=age;
  f.w.random.next=()=>{assert.ok(remaining.length,'unexpected emergence draw');return remaining.shift();};
  tick(f);
  assert.deepEqual(f.trace.filter(([verb])=>verb==='play').map(([,id])=>id),actions);
  assert.deepEqual(remaining,[]);
 }
});
test('hatch tick3 stores selectors9 then7, configures1500/1/90/0 and restores scale through actual controller updates',()=>{
 const f=fixture();tick(f);tick(f);const events=[];
 f.w.shapePercentages=new Proxy(Array(179).fill(55),{set(target,key,value){events.push(['percentage',Number(key),value]);target[key]=value;return true;}});
 for(const i of [17,18])for(const name of ['configure','setTarget']){const method=f.banks[i][name];f.banks[i][name]=function(...args){events.push([name,i,...args]);return method.apply(this,args);};}
 tick(f);assert.deepEqual(events,[['percentage',9,-100],['percentage',9,0],['configure',17,1500,1,90,0],['setTarget',17,0],['percentage',7,-100],['percentage',7,0],['configure',18,1500,1,90,0],['setTarget',18,0]]);
 assert.deepEqual([long(f.c.state,0x15),long(f.c.state,7)],[45,15]);assert.equal(f.w.shapePercentages[8],55);
 assert.equal(f.cat.shown,1);assert.equal(f.cat.ticks,4);assert.equal(f.calls(),1,'scale restoration introduces no random draws');
});
test('hatch recovery target uses real native absolute species bounds and preserves the other percentage slots',()=>{
 const f=fixture();f.cat.ticks=3;f.cat.scaleBounds={ball:[150,250],model:[20,80]};tick(f);
 assert.deepEqual([f.banks[17].target,f.banks[18].target],[20,-20]);assert.equal(f.w.shapePercentages[9],0);assert.equal(f.w.shapePercentages[7],0);
 assert.equal(f.w.shapePercentages[6],55);assert.equal(f.w.shapePercentages[8],55);
});
test('hatch controller path requires supplied scale banks, species bounds and shared percentages',()=>{
 const a=fixture();delete a.banks[17];assert.throws(()=>tick(a),/fudger 17/i);
 const b=fixture();b.cat.ticks=3;delete b.cat.scaleBounds;assert.throws(()=>tick(b),/scale bounds/i);
 const c=fixture();c.cat.ticks=3;delete c.w.shapePercentages;assert.throws(()=>tick(c),/shape percentages/i);
});
test('legacy bodies without supplied banks retain the documented trace-only hatch scale boundary',()=>{
 const f=fixture();delete f.c.sprite.fudgers;tick(f);tick(f);tick(f);
 assert.deepEqual([long(f.c.state,0x15),long(f.c.state,7)],[130,100]);assert.equal(f.w.shapePercentages[9],55);assert.equal(f.w.shapePercentages[7],55);
 assert.ok(f.trace.some(e=>e[0]==='scale fudgers'));assert.ok(f.trace.some(e=>e[0]==='fudgers'));assert.equal(f.calls(),1);
});

test('hatch tick2 invokes actual scale reset after showing, before the body, and publishes shared strength100',()=>{
 const f=fixture();tick(f);const events=[];
 for(const i of [17,18]){const now=f.banks[i].setNow;f.banks[i].setNow=function(value){events.push([i,value,f.cat.shown]);return now.call(this,value);};}
 tick(f);assert.deepEqual(events,[[17,-75,1],[18,-70,1],[17,-100,1],[18,-100,1]]);
 assert.equal(f.w.shapePercentages[9],100);assert.equal(f.w.shapePercentages[7],100);assert.equal(f.w.shapePercentages[8],55);
 assert.deepEqual([long(f.c.state,0x15),long(f.c.state,7)],[30,0]);assert.equal(f.banks[17].once,false);assert.equal(f.banks[18].once,false);assert.equal(f.calls(),1);
});

test('hatch tick3 captures each target from the actual Cat bounds before its configure callback',()=>{
 const f=fixture();f.cat.ticks=3;f.cat.scaleBounds={ball:[150,250],model:[20,80]};
 assert.notEqual(f.cat.scaleBounds,f.c.model.scaleBounds);
 for(const [i,kind] of [[17,'ball'],[18,'model']]){
  const configure=f.banks[i].configure;
  f.banks[i].configure=function(...args){f.cat.scaleBounds[kind]=[300,400];return configure.apply(this,args);};
 }
 tick(f);assert.deepEqual([f.banks[17].target,f.banks[18].target],[20,-20]);assert.equal(f.cat.ticks,4);
});

test('hatch tick3 target failure retains raw requests and configured prefix before ticks or body advance',()=>{
 const f=fixture();f.cat.ticks=3;f.cat.scaleBounds={ball:[150,250],model:[20,80]};
 const writes=[],failure=Error('second hatch target'),updates=f.c.sprite.updates;
 f.banks[18].setTarget(77);f.banks[18].setTarget=()=>{throw failure;};
 f.w.shapePercentages=new Proxy(Array(179).fill(55),{set(target,key,value){writes.push([Number(key),value]);target[key]=value;return true;}});
 f.c.body.endOfUpdate=()=>assert.fail('failed scale request must not reach body update');
 assert.throws(()=>tick(f),error=>error===failure);
 assert.deepEqual(writes,[[9,-100],[9,0],[7,-100],[7,0]]);
 assert.equal(f.banks[17].target,20);assert.equal(f.banks[18].target,77);assert.equal(f.banks[18].maxSpeed,15);
 assert.equal(f.cat.ticks,3);assert.equal(f.c.sprite.updates,updates);assert.equal(f.calls(),0);assert.equal(f.w.shapePercentages[8],55);
});
