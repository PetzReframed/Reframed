// Native hidden Cursor1140:0183, point1080:02d6, publication11a0:40dc.
// Tiny in-memory world/BDT/SCP fixtures; no browser, assets or timers.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzWorld,updateOddballzWorld} from '../../web/oddballz/world.js';
import {createOddballzPointer} from '../../web/oddballz/input.js';
import {createOddballzSprite,setOddballzSpriteRect,moveOddballzSprite} from '../../web/oddballz/egg.js';
import {readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {ODDBALLZ_SCRIPT_TEXT,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
const stage={width:640,height:480};
function world(extra={}){
 const base={left:0,top:0,right:200,bottom:100,width:200,height:100},small={left:0,top:0,right:8,bottom:8,width:8,height:8};
 return createOddballzWorld({shelf:{named:n=>n==='ShlfA'?base:small},eggs:[],creatures:new Map(),...extra},stage,{next:()=>100});
}

test('world owns one hidden Cursor type5 in the original stage creation order',()=>{
 const w=world(),cursor=w.cursorSprite;assert.ok(cursor);
 assert.deepEqual([cursor.type,cursor.shown,cursor.holder,cursor.z],[5,0,null,0]);
 assert.deepEqual(cursor.rect,{left:0,top:0,right:0,bottom:0});assert.deepEqual(cursor.middle,{x:0,y:0});
 assert.deepEqual(w.list.map(s=>s.type),[w.egg.type,w.cat.type,5,4,2,1]);
 assert.equal(w.list.filter(s=>s===cursor).length,1);assert.equal(w.cat.being,null);assert.equal(w.catSprite.fudgers,undefined);
});

test('sprite lookup checks both managers before falling back to a primary left eye',()=>{
 const w=world(),resolve=w.resolveSprite;assert.equal(typeof resolve,'function');
 assert.equal(resolve(5),w.cursorSprite);assert.equal(resolve(1),w.shelf);assert.equal(resolve(65541),w.cursorSprite);
 const other=createOddballzSprite(5);w.list.unshift(other);assert.equal(resolve(5),other);w.list.shift();
 assert.equal(resolve(5),w.cursorSprite);assert.equal(resolve(44),null);
 const leftEye=createOddballzSprite(12),background=createOddballzSprite(44);
 w.secondarySprites.push(leftEye);assert.equal(resolve(99),null);
 w.list.push(leftEye);w.secondarySprites.push(background);
 assert.equal(resolve(44),background);assert.equal(resolve(99),leftEye);
 w.list.splice(w.list.indexOf(w.cursorSprite),1);assert.equal(resolve(5),leftEye);
});

test('Cursor publishes virtual sample before event processing and retains a snapshot distinct from physical history',()=>{
 const w=world(),p=createOddballzPointer();p.moveTo(10,20);let updates=0,observed=0;
 // Simulate a native virtual-pointer adjustment after sampling, while keeping
 // the physical history copied by the shell intact.
 Object.defineProperty(w.shell,'updates',{get:()=>updates,set:value=>{updates=value;w.shell.x[0]=41;w.shell.y[0]=42;}});
 Object.defineProperty(w.egg,'takeable',{get(){observed++;assert.deepEqual(w.cursorSprite.middle,{x:41,y:42});return 0;},set(){}});
 updateOddballzWorld(w,p);assert.ok(observed>0);assert.deepEqual(w.cursorSprite.middle,{x:41,y:42});
 assert.deepEqual([w.physicalPointer.x[0],w.physicalPointer.y[0]],[10,20]);
 w.shell.x[0]=300;w.shell.y[0]=301;assert.deepEqual(w.cursorSprite.middle,{x:41,y:42},'stored sprite point does not alias live shell samples');
 assert.equal(w.resolveSprite(5),w.cursorSprite);assert.equal(w.cursorSprite.shown,0);
});

test('Cursor point retains native signed center overflow instead of substituting the live pointer',()=>{
 const w=world(),p=createOddballzPointer();p.moveTo(20000,-20000);updateOddballzWorld(w,p);
 assert.deepEqual(w.cursorSprite.rect,{left:20000,top:-20000,right:20000,bottom:-20000});
 assert.deepEqual(w.cursorSprite.middle,{x:-12768,y:12768});
 assert.deepEqual([w.shell.x[0],w.shell.y[0]],[20000,-20000]);
});

test('desktop window move sends Cat event zero and adds the sampled impulse to the retail Jack once',()=>{
 for(const retail of [false,true]){
  const w=world(),p=createOddballzPointer(),jack={field7f91:0,field7f99:3},events=[];
  w.jack=jack;w.retail=retail;
  const event=w.event;w.event=id=>{events.push(id);return event(id);};
  p.moveTo(50,60);updateOddballzWorld(w,p);
  p.windowMoved=true;p.moveTo(50,56);updateOddballzWorld(w,p);updateOddballzWorld(w,p);
  assert.deepEqual(events,[0]);assert.equal(p.windowMoved,false);
  assert.ok(Math.abs(jack.field7f99-(retail?5:3))<1e-6);
  assert.ok(Math.abs(jack.field7f91-(retail?Math.atan2(4,3):0))<1e-6);
 }
});

test('rectangle publication wraps WORD sums before signed center division without changing rectangle values',()=>{
 const s=createOddballzSprite(5);setOddballzSpriteRect(s,{left:20000,top:-20000,right:20002,bottom:-20002},stage);
 assert.deepEqual(s.middle,{x:-12767,y:12767});assert.deepEqual(s.rect,{left:20000,top:-20000,right:20002,bottom:-20002});
 setOddballzSpriteRect(s,{left:-4,top:-7,right:-1,bottom:-2},stage);assert.deepEqual(s.middle,{x:-2,y:-4});
 setOddballzSpriteRect(s,{left:-1,top:0,right:0,bottom:-1},stage);assert.deepEqual(s.middle,{x:0,y:0},'WORD stores do not preserve JS negative zero');
});

test('movement computes displacement from the wrapped prior center, then publishes the new center',()=>{
 const s=createOddballzSprite(5);s.rect={left:20000,top:-20000,right:20000,bottom:-20000};s.middle={x:123,y:456};
 moveOddballzSprite(s,21000,-21000,stage);
 assert.deepEqual(s.rect,{left:-11768,top:11768,right:-11768,bottom:11768});assert.deepEqual(s.middle,{x:-11768,y:11768});
});

function library(){
 const label=new TextEncoder().encode(ODDBALLZ_SCRIPT_TEXT),bytes=new Uint8Array(label.length+1+8+16+4+8),v=new DataView(bytes.buffer);
 bytes.set(label);let at=label.length+1;const word=n=>{v.setInt16(at,n,true);at+=2;};
 for(const n of [2,1,0,1,1,1,1,0,0,0])word(n);v.setUint32(at,0,true);at+=4;v.setUint32(at,4,true);at+=4;
 for(const n of [4,OP.startPos,0,OP.endPos])word(n);return bytes;
}
function loadedWorld(){
 const model=readOddballzLnzModel(new TextEncoder().encode('[Default Scales]\n100\n130\n\0')),animation=new Uint8Array(29),v=new DataView(animation.buffer);v.setUint32(0,29,true);v.setUint16(4,11,true);
 const header={balls:1,frames:1,sizes:Int16Array.of(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)};
 return world({header,animations:()=>animation,standFrame:0,drawing:{},creatures:new Map([['0',{name:'tiny',model,scripts:library(),textures:[]}]])});
}
test('real creature loads retain the startup body and controller banks while borrowing the world resolver and Cursor',()=>{
 const w=loadedWorld(),cursor=w.cursorSprite,before=w.cat.being,banks=before.sprite.fudgers;
 w.loadCreature('0');assert.equal(typeof w.cat.being.body.resolveSprite,'function');assert.equal(w.cat.being.body.resolveSprite,w.resolveSprite);
 assert.equal(w.cat.being.body.resolveSprite(5),cursor);assert.equal(w.cat.being.sprite.fudgers,banks);assert.equal(banks.length,76);
 w.loadCreature('0');assert.equal(w.cat.being,before);assert.equal(w.cat.being.sprite.fudgers,banks);assert.equal(w.cat.being.body.resolveSprite,w.resolveSprite);assert.equal(w.resolveSprite(5),cursor);
});

test('world creature centering publishes native stored point without posing, including WORD overflow',()=>{
 const w=loadedWorld();w.loadCreature('0');const c=w.cat.being;
 c.rect={left:0,top:0,right:0,bottom:0};c.middle={x:900,y:800};c.poseOf=()=>{throw Error('centering must not pose');};
 w.centreCat(101,-3);assert.deepEqual(c.rect,{left:101,top:-3,right:101,bottom:-3});assert.deepEqual(c.middle,{x:101,y:-3});
 w.centreCat(20000,-20000);assert.deepEqual(c.rect,{left:20000,top:-20000,right:20000,bottom:-20000});assert.deepEqual(c.middle,{x:-12768,y:12768});
 w.centreCat(21000,-21000);assert.deepEqual(c.rect,{left:-11768,top:11768,right:-11768,bottom:11768});assert.deepEqual(c.middle,{x:-11768,y:11768});
});

test('encodeOddballzCursorPng decodes authored 32x32 1-bpp .cur bytes and oddballzDisplayedCursorId recovers after off-stage release or blur',async()=>{
 const {inflateSync}=await import('node:zlib');
 const {encodeOddballzCursorPng,oddballzDisplayedCursorId}=await import('../../web/oddballz/app.js');
 const {createOddballzCursor,setOddballzCursor,goOddballzCursor,tickOddballzCursor,ODDBALLZ_CURSOR_RESOURCE}=await import('../../web/oddballz/cursor.js');
 // Authored 326-byte 32x32 monochrome .cur resource (no asset-tree read in sparse unit checkouts).
 const cur=new Uint8Array(326),hdr=new DataView(cur.buffer);
 hdr.setUint16(0,0,true);hdr.setUint16(2,2,true);hdr.setUint16(4,1,true);
 cur[6]=32;cur[7]=32;hdr.setUint16(10,7,true);hdr.setUint16(12,11,true);
 hdr.setUint32(14,304,true);hdr.setUint32(18,22,true);
 hdr.setUint32(22,40,true);hdr.setInt32(26,32,true);hdr.setInt32(30,64,true);
 hdr.setUint16(34,1,true);hdr.setUint16(36,1,true);
 hdr.setUint32(66,0x00ffffff,true);
 // Fill AND mask with transparent=1, then carve opaque black (AND=0, XOR=0) and white (AND=0, XOR=1) regions.
 cur.fill(0xff,70+128,70+256);
 cur[70+128]=0x00; // 8 opaque pixels on row 31: first 4 white, next 4 black
 cur[70]=0xf0;

 const png=encodeOddballzCursorPng(cur);
 assert.ok(png instanceof Uint8Array&&png.length>100);
 assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
 const view=new DataView(png.buffer,png.byteOffset,png.byteLength);
 assert.equal(view.getUint32(16),32);
 assert.equal(view.getUint32(20),32);
 const idatLen=view.getUint32(33);
 const raw=inflateSync(png.subarray(41,41+idatLen));
 assert.equal(raw.length,32*129);
 let transparent=0,black=0,white=0;
 for(let y=0;y<32;y++){
  for(let x=0;x<32;x++){
   const off=y*129+1+x*4;
   if(raw[off+3]===0)transparent++;
   else if(raw[off]===0)black++;
   else if(raw[off]===255)white++;
  }
 }
 assert.equal(white,4);
 assert.equal(black,4);
 assert.equal(transparent,1016);

 const hand=createOddballzCursor();hand.delay=1;
 const shell={active:true,width:640,height:480,x:[100],y:[100]};
 const fakePlaypen={
  world:{shell,hand},
  get cursor(){return hand.classCursor===null?null:ODDBALLZ_CURSOR_RESOURCE+hand.classCursor;},
 };
 setOddballzCursor(hand,0,shell);
 assert.equal(oddballzDisplayedCursorId(fakePlaypen),1000);

 // 1. Grabbing and releasing while the pointer slipped outside the stage still displays 1000 (resting open hand 0).
 shell.y[0]=-5;
 goOddballzCursor(hand,4,shell);
 for(let i=0;i<8;i++)tickOddballzCursor(hand,shell);
 assert.equal(oddballzDisplayedCursorId(fakePlaypen),1004);
 goOddballzCursor(hand,0,shell);
 for(let i=0;i<8;i++)tickOddballzCursor(hand,shell);
 assert.equal(oddballzDisplayedCursorId(fakePlaypen),1000);

 // 2. Releasing during a blur (!shell.active) displays 1000 as soon as focus returns.
 shell.y[0]=120;
 goOddballzCursor(hand,4,shell);
 for(let i=0;i<8;i++)tickOddballzCursor(hand,shell);
 assert.equal(oddballzDisplayedCursorId(fakePlaypen),1004);
 shell.active=false;
 goOddballzCursor(hand,0,shell);
 for(let i=0;i<8;i++)tickOddballzCursor(hand,shell);
 assert.equal(hand.shown,0);
 shell.active=true;
 assert.equal(oddballzDisplayedCursorId(fakePlaypen),1000);
});
