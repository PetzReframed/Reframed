//Cat setup/load1a22 ->1110:0000/005c. Shared percentage column is static
//zero data; cooldown startup zero is an explicit port compatibility choice.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzWorld,updateOddballzWorld} from '../../web/oddballz/world.js';
import {createOddballzPointer} from '../../web/oddballz/input.js';
import {readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {ODDBALLZ_SCRIPT_TEXT,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
function world(){
 const base={left:0,top:0,right:200,bottom:100,width:200,height:100},small={left:0,top:0,right:8,bottom:8,width:8,height:8};
 const label=new TextEncoder().encode(ODDBALLZ_SCRIPT_TEXT),bytes=new Uint8Array(label.length+1+8+16+4+8),v=new DataView(bytes.buffer);
 bytes.set(label);let at=label.length+1;const word=n=>{v.setInt16(at,n,true);at+=2;};
 for(const n of [2,1,0,1,1,1,1,0,0,0])word(n);v.setUint32(at,0,true);at+=4;v.setUint32(at,4,true);at+=4;
 for(const n of [4,OP.startPos,0,OP.endPos])word(n);
 const model=readOddballzLnzModel(Uint8Array.of(0)),animation=new Uint8Array(29),a=new DataView(animation.buffer);a.setUint32(0,29,true);a.setUint16(4,11,true);
 const header={balls:1,frames:1,sizes:Int16Array.of(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)};
 return createOddballzWorld({shelf:{named:n=>n==='ShlfA'?base:small},eggs:[],header,animations:()=>animation,standFrame:0,drawing:{},creatures:new Map([['0',{name:'tiny',model,scripts:bytes,textures:[]}]])},{width:640,height:480},{next:()=>100});
}
const ids=rows=>Array.from(rows).filter((_,i)=>i%2===0),timers=rows=>Array.from(rows).filter((_,i)=>i%2===1);
test('Cat owns ten inactive timed records distinct from frame events and explicit startup-zero cooldowns',()=>{
 const cat=createOddballzCat();assert.ok(cat.timedEmotions instanceof Int16Array);assert.equal(cat.timedEmotions.length,20);
 assert.deepEqual(ids(cat.timedEmotions),Array(10).fill(-1));assert.deepEqual(timers(cat.timedEmotions),Array(10).fill(0),'JS initial storage, not a native timer reset');
 assert.notEqual(cat.timedEmotions,cat.events);assert.equal(cat.emotionCooldown,0);assert.equal(cat.learningCooldown,0);
});
test('world owns separate percentage and default columns with exact native base boundary',()=>{
 const w=world();assert.ok(w.shapePercentages instanceof Int16Array);assert.equal(w.shapePercentages.length,179);assert.ok(w.shapePercentages.every((v,i)=>v===(i===7||i===9?100:0)));
 assert.ok(w.shapeDefaults instanceof Int16Array);assert.equal(w.shapeDefaults.length,179);assert.notEqual(w.shapeDefaults,w.shapePercentages);
 assert.ok(w.shapeDefaults.slice(0,87).every(v=>v===0));assert.ok(w.shapeDefaults.slice(87).every(v=>v===-1));
 assert.equal(w.cat.being.sprite,w.catSprite);assert.equal(w.catSprite.fudgers.length,76,'startup initializes the hidden body before hatching');
});
test('successful creature reload clears IDs/defaults but preserves timer history, percentages and both cooldowns in place',()=>{
 const w=world();w.loadCreature('0');const rows=w.cat.timedEmotions,percentages=w.shapePercentages,defaults=w.shapeDefaults;
 for(let i=0;i<10;i++){rows[2*i]=i;rows[2*i+1]=-200+i;}percentages.fill(37);defaults.fill(99);w.cat.emotionCooldown=112;w.cat.learningCooldown=280;
 const old=w.cat.being;w.loadCreature('0');assert.equal(w.cat.being,old);
 assert.equal(w.cat.timedEmotions,rows);assert.equal(w.shapePercentages,percentages);assert.equal(w.shapeDefaults,defaults);
 assert.deepEqual(ids(rows),Array(10).fill(-1));assert.deepEqual(timers(rows),Array.from({length:10},(_,i)=>-200+i));assert.ok(percentages.every(v=>v===37));
 assert.ok(defaults.slice(0,87).every(v=>v===0));assert.ok(defaults.slice(87).every(v=>v===-1));assert.equal(w.cat.emotionCooldown,112);assert.equal(w.cat.learningCooldown,280);
});
test('world shape columns and timed owner arrays do not leak across independent program instances',()=>{
 const a=world(),b=world();a.shapePercentages[0]=77;a.shapeDefaults[0]=88;a.cat.timedEmotions[0]=12;a.cat.emotionCooldown=9;
 assert.equal(b.shapePercentages[0],0);assert.equal(b.shapeDefaults[0],0);assert.equal(b.cat.timedEmotions[0],-1);assert.equal(b.cat.emotionCooldown,0);
});
test('failed pre-load lookup does not clear the existing emotion owners',()=>{
 const w=world();w.cat.timedEmotions[0]=7;w.cat.timedEmotions[1]=40;w.shapePercentages[7]=33;w.shapeDefaults[7]=44;w.cat.learningCooldown=17;
 assert.throws(()=>w.loadCreature('missing'),/not in the bundle/);assert.deepEqual(Array.from(w.cat.timedEmotions.slice(0,2)),[7,40]);assert.equal(w.shapePercentages[7],33);assert.equal(w.shapeDefaults[7],44);assert.equal(w.cat.learningCooldown,17);
});
test('the hidden body still leaves the public emotion prehandler and pickup dispatcher disabled',()=>{
 const w=world();w.cat.timedEmotions[0]=0;w.cat.timedEmotions[1]=1;w.cat.emotionCooldown=5;w.cat.learningCooldown=7;
 const pointer=createOddballzPointer();updateOddballzWorld(w,pointer);
 assert.deepEqual(Array.from(w.cat.timedEmotions.slice(0,2)),[0,1]);assert.equal(w.cat.emotionCooldown,5);assert.equal(w.cat.learningCooldown,7);assert.equal(w.catSprite.fudgers.length,76);
});
test('script-library loading observes old owner state before the native load reset boundary',()=>{
 const w=world();w.cat.timedEmotions[0]=7;w.cat.timedEmotions[1]=40;w.shapeDefaults[7]=44;w.shapePercentages[7]=33;let observed=0;
 w.random.next=()=>{observed++;assert.equal(w.cat.timedEmotions[0],7);assert.equal(w.shapeDefaults[7],44);return 100;};
 w.loadCreature('0');assert.ok(observed>0);assert.equal(w.cat.timedEmotions[0],-1);assert.equal(w.shapeDefaults[7],0);assert.equal(w.shapePercentages[7],33);
});
test('malformed library prevalidation preserves the existing body, records and shared defaults',()=>{
 const w=world(),being=w.cat.being,state=being.state.slice();w.cat.timedEmotions[0]=7;w.cat.timedEmotions[1]=40;w.shapeDefaults[7]=44;w.shapePercentages[7]=33;
 w.scene.creatures.get('0').scripts=Uint8Array.of(0);assert.throws(()=>w.loadCreature('0'));
 assert.equal(w.cat.being,being);assert.deepEqual(being.state,state);assert.deepEqual(Array.from(w.cat.timedEmotions.slice(0,2)),[7,40]);assert.equal(w.shapeDefaults[7],44);assert.equal(w.shapePercentages[7],33);
});

test('world setup initializes the response count and only the stored primary response word',()=>{
 const a=world(),b=world();
 assert.ok(Array.isArray(a.cat.responsePacket),'actual seven-WORD stored request');
 assert.equal(a.cat.responsePacket.length,7);assert.deepEqual(Object.keys(a.cat.responsePacket),['2']);
 assert.equal(a.cat.responsePacket[2],-1);assert.equal(a.cat.field9273,-1);assert.equal(a.cat.field946d,0);
 assert.notEqual(a.cat.responsePacket,b.cat.responsePacket);a.cat.field9273=91;assert.equal(b.cat.field9273,-1);
});

test('reload resets response state after library RNG and keeps unknown packet words on the same owner',()=>{
 const w=world(),cat=w.cat,packet=cat.responsePacket;assert.ok(Array.isArray(packet));
 packet[0]=5;packet[6]=901;cat.field9273=92;cat.field946d=8;let observed=0;
 w.random.next=()=>{observed++;assert.equal(cat.field9273,92);assert.equal(cat.field946d,8);return 100;};
 w.loadCreature('0');assert.equal(observed,14,'model and library draws precede twelve slider-factor draws');assert.equal(cat.responsePacket,packet);
 assert.deepEqual(Object.keys(packet),['0','2','6']);assert.equal(packet[0],5);assert.equal(packet[6],901);
 assert.equal(cat.field9273,-1);assert.equal(packet[2],-1);assert.equal(cat.field946d,0);
});

test('lookup and malformed-library failures leave the stored response and counter untouched',()=>{
 const w=world(),cat=w.cat,packet=cat.responsePacket;assert.ok(Array.isArray(packet));
 cat.field9273=95;cat.field946d=4;packet[4]=17;
 assert.throws(()=>w.loadCreature('missing'),/not in the bundle/);
 assert.equal(cat.field9273,95);assert.equal(cat.field946d,4);assert.equal(cat.responsePacket,packet);
 w.scene.creatures.get('0').scripts=Uint8Array.of(0);assert.throws(()=>w.loadCreature('0'));
 assert.equal(cat.field9273,95);assert.equal(cat.field946d,4);assert.equal(packet[4],17);assert.equal(cat.responsePacket,packet);
});
