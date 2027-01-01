import {BROWSER_GAME_AREA,BROWSER_GAME_TOP} from './browser-game-area.js';
import {browserStageLayout} from './browser-stage-layout.js';
import {fillBrowserGamePage} from './browser-game-page.js';
// Rooms keep a 1024 by 768 logical desktop. Crop the caption and, when hidden, the 22-pixel menu.
// stageWidth: the logical desktop's width, which only the Petz Playpen changes (browserPlaypenLayout).
const SHOWN_HEIGHT=BROWSER_GAME_AREA.height-BROWSER_GAME_TOP;
export function browserMobileFit(width,height,shownHeight=SHOWN_HEIGHT,stageWidth=BROWSER_GAME_AREA.width){
 const w=Math.max(1,Number(width)||1),h=Math.max(1,Number(height)||1);
 const scale=Math.min(1,w/stageWidth,h/shownHeight);
 return{scale,width:stageWidth*scale,height:shownHeight*scale};
}
// The Petz Playpen's stage (port design, docs interface/page-and-windows.md#the-playpen-page): the space the page
// gives the game, which shows the logical desktop from row top down (BROWSER_GAME_TOP, 22 rows lower with the menu bar
// hidden). One stage pixel per CSS pixel with no zoom however large (browserStageLayout without Oddballz's zoomStage), a
// width of whole steps of 4 (the Ballz drawing), and never smaller than Petz 4's smallest Playpen window, 560 by 440
// (a 556 by 390 client): a smaller space shows that stage scaled down. desktop is the whole logical desktop, the rows
// above top included.
export const BROWSER_PLAYPEN_MINIMUM=Object.freeze({width:560,height:440});
export function browserPlaypenLayout(width,height,top=BROWSER_GAME_TOP){
 const layout=browserStageLayout(width,height,{minimum:{width:BROWSER_PLAYPEN_MINIMUM.width,height:BROWSER_PLAYPEN_MINIMUM.height-top},widthStep:4});
 return{...layout,desktop:{width:layout.stage.width,height:layout.stage.height+top}};
}
// A phone panel is a dialog laid out as one column on a small screen (port design). It is at most 480 pixels wide and
// keeps a margin of 8 pixels on every side of the space the page gives it, and it is never made lower than 80 pixels.
const PHONE_PANEL_WIDTH=480,PHONE_PANEL_MARGIN=8,PHONE_PANEL_LEAST_HEIGHT=80;
const phonePanelWidth=space=>Math.min(PHONE_PANEL_WIDTH,space-2*PHONE_PANEL_MARGIN),phonePanelHeight=space=>Math.max(PHONE_PANEL_LEAST_HEIGHT,space-2*PHONE_PANEL_MARGIN);
// Where the fitted game leaves room for the touch bar. Below the game the page always keeps 64 pixels
// (one row of 44-pixel buttons and its margins). On a device that can show the bar, a column beside the
// game is used instead when that makes the game larger: a phone held sideways, where height is scarce.
export const BROWSER_TOUCH_COLUMN=148;
export function browserMobilePlacement(width,height,{bar=false,barHeight=64,shownHeight=SHOWN_HEIGHT,stageWidth=BROWSER_GAME_AREA.width}={}){
 const under=Math.max(120,height-barHeight),below={...browserMobileFit(width,under,shownHeight,stageWidth),side:false,availableHeight:under};
 if(!bar||width-BROWSER_TOUCH_COLUMN-8<1)return below;
 const full=Math.max(120,height-8),beside=browserMobileFit(width-BROWSER_TOUCH_COLUMN-8,full,shownHeight,stageWidth);
 return beside.scale>below.scale?{...beside,side:true,availableHeight:full}:below;
}
// The Playpen's stage on a phone: the space the touch bar leaves the game as browserMobilePlacement gives it (below the
// game, or a column beside it where that shows the stage larger), by browserPlaypenLayout.
export function browserPhonePlaypenStage(width,height,{bar=false,top=BROWSER_GAME_TOP}={}){
 const under=browserPlaypenLayout(width,Math.max(120,height-64),top);
 if(!bar||width-BROWSER_TOUCH_COLUMN-8<1)return under.desktop;
 const beside=browserPlaypenLayout(width-BROWSER_TOUCH_COLUMN-8,Math.max(120,height-8),top);
 return(beside.scale>under.scale?beside:under).desktop;
}
// The magnified view of the game's client area on a small screen. Lengths are native pixels of the client
// (cw by ch at 1:1). The window onto the picture starts as the fitted client and grows with the picture into
// the room the page has for it (aw by ah), so an upright phone uses the screen below the fitted game. x and y
// are the picture's offset in the window (zero or negative), held so that the picture covers the window.
export const BROWSER_MOBILE_ZOOM_STEP=2;
export function browserMobileZoomView({scale=1,x=0,y=0}={},cw,ch,aw,ah,max=4){
 const z=Math.min(Math.max(1,max),Math.max(1,Number(scale)||1)),width=Math.min(cw*z,Math.max(cw,aw)),height=Math.min(ch*z,Math.max(ch,ah));
 return{scale:z,x:Math.min(0,Math.max(width-cw*z,x)),y:Math.min(0,Math.max(height-ch*z,y)),width,height};
}
export function browserMobileDialogFit(width,height,availableWidth,availableHeight){
 const scale=Math.min(1,Math.max(1,availableWidth-16)/Math.max(1,width),Math.max(1,availableHeight-16)/Math.max(1,height));
 return{scale,left:Math.max(0,(availableWidth-width*scale)/2),top:Math.max(0,(availableHeight-height*scale)/2)};
}
export function browserMobileViewport(view){
 const visual=view.visualViewport,pinched=Number(visual?.scale)>1;
 return{width:pinched?view.innerWidth:visual?.width??view.innerWidth,height:pinched?view.innerHeight:visual?.height??view.innerHeight,pinched};
}
// Browser-owned panels keep their original DOM and callbacks; only touch
// presentation changes. Use the viewport width, not the height-limited game fit.
// width by height is the room a panel or a reflowed dialog has on the screen, and menuRow the height of the menu bar's
// row above that room (arrange).
function browserOptions(overlay,width,height,menuRow,scale,style){
 style(overlay,{transformOrigin:'0 0',transform:`scale(${1/scale})`,top:BROWSER_GAME_TOP+menuRow/scale+'px',width:width+'px',height:height+'px',right:'auto',bottom:'auto',padding:'8px'});
 const dialog=overlay.querySelector('[role=dialog]');if(!dialog)return;
 const body=dialog.querySelector(':scope > .nd-scroll'),caption=dialog.querySelector('.nd-caption');
 style(dialog,{width:phonePanelWidth(width)+'px',maxHeight:`min(${phonePanelHeight(height)}px, var(--nd-options-height, 100%))`,fontSize:'16px',lineHeight:'22px'});
 if(caption)style(caption,{height:'48px',lineHeight:'48px',fontSize:'16px',paddingRight:'50px'});
 const close=dialog.querySelector('.nd-close');if(close)style(close,{width:'44px',height:'44px',backgroundPosition:'18px 18px'});
 if(!body)return;
 style(body,{overflow:'auto',touchAction:'pan-y pinch-zoom',overscrollBehavior:'contain',scrollPaddingBottom:'72px'});
 for(const label of body.querySelectorAll('label')){
  const check=label.querySelector('input[type=checkbox]'),range=label.querySelector('input[type=range]');
  style(label,{minWidth:'0',maxWidth:'100%',minHeight:'44px',fontSize:'16px',lineHeight:'22px',whiteSpace:'normal'});
  if(range){style(label,{display:'grid',gridTemplateColumns:'minmax(0, 1fr) 52px',gap:'4px 8px'});const text=label.querySelector('span');if(text)style(text,{gridColumn:'1 / -1'});}
  else style(label,{display:'flex',flexDirection:check?'row':'column',alignItems:check?'center':'stretch',justifyContent:'center',gap:'6px'});
 }
 for(const button of body.querySelectorAll('button'))style(button,{minHeight:'44px',height:'auto',minWidth:'96px',maxWidth:'100%',padding:'8px 12px',fontSize:'16px',lineHeight:'22px',whiteSpace:'normal'});
 for(const control of body.querySelectorAll('select,input:not([type=checkbox]),textarea'))style(control,{fontSize:'16px',minWidth:'0',maxWidth:'100%',boxSizing:'border-box'});
 for(const control of body.querySelectorAll('select,input:not([type=checkbox])'))style(control,{height:'44px'});
 for(const select of body.querySelectorAll('select'))style(select,{width:'100%',backgroundPosition:'right 2px center'});
 for(const tabs of body.querySelectorAll('[role=tablist]'))style(tabs,{flexWrap:'wrap'});
 // Hosts has its own desktop scroller; on phones the whole body is the one
 // scroll surface, keeping room labels next to their full-width selectors.
 const host=body.querySelector('[data-host-room]');if(host)style(host.parentElement.parentElement,{gridTemplateColumns:'minmax(0, 1fr)',maxHeight:'none',overflowY:'visible',gap:'12px'});
 // File Manager has its own footer outside the scroller. Its last body
 // section contains storage information and must scroll away with the list.
 const footer=body.lastElementChild;if(!dialog.dataset.fileManager&&footer&&footer.tagName==='DIV'&&footer.querySelector('button'))style(footer,{position:'sticky',bottom:'-10px',background:'#d4d0c8',padding:'8px 0',flexWrap:'wrap',zIndex:'1'});
}
// General Options has ordinary DOM controls, so it can reflow without changing
// native control IDs, command handlers or the window geometry seen by the game.
function generalOptions(dialog,width,height,menuRow,scale,style,scroll){
 const extension=dialog.querySelector('[data-port-general-options]'),nativeCheck=dialog.querySelector('[data-native-control-id="1019"]');
 const nativeGeneral=dialog.dataset.nativeDialogId==='128'&&nativeCheck&&['1139','1','2'].every(id=>dialog.querySelector(`[data-native-control-id="${id}"]`));
 if(!extension&&!nativeGeneral)return false;
 const client=extension?.parentElement??nativeCheck.parentElement,visible=node=>node.style.display!=='none'&&node.style.visibility!=='hidden';
 const rect=node=>({node,x:parseFloat(node.style.left)||0,y:parseFloat(node.style.top)||0,w:parseFloat(node.style.width)||0,h:parseFloat(node.style.height)||0});
 // The Playpen wallpaper's preview is painted on the client's canvas at its own place, which a phone does not show:
 // the group keeps its scroll bar and the wallpaper's name.
 const preview=[...client.children].find(n=>n.dataset?.nativeControlId==='1029');if(preview)style(preview,{display:'none'});
 const nodes=[...client.children,...(extension?.children??[])].filter(visible),groups=nodes.filter(n=>n.classList.contains('nd-group')).map(rect),buttons=nodes.filter(n=>['1','2','9'].includes(n.dataset.nativeControlId));
 const rows=nodes.filter(n=>!n.classList.contains('nd-group')&&!buttons.includes(n)&&(n.dataset.nativeControlId||n.tagName==='LABEL'||n.dataset.optionsRow==='true')).map(rect);
 groups.sort((a,b)=>a.x-b.x||a.y-b.y);
 const panelWidth=phonePanelWidth(width),panelHeight=phonePanelHeight(height),innerWidth=panelWidth-16;
 style(dialog,{width:panelWidth+'px',height:panelHeight+'px',fontSize:'16px',lineHeight:'20px',transformOrigin:'0 0',transform:`translate(${(width-panelWidth)/2/scale-dialog.offsetLeft}px,${(menuRow+8)/scale+BROWSER_GAME_TOP-dialog.offsetTop}px) scale(${1/scale})`});
 style(client,{left:'6px',right:'6px',top:'36px',bottom:'8px',overflow:'auto',touchAction:'pan-y pinch-zoom',overscrollBehavior:'contain'});
 const caption=dialog.querySelector('.nd-caption');if(caption)style(caption,{height:'30px',lineHeight:'30px',fontSize:'16px'});
 const close=dialog.querySelector('.nd-close');if(close)style(close,{width:'30px',height:'26px',backgroundPosition:'11px 9px'});
 for(const canvas of client.querySelectorAll(':scope > canvas'))style(canvas,{display:'none'});
 const placed=new Set();let y=4;
 const placeRow=row=>{
  style(row.node,{left:'12px',top:y+'px',width:Math.max(1,innerWidth-24)+'px',height:'44px',whiteSpace:'normal',overflow:'visible',fontSize:'16px',lineHeight:'20px'});
  for(const label of row.node.querySelectorAll('.nd-text'))style(label,{whiteSpace:'normal'});
  for(const select of row.node.querySelectorAll('select'))style(select,{fontSize:'16px',height:'36px'});
  y+=48;placed.add(row);
 };
 for(const group of groups){
  const members=rows.filter(r=>!placed.has(r)&&r.x>=group.x&&r.x<group.x+group.w&&r.y>=group.y&&r.y<group.y+group.h).sort((a,b)=>a.y+a.h/2-b.y-b.h/2||a.x-b.x),top=y;y+=26;
  for(const row of members)placeRow(row);
  style(group.node,{left:'2px',top:top+'px',width:innerWidth+'px',height:(y-top)+'px',overflow:'visible',fontSize:'16px',lineHeight:'20px'});y+=12;
 }
 for(const row of rows)if(!placed.has(row))placeRow(row);
 for(const button of buttons){style(button,{left:'12px',top:y+'px',width:Math.max(1,innerWidth-24)+'px',height:'44px',fontSize:'16px'});y+=50;}
 if(extension)style(extension,{height:y+'px',bottom:'auto'});
 // Restoring the desktop styles for a moment leaves nothing to scroll: the list keeps its place when the page is fitted again.
 if(scroll)client.scrollTop=scroll.top;
 return true;
}
// Profile text and commands are ordinary controls. Keep the original portrait
// canvas and native coordinates, cropping only its presentation to the picture
// control; repainting and changing pets still update the same bitmap backing.
function petProfile(dialog,width,height,menuRow,scale,style,scroll){
 if(dialog.dataset.nativeDialogId!=='183')return false;
 const control=id=>dialog.querySelector(`[data-native-control-id="${id}"]`),picture=control(1182),name=control(1183),comments=control(1184),info=control(1185);
 if(!picture||!name||!comments||!info||!control(1)||!control(2))return false;
 const client=picture.parentElement,canvas=client.querySelector(':scope > canvas'),rect=node=>({x:parseFloat(node.style.left)||0,y:parseFloat(node.style.top)||0,w:parseFloat(node.style.width)||0,h:parseFloat(node.style.height)||0}),original=rect(picture);
 const labels=[...client.querySelectorAll('.nd-static')].filter(n=>n!==picture&&n!==name&&n.textContent.trim());
 const labelFor=edit=>{const r=rect(edit);return labels.filter(n=>{const l=rect(n);return Math.abs(l.x-r.x)<8&&l.y<r.y;}).sort((a,b)=>rect(b).y-rect(a).y)[0];};
 const infoLabel=labelFor(info),commentLabel=labelFor(comments),panelWidth=phonePanelWidth(width),panelHeight=phonePanelHeight(height),inner=panelWidth-28;
 style(dialog,{width:panelWidth+'px',height:panelHeight+'px',fontSize:'16px',lineHeight:'22px',transformOrigin:'0 0',transform:`translate(${(width-panelWidth)/2/scale-dialog.offsetLeft}px,${(menuRow+8)/scale+BROWSER_GAME_TOP-dialog.offsetTop}px) scale(${1/scale})`});
 style(client,{left:'6px',right:'6px',top:'52px',bottom:'8px',overflow:'auto',touchAction:'pan-y pinch-zoom',overscrollBehavior:'contain'});
 const caption=dialog.querySelector('.nd-caption');if(caption)style(caption,{height:'46px',lineHeight:'46px',fontSize:'16px',paddingRight:'48px'});
 const close=dialog.querySelector('.nd-close');if(close)style(close,{width:'44px',height:'44px',backgroundPosition:'18px 18px'});
 const px=8+(inner-original.w)/2,py=8;
 style(picture,{left:px+'px',top:py+'px'});
 if(canvas)style(canvas,{left:px+'px',top:py+'px',width:original.w+'px',height:original.h+'px',objectFit:'none',objectPosition:`${-original.x}px ${-original.y}px`});
 let y=py+original.h+8;
 const place=(node,h)=>{if(!node)return;style(node,{left:'8px',top:y+'px',width:inner+'px',height:h+'px',fontSize:'16px',lineHeight:'22px',whiteSpace:'pre-wrap',overflowWrap:'anywhere'});y+=h+8;};
 place(name,44);
 const buttonRow=ids=>{const gap=8,w=(inner-gap*(ids.length-1))/ids.length;for(let i=0;i<ids.length;i++){const node=control(ids[i]);if(node)style(node,{left:(8+i*(w+gap))+'px',top:y+'px',width:w+'px',height:'52px',fontSize:'16px',lineHeight:'20px',whiteSpace:'normal',overflowWrap:'anywhere',padding:'4px'});}y+=60;};
 buttonRow([1186,1187]);place(infoLabel,24);place(info,270);place(commentLabel,24);place(comments,140);
 buttonRow([1315,1316]);buttonRow([1317,1318]);buttonRow([1268,9]);buttonRow([1,2]);
 // Restoring desktop styles temporarily shortens the scroll area. Retain its
 // position and keep an edited field visible when the keyboard or viewport
 // changes, without moving focus or altering the selection.
 restoreFocusedScroll(client,scroll);
 return true;
}
function restoreFocusedScroll(client,scroll){
 if(scroll){client.scrollTop=scroll.top;const focused=scroll.focused;if(focused&&client.contains(focused)&&focused.matches('input,textarea,select')){const r=focused.getBoundingClientRect(),c=client.getBoundingClientRect();if(r.top<c.top||r.height>c.height)client.scrollTop+=r.top-c.top;else if(r.bottom>c.bottom)client.scrollTop+=r.bottom-c.bottom;}}
}
// Adoption and Rename share the original pet/owner name edits. Keep their
// subclassed input filtering and native commands, including the optional dice.
function namingDialog(dialog,width,height,menuRow,scale,style,scroll){
 if(!['160','163'].includes(dialog.dataset.nativeDialogId))return false;
 const control=id=>dialog.querySelector(`[data-native-control-id="${id}"]`),pet=control(1102),owner=control(1103),title=control(1108);
 if(!pet||!owner||!title||!control(1)||!control(2))return false;
 const client=pet.parentElement,statics=[...client.querySelectorAll(':scope > .nd-static')],top=node=>parseFloat(node.style.top)||0;
 const labelFor=edit=>statics.filter(n=>n!==title&&n!==control(1104)).sort((a,b)=>Math.abs(top(a)-top(edit))-Math.abs(top(b)-top(edit)))[0];
 const petLabel=labelFor(pet),ownerLabel=labelFor(owner),notes=statics.filter(n=>![title,petLabel,ownerLabel].includes(n));
 const panelWidth=phonePanelWidth(width),inner=panelWidth-28,dice=dialog.querySelector('[data-adoption-name-suggestion] button');
 style(dialog,{width:panelWidth+'px',height:Math.min(540,phonePanelHeight(height))+'px',fontSize:'16px',lineHeight:'22px',transformOrigin:'0 0',transform:`translate(${(width-panelWidth)/2/scale-dialog.offsetLeft}px,${(menuRow+8)/scale+BROWSER_GAME_TOP-dialog.offsetTop}px) scale(${1/scale})`});
 style(client,{left:'6px',right:'6px',top:'6px',bottom:'8px',overflow:'auto',touchAction:'pan-y pinch-zoom',overscrollBehavior:'contain'});
 let y=8;
 const text=node=>{if(!node)return;style(node,{left:'8px',top:y+'px',width:inner+'px',height:'auto',minHeight:'24px',fontSize:'16px',lineHeight:'22px',whiteSpace:'pre-wrap',overflowWrap:'anywhere',textAlign:'left',overflow:'visible'});y+=node.offsetHeight+8;};
 text(title);for(const note of notes.sort((a,b)=>top(a)-top(b)))text(note);
 for(const [edit,label]of [[pet,petLabel],[owner,ownerLabel]]){
  text(label);style(edit,{left:'8px',top:y+'px',width:(inner-(edit===pet&&dice?52:0))+'px',height:'44px',fontSize:'16px',lineHeight:'22px'});
  if(edit===pet&&dice)style(dice,{left:(8+inner-44)+'px',top:y+'px',width:'44px',height:'44px',fontSize:'24px'});
  y+=56;
 }
 const bw=(inner-8)/2;for(const [i,id]of [1,2].entries())style(control(id),{left:(8+i*(bw+8))+'px',top:y+'px',width:bw+'px',height:'44px',fontSize:'16px'});
 style(dialog,{height:Math.min(y+64,phonePanelHeight(height))+'px'});restoreFocusedScroll(client,scroll);return true;
}
// GDI paints the certificate and its text together. Fit the whole sheet above
// a touch-sized footer. The birth form's edits and the Happy Pet frame use
// the same origin and scale as the painting, leaving native coordinates intact.
function certificateDialog(dialog,width,height,menuRow,scale,style){
 const id=dialog.dataset.nativeDialogId;
 if(!['164','188','235'].includes(id))return false;
 const ok=dialog.querySelector('[data-native-control-id="1"]'),client=ok?.parentElement,canvas=client?.querySelector(':scope > canvas');
 const buttons=id==='164'?[ok,dialog.querySelector('[data-native-control-id="2"]')]:[ok];
 if(!canvas?.width||!canvas.height||buttons.some(b=>!b))return false;
 const caption=dialog.querySelector('.nd-caption'),top=caption?52:6,footer=56;
 const panelWidth=phonePanelWidth(width),inner=panelWidth-12;
 const fit=Math.min(inner/canvas.width,Math.max(1,phonePanelHeight(height)-top-footer)/canvas.height);
 const sheet=canvas.height*fit,left=(inner-canvas.width*fit)/2,panelHeight=Math.ceil(top+sheet+footer);
 style(dialog,{width:panelWidth+'px',height:panelHeight+'px',transformOrigin:'0 0',transform:`translate(${(width-panelWidth)/2/scale-dialog.offsetLeft}px,${(menuRow+PHONE_PANEL_MARGIN)/scale+BROWSER_GAME_TOP-dialog.offsetTop}px) scale(${1/scale})`});
 if(caption){
  style(caption,{height:'46px',lineHeight:'46px',fontSize:'16px',paddingRight:'48px'});
  const close=caption.querySelector('.nd-close');if(close)style(close,{width:'44px',height:'44px',backgroundPosition:'center'});
 }
 style(client,{left:'6px',right:'6px',top:top+'px',bottom:'0',overflow:'clip'});
 style(canvas,{left:left+'px',top:'0',width:canvas.width*fit+'px',height:sheet+'px',maxWidth:'none',maxHeight:'none'});
 for(const item of client.querySelectorAll('input,[data-native-control-id="1321"]')){
  style(item,{left:(left+item.offsetLeft*fit)+'px',top:item.offsetTop*fit+'px',transformOrigin:'0 0',transform:`scale(${fit})`});
 }
 const buttonWidth=(inner-12-8*(buttons.length-1))/buttons.length;
 for(const [i,button]of buttons.entries())style(button,{left:(6+i*(buttonWidth+8))+'px',top:'auto',bottom:'8px',width:buttonWidth+'px',height:'44px',fontSize:'16px',zIndex:'1'});
 return true;
}
// touchBar ({element, capable()}; optional) is the page's touch bar, the viewport's next sibling. On a wide
// page it stays in the flow below the game. In the fitted layout it is below the game, or beside it in a
// column (browserMobilePlacement); the viewport is then as wide as the shown game, so page overlays cover
// the game and not the empty space next to it.
// The Intro pages (Welcome 2006, gift 2007, How To Order 2000) become one readable column: the picture
// (the native paint surface, shrunk as a whole so its picture box spans the panel; the rest of it is plain
// dialog face; the Welcome page's smaller logo keeps its proportion, data-intro-logo-scale), the texts at 16 pixels
// (on the Welcome page its paragraphs and changelog in their box, as tall as the room above the buttons allows,
// scrolling inside with its scroll bar), then the page's own buttons as 44-pixel targets, two to a row, the Welcome
// page's Files and Discord buttons (and Games, with the game chooser on) after Play. Control identities, commands and the native rectangles are unchanged.
function introPage(dialog,width,height,menuRow,scale,style,scroll){
 if(!['2006','2007','2000'].includes(dialog.dataset.nativeDialogId))return false;
 const control=id=>dialog.querySelector(`[data-native-control-id="${id}"]`),first=control(10002)??control(1),client=first?.parentElement,canvas=client?.querySelector(':scope > canvas');
 if(!first||!canvas)return false;
 const rect=node=>({x:parseFloat(node.style.left)||0,y:parseFloat(node.style.top)||0,w:parseFloat(node.style.width)||0,h:parseFloat(node.style.height)||0}),shown=node=>!node.hidden&&node.style.display!=='none'&&node.style.visibility!=='hidden';
 const picture=control(6000),buttons=[...client.querySelectorAll(':scope > button[data-native-control-id]')].filter(shown),texts=[...client.querySelectorAll(':scope > .nd-static')].filter(n=>n!==picture&&shown(n)),link=client.querySelector('a[data-intro-discord]'),files=client.querySelector('button[data-intro-files]'),games=client.querySelector('a[data-intro-games]'),notes=client.querySelector('[data-intro-changelog]'),logoScale=Number(client.querySelector('[data-intro-welcome]')?.dataset.introLogoScale)||1;
 for(const extra of [files,link,games].filter(Boolean)){const at=extra===games?buttons.indexOf(link):extra===link&&files?buttons.indexOf(files):buttons.findIndex(b=>b.dataset.nativeControlId==='10002');buttons.splice(at<0?buttons.length:at+1,0,extra);} //Play, Files, Discord, Games
 const panelWidth=phonePanelWidth(width),inner=panelWidth-28;
 style(dialog,{width:panelWidth+'px',height:phonePanelHeight(height)+'px',fontSize:'16px',lineHeight:'22px',transformOrigin:'0 0',transform:`translate(${(width-panelWidth)/2/scale-dialog.offsetLeft}px,${(menuRow+8)/scale+BROWSER_GAME_TOP-dialog.offsetTop}px) scale(${1/scale})`});
 style(client,{left:'6px',right:'6px',top:'52px',bottom:'8px',overflowX:'hidden',overflowY:'auto',touchAction:'pan-y pinch-zoom',overscrollBehavior:'contain'});
 const caption=dialog.querySelector('.nd-caption');if(caption)style(caption,{height:'46px',lineHeight:'46px',fontSize:'16px'});
 // A phone held sideways has little height: a smaller logo and the buttons four to a row leave room for the text.
 const short=height<480,columns=short&&inner>=420?4:2;
 let y=8;
 if(picture){const box=rect(picture),whole=rect(canvas),k=Math.min(1,inner/(box.w/logoScale),short?height*0.22/Math.max(1,box.h):1),left=8+(inner-box.w*k)/2;style(canvas,{left:(left-box.x*k)+'px',top:(y-box.y*k)+'px',width:whole.w*k+'px',height:whole.h*k+'px'});y+=box.h*k+8;}
 for(const node of texts.sort((a,b)=>rect(a).y-rect(b).y)){
  if(!node.textContent.trim()){style(node,{display:'none'});continue;}
  style(node,{left:'8px',top:y+'px',width:inner+'px',height:'auto',minHeight:'22px',fontSize:'16px',lineHeight:'22px',whiteSpace:'pre-wrap',overflowWrap:'anywhere',textAlign:'left',overflow:'visible'});y+=node.offsetHeight+8;
 }
 if(notes){const room=phonePanelHeight(height)-68-y-Math.ceil(buttons.length/columns)*52-8;style(notes,{left:'8px',top:y+'px',width:inner+'px',height:'auto',fontSize:'16px',lineHeight:'22px'});
  style(notes,{height:Math.min(notes.scrollHeight+2,Math.max(3*22+8,room))+'px'});y+=notes.offsetHeight+8;} //the box takes the room left above the buttons, at least three lines
 const half=(inner-8*(columns-1))/columns;
 for(const [i,button]of buttons.entries()){style(button,{left:(8+(i%columns)*(half+8))+'px',top:y+'px',width:(columns===2&&i===buttons.length-1&&i%2===0?inner:half)+'px',height:'44px',fontSize:'16px',lineHeight:'20px',whiteSpace:'normal',padding:'4px'});if(i%columns===columns-1||i===buttons.length-1)y+=52;}
 style(dialog,{height:Math.min(y+68,phonePanelHeight(height))+'px'});client.scrollTop=scroll?.top??0;return true;
}
// Petz Photo (dialog 135) becomes one column: the size line, the photo (the native paint surface cropped to
// the photo box at 1:1, as the profile picture is; the camera icon is left out), the Take and Postcards
// buttons two to a row, Background and the port's Toyz box side by side, its Transparent box, its Format select and
// its Gallery button, all as 44-pixel targets with 16-pixel text (the dialog has no Save or Cancel). Control identities, commands and the native rectangles are unchanged.
// The clothes closet's strip (browser-clothes-closet-filter.js) in phone mode: 23 pixels of the game picture are too low
// to touch, and a taller strip inside the cabinet would cover its top shelf. So the painted bar keeps the cabinet's width
// and stands on the cabinet's top edge, over the cabinet's whole width (the strip's stand), 52 pixels high on the screen: inside its wood, the field
// with 16-pixel text and, 44 pixels wide, the kind list as its arrow alone (the list it opens names the kinds), both 44
// pixels high. The field's magnifier and clear button are left out for room; its "no clothes match" line is 16-pixel
// text. A narrow window without touch keeps the hanging strip, scaled with the picture.
function closetFilter(workspace,scale,style){
 for(const bar of workspace.querySelectorAll('[data-closet-filter-bar]')){const k=52/(23*scale),control=(23*44/52)+'px',text=(16*23/52)+'px',paired=bar.querySelector('[data-closet-filter-field]')!==null;
  const [offset,wide]=(bar.parentElement.dataset.closetFilterStand??'0,0').split(',').map(Number);
  style(bar,{left:offset+'px',width:(wide>0?wide/k+'px':(100/k)+'%'),transformOrigin:'0 100%',transform:`translateY(-23px) scale(${k})`,alignItems:'center',padding:'0 1.5px',gap:'1.5px',borderWidth:'0.5px'});
  // The restored cabinets reach the top of the scene. Their touch-sized field fits below the shelves.
  const below=bar.parentElement.dataset.closetFilterBelow;
  if(below!==undefined)style(bar,{top:below+'px',bottom:'auto',transformOrigin:'0 0',transform:`scale(${k})`});
  for(const part of bar.querySelectorAll('[data-closet-filter-clear],[data-closet-filter-icon]'))style(part,{display:'none'});
  for(const box of bar.querySelectorAll('[data-closet-filter-field],[data-closet-filter-kind]'))style(box,{height:control});
  for(const edit of bar.querySelectorAll('input'))style(edit,{fontSize:text,padding:'0 3px',borderWidth:'0.5px'});
  for(const select of bar.querySelectorAll('select')){style(select,{fontSize:text,borderWidth:'0.5px'});if(paired){style(select,{width:control,padding:'0',color:'transparent'});style(select.nextElementSibling,{right:'6.5px',top:'8px'});}}
  for(const hint of bar.parentElement.parentElement.querySelectorAll('[data-closet-filter-empty]'))style(hint,{transform:`translate(-50%,-50%) scale(${16/(12*scale)})`});}
}
// The column itself is one definition for both games' Photo windows (Oddballz's has the same phone
// layout as Petz 5): browserPhotoPhoneColumn arranges the parts it is given, whichever dialog they belong to. Petz 5's
// native dialog 135 gives its controls here (photoDialog); Oddballz's page-owned dialog gives its own elements
// (oddballz/classic-dialogs.js). width: the panel's width in pixels (browserPhotoPhoneWidth of the room). parts: client
// (the scrolled client area), caption and close (the caption bar's), note, icon (left out), picture ({width, height,
// place(left, top)}: the photo's box and how the game puts it there), buttons (the Take buttons and Postcards, two to a
// row), background (a native check box, placed as a button is, or a port label), toys, transparent, nameTags, format
// and gallery (the port's controls). A part that is absent takes no row. Returns the height the panel needs.
export const browserPhotoPhoneWidth=phonePanelWidth;
export function browserPhotoPhoneColumn(style,width,{client,caption=null,close=null,note=null,icon=null,picture=null,buttons=[],background=null,toys=null,transparent=null,nameTags=null,format=null,gallery=null}){
 const inner=width-28,half=(inner-8)/2;
 style(client,{left:'6px',right:'6px',top:'52px',bottom:'8px',overflowX:'hidden',overflowY:'auto',touchAction:'pan-y pinch-zoom',overscrollBehavior:'contain'});
 if(caption)style(caption,{height:'46px',lineHeight:'46px',fontSize:'16px',paddingRight:'48px'});
 if(close)style(close,{width:'44px',height:'44px',backgroundPosition:'18px 18px'});
 let y=8;if(icon)style(icon,{display:'none'});
 if(note){style(note,{left:'8px',top:y+'px',width:inner+'px',height:'44px',fontSize:'16px',lineHeight:'22px',whiteSpace:'normal'});y+=52;}
 if(picture){picture.place(8+Math.max(0,(inner-picture.width)/2),y);y+=picture.height+8;}
 const place=(node,left,w)=>{if(node)style(node,{left:left+'px',top:y+'px',width:w+'px',height:'44px',fontSize:'16px',lineHeight:'20px',whiteSpace:'normal',padding:'4px'});};
 for(let at=0;at<buttons.length;at+=2){place(buttons[at],8,half);place(buttons[at+1],16+half,half);y+=52;}
 const boxRow=(label,left,w)=>{style(label,{left:left+'px',top:y+'px',width:w+'px',height:'44px',fontSize:'16px',lineHeight:'20px',gap:'8px'});};
 {if(background)(background.tagName==='LABEL'?boxRow:place)(background,8,toys?half:inner);if(toys)boxRow(toys,16+half,half);y+=52;}
 if(transparent){boxRow(transparent,8,inner);y+=52;}
 if(nameTags){boxRow(nameTags,8,inner);y+=52;} // the Name tags box (shared/browser-photo-options.js): a row of its own
 if(format){style(format,{left:'8px',top:y+'px',width:inner+'px',height:'44px',fontSize:'16px',lineHeight:'20px',gap:'8px'});for(const select of format.querySelectorAll('select'))style(select,{height:'44px',fontSize:'16px'});for(const text of format.querySelectorAll('span'))style(text,{width:'auto'});y+=52;}
 if(gallery){place(gallery,8,inner);y+=52;}
 return y+60;
}
function photoDialog(dialog,width,height,menuRow,scale,style){
 if(dialog.dataset.nativeDialogId!=='135')return false;
 const control=id=>dialog.querySelector(`[data-native-control-id="${id}"]`),picture=control(1110),client=picture?.parentElement,canvas=client?.querySelector(':scope > canvas');
 if(!picture||!canvas)return false;
 const box={x:parseFloat(picture.style.left)||0,y:parseFloat(picture.style.top)||0,w:parseFloat(picture.style.width)||0,h:parseFloat(picture.style.height)||0},panelWidth=browserPhotoPhoneWidth(width),port=name=>dialog.querySelector(`[data-port-photo-format] [data-photo-control="${name}"]`);
 style(dialog,{width:panelWidth+'px',height:phonePanelHeight(height)+'px',fontSize:'16px',lineHeight:'20px',transformOrigin:'0 0',transform:`translate(${(width-panelWidth)/2/scale-dialog.offsetLeft}px,${(menuRow+8)/scale+BROWSER_GAME_TOP-dialog.offsetTop}px) scale(${1/scale})`});
 // The photo is the native paint surface cropped to the photo box at 1:1.
 const needed=browserPhotoPhoneColumn(style,panelWidth,{client,caption:dialog.querySelector('.nd-caption'),close:dialog.querySelector('.nd-close'),note:control(1109),icon:control(1310),
  picture:{width:box.w,height:box.h,place(left,top){style(picture,{left:left+'px',top:top+'px'});style(canvas,{left:left+'px',top:top+'px',width:box.w+'px',height:box.h+'px',objectFit:'none',objectPosition:`${-box.x}px ${-box.y}px`});}},
  buttons:[control(1052),control(1053),control(1054),control(1267)],background:control(1055),toys:port('toys'),transparent:port('transparent'),nameTags:port('nameTags'),format:port('format'),gallery:port('gallery')});
 style(dialog,{height:Math.min(needed,phonePanelHeight(height))+'px'});return true;
}
// Phone mode, for a fitted game on a device that can show the touch bar: below the game the bar is held at
// the bottom of the screen, under the thumb, and the page does not answer a downward swipe by reloading.
// The game's picture (the main window's client area, and nothing else: menus, dialogs and the bar stay where
// they are) can be magnified: two fingers on it pinch and drag the view, toggleZoom steps between the whole
// room and BROWSER_MOBILE_ZOOM_STEP, and a finger holding something near the window's edge moves the view
// that way. The game is not told: its window and client keep their native size, and a touch is mapped
// through the client's on-screen rectangle as before. onZoom(null|false|true) reports whether the view can
// be magnified and whether it is.
const MAIN_CLIENT='[data-native-window-class] > [role=menubar] + div',EDGE=28,EDGE_STEP=8;
// onStage (the Petz Playpen): the space the page has for the stage may now ask for another stage than the game's.
export function createBrowserMobileLayout({page,viewport,workspace,overlay=null,pregameFill=null,touchBar=null,onZoom=null,onRoomView=null,roomView=null,onStage=null,extendedRoom=null}){
 const doc=page.ownerDocument,view=doc.defaultView,saved=new Map();let gameTop=BROWSER_GAME_TOP,hostMenuHidden=false,desktopScene=null,disposed=false,scheduled=false,refreshing=false,state,zoom={scale:1,x:0,y:0},geometry=null,reported;
 // The Playpen's stage as the game applied it (the whole logical desktop), and a phone's space for the game as the last
 // phone arrangement measured it (width, and height below the viewport's top).
 let playpen=null,phoneArea=null,asked=null,observedBar=null,recheck=0,roomBasis=null,zoomLevel=1;
 // The game window's menu bar (its switch keeps data-room-menu-hidden on it, browser-application-window-platform.js).
 // In the Playpen its rows count as hidden only when the switch says so and the bar has no box: a bar that shows, with a
 // box of any height, never gives the stage its rows, whatever the switch's state says (so a stage never takes in the
 // bar's rows while the bar is shown). The page's crop of the Playpen follows the same answer.
 const roomMenuBar=()=>workspace.querySelector('[data-room-menu-hidden]');
 const menuHidden=()=>{const bar=roomMenuBar();return bar?.dataset?.roomMenuHidden==='true'&&!(bar.offsetHeight>0);};
 // Asks the game for the stage the page's space asks for when that is not the stage applied, once for each stage asked
 // (the game reads the page's stage when it applies one, so a second ask for the same stage would change nothing).
 function askStage(){
  if(!playpen)return;const wanted=wantedPlaypen();
  if(wanted.width===playpen.width&&wanted.height===playpen.height){asked=null;return;}
  if(asked?.width===wanted.width&&asked?.height===wanted.height)return;
  asked=wanted;onStage?.();
 }
 // After each Playpen arrangement the page's space is read again once the browser has laid the page out (the next
 // frame), and the bar's box is watched, so a change the arrangement could not yet see still reaches the game.
 function settleStage(){
  const bar=roomMenuBar();if(bar&&bar!==observedBar){observedBar=bar;resize?.observe(bar);}
  if(!recheck)recheck=view.requestAnimationFrame(()=>{recheck=0;if(!disposed)askStage();});
 }
 // Where a room would be shown at one to one (no phone, or a touch screen as wide as the column), the Playpen fills the
 // page; elsewhere it is fitted as a phone's rooms are.
 const fills=(width,phone)=>!phone||width>=1056&&view.__REFRAMED_DESKTOP_PETZ__!==true;
 // The stage the page's space asks for now (playpenStage), as a rectangle of the logical desktop.
 // The editor occupies the menu rows for the whole visit, independently of
 // the player's saved menu switch. Use the same origin for sizing and display.
 const playpenTop=trial=>BROWSER_GAME_TOP+(trial||menuHidden()?22:0);
 function trialWidth(width){
  const panel=doc.querySelector('dialog[data-asset-trial="true"]');
  return Math.max(1,width-Math.ceil(panel?.getBoundingClientRect().width??0));
 }
 function wantedPlaypen(trial=playpen?.trial){
  const top=playpenTop(trial),phone=touchBar?.capable()===true,{width,height}=browserMobileViewport(view);
  if(trial)return browserPlaypenLayout(trialWidth(width),height,top).desktop;
  if(!fills(width,phone)&&phoneArea)return browserPhonePlaypenStage(phoneArea.width,phoneArea.height,{bar:true,top});
  return browserPlaypenLayout(width,height,top).desktop;
 }
 const remember=(node,key)=>{let values=saved.get(node);if(!values)saved.set(node,values=new Map());if(!values.has(key))values.set(key,node.style[key]);};
 const style=(node,values)=>{for(const [key,value]of Object.entries(values)){remember(node,key);node.style[key]=value;}};
 function restore(){for(const [node,values]of saved)for(const [key,value]of values)node.style[key]=value;saved.clear();}
 const report=value=>{if(value===null){roomBasis=null;zoomLevel=1;}onRoomView?.(value===null?null:{mode:roomView?.mode??'fit',room:!playpen,zoom:state?.zoomLevel??zoom.scale});if(value===reported)return;reported=value;onZoom?.(value);};
 // Magnified, the client becomes the window: its box is the shown part of the picture, scaled up about its
 // corner, and the picture inside it is scrolled to the shown part. Its on-screen rectangle is then exactly
 // the window, so nothing spills over the page, and the game's mapping of a pointer (the client rectangle,
 // its width and its scroll offset: browser-application-client-input.js) lands on the picture point shown.
 // The game's cursor position is mapped from the workspace instead, so that mapping is told the view
 // (data-view-zoom, browser-application-input-platform.js). The window grows inside the stage (see arrange).
 let published=false;const unpublish=()=>{if(published){published=false;workspace.removeAttribute('data-view-zoom');}};
 const revert=node=>{const values=saved.get(node);if(!values)return;for(const [key,value]of values)node.style[key]=value;saved.delete(node);};
 function applyZoom(){
  const g=geometry;if(!g||!state?.mobile)return;const shown=browserMobileZoomView(zoom,g.cw,g.ch,g.aw,g.ah,g.max),z=shown.scale,pictures=[...g.client.children].filter(node=>node.tagName==='CANVAS');g.width=shown.width;g.height=shown.height;
  if(z>1){
   for(const picture of pictures)style(picture,{width:g.cw+'px',height:g.ch+'px'});
   style(g.client,{right:'auto',bottom:'auto',width:shown.width/z+'px',height:shown.height/z+'px',transformOrigin:'0 0',transform:`scale(${z})`});
   g.client.scrollLeft=-shown.x/z;g.client.scrollTop=-shown.y/z;zoom={scale:z,x:-g.client.scrollLeft*z,y:-g.client.scrollTop*z};
   published=true;workspace.setAttribute('data-view-zoom',[z,zoom.x,zoom.y,g.left/state.scale,g.top/state.scale+gameTop,shown.width,shown.height].join(' '));
  }else{for(const node of [g.client,...pictures])revert(node);g.client.scrollLeft=0;g.client.scrollTop=0;zoom={scale:1,x:0,y:0};unpublish();}
  state.zoom=z;state.zoomLevel=z/(g.base??1);zoomLevel=state.zoomLevel;
  report(z>1);
  if(g.arranged&&(g.arranged[0]!==shown.width||g.arranged[1]!==shown.height))queue();
 }
 // The unmagnified client's corner on screen now; the page may have scrolled since the last refresh.
 const corner=()=>{const v=viewport.getBoundingClientRect();return{left:v.left+geometry.left,top:v.top+geometry.top};};
 function zoomAt(scale,clientX,clientY){if(!geometry)return;const c=corner(),px=(clientX-c.left)/state.scale,py=(clientY-c.top)/state.scale,k=Math.min(geometry.max,Math.max(geometry.base??1,scale))/zoom.scale;zoom={scale:zoom.scale*k,x:px-(px-zoom.x)*k,y:py-(py-zoom.y)*k};applyZoom();report(zoom.scale>1);}
 function setZoomLevel(value){if(!geometry||!Number.isFinite(value))return;const c=corner();zoomAt(Math.max(1,Math.min(4,value))*(geometry.base??1),c.left+geometry.width*state.scale/2,c.top+geometry.height*state.scale/2);}
 function panBy(dx,dy){if(!geometry)return false;const before=zoom;zoom={...zoom,x:zoom.x+dx/state.scale,y:zoom.y+dy/state.scale};applyZoom();return zoom.x!==before.x||zoom.y!==before.y;}
 function toggleZoom(){if(!geometry)return;if(zoom.scale>1){zoom={scale:1,x:0,y:0};applyZoom();report(false);return;}const c=corner();zoomAt(BROWSER_MOBILE_ZOOM_STEP,c.left+geometry.cw*state.scale/2,c.top+geometry.ch*state.scale/2);}
 // Two fingers on the picture belong to the view. The first finger's native press is cancelled with a pointercancel
 // marked viewGesture: it comes up without acting on whatever lies under it (an abandoned press,
 // browser-application-client-input.js and browser-application-input-platform.js), and a carried pet or toy is let go
 // where it hangs.
 const fingers=new Map();let pinch=null,taking=false,edge=0;
 const span=()=>{const [a,b]=[...fingers.values()];return{distance:Math.hypot(a.x-b.x,a.y-b.y)||1,x:(a.x+b.x)/2,y:(a.y+b.y)/2};};
 const drift=()=>{
  edge=0;const held=fingers.size===1?[...fingers.entries()][0]:null;if(disposed||!geometry||zoom.scale<=1||!held||held[1].view)return;
  const [id,f]=held,c=corner(),right=c.left+geometry.width*state.scale,bottom=c.top+geometry.height*state.scale;
  const dx=f.x<c.left+EDGE?EDGE_STEP:f.x>right-EDGE?-EDGE_STEP:0,dy=f.y<c.top+EDGE?EDGE_STEP:f.y>bottom-EDGE?-EDGE_STEP:0;
  // The picture moved under a still finger: tell the game where the finger now is.
  if(!dx&&!dy)return;edge=view.requestAnimationFrame(drift);
  // The picture moved under a still finger: tell the game where the finger now is.
  if(panBy(dx,dy))geometry.client.dispatchEvent(new view.PointerEvent('pointermove',{pointerId:id,pointerType:'touch',isPrimary:true,bubbles:true,clientX:f.x,clientY:f.y,buttons:1}));
 };
 const down=e=>{
  if(taking||e.pointerType!=='touch'||!geometry||!geometry.client.contains(e.target))return;fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,view:pinch!==null});if(fingers.size!==2)return;
  taking=true;try{for(const [id,f]of fingers){f.view=true;const cancel=new view.PointerEvent('pointercancel',{pointerId:id,pointerType:'touch',bubbles:true});cancel.viewGesture=true;geometry.client.dispatchEvent(cancel);}}finally{taking=false;}pinch=span();
 };
 const move=e=>{
  const f=fingers.get(e.pointerId);if(!f)return;f.x=e.clientX;f.y=e.clientY;
  if(pinch&&fingers.size>=2&&geometry){const next=span();zoomAt(zoom.scale*next.distance/pinch.distance,pinch.x,pinch.y);panBy(next.x-pinch.x,next.y-pinch.y);pinch=next;}
  else if(!edge&&!f.view&&zoom.scale>1)drift();
 };
 const up=e=>{
  if(taking||!fingers.delete(e.pointerId)||!pinch)return;
  // If a third contact replaces a pinch finger, start measuring the new
  // pair at its current positions. Lifting a finger does not move the view.
  if(fingers.size>=2){pinch=span();return;}
  pinch=null;if(zoom.scale<(geometry?.base??1)*1.05)setZoomLevel(1);
 };
 function releaseGesture(){
  fingers.clear();pinch=null;
  if(edge){view.cancelAnimationFrame(edge);edge=0;}
 }
 const visibilityChanged=()=>{if(doc.hidden)releaseGesture();};
 const lost=e=>{
  const finger=fingers.get(e.pointerId);
  // The gameplay client relinquishes its finger before opening the gallery.
  // A pinch, by contrast, already belongs to the view when it gives up capture.
  if(e.pointerType!=='touch'||e.target!==geometry?.client||!finger||finger.view)return;
  fingers.delete(e.pointerId);
  if(edge){view.cancelAnimationFrame(edge);edge=0;}
 };
 doc.addEventListener('lostpointercapture',lost,true);
 doc.addEventListener('pointerdown',down,true);doc.addEventListener('pointermove',move,true);for(const type of ['pointerup','pointercancel'])doc.addEventListener(type,up,true);view.addEventListener('blur',releaseGesture);
 view.addEventListener('pagehide',releaseGesture);doc.addEventListener('visibilitychange',visibilityChanged);
 // Native popup coordinates belong to the full workspace. A cropped room can
 // hide either end of that workspace, so fit the rendered menu to the visible
 // viewport after every layout, including the wide-room and desktop branches.
 function fitPopups(){
  const popups=workspace.querySelectorAll('[data-native-popup],[data-native-submenu-panel]');if(!popups.length)return;
  const frame=viewport.getBoundingClientRect(),visual=view.visualViewport;
  const left=Math.max(frame.left,visual?.offsetLeft||0);let top=Math.max(frame.top,visual?.offsetTop||0);
  for(const bar of viewport.querySelectorAll('[role=menubar]')){const box=bar.getBoundingClientRect();if(box.height>0&&box.top<=frame.top+1)top=Math.max(top,box.bottom);}
  const right=Math.min(frame.right,(visual?.offsetLeft||0)+(visual?.width??view.innerWidth));
  const bottom=Math.min(frame.bottom,(visual?.offsetTop||0)+(visual?.height??view.innerHeight));
  if(right<=left||bottom<=top)return;
  let adoptionRow;
  for(const popup of popups){
   let box=popup.getBoundingClientRect();
   if(!(box.width>0&&box.height>0&&popup.offsetWidth>0&&popup.offsetHeight>0))continue;
   const sx=box.width/popup.offsetWidth,sy=box.height/popup.offsetHeight,computed=view.getComputedStyle(popup);
   const extraX=computed.boxSizing==='border-box'?0:popup.offsetWidth-parseFloat(computed.width);
   const extraY=computed.boxSizing==='border-box'?0:popup.offsetHeight-parseFloat(computed.height);
   style(popup,{maxWidth:Math.max(0,(right-left)/sx-extraX)+'px',maxHeight:Math.max(0,(bottom-top)/sy-extraY)+'px',overflow:'auto'});
   box=popup.getBoundingClientRect();
   // The workspace scales the anchor coordinates while Pick a Pet keeps its
   // own row sizes. Attach each panel to the highlighted row after fitting.
   let px=box.left,py=box.top;
   if(popup.dataset.nativeAdoptionMenu&&adoptionRow){
    const after=right-adoptionRow.right,before=adoptionRow.left-left;
    px=after>=box.width||after>=before?adoptionRow.right:adoptionRow.left-box.width;
    py=adoptionRow.top-((popup.clientTop||0)+(parseFloat(computed.paddingTop)||0))*sy;
   }
   const x=Math.max(left,Math.min(px,right-box.width))-box.left;
   const y=Math.max(top,Math.min(py,bottom-box.height))-box.top;
   if(x||y){const transform=popup.style.transform;style(popup,{transform:(transform&&transform!=='none'?transform+' ':'')+`translate(${x/sx}px,${y/sy}px)`});}
   adoptionRow=popup.dataset.nativeAdoptionMenu&&popup.querySelector('[data-menu-highlight="true"]')?.getBoundingClientRect();
  }
 }
 function refresh(){
  if(disposed)return;if(refreshing){queue();return state;}refreshing=true;
  const popupScroll=new Map([...workspace.querySelectorAll('[data-native-popup],[data-native-submenu-panel]')].filter(e=>e.scrollTop>0).map(e=>[e,e.scrollTop]));
  try{const result=arrange();fitPopups();for(const [popup,top]of popupScroll)popup.scrollTop=top;return result;}finally{refreshing=false;}
 }
 function arrange(){
  const {width,height,pinched}=browserMobileViewport(view);
  // Browser pinch zoom magnifies the existing layout; fitting again would undo it.
  if(pinched&&state)return state;
  // The viewport this arrangement is for (resized, below). Phone mode is known before the desktop styles come back.
  arranged={width,height,pinched};const phone=touchBar?.capable()===true;
  const phoneRoom=Boolean(roomView&&phone&&width<1056&&!desktopScene&&!playpen);
  extendedRoom?.setPhoneNative?.(phoneRoom&&roomView.mode==='native');
  if(desktopScene){
   if(state?.desktopScene&&state.width===desktopScene.width&&state.height===desktopScene.height)return state;
   restore();
   style(page,{position:'fixed',inset:'0',maxWidth:'none',margin:'0',padding:'0',overflow:'hidden'});
   style(viewport,{position:'absolute',inset:'0',margin:'0',width:'100%',height:'100%',overflow:'hidden'});
   style(workspace,{width:desktopScene.width+'px',height:desktopScene.height+'px',marginTop:'0',transform:'none'});
   geometry=null;zoom={scale:1,x:0,y:0};unpublish();report(null);
   state={desktopScene:true,mobile:false,scale:1,width:desktopScene.width,height:desktopScene.height};return state;
  }
  if(pregameFill?.()===true){
   const panelScroll=[...workspace.querySelectorAll('[data-browser-options] .nd-scroll,[data-browser-options] [role=listbox]')].filter(e=>e.scrollTop>0).map(e=>[e,e.scrollTop]);
   restore();fillBrowserGamePage(page,viewport,style);
   style(workspace,{width:'100%',height:`calc(100% + ${BROWSER_GAME_TOP}px)`,marginTop:-BROWSER_GAME_TOP+'px'});
   if(overlay)style(overlay,{top:'22px'});
   if(width<1056){
    const frameHeight=Math.max(80,height-22);
    for(const node of workspace.querySelectorAll('[data-browser-options]'))browserOptions(node,width,frameHeight,22,1,style);
    for(const [element,top]of panelScroll)if(element.isConnected&&element.scrollTop!==top)element.scrollTop=top;
   }
   geometry=null;zoom={scale:1,x:0,y:0};unpublish();report(null);
   state={pregameFill:true,mobile:false,scale:1,width,height};return state;
  }
  const roomMenuHidden=workspace.querySelector('[data-room-menu-hidden="true"]')!==null;
  gameTop=BROWSER_GAME_TOP+(roomMenuHidden?22:0);
  if(playpen)gameTop=playpenTop(playpen.trial);
  // The Playpen on a page that fills (no phone's): the page is the whole browser window (the fill page of
  // shared/browser-game-page.js, as Oddballz's page is) and the stage the game applied fills it from the top, at one game
  // pixel per CSS pixel, centred across the 0 to 3 pixels its width step leaves. A page smaller than Petz 4's smallest
  // window shows that stage scaled down. The menu bar is as wide as the window, so its icons stay at the page's right
  // edge. The desktop app's window keeps its size when the menu bar is hidden here: hiding it makes the stage taller.
  if(playpen&&(playpen.trial||fills(width,phone))){
   const available=playpen.trial?trialWidth(width):width;
   const shown={width:playpen.width,height:playpen.height-gameTop},scale=Math.min(1,available/shown.width,height/shown.height);
   restore();fillBrowserGamePage(page,viewport,style);
   if(playpen.trial){
    const bar=roomMenuBar();
    if(bar)style(bar,{display:'none'});
    style(viewport,{width:available+'px'});
   }
   style(workspace,{width:playpen.width+'px',height:playpen.height+'px',marginLeft:Math.max(0,Math.floor((available-shown.width*scale)/2))+'px',
    ...(scale<1?{marginTop:'0',transformOrigin:'0 0',transform:`scale(${scale}) translateY(${-gameTop}px)`}:{marginTop:-gameTop+'px'})});
   geometry=null;zoom={scale:1,x:0,y:0};unpublish();report(null);
   state={playpen:true,mobile:false,scale,width:shown.width*scale,height:shown.height*scale};
   askStage();settleStage();
   return state;
  }
  const roomDesktop=phoneRoom?extendedRoom?.phoneDimensions?.():null;
  const shownHeight=(playpen?playpen.height:roomDesktop?.height??BROWSER_GAME_AREA.height)-gameTop,stageWidth=playpen?playpen.width:roomDesktop?.width??BROWSER_GAME_AREA.width;
  if(view.__REFRAMED_DESKTOP_PETZ__===true&&view.__REFRAMED_PETZ_MENU_RESIZE__===true&&
     view.__REFRAMED_PETZ_SAVER_WINDOW__!==true&&roomMenuHidden!==hostMenuHidden&&!playpen){
   hostMenuHidden=roomMenuHidden;
   view.location.assign('/__desktop/menu/'+(roomMenuHidden?'hidden':'visible'));
  }
  if(!playpen&&extendedRoom&&!phoneRoom){
   restore();
   const fit=extendedRoom.arrange({width,height,phone,style});
   if(fit){geometry=null;zoom={scale:1,x:0,y:0};unpublish();report(null);state=fit;return state;}
  }
  if(view.__REFRAMED_DESKTOP_PETZ__===true&&!phone){
   // Scale the workspace, keeping the page overlays in viewport coordinates.
   const scale=Math.min(width/BROWSER_GAME_AREA.width,height/shownHeight);
   // The room check above restores the base styles even before a room is ready.
   // A matching scale then describes the previous frame, not the current styles.
   if(!extendedRoom&&state?.desktop&&state.scale===scale&&state.roomMenuHidden===roomMenuHidden)return state;
   restore();
   style(page,{position:'fixed',inset:'0',maxWidth:'none',margin:'0',padding:'0',overflow:'hidden',background:'#202020'});
   style(viewport,{position:'absolute',inset:'0',margin:'auto',width:BROWSER_GAME_AREA.width*scale+'px',height:shownHeight*scale+'px',overflow:'hidden'});
   style(workspace,{marginTop:'0',transformOrigin:'0 0',transform:`scale(${scale}) translateY(${-gameTop}px)`});
   geometry=null;zoom={scale:1,x:0,y:0};unpublish();report(null);
   state={desktop:true,roomMenuHidden,mobile:false,scale,width:BROWSER_GAME_AREA.width*scale,height:shownHeight*scale};return state;
  }
  const dialogScroll=new Map();for(const dialog of workspace.querySelectorAll('[data-native-dialog-id="128"],[data-native-dialog-id="183"],[data-native-dialog-id="160"],[data-native-dialog-id="163"],[data-native-dialog-id="2006"],[data-native-dialog-id="2007"],[data-native-dialog-id="2000"]')){const client=dialog.querySelector('[data-native-control-id="1184"],[data-native-control-id="1102"],[data-native-control-id="10002"],[data-native-control-id="1"]')?.parentElement;if(client)dialogScroll.set(dialog,{top:client.scrollTop,left:client.scrollLeft,focused:doc.activeElement});}
  // A browser panel's lists keep their place too: restore() gives their rows the desktop height for a moment, and the
  // layout read before they are restyled would clamp a scroll made at the phone height (Local Files' lists).
  const panelScroll=[...workspace.querySelectorAll('[data-browser-options] .nd-scroll,[data-browser-options] [role=listbox]')].filter(e=>e.scrollTop>0).map(e=>[e,e.scrollTop]);
  restore();
  if(width>=1056&&!(view.__REFRAMED_DESKTOP_PETZ__===true&&phone)){
   if(roomMenuHidden)style(workspace,{marginTop:-gameTop+'px'});
   state={mobile:false,scale:1,...BROWSER_GAME_AREA};
   geometry=null;zoom={scale:1,x:0,y:0};unpublish();report(null);return state;
  }
  // In phone mode the page is a flex box from one arrangement to the next: a column while it is measured (the places a
  // block gives), then a row or a column. Made a block even for a moment, the browser would rebuild the layout of the
  // whole page, which gives every scroll box in it a new identity in its compositor; a scroll the compositor asks the
  // page about meanwhile is dropped (a port window's list, a scroll box drawn into the page, does not scroll).
  style(page,{padding:'8px',maxWidth:'100%',margin:'0 auto',...(phone?{display:'flex',flexDirection:'column'}:{})});
  // The game's menu bar keeps its text size while the game is scaled down, so it is taller than its scaled row. It is
  // raised by the difference (lift) into room kept above the game, where it covers none of the game's picture.
  const mainBar=phone?workspace.querySelector(MAIN_CLIENT)?.previousElementSibling:null,barHeight=mainBar?.offsetHeight||0;
  const top=Math.max(0,viewport.getBoundingClientRect().top-(parseFloat(viewport.style.marginTop)||0)),availableWidth=Math.max(1,viewport.clientWidth);
  const reservedBar=phoneRoom?Math.max(64,(touchBar.element.offsetHeight||0)+20):64;
  let place=browserMobilePlacement(availableWidth,height-top,{bar:phone,barHeight:reservedBar,shownHeight,stageWidth}),lift=barHeight*(1-place.scale);
  if(lift>0){place=browserMobilePlacement(availableWidth,height-top-lift,{bar:phone,barHeight:reservedBar,shownHeight,stageWidth});lift=barHeight*(1-place.scale);}
  const {availableHeight,side}=place,fit={scale:place.scale,width:place.width,height:place.height};
  // The workspace is scaled and raised by its unshown rows; the viewport clips them at its top edge and nowhere
  // else, since menus, popups and dialogs may reach past the fitted game. In the Playpen it is the stage's size, fitted
  // the same way into the phone's space for the game (browserPhonePlaypenStage), with the touch bar where it is in rooms.
  state={mobile:true,...fit,side,zoom:1};style(viewport,{height:fit.height+'px',width:fit.width+'px',flex:'none',overflow:'visible',marginTop:lift+'px',clipPath:`inset(${-lift}px -100vmax -100vmax)`});style(workspace,{transformOrigin:'0 0',transform:`scale(${fit.scale}) translateY(${-gameTop}px)`,marginTop:'0',overflow:'visible',...(playpen?{width:playpen.width+'px',height:playpen.height+'px'}:roomDesktop?{width:roomDesktop.width+'px',height:roomDesktop.height+'px'}:{})});
  if(phone)phoneArea={width:availableWidth,height:height-top};
  if(side){style(page,{display:'flex',flexDirection:'row',alignItems:'flex-end',gap:'8px'});style(viewport,{marginBottom:'0'});style(touchBar.element,{width:BROWSER_TOUCH_COLUMN+'px',flex:'none',...(phoneRoom?{maxHeight:Math.max(44,height-top-8)+'px',overflowY:'auto'}:{})});}
  else if(phone){style(page,{display:'flex',flexDirection:'column',boxSizing:'border-box',minHeight:Math.max(0,height-Math.max(0,page.getBoundingClientRect().top))+'px'});style(touchBar.element,{marginTop:'auto'});}
  if(phone)style(doc.documentElement,{overscrollBehavior:'none'});
  // The room the page has for the game: beside the bar's column, or above the bar, whose rows past its first take their
  // height from it (the 64 pixels kept below the game hold one row). Menus, popups, dialogs and panels are held to this
  // room as well, so none of them reaches over the bar. Without the stage (no game window yet, or none any more) the
  // bar's column lies against the fitted game, so the room beside it is as wide as the fitted game.
  const client=phone?workspace.querySelector(MAIN_CLIENT):null,staged=client?.clientWidth>0&&client.clientHeight>0;geometry=null;
  const bar=phone&&!side?Math.max(0,(touchBar.element.offsetHeight||0)+20-reservedBar):0;
  const roomWidth=Math.max(fit.width,side?(staged?availableWidth-BROWSER_TOUCH_COLUMN-8:0):availableWidth),roomHeight=Math.max(fit.height,availableHeight-bar+(phone&&!side&&!(touchBar.element.offsetHeight>0)?56:0)); //no touch bar on the page (before Play): its row is the pages' too
  // The magnified view: what the client measures unmagnified, and the room the page has for its window.
  if(staged){
   const v=viewport.getBoundingClientRect(),c=client.getBoundingClientRect();
   // The stage: the viewport is all the room the game has, dark where the fitted game does not reach, so the
   // magnified picture, a tall menu, a popup or a dialog is always inside the game's own area and never over the page.
   style(viewport,{width:roomWidth+'px',height:roomHeight+'px',background:'#16181a'});
   geometry={client,cw:client.clientWidth,ch:client.clientHeight,left:c.left-v.left,top:c.top-v.top,aw:(roomWidth-(fit.width-c.width))/fit.scale,ah:(roomHeight-(fit.height-c.height))/fit.scale,max:Math.max(BROWSER_MOBILE_ZOOM_STEP,1.5/fit.scale)};
   if(phoneRoom){
    const g=geometry;
    // Match the small-room crop's minimum client. The original picture is not stretched.
    g.base=roomView.mode==='native'?Math.max(1,Math.min(1,g.aw*fit.scale/556,g.ah*fit.scale/390)/fit.scale):1;
    g.max=g.base*4;
    // Zoom is a camera control. Only the unzoomed phone layout changes gameplay boundaries.
    const baseView=browserMobileZoomView({scale:g.base},g.cw,g.ch,g.aw,g.ah,g.max);
    const left=Math.floor((g.cw-baseView.width/g.base)/2);
    extendedRoom?.phoneViewport?.(roomView.mode==='native'?{
     left,top:0,right:left+Math.floor(baseView.width/g.base),bottom:Math.floor(baseView.height/g.base),
    }:null,fit.scale*g.base);
    const basis=[roomView.mode,fit.scale,g.cw,g.ch,g.aw,g.ah].join(',');
    if(basis!==roomBasis){
     const z=g.base*zoomLevel,shown=browserMobileZoomView({scale:z},g.cw,g.ch,g.aw,g.ah,g.max);
     zoom={scale:z,x:(shown.width-g.cw*z)/2,y:0};roomBasis=basis;
    }
   }
   applyZoom();geometry.arranged=[geometry.width,geometry.height];
  }else{zoom={scale:1,x:0,y:0};unpublish();if(phoneRoom)extendedRoom?.phoneViewport?.(null);
   // A page of the game shown before play (Welcome, the Intro pages) is taller than the fitted game: the game's own
   // backdrop colour fills the room behind it, so the page does not hang out of a short box.
   if(phone&&workspace.querySelector('[data-native-dialog-id="2000"],[data-native-dialog-id="2006"],[data-native-dialog-id="2007"]'))style(viewport,{width:roomWidth+'px',height:roomHeight+'px',background:'#285b60'});
  }
  // The menu bar and its nested menus keep their normal CSS text size; the bar is as wide as the shown game.
  const shownWidth=geometry?fit.width+(geometry.width-geometry.cw)*fit.scale:fit.width;
  for(const bar of workspace.querySelectorAll('[role=menubar]')){
   style(bar,{transformOrigin:'0 0',transform:bar===mainBar?`translateY(${-lift/fit.scale}px) scale(${1/fit.scale})`:`scale(${1/fit.scale})`,width:Math.max(1,shownWidth-4*fit.scale)+'px',zIndex:'1'});
   if(bar.parentElement)style(bar.parentElement,{overflow:'visible'});
   for(const menu of bar.querySelectorAll('[role=menu]'))if(menu.parentElement===bar)style(menu,{maxHeight:Math.max(80,roomHeight-50)+'px',maxWidth:Math.max(1,fit.width-8)+'px'});
  }
  // The menu bar's row at the top of the room (the game's bar, or the page's File menu before Run and after Close): the
  // frame for dialogs, panels and popups is the room below it, so the bar is never covered.
  let menuRow=0;const edge=viewport.getBoundingClientRect().top;
  for(const bar of viewport.querySelectorAll('[role=menubar]')){const r=bar.getBoundingClientRect();if(r.height>0&&r.top<=edge+1)menuRow=Math.max(menuRow,r.bottom-edge);}
  const frameHeight=Math.max(80,roomHeight-menuRow);
  // Browser panels reflow at readable CSS dimensions; native dialogs keep
  // their authored controls and receive an independent, bounded visual fit.
  // Dialog helpers place their top relative to the normal caption crop.
  const dialogMenuRow=menuRow+(gameTop-BROWSER_GAME_TOP)*fit.scale;
  for(const overlay of workspace.querySelectorAll('[data-browser-options]'))browserOptions(overlay,roomWidth,frameHeight,dialogMenuRow,fit.scale,style);
  for(const [element,top]of panelScroll)if(element.isConnected&&element.scrollTop!==top)element.scrollTop=top;
  for(const dialog of workspace.querySelectorAll('[data-native-dialog-id]')){
   if(generalOptions(dialog,roomWidth,frameHeight,dialogMenuRow,fit.scale,style,dialogScroll.get(dialog)))continue;
   if(petProfile(dialog,roomWidth,frameHeight,dialogMenuRow,fit.scale,style,dialogScroll.get(dialog)))continue;
   if(namingDialog(dialog,roomWidth,frameHeight,dialogMenuRow,fit.scale,style,dialogScroll.get(dialog)))continue;
   if(certificateDialog(dialog,roomWidth,frameHeight,dialogMenuRow,fit.scale,style))continue;
   if(introPage(dialog,roomWidth,frameHeight,dialogMenuRow,fit.scale,style,dialogScroll.get(dialog)))continue;
   if(photoDialog(dialog,roomWidth,frameHeight,dialogMenuRow,fit.scale,style))continue;
   const target=browserMobileDialogFit(dialog.offsetWidth,dialog.offsetHeight,fit.width,frameHeight);
   style(dialog,{transformOrigin:'0 0',transform:`translate(${target.left/fit.scale-dialog.offsetLeft}px,${(target.top+menuRow)/fit.scale+gameTop-dialog.offsetTop}px) scale(${target.scale/fit.scale})`});
  }
  if(phone)closetFilter(workspace,fit.scale,style);
  for(const popup of workspace.querySelectorAll('[data-native-popup],[data-native-submenu-panel]')){
   // A popup the game opened at a point of its picture follows that point into the magnified view.
   let left=popup.offsetLeft*fit.scale,up=(popup.offsetTop-gameTop)*fit.scale;const g=geometry;
   if(g&&zoom.scale>1&&left>=g.left&&up>=g.top&&left<=g.left+g.cw*fit.scale&&up<=g.top+g.ch*fit.scale){left=g.left+((left-g.left)*zoom.scale+zoom.x*fit.scale);up=g.top+((up-g.top)*zoom.scale+zoom.y*fit.scale);}
   // A Windows popup menu's plain rows are 44 pixels high on a small screen (browser-native-popup-look.js); its owner-drawn
   // rows keep their drawing (Go To's rows with their icons, 29 pixels: gotoRowSize there). Such a menu, and a submenu of
   // one, is enlarged until its lowest row is 44 screen pixels high. Pick a Pet and its breed lists keep their size.
   const low=popup.dataset.nativeTrackPopup||popup.dataset.nativeSubmenuPanel&&!popup.dataset.nativeAdoptionMenu?Math.min(...[...popup.children].filter(row=>row.getAttribute('role')==='menuitem').map(row=>row.offsetHeight)):0,k=low>0&&low<44?44/low:1;
   const x=Math.min(Math.max(0,left),Math.max(0,fit.width-popup.offsetWidth*k)),y=Math.min(Math.max(menuRow,up),Math.max(menuRow,roomHeight-popup.offsetHeight*k));
   style(popup,{transformOrigin:'0 0',transform:`translate(${x/fit.scale-popup.offsetLeft}px,${y/fit.scale+gameTop-popup.offsetTop}px) scale(${k/fit.scale})`,maxWidth:fit.width/k+'px',maxHeight:frameHeight/k+'px',overflow:'auto'});
   // The limit is the list's own height: the menu's frame around it (its border and padding) has to fit in the frame too.
   const over=popup.offsetHeight-frameHeight/k;if(over>0)style(popup,{maxHeight:Math.max(0,frameHeight/k-over)+'px'});
  }
  report(geometry?zoom.scale>1:null);
  if(playpen){askStage();settleStage();}
  return state;
 }
 const queue=()=>{if(disposed||scheduled)return;scheduled=true;view.requestAnimationFrame(()=>{scheduled=false;refresh();});};
 // A resize arranges the page again only when the viewport is not the one it was arranged for. Arranging puts the desktop
 // styles back for a moment to measure them; where scroll bars take room (a desktop browser, not a phone) the page's own
 // scroll bar comes and goes meanwhile, which the browser reports on the next frame as a resize of the visual viewport.
 // Answered by arranging again, the page would arrange itself on every frame.
 let arranged=null;const resized=()=>{const now=browserMobileViewport(view);if(arranged&&now.width===arranged.width&&now.height===arranged.height&&now.pinched===arranged.pinched)return;queue();};
 const mutation=new view.MutationObserver(queue);mutation.observe(workspace,{childList:true,subtree:true,attributes:true,attributeFilter:['data-room-menu-hidden','data-native-popup-layout']});
 const resize=typeof view.ResizeObserver==='function'?new view.ResizeObserver(queue):null;resize?.observe(viewport);
 const unsubscribeRoom=roomView?.subscribe(()=>{releaseGesture();roomBasis=null;zoomLevel=1;zoom={scale:1,x:0,y:0};refresh();});
 view.addEventListener('resize',resized);view.visualViewport?.addEventListener('resize',resized);refresh();
 return{refresh,setDesktopScene(active,bounds){desktopScene=active?{width:bounds.right-bounds.left,height:bounds.bottom-bounds.top}:null;refresh();},
  // The Playpen's stage the game applied ({width, height} of the logical desktop), or null in a room. The desktop app
  // keeps its window at least the Playpen's smallest stage while the game is there and gives it its room size back as
  // the game leaves, with the menu bar as it is then (desktop/src/desktop_fullscreen.rs).
  setPlaypen(stage){
   const next=stage?{width:stage.width,height:stage.height,trial:stage.mode==='trial'}:null;
   // A Test Pen shares this window and never changes its desktop minimum size.
   if(!next?.trial&&!playpen?.trial&&view.__REFRAMED_DESKTOP_PETZ__===true&&view.__REFRAMED_PETZ_PLAYPEN_WINDOW__===true&&Boolean(next)!==Boolean(playpen)){
    if(next)view.location.assign('/__desktop/playpen/enter');
    else{hostMenuHidden=menuHidden();view.location.assign('/__desktop/playpen/leave?menu='+(hostMenuHidden?'hidden':'visible'));}
   }
   playpen=next;asked=null;refresh();
  },
  // The Playpen's stage the page's space asks for now (the game's readViewport('playpen')).
  playpenStage(trial=false){const {width,height}=wantedPlaypen(trial);return{left:0,top:0,right:width,bottom:height};},toggleZoom,setZoomLevel,zoomAt,panBy,snapshot:()=>state,dispose(){if(disposed)return;disposed=true;unsubscribeRoom?.();mutation.disconnect();resize?.disconnect();view.removeEventListener('resize',resized);view.visualViewport?.removeEventListener('resize',resized);doc.removeEventListener('pointerdown',down,true);doc.removeEventListener('pointermove',move,true);doc.removeEventListener('lostpointercapture',lost,true);for(const type of ['pointerup','pointercancel'])doc.removeEventListener(type,up,true);view.removeEventListener('blur',releaseGesture);view.removeEventListener('pagehide',releaseGesture);doc.removeEventListener('visibilitychange',visibilityChanged);releaseGesture();unpublish();restore();}};
}
