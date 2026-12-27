// The classic Windows scroll bar control (class ScrollBar, SB_CTL) for the browser dialogs (port presentation): two
// arrow buttons, the dithered track and the thumb, as Petz 4's General Options shows them. It follows the control as
// Wine's user32 scroll.c reimplements it (not measured on Windows here):
// - Geometry: each arrow is SM_CXVSCROLL (16) pixels along the bar, or (length - 4) / 2 when the bar is shorter than two
//   arrows and 4; the track between them holds the thumb, 16 without a page (SIF_PAGE), else track * page / (max - min
//   + 1) and at least 6, or none when the track has no room or the bar is disabled. The thumb stands at arrow +
//   MulDiv(track - thumb, pos - min, top - min), where top is max - (page - 1) with a page.
// - A press on an arrow sends SB_LINEUP/SB_LINELEFT (0) or SB_LINEDOWN/SB_LINERIGHT (1), and a press on the track
//   beside the thumb SB_PAGEUP/LEFT (2) or SB_PAGEDOWN/RIGHT (3); held, each repeats after 200 ms and then every 50 ms
//   while the pointer stays on that part (the track part follows the moving thumb). Dragging the thumb sends
//   SB_THUMBTRACK (5) with each new value, and its release SB_THUMBPOSITION (4) with the last one; a pointer taken far
//   from the bar (2 widths along it, 8 across) puts the thumb back where the drag began. Every release ends with
//   SB_ENDSCROLL (8).
// - With the focus (WS_TABSTOP), the arrow keys send lines, Page Up and Page Down pages, Home SB_TOP (6) and End
//   SB_BOTTOM (7).
// - Port addition: the mouse wheel over the bar (or a companion target bound with bindWheel) sends one line per whole
//   120-unit notch (partial deltas accumulate; away/left sends SB_LINEUP/LEFT, toward/right sends SB_LINEDOWN/RIGHT).
//   A horizontal bar accepts horizontal wheel deltas too, taking the larger axis. Ctrl+wheel, a disabled bar and an
//   active pointer drag ignore the wheel.
// The control itself never moves its thumb: the dialog does, with SetScrollInfo (set below), as in Windows. During a
// drag the thumb follows the pointer and goes to the dialog's position when it is released.
// send(code, position) delivers the WM_HSCROLL/WM_VSCROLL; allowed() says whether the dialog takes input now.
import {trackbarWheelLines} from './browser-trackbar-wheel.js';
export const CLASSIC_SCROLL_BAR=Object.freeze({arrow:16,minimumThumb:6,firstDelay:200,repeatDelay:50});
const SB={lineBack:0,lineForward:1,pageBack:2,pageForward:3,thumbPosition:4,thumbTrack:5,top:6,bottom:7,end:8};
const axisWheelDelta=(legacy,delta,mode)=>{
 if(Number.isFinite(legacy)&&legacy!==0)return Math.max(-32768,Math.min(32767,Math.round(legacy)));
 if(!Number.isFinite(delta)||delta===0)return 0;
 return Math.max(-32768,Math.min(32767,Math.round(-delta*(mode===1?40:mode===2?120:1.2))));
};
// The WM_MOUSEWHEEL delta of a DOM wheel event for a classic scroll bar: vertical on any bar, and horizontal too on a
// horizontal bar (taking the larger axis, so Shift+wheel and horizontal touchpad swipes scroll it).
export function classicScrollBarWheelDelta(event,vertical=false){
 const mode=event.deltaMode,y=axisWheelDelta(event.wheelDeltaY,event.deltaY,mode);
 if(vertical)return y;
 const x=axisWheelDelta(event.wheelDeltaX,event.deltaX,mode);
 return Math.abs(x)>Math.abs(y)?x:y;
}
// Windows' MulDiv: the product rounded to the nearest integer, halves away from zero.
export function classicMulDiv(a,b,c){if(c===0)return -1;const p=a*b,h=Math.trunc(Math.abs(c)/2);return Math.trunc((p+(Math.sign(p)*Math.sign(c)<0?-h:h))/c);}
// The parts along a bar of length pixels: {arrow, thumbPos, thumbSize} (thumbSize 0: no thumb).
export function classicScrollBarParts(length,{min=0,max=100,page=0,pos=0}={},enabled=true){
 const {arrow:size,minimumThumb}=CLASSIC_SCROLL_BAR;
 if(length<=2*size+4)return{arrow:length>4?Math.trunc((length-4)/2):0,thumbPos:0,thumbSize:0};
 let track=length-2*size,thumb=page?Math.max(classicMulDiv(track,page,max-min+1),minimumThumb):size;
 if((track-=thumb)<0||!enabled)return{arrow:size,thumbPos:0,thumbSize:0};
 const top=max-Math.max(page-1,0);
 return{arrow:size,thumbPos:min>=top?size:size+classicMulDiv(track,pos-min,top-min),thumbSize:thumb};
}
// The value for a thumb whose leading edge is at pixel at (Wine's SCROLL_GetThumbVal).
export function classicScrollBarValue(length,{min=0,max=100,page=0}={},at){
 const size=CLASSIC_SCROLL_BAR.arrow;let track=length-2*size;if(track<=0)return min;
 const thumb=page?Math.max(classicMulDiv(track,page,max-min+1),CLASSIC_SCROLL_BAR.minimumThumb):size;
 if((track-=thumb)<=0)return min;
 const offset=Math.min(Math.max(0,at-size),track),range=page?max-min-page+1:max-min;
 return min+classicMulDiv(offset,range,track);
}
// What a point along the bar lies on: 'back' or 'forward' (an arrow), 'pageBack' or 'pageForward' (the track), 'thumb'.
// Without a thumb the whole track pages back, as Wine's SCROLL_HitTest answers.
export function classicScrollBarHit(length,parts,at){
 if(at<parts.arrow)return'back';if(at>=length-parts.arrow)return'forward';
 if(!parts.thumbSize)return'pageBack';
 return at<parts.thumbPos?'pageBack':at>=parts.thumbPos+parts.thumbSize?'pageForward':'thumb';
}
const CODES=Object.freeze({back:SB.lineBack,forward:SB.lineForward,pageBack:SB.pageBack,pageForward:SB.pageForward});
// The control in node (a box of width by height pixels, the control's own size; a layout that gives the box another
// size, as the phone layout does, is followed): its parts as children, its input, and set(info) for SetScrollInfo.
export function createClassicScrollBar(doc,node,{vertical=false,width,height,send,allowed=()=>true}){
 const view=doc.defaultView,info={min:0,max:100,page:0,pos:0};let enabled=true,press=null,length=vertical?height:width;
 const measure=()=>{const shown=vertical?node.offsetHeight:node.offsetWidth;if(shown>0)length=shown;return length;};
 const part=name=>{const p=doc.createElement('div');p.className='nd-sb-part nd-sb-'+name;p.setAttribute('aria-hidden','true');node.appendChild(p);return p;};
 const pressedPage=part('page'),first=part(vertical?'up':'left'),last=part(vertical?'down':'right'),thumb=part('thumb');
 const place=(p,at,size)=>Object.assign(p.style,vertical?{left:'0px',top:`${at}px`,width:'100%',height:`${size}px`}:{left:`${at}px`,top:'0px',width:`${size}px`,height:'100%'});
 function draw(){
  measure();const parts=classicScrollBarParts(length,info,enabled);
  place(first,0,parts.arrow);place(last,length-parts.arrow,parts.arrow);
  const at=press?.part==='thumb'&&press.dragAt!==null?press.dragAt:parts.thumbPos;
  place(thumb,at,parts.thumbSize);thumb.style.display=parts.thumbSize?'':'none';
  for(const [p,name] of [[first,'back'],[last,'forward']])p.classList.toggle('nd-sb-pressed',press?.part===name&&press.over);
  // The pressed track part is drawn inverted, from the arrow to the thumb (or the whole track without one).
  const page=press&&(press.part==='pageBack'||press.part==='pageForward')&&press.over,trackEnd=length-parts.arrow;
  if(page){const [from,to]=press.part==='pageBack'?[parts.arrow,parts.thumbSize?at:trackEnd]:[at+parts.thumbSize,trackEnd];place(pressedPage,from,Math.max(0,to-from));}
  pressedPage.style.display=page?'':'none';
  node.setAttribute('aria-valuemin',String(info.min));node.setAttribute('aria-valuemax',String(info.max));node.setAttribute('aria-valuenow',String(info.pos));
 }
 const along=event=>{const box=node.getBoundingClientRect(),scale=vertical?(box.height&&node.offsetHeight?node.offsetHeight/box.height:1):(box.width&&node.offsetWidth?node.offsetWidth/box.width:1);return{at:Math.trunc(((vertical?event.clientY-box.top:event.clientX-box.left))*scale),across:Math.trunc(((vertical?event.clientX-box.left:event.clientY-box.top))*scale)};};
 const near=({at,across})=>{const thick=vertical?width:height;return at>=-2*thick&&at<length+2*thick&&across>=-8*thick&&across<thick+8*thick;};
 const stopTimer=()=>{if(press?.timer!=null){view.clearTimeout(press.timer);press.timer=null;}};
 function repeat(delay){press.timer=view.setTimeout(()=>{if(!press)return;press.timer=null;if(!allowed()){end();return;}
  if(press.part!=='thumb'){const hit=classicScrollBarHit(length,classicScrollBarParts(length,info,enabled),press.at);press.over=hit===press.part;if(press.over)send(CODES[press.part],0);draw();}
  if(press)repeat(CLASSIC_SCROLL_BAR.repeatDelay);},delay);}
 function end(){if(!press)return;const ended=press;stopTimer();press=null;try{node.releasePointerCapture?.(ended.pointer);}catch{}
  if(ended.part==='thumb')send(SB.thumbPosition,ended.value);send(SB.end,0);draw();}
 node.addEventListener('pointerdown',event=>{
  if(press||event.button!==0||event.isPrimary===false||!enabled||!allowed())return;event.preventDefault();node.focus?.();measure();
  const {at}=along(event),parts=classicScrollBarParts(length,info,enabled),hit=classicScrollBarHit(length,parts,at);
  press={part:hit,pointer:event.pointerId,at,over:true,timer:null,grab:at-parts.thumbPos,start:parts.thumbPos,dragAt:null,value:info.pos};
  try{node.setPointerCapture?.(event.pointerId);}catch{}
  if(hit==='thumb'){press.dragAt=parts.thumbPos;draw();return;}
  send(CODES[hit],0);if(press){draw();repeat(CLASSIC_SCROLL_BAR.firstDelay);}
 });
 node.addEventListener('pointermove',event=>{
  if(!press||event.pointerId!==press.pointer)return;const point=along(event);press.at=point.at;
  if(press.part!=='thumb'){press.over=classicScrollBarHit(length,classicScrollBarParts(length,info,enabled),point.at)===press.part;draw();return;}
  const dragAt=near(point)?Math.min(Math.max(point.at-press.grab,CLASSIC_SCROLL_BAR.arrow),length-CLASSIC_SCROLL_BAR.arrow-classicScrollBarParts(length,info,enabled).thumbSize):press.start;
  if(dragAt===press.dragAt)return;press.dragAt=dragAt;const value=classicScrollBarValue(length,info,dragAt);draw();
  if(value!==press.value){press.value=value;if(allowed())send(SB.thumbTrack,value);}
 });
 for(const name of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(name,event=>{if(press&&event.pointerId===press.pointer)end();});
 node.addEventListener('keydown',event=>{
  if(!enabled||!allowed())return;
  const code={ArrowLeft:SB.lineBack,ArrowUp:SB.lineBack,ArrowRight:SB.lineForward,ArrowDown:SB.lineForward,PageUp:SB.pageBack,PageDown:SB.pageForward,Home:SB.top,End:SB.bottom}[event.key];
  if(code===undefined)return;event.preventDefault();send(code,0);
 });
 const wheel={wheel:0},wheelTargets=[];
 const onWheel=event=>{
  if(press||!enabled||!allowed()||event.ctrlKey)return;
  const delta=classicScrollBarWheelDelta(event,vertical);if(delta===0)return;
  event.preventDefault();
  const lines=trackbarWheelLines(wheel,delta),code=lines<0?SB.lineBack:SB.lineForward;
  for(let n=Math.abs(lines);n>0&&enabled&&allowed();n--)send(code,0);
 };
 const bindWheel=target=>{
  if(!target||wheelTargets.includes(target))return;
  target.addEventListener('wheel',onWheel,{passive:false});wheelTargets.push(target);
 };
 bindWheel(node);
 draw();
 const Resize=view?.ResizeObserver,observer=typeof Resize==='function'?new Resize(()=>draw()):null;observer?.observe(node);
 return{
  // SetScrollInfo: the fields its mask names (SIF_RANGE 1, SIF_PAGE 2, SIF_POS 4), the page and position kept inside the range.
  set({mask,min,max,page,pos}){if(mask&1){info.min=min;info.max=max;}if(mask&2)info.page=Math.max(0,Math.min(page,info.max-info.min+1));if(mask&4)info.pos=pos;
   const top=info.max-Math.max(info.page-1,0);info.pos=Math.max(info.min,Math.min(info.pos,Math.max(top,info.min)));draw();return info.pos;},
  enable(on){enabled=Boolean(on);if(!enabled){end();wheel.wheel=0;}node.setAttribute('aria-disabled',String(!enabled));draw();},
  bindWheel,
  dispose(){stopTimer();press=null;wheel.wheel=0;for(const target of wheelTargets)target.removeEventListener?.('wheel',onWheel);wheelTargets.length=0;observer?.disconnect();},
  get info(){return{...info};},
 };
}
