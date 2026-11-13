// Browser input state in the contained application's screen coordinates.
// Cursor position remains unavailable until the browser supplies a pointer event.
export function createBrowserApplicationInputPlatform({container}){
 const document=container?.ownerDocument;if(!document?.addEventListener||typeof container.getBoundingClientRect!=='function')throw Error('Application input requires a real game container.');
 const down=new Set(),touchKeys=new Set(),pressed=new Set();let cursor=null,disposed=false,applicationPointers=new WeakMap(),pointerEpoch=0,abandonedEpoch=-1;
 const key=e=>Number.isInteger(e.keyCode)&&e.keyCode>0&&e.keyCode<256?e.keyCode:({Shift:16,Control:17,Alt:18})[e.key]??0;
 const keydown=e=>{const id=key(e);if(id){if(!down.has(id))pressed.add(id);down.add(id);}},keyup=e=>down.delete(key(e));
 // A small-screen page may magnify the main window's picture (browser-mobile-layout.js). It then publishes
 // data-view-zoom on the container: zoom, picture offset, then the window's left, top, width and height, all in
 // container pixels. A pointer inside that window is over the picture point shown there, which is what the
 // client's own mapping of the same pointer already reports.
 const pointer=e=>{const rect=container.getBoundingClientRect(),sx=rect.width&&container.clientWidth?container.clientWidth/rect.width:1,sy=rect.height&&container.clientHeight?container.clientHeight/rect.height:1;let x=(e.clientX-rect.left)*sx,y=(e.clientY-rect.top)*sy;const view=container.getAttribute?.('data-view-zoom');
  if(view){const [z,ox,oy,l,t,w,h]=view.split(' ').map(Number);if(z>1&&x>=l&&y>=t&&x<=l+w&&y<=t+h){x=l+(x-l-ox)/z;y=t+(y-t-oy)/z;}}
  cursor={x:Math.trunc(x),y:Math.trunc(y)};};
 const button=(button,active)=>{const id={0:1,1:4,2:2}[button];if(id===undefined)return;if(active){if(!down.has(id))pressed.add(id);down.add(id);}else down.delete(id);};
 const blur=()=>{down.clear();touchKeys.clear();pointerEpoch++;};
 document.addEventListener('keydown',keydown);document.addEventListener('keyup',keyup);document.addEventListener('pointermove',pointer);document.defaultView.addEventListener('blur',blur);
 const live=()=>{if(disposed)throw Error('Application input platform is disposed.');};
 function getAsyncKeyState(id){live();if(!Number.isInteger(id)||id<0||id>255)throw Error('Application input requires a virtual key byte.');const result=(down.has(id)||touchKeys.has(id)?0x8000:0)|(pressed.has(id)?1:0);pressed.delete(id);return(result<<16)>>16;}
 function setTouchArrow(id,active){live();if(id===null){touchKeys.clear();return;}if(![37,38,39,40].includes(id)||typeof active!=='boolean')throw TypeError('Touch input requires an arrow key and held state.');if(active){if(!touchKeys.has(id)&&!down.has(id))pressed.add(id);touchKeys.add(id);}else touchKeys.delete(id);}
 function getCursorPos(output){live();if(cursor===null)return false;if(output instanceof Uint8Array){if(output.length<8)throw Error('Application cursor requires POINT storage.');const d=new DataView(output.buffer,output.byteOffset,8);d.setInt32(0,cursor.x,true);d.setInt32(4,cursor.y,true);}else{output.x=cursor.x;output.y=cursor.y;}return true;}
 // Accepted application messages carry client coordinates. Keep each transition until
 // an ordinary native input update samples it; presentation frames never drain this FIFO.
 const emptyPointer=()=>({left:0,right:0,doubleLeft:0,doubleRight:0,point:null});
 // A press the phone page took for its two-finger view (cancelApplicationPointers(true), browser-mobile-layout.js)
 // ends with this sample when the game had already seen the button down: the game lets that press come up without
 // acting on what lies under the finger (native-application-update.js). Other cancellations keep their plain release.
 const abandonedPointer=()=>({...emptyPointer(),abandoned:true});
 const copyPointer=value=>({...value,point:value.point===null?null:{...value.point}});
 function pointerState(app,create){
  let state=applicationPointers.get(app);
  if(state&&state.epoch!==pointerEpoch){state.queue=pointerEpoch===abandonedEpoch&&(state.sample.left||state.sample.right)?[abandonedPointer()]:[];state.sample=emptyPointer();state.epoch=pointerEpoch;}
  if(!state&&create){state={queue:[],sample:emptyPointer(),epoch:pointerEpoch};applicationPointers.set(app,state);}return state;
 }
 function recordApplicationPointer(app,message,lParam){live();
  if(![513,514,515,516,517,518].includes(message))return;
  const state=pointerState(app,true);
  state.queue.push({left:Number(app.flag2c)&255,right:Number(app.flag2d)&255,doubleLeft:Number(message===515),doubleRight:Number(message===518),point:{x:(lParam<<16)>>16,y:lParam>>16}});
 }
 function cancelApplicationPointers(abandoned=false){live();pointerEpoch++;if(abandoned)abandonedEpoch=pointerEpoch;}
 // The game's own cancellations (WM_CANCELMODE and the rest, native-application-messages.js) keep an abandoned release still due.
 function cancelApplicationPointer(app){live();const state=pointerState(app,true);state.queue=state.queue.some(p=>p.abandoned)?[abandonedPointer()]:[];state.sample=emptyPointer();}
 function sampleApplicationPointer(app,advance,active){live();
  if(!active){const state=pointerState(app,true);state.queue=[];state.sample=emptyPointer();return null;}
  const state=pointerState(app,false);if(!state)return null;
  if(advance)state.sample=state.queue.length?state.queue.shift():{left:state.sample.left,right:state.sample.right,doubleLeft:0,doubleRight:0,point:null};
  return copyPointer(state.sample);
 }
 function dispose(){if(disposed)return;disposed=true;document.removeEventListener('keydown',keydown);document.removeEventListener('keyup',keyup);document.removeEventListener('pointermove',pointer);document.defaultView.removeEventListener('blur',blur);down.clear();touchKeys.clear();pressed.clear();applicationPointers=new WeakMap();}
 return{setTouchArrow,recordApplicationPointer,sampleApplicationPointer,cancelApplicationPointer,cancelApplicationPointers,observePointer:pointer,observeButton:button,buttonDown:id=>{live();return down.has(id);},cursorPosition:()=>cursor===null?null:{...cursor},hostServices:{getAsyncKeyState,getCursorPos},dispose};
}
