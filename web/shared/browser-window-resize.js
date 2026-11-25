// Resizing a browser-owned window by its size grip (port addition), shared by the Help viewer's topic window, the
// port's popup windows and the windows laid out from the games' dialog templates (browser-classic-dialog-layout.js
// classicTemplateReflow). In Windows a window with a sizing border answers WM_NCHITTEST in its bottom-right corner, and
// over a size grip, with HTBOTTOMRIGHT; a press there starts the SC_SIZE loop, in which, with full window drag, the
// window follows the pointer with its top-left corner in place, never smaller than its WM_GETMINMAXINFO minimum.
// https://learn.microsoft.com/en-us/windows/win32/inputdev/wm-nchittest
// https://learn.microsoft.com/en-us/windows/win32/winmsg/wm-getminmaxinfo
// Port boundary: the window never grows past the right and bottom edges of its area (the game area, where the caption
// move keeps it), and its contents reflow as a resizable dialog's do:
// - elements marked data-window-grow take all the added height (lists side by side each take it), each from the
//   height it had when the grip first met it: its shown height, or for a hidden one (another tab's list) its inline
//   pixel height;
// - elements marked data-window-bottom (a port addition standing in a template window's bottom row, at a fixed top)
//   keep their distance from the bottom edge: each moves down by the added height, from the top it had when the grip
//   first met it;
// - the element marked data-window-footer (a row of buttons, the last of its scroll area) is then pushed down by the
//   room left at the bottom of that scroll area, so that it stays at the window's bottom;
// - the rest goes to the window's own flex column, whose body (its scroll area) takes it.
// The grip is a picture without a name (aria-hidden), drawn by browser-classic-dialog-style.js in the corner inside
// the window's frame; below 1056 pixels (a phone's own layout) it is not shown.
// area() is the element the window stays inside; minimum(), when given, is the smallest size {width, height}; without
// it the smallest size is the window's size at the first press, its opening size. resize(width, height), when given,
// gives the window its size instead of its style (a template window, which moves its controls with it; a native
// dialog, whose size is its window rectangle); the marked elements still follow. allowed() says whether a press may
// start a resize (a native dialog only while it takes input, as for its caption).
const px=value=>Number.parseFloat(value)||0;
export function browserWindowGrip(windowElement,{area,minimum=null,resize=null,allowed=()=>true}={}){
 const doc=windowElement.ownerDocument,grip=doc.createElement('div');
 grip.className='nd-grip';grip.dataset.windowGrip='true';grip.setAttribute('aria-hidden','true');windowElement.appendChild(grip);
 let opening=null,active=false;
 // What a growing element, a bottom-row element and the footer start from: kept on the element the first time the grip meets it.
 const base=element=>{if(element.dataset.windowBase===undefined){const h=element.offsetHeight||px(element.style.height)||px(element.style.maxHeight);if(h>0)element.dataset.windowBase=String(h);}return Number(element.dataset.windowBase)||0;};
 const margin=footer=>{footer.dataset.windowMargin??=String(px(footer.style.marginTop));return Number(footer.dataset.windowMargin);};
 const topOf=element=>{element.dataset.windowTop??=String(px(element.style.top));return Number(element.dataset.windowTop);};
 function size(width,height,{start,scale,grow,bottom,footer}){
  if(resize)resize(width,height);else Object.assign(windowElement.style,{width:width+'px',height:height+'px'});
  // What the window grew past its opening height (its CSS limits allowing), for the growing elements; never less.
  const extra=Math.max(0,windowElement.offsetHeight-opening.opened);
  for(const [element,from]of grow){const h=from+extra+'px';element.style.height=h;element.style.maxHeight=h;}
  for(const [element,from]of bottom)element.style.top=from+extra+'px';
  if(footer){
   // The room between the footer and the bottom of its scroll area's content box. A second look takes in a margin of
   // the element above that the footer's own margin collapsed with.
   const own=margin(footer),box=footer.parentElement,view=doc.defaultView;footer.style.marginTop=own+'px';
   const room=()=>{const b=box.getBoundingClientRect(),f=footer.getBoundingClientRect(),inner=view.getComputedStyle(box),after=view.getComputedStyle(footer);return(b.bottom-px(inner.borderBottomWidth)-px(inner.paddingBottom)-f.bottom-px(after.marginBottom))*scale;};
   let push=0;for(let look=0;look<2;look++){const free=room();if(free<=0.5)break;push+=free;footer.style.marginTop=own+push+'px';}
  }
  // The top-left corner stays where it was at the press: the layout may have moved it (a centred window grows both
  // ways), so the window's offset takes it back.
  const now=windowElement.getBoundingClientRect(),[x,y]=browserWindowOffset(windowElement);
  windowElement.style.translate=`${Math.round(x+(start.left-now.left)*scale)}px ${Math.round(y+(start.top-now.top)*scale)}px`;
 }
 // A cancelled press dispatches no mousedown (no focus change or text selection), as for the caption.
 grip.addEventListener('mousedown',e=>{if(active)e.preventDefault();});
 grip.addEventListener('pointerdown',e=>{
  if(active||e.button!==0||e.isPrimary===false||!allowed())return;
  e.preventDefault();e.stopPropagation();active=true;
  if(!opening){const given=minimum?.()??null,opened=windowElement.offsetHeight;opening={width:given?.width??windowElement.offsetWidth,height:given?.height??opened,opened};}
  // This press's growing elements, bottom-row elements and footer (a window may have changed its content since the last one).
  const grow=[...windowElement.querySelectorAll('[data-window-grow]')].map(element=>[element,base(element)]).filter(([,from])=>from>0),bottom=[...windowElement.querySelectorAll('[data-window-bottom]')].map(element=>[element,topOf(element)]),footer=windowElement.querySelector('[data-window-footer]');
  if(footer)margin(footer);
  const game=area(),g=game.getBoundingClientRect(),scale=g.width?game.offsetWidth/g.width:1,start=windowElement.getBoundingClientRect(),press={start,scale,grow,bottom,footer};
  const most=(edge,from,least)=>Math.max(least,Math.floor((edge-from)*scale)),widest=most(g.right,start.left,opening.width),tallest=most(g.bottom,start.top,opening.height);
  const id=e.pointerId,x0=e.clientX,y0=e.clientY,width0=windowElement.offsetWidth,height0=windowElement.offsetHeight,clamp=(n,low,high)=>Math.max(low,Math.min(high,n));
  const follow=m=>{if(!active||m.pointerId!==id)return;size(clamp(Math.round(width0+(m.clientX-x0)*scale),opening.width,widest),clamp(Math.round(height0+(m.clientY-y0)*scale),opening.height,tallest),press);};
  // The drag ends with its pointer's release, cancel or lost capture, or when the page loses the focus.
  const view=doc.defaultView,stop=event=>{if(!active||event&&event.pointerId!==id)return;active=false;for(const [name,fn]of events)grip.removeEventListener(name,fn);view?.removeEventListener?.('blur',blur);};
  const blur=()=>stop(null),events=[['pointermove',follow],['pointerup',stop],['pointercancel',stop],['lostpointercapture',stop]];
  for(const [name,fn]of events)grip.addEventListener(name,fn);view?.addEventListener?.('blur',blur);grip.setPointerCapture(id);
 });
 return grip;
}
// A window's offset from the place its layout gives it, as the caption move and the grip draw it (its translate), in
// pixels.
export function browserWindowOffset(element){
 const [x=0,y=0]=String(element.style.translate||'').trim().split(/\s+/).map(value=>{const n=Number.parseFloat(value);return Number.isFinite(n)?n:0;});
 return[x,y];
}
