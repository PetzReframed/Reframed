import {createUiAvailability} from './ui-availability.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
// Copies original WNDCLASS before native scratch expires. Window handles own
// actual contained DOM, placement and message records. Main-window chrome is
// browser-owned; client geometry uses its real caption/menu/border insets.
// With a presenter, native drawing targets an unattached backing canvas and
// the presenter shows it on the client canvas at the next animation frame.
export function createBrowserApplicationWindowPlatform(memory,{container,windowPlatform,messagePlatform,viewport,resolveProcedure,menuPlatform,surface,getSystemColor,clientInput,presenter=null,uiConfiguration={}}={}){
 const fail=detail=>{throw Error(`Browser application window adapter requires ${detail}.`);};
 if(!memory?.bytes||!container?.ownerDocument?.createElement||typeof container.appendChild!=='function'||!windowPlatform?.bindWindow||!messagePlatform?.createWindow||typeof viewport!=='function'||typeof resolveProcedure!=='function')fail('shared memory, DOM game container, window/message owners, viewport and procedure resolver');
 const policy=createUiAvailability(uiConfiguration);
 const classes=new Map(),windows=new Map(),paints=new Map();let nextAtom=1;
 const nil=x=>x===null||x===0,sync=(f,...a)=>{const r=f(...a);if(r?.then)fail('synchronous window procedure');return r;};
 function string(value){if(typeof value==='string')return value;if(nativeRuntimeMemoryFor(value)!==memory)fail('shared ANSI string');const bytes=memory.bytes(value),end=bytes.indexOf(0);if(end<0)fail('terminated ANSI string');return String.fromCharCode(...bytes.subarray(0,end));}
 function registerClassA(row){
  if(nativeRuntimeMemoryFor(row)!==memory)fail('shared40-byte WNDCLASS');const name=string(row.field24),instance=row.field10;
  if(row.field0!==11||row.field8!==0||row.fieldc!==0||row.field1c!==16||!nil(row.field20)||nil(instance))fail('original application class with no extra bytes or class menu');
  let owner=classes.get(instance);if(owner?.has(name))return 0;const procedure=sync(resolveProcedure,row.field4);if(typeof procedure!=='function')fail('resolved original WndProc');
  if(!owner){owner=new Map();classes.set(instance,owner);}const atom=nextAtom++,nameBytes=memory.registerStaticStorage(Uint8Array.from(name+'\0',c=>c.charCodeAt(0)));
  owner.set(name,{atom,name,nameBytes,instance,procedure,icon:row.field14,cursor:row.field18,background:row.field1c,style:row.field0});return atom;
 }
 function unregisterClassA(className,instance){
  const owner=classes.get(instance),name=string(className),registered=owner?.get(name);if(!registered)return false;
  if([...windows.values()].some(w=>w.registered===registered))return false;
  owner.delete(name);if(owner.size===0)classes.delete(instance);return true;
 }
 function send(hwnd,msg,wp,lp){const w=windows.get(hwnd);if(!w)fail('live destination window');if(msg===5&&w.canvas&&wp!==1){const width=lp&65535,height=(lp>>>16)&65535;if(width>0&&height>0){if(w.canvas.width!==width)w.canvas.width=width;if(w.canvas.height!==height)w.canvas.height=height;presenter?.invalidate(w.canvas);}}return sync(w.registered.procedure,hwnd,msg,wp,lp);}
 function retire(hwnd){const w=windows.get(hwnd);if(!w)return;clientInput?.unbindWindow(hwnd);if(w.canvas){surface.unbindWindow(hwnd);presenter?.unbind(w.canvas);}windowPlatform.unbindWindow(hwnd);messagePlatform.destroyWindow(hwnd);w.menu?.dispose();w.element.remove();windows.delete(hwnd);}
 function destroyWindow(hwnd){const w=windows.get(hwnd);if(!w||w.destroying)return false;if([...paints.values()].some(p=>p.hwnd===hwnd))fail('destruction after paint ends');w.destroying=true;send(hwnd,2,0,0);if(windows.has(hwnd))send(hwnd,0x82,0,0);retire(hwnd);return true;}
 function createWindowExA(exStyle,className,title,style,x,y,width,height,parent,menu,instance,param){
  const name=string(className),registered=classes.get(instance)?.get(name);if(!registered)return null;const main=(style>>>0)===0x02cf0000;
  if(exStyle!==0||(!main&&(style>>>0)!==0x80000000)||!nil(parent)||(!main&&!nil(menu))||![x,y,width,height].every(Number.isInteger)||width<=0||height<=0)fail('original hidden popup or main window creation');if(main&&(!menuPlatform?.attachMenu||nil(menu)))fail('actual imported main menu owner');
  title=string(title);const element=container.ownerDocument.createElement('div');element.setAttribute('aria-hidden','true');element.dataset.nativeWindowClass=name;
  let hwnd;hwnd=messagePlatform.createWindow(event=>send(hwnd,event.message,event.wParam,event.lParam));
  const w={registered,element,destroying:false,title,userData:0,main,client:element,insets:main?{left:2,top:48,right:2,bottom:2}:{left:0,top:0,right:0,bottom:0}};windows.set(hwnd,w);container.appendChild(element);
  if(main){const doc=container.ownerDocument,titlebar=doc.createElement('div'),caption=doc.createElement('span'),bar=doc.createElement('div'),client=doc.createElement('div');Object.assign(element.style,{boxSizing:'border-box',border:'2px solid ButtonShadow',background:'ButtonFace',overflow:'hidden'});Object.assign(titlebar.style,{height:'24px',display:'flex',alignItems:'center',background:'ActiveCaption',color:'CaptionText',font:'12px Tahoma, sans-serif'});caption.textContent=title;caption.style.flex='1';titlebar.appendChild(caption);w.caption=caption;
   for(const [label,command]of[['Minimize',0xf020],['Maximize',0xf030],['Close',0xf060]]){const button=doc.createElement('button');button.type='button';button.setAttribute('aria-label',label);policy.apply(button,'window.'+label.toLowerCase());button.textContent=label==='Minimize'?'_':label==='Maximize'?'[]':'x';Object.assign(button.style,{height:'22px',width:'24px',padding:'0'});button.addEventListener('click',()=>{if(policy.allowed('window.'+label.toLowerCase()))send(hwnd,0x112,command,0);});titlebar.appendChild(button);}element.appendChild(titlebar);element.appendChild(bar);w.menu=menuPlatform.attachMenu(menu,bar,hwnd);Object.assign(client.style,{position:'absolute',left:'0px',right:'0px',top:'46px',bottom:'0px',overflow:'hidden'});element.appendChild(client);w.client=client;
  }
  const maximizeRectangle=main?v=>{const raw=memory.registerStackStorage(new Uint8Array(40)),d=new DataView(raw.buffer,raw.byteOffset,40);for(const [offset,value]of[[8,v.right-v.left],[12,v.bottom-v.top],[16,v.left],[20,v.top],[32,v.right-v.left],[36,v.bottom-v.top]])d.setInt32(offset,value,true);try{send(hwnd,36,0,raw);const left=d.getInt32(16,true),top=d.getInt32(20,true),result={left,top,right:left+d.getInt32(8,true),bottom:top+d.getInt32(12,true)};memory.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(raw);throw error;}}:undefined;
  windowPlatform.bindWindow(hwnd,{maximizeRectangle,resized:(kind,width,height)=>send(hwnd,5,kind,((height&65535)<<16)|(width&65535)),element,rect:{left:x,top:y,right:x+width,bottom:y+height},viewport,repaint:()=>send(hwnd,15,0,0),visible:false,clientInsets:()=>w.insets});
  if(surface){if(typeof surface.bindWindow!=='function'||typeof surface.unbindWindow!=='function')fail('owned window surface');const visible=container.ownerDocument.createElement('canvas'),canvas=presenter?container.ownerDocument.createElement('canvas'):visible;canvas.width=Math.max(1,width-w.insets.left-w.insets.right);canvas.height=Math.max(1,height-w.insets.top-w.insets.bottom);Object.assign(visible.style,{display:'block',width:'100%',height:'100%',cursor:'inherit'});w.client.appendChild(visible);surface.bindWindow(hwnd,canvas);w.canvas=canvas;presenter?.bind(canvas,visible);}
  if(main)clientInput?.bindWindow(hwnd,{client:w.client,classStyle:registered.style});
  const raw=memory.registerStackStorage(new Uint8Array(64+title.length+1)),d=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),text=memory.bytes(raw,64,title.length+1);text.set(Uint8Array.from(title,c=>c.charCodeAt(0)));
  for(const [at,p]of [[0,param],[4,instance],[8,menu],[12,parent],[36,text],[40,registered.nameBytes]])memory.writePointer(raw,at,p);
  for(const [at,n]of [[16,height],[20,width],[24,y],[28,x],[32,style],[44,exStyle],[48,x],[52,y],[56,x+width],[60,y+height]])d.setInt32(at,n,true);
  function complete(result){memory.releaseStackStorage(raw);return result;}
  try{
   if(main){const limits=memory.registerStackStorage(new Uint8Array(40)),view=new DataView(limits.buffer,limits.byteOffset,40),v=viewport();view.setInt32(8,v.right-v.left,true);view.setInt32(12,v.bottom-v.top,true);view.setInt32(32,v.right-v.left,true);view.setInt32(36,v.bottom-v.top,true);try{send(hwnd,36,0,limits);memory.releaseStackStorage(limits);}catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(limits);throw error;}if(!windows.has(hwnd))return complete(null);}
   if(!send(hwnd,0x81,0,raw)){if(windows.has(hwnd)){send(hwnd,0x82,0,0);retire(hwnd);}return complete(null);}
   if(!windows.has(hwnd))return complete(null);send(hwnd,0x83,0,memory.bytes(raw,48,16));if(!windows.has(hwnd))return complete(null);
   if(send(hwnd,1,0,raw)===-1){destroyWindow(hwnd);return complete(null);}if(!windows.has(hwnd))return complete(null);
   const clientWidth=(width-w.insets.left-w.insets.right)|0,clientHeight=(height-w.insets.top-w.insets.bottom)|0;send(hwnd,5,0,((clientHeight&65535)<<16)|(clientWidth&65535));if(!windows.has(hwnd))return complete(null);send(hwnd,3,0,(((y+w.insets.top)&65535)<<16)|((x+w.insets.left)&65535));return complete(windows.has(hwnd)?hwnd:null);
  }catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(raw);throw error;}
 }
 function defWindowProcA(hwnd,message,wParam,lParam){
  const w=windows.get(hwnd);if(!w)fail('live default-procedure owner');if(message===0x81)return 1;
  if(message===0x83){if(wParam!==0)fail('initial NCCALCSIZE RECT');const b=memory.bytes(lParam,0,16),d=new DataView(b.buffer,b.byteOffset,16);for(const [i,amount]of [[0,w.insets.left],[1,w.insets.top],[2,-w.insets.right],[3,-w.insets.bottom]])d.setInt32(i*4,d.getInt32(i*4,true)+amount,true);return 0;}
  if(message===20){if(!w.canvas||w.registered.background!==16||typeof getSystemColor!=='function')fail('class system background and window surface');const raw=memory.registerStackStorage(new Uint8Array(16));windowPlatform.hostServices.getClientRect(hwnd,raw);const brush=surface.hostServices.createSolidBrush(getSystemColor(15));try{surface.hostServices.fillRect(wParam,raw,brush);}finally{surface.hostServices.deleteObject(brush);memory.releaseStackStorage(raw);}return 1;}
  if(message===12){w.title=string(lParam);if(w.caption)w.caption.textContent=w.title;w.element.setAttribute('aria-label',w.title);return 1;}
  if(message===0x112){const command=wParam&0xfff0;if(command===0xf060){send(hwnd,16,0,0);return 0;}if(![0xf020,0xf030,0xf120].includes(command))fail('implemented system command');const show=command===0xf020?2:command===0xf030?3:9;windowPlatform.hostServices.showWindow(hwnd,show);return 0;}
  // WM_INITMENUPOPUP notification is already handled by native4045c0.
  // WM_SYSKEYDOWN/UP (Alt, F10): Windows' keyboard menu mode and Alt+F4 close
  // are not modeled; the page menu bar owns menus.
  if([1,2,3,5,0x82,0x104,0x105,0x117,0x200,0x215].includes(message))return 0;fail(`recovered default handling for message ${message}`);
 }
 function beginPaint(hwnd,raw){
  const w=windows.get(hwnd);if(!w?.canvas||!surface?.hostServices?.getDC||nativeRuntimeMemoryFor(raw)!==memory||memory.bytes(raw).length<64||paints.has(memory.token(raw)))fail('live window surface and distinct shared PAINTSTRUCT');
  const dc=surface.hostServices.getDC(hwnd);memory.bytes(raw,0,64).fill(0);memory.writePointer(raw,0,dc);windowPlatform.hostServices.getClientRect(hwnd,memory.bytes(raw,8,16));paints.set(memory.token(raw),{hwnd,dc});send(hwnd,20,dc,0);return dc;
 }
 function endPaint(hwnd,raw){const paint=paints.get(memory.token(raw));if(!paint||paint.hwnd!==hwnd)fail('matching paint owner');surface.hostServices.releaseDC(hwnd,paint.dc);paints.delete(memory.token(raw));return true;}
 function systemParametersInfoA(action,parameter,output,flags){if(action!==48||parameter!==0||flags!==0)fail('SPI_GETWORKAREA');const owner=nativeRuntimeMemoryFor(output);if(owner&&owner!==memory)fail('shared RECT owner');const r=sync(viewport),b=owner?memory.bytes(output,0,16):output;if(!(b instanceof Uint8Array)||b.length<16)fail('bounded RECT output');const values=['left','top','right','bottom'].map(key=>r[key]);if(values.some(n=>!Number.isInteger(n)||n<-2147483648||n>2147483647)||values[2]<=values[0]||values[3]<=values[1])fail('positive signed work area');const d=new DataView(b.buffer,b.byteOffset,16);values.forEach((value,i)=>d.setInt32(i*4,value,true));return true;}
 function setWindowLongA(hwnd,index,value){const w=windows.get(hwnd);if(!w)return 0;if(index!==-21||!Number.isInteger(value))fail('GWL_USERDATA DWORD');const old=w.userData;w.userData=value|0;return old;}
 function setWindowTextA(hwnd,text){if(!windows.has(hwnd))return false;return Boolean(send(hwnd,12,0,text));}
 function getSystemMetrics(index){const value={4:24,15:22,32:2,33:2}[index];if(value===undefined)fail('implemented contained-window metric');return value;}
 return{hostServices:{beginPaint,endPaint,getSystemMetrics,registerClassA,unregisterClassA,createWindowExA,destroyWindow,defWindowProcA,setWindowLongA,setWindowTextA,systemParametersInfoA,getForegroundWindow:()=>{const active=container.ownerDocument.activeElement;for(const [hwnd,w]of windows)if(w.element===active||w.element.contains?.(active))return hwnd;return null;},isWindow:hwnd=>windows.has(hwnd)},sendMessage:send,windowElement:hwnd=>windows.get(hwnd)?.element??null,clientElement:hwnd=>windows.get(hwnd)?.client??null,canvas:hwnd=>windows.get(hwnd)?.canvas??null,diagnostics:()=>({classes:[...classes.values()].reduce((n,v)=>n+v.size,0),windows:windows.size})};
}
