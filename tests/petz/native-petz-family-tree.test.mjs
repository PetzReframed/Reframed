import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativePetIdentityInfo} from '../../web/petz/native-pet-identity-info.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createBrowserUuidPlatform} from '../../web/petz/browser-uuid-platform.js';
import {createNativeFamilyTree,initializeNativeFamilyTreeGlobals,NATIVE_FAMILY_TREE_WINDOW,NATIVE_FAMILY_TREE_CLASS} from '../../web/petz/native-petz-family-tree.js';
import {createNativePetzProfile,initializeNativePetzProfileGlobals} from '../../web/petz/native-petz-profile.js';
import {familyTreeViewport} from '../../web/petz/browser-family-tree.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
// The Petz Profile's Family Tree window 413dc0/4137b0 and its drawing 4135b0/413260/413430 against the
// recovered instruction order: every GDI call with its arguments, the scroll arithmetic and the loop's end.
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
const i32=(b,o)=>new DataView(b.buffer,b.byteOffset,b.length).getInt32(o,true);
const rect=b=>[0,4,8,12].map(o=>i32(b,o));
// A kitten (in the roster, index 1) whose mother (index 0) is in the roster and whose father is not.
const DC=Object.freeze({dc:'tree'});
function family(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),calls=[],world={},identity=createNativePetIdentityInfo(world);
 const alloc=n=>heap.registerStaticStorage(new Uint8Array(n));
 Object.assign(world,{allocateNativePetConstruction:alloc,freeNativePetConstruction:()=>{},getNativeRuntimeMemory:()=>heap,nextUnixTime:()=>0});
 const ancestry=(name,breed,adopter,time,sex,guid)=>{const a=identity.constructAncestry(alloc(0x34),sex,0);identity.setAncestryName(a,name);identity.setAncestryBreed(a,breed);identity.setAncestryAdopter(a,adopter);a.field14=time;a.field1c.set(guid);return a;};
 const mother=ancestry('Mom','Siamese','owner',1000,1,new Uint8Array(16).fill(1)),father=ancestry('Dad','BWShorthair','owner',2000,0,new Uint8Array(16).fill(2));
 const kitten=ancestry('Kit','Siamese','owner',3000,1,new Uint8Array(16).fill(3));kitten.field2c=2;heap.writePointer(kitten,0,mother);heap.writePointer(kitten,4,father);
 const rows=alloc(2*0x430),refs=alloc(32),pictures=[];
 for(const [i,[name,guid,anc]] of [['Mom',1,mother],['Kit',3,kitten]].entries()){
  heap.bytes(rows,i*0x430+2,4).set(ansi(name));heap.bytes(rows,i*0x430+0x320,16).fill(guid);
  const info=Object.assign(alloc(0x1408),{field5bbb4:anc,field5bbb8:{field4:ansi('owner')}}),picture=alloc(4);heap.writePointer(picture,0,{bitmap:name});heap.writePointer(info,0x1404,picture);heap.writePointer(refs,i*16+12,info);pictures.push(picture);
 }
 const record=(name,result)=>(...args)=>{calls.push([name,...args]);return typeof result==='function'?result(...args):result;};
 const tm=new Uint8Array(36),d=new DataView(tm.buffer);d.setInt32(12,5,true);d.setInt32(16,9,true);d.setInt32(20,126,true);
 Object.assign(world,{global66aa00:rows,global66aa10:refs,global66aa04:2,global6626a8:{palette:true},global6658d0:{dataFile:true},getShlGlobals:()=>({field518:{module:true},field534:{icon:true}}),
  getNativeApplicationGlobals:(()=>{const g=alloc(0x30);new DataView(g.buffer,g.byteOffset,0x30).setInt32(0x14,100,true);[[0x18,100],[0x1c,600],[0x20,600]].forEach(([o,v])=>new DataView(g.buffer,g.byteOffset,0x30).setInt32(o,v,true));return()=>g;})(),
  sprintf:createNativeApplicationSplashCrt().hostServices.sprintf,uuidEqual:createBrowserUuidPlatform().hostServices.uuidEqual,localtime:()=>tm,
  getNativeCasePetDisplayName4db140:i=>ansi(['Siamese','Siamese'][i]),resolveNativeSavedBreedDisplay4bb9b0:name=>name===father.fieldc?ansi('B+W Shorthair'):name,
  loadStringA:record('loadStringA',(_m,id,out)=>{if(id===0x1c02){out.set(ansi('unknown'));return 7;}out.set(ansi('%s\r\n%s\r\n%s\r\n%s'));return 11;}),getDC:record('getDC',DC),releaseDC:record('releaseDC',1),
  drawTextA:record('drawTextA',(_dc,p,n,_r,flags)=>flags===0x401?64:16),loadNativeFamilyTreeBitmap43d350:record('loadBitmap',{bitmap:'unknown'}),defWindowProcA:record('defWindowProcA',0),
  beginPaint:record('beginPaint',(_h,ps)=>{heap.writePointer(ps,0,DC);new DataView(ps.buffer,ps.byteOffset,64).setInt32(4,1,true);[[8,0],[12,0],[16,476],[20,457]].forEach(([o,v])=>new DataView(ps.buffer,ps.byteOffset,64).setInt32(o,v,true));return 'dc';}),
  endPaint:record('endPaint',1),selectPalette:record('selectPalette',{palette:'old'}),realizePalette:record('realizePalette',0),getStockObject:record('getStockObject',{brush:'white'}),fillRect:record('fillRect',1),
  setWindowOrgEx:record('setWindowOrgEx',(_dc,x,y)=>{world.origin=[x,y];return 1;}),getWindowOrgEx:record('getWindowOrgEx',(_dc,out)=>{new DataView(out.buffer,out.byteOffset,8).setInt32(0,world.origin[0],true);new DataView(out.buffer,out.byteOffset,8).setInt32(4,world.origin[1],true);return 1;}),
  getObjectA:record('getObjectA',(_b,_n,out)=>{const v=new DataView(out.buffer,out.byteOffset,24);v.setInt32(4,108,true);v.setInt32(8,80,true);return 24;}),createCompatibleDC:record('createCompatibleDC','mem'),selectObject:record('selectObject',(_dc,h)=>h?.pen?'oldpen':'old'),bitBlt:record('bitBlt',1),deleteDC:record('deleteDC',1),
  createPen:record('createPen',(_s,w,c)=>({pen:[w,c]})),moveToEx:record('moveToEx',1),lineTo:record('lineTo',1),deleteObject:record('deleteObject',1),
  setScrollInfo:record('setScrollInfo',1),setScrollPos:record('setScrollPos',0),getClientRect:record('getClientRect',(_h,out)=>{new DataView(out.buffer,out.byteOffset,16).setInt32(8,476,true);new DataView(out.buffer,out.byteOffset,16).setInt32(12,457,true);return 1;}),scrollWindowEx:record('scrollWindowEx',2),
  isIconic:record('isIconic',0),getWindowRect:record('getWindowRect',1),showWindow:record('showWindow',0),updateWindow:record('updateWindow',1),postQuitMessage:record('postQuitMessage'),
  registerClassA:record('registerClassA',1),unregisterClassA:record('unregisterClassA',0),loadCursorA:record('loadCursorA',{cursor:'arrow'}),createWindowExA:record('createWindowExA','tree'),writeNativeShellOption477ab0:record('writeOption',1)});
 initializeNativeFamilyTreeGlobals(world,heap);
 return {heap,world,calls,mother,father,kitten,pictures};
}
function create(f,generations=2){const tree=createNativeFamilyTree(f.world),cs=f.heap.registerStaticStorage(new Uint8Array(48)),p=f.heap.registerStaticStorage(new Uint8Array(4));new DataView(p.buffer,p.byteOffset,4).setInt32(0,generations<<16|1,true);f.heap.writePointer(cs,0,p);f.calls.length=0;assert.equal(tree.procedure('tree',1,0,cs),0);return tree;}
test('413240 and WM_CREATE: the measured cell, the generations, the extents and bitmap 0x1fd',()=>{
 const f=family();assert.equal(f.world.global658adc,70);
 create(f,8);const w=f.world;
 assert.deepEqual(f.calls.map(c=>c[0]),['loadStringA','getDC','drawTextA','loadBitmap','releaseDC','defWindowProcA']);
 assert.equal(f.calls[0][2],0x1b5b);assert.equal(f.calls[0][4],0x32);
 const draw=f.calls[2];assert.equal(text(draw[2]),'Calc\r\nThe\r\nHeight\r\nNow');assert.equal(draw[3],22);assert.deepEqual(rect(draw[4]),[0,0,1000,1000]);assert.equal(draw[5],0x401);
 assert.deepEqual(f.calls[3].slice(2),[0x1fd,w.global6626a8]);
 assert.equal(w.global658f2c,1);assert.equal(w.global658ae0,2); //min(8 requested, AncestryInfo +2c = 2)
 assert.equal(w.global63b470,84);assert.equal(w.global658adc,87);assert.equal(w.global6590e0,-1);
 assert.equal(w.global658e04,2*0xd1-0x15);assert.equal(w.global658f14,2*87*2+0x78);
});
test('WM_SIZE centres the tree once and sets both window scroll bars with SIF_ALL | SIF_DISABLENOSCROLL',()=>{
 const f=family(),tree=create(f),w=f.world;f.calls.length=0;
 tree.procedure('tree',5,0,(457<<16)|476);
 const [h,v]=f.calls.filter(c=>c[0]==='setScrollInfo');
 assert.equal(w.global659210,476);assert.equal(w.global658f9c,w.global658e04-476);assert.equal(w.global658a8c,w.global658f14-457);
 assert.equal(w.global6590e0,0);assert.equal(w.global659214,Math.trunc((w.global658f14-457)/2));
 assert.deepEqual([h[2],h[4]],[0,1]);assert.deepEqual([v[2],v[4]],[1,1]);
 assert.deepEqual(f.calls.map(c=>c[0]),['setScrollInfo','setScrollInfo','isIconic','getWindowRect','defWindowProcA']);
 w.global659214=7;tree.procedure('tree',5,0,(300<<16)|200);assert.equal(w.global659214,7);
});
test('Fit Tree centres the overview independently of the actual-size scroll position',()=>{
 const tree={width:606,height:800};
 const view=familyTreeViewport(tree,490,440,116,180,true);
 assert.equal(view.left,0);assert.equal(view.top,0);
 assert.equal(view.scale,490/606);assert.equal(view.step,440/800);
 assert.deepEqual(familyTreeViewport(tree,490,440,116,180,false),{left:-116,top:-180,scale:1,step:1});
 assert.deepEqual(familyTreeViewport(tree,800,900,0,0,true),{left:97,top:50,scale:1,step:1});
 const deep={width:8*209-21,height:128*192+32};
 const {top,step}=familyTreeViewport(deep,490,440,0,9000,true);
 assert.equal(top,0);assert.ok((deep.height-16)*step<440);
});
test('the browser gets the same relatives, dates and portraits without changing the family records',()=>{
 const f=family(),w=f.world,frames=[];
 f.mother.field14=0;
 w.presentFamilyTree=(hwnd,tree)=>frames.push({hwnd,...tree});
 const tree=create(f,8),source=[f.kitten,f.mother,f.father],before=source.map(pet=>f.heap.bytes(pet,0,0x34).slice());
 tree.procedure('tree',5,0,(438<<16)|482);
 tree.procedure('tree',0xf,0,0);
 const {hwnd,cards,generations,width,height}=frames[0];
 assert.equal(hwnd,'tree');assert.equal(generations,2);
 assert.equal(width,w.global658e04);assert.equal(height,w.global658f14);
 assert.deepEqual(cards.map(card=>card.fields[0]),[f.kitten,f.mother,f.father].map(pet=>text(pet.field8)));
 assert.equal(cards[1].fields[2],'unknown');
 assert.deepEqual(cards[2].fields.slice(1),['B+W Shorthair','October 5, 2026','owner']);
 assert.deepEqual(cards.map(card=>card.sex),source.map(pet=>pet.flag31));
 assert.equal(cards[0].bitmap,f.heap.readPointer(f.pictures[1],0));
 assert.equal(cards[1].bitmap,f.heap.readPointer(f.pictures[0],0));
 assert.equal(cards[2].bitmap,null);
 assert.deepEqual(cards.map(card=>[card.x,card.y,card.rise]),[[94,height/2,w.global658adc],[303,height/2-w.global658adc,0],[303,height/2+w.global658adc,0]]);
 assert.equal(f.calls.some(c=>c[0]==='bitBlt'),false);
 tree.procedure('tree',5,0,(190<<16)|210);
 tree.procedure('tree',0x115,7,0);tree.procedure('tree',0x114,7,0);
 assert.deepEqual([w.global6590e0,w.global659214],[width-210,height-190]);
 tree.procedure('tree',5,0,(600<<16)|600);
 assert.deepEqual([w.global6590e0,w.global659214],[0,0]);
 assert.deepEqual(source.map(pet=>f.heap.bytes(pet,0,0x34).slice()),before);
});
test('WM_PAINT draws the kitten, the connector and both parents in the original GDI order',()=>{
 const f=family(),tree=create(f),w=f.world;tree.procedure('tree',5,0,(457<<16)|476);f.calls.length=0;
 w.global659214=-200;tree.procedure('tree',0xf,0,0); //a negative origin keeps every node inside rcPaint
 const names=f.calls.map(c=>c[0]),cell=w.global658adc,y=Math.trunc(w.global658f14/2)-0x28;
 assert.deepEqual(names.slice(0,6),['beginPaint','selectPalette','realizePalette','getStockObject','fillRect','setWindowOrgEx']);
 assert.deepEqual(f.calls[5].slice(2,4),[0,-200]);assert.deepEqual(names.slice(-2),['selectPalette','endPaint']);
 // One node: GetWindowOrgEx, GetObjectA, BitmapBlt (GetObjectA, CreateCompatibleDC, SelectObject, BitBlt, SelectObject,
 // DeleteDC), pen, five lines, pen restore and delete, then the text.
 const node=['getWindowOrgEx','getObjectA','getObjectA','createCompatibleDC','selectObject','bitBlt','selectObject','deleteDC','createPen','selectObject','moveToEx','lineTo','lineTo','lineTo','lineTo','selectObject','deleteObject','drawTextA'];
 const links=['getWindowOrgEx','createPen','selectObject','moveToEx','lineTo','lineTo','lineTo','moveToEx','lineTo','lineTo','selectObject','deleteObject'];
 assert.deepEqual(names.slice(6,-2),[...node,...links,...node,...node]);
 const at=(name,i)=>f.calls.filter(c=>c[0]===name)[i];
 assert.deepEqual(at('bitBlt',0).slice(2),[0x5e-0x36,y-0x28,108,80,'mem',0,0,0xcc0020]);
 assert.deepEqual(at('createPen',0).slice(1),[0,2,0x02b79ef0]);assert.deepEqual(at('createPen',1).slice(1),[0,3,0]);assert.deepEqual(at('createPen',3).slice(1),[0,2,0x02ffca82]);
 assert.deepEqual(f.calls.filter(c=>c[0]==='moveToEx'||c[0]==='lineTo').slice(0,5).map(c=>c.slice(2,4)),[[0x5e-0x3b,y-0x2d],[0x5e+0x3b,y-0x2d],[0x5e+0x3b,y+0x2d],[0x5e-0x3b,y+0x2d],[0x5e-0x3b,y-0x2d]]);
 assert.deepEqual(f.calls.filter(c=>c[0]==='moveToEx'||c[0]==='lineTo').slice(5,12).map(c=>c.slice(2,4)),[[0x5e+0x3b,y],[0x5e+0x68,y],[0x5e+0x68,y-cell],[0x5e+0x95,y-cell],[0x5e+0x68,y],[0x5e+0x68,y+cell],[0x5e+0x95,y+cell]]);
 const texts=f.calls.filter(c=>c[0]==='drawTextA');
 assert.deepEqual(texts.map(c=>text(c[2])),['Kit\r\nSiamese\r\nOctober 5, 2026\r\nowner','Mom\r\nSiamese\r\nOctober 5, 2026\r\nowner','Dad\r\nB+W Shorthair\r\nOctober 5, 2026\r\nowner']);
 assert.deepEqual(rect(texts[0][4]),[0x5e-500,y+0x32,0x5e+500,y+0xfa]);assert.equal(texts[0][5],1);
 assert.deepEqual(rect(texts[2][4]),[0x5e+0xd1-500,y+cell+0x32,0x5e+0xd1+500,y+cell+0xfa]);
 assert.deepEqual(at('bitBlt',2).slice(2,4),[0x5e+0xd1-0x36,y+cell-0x28]);assert.equal(at('getObjectA',4)[1].bitmap,'unknown'); //the father is outside the roster: bitmap 0x1fd
});
test('413260 and 413430 skip what lies outside rcPaint, and a roster pet without a picture draws none',()=>{
 const f=family(),tree=create(f),w=f.world;tree.procedure('tree',5,0,(457<<16)|476);
 f.heap.writePointer(f.heap.readPointer(w.global66aa10,12),0x1404,null);f.calls.length=0;w.global659214=-200;w.global6590e0=0x200;tree.procedure('tree',0xf,0,0);
 assert.equal(f.calls.filter(c=>c[0]==='createPen').length,0); //every box and connector lies left of the scrolled origin
 f.calls.length=0;w.global6590e0=0;tree.procedure('tree',0xf,0,0);assert.equal(f.calls.filter(c=>c[0]==='bitBlt').length,2); //the mother has no picture
});
test('WM_HSCROLL/WM_VSCROLL: 3-pixel lines, pages, thumb positions, clamping and ScrollWindowEx',()=>{
 const f=family(),tree=create(f),w=f.world;tree.procedure('tree',5,0,(200<<16)|300);const v0=w.global659214;f.calls.length=0;
 assert.equal(tree.procedure('tree',0x115,1,0),0);assert.equal(w.global659214,v0+3);
 assert.deepEqual(f.calls.map(c=>c[0]),['setScrollPos','getClientRect','scrollWindowEx']);assert.deepEqual(f.calls[0].slice(1),['tree',1,v0+3,1]);assert.deepEqual([f.calls[2][2],f.calls[2][3],f.calls[2][4],f.calls[2][6],f.calls[2][7],f.calls[2][8]],[0,-3,null,null,null,2]);
 f.calls.length=0;tree.procedure('tree',0x115,8,0);assert.equal(f.calls.length,0); //SB_ENDSCROLL changes nothing
 tree.procedure('tree',0x115,7,0);assert.equal(w.global659214,w.global658a8c);tree.procedure('tree',0x115,3,0);assert.equal(w.global659214,w.global658a8c);
 tree.procedure('tree',0x115,(5<<16)|5,0);assert.equal(w.global659214,5);tree.procedure('tree',0x115,2,0);assert.equal(w.global659214,0);
 f.calls.length=0;tree.procedure('tree',0x114,1,0);assert.equal(w.global6590e0,3);assert.deepEqual([f.calls[2][2],f.calls[2][3]],[-3,0]);
 tree.procedure('tree',0x114,6,0);assert.equal(w.global6590e0,0);
});
test('413dc0 registers the class, creates the window from the saved position, and the loop ends after WM_CLOSE',async()=>{
 const f=family(),w=f.world;f.calls.length=0;createNativeFamilyTree(w).open(1,'dialog',2);
 assert.deepEqual(f.calls.map(c=>c[0]),['getStockObject','loadCursorA','registerClassA','createWindowExA','showWindow','updateWindow']);
 const wc=f.calls[2][1];assert.deepEqual([wc.field0,wc.field4,wc.field8,wc.fieldc,text(wc.field24),wc.field1c,wc.field18,wc.field20],[0xb,NATIVE_FAMILY_TREE_WINDOW,0,0,NATIVE_FAMILY_TREE_CLASS,{brush:'white'},{cursor:'arrow'},null]);
 const c=f.calls[3];assert.deepEqual([c[1],text(c[2]),text(c[3]),c[4],c[5],c[6],c[7],c[8],c[9],c[10]],[0,NATIVE_FAMILY_TREE_CLASS,'Family Tree',0xff0000,100,100,500,500,null,null]);
 assert.equal(i32(c[12],0),(2<<16)|1);assert.equal(w.global659544,'tree');assert.deepEqual(f.calls[4].slice(1),['tree',1]);
 const tree=create(f);w.global659544='tree';f.calls.length=0;assert.equal(tree.procedure('tree',0x10,0,0),0);
 assert.deepEqual(f.calls.map(c=>c[0]),['deleteObject','showWindow','updateWindow']);assert.deepEqual(f.calls[1].slice(1),['tree',0]);
 assert.equal(w.global659544,'tree');await Promise.resolve();
 assert.deepEqual(f.calls.slice(3).map(c=>c[0]),['unregisterClassA','writeOption']);assert.equal(text(f.calls[3][1]),NATIVE_FAMILY_TREE_CLASS);
 assert.equal(w.global659544,null);assert.deepEqual([f.calls[4][2],f.calls[4][4],f.calls[4][5]],['Family Tree Position',0x10,3]);assert.equal(w.nativeFamilyTreeLoop,null);
 f.calls.length=0;tree.procedure('tree',2,0,0);assert.deepEqual(f.calls.map(c=>c[0]),['deleteObject','postQuitMessage','defWindowProcA']); //no loop: a real WM_QUIT
});
test('WM_DESTROY inside the loop and a native exception both end the loop once',async()=>{
 const f=family(),w=f.world;createNativeFamilyTree(w).open(1,'dialog',2);const tree=create(f);f.calls.length=0;
 tree.procedure('tree',2,0,0);tree.procedure('tree',0x10,0,0);await Promise.resolve();
 assert.equal(f.calls.filter(c=>c[0]==='unregisterClassA').length,1);assert.equal(f.calls.filter(c=>c[0]==='postQuitMessage').length,0);
 createNativeFamilyTree(w).open(1,'dialog',2);w.getDC=()=>{throw Object.assign(Error('native'),{nativeCode:1});};f.calls.length=0;
 const cs=f.heap.registerStaticStorage(new Uint8Array(48)),p=f.heap.registerStaticStorage(new Uint8Array(4));f.heap.writePointer(cs,0,p);new DataView(p.buffer,p.byteOffset,4).setInt32(0,(2<<16)|1,true);
 assert.equal(tree.procedure('tree',1,0,cs),0);await Promise.resolve();assert.equal(f.calls.filter(c=>c[0]==='unregisterClassA').length,1); //catch(...) 413b4c
});
test('A Petz Profile generations row opens the window with the row minus 27999 and warns nothing',()=>{
 const f=family(),w=f.world,warnings=[],warn=console.warn;console.warn=(...a)=>warnings.push(a);
 try{initializeNativePetzProfileGlobals(w);w.global658a94=1;w.getNativePetzProfileDialogStackBytes=n=>new Uint8Array(n);let opened=null;
  const original=createNativeFamilyTree;f.calls.length=0;
  assert.equal(createNativePetzProfile(w).procedure('profile',0x111,28001,0),0);
  opened=f.calls.find(c=>c[0]==='createWindowExA');assert.ok(opened);assert.equal(i32(opened[12],0),(2<<16)|1);void original;
 }finally{console.warn=warn;}
 assert.deepEqual(warnings,[]);
});
test('Surface pens follow the measured Windows GDI footprints and the window origin',()=>{
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),surface=createBrowserSurfacePlatform(memory),gdi=surface.hostServices;
 const info=memory.registerStaticStorage(new Uint8Array(40)),d=new DataView(info.buffer,info.byteOffset,40);d.setUint32(0,40,true);d.setInt32(4,40,true);d.setInt32(8,-40,true);d.setUint16(12,1,true);d.setUint16(14,24,true);
 const bits=memory.registerStaticStorage(new Uint8Array(4)),bitmap=gdi.createDIBSection(null,info,0,bits,null,0),dc=gdi.createCompatibleDC(null);gdi.selectObject(dc,bitmap);
 const pixels=surface.bitmapPixels(bitmap),stride=120;
 const footprint=(width,segments,org=[0,0])=>{pixels.fill(255);gdi.setWindowOrgEx(dc,org[0],org[1],null);const pen=gdi.createPen(0,width,0x02b79ef0),old=gdi.selectObject(dc,pen);for(const [k,x,y]of segments)k==='m'?gdi.moveToEx(dc,x,y,null):gdi.lineTo(dc,x,y);gdi.deleteObject(gdi.selectObject(dc,old));gdi.setWindowOrgEx(dc,0,0,null);
  const rows={};for(let y=0;y<40;y++)for(let x=0;x<40;x++)if(pixels[y*stride+x*3]!==255){assert.deepEqual([...pixels.subarray(y*stride+x*3,y*stride+x*3+3)],[0xb7,0x9e,0xf0]);(rows[y]??=[]).push(x);}
  return Object.fromEntries(Object.entries(rows).map(([y,xs])=>[y,[Math.min(...xs),Math.max(...xs),xs.length]]));};
 assert.deepEqual(footprint(2,[['m',5,10],['l',20,10]]),{9:[6,20,15],10:[5,20,16]});
 assert.deepEqual(footprint(2,[['m',20,10],['l',5,10]]),{9:[5,19,15],10:[5,20,16]});
 assert.deepEqual(footprint(2,[['m',10,5],['l',10,8]]),{5:[9,10,2],6:[9,10,2],7:[9,10,2],8:[9,10,2]});
 assert.deepEqual(footprint(3,[['m',18,18],['l',21,18]]),{17:[18,21,4],18:[17,22,6],19:[18,21,4]});
 assert.deepEqual(footprint(3,[['m',18,18],['l',18,21]]),{17:[18,18,1],18:[17,19,3],19:[17,19,3],20:[17,19,3],21:[17,19,3],22:[18,18,1]});
 assert.deepEqual(footprint(1,[['m',5,10],['l',8,10]]),{10:[5,7,3]});
 assert.deepEqual(footprint(2,[['m',105,30],['l',120,30]],[100,20]),{9:[6,20,15],10:[5,20,16]}); //logical coordinates less the window origin
});
