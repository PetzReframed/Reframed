//1140:0000/009c and world11a0:1bbb: hidden type4 identity/stage owner.
//Unused inherited native sound/resource allocations are not represented here.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzWorld,updateOddballzWorld,sortOddballzSprites} from '../../web/oddballz/world.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzPointer} from '../../web/oddballz/input.js';
import {pointOddballzCreature} from '../../web/oddballz/pointer.js';
import {readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {ODDBALLZ_SCRIPT_TEXT,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
function world(extra={}){
 const base={left:0,top:0,right:200,bottom:100,width:200,height:100},small={left:0,top:0,right:8,bottom:8,width:8,height:8};let calls=0;
 const w=createOddballzWorld({shelf:{named:n=>n==='ShlfA'?base:small},eggs:[],creatures:new Map(),...extra},{width:640,height:480},{next(){calls++;return 100;}});
 return{w,calls:()=>calls};
}
test('world owns the hidden detached Limbo once in native creation order without another script RNG table',()=>{
 const {w,calls}=world(),limbo=w.limboSprite;assert.ok(limbo);
 assert.deepEqual([limbo.type,limbo.shown,limbo.holder,limbo.z],[4,0,null,0]);assert.deepEqual(limbo.rect,{left:0,top:0,right:0,bottom:0});
 assert.deepEqual(w.list.map(s=>s.type),[14,8,5,4,2,1]);assert.equal(w.list.filter(s=>s===limbo).length,1);
 assert.equal(calls(),151,'150 script-table draws then the existing inEgg entry probability draw');
 assert.equal(w.cat.being,null);assert.equal(w.catSprite.fudgers,undefined);
});
test('Limbo resolves by actual first stage identity and is independent between worlds',()=>{
 const {w}=world(),other=world().w,limbo=w.limboSprite;assert.ok(limbo);assert.equal(w.resolveSprite(4),limbo);assert.notEqual(limbo,other.limboSprite);
 const first=createOddballzSprite(4);w.list.unshift(first);assert.equal(w.resolveSprite(4),first);w.list.shift();assert.equal(w.resolveSprite(4),limbo);
 w.list.splice(w.list.indexOf(limbo),1);assert.equal(w.resolveSprite(4),null);
});
test('normal world updates retain Limbo identity without enabling the standalone Cat pointer dispatcher',()=>{
 const {w,calls}=world(),limbo=w.limboSprite;assert.ok(limbo);const before=calls();
 w.cat.holder=limbo;w.cat.field7e53=1;w.held=1;w.shell.left[0]=1;
 updateOddballzWorld(w,createOddballzPointer());
 assert.equal(w.resolveSprite(4),limbo);assert.equal(w.list.filter(s=>s===limbo).length,1);assert.equal(limbo.shown,0);
 assert.equal(calls(),before+1,'the existing inEgg update still performs its probability draw');
 assert.equal(w.cat.field7e53,1);assert.equal(w.held,1);assert.equal(w.catSprite.fudgers,undefined);
});
test('the real Limbo owner satisfies standalone dispatcher identity exclusion including left release',()=>{
 const {w}=world();assert.ok(w.limboSprite);w.cat.holder=w.limboSprite;w.cat.field7e53=1;w.held=1;w.shell.left[0]=0;w.shell.left[1]=1;
 pointOddballzCreature(w);assert.equal(w.held,1);assert.equal(w.cat.field7e53,1);assert.equal(w.cat.active,0);
});
function loadedWorld(){
 const label=new TextEncoder().encode(ODDBALLZ_SCRIPT_TEXT),bytes=new Uint8Array(label.length+1+8+16+4+8),v=new DataView(bytes.buffer);bytes.set(label);let at=label.length+1;
 const word=n=>{v.setInt16(at,n,true);at+=2;};for(const n of [2,1,0,1,1,1,1,0,0,0])word(n);v.setUint32(at,0,true);at+=4;v.setUint32(at,4,true);at+=4;for(const n of [4,OP.startPos,0,OP.endPos])word(n);
 const model=readOddballzLnzModel(new TextEncoder().encode('[Default Scales]\n100\n130\n\0')),animation=new Uint8Array(29),a=new DataView(animation.buffer);a.setUint32(0,29,true);a.setUint16(4,11,true);
 return world({header:{balls:1,frames:1,sizes:Int16Array.of(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)},animations:()=>animation,standFrame:0,drawing:{},creatures:new Map([['0',{name:'tiny',model,scripts:bytes,textures:[]}]])}).w;
}
test('successful creature loads keep Limbo and the borrowed resolver stable',()=>{
 const w=loadedWorld(),limbo=w.limboSprite,first=w.cat.being,banks=first.sprite.fudgers;assert.ok(limbo);w.loadCreature('0');assert.equal(w.cat.being,first);
 assert.equal(first.body.resolveSprite(4),limbo);w.loadCreature('0');assert.equal(w.cat.being,first);assert.equal(first.sprite.fudgers,banks);assert.equal(banks.length,76);assert.equal(w.cat.being.body.resolveSprite,w.resolveSprite);
 assert.equal(w.cat.being.body.resolveSprite(4),limbo);assert.equal(w.list.filter(s=>s===limbo).length,1);
});
test('hidden zero rectangles participate in the native incomplete sort and can change one-update visible order',()=>{
 const sprite=(type,top,bottom,z=0)=>Object.assign(createOddballzSprite(type),{z,rect:{left:0,top,right:1,bottom}});
 const make=limbo=>[sprite(14,100,200),Object.assign(sprite(8,0,300),{being:{rect:{left:0,top:0,right:1,bottom:300}}}),sprite(5,0,0),...(limbo?[sprite(4,0,0)]:[]),sprite(2,0,0,-11000),sprite(1,300,577,-10000)];
 const old=make(false),native=make(true);sortOddballzSprites(old);sortOddballzSprites(native);
 assert.deepEqual(old.map(s=>s.type),[14,2,1,8,5]);assert.deepEqual(native.map(s=>s.type),[14,8,2,1,5,4]);
 const visible=rows=>rows.filter(s=>[14,8,1].includes(s.type)).map(s=>s.type);
 assert.deepEqual(visible(old),[14,1,8]);assert.deepEqual(visible(native),[14,8,1],'do not silently omit Limbo from native stage ordering');
});
