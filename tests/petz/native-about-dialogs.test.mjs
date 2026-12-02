import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {nativePlainHeapRecord} from '../../web/petz/native-actor-storage.js';
import {NATIVE_AREA_TABLES,createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES} from '../../web/petz/native-download-area-construction.js';
import {nativeFamilyRoomTables,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {nativeEditorAreaTables,isNativeEditorAreaTable} from '../../web/petz/native-editor-area-construction.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createNativeAboutDialogs,NATIVE_ABOUT_DIALOG,NATIVE_ABOUT_AREA_DIALOG} from '../../web/petz/native-about-dialogs.js';
const ansi=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const put=(b,s)=>{for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);b[s.length]=0;};
const EXE={module:'exe'},ENV={module:'env'},PAINT={dc:'paint'},HWND={hwnd:'dialog'};
function fixture({strings={},about='733\r\n734\r\n',keys=0,table=NATIVE_DOWNLOAD_AREA_TABLES.root,flags=0,name='Family Room'}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),log=[];
 const record=(size,pointers=[])=>{const raw=heap.hostServices.allocateNativePetConstruction(size);heap.bytes(raw).fill(0);return nativePlainHeapRecord(heap,raw,0,size,pointers);};
 const editor=isNativeEditorAreaTable(table),shell=record(0x700,[0x518,0x540]),dlg=record(0x200),area=createNativeAreaStorage(heap,heap.hostServices.allocateNativePetConstruction(editor?0x102c:0xc78),editor?'editor':'download');
 shell.field518=EXE;shell.field540={hwnd:'main'};put(heap.bytes(shell,0x555,256),'5.00.0.142');
 const library={field0:{library:'area'}};
 area.field0=table;area.fieldaec=library;area.field53c=flags;put(area.field32a,name);
 const exe={1400:'We thank all real pets',1401:'products as Petz 5',1402:'contributions',1404:'Developed By',733:'Relax by the fireside',734:'Your souvenirs',0x1eb5:' Transition',...strings};
 const templates={0xa5:'Version:  %s',0x4bd:'Information about the %s Area.'},texts=new Map(),source=new TextEncoder().encode(about);let leases=0;
 const world={...heap.hostServices,...createNativeApplicationSplashCrt().hostServices,getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>dlg,global66a820:area,global66a810:{oberon:true},global6626a8:null,
  getNativeAboutDialogStackBytes:n=>new Uint8Array(n).fill(0xcc),getNativeAboutAreaDialogStackBytes:n=>new Uint8Array(n),getNativeAreaAboutTextStackBytes:n=>new Uint8Array(n).fill(0xa5),getNativeEditorStringLoadStackBytes:n=>new Uint8Array(n).fill(0xa5),
  loadStringA:(m,id,out,n)=>{const s=m===ENV?(id===0x3ea?'FamilyRoom':undefined):exe[id];log.push(['string',m===ENV?'env':'exe',id]);if(s===undefined){out[0]=0;return 0;}put(out,s.slice(0,n-1));return s.length;},
  sendDlgItemMessageA:(h,id,message,wp,lp)=>{log.push(['list',id,message,wp,ansi(lp)]);return 0;},
  getDlgItemTextA:(h,id,out,n)=>{put(out,templates[id].slice(0,n-1));return templates[id].length;},
  setDlgItemTextA:(h,id,b)=>{texts.set(id,ansi(b));return 1;},
  getAsyncKeyState:key=>{log.push(['key',key]);return keys&(key===0x11?1:2)?0x8000|0:0;},
  closeNativeIntroDialog401ef0:(h,result)=>{log.push(['close',result]);return 1;},
  beginPaint:(h,ps)=>{heap.writePointer(ps,0,PAINT);return PAINT;},endPaint:()=>{log.push(['endPaint']);return 1;},
  selectPalette:(dc,p)=>{log.push(['palette',p]);return 'old';},realizePalette:()=>1,
  translateNativeAboutAreaLabel47b0a0:(s,b)=>{log.push(['translate',ansi(b)]);return 0;},
  getNativeOberonMenuBitmap4ce6c0:(manager,input)=>{log.push(['icon',ansi(input)]);return {bitmap:'icon'};},
  nativeAdoptionDialogGdi:{drawBitmap:(...a)=>{log.push(['draw',a[0].bitmap,a[1],a[2],a[3],a[4],a[5]]);return 1;}},deleteObject:b=>{log.push(['delete',b.bitmap]);return true;},
  getRawMemoryLibrary:l=>l,deleteRawMemoryLibrary:()=>{},getRawMemoryLibraryHandles:()=>[ENV,null],getNativeResourceLibraryHandlesVirtual:()=>[ENV,null],updateInitGasGuage(){},getRawMemoryErrorState:()=>({code:0,previousCode:0,parameter:''}),reportRawMemoryDiagnostic:(...a)=>log.push(['diagnostic',...a]),fopen:()=>null,
  findResource:(m,name,type)=>{log.push(['resource',m===ENV?'env':'exe',name,type]);return m===ENV&&name==='About_FamilyRoom'&&type==='txt'?{about:true}:null;},
  sizeofResource:()=>source.length,loadResource:()=>{leases++;return{lease:true};},lockResource:()=>source,freeResource:()=>{leases--;return 1;}};
 return{heap,world,log,shell,dlg,area,texts,leases:()=>leases,api:createNativeAboutDialogs(world)};
}

test('About and About Area open their dialogs as yielded intents and refuse inside another modal',()=>{
 const f=fixture();
 for(const [open,id,procedure] of [['about',0x81,NATIVE_ABOUT_DIALOG],['aboutArea',0xbe,NATIVE_ABOUT_AREA_DIALOG]]){
  f.shell.field550=0;f.dlg.field34=4;f.world.global6587ec=1;const task=f.api[open](),step=task.next();
  assert.deepEqual(step.value,{kind:'dialog',module:f.shell.field518,id,parent:f.shell.field540,procedure,param:0});
  assert.equal(f.shell.field550,1);assert.equal(f.dlg.field34,5);assert.equal(f.world.global6587ec,0);
  assert.equal(task.next(1).done,true);assert.equal(f.shell.field550,0);
  f.shell.field550=1;assert.equal(f.api[open]().next().done,true);assert.equal(f.dlg.field34,5);
  assert.equal(f.api.resolve(procedure).procedure,open==='about'?f.api.aboutProcedure:f.api.areaProcedure);
 }
 assert.equal(f.api.resolve({address:0x40b0b0}),null);
});

test('About lists strings from 1400, skipping gaps until a multiple of ten, and shows the version',()=>{
 const f=fixture();
 assert.equal(f.api.aboutProcedure(HWND,0x110,0,0),1);
 assert.deepEqual(f.log.filter(e=>e[0]==='list').map(e=>e.slice(1)),[[0x437,0x180,0,'We thank all real pets'],[0x437,0x180,0,'products as Petz 5'],[0x437,0x180,0,'contributions'],[0x437,0x180,0,'Developed By']]);
 assert.deepEqual(f.log.filter(e=>e[0]==='string').map(e=>e[2]),[1400,1401,1402,1403,1404,1405,1406,1407,1408,1409,1410]);
 assert.equal(f.texts.get(0xa5),'Version:  5.00.00');
 assert.deepEqual(f.log.filter(e=>e[0]==='key').map(e=>e[1]),[0x11]); //Shift is read only with Ctrl down
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('About with Ctrl+Shift held shows the build version text at Shell +555',()=>{
 const f=fixture({keys:3});f.api.aboutProcedure(HWND,0x110,0,0);
 assert.equal(f.texts.get(0xa5),'Version:  5.00.0.142');assert.deepEqual(f.log.filter(e=>e[0]==='key').map(e=>e[1]),[0x11,0x10]);
 const g=fixture({keys:1});g.api.aboutProcedure(HWND,0x110,0,0);assert.equal(g.texts.get(0xa5),'Version:  5.00.00');
});

test('About closes on OK and WM_CLOSE and paints only the palette',()=>{
 const f=fixture();
 assert.equal(f.api.aboutProcedure(HWND,0x111,2,0),0);assert.deepEqual(f.log,[]);
 f.api.aboutProcedure(HWND,0x111,1,0);f.api.aboutProcedure(HWND,0x10,0,0);assert.deepEqual(f.log,[['close',0],['close',0]]);
 f.log.length=0;assert.equal(f.api.aboutProcedure(HWND,0xf,0,0),0);assert.deepEqual(f.log,[['endPaint']]);
 f.world.global6626a8={palette:1};f.log.length=0;f.api.aboutProcedure(HWND,0xf,0,0);assert.deepEqual(f.log,[['palette',{palette:1}],['palette','old'],['endPaint']]);
});

test('About Area reads the module About text through the Area library and formats the label',()=>{
 const f=fixture();
 assert.equal(f.api.areaProcedure(HWND,0x110,0,0),1);
 assert.equal(f.texts.get(0x4bc),'Relax by the fireside\r\nYour souvenirs');
 assert.equal(f.texts.get(0x4bd),'Information about the Family Room Area.');
 assert.deepEqual(f.log.filter(e=>e[0]==='resource').at(-1),['resource','env','About_FamilyRoom','txt']);
 assert.deepEqual(f.log.filter(e=>e[0]==='string').map(e=>e.slice(1)),[['env',0x3ea],['exe',733],['exe',734]]);
 assert.deepEqual(f.log.filter(e=>e[0]==='translate'),[['translate','Family Room']]);
 assert.equal(f.leases(),0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(f.heap.diagnostics().globalAllocations,0);
});

test('About Area shows the original literal resource only in the restored Family Room',()=>{
 const table=nativeFamilyRoomTables({container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256}).root;
 const f=fixture({table});
 f.world.restoredFamilyRoom=true;f.api.areaProcedure(HWND,0x110,0,0);
 assert.equal(createHash('sha256').update(f.texts.get(0x4bc),'latin1').digest('hex'),'fe19e4984e5b4c41d5f635bb3763ee868d09a921b80ea889f40a2905315d3e81');
 f.world.restoredFamilyRoom=false;f.api.areaProcedure(HWND,0x110,0,0);
 assert.equal(f.texts.get(0x4bc),'Relax by the fireside\r\nYour souvenirs');
 const other=fixture();other.world.restoredFamilyRoom=true;other.api.areaProcedure(HWND,0x110,0,0);
 assert.equal(other.texts.get(0x4bc),'Relax by the fireside\r\nYour souvenirs');
});

test('About Area cuts three characters for a LoadInfo 0x20 Area and appends " Transition"',()=>{
 const f=fixture({flags:0x20,name:'BeachTrn'});f.api.areaProcedure(HWND,0x110,0,0);
 assert.equal(f.texts.get(0x4bd),'Information about the Beach Transition Area.');
 const g=fixture({flags:0x20,name:'Family Room'});g.api.areaProcedure(HWND,0x110,0,0);
 assert.equal(g.texts.get(0x4bd),'Information about the Family R Transition Area.'); //no suffix check
});

test('About Area text: a missing string id returns null; Area tables return null; other tables use the Area virtual',()=>{
 const f=fixture({about:'733\r\n999\r\n734\r\n'});f.api.areaProcedure(HWND,0x110,0,0);
 assert.equal(f.texts.get(0x4bc),'Relax by the fireside\r\n'); //the partial text stays in the buffer
 assert.equal(f.leases(),0);assert.equal(f.heap.diagnostics().globalAllocations,0);
 const g=fixture({table:NATIVE_AREA_TABLES.crib});g.api.areaProcedure(HWND,0x110,0,0);
 assert.equal(g.texts.get(0x4bc),'');assert.equal(g.log.some(e=>e[0]==='resource'),false);
 const h=fixture({table:{unknown:true}});h.world.invokeNativeGotoAreaVirtual=(area,t,slot,...a)=>{h.log.push(['virtual',slot,a.length]);return 0;};h.api.areaProcedure(HWND,0x110,0,0);
 assert.deepEqual(h.log.filter(e=>e[0]==='virtual'),[['virtual',0xa0,3]]);
});

test('About Area paints the current Area icon into static 0x4be and closes on OK',()=>{
 const f=fixture();assert.equal(f.api.areaProcedure(HWND,0xf,0,0),0);
 assert.deepEqual(f.log,[['icon','Family Room'],['draw','icon',HWND,PAINT,0x4be,0,0],['delete','icon'],['endPaint']]);
 f.log.length=0;f.api.areaProcedure(HWND,0x111,1,0);f.api.areaProcedure(HWND,0x10,0,0);f.api.areaProcedure(HWND,0x111,0x10002,0);
 assert.deepEqual(f.log,[['close',0],['close',0]]);
});

// 40c170..40c1c8 calls BeginPaint, 4ce6c0, 41a0a0 and EndPaint; neither it nor 41a0a0 calls DeleteObject, so in the
// original every paint leaves its fresh icon to the end of the process (the Adoption Center's 25 by 25 icon at 24
// bits: 76-byte rows, 1,900 bytes). Original-bug fix (petz/interface/bugs/original/about-area-leaks-its-icon.md):
// the port deletes the icon once 41a0a0 has drawn it, whatever 41a0a0 returns.
test('each About Area paint deletes its fresh icon bitmap once it is drawn',()=>{
 const f=fixture(),surface=createBrowserSurfacePlatform(f.heap),icons=[],order=[];
 Object.assign(f.world,{getNativeOberonMenuBitmap4ce6c0:()=>{const icon=surface.hostServices.createBitmap(25,25,1,24,null);icons.push(icon);return icon;},
  deleteObject:handle=>{order.push(['delete',handle]);return surface.hostServices.deleteObject(handle);},
  nativeAdoptionDialogGdi:{drawBitmap:bitmap=>{order.push(['draw',bitmap]);const {width,height,bitsPerPixel}=surface.describeBitmap(bitmap);assert.deepEqual([width,height,bitsPerPixel],[25,25,24]);assert.deepEqual(surface.diagnostics(),{ownedBitmaps:1,ownedBytes:1900});return 0;}}});
 for(let n=1;n<=3;n++){assert.equal(f.api.areaProcedure(HWND,0xf,0,0),0);assert.deepEqual(surface.diagnostics(),{ownedBitmaps:0,ownedBytes:0});}
 assert.equal(new Set(icons).size,3);assert.deepEqual(order,icons.flatMap(icon=>[['draw',icon],['delete',icon]]));assert.equal(f.heap.stackDiagnostics().frames,0);
 // A null icon is neither drawn nor deleted (41a0a0 returns at once for it); closing the dialog has nothing to release.
 order.length=0;f.world.getNativeOberonMenuBitmap4ce6c0=()=>null;assert.equal(f.api.areaProcedure(HWND,0xf,0,0),0);assert.deepEqual(order,[]);
 f.api.areaProcedure(HWND,0x111,1,0);f.api.areaProcedure(HWND,0x10,0,0);assert.deepEqual(surface.diagnostics(),{ownedBitmaps:0,ownedBytes:0});
});

const editorModule={container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'};
function editorFixture({mode=22,format='Playscene Created by %s  \r\n\r\n',author='Artist%s',description='A quiet garden.',...options}={}){
 const f=fixture({...options,table:nativeEditorAreaTables(editorModule).root,name:'Garden',strings:{0x204f:format}});
 f.area.fielddd4=mode;
 f.string=s=>{const p=f.world.allocateNativePetConstruction(s.length+1);put(f.heap.bytes(p),s);return p;};
 f.heap.writePointer(f.area,0xcac,f.string(author));f.heap.writePointer(f.area,0xca8,f.string(description));
 return f;
}

test('Editor About mode22 formats original author text and appends the saved description through the actual Area dialog',()=>{
 const f=editorFixture(),before=f.heap.diagnostics().heapAllocations;
 f.api.areaProcedure(HWND,0x110,0,0);
 assert.equal(f.texts.get(0x4bc),'Playscene Created by Artist%s  \r\n\r\nA quiet garden.');
 assert.equal(f.texts.get(0x4bd),'Information about the Garden Area.');
 assert.deepEqual(f.log.filter(e=>e[0]==='string').map(e=>e.slice(1)),[['exe',0x204f]]);
 assert.equal(f.heap.diagnostics().heapAllocations,before);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('Editor About delegates every noncustom mode and retains native size-minus-five append semantics',()=>{
 for(const mode of[0,19,20,21,23]){const f=editorFixture({mode}),out=new Uint8Array(256);assert.equal(f.api.loadEditorAreaAboutText(f.area,null,out,256),out);assert.equal(ansi(out),'Relax by the fireside\r\nYour souvenirs');assert.equal(f.log.some(e=>e[2]===0x204f),false);}
 for(const[size,tail]of[[10,'abcde'],[5,''],[4,'abcdefgh']]){const f=editorFixture({format:'%s:',author:'Long author',description:'abcdefgh'}),out=new Uint8Array(100).fill(0xa5);f.api.loadEditorAreaAboutText(f.area,null,out,size);assert.equal(ansi(out),'Long author:'+tail);assert.equal(out[ansi(out).length+1],0xa5);}
 const f=editorFixture({format:undefined}),out=new Uint8Array(256);f.api.loadEditorAreaAboutText(f.area,null,out,256);assert.equal(ansi(out),'Playscene Created by Artist%s  \r\n\r\nA quiet garden.');
 const missing=editorFixture({format:null});const load=missing.world.loadStringA;missing.world.loadStringA=(module,id,out,n)=>{if(id===0x204f){out[0]=0;return 0;}return load(module,id,out,n);};missing.api.loadEditorAreaAboutText(missing.area,null,out,256);assert.equal(ansi(out),'A quiet garden.');
});

test('Editor About reloads the description after formatting and cleans only constructed CString owners on native failure',()=>{
 const f=editorFixture(),replacement=f.string('Changed by formatter'),sprintf=f.world.sprintf;
 f.world.sprintf=(...args)=>{const result=sprintf(...args);f.heap.writePointer(f.area,0xca8,replacement);return result;};
 const out=new Uint8Array(256);f.api.loadEditorAreaAboutText(f.area,null,out,256);assert.equal(ansi(out),'Playscene Created by Artist%s  \r\n\r\nChanged by formatter');
 for(const phase of['initial-allocation','loaded-allocation','load','format']){
  const g=editorFixture(),alloc=g.world.allocateNativePetConstruction,baseline=g.heap.diagnostics().heapAllocations,error={code:0};let allocations=0;
  g.world.getRawMemoryErrorState=()=>error;
  g.world.allocateNativePetConstruction=n=>{allocations++;return(phase==='initial-allocation'&&allocations===1)||(phase==='loaded-allocation'&&allocations===2)?null:alloc(n);};
  if(phase==='load')g.world.loadStringA=()=>{throw Object.assign(Error('resource'),{nativeCode:8});};
  if(phase==='format')g.world.sprintf=()=>{throw Object.assign(Error('format'),{nativeCode:8});};
  assert.throws(()=>g.api.loadEditorAreaAboutText(g.area,null,new Uint8Array(256),256),{nativeCode:phase.endsWith('allocation')?1:8});
  assert.equal(g.heap.diagnostics().heapAllocations,baseline,phase);assert.deepEqual(g.heap.stackDiagnostics(),{frames:0,bytes:0});
  if(phase.endsWith('allocation'))assert.deepEqual(g.log.at(-1),['diagnostic',0x63ac58,0x640a98,0x16f,1]);
 }
});
