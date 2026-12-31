import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativePlainHeapRecord} from '../../web/petz/native-actor-storage.js';
import {initializeNativeErrorMessageGlobals} from '../../web/petz/native-error-message.js';
import {createNativeGeneralOptions,NATIVE_GENERAL_OPTIONS_DIALOG} from '../../web/petz/native-general-options.js';
import {createNativeScreenSaverOptions} from '../../web/petz/native-screen-saver-options.js';
import {createBrowserWindowsShellPlatform} from '../../web/petz/browser-windows-shell-platform.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
const ansi=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const put=(b,s)=>{for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);b[s.length]=0;};
const STRINGS={0x20ab:'Weather Effects',0x20ac:'Day-Night Effects',0x20ad:'Always Night',0x20ae:'Off',0x20af:'Compressed Time',0x20b0:'Real Time',0x1b5a:'Logo',
 0x158d:'Error Opening Screen Saver Options',0x158e:'Error trying to open the Display Properties Control Panel:  ',0x15e5:'File Not Found\n\r\n\rFile = %s.'};
const PAINT_DC=Object.freeze({dc:'paint'});
const BOXES={0x3fb:0x3ef,0x3f9:0x3f0,0x3fd:0x3f1,0x3f8:0x3ec,0x401:0x3ed,0x403:0x3ee,0x3fa:0x3e4,0x402:0x3e5,0x404:0x3f2,0x400:0x3f3};
// A bitmap file: header, a one-plane bitmap of the given depth (with its 256 colours at 8 bits) and its pixel rows.
function bmp(bits=8,width=2,height=2){
 const colours=bits===8?256:0,stride=((width*bits+31)>>5)*4,size=54+colours*4+stride*height,b=new Uint8Array(size),d=new DataView(b.buffer);
 b[0]=0x42;b[1]=0x4d;d.setUint32(2,size,true);d.setUint32(10,54+colours*4,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,bits,true);d.setUint32(34,stride*height,true);
 return b;
}
// wallpapers: the other files of Resource\Wallpaper, by name, or [name, bits] for one that is not 8-bit.
function fixture({logo=true,mode=2,wallpaper='Logo',sound=1,species=2,retail=1,wallpapers=[]}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),log=[];
 const record=(size,pointers=[])=>{const raw=heap.hostServices.allocateNativePetConstruction(size);heap.bytes(raw).fill(0);return nativePlainHeapRecord(heap,raw,0,size,pointers);};
 const shell=record(0x600,[0x518,0x540]),dlg=record(0x200),ssv=record(0x40);
 shell.field518={module:true};shell.field540={hwnd:'main'};shell.field30=retail;shell.field278=species;shell.field4fc=mode;shell.flag2c=1; //the game runs behind the dialog
 put(heap.bytes(shell,0x38,0x104),'C:\\Petz');put(heap.bytes(shell,0x3f4,0x104),wallpaper);
 for(const [i,offset] of Object.values(BOXES).entries())heap.bytes(shell,offset,1)[0]=i%2;
 heap.bytes(shell,0x3ec,1)[0]=sound;heap.bytes(shell,0x4f8,1)[0]=1;
 const files=[...wallpapers,...(logo?['Logo.bmp']:[])].map(row=>{const [name,bits]=Array.isArray(row)?row:[row,8];return{path:'C:\\Petz\\Resource\\Wallpaper\\'+name,bytes:bmp(bits)};});
 const fs=createBrowserRuntimeFilesystem({files,directories:['C:\\Petz','C:\\Petz\\Resource\\Wallpaper'],currentDirectory:'C:\\Petz'});
 const controls=new Map(),control=id=>{if(!controls.has(id))controls.set(id,{id,checked:0,enabled:1,shown:1,text:null,scroll:null});return controls.get(id);};
 const world={...heap.hostServices,...fs.hostServices,getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>dlg,getNativeShellGlobalStorage:()=>({global668a84:ssv}),
  global6658d0:{settings:true},global6587d0:0,global6626a8:null,
  loadStringA:(_m,id,out,n)=>{const s=STRINGS[id]??`#${id}`;put(out,s.slice(0,n-1));return s.length;},
  getDlgItem:(_h,id)=>control(id),checkDlgButton:(_h,id,state)=>{assert.ok(state===0||state===1);control(id).checked=state;return 1;},isDlgButtonChecked:(_h,id)=>control(id).checked,
  enableWindow:(c,on)=>{c.enabled=on?1:0;return 0;},showWindow:(c,cmd)=>{c.shown=cmd;return 1;},setDlgItemTextA:(_h,id,b)=>{control(id).text=ansi(b);return 1;},
  setScrollInfo:(c,bar,raw)=>{const d=new DataView(raw.buffer,raw.byteOffset,0x1c);log.push(['scroll',bar,d.getUint32(0,true),d.getUint32(4,true),d.getInt32(20,true)]);if(d.getUint32(4,true)&1)c.range=[d.getInt32(8,true),d.getInt32(12,true)];c.scroll=d.getInt32(20,true);return c.scroll;},
  beginPaint:(_h,ps)=>{heap.writePointer(ps,0,PAINT_DC);return PAINT_DC;},endPaint:()=>1,getDC:()=>'dc2',releaseDC:()=>1,
  loadNativeIntroBitmap419d20:(m,id,throwing)=>{log.push(['bitmap',id,throwing]);return heap.hostServices.globalAlloc(2,40);},
  drawNativeIntroBitmap41a390:(dib,h,dc,id,fill,stretch)=>{log.push(['draw',dc,id,fill,stretch]);return 0;},
  closeNativeIntroDialog401ef0:(h,result)=>{log.push(['close',result]);return 1;},
  writeNativeShellOption477ab0:(owner,name,source,size,type)=>{log.push(['write',name,[...source.subarray(0,size)],size,type]);},
  nativeApplicationCleanup479ed0:p=>{log.push(['save',p===shell]);},
  invokeNativeIntroHelp40a080:quit=>{log.push(['help',quit]);},
  regCreateKeyExA:()=>87,regCloseKey:()=>0, //the browser registry has no HKCU
  coInitialize:()=>{log.push(['com',1]);return 0;},coUninitialize:()=>{log.push(['com',-1]);},coCreateInstance:(clsid,outer,scope,iid,out)=>{log.push(['class',[...clsid].map(b=>b.toString(16)).join(' '),[...iid].map(b=>b.toString(16)).join(' '),scope,out.value]);return 0x80004002|0;}, //the audio platform's COM has no ShellLink
  ...createBrowserWindowsShellPlatform({fallback:{}}).hostServices};
 return{heap,world,shell,dlg,ssv,control,controls,log,api:createNativeGeneralOptions(world)};
}
test('40a890 refuses inside another modal and otherwise yields dialog 128 with procedure 40b0b0',()=>{
 const f=fixture();f.shell.field550=1;assert.deepEqual(f.api.open().next(),{value:undefined,done:true});assert.equal(f.dlg.field34,0);
 f.shell.field550=0;const task=f.api.open(),intent=task.next().value;
 assert.deepEqual({...intent},{kind:'dialog',module:f.shell.field518,id:0x80,parent:f.shell.field540,procedure:NATIVE_GENERAL_OPTIONS_DIALOG,param:0});
 assert.equal(f.shell.field550,1);assert.equal(f.dlg.field34,1);assert.equal(f.world.global6587ec,0);
 assert.equal(task.next(0).done,true);assert.equal(f.shell.field550,0);
});
test('WM_INITDIALOG mirrors the option bytes, labels, Day-Night mode and the Logo wallpaper row',()=>{
 for(const mode of [0,1,2,3,7]){
  const f=fixture({mode});assert.equal(f.api.procedure('dlg',0x110,0,0),1);
  for(const [id,offset] of Object.entries(BOXES))assert.equal(f.control(+id).checked,f.heap.bytes(f.shell,offset,1)[0],`box ${id}`);
  assert.equal(f.control(0x40b).checked,1);assert.equal(f.control(0x3ff).checked,0);
  assert.deepEqual([0x4f8,0x4f9,0x4fa,0x4fb].map(id=>f.control(id).checked),[mode===1,mode===2,mode===3,![1,2,3].includes(mode)].map(Number));
  assert.deepEqual([0x527,0x4f8,0x4f9,0x4fa,0x4fb,0x528].map(id=>f.control(id).text),['Weather Effects','Compressed Time','Real Time','Always Night','Off','Day-Night Effects']);
  // Port addition: the Playpen Wallpaper group stays shown (Petz 4's), where Petz 5 hides it.
  assert.deepEqual([0x3fc,0x3fe,0x52f].map(id=>f.control(id).shown),[1,1,1]);
  assert.equal(f.control(0x400).enabled,0); //port limitation: Startup in Desktop Mode; Desktop mode is not available in the browser port
  // Logo.bmp is passed over: its picture is the "Logo" string row, the only row and the stored one.
  assert.equal(f.world.global658f88,1);assert.equal(f.world.global658fac,0);assert.equal(f.world.global658f40,0);
  assert.equal(ansi(f.heap.bytes(f.world.global659530,0,0x104)),'Logo');assert.deepEqual([f.control(0x3fc).range,f.control(0x3fc).scroll],[[0,0],0]);
 }
 // Petz 4's rows: every other bitmap of the folder, sorted without regard to case, then "Logo"; the stored name is a
 // row's name without its ".bmp", and the scroll bar gets the range and that row (SIF_RANGE|SIF_POS).
 const rows=fixture({wallpapers:['Bricks.bmp','autumn.bmp','Stars.BMP'],wallpaper:'Bricks'});rows.log.length=0;rows.api.procedure('dlg',0x110,0,0);
 assert.deepEqual(Array.from({length:rows.world.global658f88},(_,i)=>ansi(rows.heap.bytes(rows.world.global659530,i*0x104,0x104))),['autumn.bmp','Bricks.bmp','Stars.BMP','Logo']);
 assert.deepEqual([rows.world.global658fac,rows.world.global658f40],[1,1]);
 assert.deepEqual([rows.control(0x3fc).range,rows.log.filter(e=>e[0]==='scroll')],[[0,3],[['scroll',2,0x1c,5,1]]]);
 const none=fixture({logo:false,wallpaper:'Bricks.bmp',sound:0,species:1});none.api.procedure('dlg',0x110,0,0);
 assert.equal(none.world.global658f88,1);assert.equal(none.world.global658fac,0);assert.equal(ansi(none.heap.bytes(none.world.global659530,0,0x104)),'Logo');
 assert.equal(none.control(0x401).enabled,0);assert.equal(none.control(0x403).enabled,0);assert.equal(none.control(0x406).enabled,0);assert.equal(none.control(0x3fb).enabled,0);
 const demo=fixture({retail:0});demo.api.procedure('dlg',0x110,0,0);assert.equal(demo.control(0x3fc).enabled,0);
 assert.throws(()=>demo.api.procedure('dlg',0x111,0x404,0),/retail-only option dialog 172/);
 assert.equal(fixture().heap.stackDiagnostics().frames,0);
});
test('Windows startup remains visibly disabled through reset, cancel and reopen without any ShellLink calls',()=>{
 const f=fixture(),disabled=()=>{assert.equal(f.control(0x3ff).checked,0);assert.equal(f.control(0x3ff).enabled,0);assert.equal(f.control(0x3ff).shown,1);};
 f.world.coInitialize=()=>assert.fail('General Options must not query or change Windows startup');
 f.api.procedure('dlg',0x110,0,0);disabled();
 f.api.procedure('dlg',0x111,0x473,0);disabled();
 f.log.length=0;f.api.procedure('dlg',0x111,2,0);disabled();assert.deepEqual(f.log,[['close',0]]);
 f.api.procedure('dlg',2,0,0);f.api.procedure('dlg2',0x110,0,0);disabled();
 // A synthetic checkbox command cannot bypass the browser-only restriction.
 f.control(0x3ff).checked=1;f.api.procedure('dlg2',0x111,0x3ff,0);disabled();
 f.control(0x3ff).checked=1;f.log.length=0;f.api.procedure('dlg2',0x111,1,0);disabled();
 assert.deepEqual(f.log.map(e=>e[0]),['write','write','save','close']);
 assert.deepEqual(f.log.filter(e=>e[0]==='write').map(e=>e[1]),['Weather Enabled','Day-Night Mode']);
 f.api.procedure('dlg2',2,0,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('IDOK stores every option, writes Weather Enabled and Day-Night Mode, saves the globals and ends the dialog',()=>{
 const f=fixture();f.api.procedure('dlg',0x110,0,0);
 for(const id of Object.keys(BOXES))f.control(+id).checked=1;f.control(0x40b).checked=0;
 f.api.procedure('dlg',0x111,0x4fa,0);assert.deepEqual([0x4f8,0x4f9,0x4fa,0x4fb].map(id=>f.control(id).checked),[0,0,1,0]);
 f.log.length=0;assert.equal(f.api.procedure('dlg',0x111,1,0),0);
 for(const offset of Object.values(BOXES))assert.equal(f.heap.bytes(f.shell,offset,1)[0],1);
 assert.equal(f.heap.bytes(f.shell,0x4f8,1)[0],0);assert.equal(f.shell.field4fc,3);assert.equal(ansi(f.heap.bytes(f.shell,0x3f4,0x104)),'Logo');
 assert.deepEqual(f.log.filter(e=>e[0]!=='com'&&e[0]!=='class'),[['write','Weather Enabled',[0],1,3],['write','Day-Night Mode',[3,0,0,0],4,3],['save',true],['close',0]]);
 // The Off radio stores mode 0 at once (port addition, below); Cancel puts mode 2 and its stored option back before it ends the dialog.
 const g=fixture();g.api.procedure('dlg',0x110,0,0);g.api.procedure('dlg',0x111,0x4fb,0);assert.equal(g.shell.field4fc,0);g.log.length=0;g.api.procedure('dlg',0x111,2,0);assert.deepEqual(g.log,[['write','Day-Night Mode',[2,0,0,0],4,3],['close',0]]);assert.equal(g.shell.field4fc,2);
 g.api.procedure('dlg',0x111,1,0);assert.equal(g.shell.field4fc,0);
});
// Port addition: every option applies on the click (the window has no OK button), with the write IDOK makes for it.
// The stored option of each shown box: SaveGlobals' (479ed0) for the Shell byte, and IDOK's own for Weather Effects.
const STORED={0x3fb:'Cover Mouse Hole',0x3fd:'Want Banner Help',0x404:'Want Door Locked',0x400:'Start in Fullscreen',0x40b:'Weather Enabled'};
const LIVE_BOXES={0x3fb:0x3ef,0x3fd:0x3f1,0x404:0x3f2,0x400:0x3f3,0x40b:0x4f8};
const click=(f,id,checked)=>{f.control(id).checked=checked;f.api.procedure('dlg',0x111,id,0);}; //BS_AUTOCHECKBOX: the box is toggled before BN_CLICKED
// The port layout hides these (browserGeneralOptionsLayout): the sound and photo boxes and No Host Characters in Scene.
const HIDDEN=new Set([0x3f8,0x401,0x403,0x3fa,0x402,0x3f9]);
test('live apply: a click on a shown box writes its Shell byte and then its stored option at once, as IDOK and SaveGlobals write them',()=>{
 for(const [key,offset] of Object.entries(LIVE_BOXES)){
  const id=Number(key),f=fixture(),cell=f.heap.bytes(f.shell,offset,1),others=()=>[...Object.values(BOXES),0x4f8].filter(o=>o!==offset).map(o=>f.heap.bytes(f.shell,o,1)[0]);
  f.world.isWindowVisible=c=>HIDDEN.has(c.id)?0:1;f.api.procedure('dlg',0x110,0,0);const before=cell[0],untouched=others();f.log.length=0;
  click(f,id,before^1);assert.equal(cell[0],before^1,`on the click: ${id.toString(16)}`);assert.deepEqual(others(),untouched,'no other option byte moves');
  // The byte first: the stored option carries the new value. Nothing is saved as a whole and nothing closes.
  assert.deepEqual(f.log,[['write',STORED[id],[before^1],1,3]],id.toString(16));
  click(f,id,before);assert.equal(cell[0],before,'and back on the next click');assert.deepEqual(f.log.at(-1),['write',STORED[id],[before],1,3]);
 }
 // A box the port layout hides is not read back by IDOK, so a click (which the page cannot make) applies nothing either.
 const f=fixture();f.world.isWindowVisible=c=>HIDDEN.has(c.id)?0:1;f.api.procedure('dlg',0x110,0,0);f.log.length=0;
 for(const id of HIDDEN){const offset=BOXES[id],value=f.heap.bytes(f.shell,offset,1)[0];click(f,id,value^1);assert.equal(f.heap.bytes(f.shell,offset,1)[0],value,id.toString(16));}
 assert.deepEqual(f.log,[]);
 // Before the game runs (Shell +2c clear) SaveGlobals writes no active option, so neither does a click; the byte still changes.
 const early=fixture();early.shell.flag2c=0;early.api.procedure('dlg',0x110,0,0);early.log.length=0;const holes=early.heap.bytes(early.shell,0x3ef,1);click(early,0x3fb,holes[0]^1);
 assert.deepEqual(early.log,[]);assert.equal(holes[0],early.control(0x3fb).checked);
});
test('live apply: a Day-Night radio writes Shell +4fc and the stored option on the click',()=>{
 for(const [id,mode] of [[0x4f8,1],[0x4f9,2],[0x4fa,3],[0x4fb,0]]){
  const f=fixture({mode:mode===2?1:2});f.api.procedure('dlg',0x110,0,0);f.log.length=0;f.api.procedure('dlg',0x111,id,0);
  assert.equal(f.shell.field4fc,mode);assert.deepEqual(f.log,[['write','Day-Night Mode',[mode,0,0,0],4,3]]);
  assert.deepEqual([0x4f8,0x4f9,0x4fa,0x4fb].map(r=>f.control(r).checked),[0x4f8,0x4f9,0x4fa,0x4fb].map(r=>Number(r===id)));
 }
});
test('live apply: Cancel puts back every changed byte, the mode and their stored options; an untouched option is not written',()=>{
 const f=fixture({mode:2});f.api.procedure('dlg',0x110,0,0);
 const opening=Object.fromEntries(Object.values(LIVE_BOXES).map(o=>[o,f.heap.bytes(f.shell,o,1)[0]]));
 for(const [key,offset] of Object.entries(LIVE_BOXES))click(f,Number(key),opening[offset]^1);
 click(f,0x3fb,opening[0x3ef]);click(f,0x3fb,opening[0x3ef]^1); //clicked three times: the value the dialog opened with is the one remembered
 f.api.procedure('dlg',0x111,0x4fa,0);f.api.procedure('dlg',0x111,0x4f8,0);assert.equal(f.shell.field4fc,1);
 f.log.length=0;assert.equal(f.api.procedure('dlg',0x111,2,0),0);
 for(const [offset,value] of Object.entries(opening))assert.equal(f.heap.bytes(f.shell,Number(offset),1)[0],value,Number(offset).toString(16));
 assert.equal(f.shell.field4fc,2);
 // Each byte with its stored option, in Shell order, then the mode; nothing saved as a whole.
 assert.deepEqual(f.log,[['write','Cover Mouse Hole',[opening[0x3ef]],1,3],['write','Want Banner Help',[opening[0x3f1]],1,3],['write','Want Door Locked',[opening[0x3f2]],1,3],['write','Start in Fullscreen',[opening[0x3f3]],1,3],
  ['write','Weather Enabled',[opening[0x4f8]],1,3],['write','Day-Night Mode',[2,0,0,0],4,3],['close',0]]);
 // Nothing clicked, or everything clicked back: Cancel writes nothing, as in the original.
 const g=fixture();g.api.procedure('dlg',0x110,0,0);const weather=g.heap.bytes(g.shell,0x4f8,1)[0];click(g,0x40b,weather^1);click(g,0x40b,weather);g.log.length=0;g.api.procedure('dlg',0x111,2,0);assert.deepEqual(g.log,[['close',0]]);
 // A value the game changed while the dialog was open (the pet door locks itself) is left alone unless its box was clicked.
 const h=fixture();h.api.procedure('dlg',0x110,0,0);const door=h.heap.bytes(h.shell,0x3f2,1);door[0]^=1;const moved=door[0];h.api.procedure('dlg',0x111,2,0);assert.equal(door[0],moved);
 // A clicked box whose byte the game turned back meanwhile: the byte is as it opened, but its stored option holds the
 // click's value, so Cancel stores the opening value again.
 const k=fixture();k.api.procedure('dlg',0x110,0,0);const lock=k.heap.bytes(k.shell,0x3f2,1),was=lock[0];click(k,0x404,was^1);lock[0]=was;k.log.length=0;
 k.api.procedure('dlg',0x111,2,0);assert.deepEqual(k.log,[['write','Want Door Locked',[was],1,3],['close',0]]);assert.equal(lock[0],was);
});
test('live apply: IDOK, which the caption X and Escape send for this dialog, keeps the changes and saves; a reopened dialog starts afresh',()=>{
 const f=fixture({mode:2});f.api.procedure('dlg',0x110,0,0);const holes=f.heap.bytes(f.shell,0x3ef,1),before=holes[0];
 click(f,0x3fb,before^1);f.api.procedure('dlg',0x111,0x4fb,0);f.log.length=0;f.api.procedure('dlg',0x111,1,0);
 assert.equal(holes[0],before^1);assert.equal(f.shell.field4fc,0);
 assert.deepEqual(f.log.filter(e=>e[0]!=='com'&&e[0]!=='class').map(e=>e[0]),['write','write','save','close']);
 // The next dialog's Cancel does not undo what the last one kept.
 f.api.procedure('dlg',2,0,0);f.api.procedure('dlg',0x110,0,0);f.log.length=0;f.api.procedure('dlg',0x111,2,0);assert.equal(holes[0],before^1);assert.equal(f.shell.field4fc,0);assert.deepEqual(f.log,[['close',0]]);
});
test('live apply: the dialog platform sends X and Escape as IDOK for General Options only; every other dialog keeps IDCANCEL',async()=>{
 // The platform itself runs in a browser (tests/petz/check_browser_native_options.py presses X and Escape there); here: its default and its one user.
 const {readFileSync}=await import('node:fs'),read=name=>readFileSync(new URL('../../web/petz/'+name,import.meta.url),'utf8'),platform=read('browser-intro-dialog-platform.js'),application=read('browser-native-application.js');
 assert.match(platform,/templateOverride=\(\)=>null,closeCommand=\(\)=>2,/,'IDCANCEL unless a game says otherwise');
 assert.match(platform,/const closeId=closeCommand\(\{module,id,entry\}\)/);
 assert.match(platform,/const cancel=lookup\(w\.hwnd,closeId\);if\(!cancel\|\|cancel\.enabled\)void command\(w,closeId,cancel\);/,'the caption X, after an unhandled WM_CLOSE');
 assert.match(platform,/if\(event\.key==='Escape'\)\{event\.preventDefault\(\);void command\(w,closeId\);\}/);
 assert.doesNotMatch(platform,/void command\(w,2[,)]/,'no other path sends a fixed IDCANCEL for X or Escape');
 assert.equal(application.match(/closeCommand:/g).length,1);assert.match(application,/closeCommand:\(\{entry\}\)=>entry===NATIVE_GENERAL_OPTIONS_DIALOG\?1:2,/);
});
test('live apply: the demo build still stops at its retail-only dialog before anything is written',()=>{
 const demo=fixture({retail:0});demo.api.procedure('dlg',0x110,0,0);const holes=demo.heap.bytes(demo.shell,0x3ef,1)[0];demo.control(0x3fb).checked=holes^1;
 assert.throws(()=>demo.api.procedure('dlg',0x111,0x3fb,0),/retail-only option dialog 172/);assert.equal(demo.heap.bytes(demo.shell,0x3ef,1)[0],holes);
});
test('Sounds On gates its two options, Reset turns the warnings back on, Help reaches 40a080',()=>{
 const f=fixture();f.api.procedure('dlg',0x110,0,0);f.control(0x3f8).checked=0;f.api.procedure('dlg',0x111,0x3f8,0);
 assert.equal(f.control(0x401).enabled,0);assert.equal(f.control(0x403).enabled,0);f.control(0x3f8).checked=1;f.api.procedure('dlg',0x111,0x3f8,0);assert.equal(f.control(0x401).enabled,1);
 f.api.procedure('dlg',0x111,0x473,0);assert.equal(f.heap.bytes(f.ssv,0x11,1)[0],1);
 assert.deepEqual([...f.heap.bytes(f.dlg,0x166,11)],[1,1,0,0,0,1,1,1,1,1,1]);assert.equal(f.heap.bytes(f.dlg,0x171,1)[0],0);
 f.api.procedure('dlg',0x111,9,0);assert.deepEqual(f.log.at(-1),['help',0]);
});
// The stored "Playpen Wallpaper" write of a name: the string with its terminator (SaveGlobals' type 1).
const wallpaperWrite=name=>['write','Playpen Wallpaper',[...name].map(c=>c.charCodeAt(0)).concat(0),name.length+1,1];
test('WM_PAINT previews the chosen wallpaper at its own size in 0x405 (Logo.bmp for the Logo row); 409fd0 moves pages by page+1 and WM_DESTROY frees the names',()=>{
 const f=fixture({wallpapers:['Bricks.bmp','autumn.bmp']});f.api.procedure('dlg',0x110,0,0);f.log.length=0;
 f.api.procedure('dlg',0xf,0,0);
 assert.deepEqual(f.log,[['draw',PAINT_DC,0x405,1,0]],'Petz 4 draws at the size of the picture (stretch 0)');assert.equal(f.control(0x3fe).text,'Logo');
 // SB_LINELEFT from the Logo row: Bricks.bmp. Port addition: the row is kept at once, without its ".bmp", with its stored option.
 f.log.length=0;f.api.procedure('dlg',0x114,0,f.control(0x3fc));
 assert.equal(f.world.global658fac,1);assert.equal(ansi(f.heap.bytes(f.shell,0x3f4,0x104)),'Bricks');
 assert.deepEqual(f.log,[['scroll',2,0x1c,4,1],wallpaperWrite('Bricks'),['draw','dc2',0x405,1,0]]);assert.equal(f.control(0x3fe).text,'Bricks');
 const g=fixture({wallpapers:['Bricks.bmp','autumn.bmp']});g.api.procedure('dlg',0x110,0,0);g.world.global658fac=0;g.log.length=0;
 g.api.procedure('dlg',0x114,3,g.control(0x3fc));assert.equal(g.world.global658fac,2); //SB_PAGERIGHT: 0+4+1, clamped to the last row
 assert.deepEqual(g.log,[['scroll',2,0x1c,4,2],['draw','dc2',0x405,1,0]],'Logo was already the stored wallpaper: nothing is written');
 g.api.procedure('dlg',0x114,(0<<16)|5,g.control(0x3fc));assert.equal(g.world.global658fac,0);assert.equal(ansi(g.heap.bytes(g.shell,0x3f4,0x104)),'autumn'); //SB_THUMBTRACK: the thumb's row
 g.log.length=0;g.api.procedure('dlg',0x114,4,g.control(0x3fc));assert.equal(g.world.global658fac,0);assert.deepEqual(g.log.filter(e=>e[0]==='write'),[],'SB_THUMBPOSITION keeps the row');
 g.world.global658fac=2;g.api.procedure('dlg',0x114,2,g.control(0x3fc));assert.equal(g.world.global658fac,0); //SB_PAGELEFT: 2-4-1, clamped to 0
 const names=g.world.global659530;g.api.procedure('dlg',2,0,0);assert.equal(g.world.globalHandle(names),null);
});
test('a disabled wallpaper is absent from both list passes and remains selected across unrelated options',()=>{
 const f=fixture({wallpaper:'Bricks',wallpapers:['Bricks.bmp','Stars.bmp']});
 f.world.nativeContentSwitch={has:(folder,name)=>folder==='wallpapers'&&name==='Bricks.bmp'};
 f.api.procedure('dlg',0x110,0,0);
 assert.deepEqual(f.control(0x3fc).range,[0,1]);
 assert.equal(ansi(f.heap.bytes(f.world.global659530,0,0x104)),'Stars.bmp');
 assert.equal(f.world.global658fac,1);
 f.api.procedure('dlg',0x111,1,0);
 assert.equal(ansi(f.heap.bytes(f.shell,0x3f4,0x104)),'Bricks');
 const g=fixture({wallpaper:'Bricks',wallpapers:['Bricks.bmp','Stars.bmp']});
 g.world.nativeContentSwitch=f.world.nativeContentSwitch;
 g.api.procedure('dlg',0x110,0,0);g.api.procedure('dlg',0x114,0,g.control(0x3fc));g.api.procedure('dlg',0x111,1,0);
 assert.equal(ansi(g.heap.bytes(g.shell,0x3f4,0x104)),'Stars');
});
test('a wallpaper scroll reloads the Playpen at once when the game is there, and Cancel puts the opening wallpaper back',async()=>{
 const {NATIVE_PLAYPEN_AREA_TABLES}=await import('../../web/petz/native-playpen-area-tables.js');
 const f=fixture({wallpapers:['Bricks.bmp','autumn.bmp']}),loads=[];f.api.procedure('dlg',0x110,0,0);
 f.world.loadNativePlaypenBackground4ae1b0=area=>loads.push([area,ansi(f.heap.bytes(f.shell,0x3f4,0x104))]);
 // Another room answers +fc false: nothing is reloaded there.
 f.world.global66a820={field0:{name:'a room'}};f.api.procedure('dlg',0x114,0,f.control(0x3fc));assert.deepEqual(loads,[]);
 const playpen={field0:NATIVE_PLAYPEN_AREA_TABLES.root};f.world.global66a820=playpen;
 f.api.procedure('dlg',0x114,0,f.control(0x3fc));assert.deepEqual(loads,[[playpen,'autumn']]);
 f.log.length=0;f.api.procedure('dlg',0x111,2,0);
 assert.equal(ansi(f.heap.bytes(f.shell,0x3f4,0x104)),'Logo','Cancel: the wallpaper the window opened with');
 assert.deepEqual(f.log,[wallpaperWrite('Logo'),['close',0]]);assert.deepEqual(loads.at(-1),[playpen,'Logo']);
 // IDOK keeps the chosen wallpaper: it checks the file is an 8-bit bitmap, saves the globals and reloads the Playpen.
 const g=fixture({wallpapers:['Bricks.bmp']});g.api.procedure('dlg',0x110,0,0);g.world.global66a820=playpen;const reloads=[];g.world.loadNativePlaypenBackground4ae1b0=area=>reloads.push(area);
 g.api.procedure('dlg',0x114,0,g.control(0x3fc));g.log.length=0;g.api.procedure('dlg',0x111,1,0);
 assert.equal(ansi(g.heap.bytes(g.shell,0x3f4,0x104)),'Bricks');assert.deepEqual(g.log.filter(e=>e[0]==='save'||e[0]==='close'),[['save',true],['close',0]]);assert.equal(reloads.length,2);
 // A wallpaper that is not 8-bit would need the original's refusal message, a boundary: no shipped wallpaper is one.
 const h=fixture({wallpapers:[['Deep.bmp',24]]});h.api.procedure('dlg',0x110,0,0);h.api.procedure('dlg',0x114,0,h.control(0x3fc));
 assert.throws(()=>h.api.procedure('dlg',0x111,1,0),/8-bit wallpaper message 0x1b/);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('40aa60 reports no Startup shortcut because CoCreateInstance fails in the browser',()=>{
 const f=fixture();for(const mode of [0,1,2])assert.equal(f.api.startupShortcut(mode),0);
 assert.deepEqual(f.log.slice(0,3),[['com',1],['class','1 14 2 0 0 0 0 0 c0 0 0 0 0 0 0 46','ee 14 2 0 0 0 0 0 c0 0 0 0 0 0 0 46',1,null],['com',-1]]);
 f.api.procedure('dlg',0x110,0,0);f.control(0x3ff).checked=1;f.api.procedure('dlg',0x111,1,0);assert.deepEqual(f.log.at(-1),['close',0]);
});
test('4b2df0 reaches ErrorMessage 401380 type 6 for rundll32.exe when ShellExecuteA finds no program',()=>{
 const f=fixture(),calls=[];initializeNativeErrorMessageGlobals(f.world,f.heap);f.world.getNativeErrorMessageStackBytes=n=>new Uint8Array(n);
 for(const name of ['findWindowA','getSystemDirectoryA','writePrivateProfileStringA','regCreateKeyExA','systemParametersInfoA','shellExecuteA']){const base=f.world[name]??((...a)=>87);f.world[name]=(...a)=>{calls.push([name,...a.map(x=>x instanceof Uint8Array?ansi(x):x)]);return base(...a);};}
 const task=createNativeScreenSaverOptions(f.world).open(),intent=task.next().value;
 assert.deepEqual(calls.map(c=>c[0]),['findWindowA','getSystemDirectoryA','writePrivateProfileStringA','regCreateKeyExA','systemParametersInfoA','shellExecuteA']);
 assert.deepEqual(calls[0],['findWindowA','#32770','Display Properties']);assert.deepEqual(calls[2],['writePrivateProfileStringA','boot','SCRNSAVE.EXE','\\Petz 5.scr','SYSTEM.INI']);
 assert.deepEqual(calls[3].slice(0,3),['regCreateKeyExA',0x80000001,'Control Panel\\desktop']);assert.deepEqual(calls[4],['systemParametersInfoA',0x11,1,null,1]);
 assert.deepEqual(calls[5].slice(2),['open','rundll32.exe','shell32.dll,Control_RunDLL desk.cpl,10,1',null,1]);
 assert.equal(intent.kind,'message-box');assert.equal(ansi(intent.title),'Error Opening Screen Saver Options');assert.equal(intent.flags,0x2010);
 assert.equal(ansi(intent.message),'Error trying to open the Display Properties Control Panel:  File Not Found\n\r\n\rFile = rundll32.exe.');
 assert.equal(f.world.global6696c0,6);assert.equal(task.next(1).done,true);assert.equal(f.heap.stackDiagnostics().frames,0);
 // Other ShellExecuteA results: 8 names "an unknown number of" (type 1), others their number (type 11); >32 succeeds.
 for(const [result,type,text] of [[8,1,'an unknown number of'],[31,0xb,'31'],[0,0xb,'0']]){const g=fixture();initializeNativeErrorMessageGlobals(g.world,g.heap);g.world.getNativeErrorMessageStackBytes=n=>new Uint8Array(n);g.world.shellExecuteA=()=>result;const t=createNativeScreenSaverOptions(g.world).open();t.next();assert.equal(g.world.global6696c0,type);assert.equal(ansi(g.world.global6444a8),text);}
 const ok=fixture();ok.world.shellExecuteA=()=>42;assert.equal(createNativeScreenSaverOptions(ok.world).open().next().done,true);
});

test('native IDOK and IDCANCEL both return zero; explicit command intent keeps the browser previews only on IDOK',async()=>{
 const {createBrowserGeneralOptionsExtension}=await import('../../web/petz/browser-general-options-extension.js');
 const doc={createElement:tag=>({tag,style:{},dataset:{},children:[],listeners:{},setAttribute(){},appendChild(child){this.children.push(child);},addEventListener(name,fn){this.listeners[name]=fn;}})};
 for(const commandId of [1,2]){
  const f=fixture(),setting={enabled:false,set(value){this.enabled=value;}},node=createBrowserGeneralOptionsExtension({rateOverlay:setting})(doc);
  const box=node.children.find(child=>child.tag==='label').children[0];box.checked=true;box.listeners.change();assert.equal(setting.enabled,true);
  let returned=null;f.world.closeNativeIntroDialog401ef0=(_h,result)=>{returned=result;node.finish(result,null,{commandId});return 1;};
  f.api.procedure('dialog',0x110,0,0);f.api.procedure('dialog',0x111,commandId,0);
  assert.equal(returned,0,'native EndDialog result does not identify OK');assert.equal(setting.enabled,commandId===1);f.api.procedure('dialog',2,0,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('IDOK leaves an option whose box the port layout hides at its current value instead of the box state',()=>{
 // Auto Save Photos and Include Background In Photos (and Sound Effects) are hidden by browserGeneralOptionsLayout; the Petz Photo
 // dialog may change them while General Options is open. OK must not write back what the hidden box was given at WM_INITDIALOG.
 const f=fixture(),hidden=new Set([0x3fa,0x402,0x3f8,0x401,0x403]);f.world.isWindowVisible=c=>hidden.has(c.id)?0:1;f.api.procedure('dlg',0x110,0,0);
 const before=Object.fromEntries(Object.entries(BOXES).map(([id,offset])=>[id,f.heap.bytes(f.shell,offset,1)[0]]));
 for(const id of [0x3fa,0x402])f.heap.bytes(f.shell,BOXES[id],1)[0]^=1; //changed by the photo dialog meanwhile
 for(const id of Object.keys(BOXES))f.control(+id).checked=1;
 f.api.procedure('dlg',0x111,1,0);
 for(const [id,offset] of Object.entries(BOXES))assert.equal(f.heap.bytes(f.shell,offset,1)[0],hidden.has(+id)?(+id===0x3fa||+id===0x402?before[id]^1:before[id]):1,Number(id).toString(16));
 // Cancel stores nothing either way.
 const g=fixture();g.world.isWindowVisible=()=>0;g.api.procedure('dlg',0x110,0,0);const kept=Object.values(BOXES).map(o=>g.heap.bytes(g.shell,o,1)[0]);for(const id of Object.keys(BOXES))g.control(+id).checked=1;g.api.procedure('dlg',0x111,2,0);assert.deepEqual(Object.values(BOXES).map(o=>g.heap.bytes(g.shell,o,1)[0]),kept);
});
