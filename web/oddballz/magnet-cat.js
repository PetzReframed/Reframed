import {playOddballzPhysicalSound} from './physical-owner.js';
import {clampOddballzCatScale} from './states.js';

const shrinkingSounds=[84,85,86,89,87],word=value=>value<<16>>16;

// 1158:3a96–3bd2. Read the last published pose before changing either
// controller. Crossing a multiple of 25 plays one cue, even on the last shrink.
export function affectOddballzMagnetCat(w,magnet){
 const {cat}=w,{state,model,sprite}=cat.being;
 const previous=word(state[0x15]-model.ballScale);
 const ball=clampOddballzCatScale(cat,'ball',word(previous-1));
 const scale=clampOddballzCatScale(cat,'model',word(state[7]-model.scale-1));
 sprite.fudgers[17].setNow(ball);
 sprite.fudgers[18].setNow(scale);
 if(ball!==previous&&ball%25===0){
  const choice=word(w.random.next())%5;
  playOddballzPhysicalSound(magnet,shrinkingSounds[Math.max(0,choice)],w.shell);
  w.resolveSprite(30)?.showTip?.(0x239c);
 }
}
