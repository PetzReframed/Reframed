import test from 'node:test';
import assert from 'node:assert/strict';
import {nativePaintballGeometry} from '../../web/shared/paintball-geometry.js';
import {visibleModel} from '../../web/petz/player/appearance.js';
import {encodeLnzText} from '../../web/petz/editor/lnz-text.js';
import {previewDefinitions} from '../../web/petz/editor/saved-appearance.js';
import {createPreviewModels} from '../../web/petz/editor/preview-model.js';
import {NATIVE_RAW_FRAME_SIGNATURE} from '../../web/petz/native-raw-frame-cache.js';
import {createNativeResourceModuleRegistry,registerNativeResourceModules} from '../../web/petz/native-texture-resources.js';
import {createBrowserPetEditorPreview} from '../../web/petz/browser-pet-editor-tool.js';
import {installSoftwareCanvas,SoftwareCanvas,opaqueColours,binaryAlpha,enlargementFactor,enlargeRgba} from '../../tools/petz/pet_picture/canvas.mjs';
import {encodeAnimatedGif} from '../../tools/petz/pet_picture/gif.mjs';
import {previewSource,breedRow,loadClip,clipRenderer,drawFrames,frameCoverage,speciesResource,rankClips,shortlistClips,nativePassSpecs,
 headShot,frameClip,compatibleClips,nextInSet,DRAW_LIMITS} from '../../tools/petz/pet_picture/render.mjs';
import {unionBox,reframe,unsound,withinBudget} from '../../tools/petz/pet_picture/set.mjs';

// The pet pictures of the rehoming bot (tools/petz/pet_picture), drawn by the editor's preview outside the game with no
// original file: the software canvas, the GIF writer, a pet of a breed written here drawn on a transparent background
// in the editor's front view and posed by a head shot, the headless draw's limits and missing textures, and the
// ranking of the clips. The breed is the one
// tests/petz/pet-editor-preview-model.test.mjs writes (a cat skeleton of 67 balls with two clips, a master definition, a
// breed module with its palette bitmap and a coat texture), its builders copied, with fur on every other ball so that
// the fur's seed shows.
installSoftwareCanvas();

const BALLS=67,SIZES=Array.from({length:BALLS},(_,ball)=>20+ball%7);
const frame=seed=>({flags:0x10+seed,points:Array.from({length:BALLS},(_,ball)=>[ball*3-100+seed,(ball%10)*4,(ball%5)*6-seed]),
 rotations:Array.from({length:BALLS},(_,ball)=>[0,(ball+seed)%5,0]),changes:seed===0?[{ball:5,delta:2}]:[]});
// Two clips: two frames, then one.
const CLIPS=[[frame(0),frame(1)],[frame(2)]];
const frameSize=f=>14+BALLS*10+2+4*f.changes.length;
function bhd(){
 const ends=CLIPS.reduce((list,clip)=>[...list,(list.at(-1)??0)+clip.length],[]),total=ends.at(-1),table=40+BALLS*2+CLIPS.length*2;
 const bytes=new Uint8Array(table+total*4),view=new DataView(bytes.buffer);
 view.setUint16(0,table,true);view.setUint16(2,14,true);view.setUint16(4,15,true);view.setUint16(6,BALLS,true);view.setUint16(12,total,true);
 SIZES.forEach((size,ball)=>view.setUint16(38+ball*2,size,true));view.setUint16(38+BALLS*2,CLIPS.length,true);
 ends.forEach((end,index)=>view.setUint16(40+BALLS*2+index*2,end,true));
 let at=0;for(const clip of CLIPS){let offset=84;for(const f of clip){view.setUint32(table+at*4,offset,true);offset+=frameSize(f);at++;}}
 return bytes;
}
function bdt(clip){
 const size=84+clip.reduce((sum,f)=>sum+frameSize(f),0),bytes=new Uint8Array(size),view=new DataView(bytes.buffer);
 view.setInt32(0,size,true);view.setInt16(4,15,true);
 for(let i=0;i<NATIVE_RAW_FRAME_SIGNATURE.length;i++)bytes[6+i]=NATIVE_RAW_FRAME_SIGNATURE.charCodeAt(i);
 let at=84;
 for(const f of clip){
  view.setUint16(at+12,f.flags,true);
  f.points.forEach((point,ball)=>{const p=at+14+ball*10;point.forEach((value,axis)=>view.setInt16(p+axis*2,value,true));
   f.rotations[ball].forEach((value,axis)=>view.setInt8(p+6+axis,value));bytes[p+9]=ball%3;});
  const trailer=at+14+BALLS*10;view.setInt16(trailer,f.changes.length,true);
  f.changes.forEach((change,index)=>{view.setInt16(trailer+2+index*4,change.ball,true);view.setInt16(trailer+4+index*4,change.delta,true);});
  at+=frameSize(f);
 }
 return bytes;
}
// An 8-bit bitmap: a .bmp file, or a packed DIB; entry i of its colours is (255-i, 3i, i).
function bmp(width,height,indices,{colors=256,file=true}={}){
 const stride=(width+3)&~3,base=file?14:0,start=base+40+colors*4,rows=Math.abs(height);
 const bytes=new Uint8Array(start+stride*rows),view=new DataView(bytes.buffer);
 if(file){bytes[0]=0x42;bytes[1]=0x4d;view.setUint32(2,bytes.length,true);view.setUint32(10,start,true);}
 view.setUint32(base,40,true);view.setInt32(base+4,width,true);view.setInt32(base+8,height,true);view.setUint16(base+12,1,true);
 view.setUint16(base+14,8,true);view.setUint32(base+32,colors===256?0:colors,true);
 for(let i=0;i<colors;i++){const at=base+40+i*4;bytes[at]=i;bytes[at+1]=(i*3)&255;bytes[at+2]=255-i;}
 for(let y=0;y<rows;y++)for(let x=0;x<width;x++)bytes[start+(height>0?rows-1-y:y)*stride+x]=indices[y*width+x];
 return bytes;
}
const hex=value=>value.toString(16).padStart(2,'0');
const PALETTE=Array.from({length:256},(_,i)=>`#${hex(255-i)}${hex((i*3)&255)}${hex(i)}`);
// A 32-bit Windows module whose one resource is the bitmap BMP:PALETTE (custom-breed-file.js readBreedModule's layout).
function breedModule(picture){
 const text=value=>{const out=new Uint8Array(2+value.length*2),v=new DataView(out.buffer);v.setUint16(0,value.length,true);[...value].forEach((c,i)=>v.setUint16(2+i*2,c.charCodeAt(0),true));return out;};
 const data=112,size=data+picture.length,raw=(size+511)&~511,rva=0x1000,rsrc=512,bytes=new Uint8Array(rsrc+raw),view=new DataView(bytes.buffer);
 view.setUint16(0,0x5a4d,true);view.setUint32(60,64,true);view.setUint32(64,0x4550,true);view.setUint16(68,0x14c,true);view.setUint16(70,1,true);view.setUint16(84,224,true);
 view.setUint16(88,0x10b,true);view.setUint32(88+92,16,true);view.setUint32(88+96+16,rva,true);view.setUint32(88+96+20,size,true);
 const section=88+224;[...'.rsrc'].forEach((c,i)=>{bytes[section+i]=c.charCodeAt(0);});
 view.setUint32(section+8,size,true);view.setUint32(section+12,rva,true);view.setUint32(section+16,raw,true);view.setUint32(section+20,rsrc,true);view.setUint32(section+36,0x40000040,true);
 const directory=(at,named,ids)=>{view.setUint16(rsrc+at+12,named,true);view.setUint16(rsrc+at+14,ids,true);};
 const entry=(at,id,child)=>{view.setUint32(rsrc+at,id>>>0,true);view.setUint32(rsrc+at+4,child>>>0,true);};
 directory(0,1,0);entry(16,0x80000000|88,0x80000000|24);directory(24,1,0);entry(40,0x80000000|96,0x80000000|48);directory(48,0,1);entry(64,1033,72);
 view.setUint32(rsrc+72,rva+data,true);view.setUint32(rsrc+76,picture.length,true);
 bytes.set(text('BMP'),rsrc+88);bytes.set(text('PALETTE'),rsrc+96);bytes.set(picture,rsrc+data);
 return bytes;
}
const row=(...values)=>values.join(' ');
// A pet's definition with every section the preview reads; every other ball has fur 3.
function definition({scales=[120,110],extra=[]}={}){
 return ['[Species]','1','[Default Scales]',...scales.map(String),
  '[Ballz Info]',...SIZES.map((_,ball)=>row(15+ball%3,-1,0,ball%2?0:3,-1,ball%4,-1,ball===0?0:-1)),
  '[Add Ball]',row(3,0,-10,5,20,-1,-1,0,0,-1,8,0,0,-1,-1),
  '[Linez]',row(0,1,0,-1,-1,-1,100,100),row(3,67,0,15,-1,-1,50,50),
  '[Move]',row(2,1,2,3),'[Project Ball]',row(1,4,50),'[Omissions]','66','[Thin/Fat]',row(5,-3,4),'[Ball Size Override]',row(7,30),
  '[Texture List]','\\art\\textures\\coat.bmp 1 256 256','[Whiskers]',row(24,25),'[Eyes]',row(40,41),row(42,43),
  '[Paint Ballz]',row(6,50,1,0,0,30,-1,0,-1,0,-1),...extra,''].join('\r\n');
}
// The master's [Key Balls] as the cat's master lists them: head, chest, neck, jaw, tongue1, tongue2, chin, nose, butt.
const MASTER='[Eyes]\r\n10 11\r\n12 13\r\n[256 Eyelid Color]\r\n9\r\n\r\n[Key Balls]\r\n24\t\thead\r\n6\r\n36\r\n-1\r\n55\r\n56\r\n-1\r\n37\r\n3\r\n';
const COAT=bmp(4,2,[10,11,12,13,20,21,22,23]);
// The default members of the cat's head (the native body categories), as pet-editor-preview-model.test.mjs lists them.
const CAT_HEAD=[4,5,7,8,9,10,11,14,15,24,27,28,29,30,31,36,37,40,55,56,57,58,59,60,61,62];
// The breed as the game would hold it, and the editor's reader and models over it. master: false leaves the species'
// master definition out, as the Bunny's packet does (its definition names none); coat: false leaves out the texture
// the definitions name.
function testcat({master=true,coat=true}={}){
 const registry=createNativeResourceModuleRegistry(),BREED=breedModule(bmp(1,1,[0]));
 const resource=(container,type,name,bytes)=>({metadata:Object.freeze({name,type,language:'1033',offset:0,size:bytes.length,sha256:'0'.repeat(64),container}),bytes});
 const species='Catz 5 Rez.dll',modules=registerNativeResourceModules(registry,[
  {module:{container:'Catz/Testcat.cat',size:BREED.length,sha256:'1'.repeat(64)},resources:[]},
  {module:{container:species,size:1,sha256:'2'.repeat(64)},resources:[resource(species,'BHD','CAT',bhd()),resource(species,'BDT','CAT0',bdt(CLIPS[0])),
   resource(species,'BDT','CAT1',bdt(CLIPS[1])),...(master?[resource(species,'LNZ','CATMASTER',encodeLnzText(MASTER))]:[]),...(coat?[resource(species,'BMP','COAT',COAT)]:[])]},
  {module:{container:'Petz 5 Rez.dll',size:1,sha256:'3'.repeat(64)},resources:[]}]);
 const reader=createBrowserPetEditorPreview({breeds:[{provider:{breedId:'cat-0123456789abcdef',species:'cat',modules,breedModuleBytes:BREED}}],registry});
 return{reader,models:createPreviewModels(previewSource(reader))};
}
const APPEARANCE=Object.freeze({breedName:'Testcat',species:'cat',adult:definition(),juvenile:definition({scales:[80,90],extra:['[Head Enlargement]','110','5']}),age:100,fatness:50});

// A GIF read back as a browser reads it: the global table, each frame's control (disposal, delay, transparent
// index) and its LZW codes (the code size growing when the next free code reaches it, at most 12 bits, a clear code
// starting the table again).
function decodeGif(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),ascii=(at,n)=>String.fromCharCode(...bytes.subarray(at,at+n));
 assert.equal(ascii(0,6),'GIF89a');
 const width=view.getUint16(6,true),height=view.getUint16(8,true),packed=bytes[10];
 assert.ok(packed&0x80,'a global colour table');
 const size=2<<(packed&7),table=bytes.slice(13,13+size*3),frames=[];let at=13+size*3,control=null,loop=null;
 const blocks=()=>{const parts=[];for(let n=bytes[at++];n;n=bytes[at++]){parts.push(bytes.subarray(at,at+n));at+=n;}return parts;};
 for(;;){
  const kind=bytes[at++];
  if(kind===0x3b)break;
  if(kind===0x21){
   const label=bytes[at++],parts=blocks();
   if(label===0xf9)control={disposal:parts[0][0]>>2&7,transparent:parts[0][0]&1?parts[0][3]:null,delay:parts[0][1]|parts[0][2]<<8};
   if(label===0xff&&String.fromCharCode(...parts[0])==='NETSCAPE2.0')loop=parts[1][1]|parts[1][2]<<8;
   continue;
  }
  assert.equal(kind,0x2c,'an image descriptor');
  const w=view.getUint16(at+4,true),h=view.getUint16(at+6,true);assert.equal(bytes[at+8]&0x80,0,'no local table');at+=9;
  const minimum=bytes[at++],data=Uint8Array.from(blocks().flatMap(part=>[...part]));
  frames.push({width:w,height:h,control,indices:lzwDecode(data,minimum,w*h)});control=null;
 }
 return{width,height,table,frames,loop};
}
function lzwDecode(data,minimum,count){
 const clear=1<<minimum,end=clear+1,out=new Uint8Array(count),prefix=new Int32Array(4096).fill(-1),suffix=new Uint8Array(4096),first=new Uint8Array(4096);
 for(let i=0;i<clear;i++){suffix[i]=i;first[i]=i;}
 let size=minimum+1,next=end+1,bit=0,length=0,previous=-1;
 const put=code=>{const stack=[];for(let c=code;c!==-1;c=prefix[c])stack.push(suffix[c]);for(let i=stack.length-1;i>=0;i--){assert.ok(length<count,'no more pixels than the frame has');out[length++]=stack[i];}};
 for(;;){
  assert.ok(bit+size<=data.length*8,'the codes end with the end code');
  let code=0;for(let i=0;i<size;i++,bit++)code|=(data[bit>>3]>>(bit&7)&1)<<i;
  if(code===clear){size=minimum+1;next=end+1;previous=-1;continue;}
  if(code===end)break;
  if(previous===-1){assert.ok(code<clear,'a first code is a pixel');put(code);previous=code;continue;}
  let head;
  if(code<next){put(code);head=first[code];}
  else{assert.equal(code,next,'a code is known or the next one');put(previous);head=first[previous];assert.ok(length<count);out[length++]=head;}
  if(next<4096){prefix[next]=previous;suffix[next]=head;first[next]=first[previous];next++;if(next===1<<size&&size<12)size++;}
  previous=code;
 }
 assert.equal(length,count,'one index a pixel');
 return out;
}
const rgbaOf=(gif,frame)=>{const out=new Uint8ClampedArray(frame.indices.length*4);frame.indices.forEach((index,pixel)=>{if(index===frame.control.transparent)return;out.set([...gif.table.subarray(index*3,index*3+3),255],pixel*4);});return out;};
// What a GIF keeps of a frame: the colour of a drawn pixel, nothing of a transparent one.
const kept=data=>{const out=new Uint8ClampedArray(data.length);for(let at=0;at<data.length;at+=4)if(data[at+3])out.set([data[at],data[at+1],data[at+2],255],at);return out;};

test('the software canvas copies rasters by nearest neighbour under a translation, blends alpha over, strokes one-pixel lines and skips fills',()=>{
 const target=new SoftwareCanvas(8,6),context=target.getContext('2d'),tile=new SoftwareCanvas(2,2);
 const at=(x,y)=>[...target.data.subarray((y*8+x)*4,(y*8+x)*4+4)];
 tile.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.from([255,0,0,255,0,255,0,255,0,0,255,255,0,0,0,0]),2,2),0,0);
 context.save();context.translate(3,1);context.drawImage(tile,1,1);context.restore();
 assert.deepEqual([at(4,2),at(5,2),at(4,3),at(5,3),at(3,1)],[[255,0,0,255],[0,255,0,255],[0,0,255,255],[0,0,0,0],[0,0,0,0]]);
 context.clearRect(0,0,8,6);context.drawImage(tile,0,0,4,4);
 assert.deepEqual([at(1,1),at(2,1),at(1,2),at(3,3)],[[255,0,0,255],[0,255,0,255],[0,0,255,255],[0,0,0,0]],'each source pixel a 2 x 2 square');
 const glass=new SoftwareCanvas(1,1),white=new SoftwareCanvas(1,1);
 glass.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.from([0,0,0,128]),1,1),0,0);
 white.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.from([255,255,255,255]),1,1),0,0);white.getContext('2d').drawImage(glass,0,0);
 assert.deepEqual([...white.data],[127,127,127,255],'half black over white');
 context.clearRect(0,0,8,6);context.strokeStyle='#102030';context.beginPath();context.moveTo(0,0);context.lineTo(3,3);context.stroke();
 assert.deepEqual([0,1,2,3].map(n=>at(n,n)),Array(4).fill([16,32,48,255]));assert.deepEqual(at(1,0),[0,0,0,0]);
 const before=target.data.slice();context.fillStyle='#24331f30';context.beginPath();context.ellipse(4,3,3,2,0,0,Math.PI*2);context.fill();
 assert.deepEqual(target.data,before,'a fill draws nothing');assert.equal(context.skipped.fill,1);
 assert.throws(()=>context.scale(2,2),/translation only/);assert.throws(()=>context.drawImage(tile,0,0,1,1,0,0,1,1),/source rectangle/);
});

test('an animated GIF keeps every frame: each drawn colour in one table beside the transparent entry, LZW over 4096 codes, a loop, 5/100 s and a clear between frames',()=>{
 const W=120,H=100,colour=i=>[i,255-i,(i*7)&255];let state=12345;const next=()=>(state=(Math.imul(state,1103515245)+12345)>>>0)>>>16;
 const frames=Array.from({length:3},()=>{const data=new Uint8ClampedArray(W*H*4);for(let pixel=0;pixel<W*H;pixel++){const value=next()%240;if(value<200)data.set([...colour(value),255],pixel*4);}return data;});
 frames[1][3]=77;frames[1][0]=1;frames[1][1]=254;frames[1][2]=7;// a pixel neither transparent nor opaque draws its colour
 const gif=decodeGif(encodeAnimatedGif({width:W,height:H,frames}));
 assert.deepEqual([gif.width,gif.height,gif.loop,gif.frames.length],[W,H,0,3]);
 for(const [index,frame] of gif.frames.entries()){
  assert.deepEqual([frame.width,frame.height,frame.control],[W,H,{disposal:2,transparent:0,delay:5}]);
  assert.deepEqual(rgbaOf(gif,frame),kept(frames[index]),`frame ${index}`);
 }
 // Few colours: a table of four entries and two-bit codes; one pixel; a frame of nothing but transparency.
 const small=[Uint8ClampedArray.from([9,9,9,255,0,0,0,0,200,10,10,255,9,9,9,255,9,9,9,255,0,0,0,0])];
 for(const scale of [2,3,4]){
  const frames=[small[0],new Uint8ClampedArray(24),small[0].slice().reverse()];
  const enlarged=frames.map(data=>enlargeRgba(data,3,2,scale));
  assert.deepEqual(encodeAnimatedGif({width:3,height:2,frames,scale}),
   encodeAnimatedGif({width:3*scale,height:2*scale,frames:enlarged}),'scaling indexed pixels keeps the exact GIF');
 }
 const tiny=decodeGif(encodeAnimatedGif({width:3,height:2,frames:small,delay:7,loop:2}));
 assert.equal(tiny.table.length,12);assert.deepEqual([tiny.loop,tiny.frames[0].control.delay],[2,7]);assert.deepEqual(rgbaOf(tiny,tiny.frames[0]),kept(small[0]));
 const one=decodeGif(encodeAnimatedGif({width:1,height:1,frames:[Uint8ClampedArray.from([1,2,3,255]),new Uint8ClampedArray(4)]}));
 assert.deepEqual(one.frames.map(frame=>[...rgbaOf(one,frame)]),[[1,2,3,255],[0,0,0,0]]);
 const many=new Uint8ClampedArray(16*16*4);for(let i=0;i<256;i++)many.set([i,0,0,255],i*4);
 assert.throws(()=>encodeAnimatedGif({width:16,height:16,frames:[many]}),error=>error.code==='colours');
 assert.throws(()=>encodeAnimatedGif({width:2,height:2,frames:[new Uint8ClampedArray(4)]}),/RGBA frames of its size/);
});

test('a shared palette changes drawing colours without changing the decoded coat indices',async()=>{
 const {reader,models}=testcat(),breed=breedRow(reader,APPEARANCE);
 const normal=await loadClip({models,breed,appearance:APPEARANCE,clip:0});
 const palette=normal.base.palette.slice().reverse();
 const swapped=await loadClip({breed,appearance:APPEARANCE,clip:0,
  models:createPreviewModels(previewSource(reader),{paletteOverride:palette})});
 assert.notDeepEqual(normal.base.palette,palette);
 assert.deepEqual(swapped.base.palette,palette);
 assert.deepEqual(swapped.textureSources,normal.textureSources);
});

test('a pet of a breed written here is drawn by the editor\'s preview on a transparent background, in palette colours, the same pixels for the same fur seed',async()=>{
 const {reader,models}=testcat(),breed=breedRow(reader,APPEARANCE);
 assert.deepEqual(breed,{id:'cat-0123456789abcdef',name:'Testcat',species:'cat',container:'Catz/Testcat.cat'});
 assert.equal(breedRow(reader,{breedName:'Testcat',species:'dog'}),null,'a breed is of its species');
 const draw=async(furSeed,changes={})=>{
  const appearance={...APPEARANCE,...changes},renderer=clipRenderer(await loadClip({models,breed,appearance,clip:0}),appearance,{furSeed});
  try{return drawFrames(renderer,[0,1]);}finally{renderer.dispose();}
 };
 const drawn=await draw(7);
 assert.equal(drawn.frames.length,2);assert.ok(drawn.width>0&&drawn.height>0&&drawn.frames.every(data=>data.length===drawn.width*drawn.height*4));
 assert.ok(binaryAlpha(drawn.frames),'every pixel drawn or transparent: no shadow, nothing blended');
 assert.ok(drawn.frames.every(data=>data.some((value,at)=>at%4===3&&value===0)&&data.some((value,at)=>at%4===3&&value===255)));
 const palette=new Set(PALETTE.map(value=>parseInt(value.slice(1),16))),colours=opaqueColours(drawn.frames);
 assert.ok(colours.size>2);for(const value of colours)assert.ok(palette.has(value),`#${value.toString(16).padStart(6,'0')} is a palette colour`);
 assert.deepEqual([drawn.fills,drawn.clips,drawn.clipped],[2,0,false],'the one fill of a frame is the shadow, left out');
 // The picture is the box of the balls as drawModel measures them, give or take the fur at its edges (a fur of 3 moves
 // a row of a ball by one or two pixels) and a ball's raster one pixel narrower than its diameter.
 assert.ok(drawn.ballBounds.width>0&&Math.abs(drawn.width-drawn.ballBounds.width)<=8&&Math.abs(drawn.height-drawn.ballBounds.height)<=8,
  `${drawn.width} x ${drawn.height} drawn for balls over ${drawn.ballBounds.width} x ${drawn.ballBounds.height}`);
 // How much of the pet's balls the drawing covers (render.mjs frameCoverage): all of it here. Measured on a canvas left
 // clear it is none, on one drawn all over all of it.
 assert.ok(drawn.coverage.length===2&&drawn.coverage.every(share=>share>=.9),`coverage ${drawn.coverage}`);
 const measured=clipRenderer(await loadClip({models,breed,appearance:APPEARANCE,clip:0}),APPEARANCE,{furSeed:7}),canvas=value=>new Uint8ClampedArray(400*300*4).fill(value);
 try{
  assert.deepEqual([0,255].map(value=>frameCoverage(measured.model,0,canvas(value),400,300,200,150)),[0,1]);
  // A drawing's origin places it in the pet's own coordinates: frame 0 drawn alone and drawn beside frame 1 land on the
  // same pixels once both are framed alike (set.mjs unionBox and reframe).
  const alone=drawFrames(measured,[0]),beside=drawFrames(measured,[0,1]),box=unionBox([alone,beside]);
  assert.deepEqual(reframe(alone,box)[0],reframe(beside,box)[0]);
 }finally{measured.dispose();}
 assert.deepEqual((await draw(7)).frames,drawn.frames,'the same seed draws the same pixels');
 assert.notDeepEqual((await draw(8)).frames,drawn.frames,'another seed draws other fur');
 assert.deepEqual((await draw(7,{age:250,fatness:-40})).frames,(await draw(7,{age:100,fatness:0})).frames,'a saved age or fatness outside 0 to 100 draws at the nearest end');
 const shared=clipRenderer(await loadClip({models,breed,appearance:APPEARANCE,clip:1}),APPEARANCE,{furSeed:null});
 try{assert.equal(drawFrames(shared,[0]).frames.length,1,'without a seed the editor\'s own fur');}finally{shared.dispose();}
});

test('a breed whose packet holds no master definition is drawn from its own [Eyes]; without them the eyes\' check refuses it',async()=>{
 const {reader,models}=testcat({master:false}),breed=breedRow(reader,APPEARANCE);
 assert.equal(speciesResource(reader,breed)('LNZ','CATMASTER'),null,'the game holds no master for this breed');
 const renderer=clipRenderer(await loadClip({models,breed,appearance:APPEARANCE,clip:0}),APPEARANCE,{furSeed:7});
 try{assert.ok(binaryAlpha(drawFrames(renderer,[0]).frames));}finally{renderer.dispose();}
 const blind={...APPEARANCE,adult:APPEARANCE.adult.replace('[Eyes]\r\n40 41\r\n42 43\r\n','')};
 assert.notEqual(blind.adult,APPEARANCE.adult);
 await assert.rejects(loadClip({models,breed,appearance:blind,clip:0}),/two \[Eyes\] rows/);
});

test('an inherited outline colour of -1 draws the native edge on base and added balls',async()=>{
 const {reader,models}=testcat(),breed=breedRow(reader,APPEARANCE);
 const adult=APPEARANCE.adult.replace(row(15,-1,0,3,-1,0,-1,0),row(15,-1,0,3,0,0,-1,0))
  .replace(row(3,0,-10,5,20,-1,-1,0,0,-1,8,0,0,-1,-1),row(3,0,-10,5,20,-1,-1,0,0,-2,8,0,0,-1,-1));
 const appearance={...APPEARANCE,adult},loaded=await loadClip({models,breed,appearance,clip:0});
 const renderer=clipRenderer(loaded,appearance);
 try{
  const drawn=drawFrames(renderer,[0,1]);
  assert.ok(binaryAlpha(drawn.frames)&&drawn.coverage.every(share=>share>=.9));
  const {balls,attachments,palette}=loaded.base;
  assert.equal(balls[0].outlineColor,palette[0]);
  assert.equal(attachments.balls[0].outlineColor,palette[0]);
  assert.equal(balls[1].outlineColor,null,'no outline stays without an edge');
 }finally{renderer.dispose();}
});

test('the headless draw leaves a texture the breed lacks undrawn, as the game draws a ball whose texture did not load; the editor\'s preview still refuses it',async()=>{
 const {reader,models}=testcat({coat:false}),breed=breedRow(reader,APPEARANCE);
 await assert.rejects(loadClip({models,breed,appearance:APPEARANCE,clip:0}),/Texture COAT has no matching local BMP resource/,'the editor\'s mode, the default');
 assert.throws(()=>createPreviewModels(previewSource(reader),{missingTextures:'skip'}),/missing-texture mode/);
 const loaded=await loadClip({models:createPreviewModels(previewSource(reader),{missingTextures:'undrawn'}),breed,appearance:APPEARANCE,clip:0});
 assert.deepEqual([loaded.missingTextures,loaded.textureSources.size],[['COAT'],0],'the texture named, no ball or line asks for it');
 const renderer=clipRenderer(loaded,APPEARANCE,{furSeed:7});
 try{
  const drawn=drawFrames(renderer,[0,1]);
  assert.ok(binaryAlpha(drawn.frames)&&drawn.coverage.every(share=>share>=.9),`the ball drawn in its colour: coverage ${drawn.coverage}`);
 }finally{renderer.dispose();}
 const whole=testcat(),full=await loadClip({models:createPreviewModels(previewSource(whole.reader),{missingTextures:'undrawn'}),
  breed:breedRow(whole.reader,APPEARANCE),appearance:APPEARANCE,clip:0});
 assert.deepEqual([full.missingTextures,full.textureSources.has(0)],[[],true],'a texture the breed holds is drawn');
});

test('the headless draw stops, with an error of code limits, a pet whose balls reach beyond its side or whose frame composes more pixels than its budget',async()=>{
 assert.deepEqual(DRAW_LIMITS,{maxSide:512,pixelBudget:2000000});
 const {reader,models}=testcat(),breed=breedRow(reader,APPEARANCE);
 const renderer=clipRenderer(await loadClip({models,breed,appearance:APPEARANCE,clip:0}),APPEARANCE,{furSeed:7});
 try{
  const drawn=drawFrames(renderer,[0]),side=Math.max(drawn.ballBounds.width,drawn.ballBounds.height);
  assert.ok(side>2&&side<=DRAW_LIMITS.maxSide);
  assert.equal(drawFrames(renderer,[0],{maxSide:Math.ceil(side)}).width,drawn.width,'balls within the side are drawn');
  assert.throws(()=>drawFrames(renderer,[0],{maxSide:Math.floor(side)-1}),error=>error.code==='limits'&&/beyond/.test(error.message));
  assert.throws(()=>drawFrames(renderer,[0],{pixelBudget:100}),error=>error.code==='limits'&&/more than 100 pixels/.test(error.message));
 }finally{renderer.dispose();}
 // The budget counts what every drawImage of a frame covers; drawFrames sets it again for each frame.
 const context=new SoftwareCanvas(8,8).getContext('2d'),tile=new SoftwareCanvas(3,3);
 context.budget=18;context.drawImage(tile,0,0);context.drawImage(tile,4,4);context.drawImage(tile,0,0,0,3);
 assert.throws(()=>context.drawImage(tile,2,2),error=>error.code==='limits');
});

test('a Rehome picture uses saved paint, mapped size, seeded fur and both depth passes by default',async()=>{
 const {reader,models}=testcat(),breed=breedRow(reader,APPEARANCE),master=speciesResource(reader,breed)('LNZ','CATMASTER');
 const adult={text:definition({extra:['[Color Info Override]','1 22']})},juvenile={text:APPEARANCE.juvenile};
 const definitions=previewDefinitions({appearance:{adult,juvenile,ballColors:new Map([[1,75],[25,76],[3,50]]),groupColors:[36],eyelidOverride:45}});
 for(const text of Object.values(definitions))assert.match(text,/\[256 Eyelid Color\]\r\n45\r\n/);
 const appearance={...APPEARANCE,...definitions,bodyFatness:50,fatness:62,furSeed:28};
 const loaded=await loadClip({models,breed,appearance,clip:0});
 const draw=options=>{
  const renderer=clipRenderer(loaded,appearance,{master,...options});
  try{
   const {model}=renderer;
   assert.equal(model.balls[1].colorIndex,75);
   assert.equal(model.balls[25].colorIndex,16,'painting the body leaves whisker ink alone');
   assert.equal(renderer.nativeWhiskers,true);
   assert.equal(model.lines[0].textureBall,0,'a line explicitly inheriting the first ball keeps it');
   assert.equal(model.lines[1].textureBall,67,'a flat line with a painted endpoint follows the second ball');
   assert.equal(model.paintballs[0].colorIndex,36,'group dye can recolor a mark on an unpainted parent');
   assert.equal(model.sizeStats.fatness,50);
   assert.equal(!!model.nativeShading,options.shading??true);
   assert.equal(!!model.nativeDepthOrder,options.depthOrder??true);
   return drawFrames(renderer,[0]).frames[0];
  }finally{renderer.dispose();}
 };
 const pixels=draw({});
 assert.deepEqual(pixels,draw({furSeed:28,depthOrder:true,shading:true}));
 assert.notDeepEqual(pixels,draw({furSeed:1}));
 draw({depthOrder:false,shading:false});
 assert.equal(adult.text,definition({extra:['[Color Info Override]','1 22']}));
});

test('added ball overrides replace resolved positions without moving descendants at either age',async()=>{
 const {reader,models}=testcat(),breed=breedRow(reader,APPEARANCE);
 const text=definition({extra:['[Add Ball Override]',row(67,10,20,30),row(68,1,2,3),row(68,40,50,60)]})
  .replace('[Linez]',[row(67,2,3,4,20,-1,-1,0,0,-1,8,0,0),row(68,5,6,7,20,-1,-1,0,0,-1,8,0,0),'[Linez]'].join('\r\n'));
 const appearance=previewDefinitions({appearance:{adult:{text},juvenile:{text},eyelidOverride:null}});
 const {base}=await loadClip({models,breed,appearance,clip:0});
 const {adult,juvenile}=base.ageScales.anatomy;
 for(const balls of [base.attachments.balls,adult.added,juvenile.added]){
  assert.deepEqual(balls.map(({parent,offset})=>[parent,...offset]),[[3,10,20,30],[3,40,50,60],[3,7,-1,16]]);
 }
});

test('saved paint keeps mode 1 coats and replaces other textures only with a remappable first slot',async()=>{
 const {reader,models}=testcat(),breed=breedRow(reader,APPEARANCE);
 const bare=row(3,0,0,0,20,-1,-1,0,0,-1,8,0,0);
 const ballColors=new Map([0,1,2,3,5,6,67,68,69].map(i=>[i,75]));
 for(const first of [0,1,100]){
  const text=definition({extra:[row(6,50,1,0,0,30,-1,0,-1,0,3),'[Color Info Override]',
   row(1,15,-1,1),row(2,15,-1,2),row(3,15,-1,3),row(4,15,-1,1),row(67,15,-1,2),row(68,15,-1,3),row(68,16)]})
   .replace('[Linez]',[bare,bare,'[Linez]'].join('\r\n'))
   .replace('coat.bmp 1 256 256',[first,0,1,120].map(mode=>row('coat.bmp',mode,256,256)).join('\r\n'));
  const appearance=previewDefinitions({appearance:{adult:{text},juvenile:{text},ballColors,eyelidOverride:null}});
  const {base}=await loadClip({models,breed,appearance,clip:0});
  const fallback=first===0?-1:0;
  assert.deepEqual(base.balls.slice(0,6).map(ball=>ball.texture),[fallback,fallback,2,fallback,1,-1]);
  assert.deepEqual(base.attachments.balls.map(ball=>ball.texture),[2,fallback,-1]);
  assert.equal(base.paintballs[1].texture,3,'painting a parent leaves its markings alone');
 }
});

test('a textured connection wider than the tile leaves the rest of the picture intact',async()=>{
 const {reader,models}=testcat(),breed=breedRow(reader,APPEARANCE);
 const appearance={...APPEARANCE,adult:definition().replace('[Move]','[Move]\r\n1 660 0 0')};
 const loaded=await loadClip({models,breed,appearance,clip:0});
 const renderer=clipRenderer(loaded,appearance,{master:speciesResource(reader,breed)('LNZ','CATMASTER')});
 try{
  const {frames}=drawFrames(renderer,[0]);
  assert.ok(opaqueColours(frames).size>2);
  assert.equal(renderer.lineSurfaces.get(0),null);
  assert.ok(renderer.lineSurfaces.get(1)?.image);
 }finally{renderer.dispose();}
});

test('a growing pet blends base fur and matching marks independently on each parent',async()=>{
 const {reader,models}=testcat(),breed=breedRow(reader,APPEARANCE),master=speciesResource(reader,breed)('LNZ','CATMASTER');
 const added=row(67,60,0,0,-1,35,-1,2,-1,0,-1);
 const adult=definition({extra:[added]});
 const juvenile=definition({extra:[added,added]})
  .replace(row(15,-1,0,3,-1,0,-1,0),row(15,-1,0,8,-1,0,-1,0))
  .replace(row(6,50,1,0,0,30,-1,0,-1,0,-1),row(6,25,0,3,0,55,-1,5,-1,0,-1));
 const appearance={...APPEARANCE,adult,juvenile};
 const loaded=await loadClip({models,breed,appearance,clip:0});
 for(const [age,fuzz,size,edge,direction] of [[12,8,25,5,[0,1,0]],[56,5,38,2,[Math.SQRT1_2,Math.SQRT1_2,0]],[100,3,50,0,[1,0,0]]]){
  const renderer=clipRenderer(loaded,{...appearance,age},{master});
  try{
   const {model}=renderer,[mark,second]=model.paintballs;
   assert.equal(model.balls[0].fuzz,fuzz);
   assert.deepEqual([mark.sizePercent,mark.fuzz,mark.colorIndex],[size,edge,30]);
   assert.ok(mark.direction.every((v,i)=>Math.abs(v-direction[i])<1e-12));
   assert.deepEqual([model.paintballs.length,second.ball,second.sizePercent,second.fuzz],[2,67,60,2]);
   assert.ok(binaryAlpha(drawFrames(renderer,[0]).frames));
  }finally{renderer.dispose();}
 }
});

test('a projected marking does not snap to the adult side at the midpoint of opposing normals',async()=>{
 const {reader,models}=testcat(),breed=breedRow(reader,APPEARANCE),master=speciesResource(reader,breed)('LNZ','CATMASTER');
 const stage=z=>definition().replace(row(6,50,1,0,0,30,-1,0,-1,0,-1),row(6,50,0,0,z,30,-1,0,-1,0,-1));
 const appearance={...APPEARANCE,adult:stage(-1),juvenile:stage(1)};
 const loaded=await loadClip({models,breed,appearance,clip:0});
 for(const age of [55,56,57]){
  const renderer=clipRenderer(loaded,{...appearance,age},{master});
  try{
   for(const model of [renderer.model,visibleModel(renderer.model)]){
    const [mark]=model.paintballs;
    assert.equal(Boolean(mark.cancelledDirection),age===56);
    assert.equal(Boolean(nativePaintballGeometry({...mark,parentExtent:21})),age===57);
   }
  }finally{renderer.dispose();}
 }
});

test('a saved shade slope reaches the depth shading pass, with the master as fallback',async()=>{
 const {reader,models}=testcat(),breed=breedRow(reader,APPEARANCE),loaded=await loadClip({models,breed,appearance:APPEARANCE,clip:0});
 const master=encodeLnzText('[Z Shade Slope]\r\n-20\r\n');
 for(const [extra,expected] of [['',-20],['[Z Shade Slope]\r\n',-20],['[Z Shade Slope]\r\n100\r\n',100],
  ['[Z Shade Slope]\r\n0\r\n',0],['[Z Shade Slope]\r\n-12.5\r\n',-12]]){
  const renderer=clipRenderer(loaded,{...APPEARANCE,adult:APPEARANCE.adult+extra},{master,shading:true});
  try{assert.equal(renderer.model.nativeShading.contrast,expected);}finally{renderer.dispose();}
 }
});

test('the game\'s draw order and depth shading read key balls and head members from the master',async()=>{
 const {reader,models}=testcat(),breed=breedRow(reader,APPEARANCE),loaded=await loadClip({models,breed,appearance:APPEARANCE,clip:0});
 const master=speciesResource(reader,breed)('LNZ','CATMASTER');
 assert.deepEqual(nativePassSpecs(loaded.base,APPEARANCE,master),{depthOrder:{headBall:24,mouthBalls:[-1,-1,55,56]},shading:{referenceBalls:[6,3],contrast:0},
  headRotation:{pivot:36,balls:[...CAT_HEAD,25].sort((a,b)=>a-b)}},'the master\'s keys; the head\'s base members and the whisker end; the added ball is a body ball');
 assert.equal(nativePassSpecs(loaded.base,{...APPEARANCE,adult:APPEARANCE.adult+'[Z Shade Slope]\r\n-12\r\n'},master).shading.contrast,-12);
 assert.deepEqual(nativePassSpecs(loaded.base,{...APPEARANCE,adult:APPEARANCE.adult+'[Key Balls]\r\n52\r\n'},master).depthOrder,{headBall:52,mouthBalls:[-1,-1,-1,-1]},
  'a definition\'s own [Key Balls] replace the master\'s');
 for(const passes of [{depthOrder:true,shading:false},{depthOrder:false,shading:true},{depthOrder:true,shading:true}]){
  const renderer=clipRenderer(loaded,APPEARANCE,{furSeed:7,master,...passes});
  try{const drawn=drawFrames(renderer,[0,1]);assert.ok(binaryAlpha(drawn.frames)&&drawn.frames.length===2,JSON.stringify(passes));}finally{renderer.dispose();}
 }
});

test('the species\' clips are ranked from their raw frames as the animation of a standing pet, and the shortlist takes the lively ones that stand still',()=>{
 const {reader}=testcat(),breed=breedRow(reader,APPEARANCE),ranking=rankClips(speciesResource(reader,breed),'cat');
 // Between the two frames of clip 0 every ball moves by (1, 0, -1): the paws and the torso's centre with it, the tail
 // and the head not against the torso. The written skeleton's paws are not on one ground line, so nothing stands.
 assert.deepEqual(ranking,[{clip:0,frames:2,loop:1.41,step:1.41,closure:1,standing:false,start:0,end:1.41,tail:0,head:0,paws:1.41,body:1.41},
  {clip:1,frames:1,loop:0,step:0,closure:0,standing:false,start:2.83,end:2.83,tail:0,head:0,paws:0,body:0}]);
 assert.deepEqual(shortlistClips(ranking),[]);
 const candidate=(clip,changes={})=>({clip,frames:20,loop:0,step:2,closure:0,standing:true,start:1,tail:80,head:10,paws:1,body:5,...changes});
 assert.deepEqual(shortlistClips([candidate(0),candidate(1,{tail:150}),candidate(2,{standing:false,tail:300}),candidate(3,{paws:40}),
  candidate(4,{start:60}),candidate(5,{tail:30,head:20}),candidate(6,{body:80}),candidate(7,{closure:3}),{clip:8,frames:0}]),[1,0],
  'standing at both ends near the standing frame, paws and torso in place, the tail and head moving clearly; the liveliest first');
});

test('an animation compatible with the still stands at both ends near the standing frame, stays in place, moves visibly and lasts 16 to 80 frames',()=>{
 const row=(clip,changes={})=>({clip,frames:40,loop:0,step:3,closure:0,standing:true,start:1,end:1,tail:60,head:20,paws:2,body:10,...changes});
 assert.deepEqual(compatibleClips([row(0),row(1,{frames:6,tail:0,head:99,body:0}),row(2,{frames:81}),row(3,{frames:16}),row(4,{standing:false}),
  row(5,{start:11}),row(6,{end:12}),row(7,{paws:31}),row(8,{paws:30,body:45}),row(9,{body:46}),row(10,{tail:30,head:39,body:20}),
  row(11,{tail:0,head:0,body:40}),{clip:12,frames:0},{clip:13,frames:30,missing:true}]).map(item=>item.clip),[0,3,8,11],
  'left out: six frames of the head alone (a twitch), too long, not standing, a jump from or back to the standing frame, a walk, a drift, too little motion');
});

test('a set takes the default clip first, then each time the animation least like those taken; a byte budget keeps the first that fit',()=>{
 const row=(clip,tail,head,body,paws=0)=>({clip,frames:30,standing:true,start:1,end:1,tail,head,body,paws});
 const wag=row(1,100,0,0),wiggle=row(2,90,5,0),look=row(3,0,80,0),lean=row(4,0,0,40),both=row(5,50,50,0);
 const order=[];let left=[wag,wiggle,look,lean,both];
 while(left.length){const next=nextInSet(left,order,2);order.push(next);left=left.filter(item=>item!==next);}
 assert.deepEqual(order.map(item=>item.clip),[2,4,3,5,1],'the two tail wags at the two ends, the lean, the look and the mixed one between them');
 assert.equal(nextInSet([look,wag],[],9),wag,'without the default, the liveliest');
 assert.equal(nextInSet([],[wag],2),null);
 assert.deepEqual([withinBudget(1000,[3000,3000,3000],7500),withinBudget(1000,[3000,3000],7000),withinBudget(1000,[3000],3999),withinBudget(5,[],10)],[2,2,0,0]);
});

test('a drawn animation is dropped when clipped, covering the pet too little, holding too many colours or leaving the still\'s box; a set shares one framing',()=>{
 const drawing=({x=0,width=10,height=10,coverage=[1],clipped=false,frames=[new Uint8ClampedArray(width*height*4)]}={})=>({origin:{x,y:0},width,height,frames,coverage,clipped});
 const still=drawing(),colourful=new Uint8ClampedArray(256*4);
 for(let i=0;i<256;i++)colourful.set([i,0,0,255],i*4);
 assert.equal(unsound(drawing({x:-2,width:12}),still),null,'a little wider is sound');
 assert.deepEqual(unsound(drawing({clipped:true}),still),{reason:'clipped'});
 assert.deepEqual(unsound(drawing({coverage:[1,.85]}),still),{reason:'coverage',coverage:.85});
 assert.deepEqual(unsound(drawing({width:16,height:16,frames:[colourful]}),still),{reason:'colours',colours:256});
 assert.deepEqual(unsound(drawing({x:-8}),still),{reason:'bounds',growth:1.8});
 const a={origin:{x:-5,y:-10},width:2,height:1,frames:[Uint8ClampedArray.of(1,2,3,255,4,5,6,255)]};
 const b={origin:{x:-2,y:-12},width:1,height:2,frames:[Uint8ClampedArray.of(7,8,9,255,10,11,12,255)]},box=unionBox([a,b]);
 assert.deepEqual(box,{left:-5,top:-12,width:4,height:3});
 const [first]=reframe(a,box),[second]=reframe(b,box),sum=data=>data.reduce((total,value)=>total+value,0);
 assert.deepEqual([[...first.subarray(32,40)],sum(first)],[[1,2,3,255,4,5,6,255],531],'the first two pixels of the box\'s third row');
 assert.deepEqual([[...second.subarray(12,16)],[...second.subarray(28,32)],sum(second)],[[7,8,9,255],[10,11,12,255],567],'the fourth column');
});

test('a head shot poses the pet: its [Head Shot] read as the game reads it, else its skeleton\'s; the body turned, the head turned about the neck, the eyes blinking once',async()=>{
 const own='[Head Shot]\r\n0\r\n40\r\n0\r\n3\r\n-30\r\n4\r\n5\r\n33 35\r\n12, -14\r\n0 0\r\n';
 const shot=headShot({...APPEARANCE,adult:APPEARANCE.adult+own});
 assert.deepEqual(shot,{source:'definition',frame:0,actorRotation:{yaw:40,pitch:0,roll:3,tilt:0},headRotation:[-30,4,5],
  eyelids:{leftClosure:35,rightClosure:33,leftSlant:-14,rightSlant:12},gaze:null},'the right eye first in each pair');
 assert.deepEqual(headShot(APPEARANCE),{source:'species',frame:0,actorRotation:{yaw:51,pitch:0,roll:0,tilt:0},headRotation:[-51,0,0],
  eyelids:{leftClosure:29,rightClosure:29,leftSlant:17,rightSlant:17},gaze:null},'a cat\'s head shot for a definition without one');
 assert.deepEqual(headShot({...APPEARANCE,species:'dog'}).actorRotation,{yaw:51,pitch:0,roll:3,tilt:0},'a dog\'s');
 const far=headShot({...APPEARANCE,adult:APPEARANCE.adult+own.replace('\r\n40\r\n','\r\n300\r\n').replace('0 0\r\n','4 -2\r\n')});
 assert.deepEqual([far.actorRotation.yaw,far.gaze],[44,{mode:1,x:4,y:-2}],'a turn past half a turn is the same turn; an eye target');
 assert.throws(()=>headShot({...APPEARANCE,adult:APPEARANCE.adult+'[Head Shot]\r\n0\r\n51\r\n'}),/Row 3 of a \[Head Shot\]/);
 const {reader,models}=testcat(),breed=breedRow(reader,APPEARANCE),read=speciesResource(reader,breed),master=read('LNZ','CATMASTER');
 assert.deepEqual([1,2].map(frame=>frameClip(read,'cat',frame)),[{clip:0,frame:1},{clip:1,frame:0}]);
 assert.throws(()=>frameClip(read,'cat',3),/no frame 3/);
 const loaded=await loadClip({models,breed,appearance:APPEARANCE,clip:0}),head=new Set(nativePassSpecs(loaded.base,APPEARANCE,master).headRotation.balls);
 const unturned=clipRenderer(loaded,APPEARANCE,{pose:{...shot,headRotation:[0,0,0]},master}),turned=clipRenderer(loaded,APPEARANCE,{pose:shot,blink:1,master});
 try{
  // The same body turn: only the head's members are elsewhere.
  const moved=unturned.model.frames[0].map((point,ball)=>point.some((value,axis)=>value!==turned.model.frames[0][ball][axis]));
  assert.ok(moved.some(Boolean)&&moved.every((elsewhere,ball)=>!elsewhere||head.has(ball)),'the head turns, nothing else');
  assert.deepEqual(turned.model.headRotationFrames,[shot.headRotation,shot.headRotation]);
  assert.deepEqual(turned.model.actorRotationFrames,[shot.actorRotation,shot.actorRotation]);
  // Open in the first frame, shut in the second, where the blink starts (the game's blink, eyelids.js stepBlink).
  assert.deepEqual(turned.eyelids.poses.map(pose=>[pose.right.closure<100,pose.left.closure<100]),[[true,true],[false,false]]);
  const drawn=drawFrames(turned,[0,1]);
  assert.ok(binaryAlpha(drawn.frames)&&drawn.coverage.every(share=>share>=.9),`coverage ${drawn.coverage}`);
 }finally{unturned.dispose();turned.dispose();}
 assert.throws(()=>clipRenderer(loaded,APPEARANCE,{pose:shot,master:null}),/names no neck/,
  'without the master\'s [Key Balls] the written definition names no neck to turn the head about');
});

test('a picture for a chat is enlarged by the smallest whole factor that reaches 320 pixels, at most 4, each pixel a square',()=>{
 assert.deepEqual([[100,60],[200,150],[400,300],[50,20],[320,10]].map(([w,h])=>enlargementFactor(w,h)),[4,2,1,4,1]);
 const picture=Uint8ClampedArray.from([1,2,3,255,4,5,6,0]);
 assert.deepEqual([...enlargeRgba(picture,2,1,2)],[1,2,3,255,1,2,3,255,4,5,6,0,4,5,6,0,1,2,3,255,1,2,3,255,4,5,6,0,4,5,6,0]);
});
