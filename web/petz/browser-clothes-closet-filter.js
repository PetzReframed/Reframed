// Port addition: a name search and a kind filter for the Salon's clothes
// closet (Sprite_CClo, native-clothes-closet.js). Petz 5 has neither. While the closet runs input
// (the Salon is the current Area) a strip in the closet's own colours fills the top of the
// wardrobe's opening, between its two posts and under its crown, holding a search field and a list
// of kinds; it is always shown (no button opens it). Typing shows only the garments whose
// name (the row's LoadInfo +102, the module's STRINGTABLE 1001 name) contains the text, ignoring
// case; a kind shows only the garments of that kind; both together apply. They are emptied and
// hidden when the closet stops running input (another scene) and are never saved.
// The kind of a garment says where and how it is worn, read from its own clothing text: the
// module's CLZ resource, the one Clot::InitClot 4968d0 reads (string 0x3ea, "<name>.clz"). Each
// clothing row of the text starts with a slot name of the EXE's table (ClothingInfo +4: Shirt,
// Pant, Sock_FrontL .. Pant_Long, 18 for any other word; a pet wears one garment a slot), and an
// [Add Clothing] row then names the pet ball its added balls hang from, for the dog (#2) and the
// cat (#1). The slot alone does not say what a garment is (the game's slot names are working
// names: a hip knife uses Hat2, a chest badge NoseThing, a beard EarringR), so the kind is the
// slot together with that ball: see clothesClosetRowKind. A garment whose text names no known
// slot, or rows of two kinds, is "other". The same rule sorts any clothing module the closet
// lists, stock or added later.
// The filter is a view over the closet's row indices: the rows (+3ca4 LoadInfo, +3cb0 new marks,
// +3cbc thumbnails), their order, the saved "Clothes Closet's" options and the closet's own scroll
// column +3ccc are never changed. With a filter, closet drawing (4e6e00), the cell press
// (4e5c61..) and the arrows (and the port's wheel) read the filtered count and rows and the view's
// own column (0 to the column that puts the last garment in the last shown column) from view();
// with none view() is null and each of them runs its original body unchanged.
// The query reaches the game in order with other input: the controls only record it, and closet
// input applies it at its next update (and redraws the shelves through +4c).
// Deployment keys closet.search and closet.category (container closet): PETZ_UI_HIDDEN or
// PETZ_UI_DISABLED leaves that control out; without both there is no strip.
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativeModuleLoading} from './native-module-loading.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createUiAvailability} from '../shared/ui-availability.js';
import {nativeSurfaceBrightnessIndex} from './native-surface-brightness.js';
import {browserSurfaceShade} from './browser-case-search.js';

const latin=new TextDecoder('windows-1252'),nil=x=>x===null||x===0||x===undefined;
const ansi=bytes=>{const end=bytes.indexOf(0);return latin.decode(end<0?bytes:bytes.subarray(0,end));};
const light=c=>((c>>16)*299+((c>>8)&255)*587+(c&255)*114)/1000; //a 0xRRGGBB colour's brightness
// The kinds, in the order the list shows them.
export const CLOTHES_CLOSET_CATEGORIES=Object.freeze(['hats','glasses','face','shirts','pants','socks','accessories','other']);
const SLOTS=Object.freeze(['Shirt','Pant','Sock_FrontL','Sock_FrontR','Sock_BackL','Sock_BackR','Tail','Hat','Hat2','NoseThing','NoseThing2','Glasses','EarringL','EarringR','EarringL2','EarringR2','Pant_Long']);
// The pet balls the stock [Add Clothing] rows hang from that tell a kind: the head (every hat, the
// goggles), the nose (the noses, the mustache) and the chin (the beards), as dog and cat number them.
const HEAD=Object.freeze({dog:52,cat:24}),NOSE=Object.freeze({dog:55,cat:37}),CHIN=Object.freeze({dog:51,cat:7});
// The clothing rows of a clothing text (CLZ bytes), in order: {slot, dog, cat}. The rows are those of
// its [Add Clothing] section (the one 426070 keeps when both exist), else of [Flat Clothing]; a row
// starts at a line that is exactly a slot name once a ; comment is cut, and the section's first line
// starts one whatever it says (slot 18). dog and cat are the base ball of an [Add Clothing] row: the
// first number (its sign dropped, as 428b20 reads it) of the first line after "#2" and after "#1",
// or of the line that follows the row's sizes when it has no such branches; undefined in a flat row.
export function clothingRows(bytes){
 const lines=latin.decode(bytes).split('\n').map(line=>line.split(';')[0].trim());
 let start=lines.findIndex(line=>line.startsWith('[Add Clothing]'));const added=start>=0;if(!added)start=lines.findIndex(line=>line.startsWith('[Flat Clothing]'));if(start<0)return[];
 const rows=[];let row=null,species=null,after=0; //after: lines since the row's texture list ended (1 its sizes, 2 the base ball line)
 for(let i=start+1;i<lines.length&&!lines[i].startsWith('[');i++){const line=lines[i];if(line==='')continue;
  if(SLOTS.includes(line)||(row===null&&line.toLowerCase()!=='end')){row={slot:line,dog:undefined,cat:undefined};rows.push(row);species=null;after=0;continue;}
  if(row===null||!added)continue;
  if(line.startsWith('##'))species=null;else if(line.startsWith('#2'))species='dog';else if(line.startsWith('#1'))species='cat';else if(line.startsWith('#'))species='';
  else if(after===0){if(line.toLowerCase()==='end')after=1;}
  else{const ball=Math.abs(parseInt(line.split(/[\s,]+/)[0],10));
   if(species===null){if(after===2&&Number.isInteger(ball)){row.dog??=ball;row.cat??=ball;}after++;}
   else if(species!==''&&row[species]===undefined&&Number.isInteger(ball))row[species]=ball;}}
 return rows;
}
// Where and how one clothing row is worn. A flat row is its slot: shirt, pants, or the paws (socks,
// boots and mittens share the four sock slots). An added row is its slot and its base ball:
// - Glasses: glasses (the Eye Patch hangs from an eye ball);
// - Hat, Hat2 on the head ball: hats and headwear (ears, manes, horns, bows); elsewhere an
//   accessory (the Jones Knife is a Hat2 row on the hip ball);
// - NoseThing on the head, nose or chin ball: noses and beards; elsewhere an accessory (the
//   sheriff's badge and star are NoseThing rows on the chest ball);
// - Earring on the nose or chin ball: noses and beards (the Sphinx Beard is an EarringR row on the
//   chin ball); elsewhere an accessory (the epaulets on the shoulders, the spurs on the hind legs);
// - Tail: an accessory.
// The dog's ball decides, the cat's when the text has no dog branch; with no base ball at all a
// Hat is a hat, a NoseThing a nose and an Earring an accessory.
export function clothesClosetRowKind({slot,dog,cat}){
 const on=ball=>dog!==undefined?dog===ball.dog:cat!==undefined?cat===ball.cat:null;
 if(slot==='Shirt')return'shirts';if(slot==='Pant'||slot==='Pant_Long')return'pants';if(slot==='Glasses')return'glasses';if(slot==='Tail')return'accessories';
 if(!SLOTS.includes(slot))return'other';if(slot.startsWith('Sock_'))return'socks';
 if(slot.startsWith('Hat'))return on(HEAD)===false?'accessories':'hats';
 if(slot.startsWith('NoseThing'))return on(HEAD)===false&&!on(NOSE)&&!on(CHIN)?'accessories':'face';
 return on(NOSE)||on(CHIN)?'face':'accessories';
}
export function clothesClosetCategory(rows){
 let found='';for(const row of rows){const kind=clothesClosetRowKind(row);if(found==='')found=kind;else if(found!==kind)return'other';}
 return found||'other';
}
// A closet row's clothing rows: its module (the row's path +202, LoadLibraryA and FreeLibrary as a
// thumbnail download does) and the CLZ resource named by its string 0x3ea.
export function clothesClosetRowClothing(world,info){
 const path=ansi(createNativeModuleLoading(world).resolve(info.field202,new Uint8Array(260))),module=world.loadLibraryA(path);if(nil(module))return[];
 try{
  const name=new Uint8Array(0x100);if(createNativeLoadStringA(world).loadStringA(module,0x3ea,name,0x100)<=0)return[];
  const resource=world.findResource(module,ansi(name),'CLZ');if(nil(resource))return[];
  const lease=world.loadResource(module,resource);if(nil(lease))return[];
  try{return clothingRows(world.lockResource(lease));}finally{world.freeResource(lease);}
 }finally{world.freeLibrary(module);}
}
// The wardrobe as the game draws it. The wardrobe is part of the Salon's backdrop, so its picture is
// the renderer's background (668e30 +8, the backdrop the frame is composed over, else +4 the
// backdrop itself; 24-bit, bottom-up, blue first), which is the day, night or weather backdrop in
// use and has no pet or toy in it. From the closet's rectangle (SizeA +3ce0, whose top is the first
// row under the crown, the cabinet's top rail, and whose left is the left post's outer edge):
// - frame: the lit wood of the left post (8 right and 8 down from the corner); rail: the top rail's
//   wood (the middle, 1 down); inset: the shadow under the rail (the middle, 5 down); line: the drawn
//   outline (the middle, 3 down);
// - left, right: the opening between the posts, on the shadow's row: from the middle outward, the
//   pixels darker than 0.35 of the frame wood (the shadow and the posts' inner outlines); the first
//   lighter pixel is a post. An opening not closed inside the rectangle keeps the rectangle's end;
// - outerLeft, outerRight: the cabinet's own ends on the top rail's row (1 down). The rectangle
//   stops short of the right post's outer edge and of the left side panel, so from each end the row
//   is followed outward, at most 48 pixels, to the first pixel half again as bright as the frame
//   wood (the wall); a backdrop with no such pixel keeps the rectangle's end.
// Colours are 0xRRGGBB; null when the background is not such a surface.
export function clothesClosetArt(world,r,textures){
 const renderer=world.global668e30,memory=renderer?nativeRuntimeMemoryFor(renderer):null;if(!memory)return null;
 const views=createNativeHeapRecordViews(memory,renderer);views.pointers.add(4);views.pointers.add(8);const state=views.record(0,0xbc),surface=nil(state.field8)?state.field4:state.field8;if(nil(surface))return null;
 textures??=createNativeTextureDrawing(world);if(textures.bitDepth(surface)!==24)return null;
 const origin=textures.origin(surface,{}),bounds=textures.rectangle(surface,{}),stride=textures.stride(surface),width=bounds.field8-bounds.field0,height=bounds.fieldc-bounds.field4,pixels=textures.lock(surface);
 try{
  const at=(x,y)=>{const column=x+origin.field0,row=height-y-origin.field4-1;if(column<0||column>=width||row<0||row>=height)return-1;const i=row*stride+column*3;return(pixels[i+2]<<16)|(pixels[i+1]<<8)|pixels[i];};
  const middle=(r.field0+r.field8)>>1,frame=at(r.field0+8,r.field4+8),rail=at(middle,r.field4+1),inset=at(middle,r.field4+5),line=at(middle,r.field4+3);if(frame<0||rail<0||inset<0||line<0)return null;
  const frameLight=light(frame),shadowLimit=frameLight*0.35,wallLimit=frameLight*1.5;
  const dark=c=>c>=0&&light(c)<shadowLimit,wall=c=>c>=0&&light(c)>wallLimit;let left=r.field0,right=r.field8,outerLeft=r.field0,outerRight=r.field8;
  if(dark(inset)){for(let x=middle;x>=r.field0;x--)if(!dark(at(x,r.field4+5))){left=x+1;break;}
   for(let x=middle;x<r.field8;x++)if(!dark(at(x,r.field4+5))){right=x;break;}} //no shadow under the rail: no opening is found
  for(let x=r.field0-1;x>=r.field0-48;x--)if(wall(at(x,r.field4+1))){outerLeft=x+1;break;}
  for(let x=r.field8;x<r.field8+48;x++)if(wall(at(x,r.field4+1))){outerRight=x;break;}
  return{frame,rail,inset,line,left,right,outerLeft,outerRight};
 }finally{textures.unlock(surface);}
}
// Petz 4 cabinet crowns: lit edge, rail, recessed wood and outline. The shelf
// surface can contain thumbnails by the time input runs, even on the first visit.
const TOY_CLOSET_WOOD=[0xb47316,0xa15e0c,0x603e0b,0x422707];
const CLOTHES_CLOSET_WOOD=[0xaf6d13,0x934e04,0x603e0b,0x452719];
// The filtered rows of the closet's rows: what drawing, the cell press, the arrows and the wheel use.
// count and rows replace +3ca4's count and the row index; column replaces +3ccc and runs 0..last.
// kinds (when the list exists) is told the kinds the closet holds, once for its present rows.
export function createNativeClothesClosetFilter(world,{show=()=>{},hide=()=>{},place=()=>{},shade=()=>{},result=()=>{},kinds=null,toys=false}={}){
 const textures=createNativeTextureDrawing(world);
 let text='',category='',pending=null,open=false,at=null,source=null,size=-1,seen=false,level=8,classes=null,classSource=null,listed=false,told=-1,switched=0;
 // Port addition (Local Files' check boxes, native-content-switch.js): a garment the player switched off is left out
 // of the same view, with or without a query, so the closet does not offer it; its row and the saved list stay.
 const unoffered=()=>{const owner=world.nativeContentSwitch;return owner&&owner.count(toys?'toyz':'clothes')>0?owner:null;};
 // With no query the shelves start where the original's do (LoadClotData: the middle column, inside the ends).
 const middle=s=>{refresh(s);filtered.column=Math.max(0,Math.min(filtered.last,(Math.trunc(Math.trunc(filtered.count/s.field3cf4)/2)-Math.trunc(s.field3cf0/2))|0));};
 const filtered={rows:[],count:0,column:0,last:0};
 // Each row's kind, read once for the closet's present rows (LoadClotData 4e6670 replaces them: changed()).
 function classify(s){
  const count=s.field3ca4.field4;
  if(!classes||classes.length!==count||classSource!==s.field3ca4.field0){classSource=s.field3ca4.field0;const infos=count>0?nativeLoadInfoRows(classSource):[];classes=Array.from({length:count},(_,i)=>clothesClosetCategory(clothesClosetRowClothing(world,infos[i])));} //an empty closet (before its first LoadClotData) has no row storage to read
  return classes;
 }
 function refresh(s){
  if(s.field3ca4.field4===size&&s.field3ca4.field0===source)return;
  size=s.field3ca4.field4;source=s.field3ca4.field0;const needle=text.toLowerCase(),rows=[],off=unoffered();
  if(size>0){const infos=nativeLoadInfoRows(source),kind=category===''?null:classify(s);for(let i=0;i<size;i++)if((kind===null||kind[i]===category)&&ansi(infos[i].field102).toLowerCase().includes(needle)&&!(off&&off.pathOff(infos[i].field202)))rows.push(i);}
  filtered.rows=rows;filtered.count=rows.length;filtered.last=Math.max(0,Math.ceil(rows.length/s.field3cf4)-s.field3cf0);
  if(filtered.column>filtered.last)filtered.column=filtered.last;
 }
 function view(actor){if(text===''&&category===''&&!unoffered())return null;refresh(actor.execution);return filtered;}
 function close(){if(!open)return;open=false;at=null;pending=null;listed=false;text='';category='';source=null;told=-1;filtered.column=0;hide();}
 // Closet input (each update, after AlpoSprite's and before its own): the strip's place and colours
 // (the opening, the cabinet's ends and the wood as drawn now, once FixRects 4e61e0 has set SizeA; the
 // middle of the inventory +3cd0 for the "nothing matches" line), the kinds the closet holds, a new query
 // (redraw: every cooldown cleared and the closet dirty, as a scroll does), and the count shown.
 function input(actor,redraw,restored=false){
  seen=true;const s=actor.execution;if(!open){open=true;at=null;switched=-1;show();}
  const r=s.field3ce0,inv=s.field3cd0;
  if(r.field8>r.field0){
   const middleX=(inv.field0+inv.field8)>>1,middleY=(inv.field4+inv.fieldc)>>1;
   let now;
   if(restored){
    const wood=toys?TOY_CLOSET_WOOD:CLOTHES_CLOSET_WOOD;
    now=[inv.field0,inv.field4-BROWSER_CLOSET_STRIP_HEIGHT,inv.field8,middleX,middleY,inv.field0,inv.field8,...wood,inv.fieldc];
   }else{
    const art=clothesClosetArt(world,r,textures)??{left:r.field0,right:r.field8,outerLeft:r.field0,outerRight:r.field8,frame:-1,rail:-1,inset:-1,line:-1};
    now=[art.left,r.field4,art.right,middleX,middleY,art.outerLeft,art.outerRight,art.frame,art.rail,art.inset,art.line];
   }
   if(at===null||at.length!==now.length||now.some((v,i)=>v!==at[i])){at=now;place(...now);}
  }
  if(kinds&&!listed&&at!==null){listed=true;const present=new Set(classify(s));kinds(CLOTHES_CLOSET_CATEGORIES.filter(kind=>present.has(kind)));}
  if(pending!==null){const next=pending;pending=null;if(next[0]!==text||next[1]!==category){text=next[0];category=next[1];source=null;filtered.column=0;if(text===''&&category===''&&unoffered())middle(s);redraw();}}
  // The switched-off garments changed (or the closet just opened with some): the view is made again and the closet redrawn.
  const version=world.nativeContentSwitch?.version??0;if(version!==switched){const turned=switched>0||unoffered()!==null;switched=version;if(turned){source=null;if(text===''&&category===''&&unoffered())middle(s);redraw();}}
  const shown=view(actor),count=shown?shown.count:-1;if(count!==told){told=count;result(count);}
 }
 // The closet replaced its rows (LoadClotData): the view and the kinds are read again.
 function changed(){source=null;classes=null;listed=false;}
 // End of each world update: a filter no closet ran input for closes (another scene, or no closet).
 function endUpdate(){if(seen)seen=false;else if(open)close();}
 // Frame publication: the brightness level 43e770 has just applied to the game picture (browser-case-search.js).
 function setShade(bits){const index=nativeSurfaceBrightnessIndex(bits);if(index>=0&&index!==level){level=index;shade(index);}}
 return{view,input,changed,endUpdate,close,shade:setShade,level:()=>level,setQuery:(name,kind)=>{pending=[String(name),String(kind)];},text:()=>text,category:()=>category};
}
// The look: part of the wardrobe. The strip fills the top of the cabinet's opening: from the left
// post's inner edge to the right post's (the ends clothesClosetArt finds), from the first row under
// the crown 23 pixels down, over the top rail, its shadow and the empty top of the highest shelf (the
// tallest garment there, 57 pixels, starts 9 pixels lower); it covers no garment and no post. It is
// drawn as a recess in the wood: its fill is the top rail's own wood, its top and left edges the
// artwork's outline colour and its bottom and right edges the post's lit wood; the field and the
// list are 17 pixels high, 3 pixels in from the strip's edges on every side and 3 apart, sunk in the
// shadow colour with the same dark and lit edges, with text and pixel icons in a tint of the wood
// light or dark enough to read. All are sampled again whenever the drawn backdrop changes (night,
// weather), and the brightness level of a day and night fade shades them as it does the game picture
// (browserSurfaceShade). The field (magnifier, text, a clear button) takes what the list leaves; the
// list is as wide as its longest kind. Escape empties the field, returns the list to every kind and
// gives the keys back to the game; the clear button empties the field. When nothing matches, a line
// in the same colours says so in the middle of the empty shelves. Placement, visibility and colours
// go to overlay(record), shown with the frame they belong to; the root is at stack level 0 in the
// game client, under every window, and the client input leaves the controls' mouse and keys alone.
// In phone mode the bar stands on the cabinet's top edge instead, as wide as the cabinet (the stand
// the strip's dataset gives), with 44-pixel targets (browser-mobile-layout.js).
export const BROWSER_CLOSET_STRIP_HEIGHT=23;
const FONT='700 12px Tahoma,"Microsoft Sans Serif",Arial,sans-serif';
const MAGNIFIER=['..XXXX......','.XXXXXX.....','XXX..XXX....','XX....XX....','XX....XX....','XXX..XXX....','.XXXXXXX....','..XXXXXXX...','.......XXX..','........XXX.','.........XXX'],CLEAR=['XX...XX','XXX.XXX','.XXXXX.','..XXX..','.XXXXX.','XXX.XXX','XX...XX'],DOWN=['XXXXXXX','.XXXXX.','..XXX..','...X...'];
// A pixel glyph with its shadow one pixel right and down: the box shadows of a 1-pixel span (no data: images).
const glyph=(rows,color,shadow)=>{const lit=[],dark=[];rows.forEach((r,y)=>{for(let x=0;x<r.length;x++)if(r[x]==='X'){lit.push(`${x}px ${y}px ${color}`);dark.push(`${x+1}px ${y+1}px ${shadow}`);}});return lit.concat(dark).join(',');};
const css=c=>`rgb(${c>>16}, ${(c>>8)&255}, ${c&255})`;
const mix=(a,b,t)=>[16,8,0].reduce((out,shift)=>out|(Math.round(((a>>shift)&255)*(1-t)+((b>>shift)&255)*t)<<shift),0);
// The colours of the parts for sampled artwork colours (0xRRGGBB): the text is the frame wood tinted
// toward white on a dark inset, toward black on a light one. Without artwork, plain greys.
export function clothesClosetLook(frame,rail,inset,line){
 if(frame<0)[frame,rail,inset,line]=[0x6a6a6a,0x4a4a4a,0x1c1c1c,0x000000];
 return{frame:css(frame),rail:css(rail),inset:css(inset),line:css(line),text:css(light(inset)<128?mix(frame,0xffffff,0.85):mix(frame,0x000000,0.85))};
}
export function createBrowserClothesClosetFilter(world,{uiConfiguration={},client,overlay,i18n,toys=false}){
 const searchKey=toys?'case.search':'closet.search',policy=createUiAvailability(uiConfiguration),searching=policy.allowed(searchKey),sorting=!toys&&policy.allowed('closet.category');if(!searching&&!sorting)return null;
 let root=null,strip=null,bar=null,edit=null,select=null,hint=null,host=null,seq=0,x=0,y=0,applied='',hiddenNow=true,options=[],icons=[],colours=null;
 const icon=(doc,rows)=>{const i=doc.createElement('span');Object.assign(i.style,{position:'absolute',width:'1px',height:'1px',pointerEvents:'none'});icons.push([i,rows]);return i;};
 const send=()=>filter.setQuery(edit?edit.value:'',select?select.value:'');
 function build(width,hintLeft,hintTop){
  host=client();if(!host)return false;const doc=host.ownerDocument,inset={boxSizing:'border-box',margin:'0',borderWidth:'1px',borderStyle:'solid',borderRadius:'0',outline:'none',font:FONT,pointerEvents:'auto'};
  root=doc.createElement('div');root.dataset.closetFilter='true';root.setAttribute('role','search');
  Object.assign(root.style,{position:'absolute',zIndex:'0',left:`${x}px`,top:`${y}px`,width:'0',height:'0',pointerEvents:'none'});
  // The strip is the box on the cabinet; the bar inside it is what is painted (a phone-sized page moves and enlarges the bar).
  strip=doc.createElement('div');strip.dataset.closetFilterStrip='true';Object.assign(strip.style,{position:'absolute',left:'0',top:'0',width:`${width}px`,height:`${BROWSER_CLOSET_STRIP_HEIGHT}px`,pointerEvents:'none'});
  bar=doc.createElement('div');bar.dataset.closetFilterBar='true';Object.assign(bar.style,{position:'absolute',left:'0',bottom:'0',width:'100%',height:'100%',boxSizing:'border-box',display:'flex',gap:'3px',padding:'2px',borderStyle:'solid',borderWidth:'1px',pointerEvents:'none'});
  if(searching){
   const field=doc.createElement('div');field.dataset.closetFilterField='true';field.dataset.uiControl=searchKey;Object.assign(field.style,{position:'relative',flex:'1 1 0',minWidth:'0',pointerEvents:'none'});
   edit=doc.createElement('input');edit.type='text';edit.spellcheck=false;edit.autocomplete='off';edit.setAttribute('aria-label',i18n.t(toys?'toyCloset.find':'closet.find'));
   Object.assign(edit.style,inset,{position:'absolute',left:'0',top:'0',width:'100%',height:'100%',padding:'0 16px 0 17px'});
   const clear=doc.createElement('button');clear.type='button';clear.dataset.closetFilterClear='true';clear.setAttribute('aria-label',i18n.t('closet.clear'));
   Object.assign(clear.style,{position:'absolute',right:'0',top:'0',width:'16px',height:'100%',margin:'0',padding:'0',border:'0',outline:'none',background:'transparent',pointerEvents:'auto'});
   const cross=icon(doc,CLEAR);Object.assign(cross.style,{left:'4px',top:'4px'});clear.appendChild(cross);
   const find=icon(doc,MAGNIFIER);find.dataset.closetFilterIcon='true';Object.assign(find.style,{left:'4px',top:'2px'});
   edit.addEventListener('input',send);clear.addEventListener('click',()=>{edit.value='';send();host.focus({preventScroll:true});});
   field.appendChild(edit);field.appendChild(find);field.appendChild(clear);bar.appendChild(field);
  }
  if(sorting){
   // The list is as wide as its longest kind (the select's own width); alone, it fills the strip.
   const kind=doc.createElement('div');kind.dataset.closetFilterKind='true';kind.dataset.uiControl='closet.category';Object.assign(kind.style,{position:'relative',flex:searching?'0 0 auto':'1 1 0',minWidth:'0',pointerEvents:'none'});
   select=doc.createElement('select');select.setAttribute('aria-label',i18n.t('closet.category'));
   Object.assign(select.style,inset,{display:'block',width:searching?'auto':'100%',height:'100%',padding:'0 16px 0 4px',appearance:'none'});
   const all=doc.createElement('option');all.value='';all.textContent=i18n.t('closet.category.all');select.appendChild(all);options=[all];
   select.addEventListener('change',send);
   const arrow=icon(doc,DOWN);Object.assign(arrow.style,{right:'12px',top:'6px'});kind.appendChild(select);kind.appendChild(arrow);bar.appendChild(kind);
  }
  // Escape empties the query and gives the keys back to the game.
  bar.addEventListener('keydown',e=>{if(e.key!=='Escape')return;e.preventDefault();e.stopPropagation();if(edit)edit.value='';if(select)select.value='';send();host.focus({preventScroll:true});});
  hint=doc.createElement('div');hint.dataset.closetFilterEmpty='true';hint.setAttribute('role','status');hint.textContent=i18n.t(toys?'toyCloset.empty':'closet.empty');
  Object.assign(hint.style,{position:'absolute',left:`${hintLeft}px`,top:`${hintTop}px`,transform:'translate(-50%,-50%)',display:'none',boxSizing:'border-box',padding:'4px 8px',whiteSpace:'nowrap',borderWidth:'1px',borderStyle:'solid',font:FONT,pointerEvents:'none'});
  strip.appendChild(bar);root.appendChild(strip);root.appendChild(hint);root.hidden=true;host.appendChild(root);return true;
 }
 // The sampled colours on every part, as style rows for the frame's record: each box is a recess,
 // its top and left edges the outline colour and its bottom and right edges the post's lit wood.
 function paint(){
  const c=colours,rows=[[bar,'backgroundColor',c.rail],[hint,'backgroundColor',c.rail],[hint,'color',c.text]];
  for(const box of[bar,hint,edit,select])if(box)rows.push([box,'borderTopColor',c.line],[box,'borderLeftColor',c.line],[box,'borderBottomColor',c.frame],[box,'borderRightColor',c.frame]);
  for(const control of[edit,select])if(control)rows.push([control,'backgroundColor',c.inset],[control,'color',c.text]);
  if(edit)rows.push([edit,'caretColor',c.text]);for(const option of options)rows.push([option,'backgroundColor',c.inset],[option,'color',c.text]);
  for(const [element,glyphRows]of icons)rows.push([element,'boxShadow',glyph(glyphRows,c.text,c.line)]);
  return rows;
 }
 // The shade: the game picture's brightness level (43e770) on the strip and the line (browserSurfaceShade).
 const filterFor=browserSurfaceShade(()=>root,'closet');
 function shadeStyles(){const f=filterFor(filter.level());if(f===applied)return[];applied=f;return[[bar,'filter',f],[hint,'filter',f]];}
 const filter=createNativeClothesClosetFilter(world,{
  toys,
  hide(){if(!root)return;if(edit)edit.value='';if(select)select.value='';hiddenNow=true;overlay({seq:++seq,element:root,x,y,hidden:true,actor:null,styles:[[hint,'display','none']]});},
  shade(){if(!root)return;const styles=shadeStyles();if(styles.length)overlay({seq:++seq,element:root,x,y,hidden:hiddenNow,actor:null,styles});},
  // The opening from post to post under the crown, the inventory's middle for the line, the cabinet's own ends
  // (where the bar stands in phone mode) and the artwork's colours.
  place(left,top,right,middleX,middleY,outerLeft,outerRight,frame,rail,inset,line,below){
   const width=(right-left)|0,styles=[];x=left;y=top;
   if(!root){if(!build(width,middleX-x,middleY-y))return;}else styles.push([strip,'width',`${width}px`],[hint,'left',`${middleX-x}px`],[hint,'top',`${middleY-y}px`]);
   strip.dataset.closetFilterStand=`${outerLeft-left},${outerRight-outerLeft}`;
   if(below!==undefined)strip.dataset.closetFilterBelow=String(below-top);else delete strip.dataset.closetFilterBelow;
   const next=clothesClosetLook(frame,rail,inset,line);if(!colours||Object.keys(next).some(key=>next[key]!==colours[key])){colours=next;styles.push(...paint());}
   styles.push(...shadeStyles());hiddenNow=false;overlay({seq:++seq,element:root,x,y,hidden:false,actor:null,styles});
  },
  // The kinds the closet holds, in list order, after "every kind".
  kinds:sorting?list=>{if(!select)return;for(const option of options.splice(1))option.remove();for(const kind of list){const option=select.ownerDocument.createElement('option');option.value=kind;option.textContent=i18n.t(`closet.category.${kind}`);if(colours)Object.assign(option.style,{backgroundColor:colours.inset,color:colours.text});select.appendChild(option);options.push(option);}}:null,
  // Shown with the frame that has the empty shelves.
  result(count){if(root)overlay({seq:++seq,element:root,x,y,hidden:hiddenNow,actor:null,styles:[[hint,'display',count===0?'block':'none']]});},
 });
 if(toys)world.nativeToyClosetFilter=filter;else world.nativeClothesClosetFilter=filter;return filter;
}
