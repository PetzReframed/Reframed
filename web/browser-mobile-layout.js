// Presentation-only fit: native window/client geometry remains 1024 by 768.
export function browserMobileFit(width,height){
 const w=Math.max(1,Number(width)||1),h=Math.max(1,Number(height)||1);
 const scale=Math.min(1,w/1024,h/768);
 return{scale,width:1024*scale,height:768*scale};
}
// Where the fitted game leaves room for the touch bar. Below the game the page always keeps 64 pixels
// (one row of 44-pixel buttons and its margins). On a device that can show the bar, a column beside the
// game is used instead when that makes the game larger: a phone held sideways, where height is scarce.
export const BROWSER_TOUCH_COLUMN=148;
export function browserMobilePlacement(width,height,{bar=false}={}){
 const under=Math.max(120,height-64),below={...browserMobileFit(width,under),side:false,availableHeight:under};
 if(!bar||width-BROWSER_TOUCH_COLUMN-8<1)return below;
 const full=Math.max(120,height-8),beside=browserMobileFit(width-BROWSER_TOUCH_COLUMN-8,full);
 return beside.scale>below.scale?{...beside,side:true,availableHeight:full}:below;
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
function browserOptions(overlay,width,height,scale,style){
 style(overlay,{transformOrigin:'0 0',transform:`scale(${1/scale})`,width:width+'px',height:height+'px',right:'auto',bottom:'auto',padding:'8px'});
 const dialog=overlay.querySelector('[role=dialog]');if(!dialog)return;
 const body=dialog.querySelector(':scope > .nd-scroll'),caption=dialog.querySelector('.nd-caption');
 style(dialog,{width:Math.min(480,width-16)+'px',maxHeight:Math.max(80,height-16)+'px',fontSize:'16px',lineHeight:'22px'});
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
 const footer=body.lastElementChild;if(footer&&footer.tagName==='DIV'&&footer.querySelector('button'))style(footer,{position:'sticky',bottom:'-10px',background:'#d4d0c8',padding:'8px 0',flexWrap:'wrap',zIndex:'1'});
}
// General Options has ordinary DOM controls, so it can reflow without changing
// native control IDs, command handlers or the window geometry seen by the game.
function generalOptions(dialog,width,height,scale,style){
 const extension=dialog.querySelector('[data-port-general-options]'),nativeCheck=dialog.querySelector('[data-native-control-id="1019"]');
 const nativeGeneral=dialog.dataset.nativeDialogId==='128'&&nativeCheck&&['1139','1','2'].every(id=>dialog.querySelector(`[data-native-control-id="${id}"]`));
 if(!extension&&!nativeGeneral)return false;
 const client=extension?.parentElement??nativeCheck.parentElement,visible=node=>node.style.display!=='none'&&node.style.visibility!=='hidden';
 const rect=node=>({node,x:parseFloat(node.style.left)||0,y:parseFloat(node.style.top)||0,w:parseFloat(node.style.width)||0,h:parseFloat(node.style.height)||0});
 const nodes=[...client.children,...(extension?.children??[])].filter(visible),groups=nodes.filter(n=>n.classList.contains('nd-group')).map(rect),buttons=nodes.filter(n=>['1','2','9'].includes(n.dataset.nativeControlId));
 const rows=nodes.filter(n=>!n.classList.contains('nd-group')&&!buttons.includes(n)&&(n.dataset.nativeControlId||n.tagName==='LABEL')).map(rect);
 groups.sort((a,b)=>a.x-b.x||a.y-b.y);
 const panelWidth=Math.min(480,width-16),panelHeight=Math.max(80,height-16),innerWidth=panelWidth-16;
 style(dialog,{width:panelWidth+'px',height:panelHeight+'px',fontSize:'16px',lineHeight:'20px',transformOrigin:'0 0',transform:`translate(${(width-panelWidth)/2/scale-dialog.offsetLeft}px,${8/scale-dialog.offsetTop}px) scale(${1/scale})`});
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
  const members=rows.filter(r=>!placed.has(r)&&r.x>=group.x&&r.x<group.x+group.w&&r.y>=group.y&&r.y<group.y+group.h).sort((a,b)=>a.y-b.y||a.x-b.x),top=y;y+=26;
  for(const row of members)placeRow(row);
  style(group.node,{left:'2px',top:top+'px',width:innerWidth+'px',height:(y-top)+'px',overflow:'visible',fontSize:'16px',lineHeight:'20px'});y+=12;
 }
 for(const row of rows)if(!placed.has(row))placeRow(row);
 for(const button of buttons){style(button,{left:'12px',top:y+'px',width:Math.max(1,innerWidth-24)+'px',height:'44px',fontSize:'16px'});y+=50;}
 if(extension)style(extension,{height:y+'px',bottom:'auto'});
 return true;
}
// Profile text and commands are ordinary controls. Keep the original portrait
// canvas and native coordinates, cropping only its presentation to the picture
// control; repainting and changing pets still update the same bitmap backing.
function petProfile(dialog,width,height,scale,style,scroll){
 if(dialog.dataset.nativeDialogId!=='183')return false;
 const control=id=>dialog.querySelector(`[data-native-control-id="${id}"]`),picture=control(1182),name=control(1183),comments=control(1184),info=control(1185);
 if(!picture||!name||!comments||!info||!control(1)||!control(2))return false;
 const client=picture.parentElement,canvas=client.querySelector(':scope > canvas'),rect=node=>({x:parseFloat(node.style.left)||0,y:parseFloat(node.style.top)||0,w:parseFloat(node.style.width)||0,h:parseFloat(node.style.height)||0}),original=rect(picture);
 const labels=[...client.querySelectorAll('.nd-static')].filter(n=>n!==picture&&n!==name&&n.textContent.trim());
 const labelFor=edit=>{const r=rect(edit);return labels.filter(n=>{const l=rect(n);return Math.abs(l.x-r.x)<8&&l.y<r.y;}).sort((a,b)=>rect(b).y-rect(a).y)[0];};
 const infoLabel=labelFor(info),commentLabel=labelFor(comments),panelWidth=Math.min(480,width-16),panelHeight=Math.max(80,height-16),inner=panelWidth-28;
 style(dialog,{width:panelWidth+'px',height:panelHeight+'px',fontSize:'16px',lineHeight:'22px',transformOrigin:'0 0',transform:`translate(${(width-panelWidth)/2/scale-dialog.offsetLeft}px,${8/scale-dialog.offsetTop}px) scale(${1/scale})`});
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
function namingDialog(dialog,width,height,scale,style,scroll){
 if(!['160','163'].includes(dialog.dataset.nativeDialogId))return false;
 const control=id=>dialog.querySelector(`[data-native-control-id="${id}"]`),pet=control(1102),owner=control(1103),title=control(1108);
 if(!pet||!owner||!title||!control(1)||!control(2))return false;
 const client=pet.parentElement,statics=[...client.querySelectorAll(':scope > .nd-static')],top=node=>parseFloat(node.style.top)||0;
 const labelFor=edit=>statics.filter(n=>n!==title&&n!==control(1104)).sort((a,b)=>Math.abs(top(a)-top(edit))-Math.abs(top(b)-top(edit)))[0];
 const petLabel=labelFor(pet),ownerLabel=labelFor(owner),notes=statics.filter(n=>![title,petLabel,ownerLabel].includes(n));
 const panelWidth=Math.min(480,width-16),inner=panelWidth-28,dice=dialog.querySelector('[data-adoption-name-suggestion] button');
 style(dialog,{width:panelWidth+'px',height:Math.min(540,Math.max(80,height-16))+'px',fontSize:'16px',lineHeight:'22px',transformOrigin:'0 0',transform:`translate(${(width-panelWidth)/2/scale-dialog.offsetLeft}px,${8/scale-dialog.offsetTop}px) scale(${1/scale})`});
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
 style(dialog,{height:Math.min(y+64,Math.max(80,height-16))+'px'});restoreFocusedScroll(client,scroll);return true;
}
// The pledge is painted by native GDI, including its hidden text controls.
// Enlarge the existing paint surface without changing bitmap or logical rects.
// Fixed descendants use the transformed dialog as their containing block,
// leaving the original native buttons reachable outside the scroll viewport.
function pledgeDialog(dialog,width,height,scale,style,scroll){
 if(dialog.dataset.nativeDialogId!=='164')return false;
 const accept=dialog.querySelector('[data-native-control-id="1"]'),cancel=dialog.querySelector('[data-native-control-id="2"]'),client=accept?.parentElement,canvas=client?.querySelector(':scope > canvas');
 if(!accept||!cancel||!canvas)return false;
 const panelWidth=Math.min(480,width-16),panelHeight=Math.min(canvas.height*1.5+84,Math.max(120,height-16)),buttonWidth=(panelWidth-32)/2;
 style(dialog,{width:panelWidth+'px',height:panelHeight+'px',fontSize:'16px',transformOrigin:'0 0',transform:`translate(${(width-panelWidth)/2/scale-dialog.offsetLeft}px,${8/scale-dialog.offsetTop}px) scale(${1/scale})`});
 style(client,{left:'6px',right:'6px',top:'6px',bottom:'64px',overflow:'auto',touchAction:'pan-x pan-y pinch-zoom',overscrollBehavior:'contain'});
 style(canvas,{left:'0',top:'0',width:canvas.width*1.5+'px',height:canvas.height*1.5+'px'});
 for(const [i,button]of [accept,cancel].entries())style(button,{position:'fixed',left:(12+i*(buttonWidth+8))+'px',top:'auto',bottom:'8px',width:buttonWidth+'px',height:'44px',fontSize:'16px',zIndex:'1'});
 client.scrollLeft=scroll?.left??0;client.scrollTop=scroll?.top??0;return true;
}
// touchBar ({element, capable()}; optional) is the page's touch bar, the viewport's next sibling. On a wide
// page it stays in the flow below the game. In the fitted layout it is below the game, or beside it in a
// column (browserMobilePlacement); the viewport is then as wide as the shown game, so page overlays cover
// the game and not the empty space next to it.
// The Intro pages (Welcome 2006, gift 2007, How To Order 2000) become one readable column: the picture
// (the native paint surface, shrunk as a whole so its picture box spans the panel; the rest of it is plain
// dialog face), the texts at 16 pixels, the Welcome page's Discord link, then the page's own buttons as
// 44-pixel targets, two to a row. Control identities, commands and the native rectangles are unchanged.
function introPage(dialog,width,height,scale,style,scroll){
 if(!['2006','2007','2000'].includes(dialog.dataset.nativeDialogId))return false;
 const control=id=>dialog.querySelector(`[data-native-control-id="${id}"]`),first=control(10002)??control(1),client=first?.parentElement,canvas=client?.querySelector(':scope > canvas');
 if(!first||!canvas)return false;
 const rect=node=>({x:parseFloat(node.style.left)||0,y:parseFloat(node.style.top)||0,w:parseFloat(node.style.width)||0,h:parseFloat(node.style.height)||0}),shown=node=>!node.hidden&&node.style.display!=='none'&&node.style.visibility!=='hidden';
 const picture=control(6000),buttons=[...client.querySelectorAll(':scope > button[data-native-control-id]')].filter(shown),texts=[...client.querySelectorAll(':scope > .nd-static')].filter(n=>n!==picture&&shown(n)),link=client.querySelector('[data-intro-discord] a');
 const panelWidth=Math.min(480,width-16),inner=panelWidth-28;
 style(dialog,{width:panelWidth+'px',height:Math.max(80,height-16)+'px',fontSize:'16px',lineHeight:'22px',transformOrigin:'0 0',transform:`translate(${(width-panelWidth)/2/scale-dialog.offsetLeft}px,${8/scale-dialog.offsetTop}px) scale(${1/scale})`});
 style(client,{left:'6px',right:'6px',top:'52px',bottom:'8px',overflowX:'hidden',overflowY:'auto',touchAction:'pan-y pinch-zoom',overscrollBehavior:'contain'});
 const caption=dialog.querySelector('.nd-caption');if(caption)style(caption,{height:'46px',lineHeight:'46px',fontSize:'16px'});
 let y=8;
 if(picture){const box=rect(picture),whole=rect(canvas),k=Math.min(1,inner/box.w),left=8+(inner-box.w*k)/2;style(canvas,{left:(left-box.x*k)+'px',top:(y-box.y*k)+'px',width:whole.w*k+'px',height:whole.h*k+'px'});y+=box.h*k+8;}
 for(const node of texts.sort((a,b)=>rect(a).y-rect(b).y)){
  if(!node.textContent.trim()){style(node,{display:'none'});continue;}
  style(node,{left:'8px',top:y+'px',width:inner+'px',height:'auto',minHeight:'22px',fontSize:'16px',lineHeight:'22px',whiteSpace:'pre-wrap',overflowWrap:'anywhere',textAlign:'left',overflow:'visible'});y+=node.offsetHeight+8;
 }
 if(link){style(link,{left:'8px',top:y+'px',padding:'11px 0',fontSize:'16px',lineHeight:'22px'});y+=52;}
 const half=(inner-8)/2;
 for(const [i,button]of buttons.entries()){style(button,{left:(8+(i%2)*(half+8))+'px',top:y+'px',width:(i===buttons.length-1&&i%2===0?inner:half)+'px',height:'44px',fontSize:'16px',lineHeight:'20px',whiteSpace:'normal',padding:'4px'});if(i%2===1||i===buttons.length-1)y+=52;}
 style(dialog,{height:Math.min(y+68,Math.max(80,height-16))+'px'});client.scrollTop=scroll?.top??0;return true;
}
export function createBrowserMobileLayout({page,viewport,workspace,touchBar=null}){
 const doc=page.ownerDocument,view=doc.defaultView,saved=new Map();let disposed=false,scheduled=false,state;
 const remember=(node,key)=>{let values=saved.get(node);if(!values)saved.set(node,values=new Map());if(!values.has(key))values.set(key,node.style[key]);};
 const style=(node,values)=>{for(const [key,value]of Object.entries(values)){remember(node,key);node.style[key]=value;}};
 function restore(){for(const [node,values]of saved)for(const [key,value]of values)node.style[key]=value;saved.clear();}
 function refresh(){
  if(disposed)return;const {width,height,pinched}=browserMobileViewport(view);
  // Browser pinch zoom magnifies the existing layout; fitting again would undo it.
  if(pinched&&state)return state;
  const dialogScroll=new Map();for(const dialog of workspace.querySelectorAll('[data-native-dialog-id="183"],[data-native-dialog-id="160"],[data-native-dialog-id="163"],[data-native-dialog-id="164"],[data-native-dialog-id="2006"],[data-native-dialog-id="2007"],[data-native-dialog-id="2000"]')){const client=dialog.querySelector('[data-native-control-id="1184"],[data-native-control-id="1102"],[data-native-control-id="10002"],[data-native-control-id="1"]')?.parentElement;if(client)dialogScroll.set(dialog,{top:client.scrollTop,left:client.scrollLeft,focused:doc.activeElement});}
  restore();
  if(width>=1056){state={mobile:false,scale:1,width:1024,height:768};return state;}
  style(page,{padding:'8px',maxWidth:'100%',margin:'0 auto'});
  const availableWidth=Math.max(1,viewport.clientWidth),place=browserMobilePlacement(availableWidth,height-Math.max(0,viewport.getBoundingClientRect().top),{bar:touchBar?.capable()===true}),{availableHeight,side}=place,fit={scale:place.scale,width:place.width,height:place.height};
  state={mobile:true,...fit,side};style(viewport,{height:fit.height+'px',width:fit.width+'px',flex:'none',overflow:'visible'});style(workspace,{transformOrigin:'0 0',transform:`scale(${fit.scale})`,overflow:'visible'});
  if(side){style(page,{display:'flex',alignItems:'flex-end',gap:'8px'});style(viewport,{marginBottom:'0'});style(touchBar.element,{width:BROWSER_TOUCH_COLUMN+'px',flex:'none'});}
  // The menu bar and its nested menus keep their normal CSS text size.
  for(const bar of workspace.querySelectorAll('[role=menubar]')){
   style(bar,{transformOrigin:'0 0',transform:`scale(${1/fit.scale})`,width:Math.max(1,fit.width-4)+'px',zIndex:'1'});
   if(bar.parentElement)style(bar.parentElement,{overflow:'visible'});
   for(const menu of bar.querySelectorAll('[role=menu]'))if(menu.parentElement===bar)style(menu,{maxHeight:Math.max(80,availableHeight-50)+'px',maxWidth:Math.max(1,fit.width-8)+'px'});
  }
  // Browser panels reflow at readable CSS dimensions; native dialogs keep
  // their authored controls and receive an independent, bounded visual fit.
  for(const overlay of workspace.querySelectorAll('[data-browser-options]'))browserOptions(overlay,availableWidth,availableHeight,fit.scale,style);
  for(const dialog of workspace.querySelectorAll('[data-native-dialog-id]')){
   if(generalOptions(dialog,availableWidth,availableHeight,fit.scale,style))continue;
   if(petProfile(dialog,availableWidth,availableHeight,fit.scale,style,dialogScroll.get(dialog)))continue;
   if(namingDialog(dialog,availableWidth,availableHeight,fit.scale,style,dialogScroll.get(dialog)))continue;
   if(pledgeDialog(dialog,availableWidth,availableHeight,fit.scale,style,dialogScroll.get(dialog)))continue;
   if(introPage(dialog,availableWidth,availableHeight,fit.scale,style,dialogScroll.get(dialog)))continue;
   const target=browserMobileDialogFit(dialog.offsetWidth,dialog.offsetHeight,fit.width,availableHeight);
   style(dialog,{transformOrigin:'0 0',transform:`translate(${target.left/fit.scale-dialog.offsetLeft}px,${target.top/fit.scale-dialog.offsetTop}px) scale(${target.scale/fit.scale})`});
  }
  for(const popup of workspace.querySelectorAll('[data-native-popup],[data-native-submenu-panel]')){
   const x=Math.min(Math.max(0,popup.offsetLeft*fit.scale),Math.max(0,fit.width-popup.offsetWidth)),y=Math.min(Math.max(0,popup.offsetTop*fit.scale),Math.max(0,availableHeight-popup.offsetHeight));
   style(popup,{transformOrigin:'0 0',transform:`translate(${x/fit.scale-popup.offsetLeft}px,${y/fit.scale-popup.offsetTop}px) scale(${1/fit.scale})`,maxWidth:fit.width+'px',maxHeight:availableHeight+'px',overflow:'auto'});
  }
  return state;
 }
 const queue=()=>{if(disposed||scheduled)return;scheduled=true;view.requestAnimationFrame(()=>{scheduled=false;refresh();});};
 const mutation=new view.MutationObserver(queue);mutation.observe(workspace,{childList:true,subtree:true});
 const resize=typeof view.ResizeObserver==='function'?new view.ResizeObserver(queue):null;resize?.observe(viewport);
 view.addEventListener('resize',queue);view.visualViewport?.addEventListener('resize',queue);refresh();
 return{refresh,snapshot:()=>state,dispose(){if(disposed)return;disposed=true;mutation.disconnect();resize?.disconnect();view.removeEventListener('resize',queue);view.visualViewport?.removeEventListener('resize',queue);restore();}};
}
