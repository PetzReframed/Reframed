// Options > Draw name tags on Oddballz (port addition; owner request 2026-11-22, after PetzA's "Draw name tags on pets";
// off by default). On, the name the player gave the creature (Egg Info's Name) floats above its head. The drawing is
// Petz 5's (shared/browser-name-tags.js); this module gives it Oddballz's one tag. Presentation only: the tag is on a
// canvas of the page over the playpen's, never in the stage's pixels, and nothing here is read by an update.
import {oddballzCatInEgg} from './states.js';
import {keepOddballzPreference} from './storage.js';
import {oddballzSurfaceRgba} from './playpen.js';
import {oddballzUnitEgg,oddballzUnitsOut} from './units.js';
import {stampBrowserNameTags,BROWSER_NAME_TAG_ROOM} from '../shared/browser-name-tags.js';
// The choice, kept in Oddballz's preferences (storage: storage.js's; none keeps it for the visit); set() tells its
// listeners, so a change shows at once.
export const ODDBALLZ_NAME_TAGS_KEY='name-tags';
export function createOddballzNameTagsSetting(storage){
 let enabled=storage?.getItem(ODDBALLZ_NAME_TAGS_KEY)==='true';
 const listeners=new Set();
 return Object.freeze({
  get enabled(){return enabled;},
  set(value){
   value=value===true;if(value===enabled)return;enabled=value;
   keepOddballzPreference(storage,ODDBALLZ_NAME_TAGS_KEY,String(value));
   for(const listener of listeners)listener(value);
  },
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
 });
}
// The creature's name as Egg Info shows it (egg-info.js: the name kept for the egg that is out), or '' without one.
// unit (port addition, units.js): one of several creature units, named by the egg it has out.
export function oddballzCreatureName(world,unit=world){
 const out=unit===world?world.crate?.out?.[0]:oddballzUnitEgg(world,unit);
 return out?world.scene?.creatureProfiles?.eggNames?.get(out.tray+'/'+out.slot)??'':'';
}
// The top of a creature's head where it is drawn: the head key ball ([Key Balls], model.keyBalls.head) of its pose,
// placed as draw.js places every ball (point + position - the pose's bounds), less its radius. point: where the body's
// rectangle is drawn (the stage: its own corner). Null for a body without a pose or a head ball.
export function oddballzHeadTop(being,point={x:being.rect.left,y:being.rect.top}){
 const {pose,model}=being,head=model?.keyBalls?.head;
 if(!pose||!(head>=0))return null;
 return{x:point.x+pose.positions[3*head]-pose.bounds.left,y:point.y+pose.positions[3*head+1]-pose.bounds.top-pose.radii[head]};
}
// The playpen's tags, in stage pixels: the creature that is out, while the stage draws it (world.js drawOddballzWorld:
// shown, and with the lights off only an owner the dark still shows) and it has a name. In its egg it has none; held
// or carried it keeps its tag.
export function oddballzNameTags(world){
 const tags=[];
 // Port addition (units.js): every creature that is out has its tag.
 for(const unit of world.allUnits?.length>1?oddballzUnitsOut(world):[world]){
  const cat=unit.cat,name=oddballzCreatureName(world,unit);
  if(!name||!cat?.shown||!cat.being||oddballzCatInEgg(cat)||!((world.lightsOn??true)||cat.field67))continue;
  const head=oddballzHeadTop(cat.being);
  if(head)tags.push({name,x:head.x,y:head.y});
 }
 return tags;
}
// A photo with the Name tags box ticked (camera.js): the creature's tag in the photo's own pixels, or null (no name, or
// the egg). bounds is the photo's rectangle on the stage; its top moves up until the tag has its room above the head.
// unit: the creature photographed, when it is one of several (camera.js).
export function oddballzPhotoTag(world,catRect,bounds,unit=world){
 const name=oddballzCreatureName(world,unit),head=name?oddballzHeadTop(unit.cat.being,{x:catRect.left,y:catRect.top}):null;
 if(!head)return null;
 bounds.top=Math.min(bounds.top,Math.floor(head.y)-BROWSER_NAME_TAG_ROOM);
 return{name,x:head.x-bounds.left,y:head.y-bounds.top};
}
// Lays a photo's tag (surface.tag, set by the camera) over the photo's colours: the photo is then shown and kept from
// surface.rgba, not from its palette indices, and a pixel the tag took is not a clear pixel of a Transparent photo.
export function tagOddballzPhoto(doc,surface,palette){
 // surface.tags: the tags of a photo of several creatures (camera.js).
 const tags=surface?.tags??(surface?.tag?[surface.tag]:null);
 if(!tags?.length)return;
 const rgba=oddballzSurfaceRgba(surface,palette);
 const taken=stampBrowserNameTags(rgba,surface.width,surface.height,tags,{createCanvas:(width,height)=>Object.assign(doc.createElement('canvas'),{width,height})});
 if(!taken)return;
 surface.rgba=rgba;
 if(surface.clear)for(let i=0;i<taken.length;i++)if(taken[i])surface.clear[i]=0;
}
