// What the playpen keeps of itself between visits (port addition; docs oddballz/page-and-storage.md "What Oddballz
// keeps between visits"). The original keeps none of it: its profile writes are the option rows, the Shelf's and the
// window's rectangles (1020:04a9 rows 1 and 0), the tray (0x81), the count of starts (0x8a) and the Flavorizer's
// colour (0x32); the Switch (Shelf/LightSwitch +7f73), a toy's place and the food colours (Shelf +8267, +8269, a
// Grub's +7f71) are made anew by every start (1150:7952, 11a0:1bbb). So these are three rows of the port's own, kept
// with the game's option rows ('toy/<id>') under numbers the original's profile does not reach (its last is 0x95):
//   200  the light Switch: 1 lit, 0 dark.
//   201  the toys standing in the playpen: four integers a toy (its type 16..25, the x and y of its middle, and for
//        the Liqui-Food how much is left, else 0).
//   202  the colours the Dropper gave: the Liqui-Food's and the Locopop's colour (the Flavorizer's numbers, from 0) and
//        the flavour words of the three Grubz (from 1).
// The rule for a toy: one that is out of the Shelf and not in a creature's hold is kept at the place it is at, and a
// start stands it there at rest, in the picture it shows when let go and left alone: not moving, not sounding, the
// Pop Box shut and silent, the Robo Pogo asleep at the start of a nap, the Liqui-Food as full as it was. A toy in the
// hand is at its place like any other. A toy a creature holds or carries is in the Shelf at the start, as the creature
// is in its egg. A place outside the stage of the start is moved inside as a resize moves it (1130:0739), and a place
// over the Shelf's toys, where letting go puts a toy away, leaves the toy in the Shelf. Grubz are in their Jar at
// every start, and the original gives a Grub its own coat back whenever it goes into the Jar (food.js hidden): what
// is kept of a Grub is its flavour word, which the original also keeps through the Jar.
// Nothing here runs unless a row is stored: a fresh profile starts exactly as before, draw for draw.
import {clearOddballzFilmstrip,keepOddballzSpriteInside,oddballzFilmstripSequenceLength,setOddballzSpriteRect,spriteCenterHalf} from './egg.js';
import {putOddballzPhysicalInShelf} from './physical-owner.js';
import {standOddballzLollipop} from './lollipop.js';
import {oddballzCopiesOf} from './toy-copies.js';
export const ODDBALLZ_KEPT_LIGHTS=200,ODDBALLZ_KEPT_TOYS=201,ODDBALLZ_KEPT_COLOURS=202;
const TOYS=[16,17,18,19,20,21,22,23,24,25],GRUBZ=[9,10,11];
const s16=v=>(v<<16)>>16;
const kept=w=>w.scene.creatureProfiles?.toyOptions;
// The playpen that runs every toy and the Switch (world.js updateOddballzWorld: the retail stage with its Brain).
const runs=w=>Boolean(!w.legacyCreatureStage&&w.retail&&w.brain&&w.processCatEvents&&w.cat.sliders&&w.lightSwitch&&w.slimeFood&&w.lollipop&&w.dropper&&w.roboPogo);
// The toy of a type, when this playpen updates it.
function toyOf(w,type){
 const toy=w.resolveSprite(type);
 if(toy?.type!==type||(type===16&&!w.rayBullet)||(type===19&&!w.quark)||(type===22&&!w.snow))return null;
 return toy;
}
// The sequence whose last frame a toy left alone shows.
const tubeRest=amount=>amount===100?'PlayLoopA':amount>75?'PlayLoopB':amount>50?'PlayLoopC':amount>25?'PlayLoopD':'PlayLoopE';
const restOf=toy=>toy.type===24?tubeRest(toy.field7f73):toy.type===21?'TiredA':'DroppedA';

// Before the Shelf's pictures are coloured (world.js): the Liqui-Food's and the Locopop's colour and the Grubz'
// flavour words. A colour this playpen cannot paint (a pattern of another build) is passed over.
export function restoreOddballzKeptColours(w){
 const row=kept(w)?.get(ODDBALLZ_KEPT_COLOURS),{scene}=w;
 if(!runs(w)||!Array.isArray(row)||row.length!==5)return;
 const count=16+(scene.colours?.patterns?.length??0);
 const colour=c=>Number.isInteger(c)&&c>=0&&c<count&&(c<16||Boolean(scene.paintPatterns?.[c-16]));
 if(colour(row[0]))w.shelf.field8267=row[0];
 if(colour(row[1]))w.shelf.field8269=row[1];
 GRUBZ.forEach((type,i)=>{
  const flavour=row[2+i];
  if(Number.isInteger(flavour)&&flavour>=1&&flavour<=count)w.resolveSprite(type).field7f71=flavour;
 });
}

// A toy stood at rest with its middle at (x, y). False when the place is where a toy is put away.
function standToy(w,toy,x,y,amount,away){
 const {stage}=w;
 putOddballzPhysicalInShelf(toy,0,w);
 if(toy.type===25)standOddballzLollipop(toy,w,x,y);
 else{
  if(toy.type===24)toy.field7f73=Math.max(1,Math.min(100,amount));
  // The Robo Pogo is asleep, its nap at its shortest length (robo-pogo.js: 1680 + rand() % 840 updates).
  if(toy.type===21){toy.field7f73=0;toy.field7f87=1680;}
  const p=toy.player,first=p.strip.named(restOf(toy)).index;
  clearOddballzFilmstrip(p);p.current=first+oddballzFilmstripSequenceLength(p,first)-1;p.stepped=1;
  const f=p.strip.frames[p.current],dx=s16(x-spriteCenterHalf(f.right,f.left)),dy=s16(y-spriteCenterHalf(f.bottom,f.top));
  setOddballzSpriteRect(toy,{left:f.left+dx,top:f.top+dy,right:f.right+dx,bottom:f.bottom+dy},stage);
 }
 keepOddballzSpriteInside(toy,stage);
 const {middle}=toy;
 return !(middle.x>=away.left&&middle.x<=away.right&&middle.y>=away.top&&middle.y<=away.bottom);
}

function snapshot(w){
 const toys=[];
 // Every sprite of a type that has copies (toy-copies.js), the first made first; the one sprite otherwise.
 for(const type of TOYS)for(const toy of oddballzCopiesOf(w,type)??[toyOf(w,type)]){
  if(toy&&toy.holder===null&&!toy.field5f)toys.push(type,toy.middle.x,toy.middle.y,type===24?toy.field7f73:0);
 }
 return new Map([[ODDBALLZ_KEPT_LIGHTS,w.lightSwitch.field7f73?1:0],[ODDBALLZ_KEPT_TOYS,toys],
  [ODDBALLZ_KEPT_COLOURS,[w.shelf.field8267,w.shelf.field8269,...GRUBZ.map(type=>w.resolveSprite(type).field7f71)]]]);
}
const same=(a,b)=>Array.isArray(a)?Array.isArray(b)&&a.length===b.length&&a.every((value,i)=>value===b[i]):a===b;

// After the stage is made and before its first update (world.js): the Switch and the toys as they were left, then
// world.checkpointKeptPlaypen, which the page calls with its other checkpoints (app.js: leaving, hiding, every 60
// seconds). It writes the rows that differ from what was read or last written, through scene.writeToyOptions.
export function restoreOddballzKeptPlaypen(w){
 if(!runs(w))return;
 const rows=kept(w);
 if(rows?.get(ODDBALLZ_KEPT_LIGHTS)===0){
  // 1150:7a87's two words, without its sound and events: nothing pressed the Switch.
  w.lightSwitch.field7f73=0;w.lightSwitch.field7f75=0;w.lightsOn=false;
 }
 const toys=rows?.get(ODDBALLZ_KEPT_TOYS);
 if(Array.isArray(toys)&&toys.length&&toys.length%4===0&&toys.every(Number.isInteger)){
  const away=w.publishShelfContents().toyBounds,stood=new Set();
  for(let i=0;i<toys.length;i+=4){
   // The first entry of a type is the stage's own sprite. A further one is a copy (toy-copies.js), made where this
   // playpen hands out copies of that toy and is below its ceiling; elsewhere it is passed over, as it always was.
   const type=toys[i],first=TOYS.includes(type)?toyOf(w,type):null;
   const toy=first&&stood.has(type)?w.copyToy?.(type)??null:first;
   if(!toy)continue;
   stood.add(type);
   // One toy never fails a start: a toy that cannot be stood is in the Shelf.
   let stands=false;
   try{stands=standToy(w,toy,toys[i+1],toys[i+2],toys[i+3],away);}
   catch(error){globalThis.console?.warn('Oddballz leaves a toy in the Shelf (it could not be put back where it was left): '+type,error);}
   if(!stands)putOddballzPhysicalInShelf(toy,1,w);
  }
 }
 const saved=snapshot(w);
 for(const id of saved.keys())if(rows?.has(id))saved.set(id,rows.get(id));
 w.checkpointKeptPlaypen=()=>{
  if(!w.scene.writeToyOptions)return;
  const changes=new Map();
  for(const [id,value] of snapshot(w))if(!same(value,saved.get(id)))changes.set(id,value);
  if(!changes.size)return;
  for(const [id,value] of changes){saved.set(id,value);kept(w)?.set(id,value);}
  // A write that failed is made again by the next checkpoint.
  return Promise.resolve(w.scene.writeToyOptions(changes)).then(written=>{
   if(written===false)for(const id of changes.keys())saved.delete(id);
   return written;
  });
 };
}
