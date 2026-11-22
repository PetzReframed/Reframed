// Name tags (port addition; owner request 2026-11-22, after the "Draw name tags on pets" option of the PetzA add-on,
// whose own look could not be read: this look is the owner's choice). An animal's name floats above its head: white
// letters with a dark outline, no box. Both games draw their tags with this module (Petz 5: browser-pet-name-tags.js
// and browser-name-tag-frames.js; Oddballz: oddballz/name-tags.js); a game gives only the list of its tags,
// {name, x, y, visible}: (x, y) is the top of the head in the game's own pixels, and a tag without a name or with
// visible false is left out. Presentation only: nothing here reads or writes the game's pixels.
// The look, in game pixels at scale 1: bold letters `size` tall, an outline of `outline` pixels, the tag's foot `gap`
// pixels above the head, `between` pixels left between two stacked tags.
export const BROWSER_NAME_TAG_LOOK=Object.freeze({size:11,outline:2,gap:4,between:1,family:'Tahoma,"Microsoft Sans Serif",Arial,sans-serif',fill:'#fff',edge:'#1c1c1c'});
// The look's sizes in the pixels of a drawing `scale` times the game's (a photo: 1; the screen: its device pixels for
// one game pixel, so the letters are sharp at any page scale).
export function browserNameTagMetrics(scale=1){
 const size=Math.max(1,Math.round(BROWSER_NAME_TAG_LOOK.size*scale)),edge=Math.max(1,Math.round(BROWSER_NAME_TAG_LOOK.outline*scale));
 return{size,edge,gap:Math.round(BROWSER_NAME_TAG_LOOK.gap*scale),between:Math.max(1,Math.round(BROWSER_NAME_TAG_LOOK.between*scale)),height:size+2*edge,font:`700 ${size}px ${BROWSER_NAME_TAG_LOOK.family}`};
}
// The room a tag needs above the top of a head, in game pixels (a photo is made that much taller: see each camera).
export const BROWSER_NAME_TAG_ROOM=BROWSER_NAME_TAG_LOOK.size+2*BROWSER_NAME_TAG_LOOK.outline+BROWSER_NAME_TAG_LOOK.gap;
// Where each tag goes on a drawing of width by height pixels: centred over its head point with its foot `gap` above
// it, then kept inside the drawing (a tag wider than the drawing starts at its left edge), then stacked: the tags are
// settled from the lowest up, and one that would cover a settled tag moves up to stand above it (at the top edge it
// stays, and may then cover another). measure(name) is the width of the name's letters in the drawing's pixels.
// Answers {name, left, top, width, height} for each tag shown, in the order given.
export function layoutBrowserNameTags(tags,{measure,width,height,scale=1}){
 const m=browserNameTagMetrics(scale),placed=[];
 for(const tag of tags){
  if(!tag||tag.visible===false||typeof tag.name!=='string'||tag.name==='')continue;
  const w=Math.ceil(measure(tag.name))+2*m.edge;
  placed.push({name:tag.name,left:Math.max(0,Math.min(width-w,Math.round(tag.x*scale-w/2))),top:Math.max(0,Math.min(height-m.height,Math.round(tag.y*scale)-m.gap-m.height)),width:w,height:m.height});
 }
 const settled=[];
 for(const tag of placed.map((tag,index)=>({tag,index})).sort((a,b)=>b.tag.top-a.tag.top||a.index-b.index).map(row=>row.tag)){
  for(let moved=true;moved;){
   moved=false;
   for(const other of settled){
    if(tag.left>=other.left+other.width||other.left>=tag.left+tag.width||tag.top>=other.top+other.height||other.top>=tag.top+tag.height)continue;
    const above=other.top-tag.height-m.between;
    if(above<tag.top){tag.top=above;moved=true;}
   }
  }
  if(tag.top<0)tag.top=0;
  settled.push(tag);
 }
 return placed;
}
// Draws the tags on a 2D context (it is not cleared) and answers where each went (layoutBrowserNameTags). The outline is
// a stroke twice the outline's width under the letters, so half of it shows around them.
export function drawBrowserNameTags(context,tags,{width,height,scale=1}){
 const m=browserNameTagMetrics(scale);
 context.save();
 context.font=m.font;context.textAlign='left';context.textBaseline='middle';context.lineJoin='round';context.lineWidth=2*m.edge;
 context.strokeStyle=BROWSER_NAME_TAG_LOOK.edge;context.fillStyle=BROWSER_NAME_TAG_LOOK.fill;
 const placed=layoutBrowserNameTags(tags,{measure:name=>context.measureText(name).width,width,height,scale});
 for(const tag of placed){
  const x=tag.left+m.edge,y=tag.top+tag.height/2;
  context.strokeText(tag.name,x,y);context.fillText(tag.name,x,y);
 }
 context.restore();
 return placed;
}
// The tags of a game's picture on the screen: a canvas of the page's own over target (the canvas that shows the game),
// which lets the pointer through. It is made at the first tag and has target's place and size on the page and one
// pixel for each device pixel of it, so the letters are as sharp as the page's own at any scale; the game's canvas
// is never drawn on. host is the element the canvas is put in: target's parent, or an element at target's corner.
// draw(tags) shows the tags given in target's own pixels (none hides the canvas); a call that changes nothing draws
// nothing. remove() takes the canvas away.
export function createBrowserNameTagLayer({host,target,view=target.ownerDocument.defaultView}){
 let canvas=null,shown='';
 function draw(tags){
  const list=tags.filter(tag=>tag&&tag.visible!==false&&typeof tag.name==='string'&&tag.name!=='');
  if(!list.length){if(canvas&&shown!==''){canvas.hidden=true;shown='';}return;}
  const rect=target.getBoundingClientRect(),ratio=view?.devicePixelRatio||1;
  const width=Math.max(1,Math.round(rect.width*ratio)),height=Math.max(1,Math.round(rect.height*ratio)),scale=width/target.width;
  const inside=host===target.parentNode,place=[target.offsetLeft-(inside?0:host.offsetLeft),target.offsetTop-(inside?0:host.offsetTop),target.offsetWidth,target.offsetHeight];
  const key=[...place,width,height,...list.map(tag=>`${tag.name}\n${Math.round(tag.x*scale)},${Math.round(tag.y*scale)}`)].join('|');
  if(key===shown)return;
  shown=key;
  if(!canvas){
   canvas=target.ownerDocument.createElement('canvas');canvas.dataset.nameTags='true';canvas.setAttribute('aria-hidden','true');
   Object.assign(canvas.style,{position:'absolute',pointerEvents:'none',imageRendering:'auto'});
   host.insertBefore(canvas,inside?target.nextSibling:null);
  }
  Object.assign(canvas.style,{left:`${place[0]}px`,top:`${place[1]}px`,width:`${place[2]}px`,height:`${place[3]}px`});
  canvas.hidden=false;
  if(canvas.width!==width)canvas.width=width;
  if(canvas.height!==height)canvas.height=height;
  const context=canvas.getContext('2d');
  context.clearRect(0,0,width,height);
  drawBrowserNameTags(context,list,{width,height,scale});
 }
 return{draw,remove(){canvas?.remove();canvas=null;shown='';},get canvas(){return canvas;}};
}
// The tags of a photo, laid over its colours (rgba: 4 bytes a pixel, rows from the top, width by height): they are
// drawn on a canvas of the photo's size (createCanvas(width, height)) and each pixel the drawing covers at least half
// takes the drawing's colour, wholly: a photo keeps hard edges, and a pixel is either the photo's own or a tag's.
// Answers 1 for each pixel a tag took (what a photo without background must keep), or null when no tag was drawn.
export function stampBrowserNameTags(rgba,width,height,tags,{createCanvas,scale=1}){
 const context=createCanvas(width,height).getContext('2d');
 if(!drawBrowserNameTags(context,tags,{width,height,scale}).length)return null;
 const drawn=context.getImageData(0,0,width,height).data,taken=new Uint8Array(width*height);
 for(let i=0,at=0;i<taken.length;i++,at+=4){
  if(drawn[at+3]<128)continue;
  taken[i]=1;rgba[at]=drawn[at];rgba[at+1]=drawn[at+1];rgba[at+2]=drawn[at+2];rgba[at+3]=255;
 }
 return taken;
}
