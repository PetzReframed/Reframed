import assert from 'node:assert/strict';
import {createOddballzRandom} from '../../web/oddballz/raster.js';
import {setOddballzGlobal} from '../../web/oddballz/states.js';

// The caller hatches a stock Walret using the retail pointer and assets. This
// fixture enters GS36 directly with GS5's hand target. Choose a normal room
// tick when the original random stream will pick the branch under test.
export function beginStockCuriousBranch(stage,localId){
 const {w,pointer,step}=stage,{cat}=w;
 assert.equal(cat.code,'WA');assert.equal(cat.inEgg,0);
 assert.ok([75,76,77].includes(localId));
 const circle=localId===75;
 pointer.moveTo(circle?cat.middle.x+140:380,circle?cat.middle.y+100:450);step();
 // A room update need not advance rand during the first-hatch animation.
 // Include its idle successor; do not discard the 20% action-927 prefix.
 // The prefix draws once for age, then gets the script variant from the
 // Sprite's precomputed table. It does not draw another room random number.
 let ready=false;
 const states=new Set();
 for(let tick=0;tick<300;tick++){
  states.add(w.random.state);
  const preview=createOddballzRandom(w.random.state);
  if(preview.next()%101<20)preview.next();
  preview.next(); // target selection from the single hand candidate
  const choice=preview.next()%6;
  if((choice===0?75:choice<=2?76:77)===localId){ready=true;break;}
  step();
 }
 assert.ok(ready,'no matching Curious entry in '+states.size+' distinct room RNG states; last state '+cat.gs.state+'/'+cat.sm.state);
 cat.targetType=5;setOddballzGlobal(w,36);
 assert.equal(cat.field9503,5);assert.ok(cat.sm.history.includes(localId));
 return stage;
}

export function exerciseStockCuriousBranch(stage,localId){
 const {w,step}=stage,{cat}=w;
 const circle=localId===75,hand=w.resolveSprite(5),trace=cat.being.sprite.trace=[];
 beginStockCuriousBranch(stage,localId);
 let walked=false,waypoint=null,startDistance=null,nearest=Infinity,consumed=0;
 const actions=[];
 for(let i=0;i<900;i++){
  if(cat.gs.state===36&&cat.field94f9===localId){
   if(circle&&cat.field94f7===1&&waypoint===null){
    waypoint={...w.resolveSprite(6).middle};
    assert.deepEqual(waypoint,{x:hand.middle.x,y:hand.middle.y-150},'published first Circle waypoint');
   }
   if(cat.sm.state===25){
    walked=true;
    if(circle&&waypoint&&cat.field94f7===1){
     const distance=Math.hypot(cat.middle.x-waypoint.x,cat.middle.y-waypoint.y);
     startDistance??=distance;
     nearest=Math.min(nearest,distance);
     if(nearest<startDistance-5)return;
    }
   }
  }
  while(consumed<trace.length){
   const [verb,id]=trace[consumed++];
   if(verb==='play')actions.push(id);
  }
  if(!circle&&walked){
   const alignment=actions.indexOf(404),firstPoke=actions.indexOf(797,alignment+1);
   if(alignment>=0&&firstPoke>alignment&&actions.slice(firstPoke+1).some(id=>id===798||id===799||id===800)&&
      (cat.gs.state===7||cat.gs.state===36&&cat.field9503!==5)){
    assert.ok(actions.slice(firstPoke+1).some(id=>id===800||id===801),'final poke action before leaving the hand');
    return;
   }
  }
  if(cat.gs.state!==36)break;
  step();
 }
 assert.fail('Curious '+localId+' finished in '+cat.gs.state+'/'+cat.sm.state+'; walked='+walked+
  ', waypoint='+JSON.stringify(waypoint)+', distance='+startDistance+'→'+nearest+', actions='+actions.slice(-25));
}
