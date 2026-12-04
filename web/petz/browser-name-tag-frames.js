// Draw name tags on petz: the page's side (browser-frame-presenter.js calls it for an overlay record that has tags;
// the game's side is browser-pet-name-tags.js). A record {seq, element, hidden, tags: [{id, name, x, y}]} holds a
// frame's tags in the pixels of the canvas that shows the game. They are drawn by shared/browser-name-tags.js on a
// canvas of the page's own inside the record's element (the game's canvas is never drawn on), one pixel for each
// device pixel, so the names are sharp at any page scale.
// Movement: the presenter shows a frame's pets at in-between places until the next update is due (the phases of
// browser-frame-motion.js: 1/3, 2/3, then the frame itself). A tag follows the same way: at phase p it is at its
// last frame's place plus p of the step to this frame's, rounded as the pets' in-between poses are (ballzPoseLerp),
// and at phase 1 exactly at this frame's place. A step of more than BROWSER_NAME_TAG_MAX_STEP pixels (the pose
// rule's MAX_STEP), a new tag and a frame that was not made with this record are shown at rest.
import {createBrowserNameTagLayer} from '../shared/browser-name-tags.js';
export const BROWSER_NAME_TAG_MAX_STEP=24;
export function createBrowserNameTagFrames(view){
 const states=new WeakMap();
 // record: the overlay record; phase: the frame's phase now; visible: the canvas the frame is shown on; frame: the
 // frame the record is shown with (undefined outside the in-between phases).
 return function show(record,phase,visible,frame){
  if(!visible)return;
  let state=states.get(record.element);
  if(!state||state.visible!==visible){
   state?.layer.remove();
   state={visible,layer:createBrowserNameTagLayer({host:record.element,target:visible,view,classicSize:()=>Boolean(visible.closest?.('[data-wide-room=true]'))}),seq:null,frame:undefined,from:new Map(),rest:new Map()};
   states.set(record.element,state);
  }
  if(state.seq!==record.seq){
   const rest=state.from;
   state.from=state.rest;state.rest=rest;
   rest.clear();
   for(const tag of record.tags)rest.set(tag.id,tag);
   state.seq=record.seq;state.frame=frame;state.placed=null;state.placedSource=null;
  }
  if(record.hidden){state.layer.draw([]);return;}
  const tags=record.tags,t=frame!==undefined&&frame===state.frame?phase:1;
  if(!(t<1)){state.layer.draw(tags);return;}
  // A publication's phases share a scratch list. Each changed tag owns one
  // position record. The final phase always uses the native coordinates.
  if(state.placedSource!==tags){state.placed=null;state.placedSource=tags;}
  let placed=null;
  for(let i=0;i<tags.length;i++){
   const tag=tags[i],from=state.from.get(tag.id);
   if(!from)continue;
   const dx=tag.x-from.x,dy=tag.y-from.y;
   if(Math.abs(dx)>BROWSER_NAME_TAG_MAX_STEP||Math.abs(dy)>BROWSER_NAME_TAG_MAX_STEP)continue;
   const x=Math.round(from.x+dx*t),y=Math.round(from.y+dy*t);
   if(x===tag.x&&y===tag.y&&tag.visible!==false){
    if(state.placed)state.placed[i]=tag;
    continue;
   }
   placed=state.placed??=tags.slice();
   if(placed[i]===tag)placed[i]={name:tag.name,x,y};
   else{placed[i].x=x;placed[i].y=y;}
  }
  state.layer.draw(placed??tags);
 };
}
