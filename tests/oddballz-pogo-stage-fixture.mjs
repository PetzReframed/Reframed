import assert from 'node:assert/strict';
import {openStockOddballzPictures} from './oddballz-stock-pictures-fixture.mjs';
import {loadStockOddballzTransformResolver} from './oddballz-stock-transform-fixture.mjs';

export async function loosePogoHitsStockWalret(hatch,afterCharge,dropPoint=cat=>cat.middle){
 const art=await openStockOddballzPictures();
 const {w,pointer,step}=hatch(1,true,await loadStockOddballzTransformResolver(),scene=>{
  scene.stageContents.shelf.filmstrips.set('\\art\\flmstrps\\Wind.flm',art.filmstrip('common/retail','WIND'));
 });
 const {cat}=w,pogo=w.resolveSprite(21),ball=w.resolveSprite(17),options=w.openToyOptions();
 assert.equal(typeof w.processCatEvents,'function','retail Cat dispatch is active');
 options.preview(108,1);await options.accept();
 const take=toy=>{
  pointer.moveTo(toy.middle.x,toy.middle.y);step();pointer.leftDown();step();
  assert.equal(toy.held,1,'the shelf released type '+toy.type);
 };
 const drop=(toy,x,y)=>{
  pointer.moveTo(x,y);step();step();pointer.leftUp();step();
  assert.equal(toy.held,0);assert.equal(toy.holder,null);
 };
 take(pogo);
 const point=dropPoint(cat);
 drop(pogo,point.x,point.y);
 assert.ok(pogo.field7f73<=40);
 take(ball);
 // Dropping the Seismo-Ball charges all loose Robo Pogos. Land away from
 // Walret so the separate Ball-hit response cannot stand in for the Pogo.
 drop(ball,cat.middle.x>w.stage.width/2?200:w.stage.width-200,120);
 assert.ok(pogo.field7f73>=42,'Seismo-Ball charged the loose Robo Pogo');
 if(afterCharge)return afterCharge({w,pointer,step});
 for(let i=0;i<180&&cat.responsePacket[2]!==214;i++)step();
 assert.ok(cat.heard.some(([kind,id])=>kind==='event'&&id===139),
  'loose Pogo contact, charge='+pogo.field7f73+' cat='+JSON.stringify(cat.middle)+' pogo='+JSON.stringify(pogo.middle));
 assert.deepEqual(cat.responsePacket.slice(0,3),[21,139,214]);
 assert.deepEqual([pogo.held,cat.targetType,cat.gs.state,cat.sm.state],[0,21,18,61]);
}

export async function carryChargedPogoAgainstWalret(hatch){
 await loosePogoHitsStockWalret(hatch,({w,pointer,step})=>{
  const {cat,roboPogo:pogo}=w,charge=pogo.field7f73;
  pointer.moveTo(pogo.middle.x,pogo.middle.y);pointer.leftDown();step();
  assert.deepEqual([pogo.held,w.held,pogo.field7f73],[1,1,charge]);
  const contacts=[];
  for(let tick=0;tick<35&&contacts.length<2;tick++){
   const start=cat.heard.length;
   pointer.moveTo(pointer.x+cat.middle.x-pogo.middle.x,pointer.y+cat.middle.y-pogo.middle.y);
   step();
   if(cat.heard.slice(start).some(([kind,id])=>kind==='event'&&id===139)){
    contacts.push(tick);assert.equal(pogo.field7f89,9);
   }
   assert.equal(pogo.held,1);
  }
  assert.equal(contacts.length,2,'the held charged toy must contact Walret twice');
  assert.equal(contacts[1]-contacts[0],10,'the held-contact cooldown is ten updates');
  assert.equal(pogo.field7f73,charge);
  pointer.moveTo(450,180);step();step();
  const start=cat.heard.length;
  pointer.moveTo(525,180);pointer.leftUp();step();
  assert.ok(cat.heard.slice(start).some(([kind,id])=>kind==='event'&&id===125));
  assert.deepEqual([pogo.held,pogo.field7f73,pogo.speed],[0,40,20]);
  assert.equal(pogo.player.current,pogo.player.strip.named('PlayLoopA').index);
 },()=>({x:275,y:160}));
}
