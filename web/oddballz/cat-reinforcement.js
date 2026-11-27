// 10b8:1816 (+41c, center flag 1) reads the configured center of each
// slider immediately before adjusting it. Exactly 50 takes the positive arm.
function adjustFromCenter(cat,index,amount){
 const slider=cat.sliders[index],center=slider.center;
 if(!Number.isInteger(amount)||!Number.isInteger(center))throw Error(`Cat reinforcement requires slider ${index} center and adjustment.`);
 slider.add(center<50?-amount:amount);
}

// Cat +404, 10b8:1581. Modes 3 and 4 pass a zero center flag to +41c.
export function reinforceOddballzCat(cat,mode=1,world){
 if(mode===5){
  for(const i of [0,2,3])adjustFromCenter(cat,i,15);
  return;
 }
 if(mode===3||mode===4){
  const adjustment=mode===3?15:-15;
  for(const i of [0,2,3])cat.sliders[i].add(adjustment);
  return;
 }
 if(mode!==1&&mode!==2)throw Error(`Cat reinforcement mode ${mode} is not ported.`);
 const sign=mode===1?1:-1;
 if(mode===2)cat.sliders[1].add(-15);
 if(cat.learningCooldown>0&&cat.field9295!==-1){
  if(!world?.brain)throw Error('Cat reinforcement requires the Brain for its active learned response.');
  if(mode===2){
   world.resolveSprite(30)?.showTip?.(0x2364);
   world.brain.weakenResponse(cat.learningPacket,cat.being.model.learningRate,cat.field921f);
  }else world.brain.reinforceResponse(cat.learningPacket,cat.being.model.learningRate);
  cat.field9295=-1;
 }
 for(const [index,field] of [[0,'field9737'],[2,'field9739'],[3,'field973b'],[5,'field973d']]){
  adjustFromCenter(cat,index,sign*cat[field]);
 }
 cat.sliders[7].add(-15*sign);cat.sliders[11].add(15*sign);
}

// Periodic +214, 10e0:0fb9, after the selector-26 redirect. +400(15)
// and +400(16) each perform a fresh read of slider 9 at Cat +8f8b.
export function applyOddballzPeriodicReinforcement(cat){
 if(cat.sliders[9].value<10)reinforceOddballzCat(cat,3);
 else if(cat.sliders[9].value>75&&cat.sliders[4].value>=50)reinforceOddballzCat(cat,4);
}
