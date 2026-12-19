import {caseControlColors,CASE_BUTTON_WIDTH as BUTTON,CASE_BUTTON_HEIGHT as ROW} from './native-case-control-colors.js';
// Port addition: a name search for the open Case
// (suitcase) inventory. Petz 5 has none. While the inventory is open (Case
// +3c60 = 1) a magnifier button in the Case's button style follows the Case;
// it opens a search field just above the Case, and typing shows only
// the rows whose toy name (the row's LoadInfo +102, the catalog's STRINGTABLE
// 1001 name) contains the text, ignoring case. The field is cleared and hidden
// each time the inventory closes and is never saved. It exists only while an open
// Case runs input: a scene change (the world update's
// scene switch, native-world-update.js) and the end of any world update in which no
// open Case ran input (the Case was destroyed, or the scene has none) close it too.
// The filter is a view over the Case's row indices: the rows (+3dc8 LoadInfo,
// +3dd4 filmstrips), their order, IDs and the Case ListSize/NameInfo options
// are never changed, and neither are the Case's own scroll row +3de4, slider
// range +3e40 and knob +3e44. With text, Case drawing (4e40e0 cells), the cell
// press (4e1952..4e1ae7) and the slider (4e4880, and the port's wheel) read the
// filtered count, scroll row, range and knob from view() and map a visible
// position to its real row through rows[]. With no text, locks or disabled
// toys, view() is null and each runs its original body unchanged.
// The text reaches the game in order with other input: the field's input event
// only records it, and Case input applies it at its next update (and redraws
// the Case through +4c). Placement follows the Case as drawn: each Case drawing
// (4e40e0, native-case-drawing.js) that shows a moved Case gives place() its grid
// and bounds, and the page shows them with the frame that has that drawing.
// Deployment key case.search: PETZ_UI_HIDDEN or PETZ_UI_DISABLED
// (a disabled search is not shown either) leaves no button.
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {browserCaseControls} from './browser-case-controls.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createUiAvailability} from '../shared/ui-availability.js';
import {nativeSurfaceBrightnessIndex,NATIVE_SURFACE_BRIGHTNESS_TRANSFORMS} from './native-surface-brightness.js';

const latin=new TextDecoder('windows-1252');
const ansi=bytes=>{const end=bytes.indexOf(0);return latin.decode(end<0?bytes:bytes.subarray(0,end));};
// The filtered rows of the Case's rows: what drawing, the cell press and the slider use.
// count and rows replace +3dcc and the row index; row, range and knob replace +3de4, +3e40 and +3e44.
// range lets the slider reach the last filtered column: ceil(count/+3dfc) - visible columns + 1.
export function createNativeCaseSearch(world,{show=()=>{},hide=()=>{},place=()=>{},shade=()=>{}}={}){
 let text='',pending=null,open=false,at=null,source=null,size=-1,seen=false,level=8,switched=0;
 // Port addition (Local Files' check boxes, native-content-switch.js): a toy the player switched off is left out of
 // the same view, with or without text. Toy Case locks filter by ID here too,
 // leaving native rows, owned filmstrips and toys already in play intact.
 const unoffered=()=>{const owner=world.nativeContentSwitch;return owner&&owner.count('toyz')>0?owner:null;};
 const filtering=()=>text!==''||unoffered()||world.nativeCaseToyLocks?.()?.size;
 let dirty=false;
 function invalidate(){source=null;dirty=true;}
 const filtered={rows:[],count:0,row:0,range:1,knob:0};
 // The knob position 4e49f0 gives a row (Case +3e44 = ToyzA left + 5 + (width - 15) * row / range).
 const knobFor=(s,row)=>{const named=createNativeFilmstripFrames(world).namedRectangle(s.field3c24,{},'ToyzA');return(named.field0+5+Math.trunc(Math.imul((named.field8-named.field0-15)|0,row)/filtered.range))|0;};
 function refresh(s){
  if(s.field3dcc===size&&s.field3dc8===source)return;
  size=s.field3dcc;source=s.field3dc8;const needle=text.toLowerCase(),rows=[],off=unoffered(),locked=world.nativeCaseToyLocks?.();
  if(size>0){const infos=nativeLoadInfoRows(source);for(let i=0;i<size;i++)if(!locked?.has(infos[i].field0)&&ansi(infos[i].field102).toLowerCase().includes(needle)&&!(off&&off.pathOff(infos[i].field202)))rows.push(i);}
  const columns=s.field3dfc,visible=Math.trunc(s.field3e10/columns);
  filtered.rows=rows;filtered.count=rows.length;filtered.range=Math.max(1,Math.ceil(rows.length/columns)-visible+1);
  if(filtered.row>filtered.range-1){filtered.row=filtered.range-1;filtered.knob=knobFor(s,filtered.row);}
 }
 function view(actor){if(!filtering())return null;refresh(actor.execution);return filtered;}
 function close(){if(!open)return;open=false;at=null;pending=null;text='';source=null;hide();}
 // Case input (each update, before its own input): open/close and new text.
 function input(actor,live){
  seen=true;const now=actor.execution.field3c60===1;
  if(now!==open){if(now){open=true;at=null;switched=-1;show();}else close();}
  if(!open){pending=null;return;}
  // The switched-off toys changed (or the Case just opened): the view is made again and the Case redrawn.
  const version=world.nativeContentSwitch?.version??0,turned=version!==switched&&(switched>0||unoffered()!==null);switched=version;
  const next=pending??text;pending=null;if(next===text&&!turned&&!dirty)return;
  dirty=false;
  const s=actor.execution;if(next!==text){text=next;filtered.row=0;}source=null;if(filtering()){refresh(s);filtered.knob=knobFor(s,filtered.row);}
  live(0x4c,1);
 }
 // Case drawing: the open Case's grid (+3de8..+3df0) and bounds (+144 top, +14c bottom) when they changed.
 // The Case's size buttons run after input in the same update, so a Case made smaller is drawn that way
 // before input sees it: the search closes with this drawing, not an update (three 60 FPS frames) later.
 function drawn(actor){
  if(!open)return;const s=actor.execution;if(s.field3c60!==1){close();return;}
  const left=s.field3de8,top=s.field3dec,right=s.field3df0,upper=s.field144,lower=s.field14c;
  if(at&&at.left===left&&at.top===top&&at.right===right&&at.upper===upper&&at.lower===lower)return;
  at??={};
  at.left=left;at.top=top;at.right=right;at.upper=upper;at.lower=lower;
  place(left,top,right,upper,lower,actor);
 }
 // End of each world update: a search no open Case ran input for closes (the Case is gone).
 function endUpdate(){if(seen)seen=false;else if(open)close();}
 // Frame publication: the brightness level (renderer +b8, raw float bits) 43e770 has just applied to
 // the whole game picture (the Area's day/night backdrop fade, 4ad7c0); the search is shaded alike.
 function setShade(bits){const index=nativeSurfaceBrightnessIndex(bits);if(index>=0&&index!==level){level=index;shade(index);}}
 return{view,invalidate,input,drawn,endUpdate,close,shade:setShade,level:()=>level,setText:value=>{pending=String(value);},text:()=>text};
}
// The look: Case buttons. A magnifier button and, once it is pressed, a search
// field, both in the Case's own button style
// (blue face, light rim and white ink by default). The magnifier button
// lines up with the camera. The left column has no room under Pick a Pet (the
// door picture starts 4 pixels below it), so the button sits in the Case's
// yellow right margin, beside the shelves. The button is part of the Case's
// picture, as the Case's own buttons are: each Case drawing paints it, so a toy
// or pet drawn after the Case covers it and its page button takes the pointer only
// where the frame shows it (browser-case-controls.js). The field
// covers none of the Case: it is as wide as the shelves and in line with them,
// just above the Case's bounds (its handle included), or just below them when the
// Case is too near the top of the game area. Both are inside the game client at
// client coordinates. Their placement and visibility go to overlay(record), which
// shows them with the frame that has the Case drawing they belong to, moved with
// the Case's in-between frames (browser-frame-presenter.js overlay), so they move
// in step with the Case as presented. Their container lets the pointer
// through; the button, the edit and its clear button take it, and the client
// input leaves their mouse and keys alone (browser-application-client-input.js),
// so typing never reaches the game. Escape, the clear button and the magnifier
// button while the field shows (it toggles) empty and hide the
// field and give the keyboard back to the game; an empty field hides when it
// loses the keyboard. They are part of the game picture (the search must not
// glow over a window that covers the game): their container is
// at stack level 0 in the game client, over its canvas only, so every window, menu
// and panel over the game (dialog layers, message boxes, popup and menu bar menus,
// the help viewer, port panels) is drawn over them and a modal one takes the pointer.
const FIELD_HEIGHT=23,GAP=2,FILL=0x0b609e,RIM=0x58c2f3,SHADE=0x0d2f3f,css=colour=>'#'+colour.toString(16).padStart(6,'0'),BLUE=css(FILL),EDGE=`1px solid ${css(RIM)}`;
// A white pixel glyph with its shadow one pixel right and down: the box shadows of a
// 1-pixel span (the page's content policy allows no data: images).
const glyph=rows=>{const white=[],shade=[];rows.forEach((r,y)=>{for(let x=0;x<r.length;x++)if(r[x]==='X'){white.push(`${x}px ${y}px var(--case-ink,#fff)`);shade.push(`${x+1}px ${y+1}px var(--case-shadow,${css(SHADE)})`);}});return white.concat(shade).join(',');};
const MAGNIFIER_ROWS=['..XXXX......','.XXXXXX.....','XXX..XXX....','XX....XX....','XX....XX....','XXX..XXX....','.XXXXXXX....','..XXXXXXX...','.......XXX..','........XXX.','.........XXX'];
const MAGNIFIER=glyph(MAGNIFIER_ROWS);
const CLEAR=glyph(['XX...XX','XXX.XXX','.XXXXX.','..XXX..','.XXXXX.','XXX.XXX','XX...XX']);
// The small magnifier above stays inside the text field. Both standalone
// icons leave clear space between their strokes and all four dividers.
const SEARCH_ROWS=[
 '....XXXXX.......',
 '..XXXXXXXXX.....',
 '.XXXX...XXXX....',
 '.XX.......XX....',
 'XXX.......XXX...',
 'XX.........XX...',
 'XX.........XX...',
 'XX.........XX...',
 'XXX.......XXX...',
 '.XX.......XX....',
 '.XXXX...XXXXX...',
 '..XXXXXXXXXXXX..',
 '....XXXXX..XXXX.',
 '............XXXX',
 '.............XXX',
 '..............XX',
];
const MENU_ROWS=[
 'XXXXXXXXXXXXXXXX',
 'XXXXXXXXXXXXXXXX',
 'XX............XX',
 'XXXXXXXXXXXXXXXX',
 'X..............X',
 'X..............X',
 'X......XX......X',
 'X.....XXXX.....X',
 'X....XXXXXX....X',
 'X...XXX..XXX...X',
 'X..XXX....XXX..X',
 'X...X......X...X',
 'X..............X',
 'X..............X',
 'X..............X',
 'XXXXXXXXXXXXXXXX',
];
function buttonPicture(rows,colors){
 const packed=([r,g,b])=>(r<<16)|(g<<8)|b;
 const fill=packed(colors.fill),edge=packed(colors.edge),ink=packed(colors.glyph);
 const picture=new Uint8Array(BUTTON*ROW*3),put=(x,y,colour)=>picture.set([colour&255,(colour>>8)&255,colour>>16],(y*BUTTON+x)*3);
 for(let y=0;y<ROW;y++)for(let x=0;x<BUTTON;x++)put(x,y,x===0||x===BUTTON-1||y===0||y===ROW-1?edge:fill);
 const left=(BUTTON-rows[0].length)/2,top=(ROW-rows.length)/2;
 rows.forEach((r,y)=>{for(let x=0;x<r.length;x++)if(r[x]==='X')put(left+x,top+y,ink);});
 return picture;
}
const buttonDefaults={fill:[11,96,158],edge:[88,194,243],glyph:[255,255,255],shadow:[13,47,63]};
function casePicture(world,rows){
 let front,back,divider,picture;
 return ()=>{
  if(!picture||front!==world.nativeCaseTextRgb||back!==world.nativeCaseBackgroundRgb||divider!==world.nativeCaseDividerRgb){
   front=world.nativeCaseTextRgb;back=world.nativeCaseBackgroundRgb;divider=world.nativeCaseDividerRgb;
   picture=buttonPicture(rows,caseControlColors(world,buttonDefaults));
  }
  return picture;
 };
}
const caseButtonLeft=gridRight=>gridRight+4;
const flat={position:'absolute',boxSizing:'border-box',margin:'0',background:BLUE,borderTop:EDGE,borderLeft:EDGE,borderRight:'0',borderBottom:'0',borderRadius:'0',outline:'none',pointerEvents:'auto'};
const icon=(doc,shadow,left,top)=>{const i=doc.createElement('span');Object.assign(i.style,{position:'absolute',left:`${left}px`,top:`${top}px`,width:'1px',height:'1px',pointerEvents:'none',boxShadow:shadow});return i;};
// The page button over the magnifier or the menu icon, whose picture is in the Case's: BUTTON × ROW, drawing nothing.
export function createCaseButtonZone(doc){
 const button=doc.createElement('button');button.type='button';
 Object.assign(button.style,{position:'absolute',boxSizing:'border-box',width:`${BUTTON}px`,height:`${ROW}px`,margin:'0',padding:'0',border:'0',borderRadius:'0',background:'transparent',outline:'none',pointerEvents:'auto'});
 return button;
}
// These preferences only affect the two extra Case buttons. The Case itself
// can always reopen the menu, even with both buttons hidden.
export function createBrowserCaseOptions(world,{storage,i18n,uiConfiguration={},show,alternatePress}){
 // A disabled search can still have a native view for filtering disabled toys.
 const searchAllowed=createUiAvailability(uiConfiguration).allowed('case.search');
 const prefix='petz-port.case-hide-';
 function read(key){try{return storage?.getItem(prefix+key)==='true';}catch{return false;}}
 const hidden={search:read('search'),menu:read('menu')};
 let dirty=false;
 function option(key,label,control){
  return{key,text:i18n.t(label),checked:hidden[key],toggle(){
   hidden[key]=!hidden[key];
   try{storage?.setItem(prefix+key,String(hidden[key]));}catch{} // Keep the session choice.
   control?.close();
   dirty=true;
  }};
 }
 function open(){
  const items=[];
  if(searchAllowed)items.push(option('search','caseOptions.hideSearch',world.nativeCaseSearch));
  items.push(option('menu','caseOptions.hideMenu',world.nativeCaseMenuToggle));
  show(items);
 }
 return{open,bind:button=>alternatePress(button,open),
  get hideSearch(){return hidden.search;},get hideMenu(){return hidden.menu;},
  input(redraw){if(dirty){dirty=false;redraw();}},
 };
}
export function createBrowserCaseSearch(world,{uiConfiguration={},client,overlay,i18n}){
 const policy=createUiAvailability(uiConfiguration);if(!policy.allowed('case.search'))return null;
 let root=null,button=null,field=null,edit=null,host=null,shown=false,pressedShown=null,width=-1,fieldTop=null,seq=0,x=0,y=0,buttonLeft=0;
 function setShown(open){shown=open;field.hidden=!open;button.setAttribute('aria-expanded',String(open));}
 function close(focusGame){setShown(false);edit.value='';search.setText('');if(focusGame)host.focus({preventScroll:true});}
 function build(){
  host=client();if(!host)return false;const doc=host.ownerDocument;
  const labels=i18n??createBrowserI18n(),findLabel=labels.t('caseSearch.find');
  root=doc.createElement('div');root.dataset.caseSearch='true';root.setAttribute('role','search');
  Object.assign(root.style,{position:'absolute',zIndex:'0',width:'0',height:'0',pointerEvents:'none'});
  button=createCaseButtonZone(doc);button.dataset.caseSearchButton='true';button.setAttribute('aria-label',findLabel);
  button.style.top='0';policy.apply(button,'case.search');world.nativeCaseOptions?.bind(button);
  field=doc.createElement('div');field.dataset.caseSearchField='true';Object.assign(field.style,{position:'absolute',left:'0',top:'0',height:`${FIELD_HEIGHT}px`,pointerEvents:'none'});
  edit=doc.createElement('input');edit.type='text';edit.spellcheck=false;edit.autocomplete='off';edit.setAttribute('aria-label',findLabel);
  Object.assign(edit.style,flat,{left:'0',top:'0',width:'100%',height:'100%',padding:'0 18px 0 19px',background:'var(--case-fill,'+BLUE+')',borderColor:'var(--case-edge,'+css(RIM)+')',color:'var(--case-ink,#fff)',caretColor:'var(--case-ink,#fff)',font:'700 12px Tahoma,"Microsoft Sans Serif",Arial,sans-serif'});
  const clear=doc.createElement('button');clear.type='button';clear.dataset.caseSearchClear='true';clear.setAttribute('aria-label',labels.t('caseSearch.clear'));
  Object.assign(clear.style,{position:'absolute',right:'0',top:'0',width:'17px',height:'100%',margin:'0',padding:'0',border:'0',outline:'none',background:'transparent',pointerEvents:'auto'});clear.appendChild(icon(doc,CLEAR,4,7));
  edit.addEventListener('input',()=>search.setText(edit.value));
  edit.addEventListener('keydown',e=>{if(e.key!=='Escape')return;e.preventDefault();e.stopPropagation();close(true);});
  edit.addEventListener('blur',()=>{if(shown&&edit.value==='')close(false);});
  clear.addEventListener('click',()=>close(true));
  // Whether the field showed when the button was pressed (an empty field hides on the blur the press causes).
  button.addEventListener('pointerdown',()=>{pressedShown=shown;});
  button.addEventListener('pointercancel',()=>{pressedShown=null;});
  button.addEventListener('click',event=>{
   const was=event.detail===0?shown:(pressedShown??shown);
   pressedShown=null;
   if(was){close(true);return;}
   setShown(true);edit.focus({preventScroll:true});
  });
  field.appendChild(edit);field.appendChild(icon(doc,MAGNIFIER,4,6));field.appendChild(clear);root.appendChild(field);root.appendChild(button);
  if(world.nativeCaseTextRgb||world.nativeCaseBackgroundRgb||world.nativeCaseDividerRgb)refreshColors();
  setShown(false);root.hidden=true;host.appendChild(root);return true;
 }
 // The shade: the game picture's brightness level (43e770) on the field (browserSurfaceShade below). The button's
 // picture is in the game picture, which 43e770 shades itself.
 const noStyles=Object.freeze([]);
 let applied='',placedActor=null,hiddenNow=true;const filterFor=browserSurfaceShade(()=>root,'case');
 function refreshColors(){
  if(!field)return;
  const colors=caseControlColors(world,buttonDefaults);
  for(const [key,rgb] of Object.entries({ink:colors.glyph,fill:colors.fill,edge:colors.edge,shadow:colors.shadow}))
   field.style.setProperty('--case-'+key,'rgb('+rgb.join(',')+')');
 }
 function shadeStyles(styles){
  const f=filterFor(search.level());
  if(f===applied)return styles??noStyles;
  applied=f;styles??=[];styles.push([field,'filter',f]);return styles;
 }
 const search=createNativeCaseSearch(world,{
  show(){if(!root&&!world.nativeCaseOptions?.hideSearch)build();},
  hide(){if(!root)return;pressedShown=null;setShown(false);edit.value='';hiddenNow=true;placedActor=null;overlay({seq:++seq,element:root,x,y,hidden:true,actor:null,styles:[]});},
  // Shown with the frame whose picture has that level, in step with the game's darkening.
  shade(){if(!root)return;const styles=shadeStyles();if(styles.length)overlay({seq:++seq,element:root,x,y,hidden:hiddenNow,actor:placedActor,styles});},
  // The grid (+3de8..+3df0): the field spans the shelves from 2 pixels left of it to 3 pixels left
  // of its right edge. The button lines up with the skin's camera. The field is
  // GAP pixels above the Case's bounds (+144), or below them (+14c) when that would leave the client.
  place(left,top,right,upper,lower,actor){
   if(!root||world.nativeCaseOptions?.hideSearch)return;
   const opening=actor.execution.field3c24?.toolbarOpenings?.[1];
   x=left-2;y=opening?upper+opening.top:top-5;buttonLeft=caseButtonLeft(right);
   const w=(right-left-1)|0,at=(upper-FIELD_HEIGHT-GAP>=0?upper-FIELD_HEIGHT-GAP:lower+GAP)-y;let styles;
   if(w!==width){width=w;styles=[];styles.push([field,'width',`${w}px`],[button,'left',`${buttonLeft-x}px`]);}
   if(at!==fieldTop){fieldTop=at;styles??=[];styles.push([field,'top',`${at}px`]);}
   styles=shadeStyles(styles);hiddenNow=false;placedActor=actor;
   overlay({seq:++seq,element:root,x,y,hidden:false,actor,styles});
  },
 });
 // The magnifier's picture, on the Case this search was placed on; its button takes the pointer where the frame shows it.
 const picture=casePicture(world,SEARCH_ROWS);
 browserCaseControls(world).add({get picture(){return picture();},area:actor=>root&&!hiddenNow&&placedActor===actor?[buttonLeft,y,buttonLeft+BUTTON,y+ROW]:null,
  covered(path){overlay({seq:++seq,element:root,x,y,hidden:hiddenNow,actor:placedActor,styles:[[button,'clipPath',path]]});}});
 search.refreshColors=refreshColors;
 world.nativeCaseSearch=search;return search;
}
// The menu button follows the lower-right of the medium Case (0) and the open toy grid (1).
// Its actor travels with its frame so dragging and interpolated frames stay in step.
// Its picture is in the Case's picture, as the magnifier's is; its button (button()) takes the pointer where the
// frame shows it (browser-case-controls.js).
export function createBrowserCaseMenuToggle(world,{client,button,overlay}){
 let root,toggle,actor=null,x=0,y=0,seq=0,seen=false;
 function publish(styles=[]){overlay({seq:++seq,element:root,x,y,actor,hidden:actor===null,styles});}
 function close(){if(actor){actor=null;publish();}}
 const picture=casePicture(world,MENU_ROWS);
 browserCaseControls(world).add({get picture(){return picture();},area:a=>a===actor?[x,y,x+BUTTON,y+ROW]:null,covered:path=>publish([[toggle,'clipPath',path]])});
 return{
  input(){seen=true;},
  endUpdate(){if(!seen)close();seen=false;},
  close,
  drawn(next){
   const s=next.execution;
   if(world.nativeCaseOptions?.hideMenu||(s.field3c60!==0&&s.field3c60!==1)||!s.field3c24||s.field148<=s.field140||s.field14c<=s.field144){close();return;}
   if(!root){
    const host=client();toggle=button();
    if(!host||!toggle)return;
    world.nativeCaseOptions?.bind(toggle);
    root=host.ownerDocument.createElement('div');root.dataset.caseMenu='true';root.hidden=true;
    Object.assign(root.style,{position:'absolute',width:'0',height:'0',pointerEvents:'none',zIndex:'0'});
    root.appendChild(toggle);host.appendChild(root);
   }
   const left=s.field3c60===1?caseButtonLeft(s.field3df0):s.field148-BUTTON-2;
   const top=s.field14c-ROW-8;
   if(actor===next&&x===left&&y===top)return;
   actor=next;x=left;y=top;publish();
  },
 };
}
// The shade of a port control that is part of the game picture (the search above, the clothes closet's
// search row of browser-clothes-closet-filter.js): the picture's brightness level (43e770) as an SVG table filter
// with the same byte transform (v>>3 + v>>2 and so on), so the control's pixels darken exactly as the
// game's do; level 8 (full brightness) is no filter. A filter is made the first time it is used, in an
// svg kept in the control's root(); name keeps the controls' filter ids apart.
export function browserSurfaceShade(root,name){
 let svg=null;const made=new Set();
 return index=>{
  if(index===8)return'';const id=`petz-${name}-shade-${index}`;
  if(!made.has(index)){
   const doc=root().ownerDocument,ns='http://www.w3.org/2000/svg',make=name=>doc.createElementNS(ns,name);
   if(!svg){svg=make('svg');svg.setAttribute('width','0');svg.setAttribute('height','0');svg.setAttribute('aria-hidden','true');svg.style.position='absolute';root().appendChild(svg);}
   const filter=make('filter'),transfer=make('feComponentTransfer'),table=Array.from(NATIVE_SURFACE_BRIGHTNESS_TRANSFORMS[index],v=>+(v/255).toFixed(6)).join(' ');
   filter.setAttribute('id',id);filter.setAttribute('color-interpolation-filters','sRGB');
   for(const channel of'RGB'){const f=make(`feFunc${channel}`);f.setAttribute('type','discrete');f.setAttribute('tableValues',table);transfer.appendChild(f);}
   filter.appendChild(transfer);svg.appendChild(filter);made.add(index);
  }
  return`url(#${id})`;
 };
}
