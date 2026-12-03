import {createNativeApplicationCommands} from '../../web/petz/native-application-commands.js';
import {createNativeApplicationMessages} from '../../web/petz/native-application-messages.js';
import test from 'node:test';import assert from 'node:assert/strict';import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';import {createBrowserWindowPlatform} from '../../web/petz/browser-window-platform.js';import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';import {createBrowserApplicationWindowPlatform} from '../../web/petz/browser-application-window-platform.js';import {createNativeApplicationHiddenWindow,NATIVE_APPLICATION_WINDOW_PROC,NATIVE_APPLICATION_WINDOW_CLASS} from '../../web/petz/native-application-hidden-window.js';import {createNativeApplicationStorage} from '../../web/petz/native-application-construction.js';
function setup(proc,surface,getSystemColor,uiConfiguration={},optionStorage=null,foregroundWindowIndex){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),children=[],container={ownerDocument:{defaultView:{CSSStyleSheet:class{replaceSync(){}}},adoptedStyleSheets:[],createElement:()=>({style:{},dataset:{},attributes:{},children:[],setAttribute(key,value){this.attributes[key]=value;},addEventListener(type,fn){(this.listeners??={})[type]=fn;},appendChild(node){this.children.push(node);},focus(){},hasAttribute(){return false;},contains(){return false;},remove(){children.splice(children.indexOf(this),1);}})},appendChild(e){if(!children.includes(e))children.push(e);e.parentElement=container;}},message=createBrowserMessagePlatform(heap,{getCursorPosition:()=>({x:0,y:0})}),window=createBrowserWindowPlatform(heap),module={},shell={field518:module},events=[];let platform;platform=createBrowserApplicationWindowPlatform(heap,{container,foregroundWindowIndex,surface,getSystemColor,uiConfiguration,optionStorage,menuPlatform:{attachMenu:()=>({dispose(){}})},windowPlatform:window,messagePlatform:message,viewport:()=>({left:0,top:0,right:800,bottom:600}),resolveProcedure:p=>{assert.equal(p,NATIVE_APPLICATION_WINDOW_PROC);return(...a)=>{events.push(a);return proc?proc(platform,...a):platform.hostServices.defWindowProcA(...a);};}});const world={...platform.hostServices,getShlGlobals:()=>shell,loadIconA:()=>null,loadCursorA:()=>null},app=createNativeApplicationStorage(heap.registerStaticStorage(new Uint8Array(0x48)));return{heap,children,container,message,window,platform,module,world,app,events};}
test('worker foreground indices resolve against the current window order after teardown',()=>{
 let selected;
 const f=setup(undefined,undefined,undefined,{},null,elements=>elements.indexOf(selected));
 createNativeApplicationHiddenWindow(f.world).initialize(f.app);
 const next=f.world.createWindowExA(0,NATIVE_APPLICATION_WINDOW_CLASS,'inner',0x80000000,1,2,3,4,null,null,f.module,null);
 selected=f.platform.windowElement(next);
 assert.equal(f.world.getForegroundWindow(),next);
 f.world.destroyWindow(f.app.field3c);
 assert.equal(f.world.getForegroundWindow(),next);
 f.world.destroyWindow(next);
 assert.equal(f.world.getForegroundWindow(),null);
 f.message.dispose();
});
test('Family Tree scrolling captures only surviving pixels and preserves the exposed strip',()=>{
 const f=setup(undefined,{bindWindow(){},unbindWindow(){}}),doc=f.container.ownerDocument;
 const create=doc.createElement;
 doc.createElement=()=>Object.assign(create(),{ownerDocument:doc,removeEventListener(){}});
 const queued=[];doc.defaultView.setTimeout=fn=>queued.push(fn);
 createNativeApplicationHiddenWindow(f.world).initialize(f.app);
 const tree=f.world.createWindowExA(0,NATIVE_APPLICATION_WINDOW_CLASS,'Family Tree',0xff0000,0,0,34,51,null,null,f.module,null);
 const canvas=f.platform.canvas(tree),{width,height}=canvas;
 assert.deepEqual([width,height],[10,8]);
 const clip=f.heap.registerStaticStorage(new Uint8Array(16));new Int32Array(clip.buffer,clip.byteOffset,4).set([1,1,9,7]);
 const original=Uint32Array.from({length:width*height},(_,i)=>0xff000000+i);
 for(const [dx,dy] of [[6,0],[-6,0],[0,4],[0,-4],[-2,3],[8,0]]){
  const pixels=original.slice(),expected=original.slice(),reads=[];
  for(let y=1;y<7;y++)for(let x=1;x<9;x++){
   const sx=x-dx,sy=y-dy;
   if(sx>=1&&sx<9&&sy>=1&&sy<7)expected[y*width+x]=original[sy*width+sx];
  }
  canvas.getContext=()=>({
   getImageData(x,y,w,h){
    reads.push([x,y,w,h]);
    return {w,h,words:Uint32Array.from({length:w*h},(_,i)=>pixels[(y+Math.floor(i/w))*width+x+i%w])};
   },
   putImageData({words,w,h},x,y){for(let row=0;row<h;row++)pixels.set(words.subarray(row*w,(row+1)*w),(y+row)*width+x);}
  });
  assert.equal(f.world.scrollWindowEx(tree,dx,dy,null,clip,null,null,2),2);
  assert.deepEqual(reads,dx===8?[]:[[1+Math.max(0,-dx),1+Math.max(0,-dy),8-Math.abs(dx),6-Math.abs(dy)]]);
  assert.deepEqual(pixels,expected);
 }
 assert.equal(queued.length,1);f.world.destroyWindow(tree);f.world.destroyWindow(f.app.field3c);f.message.dispose();
});
test('original hidden initializer copies class before stack release and creates actual message/DOM owner',()=>{const f=setup();createNativeApplicationHiddenWindow(f.world).initialize(f.app);assert.ok(f.app.field3c);assert.deepEqual(f.events.map(e=>e[1]),[0x81,0x83,1,5,3]);assert.equal(f.events[3][3],(80<<16)|80);assert.equal(f.events[4][3],(-100&65535)<<16|(-100&65535));assert.equal(f.children.length,1);assert.equal(f.children[0].style.display,'none');assert.equal(f.children[0].style.width,'80px');assert.equal(f.platform.hostServices.isWindow(f.app.field3c),true);assert.equal(f.message.diagnostics().windows,1);assert.equal(f.heap.stackDiagnostics().frames,0);assert.throws(()=>f.heap.bytes(f.events[0][3]),/live|released|stack|freed/);f.platform.hostServices.destroyWindow(f.app.field3c);assert.deepEqual(f.events.slice(-2).map(e=>e[1]),[2,0x82]);assert.equal(f.children.length,0);assert.equal(f.message.diagnostics().windows,0);f.message.dispose();});
test('NCCREATE and CREATE failure deliver native teardown sequence and return NULL with no owned window',()=>{for(const failed of[0x81,1]){const f=setup((p,h,m,w,l)=>m===failed?(m===0x81?0:-1):p.hostServices.defWindowProcA(h,m,w,l));createNativeApplicationHiddenWindow(f.world).initialize(f.app);assert.equal(f.app.field3c,null);assert.deepEqual(f.events.map(e=>e[1]),failed===0x81?[0x81,0x82]:[0x81,0x83,1,2,0x82]);assert.equal(f.children.length,0);assert.equal(f.message.diagnostics().windows,0);assert.equal(f.heap.stackDiagnostics().frames,0);f.message.dispose();}});
test('nested creation retains independent CREATESTRUCT and parent window until synchronous return',()=>{let nested=false,nestedHandle;const f=setup((p,h,m,w,l)=>{if(m===1&&!nested){nested=true;const before=Array.from(f.heap.bytes(l,0,48));nestedHandle=p.hostServices.createWindowExA(0,NATIVE_APPLICATION_WINDOW_CLASS,'inner',0x80000000,1,2,3,4,null,null,f.module,null);assert.deepEqual(Array.from(f.heap.bytes(l,0,48)),before);assert.equal(f.heap.stackDiagnostics().frames,2);}return p.hostServices.defWindowProcA(h,m,w,l);});createNativeApplicationHiddenWindow(f.world).initialize(f.app);assert.notEqual(nestedHandle,f.app.field3c);assert.equal(f.children.length,2);assert.equal(f.heap.stackDiagnostics().frames,0);f.platform.hostServices.destroyWindow(nestedHandle);f.platform.hostServices.destroyWindow(f.app.field3c);f.message.dispose();});
test('destroy during WM_CREATE suppresses later size/move and leaves caller NULL',()=>{const f=setup((p,h,m,w,l)=>{if(m===1){assert.equal(p.hostServices.destroyWindow(h),true);return 0;}return p.hostServices.defWindowProcA(h,m,w,l);});createNativeApplicationHiddenWindow(f.world).initialize(f.app);assert.equal(f.app.field3c,null);assert.deepEqual(f.events.map(e=>e[1]),[0x81,0x83,1,2,0x82]);assert.equal(f.children.length,0);f.message.dispose();});
test('class registration persists while duplicate native registration still creates another owned window',()=>{const f=setup();createNativeApplicationHiddenWindow(f.world).initialize(f.app);const first=f.app.field3c;createNativeApplicationHiddenWindow(f.world).initialize(f.app);assert.notEqual(f.app.field3c,first);assert.deepEqual(f.platform.diagnostics(),{classes:1,windows:2});assert.equal(f.platform.hostServices.createWindowExA(0,'missing','x',0x80000000,0,0,1,1,null,null,f.module,null),null);f.platform.hostServices.destroyWindow(first);f.platform.hostServices.destroyWindow(f.app.field3c);f.message.dispose();});

test('SPI_GETWORKAREA writes Shell caller scratch and preserves bytes beyond RECT',()=>{const f=setup(),raw=new Uint8Array(24).fill(165);assert.equal(f.platform.hostServices.systemParametersInfoA(48,0,raw,0),true);assert.deepEqual([...new Int32Array(raw.buffer,0,4)],[0,0,800,600]);assert.ok(raw.subarray(16).every(n=>n===165));assert.throws(()=>f.platform.hostServices.systemParametersInfoA(48,0,new Uint8Array(15),0),/RECT/);f.message.dispose();});

test('foreground query follows actual focused owned element and drops destroyed owners',()=>{const f=setup();createNativeApplicationHiddenWindow(f.world).initialize(f.app);const h=f.app.field3c,element=f.children[0];assert.equal(f.platform.hostServices.getForegroundWindow(),null);f.container.ownerDocument.activeElement=element;assert.equal(f.platform.hostServices.getForegroundWindow(),h);const child={};element.contains=e=>e===child;f.container.ownerDocument.activeElement=child;assert.equal(f.platform.hostServices.getForegroundWindow(),h);f.platform.hostServices.destroyWindow(h);assert.equal(f.platform.hostServices.getForegroundWindow(),null);f.message.dispose();});

test('Area metrics report actual contained caption, menu and frame geometry',()=>{const f=setup();assert.deepEqual([4,15,32,33].map(i=>f.platform.hostServices.getSystemMetrics(i)),[24,22,2,2]);assert.throws(()=>f.platform.hostServices.getSystemMetrics(99),/metric/);f.message.dispose();});

test('system restore sends WM_SIZE for the actual restored maximized or normal owner',()=>{
 const f=setup();createNativeApplicationHiddenWindow(f.world).initialize(f.app);const hwnd=f.app.field3c;
 for(const command of [0xf030,0xf020,0xf120,0xf120])f.platform.sendMessage(hwnd,0x112,command,0);
 assert.deepEqual(f.events.filter(e=>e[1]===5).slice(-4).map(e=>e.slice(2)),[[2,(600<<16)|800],[1,0],[2,(600<<16)|800],[0,(80<<16)|80]]);
 f.platform.hostServices.destroyWindow(hwnd);f.message.dispose();
});

test('main owner paint leases its surface DC, bounds PAINTSTRUCT and rejects wrong ownership',()=>{
 const bindings=new Map(),leases=new Map(),released=[];const surface={bindWindow:(h,c)=>bindings.set(h,c),unbindWindow:h=>bindings.delete(h),hostServices:{getDC:h=>{assert.ok(bindings.has(h));const dc={owner:h};leases.set(dc,h);return dc;},releaseDC:(h,dc)=>{assert.equal(leases.get(dc),h);leases.delete(dc);released.push(dc);return true;}}};
 const f=setup((p,h,m,w,l)=>m===20?1:p.hostServices.defWindowProcA(h,m,w,l),surface);createNativeApplicationHiddenWindow(f.world).initialize(f.app);const hwnd=f.app.field3c,raw=f.heap.registerStackStorage(new Uint8Array(72).fill(165));
 const dc=f.platform.hostServices.beginPaint(hwnd,raw);assert.equal(f.heap.readPointer(raw,0),dc);assert.deepEqual([...new Int32Array(f.heap.bytes(raw,8,16).buffer,f.heap.bytes(raw,8,16).byteOffset,4)],[0,0,80,80]);assert.ok(f.heap.bytes(raw,64,8).every(n=>n===165));assert.deepEqual(f.events.at(-1),[hwnd,20,dc,0]);assert.throws(()=>f.platform.hostServices.beginPaint(hwnd,raw),/PAINTSTRUCT/);assert.throws(()=>f.platform.hostServices.endPaint({},raw),/matching/);assert.throws(()=>f.platform.hostServices.destroyWindow(hwnd),/paint ends/);assert.equal(f.platform.hostServices.endPaint(hwnd,f.heap.bytes(raw,0,64)),true);assert.deepEqual(released,[dc]);assert.equal(leases.size,0);assert.throws(()=>f.platform.hostServices.endPaint(hwnd,raw),/matching/);f.heap.releaseStackStorage(raw);f.platform.hostServices.destroyWindow(hwnd);f.message.dispose();
});

test('default erase uses the registered class ButtonFace color and releases temporary brush',()=>{
 const calls=[],surface={bindWindow(){},unbindWindow(){},hostServices:{createSolidBrush:c=>{calls.push(['color',c]);return {c};},fillRect:(dc,raw,b)=>{calls.push(['fill',dc,[...new Int32Array(raw.buffer,raw.byteOffset,4)],b.c]);return 1;},deleteObject:b=>calls.push(['delete',b.c])}};const f=setup(undefined,surface,i=>{assert.equal(i,15);return 0x123456;});createNativeApplicationHiddenWindow(f.world).initialize(f.app);const dc={};assert.equal(f.platform.hostServices.defWindowProcA(f.app.field3c,20,dc,0),1);assert.deepEqual(calls,[['color',0x123456],['fill',dc,[0,0,80,80],0x123456],['delete',0x123456]]);assert.equal(f.heap.stackDiagnostics().frames,0);f.platform.hostServices.destroyWindow(f.app.field3c);f.message.dispose();
});


test('UnregisterClass retains live window classes and removes only the matching empty module owner',()=>{
 const f=setup(),name='Petz 5 Shell Window Class by PF.Magic';createNativeApplicationHiddenWindow(f.world).initialize(f.app);const first=f.app.field3c;createNativeApplicationHiddenWindow(f.world).initialize(f.app);const second=f.app.field3c;
 assert.equal(f.world.unregisterClassA(name,f.module),false);assert.equal(f.world.unregisterClassA(name,{}),false);
 f.world.destroyWindow(first);assert.equal(f.world.unregisterClassA(name,f.module),false);f.world.destroyWindow(second);
 assert.equal(f.world.unregisterClassA(name,f.module),true);assert.deepEqual(f.platform.diagnostics(),{classes:0,windows:0});assert.equal(f.world.unregisterClassA(name,f.module),false);
 assert.equal(f.world.createWindowExA(0,name,'x',0x80000000,0,0,80,80,null,null,f.module,null),null);f.message.dispose();
});

test('default WM_INITMENUPOPUP acknowledges zero without consuming menu ownership or changing window state',()=>{const f=setup();createNativeApplicationHiddenWindow(f.world).initialize(f.app);const hwnd=f.app.field3c,menu={},before=f.platform.diagnostics(),messages=f.events.length;for(const flags of[0,1,0x10000])assert.equal(f.platform.hostServices.defWindowProcA(hwnd,0x117,menu,flags),0);assert.deepEqual(f.platform.diagnostics(),before);assert.equal(f.events.length,messages);assert.throws(()=>f.platform.hostServices.defWindowProcA({},0x117,menu,0),/live default/);f.platform.hostServices.destroyWindow(hwnd);f.message.dispose();});
test('default WM_SYSKEYDOWN/WM_SYSKEYUP (Alt, F10, Alt+Print Screen) acknowledge zero without stopping the window',()=>{const f=setup();createNativeApplicationHiddenWindow(f.world).initialize(f.app);const hwnd=f.app.field3c,before=f.platform.diagnostics(),messages=f.events.length;for(const [m,w,l]of[[0x104,0x12,0x20380001],[0x105,0x12,0xc0380001|0],[0x104,0x79,0x440001],[0x105,0x2c,0xe0540001|0]])assert.equal(f.platform.hostServices.defWindowProcA(hwnd,m,w,l),0);assert.deepEqual(f.platform.diagnostics(),before);assert.equal(f.events.length,messages);f.platform.hostServices.destroyWindow(hwnd);f.message.dispose();});
test('default WM_MOUSEWHEEL acknowledges zero: a top-level window has no parent to pass it to',()=>{const f=setup();createNativeApplicationHiddenWindow(f.world).initialize(f.app);const hwnd=f.app.field3c,messages=f.events.length;assert.equal(f.platform.hostServices.defWindowProcA(hwnd,0x20a,0xff880000|0,(40<<16)|30),0);assert.equal(f.events.length,messages);f.platform.hostServices.destroyWindow(hwnd);f.message.dispose();});

test('middle-button clicks pass through native dispatch without crashing or changing held buttons; later commands still run',()=>{
 let dispatch=null;
 const f=setup((p,...args)=>dispatch?dispatch(f.app,...args):p.hostServices.defWindowProcA(...args));
 createNativeApplicationHiddenWindow(f.world).initialize(f.app);
 const hwnd=f.app.field3c,commands=[],filtered=[],before=f.platform.diagnostics();
 Object.assign(f.world.getShlGlobals(),{field550:null,flag554:0});
 Object.assign(f.world,{
  global66a810:{},getNativeApplicationMessageStackBytes:n=>new Uint8Array(n),
  nativeApplicationMessage4ce4b0(_owner,_hwnd,message){filtered.push(message);return 0;},
  nativeApplicationMessage4046b0(_app,_hwnd,command){commands.push(command);return 1;},
 });
 dispatch=createNativeApplicationMessages(f.world).dispatch;
 try{
  for(const [left,right]of[[0,0],[1,0],[0,1],[1,1]]){
   f.app.flag2c=left;f.app.flag2d=right;
   for(const [message,buttons]of[[0x207,16],[0x208,0],[0x209,16],[0x208,0]]){
    assert.equal(f.platform.sendMessage(hwnd,message,buttons|left|(right<<1),(312<<16)|624),0);
    assert.deepEqual([f.app.flag2c,f.app.flag2d,f.app.flag2e,f.app.flag2f],[left,right,0,0]);
    assert.equal(f.heap.stackDiagnostics().frames,0);
   }
  }
  assert.deepEqual(filtered,[0x207,0x208,0x209,0x208,0x207,0x208,0x209,0x208,0x207,0x208,0x209,0x208,0x207,0x208,0x209,0x208]);
  assert.equal(f.platform.sendMessage(hwnd,0x111,3130,0),0);
  assert.deepEqual(commands,[3130]);assert.deepEqual(f.platform.diagnostics(),before);
  assert.throws(()=>f.platform.hostServices.defWindowProcA({},0x207,0,0),/live default/);
  assert.throws(()=>f.platform.hostServices.defWindowProcA(hwnd,0x7fff,0,0),/recovered default handling/);
 }finally{dispatch=null;f.platform.hostServices.destroyWindow(hwnd);f.message.dispose();}
});

test('the menu gear restores the stored room preference after each Desktop visit',()=>{
 const memory=new Map(),optionStorage={getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value)};
 for(const expectedInitial of [true,false]){
  const f=setup((platform,hwnd,message,wParam,lParam)=>message===36?0:
   platform.hostServices.defWindowProcA(hwnd,message,wParam,lParam),undefined,undefined,{},optionStorage);
  createNativeApplicationHiddenWindow(f.world).initialize(f.app);
  const hwnd=f.platform.hostServices.createWindowExA(0,NATIVE_APPLICATION_WINDOW_CLASS,'main',0x02cf0000,0,0,375,300,null,{},f.module,null);
  const main=f.platform.windowElement(hwnd),bar=main.children.find(node=>node.dataset.desktopMenu!==undefined);
  const gear=f.platform.caseMenuButton(hwnd);
  assert.ok(!main.children.includes(gear),'the main window has no standalone gear');
  assert.equal(gear.type,'button');
  assert.equal(gear.style.outline,'','keyboard focus uses the browser focus indicator');
  assert.equal(gear.listeners.focus,undefined,'a pointer click does not force a focus outline');
  const check=visible=>{
   assert.equal(bar.hidden,!visible);
   assert.equal(gear.attributes['aria-expanded'],String(visible));
   assert.equal(gear.title,visible?'Hide menu bar':'Show menu bar');
  };
  const monitor={left:0,top:0,right:1920,bottom:1080};
  check(expectedInitial);
  f.platform.setDesktopBounds(hwnd,monitor);check(false);
  gear.listeners.click();check(true);
  f.platform.setDesktopBounds(hwnd,null);check(expectedInitial);
  if(expectedInitial){
   const before=f.events.length,bounds={};
   f.window.hostServices.getClientRect(hwnd,bounds);
   gear.listeners.click();check(false);
   const after={};f.window.hostServices.getClientRect(hwnd,after);
   assert.deepEqual(after,bounds);
   assert.equal(f.events.slice(before).some(e=>e[1]===5),false);
  }
  f.platform.setDesktopBounds(hwnd,monitor);check(false);
  gear.listeners.click();check(true);
  f.platform.setDesktopBounds(hwnd,null);check(false);
  f.platform.hostServices.destroyWindow(hwnd);
  f.platform.hostServices.destroyWindow(f.app.field3c);
  f.message.dispose();
 }
});
 test('main maximization consumes live MINMAXINFO before WM_SIZE and restores with fresh limits',()=>{
  let cap=604,queries=0,failure=null;
  const f=setup((p,h,m,w,l)=>{if(m===36){queries++;if(failure)throw failure;const b=f.heap.bytes(l,0,40),d=new DataView(b.buffer,b.byteOffset,40);d.setInt32(8,cap,true);d.setInt32(12,450,true);d.setInt32(16,21,true);d.setInt32(20,17,true);return 0;}return p.hostServices.defWindowProcA(h,m,w,l);});
  createNativeApplicationHiddenWindow(f.world).initialize(f.app);const h=f.platform.hostServices.createWindowExA(0,NATIVE_APPLICATION_WINDOW_CLASS,'main',0x02cf0000,0,0,375,300,null,{},f.module,null);
  f.platform.sendMessage(h,0x112,0xf030,0);let r={};f.window.hostServices.getClientRect(h,r);assert.deepEqual(r,{left:0,top:0,right:600,bottom:400});assert.equal(queries,2);assert.equal(f.events.filter(e=>e[1]===5).at(-1)[3],(400<<16)|600);
  f.platform.sendMessage(h,0x112,0xf020,0);cap=504;f.platform.sendMessage(h,0x112,0xf120,0);f.window.hostServices.getClientRect(h,r);assert.equal(r.right,500);assert.equal(queries,3);
  failure=Object.assign(Error('limits'),{nativeCode:4});const before=f.heap.stackDiagnostics();assert.throws(()=>f.platform.sendMessage(h,0x112,0xf030,0),e=>e===failure);f.window.hostServices.getClientRect(h,r);assert.equal(r.right,500);assert.deepEqual(f.heap.stackDiagnostics(),before);
  f.platform.hostServices.destroyWindow(h);f.platform.hostServices.destroyWindow(f.app.field3c);f.message.dispose();
 });

 test('direct native placement and ShowWindow publish current client size without duplicate notifications',()=>{
  const f=setup();createNativeApplicationHiddenWindow(f.world).initialize(f.app);const h=f.app.field3c,raw=f.heap.registerStaticStorage(new Uint8Array(44)),d=new DataView(raw.buffer);d.setInt32(0,44,true);f.window.hostServices.getWindowPlacement(h,raw);d.setInt32(8,1,true);for(const[o,n]of[[28,0],[32,0],[36,640],[40,480]])d.setInt32(o,n,true);
  const count=()=>f.events.filter(e=>e[1]===5).length,before=count();f.window.hostServices.nativeAreaSetWindowPlacement(h,raw);assert.equal(count(),before+1);assert.equal(f.events.filter(e=>e[1]===5).at(-1)[3],(480<<16)|640);
  f.window.hostServices.nativeAreaShowWindow(h,5);assert.equal(count(),before+1);f.window.hostServices.nativeAreaShowWindow(h,2);assert.equal(f.events.filter(e=>e[1]===5).at(-1)[2],1);f.window.hostServices.nativeAreaShowWindow(h,9);assert.equal(f.events.filter(e=>e[1]===5).at(-1)[3],(480<<16)|640);f.platform.hostServices.destroyWindow(h);f.message.dispose();
 });

test('show-state changes send WM_WINDOWPOSCHANGED with the new WINDOWPOS before their WM_SIZE',()=>{
 const seen=[];let f;f=setup((p,h,m,w,l)=>{if(m===0x47){const b=f.heap.bytes(l,0,28),d=new DataView(b.buffer,b.byteOffset,28);seen.push(['pos',...[8,12,16,20,24].map(o=>d.getInt32(o,true))]);}else if(m===5)seen.push(['size',w]);return p.hostServices.defWindowProcA(h,m,w,l);});
 createNativeApplicationHiddenWindow(f.world).initialize(f.app);const hwnd=f.app.field3c;seen.length=0;
 for(const command of [0xf030,0xf030,0xf020,0xf120,0xf120])f.platform.sendMessage(hwnd,0x112,command,0);
 assert.deepEqual(seen,[['pos',0,0,800,600,0x44],['size',2],['pos',-100,-100,80,80,4],['size',1],['pos',0,0,800,600,4],['size',2],['pos',-100,-100,80,80,4],['size',0]]);
 f.window.hostServices.setWindowPos(hwnd,0,5,6,0,0,0x15);assert.deepEqual(seen.at(-1),['pos',5,6,80,80,5]);
 f.window.hostServices.setWindowPos(hwnd,0,5,6,0,0,0x15);assert.equal(seen.length,9);
 f.platform.hostServices.destroyWindow(hwnd);f.message.dispose();
});

test('taskbar stand-in: a minimized main window shows a restore button that restores it as a taskbar click (port addition)',()=>{
 for(const ui of [{},{hidden:['window.restore_minimized']}]){
  const seen=[];let f;f=setup((p,h,m,w,l)=>{if(m===36)return 0;if(m===0x47||m===5)seen.push(m===5?['size',w]:['pos']);return p.hostServices.defWindowProcA(h,m,w,l);},undefined,undefined,ui);
  createNativeApplicationHiddenWindow(f.world).initialize(f.app);const h=f.platform.hostServices.createWindowExA(0,NATIVE_APPLICATION_WINDOW_CLASS,'Petz 5',0x02cf0000,0,0,375,300,null,{},f.module,null);
  f.window.hostServices.showWindow(h,1);const button=()=>f.children.find(e=>e.dataset.nativeTaskbarButton==='true');assert.equal(button(),undefined,'no button while the window is not minimized');
  f.platform.sendMessage(h,0x112,0xf030,0);f.platform.sendMessage(h,0x112,0xf020,0);assert.equal(f.window.hostServices.isIconic(h),true);
  assert.equal(button().hidden,Boolean(ui.hidden),'shown only while minimized and allowed');assert.equal(button().textContent,'Petz 5');
  seen.length=0;button().listeners.click();
  if(ui.hidden){assert.equal(f.window.hostServices.isIconic(h),true,'a hidden setting also refuses the click');}
  else{assert.equal(f.window.hostServices.isZoomed(h),true,'restores to the maximized state it was minimized from');assert.deepEqual(seen,[['pos'],['size',2]]);assert.equal(button().hidden,true);}
  f.platform.hostServices.destroyWindow(h);assert.equal(button(),undefined,'removed with its window');f.platform.hostServices.destroyWindow(f.app.field3c);f.message.dispose();
 }
});


test('camera request5 activates an existing shared modeless Photo owner without replacing it',()=>{
 const f=setup();createNativeApplicationHiddenWindow(f.world).initialize(f.app);const main=f.app.field3c;
 const photo=f.message.createWindow(()=>0),element=f.container.ownerDocument.createElement('div');let focused=0;
 element.ownerDocument=f.container.ownerDocument;element.focus=()=>{focused++;f.container.ownerDocument.activeElement=element;};f.container.appendChild(element);
 f.window.bindWindow(photo,{element,rect:{left:10,top:20,right:110,bottom:120},viewport:()=>({left:0,top:0,right:800,bottom:600}),repaint:()=>{},visible:true});
 const options={flag30:0,flag28:1,flag29:0,field24:photo},sent=[],commands=f.heap.hostServices.allocateNativePetConstruction(20);commands.fill(0);new DataView(commands.buffer,commands.byteOffset,20).setInt32(0,5,true);
 f.app.field20=commands;f.app.field24=1;f.app.field28=1;f.world.getShlGlobals().field540=main;f.container.ownerDocument.activeElement=f.children[0];
 Object.assign(f.world,f.heap.hostServices,{getPetLifecycleGlobals:()=>options,sendMessageA:(...a)=>{sent.push(a);return 0;}});
 const before=f.message.diagnostics().windows;createNativeApplicationCommands(f.world).processNativeApplicationCommands402fb0(f.app);
 assert.equal(focused,1);assert.equal(f.container.ownerDocument.activeElement,element);assert.equal(options.field24,photo);assert.equal(options.flag29,0);assert.deepEqual(sent,[[photo,0x400,0,0]]);assert.equal(f.message.diagnostics().windows,before);
 assert.equal(f.platform.hostServices.setForegroundWindow({}),false);
 f.window.unbindWindow(photo);f.message.destroyWindow(photo);assert.equal(f.platform.hostServices.setForegroundWindow(photo),false);
 f.heap.hostServices.freeNativePetConstruction(commands);f.platform.hostServices.destroyWindow(main);f.message.dispose();
});

test('foreground routing does not show hidden or minimized shared owners or alter inert state',()=>{
 const f=setup();for(const state of[{visible:false,showCmd:1},{visible:true,showCmd:2}]){
  const h=f.message.createWindow(()=>0),element=f.container.ownerDocument.createElement('div');let focused=0;element.focus=()=>focused++;element.inert=true;f.container.appendChild(element);
  f.window.bindWindow(h,{element,rect:{left:0,top:0,right:50,bottom:50},viewport:()=>({left:0,top:0,right:800,bottom:600}),repaint:()=>{},...state});
  assert.equal(f.platform.hostServices.setForegroundWindow(h),true);assert.equal(focused,0);assert.equal(element.inert,true);assert.equal(f.window.hostServices.isWindowVisible(h),state.visible);assert.equal(f.window.hostServices.isIconic(h),state.showCmd===2);
  f.window.unbindWindow(h);f.message.destroyWindow(h);
 }f.message.dispose();
});
