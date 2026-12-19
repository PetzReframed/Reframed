import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserMobileLayout} from '../../web/shared/browser-mobile-layout.js';
import {createBrowserPhoneView} from '../../web/petz/browser-phone-view.js';
import {browserApplicationPoint} from '../../web/petz/browser-application-input-platform.js';
import {createBrowserGeneralOptionsExtension} from '../../web/petz/browser-general-options-extension.js';
import {createBrowserRemoteWorkerObjects,createBrowserRemotePageObjects} from '../../web/petz/browser-remote-objects.js';
// A game page with no window open: just enough DOM for the phone layout to arrange it. The page's style records what it
// is given; every layout read (the browser computing styles) records the page's display and flex direction then.
function fakePage({width=844,height=390,touch=true}={}){
 const frames=[],reads=[],writes=[];
 const view=Object.assign(new EventTarget(),{innerWidth:width,innerHeight:height,requestAnimationFrame(callback){frames.push(callback);return callback;},
  cancelAnimationFrame(callback){const i=frames.indexOf(callback);if(i>=0)frames.splice(i,1);},
  MutationObserver:class{observe(){}disconnect(){}},ResizeObserver:class{observe(){}disconnect(){}},PointerEvent:class extends Event{}});
 view.visualViewport=Object.assign(new EventTarget(),{width,height,scale:1});
 const doc=Object.assign(new EventTarget(),{defaultView:view,activeElement:null,documentElement:{style:{}}});
 const box=()=>({left:8,top:8,right:view.innerWidth-8,bottom:view.innerHeight-8,width:view.innerWidth-16,height:view.innerHeight-16});
 const element=(extra={})=>Object.defineProperties(Object.assign(new EventTarget(),{ownerDocument:doc,style:{},querySelectorAll:()=>[],querySelector:()=>null,setAttribute(){},removeAttribute(){},getBoundingClientRect:box}),Object.getOwnPropertyDescriptors(extra));
 const read=()=>reads.push([main.style.display,main.style.flexDirection]);
 const main=element({style:new Proxy({},{set(style,key,value){writes.push([key,value]);style[key]=value;return true;}}),getBoundingClientRect(){read();return box();}});
 const viewport=element({get clientWidth(){read();return view.innerWidth-16;},getBoundingClientRect(){read();return box();}});
 const bar=element({offsetHeight:52});
 return{view,main,viewport,workspace:element(),bar,frames,reads,touchBar:{element:bar,capable:()=>touch},
  arrangements:()=>writes.filter(([key,value])=>key==='padding'&&value==='8px').length,
  resize(w,h){Object.assign(view,{innerWidth:w,innerHeight:h});Object.assign(view.visualViewport,{width:w,height:h});},
  fire(){view.visualViewport.dispatchEvent(new Event('resize'));view.dispatchEvent(new Event('resize'));},
  frame(){for(const callback of frames.splice(0))callback(0);}};
}
const layoutOf=p=>createBrowserMobileLayout({page:p.main,viewport:p.viewport,workspace:p.workspace,touchBar:p.touchBar});

test('phone certificates fit without stretching and restore the native sheet and actions',()=>{
 for(const [id,width,height]of [['164',561,444],['188',549,449],['235',494,406]]){
  const p=fakePage({width:375,height:640}),element=()=>({style:{},offsetLeft:0,offsetTop:0,querySelector:()=>null,querySelectorAll:()=>[]});
  const canvas={...element(),width,height},client=element(),ok={...element(),parentElement:client},cancel=element(),caption=element();
  const overlay={...element(),offsetLeft:36,offsetTop:356};
  client.querySelector=()=>canvas;client.querySelectorAll=()=>[overlay];
  const dialog={...element(),dataset:{nativeDialogId:id},querySelector:q=>({
   '[data-native-control-id="1"]':ok,'[data-native-control-id="2"]':cancel,'.nd-caption':id==='235'?caption:null
  })[q]};
  p.workspace.querySelectorAll=q=>q==='[data-native-dialog-id]'?[dialog]:[];
  const layout=layoutOf(p);
  try{
   for(const [w,h]of [[375,640],[844,390],[320,400]]){
    p.resize(w,h);p.fire();p.frame();
    const cw=parseFloat(canvas.style.width),ch=parseFloat(canvas.style.height),left=parseFloat(canvas.style.left);
    assert.ok(cw>0&&cw+left*2<=w&&Math.abs(cw/width-ch/height)<.001);
    assert.ok(parseFloat(client.style.top)+ch+52<=parseFloat(dialog.style.height)&&parseFloat(dialog.style.height)<=h);
    assert.ok(Math.abs(parseFloat(overlay.style.left)-left-36*cw/width)<.01);
    assert.equal(ok.style.height,'44px');
    if(id==='164')assert.ok(parseFloat(cancel.style.left)>parseFloat(ok.style.left)+parseFloat(ok.style.width));
   }
   p.resize(1200,900);p.fire();p.frame();
   assert.ok(!canvas.style.width&&!canvas.style.height&&!ok.style.height&&!overlay.style.transform);
  }finally{layout.dispose();}
 }
});

function roomPhone(wide=false){
 const p=fakePage({width:390,height:844}),roomView=createBrowserPhoneView(),bounds=[],overrides=[],reports=[],attributes=new Map();
 const scale=()=>Number(/scale\(([^)]+)\)/.exec(p.workspace.style.transform)?.[1]??1);
 const client=Object.assign(new EventTarget(),{style:{},children:[],scrollLeft:0,scrollTop:0,contains:node=>node===client,
  getBoundingClientRect:()=>({left:8,top:8,width:client.clientWidth*scale(),height:client.clientHeight*scale()})});
 Object.defineProperties(client,{clientWidth:{get:()=>parseFloat(client.style.width)||(wide?1920:1020)},clientHeight:{get:()=>parseFloat(client.style.height)||(wide?1080:718)}});
 p.workspace.setAttribute=(key,value)=>attributes.set(key,value);p.workspace.removeAttribute=key=>attributes.delete(key);
 p.workspace.querySelector=s=>s==='[data-native-window-class] > [role=menubar] + div'?client:null;
 const layout=createBrowserMobileLayout({page:p.main,viewport:p.viewport,workspace:p.workspace,touchBar:p.touchBar,roomView,onRoomView:value=>reports.push(value),
  extendedRoom:{setPhoneNative:value=>overrides.push(value),phoneDimensions:()=>wide?{width:1924,height:1130}:null,phoneViewport:value=>bounds.push(value),arrange(){assert.ok(p.view.innerWidth>=1056,'phone used desktop cropping');return null;}}});
 return{p,layout,roomView,client,bounds,overrides,reports,attributes};
}

test('phone modes fit the whole room or adapt classic boundaries, with zoom independent of gameplay',()=>{
 const {p,layout,roomView,client,bounds,overrides,reports,attributes}=roomPhone();
 try{
  assert.equal(layout.snapshot().zoom,1);assert.equal(bounds.at(-1),null);assert.equal(overrides.at(-1),false);
  assert.ok(layout.snapshot().scale*1020<=374);assert.equal(reports.at(-1).mode,'fit');
  roomView.set('native');const native=bounds.at(-1);
  assert.equal(overrides.at(-1),true);assert.ok(native.left>0);assert.ok(native.right-native.left>=555&&native.right-native.left<=557);
  assert.equal(native.top,0);assert.ok(native.bottom<=718);assert.ok(client.scrollLeft>0);
  layout.setZoomLevel(2);assert.equal(reports.at(-1).zoom,2);assert.ok(attributes.has('data-view-zoom'));
  p.frame();assert.deepEqual(bounds.at(-1),native,'camera zoom must not move pets or change gameplay edges');
  layout.setZoomLevel(1);assert.equal(reports.at(-1).zoom,1);
  p.resize(844,390);p.fire();p.frame();const landscape=bounds.at(-1);
  assert.ok(landscape.right-landscape.left>native.right-native.left);assert.ok(landscape.bottom<native.bottom);
  const before=JSON.stringify([landscape,client.scrollLeft,client.scrollTop]);layout.refresh();
  assert.equal(JSON.stringify([bounds.at(-1),client.scrollLeft,client.scrollTop]),before,'unchanged layout does not drift');
  layout.setZoomLevel(2);p.resize(1200,900);p.fire();p.frame();assert.equal(reports.at(-1),null);assert.equal(overrides.at(-1),false);
  p.resize(390,844);p.fire();p.frame();assert.equal(reports.at(-1).zoom,1);assert.deepEqual(bounds.at(-1),native);assert.ok(client.scrollLeft>0);
  roomView.set('fit');assert.equal(bounds.at(-1),null);assert.equal(client.scrollLeft,0);assert.equal(client.scrollTop,0);assert.equal(layout.snapshot().zoom,1);
 }finally{layout.dispose();}
});

test('phone layout reserves wrapped toolbar rows',()=>{
 const {p,layout}=roomPhone();
 try{const before=parseFloat(p.viewport.style.height);p.bar.offsetHeight=200;layout.refresh();assert.ok(parseFloat(p.viewport.style.height)<before-100);}
 finally{layout.dispose();}
});

test('Scale to Screen includes a complete widescreen room',()=>{
 const {p,layout,bounds}=roomPhone(true);
 try{assert.ok(layout.snapshot().scale*1924<=374);assert.equal(p.workspace.style.width,'1924px');assert.equal(layout.snapshot().zoom,1);assert.equal(bounds.at(-1),null);}
 finally{layout.dispose();}
});

test('phone cursor projection agrees with scrolled client coordinates in each view and zoom level',()=>{
 const {layout,roomView,client,attributes}=roomPhone();
 try{for(const mode of ['fit','native'])for(const level of [1,1.25,2,4]){
  roomView.set(mode);layout.setZoomLevel(level);
  const s=layout.snapshot().scale,z=layout.snapshot().zoom,px=50,py=70;
  const workspace={clientWidth:1024,clientHeight:768,getAttribute:key=>attributes.get(key),getBoundingClientRect:()=>({left:8,top:8-26*s,width:1024*s,height:768*s})};
  const point=browserApplicationPoint(workspace,{clientX:8+px*s,clientY:8+py*s});
  assert.equal(point.x,Math.trunc(px/z+client.scrollLeft));assert.equal(point.y,Math.trunc(26+py/z+client.scrollTop));
 }}finally{layout.dispose();}
});
// Rendered popup boxes include the workspace crop and scale, independently of
// their native positions. CSS max sizes exclude the classic menu's 8px frame.
function popupIn(p,{x=1100,y=420,width=180,height=720,scale=1,crop=0}={}){
 const popup={style:{},dataset:{nativePopup:'true'},scrollTop:0,
  get offsetWidth(){return Math.min(width,parseFloat(this.style.maxWidth)||Infinity)+8;},
  get offsetHeight(){return Math.min(height,parseFloat(this.style.maxHeight)||Infinity)+8;},
  getBoundingClientRect(){
   let dx=0,dy=0;for(const m of (this.style.transform||'').matchAll(/translate\(([-\d.]+)px,([-\d.]+)px\)/g)){dx+=Number(m[1]);dy+=Number(m[2]);}
   const left=(x-crop+dx)*scale,top=(y+dy)*scale,w=this.offsetWidth*scale,h=this.offsetHeight*scale;
   return{left,top,width:w,height:h,right:left+w,bottom:top+h};
  }};
 p.view.getComputedStyle=node=>({boxSizing:'content-box',width:String(node.offsetWidth-8),height:String(node.offsetHeight-8)});
 return popup;
}
test('cropped rooms fit colour and Go To menus, including submenus and resize',()=>{
 for(const scale of [1,0.75]){
  const p=fakePage({width:1280,height:500,touch:false});
  const paint=popupIn(p,{scale,crop:320}),goTo=popupIn(p,{x:200,y:420,height:400,scale,crop:320});
  goTo.dataset={nativeSubmenuPanel:'true'};
  p.workspace.querySelectorAll=selector=>selector==='[data-native-popup],[data-native-submenu-panel]'?[paint,goTo]:[];
  const layout=createBrowserMobileLayout({page:p.main,viewport:p.viewport,workspace:p.workspace,touchBar:p.touchBar,
   extendedRoom:{arrange:()=>({mobile:p.view.innerWidth<1056,scale})}});
  const inside=()=>{const frame=p.viewport.getBoundingClientRect();for(const popup of [paint,goTo]){
   const box=popup.getBoundingClientRect();assert.ok(box.left>=frame.left-0.01&&box.right<=frame.right+0.01,JSON.stringify(box));
   assert.ok(box.top>=frame.top-0.01&&box.bottom<=frame.bottom+0.01,JSON.stringify(box));
  }};
  try{
   inside();assert.ok(paint.offsetHeight<728,'the long list scrolls instead of losing rows');
   paint.scrollTop=120;p.resize(700,300);p.fire();p.frame();inside();assert.equal(paint.scrollTop,120);
   p.resize(1600,1000);p.fire();p.frame();inside();assert.equal(paint.offsetHeight,728,'the list can grow again');
  }finally{layout.dispose();}
 }
});
test('a fitted adoption submenu opens beside the species row and leaves it clickable',()=>{
 for(const [x,expected] of [[30,108],[280,165]]){
  const p=fakePage({width:390,height:680,touch:false});
  const root=popupIn(p,{x,y:30,width:74,height:94}),child=popupIn(p,{x:x+30,y:40,width:111,height:303});
  root.dataset.nativeAdoptionMenu='true';child.dataset={nativeSubmenuPanel:'true',nativeAdoptionMenu:'true'};
  root.querySelector=()=>({getBoundingClientRect:()=>({left:x+4,right:x+78,top:71})});
  child.querySelector=()=>null;
  p.workspace.querySelectorAll=selector=>selector==='[data-native-popup],[data-native-submenu-panel]'?[root,child]:[];
  const layout=createBrowserMobileLayout({page:p.main,viewport:p.viewport,workspace:p.workspace,
   extendedRoom:{arrange:()=>({mobile:true,scale:1})}});
  try{
   assert.equal(child.getBoundingClientRect().left,expected);
   assert.equal(child.getBoundingClientRect().top,71);
  }finally{layout.dispose();}
 }
});
test('desktop page fits popups after worker row layout completes',()=>{
 const p=fakePage({width:1280,height:500,touch:false}),popup=popupIn(p);let notify,ready=false;
 p.viewport.querySelectorAll=selector=>selector==='[role=menubar]'?[{getBoundingClientRect:()=>({top:8,bottom:30,height:22})}]:[];
 p.view.MutationObserver=class{constructor(callback){notify=callback;}observe(_,options){assert.ok(options.attributeFilter.includes('data-native-popup-layout'));}disconnect(){}};
 p.workspace.querySelectorAll=selector=>ready&&selector==='[data-native-popup],[data-native-submenu-panel]'?[popup]:[];
 const layout=layoutOf(p);
 try{ready=true;notify();p.frame();const box=popup.getBoundingClientRect();assert.ok(box.bottom<=492);assert.ok(box.top>=30,'the menu bar remains accessible');assert.equal(popup.style.overflow,'auto');}
 finally{layout.dispose();}
});
test('a saved hidden menu crops the room on first layout and only resizes the packaged room',()=>{
 for(const [packaged,resizeCapable] of [[false,false],[true,false],[true,true]]){
  const p=fakePage({width:packaged?1024:1280,height:742,touch:false}),requests=[];
  p.view.__REFRAMED_DESKTOP_PETZ__=packaged;
  if(resizeCapable)p.view.__REFRAMED_PETZ_MENU_RESIZE__=true;
  p.view.location={assign:path=>requests.push(path)};
  let notify;
  p.view.MutationObserver=class{
   constructor(callback){notify=callback;}
   observe(_,options){assert.ok(options.attributes&&options.subtree);assert.deepEqual(options.attributeFilter,['data-room-menu-hidden','data-native-popup-layout']);}
   disconnect(){}
  };
  let hidden=true;
  p.workspace.querySelector=selector=>hidden&&selector==='[data-room-menu-hidden="true"]'?{}:null;
  const layout=layoutOf(p);
  try{
   if(packaged){
    assert.equal(p.workspace.style.transform,'scale(1) translateY(-48px)');
    assert.equal(p.viewport.style.height,'720px');
   }else assert.equal(p.workspace.style.marginTop,'-48px');
   layout.setDesktopScene(true,{left:0,top:0,right:1920,bottom:1080});
   assert.equal(p.workspace.style.transform,'none');
   layout.setDesktopScene(false);
   hidden=false;notify();p.frame();
   if(packaged){
    assert.equal(p.workspace.style.transform,'scale(1) translateY(-26px)');
    assert.equal(p.viewport.style.height,'742px');
   }
   assert.deepEqual(requests,resizeCapable?['/__desktop/menu/hidden','/__desktop/menu/visible']:[]);
  }finally{layout.dispose();}
 }
});
test('desktop loading keeps the fitted frame when a room is not ready on repeated layout checks',()=>{
 const p=fakePage({width:1024,height:742,touch:false});
 p.view.__REFRAMED_DESKTOP_PETZ__=true;
 Object.assign(p.main.style,{padding:'16px'});
 Object.assign(p.viewport.style,{overflow:'auto'});
 const layout=createBrowserMobileLayout({page:p.main,viewport:p.viewport,workspace:p.workspace,extendedRoom:{arrange:()=>null}});
 try{
  for(const [width,height] of [[1024,742],[800,600],[900,371],[1024,742]]){
   p.resize(width,height);
   const scale=Math.min(width/1024,height/742);
   for(let i=0;i<2;i++){
    layout.refresh();
    assert.equal(p.main.style.padding,'0');
    assert.equal(p.viewport.style.overflow,'hidden');
    assert.equal(p.viewport.style.width,1024*scale+'px');
    assert.equal(p.viewport.style.height,742*scale+'px');
    assert.equal(p.workspace.style.transform,'scale('+scale+') translateY(-26px)');
   }
  }
 }finally{layout.dispose();}
});

test('Desktop presents a full monitor without scaling sprites and restores the fitted room',()=>{
 const p=fakePage({width:1024,height:742,touch:false});
 p.view.__REFRAMED_DESKTOP_PETZ__=true;
 const layout=layoutOf(p);
 try{
  for(const [width,height] of [[3440,1440],[1080,1920]]){
   layout.setDesktopScene(true,{left:0,top:0,right:width,bottom:height});
   p.resize(width,height);p.fire();p.frame();
   assert.equal(p.workspace.style.width,width+'px');
   assert.equal(p.workspace.style.height,height+'px');
   assert.equal(p.workspace.style.transform,'none');
   assert.equal(layout.snapshot().scale,1);
   p.resize(1280,720);p.fire();p.frame();
   assert.equal(p.workspace.style.width,width+'px');
   assert.equal(p.workspace.style.height,height+'px');
   layout.setDesktopScene(false);
   p.resize(1024,742);p.fire();p.frame();
   assert.equal(p.workspace.style.transform,'scale(1) translateY(-26px)');
  }
 }finally{layout.dispose();}
});
test('packaged Petz fits the visible native frame on open, maximize and shrink',()=>{
 const p=fakePage({width:1024,height:742,touch:false});
 p.view.__REFRAMED_DESKTOP_PETZ__=true;
 const layout=layoutOf(p);
 try{
  for(const [w,h] of [[1024,742],[1920,1080],[800,1000]]){
   p.resize(w,h);p.fire();p.frame();
   const scale=Math.min(w/1024,h/742);
   assert.equal(layout.snapshot().scale,scale);
   assert.equal(layout.snapshot().mobile,false);
   assert.equal(p.viewport.style.width,1024*scale+'px');
   assert.equal(p.viewport.style.height,742*scale+'px');
   assert.equal(p.viewport.style.margin,'auto');
   assert.equal(p.workspace.style.transform,`scale(${scale}) translateY(-26px)`);
   assert.equal(p.main.style.padding,'0');
  }
 }finally{layout.dispose();}
});
test('worker room download controls reflow above native OK in a scrollable short phone dialog',async()=>{
 const p=fakePage({width:412,height:308}),doc=p.main.ownerDocument;
 doc.createElement=tag=>{
  const el=Object.assign(new EventTarget(),{tagName:tag.toUpperCase(),style:{},dataset:{},children:[],offsetLeft:0,offsetTop:0,
   appendChild(child){this.children.push(child);child.parentElement=this;return child;},setAttribute(){},querySelector:()=>null,querySelectorAll:()=>[]});
  el.classList={contains:token=>el.className?.split(' ').includes(token)===true};return el;
 };
 let worker;
 const posted=[],page=createBrowserRemotePageObjects({nested:message=>worker.invoke(message),isServing:()=>false,post:message=>posted.push(message),awaitEvent:()=>true});
 worker=createBrowserRemoteWorkerObjects({call:message=>page.handle(message)});
 const state={enabled:true,complete:false,downloading:false,background:'idle',loaded:42,total:84};
 let requests=0,refresh;
 const roomDownloads={snapshot:()=>state,setBackground(){},subscribe(tell){refresh=tell;return()=>{};},downloadAll(){requests++;}};
 const remoteNode=createBrowserGeneralOptionsExtension({roomDownloads})(worker.proxy(page.register(doc)));worker.flush();
 const extension=page.decode(worker.encode(remoteNode)),client=doc.createElement('div'),dialog=doc.createElement('div');
 client.appendChild(extension);const ok=doc.createElement('button');ok.dataset.nativeControlId='1';client.appendChild(ok);
 dialog.dataset.nativeDialogId='128';dialog.querySelector=selector=>selector==='[data-port-general-options]'?extension:null;
 p.workspace.querySelectorAll=selector=>selector==='[data-native-dialog-id]'?[dialog]:[];
 const layout=layoutOf(p);
 try{
  const checkbox=extension.children.find(el=>el.tagName==='LABEL'),button=extension.children.find(el=>el.tagName==='BUTTON');
  const [bytes,status]=extension.children.filter(el=>el.tagName==='SPAN');
  assert.equal(client.style.overflow,'auto');assert.ok(parseFloat(dialog.style.height)<=308-16);
  const rows=[checkbox,button,bytes,status,ok];
  for(const [i,row] of rows.entries()){
   assert.equal(row.style.height,'44px');assert.equal(row.style.left,'12px');
   assert.ok(parseFloat(row.style.width)<=parseFloat(dialog.style.width)-24);
   if(i)assert.ok(parseFloat(row.style.top)>=parseFloat(rows[i-1].style.top)+44);
  }
  button.dispatchEvent(new Event('click',{cancelable:true}));assert.equal(posted.length,1);
  worker.invoke(posted.shift());assert.equal(requests,1);await Promise.resolve();worker.flush();
  state.background='unavailable';refresh();worker.flush();
  assert.equal(button.disabled,true);assert.match(status.textContent,/cache unavailable/);
  assert.match(bytes.textContent,/42 of 84 bytes available this session/);
 }finally{layout.dispose();}
});
function stagedPhone(){
 const p=fakePage(),doc=p.main.ownerDocument;
 const client=Object.assign(new EventTarget(),{style:{},children:[],clientWidth:800,clientHeight:600,
  contains:node=>node===client,getBoundingClientRect:()=>({left:8,top:8,width:480,height:360})});
 p.workspace.querySelector=s=>s==='[data-native-window-class] > [role=menubar] + div'?client:null;
 const layout=layoutOf(p),position=()=>[layout.snapshot().zoom,client.scrollLeft,client.scrollTop];
 function touch(type,id,x,target=client){
  const e=Object.assign(new Event(type),{pointerType:'touch',pointerId:id,clientX:x,clientY:120});
  Object.defineProperty(e,'target',{value:target});doc.dispatchEvent(e);
 }
 return {p,client,layout,position,touch};
}
for(const end of ['pointerup','pointercancel'])test(`room pinch keeps its view when one of three fingers ends by ${end}`,()=>{
 const {p,layout,position,touch}=stagedPhone();
 try{
  touch('pointerdown',1,100);touch('pointerdown',2,200);touch('lostpointercapture',1,100);touch('pointermove',2,250);
  assert.equal(layout.snapshot().zoom,1.5,'ordinary two-finger pinch');
  const before=position();
  touch('pointerdown',3,350);touch(end,1,100);touch('pointermove',3,350);
  assert.deepEqual(position(),before,'replacing a finger without movement keeps both zoom and pan');
  touch('pointermove',3,370);
  assert.ok(Math.abs(layout.snapshot().zoom-1.8)<1e-9,'the new pair pinches relative to its own initial distance');
  touch('pointerup',2,250);p.frame();
  const remaining=position(),queued=p.frames.length;
  touch('pointermove',3,9);
  assert.deepEqual(position(),remaining,'the last pinch finger cannot pan a held game object');
  assert.equal(p.frames.length,queued,'the last pinch finger cannot start edge drift');
  touch('pointerup',3,9);
 }finally{layout.dispose();}
});
for(const event of ['pagehide','visibilitychange'])test(`phone room suspension clears pinch contacts and queued edge drift on ${event}`,()=>{
 const {p,client,layout,position,touch}=stagedPhone(),doc=p.main.ownerDocument;
 let moves=0;client.addEventListener('pointermove',()=>moves++);
 function suspend(){
  if(event==='pagehide')p.view.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:true}));
  else{doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));}
 }
 function resume(){
  if(event==='pagehide')p.view.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}));
  else{doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));}
 }
 try{
  touch('pointerdown',1,100);touch('pointerdown',2,200);touch('pointermove',2,300);
  p.frame();const zoomed=position();assert.equal(zoomed[0],2);
  assert.ok(zoomed[1]>0,'the 2x picture has horizontal travel towards its left edge');
  suspend();resume();p.frame();assert.deepEqual(position(),zoomed);
  touch('pointerdown',7,240);touch('pointermove',7,9);
  assert.ok(moves>0,'one fresh contact after the interrupted pinch pans the room');
  const active=position(),sent=moves;assert.equal(active[0],2);assert.ok(p.frames.length);
  doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
  p.frame();assert.ok(moves>sent,'a visible notification keeps an active drag');
  const queued=position(),before=moves;
  suspend();assert.equal(p.frames.length,0,'the pending edge drift is cancelled');
  resume();p.frame();assert.deepEqual(position(),queued);assert.equal(moves,before);
  touch('pointerdown',8,240);touch('pointermove',8,p.view.innerWidth);
  assert.ok(moves>before,'a new drag works after the interrupted edge pan');
  layout.dispose();assert.equal(p.frames.length,0,'disposing cancels the new edge drift');
 }finally{layout.dispose();}
});

test('room capture loss stops queued edge panning behind a panel and permits the next drag',()=>{
 const {p,client,layout,position,touch}=stagedPhone();
 let syntheticMoves=0;client.addEventListener('pointermove',()=>syntheticMoves++);
 try{
  layout.zoomAt(2,240,120);p.frame();
  touch('pointerdown',7,240);touch('pointermove',7,9);
  const start=position();assert.ok(syntheticMoves>0,'edge drift moved the game pointer');
  touch('lostpointercapture',7,9,p.bar);touch('lostpointercapture',8,9);
  p.frame();assert.notDeepEqual(position(),start,'unrelated capture losses leave the drag intact');
  touch('lostpointercapture',7,9);
  const stopped=position(),moves=syntheticMoves;
  touch('pointermove',7,9,p.bar);p.frame();
  assert.deepEqual(position(),stopped,'a queued frame and movement over the panel leave the room still');
  assert.equal(syntheticMoves,moves);
  touch('pointerdown',8,240);touch('pointermove',8,9);
  assert.ok(syntheticMoves>moves,'a fresh drag can pan');touch('pointerup',8,9);
 }finally{layout.dispose();}
});
test('a resize arranges the page again only when the viewport is not the size it was arranged for',()=>{
 const p=fakePage(),layout=layoutOf(p);assert.equal(p.arrangements(),1);assert.equal(layout.snapshot().side,true);
 // Arranging measures the desktop styles for a moment; where scroll bars take room the page's scroll bar comes and goes,
 // and the browser reports a resize of the visual viewport on the next frame. Answered, the page would be arranged on
 // every frame.
 p.fire();assert.equal(p.frames.length,0,'nothing is queued');p.frame();assert.equal(p.arrangements(),1);
 // Turned upright: arranged once, on the next frame.
 p.resize(390,844);p.fire();assert.equal(p.frames.length,1);p.frame();assert.equal(p.arrangements(),2);assert.equal(layout.snapshot().side,false);
 p.fire();p.frame();assert.equal(p.arrangements(),2);
 // The on-screen keyboard shortens the visual viewport alone: arranged again.
 p.view.visualViewport.height=500;p.view.visualViewport.dispatchEvent(new Event('resize'));p.frame();assert.equal(p.arrangements(),3);
 // Browser pinch zoom keeps the layout viewport and does not refit; its end is no new size either.
 Object.assign(p.view.visualViewport,{width:195,height:250,scale:2});p.fire();p.frame();Object.assign(p.view.visualViewport,{width:390,height:500,scale:1});p.fire();p.frame();assert.equal(p.arrangements(),3);
 layout.dispose();p.resize(844,390);p.fire();assert.equal(p.frames.length,0,'disposed, it no longer listens');
});
test('in phone mode the page stays a flex box at every layout read, so arranging it does not rebuild its layout',()=>{
 const p=fakePage();layoutOf(p);p.resize(390,844);p.fire();p.frame();p.resize(844,390);p.fire();p.frame();assert.equal(p.arrangements(),3);
 // Measured as a column, which places the game where the desktop's block does; then a row beside the bar, or a column.
 assert.ok(p.reads.length>=6);assert.deepEqual([...new Set(p.reads.map(([display])=>display))],['flex'],'a block page, even for a moment, makes the browser rebuild the page');
 assert.ok(p.reads.some(([,direction])=>direction==='column'));assert.equal(p.main.style.display,'flex');assert.equal(p.main.style.flexDirection,'row');
 p.resize(390,844);p.fire();p.frame();assert.equal(p.main.style.flexDirection,'column');
});
test('without a touch bar the narrow page stays a block, and a wide page is the desktop page again',()=>{
 const p=fakePage({touch:false}),layout=layoutOf(p);assert.equal(layout.snapshot().mobile,true);assert.deepEqual([...new Set(p.reads.map(([display])=>display??''))],[''],'never a flex box');
 const phone=fakePage(),wide=layoutOf(phone);assert.equal(phone.main.style.display,'flex');phone.resize(1200,900);phone.fire();phone.frame();
 assert.equal(wide.snapshot().mobile,false);assert.equal(phone.main.style.display??'','');assert.equal(phone.main.style.flexDirection??'','');
});
