import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readOddballzFrameTable} from '../../web/oddballz/art.js';
import {openOddballzStorage} from '../../web/oddballz/storage.js';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';
import {bindOddballzCreatureProfiles} from '../../web/oddballz/app.js';

export async function exerciseSuspendedRetailTray(modernEggWorld,tree){
 const {indexedDB}=memoryOrigin(),win=new EventTarget(),doc=new EventTarget(),services={};
 let game,write;const modes=[];
 const retire=await bindOddballzCreatureProfiles(services,{win,doc,onFailure:assert.fail,
  openStorage:()=>openOddballzStorage({indexedDB}),checkpoint(options){
   modes.push(options?.continuing);write=game.w.checkpointEggTray();
  }});
 const open=scene=>modernEggWorld('WALRET','WA',1,false,null,[stockGrinnz(tree)],s=>Object.assign(s,scene));
 try{
  game=open(services);
  function next(){
   const {pointer,step,w}=game,r=w.shelf.contents.buttons[11];
   pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();
   pointer.leftDown();step();pointer.leftUp();step();w.publishShelfContents();
  }
  next();assert.equal(game.w.crate.tray,2);
  win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:true}));await write;
  const db=await openOddballzStorage({indexedDB});
  try{
   const restored=open({creatureProfiles:await db.readCreatureProfiles()});
   assert.equal(restored.w.crate.tray,2);assert.equal(restored.w.shelf.contents.home[13],1);
   doc.visibilityState='hidden';doc.dispatchEvent(new Event('visibilitychange'));
   assert.deepEqual(modes,[true]);
   win.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}));
   doc.visibilityState='visible';doc.dispatchEvent(new Event('visibilitychange'));next();
   win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:true}));await write;
   assert.equal((await db.readCreatureProfiles()).toyOptions.get(0x81),2);
  }finally{db.close();}
 }finally{retire();}
}

function stockGrinnz(tree){
 const [name,tray,slot]=readFileSync(new URL('eggs/GRINNZ/odd/text/GZ.tag',tree),'latin1').trim().split(/\s+/);
 const frames=readOddballzFrameTable(readFileSync(new URL('eggs/GRINNZ/odd/filmstrips/GZ.json',tree)));
 return {name,code:'GZ',tray:Number(tray),slot:Number(slot),filmstrip:{frames,named:n=>frames.find(f=>f.name===n)}};
}
export async function exerciseChangedRetailRoster(modernEggWorld,tree){
 const {indexedDB}=memoryOrigin(),grinnz=stockGrinnz(tree);
 async function visit(extraEggs,play){
  const db=await openOddballzStorage({indexedDB});
  try{
   const creatureProfiles=await db.readCreatureProfiles();
   const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,extraEggs,scene=>{
    Object.assign(scene,{creatureProfiles,writeToyOptions:rows=>db.writeToyOptions(rows)});
   });
   function press(rect){
    pointer.moveTo((rect.left+rect.right)>>1,(rect.top+rect.bottom)>>1);
    step();pointer.leftDown();step();
   }
   function release(){pointer.leftUp();step();w.publishShelfContents();}
   await play(w,press,release);
  }finally{db.close();}
 }
 await visit([grinnz],async(w,press,release)=>{
  press(w.shelf.contents.buttons[11]);release();
  assert.deepEqual([w.crate.tray,w.shelf.contents.home[13]],[2,1]);
  await w.checkpointEggTray();
 });
 await visit([],async(w,press,release)=>{
  assert.equal(w.crate.tray,2);
  assert.ok(w.shelf.contents.home.slice(13).every(present=>!present));
  press(w.shelf.contents.slots[13]);
  assert.deepEqual([w.egg.held,w.crate.out],[0,[]]);release();
  await w.checkpointEggTray();
 });
 await visit([grinnz],(w,press)=>{
  assert.equal(w.crate.tray,2);press(w.shelf.contents.slots[13]);
  assert.deepEqual([w.egg.code,w.egg.held,w.shell.eggTray,w.shell.eggSlot],['GZ',1,2,0]);
 });
 await visit([],(w,press,release)=>{
  press(w.shelf.contents.buttons[10]);release();press(w.shelf.contents.slots[19]);
  assert.deepEqual([w.egg.code,w.egg.held,w.shell.eggTray,w.shell.eggSlot],['WA',1,1,6]);
 });
}
export function exerciseRetailEggTray(modernEggWorld,tree){
 const {w,pointer,step}=modernEggWorld('WALRET','WA',1,false,null,[stockGrinnz(tree)]);
 const {shelf,crate}=w;
 function hover(r){pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();}
 function turn(button){
  hover(shelf.contents.buttons[button]);pointer.leftDown();step();pointer.leftUp();step();
  assert.equal(w.hand.classCursor,-99);w.publishShelfContents();
  step();assert.equal(w.hand.classCursor,0);
 }
 function occupied(){return [...shelf.contents.home.slice(13)].flatMap((present,i)=>present?[i+1]:[]);}
 assert.deepEqual([crate.tray,occupied()],[1,[7]]);
 turn(10);assert.deepEqual([crate.tray,occupied()],[3,[]]);
 turn(11);assert.deepEqual([crate.tray,occupied()],[1,[7]]);
 turn(11);assert.deepEqual([crate.tray,occupied()],[2,[1]]);
 hover(shelf.contents.slots[13]);pointer.leftDown();step();
 assert.deepEqual([w.egg.code,w.egg.held,w.shell.eggTray,w.shell.eggSlot],['GZ',1,2,0]);
 hover(shelf.contents.buttons[11]);step();assert.equal(crate.tray,2);
 pointer.moveTo(450,380);step();step();pointer.leftUp();step();
 assert.deepEqual(crate.out,[{tray:2,slot:0}]);
 turn(10);assert.deepEqual([crate.tray,occupied()],[1,[7]]);
 turn(11);assert.deepEqual([crate.tray,occupied()],[2,[]]);
 assert.deepEqual([w.egg.code,w.shell.eggTray,w.shell.eggSlot],['GZ',2,0]);
}

export async function exerciseSavedRetailTray(modernEggWorld,tree){
 const {indexedDB}=memoryOrigin(),writes=[];
 async function open(extraEggs=[stockGrinnz(tree)]){
  const db=await openOddballzStorage({indexedDB}),profiles=await db.readCreatureProfiles();
  const game=modernEggWorld('WALRET','WA',1,false,null,extraEggs,scene=>{
   scene.creatureProfiles=profiles;
   scene.writeToyOptions=changes=>{writes.push([...changes]);return db.writeToyOptions(changes);};
  });
  return {...game,db};
 }
 const {w,pointer,step,db}=await open(),{shelf}=w;
 function hover(r){pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);step();}
 function next(){hover(shelf.contents.buttons[11]);pointer.leftDown();step();pointer.leftUp();step();w.publishShelfContents();}
 next();hover(shelf.contents.slots[13]);pointer.leftDown();step();assert.equal(w.egg.code,'GZ');
 pointer.moveTo(450,380);step();step();pointer.leftUp();step();next();
 assert.deepEqual([w.crate.tray,w.crate.out,w.shell.eggTray],[3,[{tray:2,slot:0}],2]);
 assert.deepEqual(writes,[]);
 await w.checkpointEggTray();await w.checkpointEggTray();
 assert.deepEqual(writes,[[[0x81,2]]]);
 const retailOnly=await open([]);assert.equal(retailOnly.w.crate.tray,1);
 await retailOnly.w.checkpointEggTray();retailOnly.db.close();
 // Returning to the larger roster restores its third tray without a new selection.
 const other=await open();assert.equal(other.w.crate.tray,3);assert.deepEqual(other.w.crate.out,[]);other.db.close();
 // This still-open retail-only roster displays tray one because it cannot
 // display the saved third tray. No one turns the shelf arrows in this tab.
 const smaller=await open([]);assert.equal(smaller.w.crate.tray,1);
 hover(w.egg.rect);pointer.leftDown();step();assert.equal(w.egg.held,1);
 pointer.moveTo(shelf.rect.left+50,shelf.rect.top-60);step();step();
 assert.equal(w.crate.funnel,1);pointer.leftUp();step();
 for(let t=0;t<180&&w.crate.out.length;t++)step();
 assert.deepEqual([w.crate.tray,w.crate.out],[2,[]]);assert.equal(writes.length,1);
 await w.checkpointEggTray();db.close();
 assert.deepEqual(writes,[[[0x81,2]],[[0x81,1]]]);
 await smaller.w.checkpointEggTray();smaller.db.close();
 const last=await open();assert.equal(last.w.crate.tray,2);assert.equal(last.w.shelf.contents.home[13],1);last.db.close();
}
