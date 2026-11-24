import {createOddballzSprite,createOddballzFilmstripOwner,setupOddballzFilmstripOwner,clearOddballzFilmstrip,
 queueOddballzFilmstrip,oddballzFilmstripIdle,stepOddballzFilmstrip,moveOddballzSprite,setOddballzSpriteRect} from './egg.js';
import {initializeOddballzNamedPhysicalOwner,putOddballzPhysicalInLimbo,playOddballzPhysicalSound} from './physical-owner.js';

export const quarkPath='\\art\\flmstrps\\Qurk.flm';

// 1140:1258/1393. The shared Particle can finish only one burst at a time.
export function createOddballzQuark(resources,context){
 const particle=createOddballzSprite(28);
 particle.field67=1;particle.field7f73=0;
 initializeOddballzNamedPhysicalOwner(particle,28,'Particle',resources,context);
 particle.player=createOddballzFilmstripOwner();
 setupOddballzFilmstripOwner(particle.player,quarkPath,0,resources);
 particle.fieldaf=1;
 putOddballzPhysicalInLimbo(particle,1,context);
 // ball (port addition, toy-copies.js): among copies of the Atomic Ball, the one that bursts; the one ball otherwise.
 particle.activate=function(w,variant,ball=w.resolveSprite(19)){
  // 1140:15cf reads the Molecule's stored +69 POINT even on a retrigger.
  const {x,y}=ball.middle;
  if(particle.field7f73)return;
  playOddballzPhysicalSound(particle,79,w.shell);
  particle.field7f73=1;
  putOddballzPhysicalInLimbo(particle,0,w);
  moveOddballzSprite(particle,x,y,w.stage);
  clearOddballzFilmstrip(particle.player);
  queueOddballzFilmstrip(particle.player,variant?'LQuarkA':'RQuarkA');
 };
 return particle;
}

// 1140:14c8 checks for an empty queue before stepping. The last displayed
// frame stays visible for a full update before Particle returns to Limbo.
export function tickOddballzQuark(particle,w){
 if(particle.holder!==null)return;
 if(oddballzFilmstripIdle(particle.player)){
  particle.field7f73=0;putOddballzPhysicalInLimbo(particle,1,w);return;
 }
 const rect=stepOddballzFilmstrip(particle.player,particle.rect);
 if(rect)setOddballzSpriteRect(particle,rect,w.stage);
}
