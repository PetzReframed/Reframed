import {smallGameControlsMedia} from '../shared/browser-game-area.js';
// Original look of the Petz 5 popup menus, presented with DOM elements.
// The rows are owner-drawn by WinMenu (Petz 5.exe):
// - Go To rows 11000..13999 (408db0, menu 122): DoWMMeasureItem 406b00 gives
//   text+0x29 by 0x1d; DoWMDrawItemGotoMenu 407540 fills the 0x1e icon cell
//   with COLOR_MENU, copies the area icon to (3,2), fills the text area from
//   0x1e with COLOR_MENU or COLOR_HIGHLIGHT, draws the selected icon box
//   (COLOR_HIGHLIGHTTEXT top/left, COLOR_HIGHLIGHT bottom/right, 0x1c long)
//   and the text from x=0x21, vertically centred; a disabled row is embossed
//   (DrawStateA DSS_DISABLED) and a selected disabled row is dithered (the
//   0x55/0xaa mask of 407b80, ANDed from x=0x1d).
// - Pick A Pet rows 3000..3999 (the Case's 4e3420 and Sprite_Adpt 4dddc0) in
//   the PFTrackPopupMenu 407cc0 window ("PF. Magic dynaSize menu": WS_POPUP |
//   WS_THICKFRAME, WS_EX_WINDOWEDGE, class brush COLOR_MENU). 406b00 measures
//   SM_CXMENUCHECK+10+text by SM_CYMENU with DEFAULT_GUI_FONT; the selected row
//   grows by its picture (hbmpChecked): max(text,picture)+SM_CXMENUCHECK by
//   SM_CYMENU+picture. MeasureMenu 407fd0 gives every row the widest width and
//   keeps the window on screen. DoWMDrawItem 406db0 fills the row, draws the
//   sex box (dwItemData bit 2; bit 1 pink, else blue), ANDs the species icon
//   (hbmpUnchecked) at (0,(SM_CYMENU-SM_CYMENUCHECK)/2), draws the text at
//   SM_CXMENUCHECK+3 (a disabled row's DrawStateA text is top-aligned), the
//   selected row's picture centred under its text (BitmapBlt 407aa0), and the
//   runaway stamp (bitmap 507, dwItemData bit 0) in red.
// Windows itself draws the standard parts: the TrackPopupMenu frame, the
// separator, string rows and the submenu arrow. Petz reads the system colours
// and metrics; the port presents the Windows 2000/XP "Windows Classic" scheme
// at 96 DPI, the classic look of the game's Windows 98-XP target.
// One CSS pixel is one original screen pixel; text and frames stay crisp and
// bitmaps scale with image-rendering: pixelated, like the game display.
import {transparentPetPortrait} from './browser-pet-portrait.js';
export const CLASSIC_MENU_COLORS=Object.freeze({menu:'#d4d0c8',menuText:'#000000',highlight:'#0a246a',highlightText:'#ffffff',shadow:'#808080',hilight:'#ffffff',darkShadow:'#404040',light:'#d4d0c8',border:'#d4d0c8',male:'#82caff',female:'#f09eb7',breed:'#ffe39c',runaway:'#ff0000'});
// SM_CYMENU, SM_CX/CYMENUCHECK, the average menu character width Windows adds
// twice to an owner-drawn item, the separator (SM_CYMENUSIZE/2) and string row
// (SM_CYMENU-1) heights, and the frame widths (3D popup menu border; SM_CXFRAME).
export const CLASSIC_MENU_METRICS=Object.freeze({cyMenu:19,cxMenuCheck:13,cyMenuCheck:13,menuCharWidth:6,separator:9,textRow:18,textIndent:17,textHeight:13,trackFrame:3,customFrame:4});
// DEFAULT_GUI_FONT (MS Shell Dlg 8 pt) measures every owner-drawn row and draws
// the custom menu; the classic menu font (Tahoma 8 pt) draws TrackPopupMenu rows.
export const CLASSIC_MENU_FONTS=Object.freeze({gui:'11px "Microsoft Sans Serif", "MS Sans Serif", sans-serif',menu:'11px Tahoma, "Microsoft Sans Serif", sans-serif'});
const M=CLASSIC_MENU_METRICS,C=CLASSIC_MENU_COLORS;
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));

// 406b00 for rows 3000..3999.
export function customRowSize(textWidth,picture,selected){
 if(selected&&picture)return{width:Math.max(textWidth,picture.width)+M.cxMenuCheck,height:M.cyMenu+picture.height};
 return{width:M.cxMenuCheck+10+textWidth,height:M.cyMenu};
}
// 406b00 for rows 11000..13999, plus the two average characters Windows adds.
export function gotoRowSize(textWidth){return{width:textWidth+0x29+2*M.menuCharWidth,height:0x1d};}
// MeasureMenu 407fd0 placement: +0x50/+0x54 are both frame widths; the
// position persists between measurements.
export function placeCustomMenu({x,y,width,height,right,bottom,frame=M.customFrame}){
 const w=width+2*frame,h=height+2*frame;
 if(right<x+w)x=right-w;if(bottom<y+h)y=bottom-h;if(x<0)x=0;if(y<-((2*frame)/2|0))y=-((2*frame)/2|0);
 return{x,y,width:w,height:h};
}
// BitmapBlt 407aa0 with a width: (width-bmWidth)/2, never negative.
export const pictureLeft=(rowWidth,pictureWidth)=>Math.max(0,Math.trunc((rowWidth-pictureWidth)/2));
// CreateMonoDitheredMask 407b80: rows alternate 0x55/0xaa from 0; a 0 bit
// (black text colour) ANDs the row black.
export const ditherBlack=(x,y)=>((x+y)&1)===0;

// The frame in CSS (no image: the page CSP allows only same-origin and blob:
// images): an outer DrawEdge EDGE_RAISED ring as the 1 px border (3DLIGHT
// top/left, 3DDKSHADOW bottom/right), its inner ring as inset shadows (3DHILIGHT
// top/left under 3DSHADOW bottom/right, which owns the corners) and the
// remaining rings as menu/border-coloured padding. A scrolled list passes
// under that padding, which the original window (no scrolling) never shows.
function frameStyle(f){return{borderStyle:'solid',borderWidth:'1px',borderColor:`${C.light} ${C.darkShadow} ${C.darkShadow} ${C.light}`,boxShadow:`inset -1px -1px ${C.shadow},inset 1px 1px ${C.hilight}`,padding:`${f-1}px`};}
function andWith(image,color){const [r,g,b]=rgb(color),out=new Uint8ClampedArray(image.data);for(let i=0;i<out.length;i+=4){out[i]&=r;out[i+1]&=g;out[i+2]&=b;}return out;}
// DrawStateA DST_BITMAP|DSS_DISABLED: non-white pixels in 3DHILIGHT at (+1,+1), then 3DSHADOW.
function embossed(image){
 const w=image.width+1,h=image.height+1,out=new Uint8ClampedArray(w*h*4),put=(x,y,c)=>{const at=(y*w+x)*4;out.set(c,at);out[at+3]=255;},d=image.data;
 for(const [dx,c] of [[1,rgb(C.hilight)],[0,rgb(C.shadow)]])for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){const at=(y*image.width+x)*4;if(d[at]!==255||d[at+1]!==255||d[at+2]!==255)put(x+dx,y+dx,c);}
 return{width:w,height:h,data:out};
}

// Plain command menus can grow independently of authored icon and pet rows.
const touchMenuDocuments=new WeakSet();
function installTouchMenuStyle(doc){
 if(touchMenuDocuments.has(doc)||!doc.defaultView?.CSSStyleSheet)return;
 const sheet=new doc.defaultView.CSSStyleSheet();sheet.replaceSync(`${smallGameControlsMedia(doc.defaultView)}{
 [data-native-plain-menu="true"],[data-native-paint-menu="true"]{width:max-content!important;box-sizing:border-box!important;touch-action:pan-y pinch-zoom}
 [data-native-plain-menu="true"]>button,[data-native-paint-menu="true"]>button{width:100%!important;min-width:max-content;height:44px!important;font:16px Tahoma,"Microsoft Sans Serif",sans-serif!important;line-height:22px!important;padding:11px 22px 11px 22px!important;white-space:pre!important}
 [data-native-plain-menu="true"] [data-menu-check]{top:calc(50% - 3.5px)!important}
 [data-native-plain-menu="true"] [data-menu-arrow]{left:auto!important;right:7px!important;top:calc(50% - 3.5px)!important}
 }`);doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];touchMenuDocuments.add(doc);
}

// selected(element, index, mouse), when given, follows every highlight change (Windows sends WM_MENUSELECT then).
export function createBrowserNativePopupLook({doc,readBitmap=null,readPetPortraitCoverage=()=>null,pendingPetPortraitCoverage=()=>null,runawayBitmap=()=>null,selected:onSelected=null}){
 installTouchMenuStyle(doc);
 const panels=new WeakMap(),images=new Map(),sources=new WeakMap(),separators=new WeakSet();
 const image=handle=>{if(handle===null||handle===0||handle===undefined||!readBitmap)return null;if(!images.has(handle))images.set(handle,readBitmap(handle));return images.get(handle);};
 const css=(element,style)=>{Object.assign(element.style,style);return element;};
 const box=(element,left,top,width,height)=>css(element,{position:'absolute',left:`${left}px`,top:`${top}px`,width:`${width}px`,height:`${height}px`});
 // Drawn after insertion: a worker canvas sends its pixels to the page only once attached.
 function canvas(kind,source,parent,left,top){const c=doc.createElement('canvas');c.width=source.width;c.height=source.height;c.dataset[kind]='true';css(box(c,left,top,source.width,source.height),{pointerEvents:'none',imageRendering:'pixelated'});parent.appendChild(c);c.getContext('2d').putImageData(new ImageData(source.data,source.width,source.height),0,0);return c;}
 function kindOf(row){if(row.customPaint||Number.isInteger(row.paintColor))return'paint';if(row.type&0x800)return'separator';if(row.species||(!row.plain&&row.id>=3000&&row.id<=3999))return'pet';if((row.type&0x100)&&row.id>=11000&&row.id<=13999)return'goto';return'text';}

 function panel(kind,container,x,y){
  const frame=kind==='custom'?M.customFrame:M.trackFrame,element=doc.createElement('div');element.setAttribute('role','menu');
  css(element,{position:'absolute',left:`${x}px`,top:`${y}px`,zIndex:'1000',display:'block',boxSizing:'content-box',margin:'0',...frameStyle(frame),background:C.menu,color:C.menuText,font:CLASSIC_MENU_FONTS.gui,
   overflowX:'hidden',overflowY:'auto',scrollbarWidth:'none',maxHeight:`${Math.max(0,container.clientHeight-2*frame)}px`,maxWidth:`${Math.max(0,container.clientWidth-2*frame)}px`,imageRendering:'pixelated',userSelect:'none',cursor:'default',outline:'none',visibility:'hidden'});
  panels.set(element,{kind,frame,container,x,y,rows:[],selected:-1,width:0,keyboard:false,sub:null,subIndex:-1,hold:null});
  element.addEventListener('pointerleave',()=>{const s=panels.get(element);if(s&&s.sub===null&&!s.hold)select(element,-1);});
  element.addEventListener('keydown',()=>{const s=panels.get(element);if(s)s.keyboard=true;});
  return element;
 }
 function row(source,text=source.text){
  const button=doc.createElement('button');button.type='button';button.setAttribute('role','menuitem');button.disabled=Boolean(source.state&3);
  // The text is the button's own text node (Playwright and assistive tools read the row by it).
  button.textContent=text;sources.set(button,{source,text});
  css(button,{display:'block',position:'relative',zIndex:'0',boxSizing:'border-box',padding:'0',margin:'0',border:'0',borderRadius:'0',background:C.menu,color:C.menuText,font:CLASSIC_MENU_FONTS.gui,textAlign:'left',outline:'none',cursor:'default',overflow:'hidden',whiteSpace:'pre',opacity:'1',transition:'none'}); // the page fades disabled buttons and animates button colours; menus do neither
  return button;
 }
 function separator(){const hr=doc.createElement('hr');separators.add(hr);css(hr,{display:'block',boxSizing:'border-box',height:`${M.separator}px`,margin:'0',padding:'0',border:'0',backgroundColor:C.menu,backgroundImage:`linear-gradient(${C.shadow},${C.shadow}),linear-gradient(${C.hilight},${C.hilight})`,backgroundSize:'calc(100% - 2px) 1px',backgroundPosition:`1px ${(M.separator/2)|0}px,1px ${((M.separator/2)|0)+1}px`,backgroundRepeat:'no-repeat'});return hr;}

 // Measures each label once with DEFAULT_GUI_FONT (DT_CALCRECT) or, for
 // Windows string rows, the menu font.
 function measure(element,state){
  const pending=state.rows.filter(r=>r.textWidth===undefined&&r.kind!=='separator');if(!pending.length)return;
  const probe=css(doc.createElement('span'),{position:'absolute',left:'0',top:'0',visibility:'hidden',whiteSpace:'pre'});element.appendChild(probe);
  for(const r of pending){probe.style.font=r.kind==='text'?CLASSIC_MENU_FONTS.menu:CLASSIC_MENU_FONTS.gui;probe.textContent=r.text;r.textWidth=probe.offsetWidth;}
  probe.remove();
 }
 function size(state,r,index){
  switch(r.kind){
   case'separator':return{width:0,height:M.separator};
   case'goto':return gotoRowSize(r.textWidth);
   case'pet':return customRowSize(r.textWidth+(r.source.children?M.cxMenuCheck:0),image(r.source.checkedBitmap),index===state.selected);
   case'paint':return{width:r.textWidth+(r.source.customPaint?12:124),height:18};
   default:return{width:r.textWidth+2*M.textIndent,height:M.textRow};
  }
 }
 function layout(element){
  const state=panels.get(element);if(!state)throw Error('Browser popup look requires its own panel.');
  const children=[...element.children];
  if(state.rows.length!==children.length||state.rows.some((r,i)=>r.el!==children[i])){
   state.rows=children.map(el=>{const known=state.rows.find(r=>r.el===el);if(known)return known;const bound=sources.get(el);
    if(!bound){if(!separators.has(el))throw Error('Browser popup look requires its own rows and separators.');return{el,kind:'separator',source:null,parts:{}};}
    const r={el,kind:kindOf(bound.source),source:bound.source,text:bound.text,parts:{}};
    el.addEventListener('pointerenter',()=>{if(!state.hold)select(element,state.rows.indexOf(r),true);});el.addEventListener('focus',()=>{if(state.keyboard)select(element,state.rows.indexOf(r));});return r;});
  }
  element.dataset.nativePaintMenu=String(state.rows.some(r=>r.kind==='paint')&&state.rows.every(r=>r.kind==='paint'||r.kind==='separator'));
  element.dataset.nativePlainMenu=String(state.rows.some(r=>r.kind==='text')&&state.rows.every(r=>r.kind==='text'||r.kind==='separator'));
  measure(element,state);
  const sizes=state.rows.map((r,i)=>size(state,r,i)),width=Math.max(0,...sizes.map(s=>s.width));state.width=width;
  element.style.width=`${width}px`;
  state.rows.forEach((r,i)=>{r.height=sizes[i].height;r.el.style.width=`${width}px`;r.el.style.height=`${sizes[i].height}px`;if(r.kind!=='separator')render(state,r,i===state.selected);});
  if(state.kind==='custom'){const p=placeCustomMenu({x:state.x,y:state.y,width,height:Math.min(sizes.reduce((n,s)=>n+s.height,0),state.container.clientHeight-2*state.frame),right:state.container.clientWidth,bottom:state.container.clientHeight});state.x=p.x;state.y=p.y;element.style.left=`${p.x}px`;element.style.top=`${p.y}px`;}
  // The page fits the final worker-owned dimensions, not the empty panel that
  // was inserted before its rows were measured. Pet portraits can resize it too.
  state.revision=(state.revision??0)+1;element.dataset.nativePopupLayout=String(state.revision);
 }

 function part(r,name,make){return r.parts[name]??=(()=>{const el=make();r.el.appendChild(el);return el;})();}
 function show(el,visible){el.style.display=visible?'block':'none';}
 // Places the row's text at (left,top) in a 13 px line: the padding leaves a
 // content box of one line, so the button does not centre it.
 function labelAt(r,left,top,selected,embossed,font){
  css(r.el,{paddingLeft:`${left}px`,paddingTop:`${top}px`,paddingRight:'0',paddingBottom:`${Math.max(0,r.height-top-M.textHeight)}px`,lineHeight:`${M.textHeight}px`,font,color:selected?C.highlightText:embossed?C.shadow:C.menuText,textShadow:embossed&&!selected?`1px 1px 0 ${C.hilight}`:'none'});
 }
 // key names the drawn variant; make() returns its {width,height,data}.
 function bitmapPart(r,name,kind,key,make,left,top){
  if(r.parts[name]&&r.parts[name+'Key']===key){show(r.parts[name],true);return;}
  r.parts[name]?.remove();const c=canvas(kind,make(),r.el,left,top);r.parts[name]=c;r.parts[name+'Key']=key;
 }
 function hidePart(r,name){if(r.parts[name])show(r.parts[name],false);}
 function dither(r,name,left,width,height){
  const key=`${left}:${width}:${height}`;if(r.parts[name]&&r.parts[name+'Key']===key){show(r.parts[name],true);return;}
  r.parts[name]?.remove();const data=new Uint8ClampedArray(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(ditherBlack(x,y))data[(y*width+x)*4+3]=255;
  const c=canvas('menuDither',{width,height,data},r.el,left,0);r.parts[name]=c;r.parts[name+'Key']=key;
 }
 function render(state,r,selected){
  const source=r.source,disabled=Boolean(source.state&3)||r.el.disabled,W=state.width,H=r.height;
  r.el.dataset.menuHighlight=String(selected);
  if(r.kind==='goto'){
   r.el.style.background=C.menu;
   const icon=image(source.checkedBitmap);if(icon)bitmapPart(r,'icon','menuIcon','copy',()=>icon,3,2);
   // The band lies under the row's text (z-index -1 inside the row's stacking context).
   const band=part(r,'band',()=>css(doc.createElement('span'),{position:'absolute',left:'30px',top:'0',height:'29px',zIndex:'-1',background:C.highlight,pointerEvents:'none'}));band.style.width=`${Math.max(0,W-30)}px`;show(band,selected);
   const light=part(r,'boxLight',()=>css(box(doc.createElement('span'),1,0,28,28),{boxSizing:'border-box',borderTop:`1px solid ${C.highlightText}`,borderLeft:`1px solid ${C.highlightText}`,pointerEvents:'none'}));
   const dark=part(r,'boxDark',()=>css(box(doc.createElement('span'),1,0,29,29),{boxSizing:'border-box',borderRight:`1px solid ${C.highlight}`,borderBottom:`1px solid ${C.highlight}`,pointerEvents:'none'}));show(light,selected);show(dark,selected);
   labelAt(r,0x21,((H-M.textHeight)/2)|0,selected,disabled,CLASSIC_MENU_FONTS.menu);
   if(selected&&disabled)dither(r,'dither',0x1d,Math.max(0,W-0x1d),H);else hidePart(r,'dither');
  }else if(r.kind==='pet'){
   r.el.style.background=selected?C.highlight:C.menu;
   const top=((M.cyMenu-M.cyMenuCheck)/2)|0;
   // The species mask is opaque. AND it with the box beneath it so the fill
   // stays visible on a highlighted row. Adoption offers breeds without a sex.
   const icon=image(source.uncheckedBitmap),sex=source.itemData&4?(source.itemData&2?'female':'male'):null;
   const fill=sex?C[sex]:C.breed;
   if(icon||sex){
    const cell=part(r,'iconBox',()=>css(box(doc.createElement('span'),0,top-1,M.cxMenuCheck+1,M.cyMenuCheck+2),{pointerEvents:'none'}));
    if(sex)cell.dataset.menuSex=sex;
    cell.style.background=fill;
   }
   if(icon){
    const variant=disabled&&!selected?'emboss':fill;
    bitmapPart(r,'icon','menuIcon',variant,()=>variant==='emboss'?embossed(icon):{width:icon.width,height:icon.height,data:andWith(icon,fill)},0,top);
   }
   const handle=source.checkedBitmap,picture=image(handle),left=picture?pictureLeft(W,picture.width):0;
   if(selected&&picture){
    bitmapPart(r,'picture','menuPicture',`copy:${left}`,()=>source.itemData&4?transparentPetPortrait(picture,readPetPortraitCoverage(handle)):picture,left,M.cyMenu);
    const pending=(source.itemData&4)&&pendingPetPortraitCoverage(handle),canvas=r.parts.picture;
    if(pending&&r.pendingPortraitCanvas!==canvas){
     r.pendingPortraitCanvas=canvas;
     pending.then(mask=>{
      if(r.pendingPortraitCanvas===canvas)r.pendingPortraitCanvas=null;
      if(!mask||r.parts.picture!==canvas||!state.container.contains(r.el))return;
      const shot=transparentPetPortrait(picture,mask);
      canvas.getContext('2d').putImageData(new ImageData(shot.data,shot.width,shot.height),0,0);
     });
    }
   }else hidePart(r,'picture');
   labelAt(r,M.cxMenuCheck+3,disabled&&!selected?0:((M.cyMenu-M.textHeight)/2)|0,selected,disabled,CLASSIC_MENU_FONTS.gui);
   if(selected&&disabled)dither(r,'dither',0,W,H);else hidePart(r,'dither');
   const stamp=selected&&(source.itemData&1)?image(runawayBitmap()):null;
   // 406db0: the inverted stamp ANDed black, then ORed with red (BkColor 0xff), leaves its set bits red.
   if(stamp){const w=Math.min(stamp.width,W),h=Math.min(stamp.height,H);bitmapPart(r,'stamp','menuRunaway',`${w}:${h}`,()=>{const data=new Uint8ClampedArray(w*h*4),[cr,cg,cb]=rgb(C.runaway);for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(stamp.data[(y*stamp.width+x)*4]===255)data.set([cr,cg,cb,255],(y*w+x)*4);}return{width:w,height:h,data};},0,0);}else hidePart(r,'stamp');
  }else if(r.kind==='paint'){
   css(r.el,{display:'flex',alignItems:'center',justifyContent:'space-between'});
   r.el.style.background=selected?C.highlight:C.menu;r.el.style.color=selected?C.highlightText:C.menuText;r.el.style.padding='0 6px';r.el.style.lineHeight=`${H}px`;
  }else{
   r.el.style.background=selected?C.highlight:C.menu;
   labelAt(r,M.textIndent,((H-M.textHeight)/2)|0,selected,disabled,CLASSIC_MENU_FONTS.menu);
   if(selected&&disabled)r.el.style.color=C.shadow;
   // Plain native string rows reserve this check cell already. Bitmap/pet rows
   // have their own authored icon treatment and do not pass through here.
   if(source.state&8){
    r.el.setAttribute('role','menuitemcheckbox');r.el.setAttribute('aria-checked','true');
    const check=part(r,'check',()=>{const c=css(doc.createElement('span'),{position:'absolute',left:'5px',width:'7px',height:'7px',pointerEvents:'none'});c.dataset.menuCheck='true';c.setAttribute('aria-hidden','true');for(const [x,y]of[[0,3],[0,4],[1,4],[1,5],[2,5],[2,6],[3,4],[3,5],[4,3],[4,4],[5,2],[5,3],[6,1],[6,2]])c.appendChild(css(doc.createElement('span'),{position:'absolute',left:`${x}px`,top:`${y}px`,width:'1px',height:'1px',background:'currentColor'}));return c;});
    check.style.top=`${((H-7)/2)|0}px`;
   }
  }
  if(source.children){
   // Windows draws the submenu arrow (DFCS_MENUARROW) in the row's right check-mark cell.
   const arrow=part(r,'arrow',()=>{const a=css(doc.createElement('span'),{position:'absolute',top:'0',height:'7px',width:'4px',pointerEvents:'none'});a.dataset.menuArrow='true';for(let i=0;i<4;i++)a.appendChild(css(doc.createElement('span'),{position:'absolute',left:`${i}px`,top:`${i}px`,width:'1px',height:`${7-2*i}px`,background:'currentColor'}));return a;});
   css(arrow,{left:`${W-M.cxMenuCheck-1+5}px`,top:`${((((r.kind==='pet'?M.cyMenu:H)-M.cyMenuCheck)/2)|0)+3}px`,color:selected?C.highlightText:disabled?C.shadow:C.menuText});
  }
 }
 function select(element,index,mouse=false){
  const state=panels.get(element);if(!state||state.selected===index)return;
  if(state.sub&&index!==state.subIndex&&index!==-1)closeSubmenu(element);
  const previous=state.selected;state.selected=index;
  if(state.kind==='custom'){layout(element);if(mouse)onSelected?.(element,index,mouse);return;}
  for(const i of [previous,index]){const r=state.rows[i];if(r&&r.kind!=='separator')render(state,r,i===index);}
  onSelected?.(element,index,mouse);
 }
 // A cascading submenu beside its row (Windows places it at the parent's
 // inner right edge, its first row level with the parent row).
 function cascade(parent,button,child){
  const p=panels.get(parent),c=panels.get(child);closeSubmenu(parent);layout(child);
  const index=p.rows.findIndex(r=>r.el===button),rowTop=p.rows.slice(0,index).reduce((n,r)=>n+r.height,0)-(parent.scrollTop||0);
  const width=c.width+2*c.frame,height=child.offsetHeight||(c.rows.reduce((n,r)=>n+r.height,0)+2*c.frame),cw=p.container.clientWidth,ch=p.container.clientHeight;
  let x=p.x+p.frame+p.width,y=p.y+p.frame+rowTop-c.frame;if(x+width>cw)x=Math.max(0,p.x-width+p.frame);y=Math.max(0,Math.min(y,ch-height));
  c.x=x;c.y=y;child.style.left=`${x}px`;child.style.top=`${y}px`;p.sub=child;p.subIndex=index;select(parent,index);
 }
 // A row chosen with the keyboard keeps its highlight until the pointer really
 // moves (408510 skips the first WM_MOUSEMOVE after a key, flag 65886c; a
 // Windows menu likewise ignores a cursor resting on another row), and the
 // list scrolls to show it (408510 moves its first/last visible rows +28/+2c).
 function keySelect(element,index){
  const state=panels.get(element);if(!state)throw Error('Browser popup look requires its own panel.');select(element,index);
  if(!state.hold){const move=e=>{if(!e.movementX&&!e.movementY)return;state.hold=null;element.removeEventListener('pointermove',move);select(element,state.rows.findIndex(r=>r.el===e.target),true);};state.hold=move;element.addEventListener('pointermove',move);}
  const r=state.rows[index];if(!r)return;
  let top=state.frame-1;for(let i=0;i<index;i++)top+=state.rows[i].height;
  const scroll=element.scrollTop,view=element.clientHeight;
  if(top<scroll)element.scrollTop=top;else if(top+r.height>scroll+view)element.scrollTop=top+r.height-view;
 }
 function closeSubmenu(element){const s=panels.get(element);if(s?.sub){closeSubmenu(s.sub);s.sub.remove();s.sub=null;s.subIndex=-1;}}
 const contains=(element,target)=>{const s=panels.get(element);return element.contains(target)||Boolean(s?.sub&&contains(s.sub,target));};
 // A panel stays hidden while it is measured and placed (a worker builds it over
 // several page round trips), so it never shows, or takes input, half laid out.
 function reveal(element){element.style.visibility='visible';}
 function moved(element,x,y){const s=panels.get(element);if(s){s.x=x;s.y=y;}}
 return{panel,row,separator,layout,select,keySelect,cascade,closeSubmenu,contains,moved,reveal,state:element=>panels.get(element)};
}
