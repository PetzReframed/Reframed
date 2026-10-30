// Browser input state in the contained application's screen coordinates.
// Cursor position remains unavailable until the browser supplies a pointer event.
export function createBrowserApplicationInputPlatform({container}){
 const document=container?.ownerDocument;if(!document?.addEventListener||typeof container.getBoundingClientRect!=='function')throw Error('Application input requires a real game container.');
 const down=new Set(),pressed=new Set();let cursor=null,disposed=false;
 const key=e=>Number.isInteger(e.keyCode)&&e.keyCode>0&&e.keyCode<256?e.keyCode:({Shift:16,Control:17,Alt:18})[e.key]??0;
 const keydown=e=>{const id=key(e);if(id){if(!down.has(id))pressed.add(id);down.add(id);}},keyup=e=>down.delete(key(e));
 const pointer=e=>{const rect=container.getBoundingClientRect(),sx=rect.width&&container.clientWidth?container.clientWidth/rect.width:1,sy=rect.height&&container.clientHeight?container.clientHeight/rect.height:1;cursor={x:Math.trunc((e.clientX-rect.left)*sx),y:Math.trunc((e.clientY-rect.top)*sy)};};
 const button=(button,active)=>{const id={0:1,1:4,2:2}[button];if(id===undefined)return;if(active){if(!down.has(id))pressed.add(id);down.add(id);}else down.delete(id);};
 const blur=()=>down.clear();
 document.addEventListener('keydown',keydown);document.addEventListener('keyup',keyup);document.addEventListener('pointermove',pointer);document.defaultView.addEventListener('blur',blur);
 const live=()=>{if(disposed)throw Error('Application input platform is disposed.');};
 function getAsyncKeyState(id){live();if(!Number.isInteger(id)||id<0||id>255)throw Error('Application input requires a virtual key byte.');const result=(down.has(id)?0x8000:0)|(pressed.has(id)?1:0);pressed.delete(id);return(result<<16)>>16;}
 function getCursorPos(output){live();if(cursor===null)return false;if(output instanceof Uint8Array){if(output.length<8)throw Error('Application cursor requires POINT storage.');const d=new DataView(output.buffer,output.byteOffset,8);d.setInt32(0,cursor.x,true);d.setInt32(4,cursor.y,true);}else{output.x=cursor.x;output.y=cursor.y;}return true;}
 function dispose(){if(disposed)return;disposed=true;document.removeEventListener('keydown',keydown);document.removeEventListener('keyup',keyup);document.removeEventListener('pointermove',pointer);document.defaultView.removeEventListener('blur',blur);down.clear();pressed.clear();}
 return{observePointer:pointer,observeButton:button,buttonDown:id=>{live();return down.has(id);},cursorPosition:()=>cursor===null?null:{...cursor},hostServices:{getAsyncKeyState,getCursorPos},dispose};
}
