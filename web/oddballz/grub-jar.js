// GrubJar +f0 (1150:772a) consumes the held jar immediately after the
// inherited 1130:0ed6 left press. The original jar never remains in the hand.
import {oddballzPressed,oddballzReleased} from './input.js';
import {ODDBALLZ_SPRITE_PHYSICS,ODDBALLZ_Z,pushOddballzSprite,sampleOddballzSpriteFlags} from './egg.js';
import {putOddballzPhysicalInShelf,dirtyOddballzPhysicalOwner} from './physical-owner.js';
import {pullOddballzFoodFromJar} from './food.js';
import {clearOddballzScript} from './script.js';
const s16=v=>v<<16>>16;
const inside=(r,x,y)=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;

// 1130:0ed6..1052, before deciding whether the hand may take this owner.
export function sampleOddballzPhysicalFlags(toy,w){
 sampleOddballzSpriteFlags(toy);
 if(toy.field7e3b)putOddballzPhysicalInShelf(toy,0,w);
 toy.field7e3b=0;
}
export function pointOddballzPhysicalToy(toy,w){
 const {shell}=w;
 sampleOddballzPhysicalFlags(toy,w);
 if(!toy.takeable||(toy.holder!==null&&(toy.holder===w.resolveSprite(4)||toy.holder===w.resolveSprite(3))))return;
 const x=s16(shell.x[0]),y=s16(shell.y[0]);
 if(!w.held&&oddballzPressed(shell,'left')){
  const r=toy.clampRect;
  // Jack's +4c method (1080:0358) reads the attachment flag after the hit test.
  if(inside(r.left||r.right||r.top||r.bottom?r:toy.rect,x,y)&&(toy.type!==20||!toy.field5f)){
   putOddballzPhysicalInShelf(toy,0,w);w.grabWait=3;toy.z=ODDBALLZ_Z.held;w.held=1;toy.held=1;toy.hold.started=0;
  }
 }
 if(toy.held&&oddballzReleased(shell,'left')){
  toy.z=0;w.held=0;toy.held=0;
  const shelf=w.resolveSprite(1);
  // 1150:2814 excludes the Shelf itself before testing any return bounds.
  const bounds=shelf.contents?.toyBounds??shelf.paintedTray?.toyBounds;
  if(toy!==shelf&&shelf.field7f73&&bounds&&inside(bounds,x,y))putOddballzPhysicalInShelf(toy,1,w);
  if(toy.holder!==shelf)pushOddballzSprite(toy,s16(x-shell.x[1]),s16(y-shell.y[1]),ODDBALLZ_SPRITE_PHYSICS.throwMost);
  dirtyOddballzPhysicalOwner(toy);
 }
}

export function pointOddballzGrubJar(jar,w){
 pointOddballzPhysicalToy(jar,w);
 if(!jar.held||jar.holder!==null)return;
 w.held=0;jar.held=0;putOddballzPhysicalInShelf(jar,1,w);
 let type=s16(w.random.next())%3+9;
 for(let i=0;i<3;i++){
  if(w.resolveSprite(type).sm.state===1){
   const food=w.resolveSprite(type);clearOddballzScript(food.sprite,2,food.body);
   pullOddballzFoodFromJar(w.resolveSprite(type),w);return;
  }
  type=type>=11?9:type+1;
 }
}
