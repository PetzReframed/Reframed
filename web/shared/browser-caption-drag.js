// Moving a captioned window by its caption. In Windows 2000 DefWindowProc
// answers WM_NCHITTEST over the caption with HTCAPTION, and WM_NCLBUTTONDOWN
// there starts the SC_MOVE loop: with "Show window contents while dragging" on
// (the Windows 2000 default, full window drag) the window follows the pointer
// until the button is released. The caption's own buttons are not caption.
// Port boundary: the window's drawing stays wholly inside the game area, where
// Windows only keeps part of the caption on the screen.
// area() is the game-area element; parts() are the elements the window draws
// (their union stays inside). move(dx,dy) receives the clamped offset from the
// window's place at the press, in game pixels, each time it changes; end() runs
// once on release. The press keeps keyboard focus where it is and does not
// reach the page or the game below; no listener runs between drags.
// https://learn.microsoft.com/en-us/windows/win32/menurc/wm-syscommand (SC_MOVE)
export function browserCaptionDrag(caption,{area,parts,buttons=[],allowed=()=>true,begin=()=>{},move,end=()=>{}}){
 Object.assign(caption.style,{userSelect:'none',touchAction:'none'});let active=false;
 // A cancelled press dispatches no mousedown (no focus change or text selection); in a worker
 // runtime past its bounded event wait the press is not cancelled in time, so its mousedown is.
 caption.addEventListener('mousedown',e=>{if(active)e.preventDefault();});
 caption.addEventListener('pointerdown',e=>{
  if(active||e.button!==0||e.isPrimary===false||buttons.includes(e.target)||!allowed())return;
  e.preventDefault();e.stopPropagation();active=true;
  const game=area(),g=game.getBoundingClientRect(),s=g.width?game.offsetWidth/g.width:1,box=parts().map(n=>n.getBoundingClientRect()).reduce((a,b)=>({left:Math.min(a.left,b.left),top:Math.min(a.top,b.top),right:Math.max(a.right,b.right),bottom:Math.max(a.bottom,b.bottom)}));
  // An area inside the page's game view (data-game-view) is shown only from the view's top down: the page cuts off
  // the rows of the game area above it (browser-game-area.js), so the window stays below that edge.
  const top=Math.max(g.top,game.closest?.('[data-game-view]')?.getBoundingClientRect().top??g.top);
  // A window larger than the game area keeps its left or top edge inside.
  const range=(low,high)=>{const lo=Math.round(low*s);return[lo,Math.max(lo,Math.round(high*s))];},rx=range(g.left-box.left,g.right-box.right),ry=range(top-box.top,g.bottom-box.bottom);
  const id=e.pointerId,x0=e.clientX,y0=e.clientY,clamp=(n,[lo,hi])=>Math.max(lo,Math.min(hi,n));let dx=0,dy=0;
  const follow=m=>{if(m.pointerId!==id)return;const x=clamp(Math.round((m.clientX-x0)*s),rx),y=clamp(Math.round((m.clientY-y0)*s),ry);if(!active||x===dx&&y===dy)return;dx=x;dy=y;move(dx,dy);};
  const stop=event=>{if(!active||event.pointerId!==id)return;active=false;for(const [name,fn]of events)caption.removeEventListener(name,fn);end();};
  const events=[['pointermove',follow],['pointerup',stop],['pointercancel',stop],['lostpointercapture',stop]];
  for(const [name,fn]of events)caption.addEventListener(name,fn);caption.setPointerCapture(id);begin();
 });
}
// One step of the move loop for a native window, as DefWindowProc takes it:
// WM_MOVING with the proposed window rectangle in screen coordinates (the
// procedure may change it), the window moves to the rectangle's position,
// then WM_MOVE with the client area's new screen origin. The size is kept.
// https://learn.microsoft.com/en-us/windows/win32/winmsg/wm-moving
// https://learn.microsoft.com/en-us/windows/win32/winmsg/wm-move
export function moveBrowserNativeWindow(memory,windowHost,hwnd,send,{left,top,right,bottom}){
 const raw=memory.registerStackStorage(new Uint8Array(16)),d=new DataView(raw.buffer,raw.byteOffset,16);
 try{[left,top,right,bottom].forEach((n,i)=>d.setInt32(i*4,n,true));send(0x216,0,raw);left=d.getInt32(0,true);top=d.getInt32(4,true);}finally{memory.releaseStackStorage(raw);}
 windowHost.setWindowPos(hwnd,0,left,top,0,0,0x15);const p={x:0,y:0};windowHost.clientToScreen(hwnd,p);send(3,0,((p.y&65535)<<16)|(p.x&65535));
}
