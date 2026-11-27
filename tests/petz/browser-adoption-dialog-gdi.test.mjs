import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserAdoptionDialogGdi} from '../../web/petz/browser-adoption-dialog-gdi.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[],canvas={width:0,height:0},ctx={measureText:t=>({width:t.length*10,fontBoundingBoxAscent:8,fontBoundingBoxDescent:2}),clearRect(){},fillText:(...a)=>events.push(['text',...a]),getImageData:()=>({data:new Uint8Array(canvas.width*canvas.height*4)})};canvas.getContext=()=>ctx;
 const world={getNativeRuntimeMemory:()=>heap,getDlgItem:(_h,id)=>id,getWindowRect:(_c,out)=>{const d=new DataView(out.buffer,out.byteOffset,16);[10,20,114,64].forEach((v,i)=>d.setInt32(i*4,v,true));},screenToClient:()=>{},createCompatibleDC:()=>{events.push('createDC');return 'source';},getObjectA:(_b,n,out)=>{assert.equal(n,24);const d=new DataView(out.buffer,out.byteOffset,n);d.setInt32(4,40,true);d.setInt32(8,20,true);},selectObject:(...a)=>{events.push(['select',...a]);return 'old';},stretchBlt:(...a)=>events.push(['stretch',...a]),bitBlt:(...a)=>events.push(['blit',...a]),deleteDC:()=>events.push('deleteDC')};
 const surface={drawPetPortrait:(...args)=>events.push(['portrait',...args]),textTarget:()=>({width:200,height:100,read:()=>[255,255,255],write(){},commit:()=>events.push('commit')})};return{world,heap,events,surface,ctx,api:createBrowserAdoptionDialogGdi(world,{surface,document:{createElement:()=>canvas}})};}
test('adoption text blends accents and clipped antialiasing directly in owned RGB and BGR bytes',()=>{
 function render(rgba,owned){
  const f=fixture(),width=14,height=21,stride=rgba?width*4:44,pixels=Uint8Array.from({length:stride*height},(_,i)=>i%251);
  const at=(x,y)=>rgba?y*stride+x*4:(height-1-y)*stride+x*3;
  const r=rgba?0:2,g=1,b=rgba?2:0;let reads=0,writes=0,commits=0;
  f.ctx.getImageData=(x,y,w,h)=>{
   assert.deepEqual([x,y,w,h],owned?[0,0,4,5]:[0,0,104,48]);
   const data=new Uint8Array(w*h*4);
   for(let i=0;i<w*h;i++)data[4*i+3]=[0,64,128,255][i%4];
   return {data};
  };
  const target={width,height,fixedExtent:owned,raw:owned?{bytes:pixels,at,r,g,b,alpha:rgba}:null,
   read(x,y){reads++;const p=at(x,y);return [pixels[p+r],pixels[p+g],pixels[p+b]];},
   write(x,y,rgb){writes++;const p=at(x,y);pixels[p+r]=rgb[0];pixels[p+g]=rgb[1];pixels[p+b]=rgb[2];if(rgba)pixels[p+3]=255;},
   commit(){commits++;}};
  f.surface.textTarget=(_dc,bounds)=>{
   assert.deepEqual(bounds,{field0:10,field4:16,field8:114,fieldc:64});return target;
  };
  f.api.drawBirthText(null,'é','window','dc',1,0);
  assert.equal(commits,1);assert.equal(reads,owned?0:15);assert.equal(writes,reads);return pixels;
 }
 for(const rgba of [false,true])assert.deepEqual(render(rgba,true),render(rgba,false));
 const f=fixture();
 f.surface.textTarget=()=>({width:8,height:8,fixedExtent:true,commit:()=>f.events.push('commit')});
 f.ctx.getImageData=(...rect)=>{assert.deepEqual(rect,[0,0,1,1]);return {data:new Uint8Array(4)};};
 assert.equal(f.api.drawBirthText(null,'é','window','dc',1,0),1);
 assert.equal(f.events.filter(e=>e==='commit').length,1);
});
test('Adoption Pledge paints its portrait over the current dialog pixels',()=>{
 const f=fixture();
 f.api.drawBitmap('headshot','window','dc',0x465,0,0,'over');
 assert.deepEqual(f.events,[['portrait','dc','headshot',12,22,100,40,true]]);
});
test('Petz Profile paints its portrait inside the inset on the transparent dialog canvas',()=>{
 const f=fixture();
 f.api.drawBitmap('headshot','window','dc',0x49e,0,0,true);
 assert.deepEqual(f.events,[['portrait','dc','headshot',12,22,100,40,false]]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('birth bitmap mode1 stretches the whole native bitmap inside the two-pixel inset and releases DC/frame',()=>{const f=fixture();f.api.drawBitmap('bitmap','window','dc',0x4af,0,1);assert.deepEqual(f.events.find(e=>e[0]==='stretch'),['stretch','dc',12,22,100,40,'source',0,0,40,20,0xcc0020]);assert.deepEqual(f.events.slice(-2),[['select','source','old'],'deleteDC']);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('null birth portrait is a native no-op and mode0 preserves centered full target rectangle',()=>{const f=fixture();assert.equal(f.api.drawBitmap(null,'window','dc',0x4af,0,1),0);assert.deepEqual(f.events,[]);f.api.drawBitmap('bitmap','window','dc',0x4af,0,0);assert.deepEqual(f.events.find(e=>e[0]==='blit'),['blit','dc',42,32,100,40,'source',0,0,0xcc0020]);});
test('birth title wraps centered text; subtitle and tail use actual flags without invented bottom alignment',()=>{const f=fixture();f.api.drawBirthText(null,'one two three','window','dc',1,17);assert.deepEqual(f.events.filter(e=>e[0]==='text'),[['text','one two',17,0],['text','three',27,10]]);f.events.length=0;f.api.drawBirthText(null,'tail','window','dc',1,10);assert.deepEqual(f.events.filter(e=>e[0]==='text'),[['text','tail',64,0]]);});
test('pledge text shows the Windows-1252 characters of the game\'s bytes; a first line with one keeps the rows of its capital accents',()=>{const f=fixture();f.api.drawBirthText(null,'\x8a\xe9 \x80','window','dc',1,0);assert.deepEqual(f.events.filter(e=>e[0]==='text'),[['text','\u0160\u00e9 \u20ac',0,4]]);assert.equal(f.api.textWidth('window',null,'\x8a\x9c'),20);assert.equal(f.api.textHeight('window',null,'\x8a\x9c \x8a\x9c',25),20);f.events.length=0;f.api.drawBirthText(null,'plain\n\xc9','window','dc',1,0);assert.deepEqual(f.events.filter(e=>e[0]==='text'),[['text','plain',0,0],['text','\u00c9',0,10]]);});

test('Pledge and Profile repaint once when stored coverage arrives while their window is open',async()=>{
 for(const [mode,open] of [['over',true],[true,true],[true,false]]){
  const f=fixture(),invalidations=[];
  let finish;const pending=new Promise(resolve=>finish=resolve);
  Object.assign(f.world,{pendingPetPortraitCoverage:()=>pending,isWindow:()=>open,invalidateRect:(...args)=>invalidations.push(args)});
  f.api.drawBitmap('headshot','window','dc',1,0,0,mode);
  f.api.drawBitmap('headshot','window','dc',1,0,0,mode);
  assert.deepEqual(invalidations,[]);
  finish(Uint8Array.of(1));await pending;
  assert.deepEqual(invalidations,open?[['window',null,1]]:[]);
 }
});
