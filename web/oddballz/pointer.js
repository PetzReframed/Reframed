// Cat pointer dispatcher 10c0:25eb, called in stage depth order.
import {oddballzCatOut,tickOddballzEmotionTimers,checkOddballzCreaturePickup,oddballzCreaturePickupReaches} from './states.js';
import {oddballzCreatureHitBall} from './creature.js';
const fail=message=>{throw Error(message);};
const s16=value=>(value<<16)>>16;
const reason=cat=>cat.field9273??fail('Pointer dispatch requires Cat reason field9273.');
const rectangle=cat=>{
 const r=cat.being?.publishedRect??fail('Pointer dispatch requires the published creature rectangle.');
 return{left:r.left,top:r.top,right:r.right,bottom:r.bottom};
};
export function pointOddballzCreature(w,receiver=w.cat){
 //Native can receive another Cat while querying the global current Cat body.
 //This port owns one Cat; reject that unimplemented distinction explicitly.
 if(receiver!==w.cat)fail('Pointer dispatch requires the single current Cat receiver.');
 const cat=receiver,shell=w.shell;
 if(oddballzCatOut(cat)&&cat.sm.state!==0x23&&cat.sm.state!==0x24&&cat.sm.state!==0x25)tickOddballzEmotionTimers(w);
 //The prehandler can change state. Preserve both native active writes and
 //the short-circuit reads of the current global state after it returns.
 cat.active=oddballzCatOut(cat)&&cat.gs.state!==0x19&&cat.gs.state!==0x23?1:0;
 cat.active=cat.active!==0&&!(cat.gs.state===0x1a&&(reason(cat)===0x5b||reason(cat)===0x5f||reason(cat)===0x5c))?1:0;
 if(cat.active!==0)checkOddballzCreaturePickup(w);
 //+28 captures inherited holder before +40 resolves type4 (Limbo). The
 //identity exclusion covers release too; it is not a holder type test.
 const holder=cat.holder,limbo=w.resolveSprite?.(4)??fail('Pointer dispatch requires the original Limbo owner.');
 if(holder===limbo)return;
 const point={x:s16(shell.x[0]),y:s16(shell.y[0])};
 if(w.held===0&&shell.left[0]!==0&&shell.left[1]===0){
  //Receiver rect is passed to raw Ballz+74; the global Cat rect separately
  //gates the point. Capture both before posing, even for the one-Cat adapter.
  const receiverRect=rectangle(cat),globalRect=rectangle(w.cat);
  if(point.x>=globalRect.left&&point.x<=globalRect.right&&point.y>=globalRect.top&&point.y<=globalRect.bottom&&
   oddballzCreatureHitBall(w.cat.being,point,0,0,receiverRect)!==-1){w.held=1;cat.field7e53=1;}
 }
 //7e53 is this left-input claim, distinct from pickup's held word7e43.
 if((cat.field7e53??fail('Pointer dispatch requires Cat left ownership field7e53.'))!==0&&shell.left[0]===0&&shell.left[1]!==0){
  w.held=0;cat.field7e53=0;
 }
}
// Port addition (phone touch; the same question Petz 5's browser-touch-long-press.js answers for a pet): may a finger
// held still become the right button? Only where the left press started nothing to undo and the right button lifts:
// the creature took the left press at the last update (the claim above: +7e53 with the world's held word, which a
// carried creature also has, so it must not be carried), it still takes input (the active word of that update), it is
// not frozen (0x65: a right press there thaws it and lifts nothing), and the pickup check's place tests (10e0:5b93)
// pass at (x, y). The page (app.js) asks between two updates; nothing here changes the game.
export function oddballzTouchHoldLifts(w,x,y){
 // Port addition (units.js): with several creatures, the one that took the press.
 if(w.unit===undefined&&w.allUnits?.length>1)return w.units.some(unit=>oddballzTouchHoldLifts(unit,x,y));
 const cat=w.cat;
 if(!cat?.being||!w.held||!cat.field7e53||cat.held===1||!cat.active||cat.sm.state===0x65)return false;
 if(cat.holder===w.resolveSprite?.(4))return false;
 return oddballzCreaturePickupReaches(w,x,y);
}
