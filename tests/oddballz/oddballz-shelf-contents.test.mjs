import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {readOddballzFrameTable} from '../../web/oddballz/art.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {publishOddballzShelfContents} from '../../web/oddballz/shelf-contents.js';

const ids=[16,17,18,19,20,21,22,24,25,15,26,23,32];
const asset=new URL('../../resources/oddballz/common/base/filmstrips/SHLF.json',import.meta.url);
const original={skip:!existsSync(asset)&&'Original SHLF frame table unavailable'};
const rect=(left,top,right,bottom)=>({left,top,right,bottom});
function fixture(frames=readOddballzFrameTable(readFileSync(asset)),base='ShlfA'){
 const named=name=>frames.find(frame=>frame.name===name);
 const owners=new Map([1,3,14,...ids].map(id=>[id,createOddballzSprite(id)]));
 const shelf=owners.get(1),limbo=owners.get(3),egg=owners.get(14),reads=[];
 Object.assign(shelf,{field7f73:1,field7f75:0,field7f77:1,field825f:0,buttonFrameOffsets:new Int16Array(13),
  player:{strip:{frames,named},current:named(base).index}});
 for(const id of [...ids,14])owners.get(id).holder=shelf;
 owners.get(26).field7f73=1;
 const context={stage:{width:640,height:480},crate:{tray:1,eggs:[{tray:1,slot:1},{tray:1,slot:12}],out:[{tray:1,slot:11}]},
  resolveSprite(id){reads.push(id);return owners.get(id);}};
 const draw=rect(36,15,374,292);
 return{shelf,limbo,egg,owners,reads,draw,context,named,run:()=>publishOddballzShelfContents(shelf,draw,context)};
}

test('closed shelf contents use the active frame origin and physical signed-word centres',()=>{
 const rows=[['ShlfB',171,24,367,301],['Shlf_FnlA',46,24,164,38],
  ['Shlf_Button0A',182,57,203,89],['Shlf_Button1A',206,56,235,89],['Shlf_Button2A',237,56,272,89],
  ['Shlf_Button3A',274,56,311,89],['Shlf_Button4A',312,56,340,89],['Shlf_Button5A',341,56,364,89],['Shlf_TabA',240,289,300,301]];
 const f=fixture(rows.map(([name,...bounds],index)=>({name,index,...rect(...bounds)})),'ShlfB');
 f.shelf.field7f73=0;f.shelf.field7f75=1;
 Object.assign(f.draw,rect(20000,100,20196,377));
 const layout=f.run(),jar=f.owners.get(15);
 assert.deepEqual(layout.buttons[0],rect(20011,133,20032,165));assert.deepEqual(layout.funnel,rect(19875,100,19993,114));
 assert.deepEqual(jar.rect,f.draw);assert.deepEqual(jar.middle,{x:-12670,y:238});assert.equal(jar.offStage,1);
 assert.deepEqual([jar.fieldb3,jar.fieldb1],[1,1]);assert.deepEqual(f.egg.rect,f.draw);
});

test('shelf contents publish authored slot rectangles, signed centres and crate bounds to home owners',original,()=>{
 const f=fixture(),layout=f.run(),get=id=>f.owners.get(id);
 assert.deepEqual(f.reads.slice(0,2),[3,26]);assert.deepEqual(Array.from(layout.home.slice(0,13)),ids.map(()=>1));
 assert.deepEqual(layout.slots[0],rect(202,92,271,134));assert.deepEqual(get(16).rect,rect(204,94,269,132));
 assert.deepEqual(get(19).rect,rect(201,182,231,217));assert.deepEqual(get(20).rect,rect(274,177,319,221));
 assert.deepEqual(get(24).rect,rect(329,229,365,259));assert.deepEqual(get(15).rect,rect(285,235,312,263));
 assert.deepEqual(get(15).middle,{x:298,y:249});assert.deepEqual(get(26).rect,rect(343,89,367,126));
 assert.deepEqual(f.egg.rect,rect(48,96,177,235));assert.equal(layout.home[13],1);assert.equal(layout.home[24],0);
});

test('shelf publication keeps the moving toy and crate bounds without temporary coordinate arrays',original,()=>{
 const f=fixture(),layout=f.run(),{toyBounds,crateBounds,slots}=layout;
 const expected=(a,b,c=b)=>{
  const word=n=>n<<16>>16;
  return rect(word(Math.min(a.left,b.left,c.left)-5),word(Math.min(a.top,b.top,c.top)-5),
   word(Math.max(a.right,b.right,c.right)+5),word(Math.max(a.bottom,b.bottom,c.bottom)+5));
 };
 const counts=[],mapDescriptor=Object.getOwnPropertyDescriptor(Array.prototype,'map');
 function publish(){
  let count=0;
  function countedMap(...args){
   if((this.length===3&&this[0]===slots[1]&&this[1]===slots[11]&&this[2]===slots[7])||
      (this.length===2&&this[0]===slots[13]&&this[1]===slots[24]))count++;
   return Reflect.apply(mapDescriptor.value,this,args);
  }
  let result;
  Object.defineProperty(Array.prototype,'map',{...mapDescriptor,value:countedMap});
  try{result=f.run();}finally{Object.defineProperty(Array.prototype,'map',mapDescriptor);}
  assert.equal(result,layout);
  counts.push(count);
  assert.equal(layout.toyBounds,toyBounds);assert.equal(layout.crateBounds,crateBounds);
  assert.deepEqual(toyBounds,f.shelf.field7f73?expected(slots[1],slots[11],slots[7]):rect(0,0,0,0));
  assert.deepEqual(crateBounds,f.shelf.field7f73&&f.shelf.field7f77?expected(slots[13],slots[24]):rect(0,0,0,0));
 }
 const oldX=toyBounds.left,oldY=crateBounds.top;
 f.draw.left+=17;f.draw.top-=9;publish();
 assert.equal(toyBounds.left,oldX+17);assert.equal(crateBounds.top,oldY-9);
 Object.assign(f.draw,rect(32620,-32767,32767,-32500));publish();
 f.shelf.field7f77=0;publish();
 f.shelf.field7f73=0;publish();
 assert.deepEqual(counts,[0,0,0,0]);
});

test('publishing the open egg tray reads each registered egg once; of the out slots the first five, and all of them where more than five eggs may be out',original,()=>{
 const f=fixture(),crate=f.context.crate;
 let trayReads=0;
 crate.eggs=Array.from({length:24},(_,i)=>({
  get tray(){trayReads++;return 1+Math.floor(i/12);},slot:i%12+1
 }));
 crate.out=[{tray:1,slot:0},{tray:2,slot:1},{tray:1,slot:5},{tray:1,slot:8},{tray:2,slot:10},{tray:1,slot:11}];
 // most: how many eggs the crate allows out. Up to five, the original's five entries are read and a sixth is not.
 for(const [most,sixth] of [[crate.most,[]],[1,[]],[5,[]],[6,[11]],[80,[11]]])for(const tray of [1,2]){
  crate.most=most;crate.tray=tray;trayReads=0;
  const visible=Array.from(f.run().home.slice(13));
  const absent=tray===1?[0,5,8,...sixth]:[1,10];
  assert.deepEqual(visible,Array.from({length:12},(_,i)=>Number(!absent.includes(i))),`most ${most}, tray ${tray}`);
  assert.equal(trayReads,crate.eggs.length);
 }
});

test('published tray art stays in slot order as the tray, lights and installed eggs change',original,()=>{
 const f=fixture(),crate=f.context.crate;
 const a={tray:1,slot:1},b={tray:1,slot:12},c={tray:2,slot:1};
 crate.eggs=[b,c,a];crate.out=[{tray:1,slot:11}];
 const {trayEggs,home}=f.run();
 assert.deepEqual(trayEggs,[a,b]);assert.equal(home[24],0);
 crate.eggs[2]={...a,code:'replacement'};
 assert.equal(f.run().trayEggs,trayEggs);assert.equal(trayEggs[0],crate.eggs[2]);
 crate.tray=2;f.run();assert.deepEqual(trayEggs,[c]);
 f.shelf.field7f77=0;f.run();assert.deepEqual(trayEggs,[]);
 f.shelf.field7f77=1;f.owners.get(26).field7f73=0;f.run();assert.deepEqual(trayEggs,[]);
 assert.equal(home[13],1,'the egg is still at home with the lights off');
 f.owners.get(26).field7f73=1;f.run();assert.deepEqual(trayEggs,[c]);
});

test('shelf contents apply live animation offsets and migrate only the owners at home',original,()=>{
 const f=fixture(),foreign=f.owners.get(18);
 foreign.holder=f.egg;const oldRect={...foreign.rect};f.shelf.field7f75=1;f.shelf.field7f77=0;
 f.shelf.field825f=1;f.owners.get(26).field7f73=0;f.owners.get(15).holder=f.limbo;
 const layout=f.run(),jar=f.owners.get(15),frame=f.shelf.player.strip.frames[f.named('GJarA').index+1];
 assert.equal(jar.holder,f.shelf);assert.equal(f.shelf.fieldb1,1);assert.equal(foreign.holder,f.egg);
 assert.equal(layout.home[2],0);assert.deepEqual(foreign.rect,oldRect);
 assert.deepEqual(jar.rect,rect(frame.left+7,frame.top-9,frame.right+7,frame.bottom-9));
 assert.deepEqual(f.owners.get(26).rect,rect(345,92,368,125));
 assert.equal(f.egg.holder,f.limbo);assert.deepEqual(f.egg.rect,f.draw);
 f.shelf.field7f73=0;const same=f.run();assert.equal(same,layout);
 for(const id of ids.filter(id=>id!==18)){assert.equal(f.owners.get(id).holder,f.limbo);assert.deepEqual(f.owners.get(id).rect,f.draw);}
 assert.deepEqual(same.slots[9],rect(frame.left+7,frame.top-9,frame.right+7,frame.bottom-9));
});

test('shelf contents finish earlier holder moves before a missing required owner and publish no premature toy rectangles',original,()=>{
 const f=fixture();f.shelf.field7f75=1;f.shelf.field7f73=0;f.owners.delete(20);
 assert.throws(f.run,/type.?20/i);
 for(const id of [16,17,18,19]){assert.equal(f.owners.get(id).holder,f.limbo);assert.deepEqual(f.owners.get(id).rect,rect(0,0,0,0));}
 assert.equal(f.owners.get(21).holder,f.shelf);assert.equal(f.egg.holder,f.shelf);
});
