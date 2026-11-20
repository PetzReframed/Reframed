//1070:2ec4..3431: mode1 shares the common body tail but skips Cat-only banks.
//Real tiny Ballz/body/controller fixture; this does not construct a food owner.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCreature,applyOddballzCreatureFudgers} from '../../web/oddballz/creature.js';
import {createOddballzBallz} from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {stepOddballzScript,saveOddballzScriptPrediction,restoreOddballzScriptPrediction,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
const long=(words,i)=>(words[i]&65535)|(words[i+1]<<16);
function fixture(bodyMode,{added=false}={}){
 const model=emptyOddballzLnzModel();
 if(added){model.groupCount=2;model.added=[{base:0,x:20,y:0,z:0,colour:45,outline:244,speckle:-1,fuzz:0,extraFuzz:0,outlineType:1,size:20,area:0,group:1,texture:-1}];}
 const animation=new Uint8Array(29),v=new DataView(animation.buffer);v.setUint32(0,29,true);v.setUint16(4,11,true);
 const header={balls:1,frames:1,sizes:Int16Array.of(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)};
 const library={states:2,start:1,any:0,actions:[{count:1,start:1,end:1,glue:0,transition:0,offset:0}],pool:Int16Array.of(4,OP.startPos,0,OP.endPos)};
 const args={model,ballz:createOddballzBallz(header,model),header,animations:()=>animation,library,random:{next:()=>100},stage:{width:640,height:480},frame:0,scene:null};
 if(bodyMode!==undefined)args.bodyMode=bodyMode;
 const c=createOddballzCreature(args),banks=c.sprite.fudgers=createOddballzScriptFudgers(),calls=[];
 for(const [i,bank]of banks.entries()){
  bank.stop();const update=bank.update;bank.update=function(value){calls.push([i,value]);return update.call(this,value);};
 }
 return{c,banks,calls};
}
test('mode1 real body applies only common angle/scales followed by Y then X translation and publication',()=>{
 const {c,banks,calls}=fixture(1);
 for(const [i,value]of [[0,7],[1,-9],[2,11],[17,5],[18,6]])banks[i].setNow(value);
 banks[13].setDrift(3);banks[12].setDrift(2);c.body.endOfUpdate(-1);
 assert.deepEqual(calls.map(([i])=>i),[0,1,2,17,18,13,12]);
 assert.deepEqual([c.state[9],c.state[11],c.state[10],long(c.state,0x15),long(c.state,7)],[7,-9,11,135,106]);
 assert.deepEqual(calls.slice(-2),[[13,0],[12,0]]);assert.deepEqual(c.drawn,c.state);assert.deepEqual(c.publishedRect,c.rect);
 assert.deepEqual(c.scriptBounds,{left:c.state[0x3a],top:c.state[0x3b],right:c.state[0x3c],bottom:c.state[0x3d]});
});
test('mode1 leaves Cat head/eyelid/look/shape/axis/morph/area controllers and their pending overrides untouched',()=>{
 const {c,banks,calls}=fixture(1),excluded=[3,4,5,6,7,8,9,10,11,14,15,16,19,20,...Array.from({length:19},(_,i)=>21+i),75];
 for(const i of excluded)banks[i].setNow(1);
 const before=c.state.slice();applyOddballzCreatureFudgers(c);
 assert.deepEqual(calls.map(([i])=>i),[0,1,2,17,18]);assert.deepEqual(c.state,before);
 for(const i of excluded){assert.equal(banks[i].once,true,`bank${i} pending override`);assert.equal(banks[i].value,1);}
});
test('mode1 preserves real added-group geometry and does not consume its pending group override',()=>{
 const {c,banks,calls}=fixture(1,{added:true}),sizes=c.ballz.sizes.slice(),offsets=c.ballz.offsets.slice();
 banks[40].setNow(50);c.body.endOfUpdate(-1);
 assert.equal(c.ballz.groups[1],0);assert.deepEqual(c.ballz.sizes,sizes);assert.deepEqual(c.ballz.offsets,offsets);assert.equal(banks[40].once,true);
 assert.equal(calls.some(([i])=>i===40),false);
});
test('mode1 still performs common stored-point swing preparation and roll/tilt updates before the body tail',()=>{
 const {c,banks,calls}=fixture(1),events=[];c.sprite.swing={middle:{x:20,y:30}};
 for(const i of [1,2]){const set=banks[i].setSwing;banks[i].setSwing=function(value){events.push([i,value]);return set.call(this,value);};}
 const stack=c.sprite.levels[0];stack.words[0]=0;stack.pos=0;stack.top=1;
 stepOddballzScript(c.sprite,c.body);
 assert.deepEqual(events,[[1,-20],[2,30]]);assert.deepEqual(calls.map(([i])=>i),[0,1,2,17,18,13,12]);
 assert.equal(banks[1].mode,5);assert.equal(banks[2].mode,5);
});
test('default loaded Cat bodies retain mode2 projection, including head and both bank30 applications',()=>{
 //Explicitly omit the option; neither the food prerequisite nor future reload
 //may silently change the established default Cat path.
 const {c,banks,calls}=fixture(undefined);banks[3].setNow(12);banks[30].setDrift(2);
 //Only test projection here: nonzero native body-shape drawing requires the
 //full creature key-ball geometry, which this one-ball control does not claim.
 applyOddballzCreatureFudgers(c);
 assert.equal(c.state[0x17],12);assert.deepEqual([c.state[0xc],c.state[0x39]],[2,2]);
 assert.deepEqual(calls.filter(([i])=>i===30).map(([,value])=>value),[0,0]);
 assert.equal(calls.some(([i])=>i===75),true);
});
test('prediction restores native inline body mode before the following common controller projection',()=>{
 const {c,calls}=fixture(1);saveOddballzScriptPrediction(c.sprite,c.body);
 try{c.bodyMode=2;}finally{restoreOddballzScriptPrediction(c.sprite,c.body);}
 assert.equal(c.bodyMode,1);applyOddballzCreatureFudgers(c);assert.deepEqual(calls.map(([i])=>i),[0,1,2,17,18]);
});
test('unported body modes fail before geometry or script construction rather than selecting Cat defaults',()=>{
 for(const bodyMode of [0,3,null,'1'])assert.throws(()=>createOddballzCreature({bodyMode}),/body mode.*not ported/i);
});