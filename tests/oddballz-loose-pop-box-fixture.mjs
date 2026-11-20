import assert from 'node:assert/strict';

export async function exerciseLoosePopBoxSwat(hatch,prepareScene){
 const {w,pointer,step}=await hatch('MODVARK','AE',1,prepareScene);
 const {cat,jack}=w;
 assert.equal(jack.holder,w.shelf);
 pointer.moveTo(jack.middle.x,jack.middle.y);step();pointer.leftDown();step();
 assert.equal(jack.held,1);
 pointer.moveTo(cat.middle.x+80,cat.middle.y);step();step();pointer.leftUp();step();
 assert.equal(jack.held,0);assert.equal(jack.holder,null);
 pointer.moveTo(1240,20);

 let approached=false,hits=0;
 for(let tick=0;tick<1000;tick++){
  const swatting=cat.gs.state===15&&cat.sm.state===54&&cat.targetType===20;
  step();
  if(cat.gs.state===15&&cat.targetType===20&&cat.sm.state===25)approached=true;
  if(swatting&&jack.field7e39){
   hits++;
   assert.ok(approached);assert.equal(jack.holder,null);assert.equal(jack.held,0);
   // A successful loose-box hit can consume its second roll and leave the
   // same swatting action active instead of requesting another approach.
   if(cat.gs.state===15&&cat.targetType===20&&cat.sm.state===54)return {w,pointer,step};
  }
 }
 assert.fail('Modvark did not continue swatting after a loose Jack hit; approached='+approached+', hits='+hits);
}
