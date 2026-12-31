import {readFileSync} from 'node:fs';
import {readOddballzBallzHeader} from '../../web/oddballz/ballz.js';
import {encodeOddballzScripts} from '../../web/oddballz/script.js';
import {readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {registerOddballzFoodOwners,startOddballzFood} from '../../web/oddballz/food.js';
import {createOddballzShelfLimbo,dirtyOddballzPhysicalOwner} from '../../web/oddballz/physical-owner.js';
import {createOddballzSoundSharedState} from '../../web/oddballz/sound-queue.js';

const file=path=>readFileSync(new URL('../../resources/oddballz/'+path,import.meta.url));
export function readFoodResources(){
 const entries=JSON.parse(file('common/base/module.json')).entries;
 const records=new Map(entries.map(row=>[row.type+'/'+row.name,row]));
 function named(type,name,padded=false){
  const row=records.get(type+'/'+name);
  const raw=file('common/base/'+row.file);
  const bytes=type==='SCP'&&row.file.endsWith('.json')?encodeOddballzScripts(JSON.parse(raw)):raw;
  if(bytes.length!==row.size)throw Error('Unexpected native resource length for '+name);
  if(!padded)return bytes;
  const packet=new Uint8Array(row.padded);packet.set(bytes);return packet;
 }
 function stateNames(id,count){
  const {names}=JSON.parse(file('program/state names/'+id+'.json'));
  if(names.length!==count)throw Error('Invalid original Food state table '+id);
  return names;
 }
 const header=readOddballzBallzHeader(named('BHD','GRUB')),scripts=named('SCP','GRUB');
 // The shared flat fixture texture uses the middle of the first palette
 // ramp (10..19) so the ordinary material and shading paths can draw it.
 const parts=new Map(),foods=new Map(),flatPixels=new Uint8Array(8192).fill(15);
 for(const [i,name] of ['GRUB1','GRUB2','GRUB3','EYE','EYE'].entries()){
  const type=9+i,model=readOddballzLnzModel(named('LNZ',name,true));
  foods.set(type,{type,model,scripts,sounds:named('TXT',i<3?'GR_SND':'EY_SND'),textures:()=>flatPixels});
 }
 return{foods,header,animations(index){
  if(!parts.has(index))parts.set(index,named('BDT','GRUB'+index));
  return parts.get(index);
 },stateNames:stateNames(2000,13),behaviorStateNames:stateNames(4000,7),defaultSounds:named('TXT','ODDSND')};
}

// Test-only attachment to an existing stage. The caller chooses the hatch/pickup point.
export function installOddballzFoodStageFixture(world){
 const resources=readFoodResources(),shelf=world.resolveSprite(1),profile=new Map();
 const readTicks=()=>0;
 const soundContext={shared:createOddballzSoundSharedState({resetCallbackCount(){}}),
  readTicks,play(){throw Error('Unexpected playback in the food pickup fixture');},
  onOverflow(){throw Error('Unexpected sound overflow in the food pickup fixture');},stopBackend(){}};
 const context={stage:world.stage,random:world.random,shelf,resolveSprite:type=>world.resolveSprite(type),
  readTicks,readProfileInt:(key,fallback)=>profile.get(key)??fallback,stageRoot:'ODD',soundContext};
 if(!world.list.some(owner=>owner.type===3)){
  const shelfLimbo=createOddballzShelfLimbo(resources,context);
  world.list.unshift(shelfLimbo);dirtyOddballzPhysicalOwner(shelfLimbo);
 }
 registerOddballzFoodOwners(world.list,resources,context);
 const foods=[9,10,11,12,13].map(type=>world.resolveSprite(type));
 for(const food of foods)startOddballzFood(food);
 return foods;
}
