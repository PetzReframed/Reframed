// Oddballz milestone 6 (hatching and hands): the hand (web/oddballz/cursor.js), the pointer (input.js), the egg, its
// filmstrip, the sprite base's slide and the crate (egg.js), the state machines and the egg states (states.js) and the
// playpen that runs them (world.js), against second writings of the decompiled statements of ODDBALLZ.WAD (Ghidra
// selector:offset; the program is read, never run: no run of the original exists to compare with). The first tests make
// their own inputs; the last ones read the asset tree (resources/oddballz/) and are skipped without it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {ODDBALLZ_CURSOR_RUNS,createOddballzCursor,setOddballzCursor,goOddballzCursor,playOddballzCursor,resetOddballzCursor,tickOddballzCursor,oddballzCursorIdle} from '../../web/oddballz/cursor.js';
import {createOddballzPointer,createOddballzShell,sampleOddballzShell,oddballzPressed,oddballzReleased} from '../../web/oddballz/input.js';
import {createOddballzFilmstripPlayer,clearOddballzFilmstrip,queueOddballzFilmstrip,stepOddballzFilmstrip,createOddballzSprite,setOddballzSpriteRect,slideOddballzSprite,
 keepOddballzSpriteInside,oddballzNearFunnel,oddballzFunnelX,ODDBALLZ_SPRITE_PHYSICS} from '../../web/oddballz/egg.js';
import {createOddballzStateMachine,setOddballzState,tickOddballzState} from '../../web/oddballz/states.js';
import {createOddballzRandom} from '../../web/oddballz/raster.js';
import {expectedWalretHatch,expectedWalretPixels} from './oddballz-walret-hatch-reference.mjs';
import {createOddballzWorld,resizeOddballzWorld,sortOddballzSprites} from '../../web/oddballz/world.js';
import {oddballzCrateRects,takeOddballzEgg,updateOddballzFunnel,openOddballzFunnel,oddballzOnCrate,sampleOddballzSpriteFlags,pointOddballzEgg,updateOddballzEgg} from '../../web/oddballz/egg.js';

const root=path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));

test('a loose egg uses the released mouse button for throw speed even when the other button took it',()=>{
 for(const release of ['left','right']){
  const stage={width:1400,height:500},shell=createOddballzShell(stage),pointer=createOddballzPointer(),events=[];
  const shelf={field7f73:0,rect:{left:0,top:400,right:120,bottom:480}},w={shell,stage,shelf,crate:{most:1},
   held:0,cursor(){},note(){},event:id=>events.push(id),random:{next:()=>0}};
  const egg=createOddballzSprite(14);egg.friction=ODDBALLZ_SPRITE_PHYSICS.eggFriction;
  egg.player=createOddballzFilmstripPlayer({frames:[{name:'GrabbedA',flags:4,left:0,top:0,right:10,bottom:10}]});
  setOddballzSpriteRect(egg,{left:95,top:95,right:105,bottom:105},stage);
  const tick=()=>{sampleOddballzShell(shell,pointer);pointOddballzEgg(egg,w);updateOddballzEgg(egg,w);};
  pointer.moveTo(100,100);tick();
  const other=release==='left'?'right':'left';
  pointer[other+'Down']();tick();assert.equal(egg.held,1);
  pointer[release+'Down']();tick();
  pointer.moveTo(400,100);pointer[release+'Up']();tick();
  assert.deepEqual([shell[other][0],egg.held,w.held,events],[1,0,0,[39,41]]);
  assert.equal(egg.speed,release==='left'?190:285);
  pointer[other+'Up']();tick();assert.deepEqual(events,[39,41]);
 }
});

test('loose egg distinguishes a hand drop from secondary release and suppresses a simultaneous grab',()=>{
 const stage={width:640,height:480},events=[],cursors=[];
 const w={stage,shelf:{rect:{left:0,top:0,right:100,bottom:70}},shell:createOddballzShell(stage),
  event:id=>events.push(id),cursor:(id,force)=>cursors.push([id,force])};
 const egg=createOddballzSprite(14);
 setOddballzSpriteRect(egg,{left:210,top:210,right:230,bottom:230},stage);
 egg.friction=ODDBALLZ_SPRITE_PHYSICS.eggFriction;
 egg.field7e35=1;sampleOddballzSpriteFlags(egg);
 assert.equal(egg.heldRight,1);
 egg.field7e37=1;sampleOddballzSpriteFlags(egg);
 egg.speed=10;updateOddballzEgg(egg,w);
 assert.deepEqual([egg.heldRight,egg.speed,events],[0,9.5,[]]);
 egg.field7e39=1;sampleOddballzSpriteFlags(egg);
 egg.held=1;updateOddballzEgg(egg,w);
 assert.deepEqual([events,cursors],[[],[]],'a rising +160 suppresses the new hand grab');
 sampleOddballzSpriteFlags(egg);egg.held=0;egg.speed=60;updateOddballzEgg(egg,w);
 assert.deepEqual(events,[41]);assert.equal(egg.speed,57);
 egg.held=1;egg.field7e39=1;sampleOddballzSpriteFlags(egg);
 egg.held=0;egg.speed=10;updateOddballzEgg(egg,w);
 assert.deepEqual(events,[41,40]);assert.equal(egg.speed,0);
 assert.deepEqual(cursors,[[0,0],[0,0]]);
});

test('Shelf depth reads only ShlfA and follows relocation and resize without changing crate slots',()=>{
 const names=[],base={left:-7,top:3,right:93,bottom:63,width:100,height:60};
 const shelf={named(name){
  names.push(name);if(name==='ShlfA')return base;
  if(name==='Shlf_FnlA')return{left:1,top:5,right:9,bottom:10};
  const i='ABCDEFGHIJKL'.indexOf(name.slice(3));assert.ok(i>=0);
  return{left:i*5,top:12,right:i*5+4,bottom:16};
 }};
 const w=createOddballzWorld({shelf,eggs:[{tray:1,slot:12,code:'L'}]}, {width:640,height:480},{next:()=>100});
 function checkDepth(){
  const {x,y}=w.place;names.length=0;
  const rect=w.shelf.rect;assert.deepEqual(rect,{left:x,top:y,right:x+100,bottom:y+60});assert.deepEqual(names,['ShlfA']);
  rect.left=999;names.length=0;
  const other={type:2,z:0,rect:{left:0,top:0,right:1,bottom:1}},list=[other,w.shelf];sortOddballzSprites(list);
  assert.deepEqual(names,['ShlfA']);assert.equal(list[0],w.shelf);
 }
 checkDepth();w.place={x:450,y:300};checkDepth();
 resizeOddballzWorld(w,{width:120,height:90});assert.notDeepEqual(w.place,{x:450,y:300});checkDepth();
 const {x,y}=w.place,rects=oddballzCrateRects(w.crate,w.place);
 assert.equal(rects.slots.length,12);assert.deepEqual(rects.slots[11],{left:x+62,top:y+9,right:x+66,bottom:y+13});
 names.length=0;
 updateOddballzFunnel(w);
 assert.deepEqual(names,['ShlfA'],'an idle funnel needs only the shelf bounds');
 names.length=0;
 openOddballzFunnel(w,1);
 assert.deepEqual(names,['ShlfA','Shlf_FnlA']);assert.deepEqual(w.funnel.rect,rects.funnel);
 names.length=0;
 assert.equal(oddballzOnCrate(w.crate,w.place,rects.crate.right,rects.crate.bottom),true);
 assert.deepEqual(names,['ShlfA','EggA','EggL']);
 const taken=takeOddballzEgg(w.crate,w.place,{x:[x+66],y:[y+13]});
 assert.equal(taken.slot,11);assert.equal(taken.egg.code,'L');assert.deepEqual(taken.rect,rects.slots[11]);
});
test('the retail Incubator cannot hand out one egg twice between Shelf draws',()=>{
 const slots=Array.from({length:25},(_,i)=>({left:i*10,top:10,right:i*10+8,bottom:18}));
 const home=new Int16Array(25);home[13]=home[14]=1;
 const shelf={field7f73:1,field7f77:1,contents:{slots,home}};
 const crate={most:3,out:[],tray:1,eggs:[{tray:1,slot:1,code:'AA'},{tray:1,slot:2,code:'BB'}]};
 const first={x:[131],y:[12]},second={x:[131],y:[12]},place={x:0,y:0};
 assert.equal(takeOddballzEgg(crate,place,first,shelf).egg.code,'AA');
 assert.equal(takeOddballzEgg(crate,place,second,shelf).egg,undefined);
 assert.deepEqual([first.eggTray,first.eggSlot,second.eggTray,second.eggSlot],[1,0,-1,-1]);
 second.x[0]=141;
 assert.equal(takeOddballzEgg(crate,place,second,shelf).egg.code,'BB');
 assert.deepEqual(crate.out,[{tray:1,slot:0},{tray:1,slot:1}]);
});

test('taking an egg uses the visible shelf slot and its published occupancy',()=>{
 const slot={left:221,top:42,right:238,bottom:53},bounds={left:200,top:30,right:360,bottom:84};
 const slots=Array.from({length:25},()=>({left:0,top:0,right:0,bottom:0}));
 slots[13]=slots[14]=slot;
 slots[24]={left:312,top:35,right:355,bottom:79};
 const missRect={left:216,top:30,right:360,bottom:84};
 const home=new Int16Array(25);home[14]=1;
 const shelf={field7f73:1,field7f77:1,contents:{slots,home,crateBounds:bounds}};
 const crate={most:1,out:[],tray:1,eggs:[{tray:1,slot:1,code:'A'},{tray:1,slot:2,code:'B'}],
  strip:{named(){assert.fail('retail pickup already has the displayed slot rectangles');}}};
 const shell={x:[slot.right],y:[slot.bottom]};
 const take=()=>takeOddballzEgg(crate,{x:0,y:0},shell,shelf);
 const result=take();
 assert.equal(result.egg.code,'B');assert.deepEqual([shell.eggTray,shell.eggSlot],[1,1]);
 assert.deepEqual(result.rect,slot);assert.notEqual(result.rect,slot);
 assert.deepEqual(take(),{rect:null});
 crate.out.length=0;home[14]=0;
 assert.deepEqual(take(),{rect:missRect});assert.deepEqual([shell.eggTray,shell.eggSlot],[-1,-1]);
 home[14]=1;shelf.field7f77=0;
 shelf.contents.crateBounds={left:0,top:0,right:0,bottom:0};
 assert.deepEqual(take(),{rect:missRect},'closing the tray disables pickup but retains both endpoint rectangles');
 slots[24]={left:-32768,top:35,right:32767,bottom:79};
 assert.deepEqual(take().rect,{...missRect,left:32763,right:-32764});
});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const s16=v=>(v<<16)>>16;

// ---- The hand: XCursor (XPLAT\XCURSOR.CPP, segment 1038), written again from the decompiled statements. ----
// Fields under the program's offsets: +0xa6 stack (words, 0x8a read, 0x84 top), +0xaa aim, +0xac hold, +0xae loop,
// +0xb0 delay, +0xb2 tick, +0xa2 shown, +0xa4 set, +0x3a disabled; the table DS:0e12 with 065a's counts.
function secondCursor(){
 const rec=ODDBALLZ_CURSOR_RUNS.map(r=>[...r,-1]),cnt=rec.map(r=>r.indexOf(-1)),f5e=rec.map(r=>r[0]),f60=rec.map((r,i)=>r[cnt[i]-1]);
 const o={a2:-1,a4:-1,aa:0,ac:0,ae:-1,b0:2,b2:0,x3a:0,s:{w:[],x8a:0,x84:0},log:[]};
 const compact=()=>{if(o.s.x8a!==0){o.s.w=o.s.w.slice(o.s.x8a,o.s.x84);o.s.x84-=o.s.x8a;o.s.x8a=0;}};
 const fbf=(n,sh)=>{if(o.x3a===0&&sh.active&&o.a4!==n){o.cls=n;const x=sh.x[0],y=sh.y[0];let inside=!(x<0||sh.width<x||y<0||sh.height<y);if(inside){o.a4=n;o.log.push(n);}}};
 const ca8=p=>{if(p===0){o.s.x8a=0;o.s.x84=0;o.s.w=[];o.ae=-1;o.ac=0;o.aa=-1;}else o.ac=0;};
 const cfb=(n,sh,force)=>{ca8(0);if(force)o.a4=-1;o.aa=n;o.a2=n;fbf(n,sh);};
 const bcb=r=>{compact();for(let i=1;i<cnt[r];i++)if(o.s.x8a<0x1000){o.s.w[o.s.x84++]=rec[r][i];}};
 const f1=(b,sh)=>{
  if(o.aa===-1){cfb(b,sh,0);return;}if(o.aa===b)return;
  let l4;for(l4=0;l4<17;l4++)if(f5e[l4]===o.aa&&f60[l4]===b)break;
  if(l4===17){outer:for(l4=0;l4<17;l4++)if(f5e[l4]===o.aa)for(let i2=0;i2<17;i2++)if(f60[l4]===f5e[i2]&&f60[i2]===b){bcb(l4);l4=i2;break outer;}}
  let done=false;
  if(l4===17){outer:for(let i2=0;i2<17;i2++)if(f5e[i2]===o.aa)for(let i3=0;i3<17;i3++)if(f60[i2]===f5e[i3])for(l4=0;l4<17;l4++)if(f60[i3]===f5e[l4]&&f60[l4]===b){bcb(i2);bcb(i3);bcb(l4);done=true;break outer;}
   if(!done)l4=17;}
  else{bcb(l4);done=true;}
  o.aa=b;o.ac=0;o.b2=o.b0;
 };
 return{o,go:f1,set:cfb,reset:ca8,
  play(r,h,sh){compact();f1(f5e[r],sh);o.ae=o.s.x84;bcb(r);o.ac=h;o.aa=f60[r];o.b2=o.b0;},
  tick(sh){if(o.s.x84===o.s.x8a){const before=o.ac;o.ac=s16(o.ac-1);if(o.ac!==0&&(o.ac>0)&&o.ae>=0)o.s.x8a=o.ae;void before;}else{o.b2++;if(o.b0<=o.b2){const n=o.s.w[o.s.x8a++];o.a2=n;fbf(n,sh);o.b2=0;}}if(o.ac<0)o.ac=0;}};
}
const shellAt=(x,y,width=640,height=480,active=true)=>{const s=createOddballzShell({width,height});s.x[0]=x;s.y[0]=y;s.active=active;return s;};

test('the hand\'s runs are the program\'s table (DS:0e12) and its base hands the cursors 1000 to 1006',()=>{
 assert.equal(ODDBALLZ_CURSOR_RUNS.length,17);
 assert.deepEqual(ODDBALLZ_CURSOR_RUNS.map(r=>[r[0],r.at(-1)]),[[0,0],[0,5],[5,0],[0,4],[4,0],[0,2],[2,0],[2,2],[0,1],[1,0],[0,6],[6,0],[2,2],[2,3],[3,2],[3,3],[0,0]]);
 assert.equal(ODDBALLZ_CURSOR_RUNS.flat().length,ODDBALLZ_CURSOR_RUNS.reduce((n,r)=>n+r.length,0));
 const wad=path.join(root,'local/oddballz/unpacked/ODDLINGZ/ODDBALLZ.WAD');
 if(fs.existsSync(wad)){
  // The data segment is NE segment 60: the 17 records of 30 words at DS:0e12, each ended by -1.
  const d=fs.readFileSync(wad),ne=d.readUInt16LE(0x3c),segTable=ne+d.readUInt16LE(ne+0x22),shift=d.readUInt16LE(ne+0x32),at=segTable+8*59,off=d.readUInt16LE(at)<<shift;
  for(let r=0;r<17;r++){const words=[];for(let i=0;i<30;i++)words.push(d.readInt16LE(off+0x0e12+r*0x3c+i*2));assert.deepEqual(words.slice(0,words.indexOf(-1)),ODDBALLZ_CURSOR_RUNS[r],`run ${r}`);}
 }
});

test('the hand: toward a base hand, a run played and held, one cursor an update, set only inside the stage (1038 written again)',()=>{
 const inside=shellAt(10,10),out=shellAt(-1,5);
 // From the pointing hand to the holding hand (5): run 1's numbers after its first, one an update with delay 1.
 let c=createOddballzCursor(),seen=[];setOddballzCursor(c,0,inside);c.delay=1;assert.deepEqual([c.classCursor,c.set,c.aim],[0,0,0]);
 goOddballzCursor(c,5,inside);for(let i=0;i<8;i++){tickOddballzCursor(c,inside);seen.push(c.shown);}
 assert.deepEqual(seen,[40,41,42,43,44,5,5,5]);assert.ok(oddballzCursorIdle(c));
 // No run goes from 5 to 3: two runs (5 -> 0, then 0 -> 2? no: 5 -> 0 -> ... ) are searched, then three.
 c=createOddballzCursor();setOddballzCursor(c,0,inside);c.delay=1;goOddballzCursor(c,5,inside);for(let i=0;i<6;i++)tickOddballzCursor(c,inside);
 goOddballzCursor(c,3,inside);seen=[];while(!oddballzCursorIdle(c)){tickOddballzCursor(c,inside);seen.push(c.shown);}
 assert.deepEqual(seen,[60,61,62,0,120,121,122,123,2,240,241,242,243,3],'5 -> 0 -> 2 -> 3, three runs');
 // A run held twice more: its numbers read again while the hold lasts (the stack read out costs one pass).
 c=createOddballzCursor();setOddballzCursor(c,2,inside);c.delay=1;playOddballzCursor(c,15,2,inside);seen=[];for(let i=0;i<30;i++){tickOddballzCursor(c,inside);seen.push(c.shown);}
 // First toward the run's first hand (2 -> 3, run 13), then the run, read again once (the stack read out costs a pass).
 assert.deepEqual(seen,[240,241,242,243,3,260,261,262,263,262,261,260,3,3,260,261,262,263,262,261,260,3,3,3,3,3,3,3,3,3]);
 // Outside the stage the class cursor changes and SetCursor is not called; the same cursor is not set twice.
 c=createOddballzCursor();setOddballzCursor(c,0,out);assert.deepEqual([c.classCursor,c.set],[0,-1]);setOddballzCursor(c,1,inside);assert.deepEqual([c.classCursor,c.set],[1,1]);
 const trace=[];c.trace=trace;setOddballzCursor(c,1,inside);assert.deepEqual(trace,[]);setOddballzCursor(c,1,inside,1);assert.deepEqual(trace,[['set',1]]);
 // An inactive window shows nothing.
 c=createOddballzCursor();setOddballzCursor(c,4,shellAt(1,1,640,480,false));assert.deepEqual([c.classCursor,c.set],[null,-1]);
});

test('the hand against a second writing of 1038:08f1, 0b00, 0bcb, 0ca8, 0cfb, 0dad, 0fbf over 300 random runs of calls',()=>{
 const r=createOddballzRandom(7);
 for(let run=0;run<300;run++){
  const c=createOddballzCursor(),two=secondCursor(),delay=1+r.next()%3;c.delay=delay;two.o.b0=delay;
  for(let step=0;step<60;step++){
   const sh=shellAt(r.next()%700-30,r.next()%500-10,640,480,r.next()%10!==0),k=r.next()%10,b=r.next()%7,run_=r.next()%17,hold=r.next()%3;
   if(k===0){setOddballzCursor(c,b,sh);two.set(b,sh,0);}
   else if(k===1){goOddballzCursor(c,b,sh);two.go(b,sh);}
   else if(k===2){playOddballzCursor(c,run_,hold,sh);two.play(run_,hold,sh);}
   else if(k===3){resetOddballzCursor(c,b&1);two.reset(b&1);}
   else{tickOddballzCursor(c,sh);two.tick(sh);}
   assert.deepEqual([c.shown,c.set,c.aim,c.hold,c.loop,c.tick,c.classCursor??null,c.words.slice(c.pos,c.top)],[two.o.a2,two.o.a4,two.o.aa,two.o.ac,two.o.ae,two.o.b2,two.o.cls??null,two.o.s.w.slice(two.o.s.x8a,two.o.s.x84)],`run ${run} step ${step}`);
  }
 }
});

// ---- The pointer (11b0:2f10's latches and 11b0:286e(0)). ----
test('the pointer: buttons latched by their messages, double clicks only latched (CS_DBLCLKS), the place read each update, nothing while inactive',()=>{
 const p=createOddballzPointer(),s=createOddballzShell({width:640,height:480});
 p.moveTo(10.7,20.2);p.leftDown();sampleOddballzShell(s,p);assert.deepEqual([s.left[0],s.left[1],s.x[0],s.y[0]],[1,0,10,20]);assert.ok(oddballzPressed(s,'left'));
 p.moveTo(15,25);sampleOddballzShell(s,p);assert.deepEqual([s.left[0],s.left[1],s.x[1],s.x[0]],[1,1,10,15]);assert.ok(!oddballzPressed(s,'left'));
 p.leftUp();sampleOddballzShell(s,p);assert.ok(oddballzReleased(s,'left'));
 // The second press of a double click: the double click is seen for one update, the button is not down.
 p.leftDoubleClick();sampleOddballzShell(s,p);assert.deepEqual([s.leftDouble[0],s.left[0]],[1,0]);sampleOddballzShell(s,p);assert.equal(s.leftDouble[0],0);
 // A press between two updates that ends before the second is not seen (the latch is read at the update).
 p.rightDown();p.rightUp();sampleOddballzShell(s,p);assert.equal(s.right[0],0);
 // Inactive: no button, no double click (and the double click's latch is cleared all the same).
 p.rightDown();p.active=false;p.rightDoubleClick();sampleOddballzShell(s,p);assert.deepEqual([s.right[0],s.rightDouble[0],p.rightDouble],[0,0,0]);
 p.active=true;sampleOddballzShell(s,p);assert.equal(s.right[0],1);
 // Ten updates of history.
 for(let i=0;i<12;i++){p.moveTo(i,i);sampleOddballzShell(s,p);}assert.deepEqual([...s.x],[11,10,9,8,7,6,5,4,3,2]);
});

// ---- The egg's filmstrip (1048) and the sprite base's slide (1130), written again. ----
const strip=frames=>({frames});
test('a filmstrip\'s animation: sequences to their end flag, the first step centred, the next ones following the frames (1048:0d16, 0ee2, 1134)',()=>{
 const f=(left,top,w,h,flags=0)=>({left,top,right:left+w,bottom:top+h,flags});
 const s=strip([f(10,10,4,6,6),f(0,0,8,8,2),f(1,2,8,9),f(3,1,5,5,4),f(5,5,2,2,1)]);
 s.frames[0].name='PutAwayA';s.frames[1].name='DroppedA';s.frames[4].name='Odd';s.frames.forEach(fr=>{fr.name??='';});
 const p=createOddballzFilmstripPlayer(s);queueOddballzFilmstrip(p,'DroppedA');assert.deepEqual(p.words,[1,2,3]);
 queueOddballzFilmstrip(p,'Odd');assert.deepEqual(p.words,[1,2,3,4],'no end flag after it: the one frame');
 queueOddballzFilmstrip(p,'Nothing');assert.equal(p.top,4);
 let rect={left:100,top:100,right:111,bottom:107};
 rect=stepOddballzFilmstrip(p,rect);assert.deepEqual(rect,{left:101,top:99,right:109,bottom:107},'frame 1 centred: (105,103) -> its own middle (4,4)');
 rect=stepOddballzFilmstrip(p,rect);assert.deepEqual(rect,{left:102,top:101,right:110,bottom:110},'moved by frame 2 - frame 1');
 rect=stepOddballzFilmstrip(p,rect);rect=stepOddballzFilmstrip(p,rect);assert.equal(stepOddballzFilmstrip(p,rect),null);
 clearOddballzFilmstrip(p);assert.deepEqual([p.top,p.pos,p.stepped],[0,0,0]);
 // Odd sizes: halves cut toward zero, also below zero.
 const q=createOddballzFilmstripPlayer(strip([Object.assign(f(-3,-3,3,3,6),{name:'A'})]));queueOddballzFilmstrip(q,'A');
 assert.deepEqual(stepOddballzFilmstrip(q,{left:-10,top:-10,right:-5,bottom:-5}),{left:-9,top:-9,right:-6,bottom:-6});
});

// 1130:253f and 1130:2aa1 written again (doubles; the x87's 80-bit middle results are rounded as JavaScript rounds:
// the port computes the same way, so this pins the statements, not the x87).
function secondSlide(s,stage,random){
 const PI=3.14159265358979,TWO=6.28318530717959,HALF=1.5707963267949;
 if(s.v<0.5&&-0.5<s.v){s.v=0;return;}
 s.v=s.k*s.v;while(PI<s.a)s.a-=TWO;while(s.a<-PI)s.a+=TWO;
 const sp=Math.fround(s.v),an=Math.fround(s.a),cx=Math.trunc((s.r+s.l)/2),cy=Math.trunc((s.b+s.t)/2),X=Math.cos(an)*sp+cx,Y=Math.sin(an)*sp+cy;
 let xi=s16(Math.trunc(X)),yi=s16(Math.trunc(Y));s.fx=X-xi+s.fx;s.fy=Y-yi+s.fy;xi=s16(Math.trunc(s.fx+xi));yi=s16(Math.trunc(s.fy+yi));s.fx-=s16(Math.trunc(s.fx));s.fy-=s16(Math.trunc(s.fy));
 const dx0=s16(xi-cx),dy0=s16(yi-cy);s.l+=dx0;s.r+=dx0;s.t+=dy0;s.b+=dy0;
 const before=s.a;let dx=0,dy=0;
 if(s.l<0){const d=s.a;if(!(d<=HALF&&d>=-HALF)){dx+=0-s.l;s.a=PI-s.a;}}
 if(stage.width<s.r){const d=s.a;if(d>=-HALF&&d!==-HALF&&d<HALF){dx+=stage.width-s.r;s.a=PI-s.a;}}
 if(s.t<0){const d=s.a;if(d>=-PI&&d!==-PI&&0>=d&&d!==0){dy+=0-s.t;s.a*=-1;}}
 if(stage.height<s.b){if(0<s.a&&s.a<PI){dy+=stage.height-s.b;s.a*=-1;}}
 s.l+=dx;s.r+=dx;s.t+=dy;s.b+=dy;
 if(s.a!==before&&s.sp!==0){const n=random.next(),m=s16(Math.trunc(s.sp*1000));s.a=(s16(n%m)/1000-s.sp/2)+s.a;}
 while(PI<s.a)s.a-=TWO;while(s.a<-PI)s.a+=TWO;
}
test('a thrown sprite slides with friction and comes back off the stage\'s edges (1130:253f with 2aa1) against a second writing, 2,000 slides',()=>{
 const r=createOddballzRandom(11),stage={width:640,height:480};
 for(let n=0;n<2000;n++){
  const sprite=createOddballzSprite(14),w=10+r.next()%40,h=10+r.next()%40,x=r.next()%700-30,y=r.next()%540-30;
  setOddballzSpriteRect(sprite,{left:x,top:y,right:x+w,bottom:y+h},stage);sprite.speed=r.next()%260/1.3;sprite.angle=(r.next()%20000-10000)/1000;sprite.friction=n%2?0.95:0.85;sprite.spread=n%3===0?1:0;
  const two={l:x,t:y,r:x+w,b:y+h,v:sprite.speed,a:sprite.angle,k:sprite.friction,sp:sprite.spread,fx:0,fy:0},ra=createOddballzRandom(n),rb=createOddballzRandom(n);
  for(let k=0;k<25;k++){slideOddballzSprite(sprite,stage,ra);secondSlide(two,stage,rb);
   assert.deepEqual([sprite.rect.left,sprite.rect.top,sprite.rect.right,sprite.rect.bottom,sprite.speed,sprite.angle,sprite.fraction.x,sprite.fraction.y],[two.l,two.t,two.r,two.b,two.v,two.a,two.fx,two.fy],`slide ${n} step ${k}`);}
 }
 // Below 0.5 a sprite stops; the egg's friction is 0.95.
 const still=createOddballzSprite(14);still.speed=0.49;slideOddballzSprite(still,stage,createOddballzRandom(1));assert.equal(still.speed,0);assert.equal(ODDBALLZ_SPRITE_PHYSICS.eggFriction,0.95);
 // Kept inside (1130:0739): left then right, top then bottom; wider than the stage, the right edge wins.
 const big=createOddballzSprite(14);setOddballzSpriteRect(big,{left:-5,top:470,right:700,bottom:490},stage);keepOddballzSpriteInside(big,stage);assert.deepEqual(big.rect,{left:-65,top:460,right:640,bottom:480});
});

test('the crate\'s places: near the funnel (1150:2752), the funnel\'s x (1150:27b0)',()=>{
 const shelf={left:922,top:440,right:1260,bottom:717};
 assert.deepEqual([oddballzNearFunnel(shelf,922,240),oddballzNearFunnel(shelf,1073,450),oddballzNearFunnel(shelf,1074,450),oddballzNearFunnel(shelf,921,300),oddballzNearFunnel(shelf,1000,239),oddballzNearFunnel(shelf,1000,451)],[true,true,false,false,false,false]);
 assert.equal(oddballzFunnelX(shelf),Math.trunc((1260-180-922)/2)+922);
});

test('funnel steering and approach comparisons keep the signed Shelf words at coordinate limits',()=>{
 const wide={left:-32760,right:32760,top:0,bottom:60};
 assert.equal(oddballzFunnelX(wide),32678);
 assert.equal(oddballzFunnelX({left:-100,right:79}),-100,'negative odd width truncates toward zero');
 assert.equal(oddballzNearFunnel({...wide,top:32766},0,32766),false);
 assert.equal(oddballzNearFunnel({...wide,top:-32766},0,-32766),false);
 const west={left:-32760,right:-32600,top:0,bottom:60};
 assert.equal(oddballzNearFunnel(west,32749,0),true);
 assert.equal(oddballzNearFunnel(west,32750,0),false);
});

// ---- The state machines (XSTATE.CPP, 1088:07ec, 09e9). ----
test('a state change leaves the state (0, 1), then enters the new one (1, 0); one asked for while entering leaves that one first',()=>{
 const m=createOddballzStateMachine(),calls=[];
 const handler=(state,enter,leave)=>{calls.push([state,enter,leave]);if(state===2&&enter)setOddballzState(m,3,handler);};
 setOddballzState(m,1,handler);tickOddballzState(m,handler);setOddballzState(m,2,handler);tickOddballzState(m,handler);
 assert.deepEqual(calls,[[0,0,1],[1,1,0],[1,0,0],[1,0,1],[2,1,0],[2,0,1],[3,1,0],[3,0,0]]);
 assert.deepEqual([m.state,m.entering,m.leaving,[...m.history.subarray(0,3)]],[3,0,0,[3,2,1]]);
});

// ---- The stage's order (1080:18ac). ----
test('the stage\'s order: a sprite goes before the one in front of it when its bottom plus z is above that one\'s top plus z',()=>{
 const sp=(name,top,bottom,z)=>({name,z,rect:{left:0,top,right:1,bottom}});
 const list=[sp('a',100,200,0),sp('shelf',300,577,-10000),sp('b',10,50,0),sp('held',0,5,10000)];sortOddballzSprites(list);
 assert.deepEqual(list.map(s=>s.name),['shelf','b','a','held'],'b, higher up, before a: drawn under it');
 // Not a full sort: one pass a call.
 const two=[sp('c',0,300,0),sp('d',100,150,0),sp('e',0,10,0)];sortOddballzSprites(two);assert.deepEqual(two.map(s=>s.name),['c','e','d']);
});

test('a settled playpen checks each adjacent depth once, preserving retail order after objects move',()=>{
 let reads=0;
 function actor(top,bottom,z){
  const bounds={top,bottom};
  return {z,bounds,get rect(){reads++;return bounds;}};
 }
 const settled=Array.from({length:40},(_,i)=>actor(i*4,i*4+3,0));
 const original=settled.slice();
 sortOddballzSprites(settled);
 assert.equal(reads,2*(settled.length-1));assert.deepEqual(settled,original);
 // Include overlaps, ties, a held toy, and a sprite moving to the back.
 for(const [index,top,bottom,z] of [[37,-20,-10,0],[15,48,85,0],[0,80,90,10000],[9,36,39,-10000],[16,48,85,0]]){
  Object.assign(settled[index].bounds,{top,bottom});settled[index].z=z;
  const native=settled.slice();
  for(let i=1;i<native.length;i++)for(let j=i;j<native.length;j++){
   const current=native[j],prior=native[j-1];
   if(current.bounds.bottom+current.z<prior.bounds.top+prior.z){native[j-1]=current;native[j]=prior;}
  }
  sortOddballzSprites(settled);
  assert.ok(settled.every((item,i)=>item===native[i]));
 }
});

// ---- With the asset tree: the bundle, the first start, an egg taken out, hatching, returned. ----
const hasTree=fs.existsSync(path.join(root,'resources/oddballz/index.json')),bundleDir=path.join(root,'build/resources/oddballz/bundle');
const reason=!hasTree?'no resources/oddballz/ tree':!fs.existsSync(path.join(bundleDir,'manifest.json'))?'no Oddballz bundle (python -m tools.oddballz.assets bundle)':false;
async function playpenFrom(stage){
 const {openOddballzBundle,loadOddballzPlaypen,loadOddballzHatching,ODDBALLZ_BUNDLE_ROUTE}=await import('../../web/oddballz/bundle.js'),{createOddballzPlaypen}=await import('../../web/oddballz/playpen.js');
 const {createBrowserPictureKeeper}=await import('../../web/shared/browser-picture-keep.js'),keeper=createBrowserPictureKeeper({Worker:null});
 const fetch=async url=>{const bytes=fs.readFileSync(path.join(bundleDir,url.slice(ODDBALLZ_BUNDLE_ROUTE.length)));return{ok:true,status:200,json:async()=>JSON.parse(bytes.toString('utf8')),arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};};
 const bundle=await openOddballzBundle({fetch,unpack:p=>keeper.unpack(p)}),scene=await loadOddballzPlaypen(bundle);Object.assign(scene,await loadOddballzHatching(bundle,scene));
 // As the page does (app.js, after loadOddballzHatching): a bundle with shelf waves gets its shelf sound, which
 // the Cat's sound owner shares (cat-sound.js, 1068:13d3). The current bundle carries cat-sounds, so the world
 // sets that owner up. Silent output and a fixed tick, as in the world tests.
 const {loadOddballzShelfWaves,createOddballzShelfSound}=await import('../../web/oddballz/shelf-sound.js'),waves=await loadOddballzShelfWaves(bundle);
 if(waves)scene.createShelfSound=random=>createOddballzShelfSound(waves,{running:false,playWave:()=>1},random,()=>100);
 return{scene,trayGreeting:bundle.manifest.stageContents===1,playpen:createOddballzPlaypen(scene,stage,{readLocalTime:()=>new Date(2026,10,18,12,5)}),close:()=>keeper.close?.()};
}
test('the tree\'s bundle: Walret\'s egg taken out, carried, let go, wobbling and hatching, the hand as it goes; then another egg back through the funnel',{skip:reason,timeout:300000},async()=>{
 const {oddballzCrateRects}=await import('../../web/oddballz/egg.js'),{oddballzSurfaceRgba}=await import('../../web/oddballz/playpen.js');
 const {scene,playpen,close,trayGreeting}=await playpenFrom({width:1280,height:757});
 try{
  const w=playpen.world,p=playpen.pointer,rects=oddballzCrateRects(w.crate,w.place),slot=rects.slots[6],log=[];
  const step=()=>{playpen.update();log.push({u:w.updates,gs:w.cat.gs.state,st:w.cat.sm.state,cursor:playpen.cursor,egg:w.egg.player?.current??-1,held:w.egg.held,shown:w.cat.shown,holder:w.egg.holder});};
  // SHLF's EggA (46,110)-(74,147) and EggL (137,203)-(165,239) moved by the place less ShlfA's corner (29,24), 5 more each way.
  assert.deepEqual([w.place,rects.crate,slot],[{x:922,y:440},{left:934,top:521,right:1063,bottom:660},{left:1000,top:571,right:1028,bottom:608}]);
  // The egg lies hidden in the shelf with the crate's rectangle (1150:4b86); the creature in its egg (global state egg, inEgg).
  assert.deepEqual([w.egg.holder,w.egg.shown,w.egg.rect,w.cat.gs.state,w.cat.sm.state,w.cat.shown],[w.shelf,0,rects.crate,0x1c,0x54,0]);
  p.moveTo(1014,589);step();
  // The full bundle supplies tray voices. Honker in slot one greets the player even with silent output.
  assert.equal(w.crate.trayVoicesAvailable,trayGreeting);
  if(trayGreeting)assert.deepEqual([w.cat.field9259,w.cat.field925b],[1,10]);
  step();p.leftDown();step();
  // Taken (1130:0ed6 then 1158:024a/0608): slot 7's egg, out of the crate, GrabbedA centred on the slot; the hand closes.
  assert.deepEqual([w.egg.code,w.crate.out,w.egg.holder,w.egg.held,w.egg.player.current,w.egg.rect],['WA',[{tray:1,slot:6}],null,1,1,{left:995,top:564,right:1033,bottom:614}]);
  assert.deepEqual(w.cat.heard,[['event',0x25]]);
  for(let i=0;i<20;i++){p.moveTo(p.x-25,p.y-8);step();}
  // Carried by the pointer's moves (the first held update keeps its place).
  const grip={x:1014-25*20,y:589-8*20};
  assert.deepEqual([w.egg.hold.x,w.egg.hold.y],[grip.x,grip.y]);
  // An authored wobble can shift the drawn frame's centre under the moving hand.
  const {strip,current}=w.egg.player,frame=strip.frames[current],grabbed=strip.named('GrabbedA');
  const centre=(f,a,b)=>Math.trunc((f[a]+f[b])/2);
  assert.deepEqual(w.egg.middle,{
   x:grip.x+centre(frame,'left','right')-centre(grabbed,'left','right'),
   y:grip.y+centre(frame,'top','bottom')-centre(grabbed,'top','bottom')
  });
  p.leftUp();step();
  // Let go without a move since the update before: speed 0, a drop (<= 50), event 0x28, the egg stays.
  assert.deepEqual([w.egg.held,w.egg.speed,w.cat.heard.at(-1)],[0,0,['event',0x28]]);
  for(let i=0;i<4;i++)step();
  const cursors=log.map(e=>e.cursor);assert.deepEqual(cursors.slice(0,9),[1000,1000,1000,1040,1041,1042,1043,1044,1005]);
  assert.deepEqual(cursors.slice(23,28),[1005,1060,1061,1062,1000],'let go: the hand opens');
  let n=0;while(w.cat.sm.state!==0x53&&n<5000){step();n++;}
  const hatch=w.updates;
  // Hatching (10d8:0626): Walret loaded, its middle on the egg's; the egg opens (DroppedA, frames 2..10 of WA), the
  // creature shown on the third update, out at its script's cue 0 (the egg put away), then global state lazy (age 0).
  assert.equal(w.cat.code,'WA');
  assert.notEqual(w.cat.being.model,scene.creatures.get('WA').model);
  const after=[];for(let i=0;i<40&&w.cat.gs.state===0x1c;i++){step();after.push([w.egg.player.current,w.cat.shown,w.egg.holder]);}
  assert.deepEqual(after.slice(0,10).map(a=>a[0]),[2,3,4,5,6,7,8,9,10,10]);assert.deepEqual(after.slice(0,3).map(a=>a[1]),[0,1,1]);
  assert.deepEqual([w.cat.gs.state,w.cat.sm.state,w.cat.targetType,w.cat.field94c7,w.cat.out,w.cat.inEgg,w.egg.holder,w.crate.out],[9,32,5,0,1,0,w.shelf,[{tray:1,slot:6}]]);
  // The first moment after hatching: action 0x3fc (1020) for a creature of age 0, without transitions.
  assert.ok(w.cat.being.sprite.history.includes(0x3fc));assert.ok(w.cat.being.sprite.history.includes(0x98));
  const expectedTick=expectedWalretHatch(3,24,{trayGreeting});
  assert.deepEqual([hatch,w.updates,after.length],[expectedTick,expectedTick+13,13]);
  const expected=expectedWalretPixels(scene,w.cat.being),{surface}=playpen.draw();
  assert.equal(sha(oddballzSurfaceRgba(surface,scene.rgb)),sha(expected),'full post-hatch stage RGBA');
  // With one creature out, another egg cannot be taken: a press on the crate leaves everything (2a1b's count check).
  p.moveTo((rects.slots[1].left+rects.slots[1].right)>>1,(rects.slots[1].top+rects.slots[1].bottom)>>1);step();p.leftDown();step();p.leftUp();step();
  assert.deepEqual([w.crate.out,w.egg.holder],[[{tray:1,slot:6}],w.shelf]);
 }finally{close();}
});
