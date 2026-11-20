import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeEditorGlobals} from '../../web/petz/native-editor-globals.js';
import {nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
import {createNativeEditorPropertyPages} from '../../web/petz/native-editor-property-pages.js';
import {NATIVE_EDITOR_SOUND_LIST_PROCEDURE} from '../../web/petz/native-editor-sounds.js';

// Real heap, Editor statics, sound list (100112f0, 1000f910) and combo arms; Win32 is a recorded stand-in.
const module={container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'};
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const DIALOG={dialog:1},LIST={list:1};
function fixture(page){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),calls=[],rows=[],selected=new Set(),state={pos:0,proc:{default:1}};
 const string=s=>{const p=heap.hostServices.allocateNativePetConstruction(s.length+1);heap.bytes(p).set(ansi(s));return p;};
 const shell={field38:string('C:\\Petz 5'),field518:1,flag554:0};
 const world={...heap.hostServices,...createNativeEditorGlobals(heap,module).hostServices,getShlGlobals:()=>shell,getNativeEditorSoundsStackBytes:(_o,n)=>new Uint8Array(n),getNativePetSaveStackBytes:n=>new Uint8Array(n),getNativeEditorMediaStackBytes:(_o,n)=>new Uint8Array(n),updateInitGasGuage(){},
  global6587c0:heap.hostServices.allocateNativePetConstruction(0x20)};
 const area=heap.hostServices.allocateNativePetConstruction(0x102c);Object.defineProperty(area,'field0',{value:nativeEditorAreaTables(module).root});world.global66a800=area;
 const v=createNativeHeapRecordViews(heap,area),d=new DataView(heap.bytes(area).buffer,heap.bytes(area).byteOffset,0x102c);
 const pointer=(o,p)=>{v.pointers.add(o);v.record(o,4).field0=p;},list=(o,names)=>{const data=heap.hostServices.allocateNativePetConstruction(Math.max(names.length,1)*4);names.forEach((n,i)=>heap.writePointer(data,i*4,string(n)));pointer(o,data);d.setInt32(o+4,names.length,true);d.setInt32(o+8,names.length,true);};
 list(0xc94,['Bird1.wav']);for(let g=0;g<4;g++)list(0xd44+g*12,g===2?['WIND1.WAV']:[]);
 list(0xfc8,['NONE','Light','Dirt','Sand','Water']);list(0xfd4,['NONE','Light','Dark','Grass']);
 list(0xfe0,['Rock','Firm','Springy','Bouncy','Rubber']);list(0x1008,['Ten Seconds','Minute','Hour']);d.setInt32(0xf0c,3,true);
 pointer(0xfb8,string('\\resource\\playscene editor\\'));d.setInt32(0xdd4,page,true);
 const files=['Bird1.wav','Wind1.wav'],wav=ansi('RIFF\x10\0\0\0WAVEfmt ');let found=null;
 Object.assign(world,{
  getDlgItem:(hwnd,id)=>id===0x4dd?LIST:{id},getWindowLongA:()=>state.proc,setWindowLongA:(_h,_i,value)=>{const old=state.proc;state.proc=value;return old;},
  sendMessageA:(_h,m,w,l)=>{if(m===0x180){rows.push(text(heap.bytes(l)));return rows.length-1;}if(m===0x1a2){const s=text(heap.bytes(l)).toLowerCase();return rows.findIndex(r=>r.toLowerCase()===s);}
   if(m===0x185){if(l===-1)rows.forEach((_,i)=>w?selected.add(i):selected.delete(i));else w?selected.add(l):selected.delete(l);return 0;}
   if(m===0x190)return selected.size;if(m===0x191){const out=new DataView(heap.bytes(l).buffer,heap.bytes(l).byteOffset);[...selected].sort((a,b)=>a-b).forEach((x,i)=>out.setInt32(i*4,x,true));return selected.size;}
   if(m===0x189){heap.bytes(l).set(ansi(rows[w]));return rows[w].length;}throw Error('list message '+m);},
  sendDlgItemMessageA:(h,id,m,w,l)=>{calls.push(['send',id,m,w,m===0x143||m===0x1a2?text(heap.bytes(l)):l]);if(id===0x4dd)return world.sendMessageA(LIST,m,w,l);
   if(m===0x405){state.pos=Math.max(0,Math.min(100,l));return 0;}if(m===0x400)return state.pos;if(m===0x147)return id===0x4da?d.getInt32(0xc84,true):d.getInt32(0xc88,true);return 0;},
  setDlgItemInt:(h,id,value,signed)=>{calls.push(['int',id,value,signed]);return 1;},setDlgItemTextA:(h,id,s)=>{calls.push(['text',id,text(heap.bytes(s))]);return 1;},checkDlgButton:(h,id,on)=>{calls.push(['check',id,on]);return 1;},
  getCurrentDirectoryA:(_n,out)=>{out[0]=0;return 0;},setCurrentDirectoryA:()=>1,
  findFirstFileA:(_p,out)=>{found=[...files];out.fill(0);out.set(ansi(found.shift()),44);return 1;},findNextFileA:(_s,out)=>{if(!found.length)return 0;out.fill(0);out.set(ansi(found.shift()),44);return 1;},findClose:()=>1,
  createFileA:()=>({at:0}),getFileSize:()=>wav.length,readFile:(handle,b,n,read)=>{b.set(wav.subarray(handle.at,handle.at+n));handle.at+=n;read.value=n;return 1;},closeHandle:()=>1,
  global66a338:'cursor',global66acf8:'empty',notifyNativeEditorEvent4cefd0:(...a)=>calls.push(['event',...a])});
 return{heap,world,area,d,calls,rows,selected,state,string,pages:createNativeEditorPropertyPages(world)};}
const sends=(calls,id)=>calls.filter(c=>c[0]==='send'&&c[1]===id).map(c=>c.slice(2));

test('page 8 (10011a05): range 0..100, position +c90, ticks every 20, then +c90 = TBM_GETPOS, SetDlgItemInt(0x4e1, unsigned) and the label +fe0[(5 * pos) / 101]',()=>{
 for(const [value,label]of[[50,'Springy'],[100,'Rubber'],[0,'Rock'],[150,'Rubber']]){const f=fixture(8);f.d.setInt32(0xc90,value,true);const send=f.world.sendDlgItemMessageA;f.world.sendDlgItemMessageA=()=>assert.fail('the arm uses the SendDlgItemMessageA loaded at 100117d4');
  f.pages.initialize(f.area,DIALOG,8,send,()=>assert.fail('no checkbox on page 8'),null);
  assert.deepEqual(f.calls,[['send',0x4de,0x406,1,0x640000],['send',0x4de,0x405,1,value],['send',0x4de,0x414,0x14,0],['send',0x4de,0x400,0,0],['int',0x4e1,Math.min(value,100),0],['text',0x4e2,label]]);
  assert.equal(f.d.getInt32(0xc90,true),Math.min(value,100));}});

test('page 7 (10011910) is the sound list of +c94 only; page 11 continues with the footprint, hole and bounciness arms, the reloaded CheckDlgButton for Rollable and Growable',()=>{
 const seven=fixture(7);seven.pages.initialize(seven.area,DIALOG,7,seven.world.sendDlgItemMessageA,()=>assert.fail('page 7 checks nothing'),null);
 assert.deepEqual(seven.rows,['Bird1.wav','Wind1.wav']);assert.deepEqual([...seven.selected],[0]);assert.equal(seven.state.proc,NATIVE_EDITOR_SOUND_LIST_PROCEDURE);assert.equal(seven.calls.some(c=>c[1]!==0x4dd),false);
 const f=fixture(11),checks=[];f.d.setInt32(0xc84,2,true);f.d.setInt32(0xc88,3,true);f.d.setInt32(0xc90,40,true);f.heap.bytes(f.area)[0xc8c]=1;f.heap.bytes(f.area)[0xc8d]=2;
 f.world.checkDlgButton=(h,id,on)=>{checks.push([id,on]);return 1;};
 f.pages.initialize(f.area,DIALOG,11,f.world.sendDlgItemMessageA,()=>assert.fail('100119ff reloads CheckDlgButton'),null);
 assert.deepEqual(sends(f.calls,0x4da),[[0x143,0,'NONE'],[0x143,0,'Light'],[0x143,0,'Dirt'],[0x143,0,'Sand'],[0x143,0,'Water'],[0x14e,2,0],[0x147,0,0]]);
 assert.deepEqual(sends(f.calls,0x4e5),[[0x143,0,'NONE'],[0x143,0,'Light'],[0x143,0,'Dark'],[0x143,0,'Grass'],[0x14e,3,0],[0x147,0,0]]);
 assert.deepEqual(f.calls.filter(c=>c[0]!=='send'),[['int',0x4e1,40,0],['text',0x4e2,'Firm']]);assert.deepEqual(checks,[[0x4d2,1],[0x4e6,0]]); //Growable is +c8d == 1, so 2 shows unchecked
 assert.equal(f.d.getInt32(0xdd8,true),1);assert.equal(f.d.getInt32(0xddc,true),0);assert.equal(f.heap.readPointer(f.area,0xd3c),null);assert.equal(f.calls.some(c=>c[0]==='event'),false); //no preview off pages 5 and 6
 const stop=fixture(11);stop.world.setDlgItemInt=()=>{stop.d.setInt32(0xdd4,8,true);return 1;};stop.pages.initialize(stop.area,DIALOG,11,stop.world.sendDlgItemMessageA,()=>assert.fail('stopped'),null);assert.equal(stop.calls.some(c=>c[0]==='check'),false);}); //every arm reads +dd4 again

test('page 16 (10011ae9): the +f04 group in the list, its radio button, the period trackbar into +d74[+f04] and a freed copy of the +1008 label in 0x4de',()=>{
 const f=fixture(16);f.d.setInt32(0xf04,2,true);f.d.setInt32(0xd7c,62,true);const before=f.heap.diagnostics().heapAllocations,checks=[];
 const v=createNativeHeapRecordViews(f.heap,f.heap.registerStackStorage(new Uint8Array(4)));v.pointers.add(0);const cell=v.record(0,4);
 f.pages.initialize(f.area,DIALOG,16,()=>assert.fail('10011b28 reloads SendDlgItemMessageA'),(h,id,on)=>{checks.push([id,on]);return 1;},cell);
 assert.deepEqual([...f.selected],[1]);assert.deepEqual(checks,[[0x4f8,0],[0x4f9,0],[0x4fa,1],[0x4fb,0]]);
 assert.deepEqual(sends(f.calls,0x4f1),[[0x406,1,0x640000],[0x405,1,62],[0x400,0,0]]);assert.deepEqual(f.calls.filter(c=>c[0]==='text'),[['text',0x4de,'Minute']]); //(62 * 2) / 100 = 1
 assert.equal(f.heap.diagnostics().heapAllocations,before+0); //the label copy is freed
});

test('the group buttons (10012f60) store the old group, switch +f04, select the new group by name and show its period; WM_HSCROLL and WM_VSCROLL read their trackbars',()=>{
 const f=fixture(16);f.d.setInt32(0xf04,0,true);f.d.setInt32(0xd7c,85,true);f.pages.initialize(f.area,DIALOG,16,null,()=>1,{field0:null});f.selected.add(0);f.calls.length=0;
 f.pages.selectGroup(f.area,DIALOG,0x4fa);
 const g0=f.heap.readPointer(f.area,0xd44);assert.equal(f.d.getInt32(0xd48,true),1);assert.equal(text(f.heap.bytes(f.heap.readPointer(g0,0))),'Bird1.wav'); //1000f910 into group 0 first
 assert.equal(f.d.getInt32(0xf04,true),2);assert.deepEqual([...f.selected],[1]);
 assert.deepEqual(f.calls.filter(c=>c[0]==='send'&&c[2]!==0x190&&c[2]!==0x191&&c[2]!==0x189).map(c=>c.slice(1)),[[0x4dd,0x185,0,-1],[0x4dd,0x1a2,-1,'WIND1.WAV'],[0x4dd,0x185,1,1],[0x4f1,0x405,1,85],[0x4f1,0x400,0,0]]);
 assert.deepEqual(f.calls.filter(c=>c[0]==='text'),[['text',0x4de,'Minute']]);assert.equal(f.d.getInt32(0xd7c,true),85);
 f.calls.length=0;f.state.pos=30;f.pages.scrollPeriod(f.area,DIALOG);assert.equal(f.d.getInt32(0xd7c,true),30);assert.deepEqual(f.calls.filter(c=>c[0]==='text'),[['text',0x4de,'Ten Seconds']]);
 f.calls.length=0;f.state.pos=70;f.pages.scrollBounciness(f.area,DIALOG);assert.equal(f.d.getInt32(0xc90,true),70);assert.deepEqual(f.calls,[['send',0x4de,0x400,0,0],['int',0x4e1,70,0],['text',0x4e2,'Bouncy']]);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});
