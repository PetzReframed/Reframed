import {decodeIntroPicture} from './browser-intro-pages.js';
import {wideRoomArtBase} from './wide-room-art.js';
import {WIDE_ROOM_WIDTH as width,WIDE_ROOM_HEIGHT as height,WIDE_ROOM_WING as wing,wideFamilyWindow,wideKitchenDoor,wideSnowSmoke,wideYardTwig,wideBeachLighting,wideSouthSeasWater,CLASSIC_ROOM_WIDTH,CLASSIC_ROOM_HEIGHT} from './wide-room-geometry.js';

export function wideRoomPlacement(availableWidth,availableHeight,menuHeight,phone=false){
 const artHeight=Math.max(1,availableHeight-menuHeight);
 // Desktops first spend unused space on the side wings and the floor below the
 // original room. Only a viewport smaller than the classic room needs to shrink it.
 const scale=phone?Math.min(1,availableWidth/width,artHeight/height):Math.min(1,availableWidth/CLASSIC_ROOM_WIDTH,artHeight/CLASSIC_ROOM_HEIGHT);
 const shownWidth=Math.min(availableWidth,width*scale);
 const cropLeft=Math.floor((width-shownWidth/scale)/2);
 return {scale,cropLeft,width:shownWidth,height:Math.min(artHeight,height*scale)+menuHeight};
}

export function createBrowserWideRoom({page,viewport,workspace,setting,refresh,install,decode=decodeIntroPicture}){
 const doc=page.ownerDocument,view=doc.defaultView;
 let selected=null,revision=0,requested=null,request=null,active=false,painted=false,ready=true,traveling=false,installing=false;
 function clearPresented(){
  delete workspace.dataset.wideRoomPresentedKey;
  delete workspace.dataset.wideRoomPresentedRevision;
 }
 function cover(loading){
  if(loading)workspace.dataset.wideRoomLoading='true';
  else delete workspace.dataset.wideRoomLoading;
 }
 function show(next){
  if(active===next)return;
  active=next;
  if(next){workspace.style.setProperty('--room-origin-x',wing+'px');workspace.dataset.wideRoom='true';}
  else{clearPresented();delete workspace.dataset.wideRoom;workspace.style.removeProperty('--room-origin-x');}
  refresh();
  if(view.__REFRAMED_DESKTOP_PETZ__===true&&view.__REFRAMED_PETZ_ROOM_RESIZE__===true)
   view.location.assign('/__desktop/room-layout/'+(next?'wide':'classic'));
 }
 async function load(key,version,controller){
  let accepted=false;
  try{
   async function picture(file,w,h){
    const url='/content/images/wide-'+file+'.jxl',response=await view.fetch(url,{signal:controller.signal});
    if(!response.ok)throw Error('Missing room art');
    const image=await decode(await response.blob(),url);
    if(image.width!==w||image.height!==h)throw Error('Invalid room art dimensions');
    return image.rgba;
   }
   const window=wideFamilyWindow(key),door=wideKitchenDoor(key),smoke=wideSnowSmoke(key),twig=wideYardTwig(key),light=wideBeachLighting(key),water=wideSouthSeasWater(key);
   const [backdrop,fixture]=await Promise.all([
    picture(key,width,height),
    window?picture(key+'-window',window.width,window.height*window.states):
     door?picture(door.file,door.width,door.height):smoke?picture(smoke.file,smoke.width,smoke.height):twig?picture(twig.file,twig.width,twig.height):light?picture(light.file,light.width,light.height):water?picture(water.file,water.width,water.height*water.states):null,
   ]);
   // The cut-out foreground cannot appear without its complete matching water layer.
   if(water&&(!(fixture instanceof Uint8Array||fixture instanceof Uint8ClampedArray)||fixture.length!==water.width*water.height*water.states*4))throw Error('Invalid room water pixels');
   if(controller.signal.aborted)return;
   installing=true;
   accepted=fixture?await install(key,backdrop,version,fixture)===true:await install(key,backdrop,version)===true;
  }catch{/* An unavailable or invalid variant falls back to the original room. */}
  if(controller.signal.aborted)return;
  if(!accepted){
   try{await install?.(key,null,version);}catch{/* The runtime may already have closed. */}
   if(!controller.signal.aborted){painted=false;cover(false);show(false);}
  }
 }
 function sync(force=false){
  if(traveling&&setting.enabled)return;
  const next=setting.enabled&&wideRoomArtBase(selected)?selected:null;
  if(next===requested&&!force)return;
  clearPresented();request?.abort();request=null;installing=false;
  if(!next){
   // Classic also releases supports retained in rooms that are not current.
   if((active||requested||!setting.enabled)&&install)void Promise.resolve(install(null,null,setting.enabled&&revision?revision:undefined)).catch(()=>{});
   requested=null;painted=false;cover(false);show(false);return;
  }
  // The native presenter keeps the last complete wide frame while the next one loads.
  // On first entry there is no wide frame to retain, so cover the client before resizing.
  cover(!painted);show(true);
  if(!ready){requested=undefined;return;}
  requested=next;
  const controller=new AbortController();request=controller;
  void load(next,revision,controller).finally(()=>{if(request===controller)request=null;});
 }
 setting.subscribe(()=>sync(!setting.enabled));
 return {frame({key,revision:next=0,transition=false,presented=false},canInstall=true){
  if(presented){
   if(installing&&active&&requested===key&&next===revision){
    painted=true;installing=false;cover(false);
    workspace.dataset.wideRoomPresentedKey=key;
    workspace.dataset.wideRoomPresentedRevision=String(next);
   }
   return;
  }
  ready=canInstall;
  if(transition){
   clearPresented();traveling=true;selected=null;requested=undefined;revision=next;
   request?.abort();request=null;installing=false;return;
  }
  const replaced=key===selected&&next!==revision;
  traveling=false;selected=key;revision=next;sync(replaced);
 },active:()=>active,arrange({width:availableWidth,height:availableHeight,phone,style}){
  const client=workspace.querySelector('[data-petz-main-window] [data-desktop-client]');
  if(!active)return null;
  const menu=client?.parentElement.querySelector('[data-desktop-menu]');
  const menuHeight=menu?menu.offsetHeight:22;
  const desktop=view.__REFRAMED_DESKTOP_PETZ__===true;
  const fit=wideRoomPlacement(availableWidth,Math.max(1,availableHeight-(phone?64:0)),menuHeight,phone);
  // Keep File and the remaining toolbar at the visible left edge when only the
  // margins are clipped. Its popup children use the same origin as their buttons.
  if(menu)style(menu,{marginLeft:fit.cropLeft+'px',width:fit.width+'px',transformOrigin:'left bottom',
   transform:fit.scale===1?'none':`scale(${1/fit.scale})`});
  style(page,{maxWidth:'none',margin:'0 auto',padding:'0'});
  if(desktop)style(page,{position:'fixed',inset:'0',overflow:'hidden',background:'#202020'});
  const left=Math.floor((availableWidth-fit.width)/2);
  style(viewport,{width:fit.width+'px',height:fit.height+'px',overflow:'hidden',margin:desktop?'0':`0 0 8px ${left}px`,background:'ButtonFace'});
  if(desktop)style(viewport,{position:'absolute',left:left+'px',top:Math.floor((availableHeight-fit.height)/2)+'px',right:'auto',bottom:'auto'});
  const box=workspace.getBoundingClientRect(),c=client?.clientWidth&&client.clientHeight?client.getBoundingClientRect():null;
  style(workspace,{width:(width+4)+'px',height:(height+50)+'px',position:'absolute',
   left:((c?box.left-c.left:-2)-fit.cropLeft)*fit.scale+'px',top:((c?box.top-c.top:-26-menuHeight)*fit.scale+menuHeight)+'px',marginTop:'0',
   transformOrigin:'0 0',transform:fit.scale===1?'none':'scale('+fit.scale+')'});
  return {mobile:availableWidth<1056,...fit};
 }};
}
