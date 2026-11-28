import {decodeIntroPicture} from './browser-intro-pages.js';
import {WIDE_ROOM_WIDTH as width,WIDE_ROOM_HEIGHT as height,WIDE_ROOM_WING as wing} from './wide-room-geometry.js';

const stock=/^(?:(adoptioncenter|asiantemple|backyard|beach|familyroom|salon|southseas)[nr]?|(arabia|circus|kitchen|nursery|snowscene|wildwest)n?|(hauntedmansion|fantasycastle))$/;

function stockRoom(key){
 const match=stock.exec(key);
 return match?match[1]??match[2]??match[3]:null;
}

export function wideRoomPlacement(availableWidth,availableHeight,menuHeight){
 const scale=Math.min(1920/width,availableWidth/width,Math.max(1,availableHeight-menuHeight)/height);
 return {scale,foregroundScale:Math.min(1,1/scale),width:width*scale,height:height*scale+menuHeight};
}

// Only the two generated strips cross the worker bridge. The native renderer keeps
// its original 1024 by 768 centre for every lighting variant.
export function wideRoomWings(doc,picture){
 const original=doc.createElement('canvas');original.width=480;original.height=1080;
 const source=original.getContext('2d'),pixels=source.createImageData(480,1080);
 pixels.data.set(picture.rgba);source.putImageData(pixels,0,0);
 const canvas=doc.createElement('canvas');canvas.width=2*wing;canvas.height=height;
 const ctx=canvas.getContext('2d');
 ctx.drawImage(original,0,0,240,1080,0,0,wing,height);
 ctx.drawImage(original,240,0,240,1080,wing,0,wing,height);
 return ctx.getImageData(0,0,2*wing,height).data;
}

export function createBrowserWideRoom({page,viewport,workspace,setting,refresh,install,setForegroundScale,decode=decodeIntroPicture}){
 const doc=page.ownerDocument,view=doc.defaultView;
 let selected=null,revision=0,requested=null,request=null,active=false,lastForegroundScale=null;
 function show(next){
  if(active===next)return;
  active=next;
  if(next){workspace.style.setProperty('--room-origin-x',wing+'px');workspace.dataset.wideRoom='true';}
  else{delete workspace.dataset.wideRoom;workspace.style.removeProperty('--room-origin-x');workspace.style.removeProperty('--room-actor-scale');lastForegroundScale=null;}
  refresh();
  if(view.__REFRAMED_DESKTOP_PETZ__===true&&view.__REFRAMED_PETZ_ROOM_RESIZE__===true)
   view.location.assign('/__desktop/room-layout/'+(next?'wide':'classic'));
 }
 async function load(key,controller){
  let accepted=false;
  try{
   const url='/content/images/wide-'+key+'.jxl',response=await view.fetch(url,{signal:controller.signal});
   if(response.ok&&!controller.signal.aborted){
    const picture=await decode(await response.blob(),url);
    if(!controller.signal.aborted&&picture.width===480&&picture.height===1080)
     accepted=await install(key,wideRoomWings(doc,picture))===true;
   }
  }catch{/* An unavailable or invalid variant falls back to the original room. */}
  if(controller.signal.aborted)return;
  if(!accepted){
   try{await install?.(key,null);}catch{/* The runtime may already have closed. */}
   if(!controller.signal.aborted)show(false);
  }else show(accepted);
 }
 function sync(force=false){
  const room=stockRoom(selected),next=setting.enabled&&room?selected:null;
  if(next===requested&&!force)return;
  if(next===requested&&active&&!request)return;
  request?.abort();request=null;
  const retain=active&&next&&stockRoom(requested)===room;
  if(!retain){
   if(requested&&install)void Promise.resolve(install(next?requested:null,null)).catch(()=>{});
   show(false);
  }
  requested=next;
  if(next){
   const controller=new AbortController();request=controller;
   void load(next,controller).finally(()=>{if(request===controller)request=null;});
  }
 }
 setting.subscribe(()=>sync());
 return {frame({key,revision:next=0}){const replaced=key===selected&&next!==revision;selected=key;revision=next;sync(replaced);},active:()=>active,arrange({width:availableWidth,height:availableHeight,phone,style}){
  const client=workspace.querySelector('[data-petz-main-window] [data-desktop-client]');
  if(!active||!client?.clientWidth||!client.clientHeight)return null;
  const frame=client.parentElement,menu=frame.querySelector('[data-desktop-menu]');
  const menuHeight=menu?.offsetHeight||0;
  const desktop=view.__REFRAMED_DESKTOP_PETZ__===true,padding=desktop?0:8;
  const fit=wideRoomPlacement(Math.max(1,availableWidth-2*padding),Math.max(1,availableHeight-2*padding-(phone?64:0)),menuHeight);
  if(lastForegroundScale!==fit.foregroundScale){
   lastForegroundScale=fit.foregroundScale;
   setForegroundScale?.(lastForegroundScale);
  }
  workspace.style.setProperty('--room-actor-scale',String(fit.foregroundScale));
  if(menu)style(menu,{width:fit.width+'px',transformOrigin:'left bottom',transform:`scale(${1/fit.scale})`});
  style(page,{maxWidth:'none',margin:'0 auto',padding:padding+'px'});
  if(desktop)style(page,{position:'fixed',inset:'0',overflow:'hidden',background:'#202020'});
  style(viewport,{width:fit.width+'px',height:fit.height+'px',overflow:'hidden',margin:desktop?'auto':'0 auto 8px',background:'ButtonFace'});
  if(desktop)style(viewport,{position:'absolute',inset:'0'});
  const box=workspace.getBoundingClientRect(),c=client.getBoundingClientRect();
  style(workspace,{width:(width+4)+'px',height:(height+50)+'px',position:'absolute',
   left:(box.left-c.left)*fit.scale+'px',top:((box.top-c.top)*fit.scale+menuHeight)+'px',marginTop:'0',
   transformOrigin:'0 0',transform:'scale('+fit.scale+')'});
  return {mobile:availableWidth<1056,...fit};
 }};
}
