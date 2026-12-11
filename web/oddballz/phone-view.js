import {createBrowserPhoneView,createBrowserPhoneViewControls} from '../shared/browser-phone-view.js';
import {browserStageLayout} from '../shared/browser-stage-layout.js';
import {ODDBALLZ_MIN_STAGE} from './playpen.js';

// Leave room above the Shelf for returning a held creature to the funnel.
// The original minimum window puts the Shelf against the top edge.
const FIT_STAGE=Object.freeze({width:640,height:480});
// Fit a complete playpen, or let its logical boundaries follow the phone.
// Magnification affects only presentation, never the world's size or update rate.
export function oddballzPhoneLayout(width,height,mode,zoom=1){
 const native=browserStageLayout(width,height,{minimum:ODDBALLZ_MIN_STAGE});
 const stage=mode==='native'?native.stage:{...FIT_STAGE};
 const base=mode==='native'?native.scale:Math.min(width/stage.width,height/stage.height);
 const scale=base*zoom;
 return{stage,zoom,scale,css:{width:stage.width*scale,height:stage.height*scale}};
}

export function createOddballzPhoneView({doc,win,game,box,canvas,storage,t}){
 const setting=createBrowserPhoneView({storage,key:'phone-room-view'}),bar=doc.createElement('div');
 bar.dataset.phoneControls='true';bar.setAttribute('role','group');bar.setAttribute('aria-label',t('mobile.controls'));
 Object.assign(bar.style,{flex:'none',display:'none',flexWrap:'wrap',gap:'8px',padding:'8px',maxHeight:'35dvh',overflowY:'auto'});bar.hidden=true;game.appendChild(bar);
 let zoom=1,pan=false,active=false,last=null,changed=()=>{},cancel=()=>{};
 const media=win.matchMedia?.('(pointer: coarse)');
 const controls=createBrowserPhoneViewControls({parent:bar,t:key=>t(key),onRoomMode:value=>setting.set(value),
  onZoomLevel:value=>{cancel();zoom=value;refresh();changed();}});
 const move=doc.createElement('button');move.type='button';move.textContent=t('mobile.moveView');move.style.minHeight='44px';move.style.touchAction='manipulation';bar.appendChild(move);
 function refresh(){
  const next=(media?.matches===true||Number(win.navigator?.maxTouchPoints)>0)&&win.innerWidth<1056;
  if(!next||!active){zoom=1;pan=false;last=null;}
  active=next;bar.hidden=!active;bar.style.display=active?'flex':'none';
  controls.setPhoneView(active?{mode:setting.mode,zoom}:null);
  if(zoom===1)pan=false;
  move.hidden=!active||zoom===1;move.style.display=move.hidden?'none':'';move.setAttribute('aria-pressed',String(pan));
  Object.assign(move.style,pan?{background:'#285b60',color:'#fff'}:{background:'',color:''});
  box.style.overflow=active&&zoom>1?'auto':'hidden';canvas.style.touchAction=pan?'pan-x pan-y':'none';
 }
 move.addEventListener('click',()=>{cancel();pan=!pan;refresh();});
 // Move View gives touch scrolling to the browser. Oddballz's ordinary second finger still lifts creatures.
 const block=e=>{if(pan)e.stopImmediatePropagation();};
 for(const type of ['pointerdown','pointermove','pointerup','mousedown','mousemove','mouseup'])canvas.addEventListener(type,block,true);
 const resized=()=>{cancel();refresh();changed();};
 const unsubscribe=setting.subscribe(()=>{cancel();zoom=1;pan=false;last=null;box.scrollLeft=0;box.scrollTop=0;refresh();changed();});
 win.addEventListener?.('resize',resized);media?.addEventListener?.('change',resized);refresh();
 return{connect(onChange,onCancel){changed=onChange;cancel=onCancel;},
  layout(width,height){refresh();return active?oddballzPhoneLayout(width,height,setting.mode,zoom):null;},
  place(layout,width,height){
   if(!active){box.scrollLeft=0;box.scrollTop=0;return;}
   const w=layout.css.width,h=layout.css.height,left=Math.max(0,(width-w)/2),top=Math.max(0,(height-h)/2);
   canvas.style.left=left+'px';canvas.style.top=top+'px';
   if(last&&(last.w!==w||last.h!==h||last.width!==width||last.height!==height)){
    box.scrollLeft=Math.max(0,Math.min(w-width,(box.scrollLeft+last.width/2-last.left)/last.w*w+left-width/2));
    box.scrollTop=Math.max(0,Math.min(h-height,(box.scrollTop+last.height/2-last.top)/last.h*h+top-height/2));
   }
   last={w,h,width,height,left,top};
  },dispose(){unsubscribe();win.removeEventListener?.('resize',resized);media?.removeEventListener?.('change',resized);bar.remove();
   for(const type of ['pointerdown','pointermove','pointerup','mousedown','mousemove','mouseup'])canvas.removeEventListener(type,block,true);
   box.style.overflow='hidden';canvas.style.touchAction='none';box.scrollLeft=0;box.scrollTop=0;
  }};
}
