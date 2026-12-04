import {decodeIntroPicture} from './browser-intro-pages.js';
import {wideRoomArtBase} from './wide-room-art.js';
import {WIDE_ROOM_WIDTH as width,WIDE_ROOM_HEIGHT as height,WIDE_ROOM_WING as wing,wideFamilyWindow,CLASSIC_ROOM_WIDTH,CLASSIC_ROOM_HEIGHT} from './wide-room-geometry.js';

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
 function cover(loading){
  if(loading)workspace.dataset.wideRoomLoading='true';
  else delete workspace.dataset.wideRoomLoading;
 }
 function show(next){
  if(active===next)return;
  active=next;
  if(next){workspace.style.setProperty('--room-origin-x',wing+'px');workspace.dataset.wideRoom='true';}
  else{delete workspace.dataset.wideRoom;workspace.style.removeProperty('--room-origin-x');}
  refresh();
  if(view.__REFRAMED_DESKTOP_PETZ__===true&&view.__REFRAMED_PETZ_ROOM_RESIZE__===true)
   view.location.assign('/__desktop/room-layout/'+(next?'wide':'classic'));
 }
 async function load(key,version,controller){
  let accepted=false;
  try{
   const url='/content/images/wide-'+key+'.jxl',response=await view.fetch(url,{signal:controller.signal});
   if(response.ok&&!controller.signal.aborted){
    const picture=await decode(await response.blob(),url);
    if(!controller.signal.aborted&&picture.width===width&&picture.height===height){
     let pixels=picture.rgba;
     const window=wideFamilyWindow(key);
     if(window){
      const fixtureUrl='/content/images/wide-'+key+'-window.jxl';
      const fixtureResponse=await view.fetch(fixtureUrl,{signal:controller.signal});
      if(!fixtureResponse.ok)throw Error('Missing Family Room window art');
      const fixture=await decode(await fixtureResponse.blob(),fixtureUrl);
      if(fixture.width!==window.width||fixture.height!==window.height*window.states)throw Error('Invalid Family Room window art');
      pixels=new Uint8Array(picture.rgba.length+fixture.rgba.length);
      pixels.set(picture.rgba);pixels.set(fixture.rgba,picture.rgba.length);
     }
     if(controller.signal.aborted)return;
     installing=true;
     accepted=await install(key,pixels,version)===true;
    }
   }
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
  if(next===requested&&!force&&(!active||next))return;
  request?.abort();request=null;installing=false;
  if(!next){
   if((active||requested)&&install)void Promise.resolve(install(null,null,setting.enabled&&revision?revision:undefined)).catch(()=>{});
   requested=null;painted=false;cover(false);show(false);return;
  }
  // The native presenter keeps the last complete wide frame while the next one loads.
  // On first entry there is no wide frame to retain, so cover the client before resizing.
  cover(!painted);show(true);
  if(!ready){requested=null;return;}
  requested=next;
  const controller=new AbortController();request=controller;
  void load(next,revision,controller).finally(()=>{if(request===controller)request=null;});
 }
 setting.subscribe(()=>sync());
 return {frame({key,revision:next=0,transition=false,presented=false},canInstall=true){
  if(presented){
   if(installing&&active&&requested===key&&next===revision){painted=true;installing=false;cover(false);}
   return;
  }
  ready=canInstall;
  if(transition){
   traveling=true;selected=null;requested=null;revision=next;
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
